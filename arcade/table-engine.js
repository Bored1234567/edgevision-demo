/* EdgeVision Card Lounge: rules engine for Velvet Baccarat (8-deck punto banco) and
   Starlight Roulette (single-zero European, optional double-zero American).
   Pure logic, no DOM. Runs in the browser (window.EV_TABLE_ENGINE) and in Node (module.exports).
   Free play chips only: this file never touches arcade tickets, prizes or tips. */
(function (root) {
  "use strict";

  // ---------- Fair randomness (same rejection sampling as card-engine.js) ----------
  function randBelow(n, rng) {
    if (rng) return Math.floor(rng() * n);
    var c = root.crypto || (typeof globalThis !== "undefined" && globalThis.crypto);
    if (!c || !c.getRandomValues) throw new Error("Secure randomness unavailable");
    if (n <= 1) return 0;
    var buf = new Uint32Array(1);
    var limit = Math.floor(4294967296 / n) * n; // reject values that would bias the modulo
    var x;
    do { c.getRandomValues(buf); x = buf[0]; } while (x >= limit);
    return x % n;
  }
  function shuffle(arr, rng) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = randBelow(i + 1, rng);
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function round2(x) { return Math.round((x + Number.EPSILON) * 100) / 100; }

  // ---------- Baccarat ----------
  // Cards are 0..51 as in card-engine.js: rank index 0..12 = 2..A, suit = floor(c/13).
  var RANKS = "23456789TJQKA";
  function rankIndex(c) { return c % 13; }
  // Baccarat value: A = 1, 2-9 face value, 10/J/Q/K = 0.
  function baccaratValue(c) {
    var r = c % 13; // 0..8 -> 2..10, 9 -> J, 10 -> Q, 11 -> K, 12 -> A
    if (r === 12) return 1;
    if (r >= 8) return 0;
    return r + 2;
  }
  function handTotal(cards) {
    var s = 0;
    for (var i = 0; i < cards.length; i++) s += baccaratValue(cards[i]);
    return s % 10;
  }
  function isPair(cards) { return cards.length >= 2 && rankIndex(cards[0]) === rankIndex(cards[1]); }

  // Player draws a third card on 0-5 with two cards, stands on 6-7.
  function playerDraws(playerTotal) { return playerTotal <= 5; }

  // Banker's third-card rule. playerThird is the baccarat value of the Player's third card,
  // or null if the Player stood.
  function bankerDraws(bankerTotal, playerThird) {
    if (bankerTotal >= 7) return false;
    if (playerThird == null) return bankerTotal <= 5;
    if (bankerTotal <= 2) return true;
    if (bankerTotal === 3) return playerThird !== 8;
    if (bankerTotal === 4) return playerThird >= 2 && playerThird <= 7;
    if (bankerTotal === 5) return playerThird >= 4 && playerThird <= 7;
    if (bankerTotal === 6) return playerThird === 6 || playerThird === 7;
    return false;
  }

  // Play one coup from a draw function that returns the next card.
  // Deal order: Player, Banker, Player, Banker, then thirds (Player first).
  function playCoup(draw) {
    var player = [draw()], banker = [draw()];
    player.push(draw()); banker.push(draw());
    var notes = [];
    var p0 = handTotal(player), b0 = handTotal(banker);
    var natural = p0 >= 8 || b0 >= 8;
    if (natural) {
      notes.push((p0 >= 8 && b0 >= 8) ? "Natural " + p0 + " and natural " + b0 + ": no third cards." :
        (p0 >= 8 ? "Player has a natural " + p0 : "Banker has a natural " + b0) + ": no third cards.");
    } else {
      var pThird = null;
      if (playerDraws(p0)) {
        var c = draw(); player.push(c); pThird = baccaratValue(c);
        notes.push("Player has " + p0 + " (0 to 5), so Player draws a third card: " + rankLabel(c) + ".");
      } else {
        notes.push("Player has " + p0 + " (6 or 7), so Player stands.");
      }
      if (bankerDraws(b0, pThird)) {
        var d = draw(); banker.push(d);
        notes.push(bankerReason(b0, pThird, true) + " Banker draws " + rankLabel(d) + ".");
      } else {
        notes.push(bankerReason(b0, pThird, false) + " Banker stands.");
      }
    }
    var pt = handTotal(player), bt = handTotal(banker);
    var outcome = pt > bt ? "player" : bt > pt ? "banker" : "tie";
    return {
      player: player, banker: banker, playerTotal: pt, bankerTotal: bt, outcome: outcome,
      natural: natural, playerPair: isPair(player), bankerPair: isPair(banker), notes: notes
    };
  }
  function rankLabel(c) {
    var r = RANKS[c % 13];
    return r === "T" ? "10" : r;
  }
  function bankerReason(b0, pThird, drew) {
    if (pThird == null) {
      return drew ? "Player stood and Banker has " + b0 + " (0 to 5), so" : "Player stood and Banker has " + b0 + " (6 or 7), so";
    }
    var t = "Banker has " + b0 + " and Player's third card is " + pThird + ",";
    if (b0 <= 2) return t + " so";
    return t + " so";
  }

  var BACCARAT_DECKS = 8;
  var CUT_REMAINING = 14; // the cut card sits 14 cards from the end; finish the coup, then reshuffle
  function BaccaratShoe(opts) {
    opts = opts || {};
    this.rng = opts.rng || null;
    this.decks = opts.decks || BACCARAT_DECKS;
    this.shuffle();
  }
  BaccaratShoe.prototype.shuffle = function () {
    var d = [];
    for (var k = 0; k < this.decks; k++) for (var i = 0; i < 52; i++) d.push(i);
    shuffle(d, this.rng);
    this.cards = d; this.pos = 0; this.justShuffled = true;
  };
  BaccaratShoe.prototype.remaining = function () { return this.cards.length - this.pos; };
  BaccaratShoe.prototype.needsShuffle = function () { return this.remaining() <= CUT_REMAINING; };
  BaccaratShoe.prototype.deal = function () {
    if (this.needsShuffle()) this.shuffle();
    else this.justShuffled = false;
    var shoe = this;
    var r = playCoup(function () { return shoe.cards[shoe.pos++]; });
    r.shuffled = this.justShuffled;
    r.remaining = this.remaining();
    return r;
  };

  // Payouts. "return" is what comes back to the player, stake included.
  // Commission rule: a winning Banker bet pays 0.95 to 1. The 5% commission is rounded to the
  // nearest hundredth of a chip (half rounds up), so a 10-chip Banker win returns 19.5 and a
  // 5-chip win returns 9.75. Chips are kept to two decimals.
  var COMMISSION = 0.05;
  var PAY = { player: 1, banker: 0.95, tie: 8, playerPair: 11, bankerPair: 11 };
  var BET_KEYS = ["player", "banker", "tie", "playerPair", "bankerPair"];

  function settleBaccarat(bets, result) {
    bets = bets || {};
    var lines = {}, staked = 0, returned = 0, commission = 0;
    BET_KEYS.forEach(function (k) {
      var amt = Number(bets[k]) || 0;
      if (amt <= 0) { lines[k] = { bet: 0, ret: 0, net: 0, status: "none" }; return; }
      staked += amt;
      var ret = 0, status = "lose";
      if (k === "player" || k === "banker") {
        if (result.outcome === "tie") { ret = amt; status = "push"; }
        else if (result.outcome === k) {
          if (k === "banker") {
            commission = round2(amt * COMMISSION);
            ret = round2(amt + amt - commission);
          } else ret = amt * 2;
          status = "win";
        }
      } else if (k === "tie") {
        if (result.outcome === "tie") { ret = amt * (1 + PAY.tie); status = "win"; }
      } else if (k === "playerPair") {
        if (result.playerPair) { ret = amt * (1 + PAY.playerPair); status = "win"; }
      } else if (k === "bankerPair") {
        if (result.bankerPair) { ret = amt * (1 + PAY.bankerPair); status = "win"; }
      }
      ret = round2(ret);
      returned += ret;
      lines[k] = { bet: amt, ret: ret, net: round2(ret - amt), status: status };
    });
    return { lines: lines, staked: round2(staked), returned: round2(returned), net: round2(returned - staked), commission: commission };
  }

  // ---------- Roulette ----------
  var WHEEL_EURO = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
  var WHEEL_AMER = [0, 28, 9, 26, 30, 11, 7, 20, 32, 17, 5, 22, 34, 15, 3, 24, 36, 13, 1, "00", 27, 10, 25, 29, 12, 8, 19, 31, 18, 6, 21, 33, 16, 4, 23, 35, 14, 2];
  var REDS = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
  function isZero(n) { return n === 0 || n === "00"; }
  function colorOf(n) { return isZero(n) ? "green" : REDS.indexOf(n) >= 0 ? "red" : "black"; }
  function wheelOrder(kind) { return (kind === "american" ? WHEEL_AMER : WHEEL_EURO).slice(); }
  function pockets(kind) {
    var p = [];
    for (var i = 0; i <= 36; i++) p.push(i);
    if (kind === "american") p.push("00");
    return p;
  }
  function spin(kind, rng) {
    var p = pockets(kind);
    return p[randBelow(p.length, rng)];
  }

  // Payout odds "to 1" by bet type.
  var ROULETTE_ODDS = { straight: 35, split: 17, street: 11, trio: 11, corner: 8, firstfour: 8, sixline: 5, topline: 6, dozen: 2, column: 2, red: 1, black: 1, odd: 1, even: 1, low: 1, high: 1 };
  var COVER = { straight: 1, split: 2, street: 3, trio: 3, corner: 4, firstfour: 4, sixline: 6, topline: 5, dozen: 12, column: 12 };

  function key(n) { return n === "00" ? "00" : String(n); }
  function num(n) { return n === "00" ? "00" : Number(n); }

  // Validate that a set of numbers forms a legal bet of the given type on this layout.
  // Layout: rows of three. Number n is in column ((n-1) % 3) + 1 (1 = bottom row on a horizontal table, left column on vertical),
  // and in street ceil(n/3).
  function col(n) { return ((n - 1) % 3) + 1; }
  function streetOf(n) { return Math.ceil(n / 3); }
  function validBet(type, numbers, kind) {
    var ns = (numbers || []).map(num);
    var amer = kind === "american";
    function allNums() { return ns.every(function (n) { return n !== "00" && n >= 1 && n <= 36; }); }
    function sorted() { return ns.filter(function (n) { return n !== "00"; }).slice().sort(function (a, b) { return a - b; }); }
    var s;
    switch (type) {
      case "straight":
        return ns.length === 1 && (ns[0] === "00" ? amer : ns[0] >= 0 && ns[0] <= 36);
      case "split":
        if (ns.length !== 2) return false;
        if (ns.indexOf("00") >= 0) {
          if (!amer) return false;
          var other = ns[0] === "00" ? ns[1] : ns[0];
          return other === 0 || other === 2 || other === 3;
        }
        s = sorted();
        if (s[0] === 0) return s[1] >= 1 && s[1] <= 3;
        if (!allNums()) return false;
        if (s[1] - s[0] === 3) return true; // same row, neighbouring streets
        return s[1] - s[0] === 1 && col(s[0]) !== 3; // same street, neighbouring rows
      case "street":
        if (ns.length !== 3 || !allNums()) return false;
        s = sorted();
        return col(s[0]) === 1 && s[1] === s[0] + 1 && s[2] === s[0] + 2;
      case "trio": // 0-1-2, 0-2-3 (and American 0-00-2, 00-2-3)
        if (ns.length !== 3) return false;
        var set = ns.map(key).sort().join(",");
        if (["0,1,2", "0,2,3"].indexOf(set) >= 0) return true;
        return amer && ["0,00,2", "00,2,3"].indexOf(set) >= 0;
      case "corner":
        if (ns.length !== 4 || !allNums()) return false;
        s = sorted();
        return col(s[0]) !== 3 && s[1] === s[0] + 1 && s[2] === s[0] + 3 && s[3] === s[0] + 4;
      case "firstfour":
        return kind !== "american" && ns.map(key).sort().join(",") === "0,1,2,3";
      case "topline": // American five-number bet 0, 00, 1, 2, 3
        return amer && ns.map(key).sort().join(",") === "0,00,1,2,3";
      case "sixline":
        if (ns.length !== 6 || !allNums()) return false;
        s = sorted();
        if (col(s[0]) !== 1) return false;
        for (var i = 1; i < 6; i++) if (s[i] !== s[0] + i) return false;
        return true;
      case "dozen":
      case "column":
        return ns.length === 1 && ns[0] >= 1 && ns[0] <= 3;
      case "red": case "black": case "odd": case "even": case "low": case "high":
        return !ns.length;
    }
    return false;
  }

  function betCovers(bet, n) {
    var ns = (bet.numbers || []).map(num);
    var z = isZero(n);
    switch (bet.type) {
      case "straight": case "split": case "street": case "trio": case "corner": case "firstfour": case "sixline": case "topline":
        return ns.map(key).indexOf(key(n)) >= 0;
      case "dozen":
        return !z && Math.ceil(n / 12) === ns[0];
      case "column":
        return !z && col(n) === ns[0];
      case "red": return colorOf(n) === "red";
      case "black": return colorOf(n) === "black";
      case "odd": return !z && n % 2 === 1;
      case "even": return !z && n % 2 === 0;
      case "low": return !z && n >= 1 && n <= 18;
      case "high": return !z && n >= 19 && n <= 36;
    }
    return false;
  }

  // Returns per-bet results. ret includes the stake for winners; losers return 0.
  function settleRoulette(bets, n) {
    var out = [], staked = 0, returned = 0;
    (bets || []).forEach(function (b) {
      var amt = Number(b.amount) || 0;
      staked += amt;
      var win = betCovers(b, n);
      var ret = win ? round2(amt * (1 + ROULETTE_ODDS[b.type])) : 0;
      returned += ret;
      out.push({ bet: b, win: win, ret: ret, net: round2(ret - amt) });
    });
    return { results: out, staked: round2(staked), returned: round2(returned), net: round2(returned - staked) };
  }

  function betId(bet) { return bet.type + ":" + (bet.numbers || []).map(key).sort().join("-"); }
  function betLabel(bet) {
    var ns = (bet.numbers || []).map(key);
    var names = { red: "Red", black: "Black", odd: "Odd", even: "Even", low: "1 to 18", high: "19 to 36", dozen: ["", "1st 12", "2nd 12", "3rd 12"], column: ["", "Column 1", "Column 2", "Column 3"] };
    if (bet.type === "dozen" || bet.type === "column") return names[bet.type][ns[0]];
    if (names[bet.type] && typeof names[bet.type] === "string") return names[bet.type];
    var t = { straight: "Straight", split: "Split", street: "Street", trio: "Trio", corner: "Corner", firstfour: "First four", sixline: "Six line", topline: "Top line" }[bet.type] || bet.type;
    return t + " " + ns.join("/");
  }

  var api = {
    randBelow: randBelow, shuffle: shuffle, round2: round2,
    baccaratValue: baccaratValue, handTotal: handTotal, isPair: isPair, playerDraws: playerDraws, bankerDraws: bankerDraws,
    playCoup: playCoup, BaccaratShoe: BaccaratShoe, settleBaccarat: settleBaccarat, BACCARAT_PAY: PAY, BET_KEYS: BET_KEYS, COMMISSION: COMMISSION,
    WHEEL_EURO: WHEEL_EURO, WHEEL_AMER: WHEEL_AMER, wheelOrder: wheelOrder, pockets: pockets, colorOf: colorOf, isZero: isZero, spin: spin,
    ROULETTE_ODDS: ROULETTE_ODDS, validBet: validBet, betCovers: betCovers, settleRoulette: settleRoulette, betId: betId, betLabel: betLabel
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.EV_TABLE_ENGINE = api;
})(typeof window !== "undefined" ? window : globalThis);
