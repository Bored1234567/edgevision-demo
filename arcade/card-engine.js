/* EdgeVision Card Lounge: rules engine for Starlight Hold'em and Moonlit Blackjack.
   Pure logic, no DOM. Runs in the browser (window.EV_CARD_ENGINE) and in Node (module.exports) for tests.
   Free play chips only: this file never touches arcade tickets, prizes or tips. */
(function (root) {
  "use strict";

  // ---------- Fair randomness ----------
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
  function randomFloat(rng) { return rng ? rng() : randBelow(1000000) / 1000000; }

  var RANKS = "23456789TJQKA";
  var SUITS = "cdhs";
  function cardRank(c) { return c % 13; }
  function cardSuit(c) { return Math.floor(c / 13); }
  function cardName(c) { return RANKS[c % 13] + SUITS[Math.floor(c / 13)]; }
  function parseCard(s) {
    var r = RANKS.indexOf(s[0].toUpperCase()), u = SUITS.indexOf(s[1].toLowerCase());
    if (r < 0 || u < 0) throw new Error("bad card " + s);
    return u * 13 + r;
  }
  function parseCards(str) { return str.trim().split(/\s+/).map(parseCard); }
  function freshDeck() { var d = []; for (var i = 0; i < 52; i++) d.push(i); return d; }

  // ---------- Poker hand evaluation ----------
  // Score is an array [category, t1, t2, t3, t4, t5]; compare lexicographically.
  var CATEGORY_NAMES = ["High Card", "Pair", "Two Pair", "Three of a Kind", "Straight", "Flush", "Full House", "Four of a Kind", "Straight Flush"];
  var RANK_WORD = ["Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Jack", "Queen", "King", "Ace"];
  var RANK_PLURAL = ["Twos", "Threes", "Fours", "Fives", "Sixes", "Sevens", "Eights", "Nines", "Tens", "Jacks", "Queens", "Kings", "Aces"];

  function straightHigh(mask) {
    for (var hi = 12; hi >= 4; hi--) {
      var need = (1 << hi) | (1 << (hi - 1)) | (1 << (hi - 2)) | (1 << (hi - 3)) | (1 << (hi - 4));
      if ((mask & need) === need) return hi;
    }
    var wheel = (1 << 12) | (1 << 3) | (1 << 2) | (1 << 1) | 1;
    if ((mask & wheel) === wheel) return 3;
    return -1;
  }

  function eval5(cards) {
    var counts = [0,0,0,0,0,0,0,0,0,0,0,0,0], mask = 0, suit = cardSuit(cards[0]), flush = true;
    for (var i = 0; i < 5; i++) {
      var r = cardRank(cards[i]);
      counts[r]++; mask |= 1 << r;
      if (cardSuit(cards[i]) !== suit) flush = false;
    }
    var groups = [];
    for (var k = 12; k >= 0; k--) if (counts[k]) groups.push([counts[k], k]);
    groups.sort(function (a, b) { return b[0] - a[0] || b[1] - a[1]; });
    var sh = straightHigh(mask);
    var desc = [];
    for (var d = 12; d >= 0; d--) if (counts[d]) desc.push(d);
    if (flush && sh >= 0) return [8, sh];
    if (groups[0][0] === 4) return [7, groups[0][1], groups[1][1]];
    if (groups[0][0] === 3 && groups[1][0] === 2) return [6, groups[0][1], groups[1][1]];
    if (flush) return [5].concat(desc);
    if (sh >= 0) return [4, sh];
    if (groups[0][0] === 3) return [3, groups[0][1], groups[1][1], groups[2][1]];
    if (groups[0][0] === 2 && groups[1][0] === 2) return [2, groups[0][1], groups[1][1], groups[2][1]];
    if (groups[0][0] === 2) return [1, groups[0][1], groups[1][1], groups[2][1], groups[3][1]];
    return [0].concat(desc);
  }

  var COMBOS7 = null;
  function combos(n, k) {
    var out = [], idx = [];
    for (var i = 0; i < k; i++) idx.push(i);
    while (true) {
      out.push(idx.slice());
      var p = k - 1;
      while (p >= 0 && idx[p] === n - k + p) p--;
      if (p < 0) break;
      idx[p]++;
      for (var q = p + 1; q < k; q++) idx[q] = idx[q - 1] + 1;
    }
    return out;
  }

  function compareScores(a, b) {
    var n = Math.max(a.length, b.length);
    for (var i = 0; i < n; i++) {
      var x = a[i] || 0, y = b[i] || 0;
      if (x !== y) return x > y ? 1 : -1;
    }
    return 0;
  }

  // Best 5-card hand from 5, 6 or 7 cards. Returns { score, cards, name }.
  function evaluate(cards) {
    if (cards.length === 5) { var s5 = eval5(cards); return { score: s5, cards: cards.slice(), name: handName(s5) }; }
    var cs = combos(cards.length, 5);
    var best = null, bestCards = null;
    for (var i = 0; i < cs.length; i++) {
      var hand = [cards[cs[i][0]], cards[cs[i][1]], cards[cs[i][2]], cards[cs[i][3]], cards[cs[i][4]]];
      var s = eval5(hand);
      if (!best || compareScores(s, best) > 0) { best = s; bestCards = hand; }
    }
    return { score: best, cards: bestCards, name: handName(best) };
  }

  function handName(s) {
    var c = s[0];
    switch (c) {
      case 8: return s[1] === 12 ? "Royal Flush" : "Straight Flush, " + RANK_WORD[s[1]] + " high";
      case 7: return "Four " + RANK_PLURAL[s[1]];
      case 6: return "Full House, " + RANK_PLURAL[s[1]] + " over " + RANK_PLURAL[s[2]];
      case 5: return "Flush, " + RANK_WORD[s[1]] + " high";
      case 4: return "Straight, " + RANK_WORD[s[1]] + " high";
      case 3: return "Three " + RANK_PLURAL[s[1]];
      case 2: return "Two Pair, " + RANK_PLURAL[s[1]] + " and " + RANK_PLURAL[s[2]];
      case 1: return "Pair of " + RANK_PLURAL[s[1]];
      default: return RANK_WORD[s[1]] + " High";
    }
  }

  // ---------- Side pots ----------
  // players: [{ id, committed, folded }]. Returns pots [{ amount, eligible:[ids] }] from main pot outward.
  // Uncalled chips (a top layer paid by one player only) come back as a pot whose only eligible player is that one.
  function buildSidePots(players) {
    var levels = [];
    players.forEach(function (p) { if (p.committed > 0 && levels.indexOf(p.committed) < 0) levels.push(p.committed); });
    levels.sort(function (a, b) { return a - b; });
    var pots = [], prev = 0;
    levels.forEach(function (lv) {
      var amount = 0, eligible = [], payers = 0;
      players.forEach(function (p) {
        if (p.committed >= lv) { amount += lv - prev; payers++; if (!p.folded) eligible.push(p.id); }
      });
      prev = lv;
      if (amount <= 0) return;
      var last = pots[pots.length - 1];
      if (last && sameSet(last.eligible, eligible)) last.amount += amount;
      else pots.push({ amount: amount, eligible: eligible, refund: payers === 1 });
    });
    return pots;
  }
  function sameSet(a, b) {
    if (a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (b.indexOf(a[i]) < 0) return false;
    return true;
  }

  // Split a pot among winners; odd chips go one each to winners in seat order starting left of the button.
  function splitAmount(amount, winners, order) {
    var out = {};
    var ordered = order.filter(function (id) { return winners.indexOf(id) >= 0; });
    var base = Math.floor(amount / ordered.length), rem = amount - base * ordered.length;
    ordered.forEach(function (id, i) { out[id] = base + (i < rem ? 1 : 0); });
    return out;
  }

  // ---------- Texas Hold'em table ----------
  var STYLES = {
    tight: { name: "Tight", vpip: 0.2, pfr: 0.75, aggr: 0.45, bluff: 0.04, callSlack: -0.03, desc: "Plays few hands and folds easily." },
    loose: { name: "Loose", vpip: 0.48, pfr: 0.25, aggr: 0.3, bluff: 0.06, callSlack: 0.06, desc: "Plays lots of hands and likes to call." },
    aggressive: { name: "Aggressive", vpip: 0.32, pfr: 0.8, aggr: 0.75, bluff: 0.14, callSlack: 0.0, desc: "Raises and bets often to apply pressure." },
    tricky: { name: "Tricky", vpip: 0.3, pfr: 0.55, aggr: 0.55, bluff: 0.12, callSlack: 0.0, desc: "Mixes it up, slow-plays big hands and bluffs." },
    steady: { name: "Steady", vpip: 0.27, pfr: 0.6, aggr: 0.5, bluff: 0.07, callSlack: 0.0, desc: "Balanced, solid play." }
  };
  var BOT_NAMES = ["Velvet", "Comet", "Moth", "Radio", "Owl"];
  var BOT_STYLES = ["tight", "loose", "aggressive", "tricky", "steady"];
  var SNG_LEVELS = [[10, 20], [15, 30], [25, 50], [50, 100], [75, 150], [100, 200], [150, 300], [200, 400], [300, 600], [500, 1000]];
  var SNG_HANDS_PER_LEVEL = 6;
  var SNG_START = 1500;
  var CASH_START = 1000;

  function chenScore(c1, c2) {
    function pts(r) { return r === 12 ? 10 : r === 11 ? 8 : r === 10 ? 7 : r === 9 ? 6 : (r + 2) / 2; }
    var r1 = cardRank(c1), r2 = cardRank(c2);
    var hi = Math.max(r1, r2), lo = Math.min(r1, r2);
    var s;
    if (r1 === r2) s = Math.max(5, pts(r1) * 2);
    else {
      s = pts(hi);
      if (cardSuit(c1) === cardSuit(c2)) s += 2;
      var gap = hi - lo - 1;
      s -= gap === 0 ? 0 : gap === 1 ? 1 : gap === 2 ? 2 : gap === 3 ? 4 : 5;
      if (gap <= 1 && hi < 10) s += 1;
    }
    return Math.ceil(s);
  }

  function PokerTable(opts) {
    opts = opts || {};
    this.rng = opts.rng || null;
    this.mode = opts.mode === "sng" ? "sng" : "cash";
    this.difficulty = opts.difficulty || "regular";
    this.opponents = Math.max(3, Math.min(5, opts.opponents || 3));
    this.players = [];
    this.players.push({ id: 0, name: "You", hero: true, style: null, stack: 0, out: false });
    for (var i = 0; i < this.opponents; i++) this.players.push({ id: i + 1, name: BOT_NAMES[i], hero: false, style: BOT_STYLES[i], stack: 0, out: false });
    this.button = this.players.length - 1;
    this.handNo = 0;
    this.sb = this.mode === "sng" ? SNG_LEVELS[0][0] : 5;
    this.bb = this.mode === "sng" ? SNG_LEVELS[0][1] : 10;
    this.level = 0;
    this.phase = "idle";
    this.history = [];
    this.log = [];
    this.totalIn = 0; // chips brought to the table (buy-ins and refills), for conservation checks
    this.refills = 0;
    this.result = null;
    this.tournamentOver = false;
    this.finishOrder = [];
    var start = this.mode === "sng" ? SNG_START : CASH_START;
    var self = this;
    this.players.forEach(function (p) { p.stack = start; self.totalIn += start; });
  }

  PokerTable.prototype.chipsInPlay = function () {
    var s = 0;
    this.players.forEach(function (p) { s += p.stack + (p.inHand ? p.committed : 0); });
    return s;
  };

  PokerTable.prototype.seated = function () {
    return this.players.filter(function (p) { return !p.out && (p.stack > 0 || p.inHand); });
  };

  PokerTable.prototype.nextSeat = function (from, pred) {
    var n = this.players.length;
    for (var k = 1; k <= n; k++) {
      var i = (from + k) % n;
      if (pred(this.players[i])) return i;
    }
    return -1;
  };

  PokerTable.prototype.note = function (text) {
    this.log.push(text);
    if (this.log.length > 60) this.log.shift();
  };

  PokerTable.prototype.startHand = function () {
    var self = this;
    if (this.tournamentOver) return false;
    // Cash table: anyone broke gets a free refill between hands.
    if (this.mode === "cash") {
      this.players.forEach(function (p) {
        if (p.stack <= 0) {
          p.stack = CASH_START; self.totalIn += CASH_START;
          if (p.hero) self.refills++;
          self.note(p.name + " refilled to " + CASH_START + " free chips.");
        }
      });
    } else {
      this.players.forEach(function (p) { if (p.stack <= 0) p.out = true; });
      var alive = this.players.filter(function (p) { return !p.out; });
      if (alive.length <= 1 || this.players[0].out) {
        this.tournamentOver = true;
        this.phase = "over";
        return false;
      }
      this.level = Math.min(SNG_LEVELS.length - 1, Math.floor(this.handNo / SNG_HANDS_PER_LEVEL));
      this.sb = SNG_LEVELS[this.level][0]; this.bb = SNG_LEVELS[this.level][1];
    }
    this.handNo++;
    this.deck = shuffle(freshDeck(), this.rng);
    this.deckPos = 0;
    this.board = [];
    this.street = "preflop";
    this.result = null;
    this.log = [];
    var live = function (p) { return !p.out && p.stack > 0; };
    this.players.forEach(function (p) {
      p.inHand = live(p);
      p.folded = false; p.allIn = false; p.committed = 0; p.bet = 0; p.cards = [];
      p.acted = false; p.mayRaise = true; p.lastAction = ""; p.shown = false; p.won = 0;
    });
    this.button = this.nextSeat(this.button, function (p) { return p.inHand; });
    var inHand = this.players.filter(function (p) { return p.inHand; });
    this.headsUp = inHand.length === 2;
    if (this.headsUp) { this.sbSeat = this.button; this.bbSeat = this.nextSeat(this.button, function (p) { return p.inHand; }); }
    else { this.sbSeat = this.nextSeat(this.button, function (p) { return p.inHand; }); this.bbSeat = this.nextSeat(this.sbSeat, function (p) { return p.inHand; }); }
    this.note("Hand #" + this.handNo + ". " + this.players[this.button].name + " has the button. Blinds " + this.sb + "/" + this.bb + ".");
    this.postBlind(this.sbSeat, this.sb, "small blind");
    this.postBlind(this.bbSeat, this.bb, "big blind");
    // Deal two cards each, starting left of the button.
    for (var round = 0; round < 2; round++) {
      var s = this.button;
      for (var k = 0; k < inHand.length; k++) {
        s = this.nextSeat(s, function (p) { return p.inHand; });
        this.players[s].cards.push(this.deck[this.deckPos++]);
      }
    }
    this.currentBet = Math.max.apply(null, this.players.map(function (p) { return p.bet; }));
    this.minRaise = this.bb;
    this.lastAggressor = this.bbSeat;
    this.pot = 0;
    this.phase = "betting";
    var first = this.headsUp ? this.button : this.nextSeat(this.bbSeat, function (p) { return p.inHand; });
    this.toAct = this.findNextActor(first, true);
    if (this.toAct < 0) this.closeStreet();
    return true;
  };

  PokerTable.prototype.postBlind = function (seat, amount, label) {
    var p = this.players[seat];
    var pay = Math.min(amount, p.stack);
    p.stack -= pay; p.bet += pay; p.committed += pay;
    if (p.stack === 0) p.allIn = true;
    p.lastAction = label === "small blind" ? "SB " + pay : "BB " + pay;
    this.note(p.name + " posts the " + label + " " + pay + (p.allIn ? " (all-in)" : "") + ".");
  };

  PokerTable.prototype.canAct = function (p) { return p.inHand && !p.folded && !p.allIn; };

  PokerTable.prototype.findNextActor = function (start, inclusive) {
    var n = this.players.length;
    for (var k = inclusive ? 0 : 1; k <= n; k++) {
      var i = (start + k) % n;
      var p = this.players[i];
      if (!this.canAct(p)) continue;
      if (!p.acted || p.bet < this.currentBet) return i;
    }
    return -1;
  };

  PokerTable.prototype.potSize = function () {
    var s = 0;
    this.players.forEach(function (p) { s += p.committed; });
    return s;
  };

  // Legal actions for the seat to act. Raise amounts are "raise to" totals for this street.
  PokerTable.prototype.legalActions = function (seat) {
    if (this.phase !== "betting" || seat !== this.toAct) return null;
    var p = this.players[seat];
    var toCall = Math.max(0, this.currentBet - p.bet);
    var maxTo = p.bet + p.stack;
    var minTo = this.currentBet === 0 ? this.bb : this.currentBet + this.minRaise;
    var canRaise = p.mayRaise && maxTo > this.currentBet && (toCall === 0 || p.stack > toCall);
    if (canRaise && minTo > maxTo) minTo = maxTo; // only an all-in raise is possible
    return {
      fold: toCall > 0,
      check: toCall === 0,
      call: toCall > 0,
      callAmount: Math.min(toCall, p.stack),
      canRaise: canRaise,
      raiseLabel: this.currentBet === 0 ? "Bet" : "Raise",
      minRaiseTo: canRaise ? minTo : 0,
      maxRaiseTo: maxTo,
      toCall: toCall,
      pot: this.potSize()
    };
  };

  PokerTable.prototype.act = function (seat, action, amount) {
    var la = this.legalActions(seat);
    if (!la) return { ok: false, error: "Not your turn" };
    var p = this.players[seat];
    var fullRaise = false;
    if (action === "fold") {
      if (!la.fold) return { ok: false, error: "You can check instead of folding" };
      p.folded = true; p.lastAction = "Fold";
      this.note(p.name + " folds.");
    } else if (action === "check") {
      if (!la.check) return { ok: false, error: "Cannot check facing a bet" };
      p.lastAction = "Check";
      this.note(p.name + " checks.");
    } else if (action === "call") {
      if (!la.call) return { ok: false, error: "Nothing to call" };
      var pay = la.callAmount;
      p.stack -= pay; p.bet += pay; p.committed += pay;
      if (p.stack === 0) p.allIn = true;
      p.lastAction = "Call " + pay + (p.allIn ? " (all-in)" : "");
      this.note(p.name + " calls " + pay + (p.allIn ? " and is all-in." : "."));
    } else if (action === "raise" || action === "bet" || action === "allin") {
      if (!la.canRaise) return { ok: false, error: "Raising is not allowed now" };
      var to = action === "allin" ? la.maxRaiseTo : Math.round(Number(amount));
      if (!isFinite(to)) return { ok: false, error: "Bad amount" };
      if (to > la.maxRaiseTo) return { ok: false, error: "More than your stack" };
      if (to < la.minRaiseTo) return { ok: false, error: "Minimum is " + la.minRaiseTo };
      var add = to - p.bet;
      p.stack -= add; p.bet = to; p.committed += add;
      if (p.stack === 0) p.allIn = true;
      var raiseSize = to - this.currentBet;
      var wasBet = this.currentBet > 0 && this.street !== "preflop" || (this.street === "preflop" && this.currentBet > this.bb);
      if (raiseSize >= this.minRaise) { this.minRaise = raiseSize; fullRaise = true; }
      if (to > this.currentBet) { this.currentBet = to; this.lastAggressor = seat; }
      var verb = this.street === "preflop" ? (wasBet ? "re-raises to " : "raises to ") : (wasBet ? "raises to " : "bets ");
      p.lastAction = (p.allIn ? "All-in " : (wasBet ? "Raise " : "Bet ")) + to;
      this.note(p.name + " " + verb + to + (p.allIn ? " and is all-in." : "."));
      var self = this;
      if (fullRaise) {
        this.players.forEach(function (q) { if (q !== p && self.canAct(q)) { q.acted = false; q.mayRaise = true; } });
      } else if (to > this.currentBet - raiseSize) {
        // Short all-in raise: players who already acted may call or fold but not re-raise.
        this.players.forEach(function (q) { if (q !== p && self.canAct(q) && q.acted) q.mayRaise = false; });
      }
    } else return { ok: false, error: "Unknown action" };
    p.acted = true;
    if (action === "raise" || action === "bet" || action === "allin") p.mayRaise = true;
    this.advance(seat);
    return { ok: true };
  };

  PokerTable.prototype.advance = function (fromSeat) {
    var alive = this.players.filter(function (p) { return p.inHand && !p.folded; });
    if (alive.length === 1) { this.awardUncontested(alive[0]); return; }
    var next = this.findNextActor(fromSeat, false);
    if (next >= 0) { this.toAct = next; return; }
    this.closeStreet();
  };

  PokerTable.prototype.closeStreet = function () {
    var self = this;
    this.players.forEach(function (p) { p.bet = 0; });
    var alive = this.players.filter(function (p) { return p.inHand && !p.folded; });
    var actors = alive.filter(function (p) { return !p.allIn; });
    if (this.street === "river" || alive.length < 2) { this.showdown(); return; }
    // If at most one player can still act, run out the board.
    var runOut = actors.length <= 1;
    do {
      this.dealStreet();
      if (this.street === "river" && runOut) { this.showdown(); return; }
    } while (runOut);
    this.currentBet = 0;
    this.minRaise = this.bb;
    this.players.forEach(function (p) { p.acted = false; p.mayRaise = true; if (p.inHand && !p.folded) p.lastAction = p.allIn ? "All-in" : ""; });
    var first = this.nextSeat(this.button, function (p) { return p.inHand; });
    this.toAct = this.findNextActor(first, true);
    if (this.toAct < 0) this.closeStreet();
  };

  PokerTable.prototype.dealStreet = function () {
    this.deckPos++; // burn
    if (this.street === "preflop") { this.board.push(this.deck[this.deckPos++], this.deck[this.deckPos++], this.deck[this.deckPos++]); this.street = "flop"; }
    else if (this.street === "flop") { this.board.push(this.deck[this.deckPos++]); this.street = "turn"; }
    else if (this.street === "turn") { this.board.push(this.deck[this.deckPos++]); this.street = "river"; }
    var self = this;
    this.note(this.street.charAt(0).toUpperCase() + this.street.slice(1) + ": " + this.board.map(cardName).join(" "));
  };

  PokerTable.prototype.orderFromButton = function () {
    var out = [], n = this.players.length;
    for (var k = 1; k <= n; k++) out.push((this.button + k) % n);
    return out;
  };

  PokerTable.prototype.settle = function (showdown) {
    var self = this;
    var pots = buildSidePots(this.players.filter(function (p) { return p.inHand; }).map(function (p) { return { id: p.id, committed: p.committed, folded: p.folded }; }));
    var order = this.orderFromButton();
    var summary = [];
    var evals = {};
    if (showdown) {
      this.players.forEach(function (p) {
        if (p.inHand && !p.folded) { evals[p.id] = evaluate(p.cards.concat(self.board)); p.shown = true; p.handName = evals[p.id].name; }
      });
    }
    pots.forEach(function (pot, pi) {
      var winners;
      if (pot.eligible.length === 1) winners = pot.eligible.slice();
      else {
        var best = null;
        winners = [];
        pot.eligible.forEach(function (id) {
          var s = evals[id].score;
          var c = best ? compareScores(s, best) : 1;
          if (c > 0) { best = s; winners = [id]; }
          else if (c === 0) winners.push(id);
        });
      }
      var share = splitAmount(pot.amount, winners, order);
      winners.forEach(function (id) { self.players[id].stack += share[id]; self.players[id].won += share[id]; });
      summary.push({ amount: pot.amount, eligible: pot.eligible, winners: winners, share: share, refund: !!pot.refund, main: pi === 0 });
    });
    this.players.forEach(function (p) { p.committed = 0; p.bet = 0; });
    return { pots: summary, evals: evals };
  };

  PokerTable.prototype.awardUncontested = function (winner) {
    var total = this.potSize();
    var res = this.settle(false);
    this.note(winner.name + " wins " + total + ".");
    this.finishHand({ showdown: false, winner: winner.id, pots: res.pots });
  };

  PokerTable.prototype.showdown = function () {
    var res = this.settle(true);
    var self = this;
    this.players.forEach(function (p) {
      if (p.shown) self.note(p.name + " shows " + p.cards.map(cardName).join(" ") + " (" + p.handName + ").");
    });
    this.players.forEach(function (p) { if (p.won > 0) self.note(p.name + " wins " + p.won + (p.handName ? " with " + p.handName : "") + "."); });
    this.finishHand({ showdown: true, pots: res.pots });
  };

  PokerTable.prototype.finishHand = function (info) {
    var self = this;
    this.phase = "handOver";
    this.toAct = -1;
    this.street = "done";
    // Tournament eliminations
    if (this.mode === "sng") {
      var busted = this.players.filter(function (p) { return !p.out && p.stack <= 0; });
      // Bust order: smaller starting-of-hand stack... we use committed as proxy is gone; use seat order from button reversed.
      busted.sort(function (a, b) { return a.won - b.won; });
      busted.forEach(function (p) {
        p.out = true;
        var remaining = self.players.filter(function (q) { return !q.out; }).length;
        p.place = remaining + 1;
        self.finishOrder.push(p.id);
        self.note(p.name + " is out in place " + p.place + ".");
      });
      var alive = this.players.filter(function (p) { return !p.out; });
      if (alive.length <= 1 || this.players[0].out) {
        this.tournamentOver = true;
        if (alive.length === 1) { alive[0].place = 1; this.note(alive[0].name + " wins the tournament!"); }
      }
    }
    this.result = {
      handNo: this.handNo,
      showdown: info.showdown,
      board: this.board.slice(),
      pots: info.pots,
      players: this.players.filter(function (p) { return p.inHand; }).map(function (p) {
        return { id: p.id, name: p.name, cards: p.cards.slice(), shown: p.shown, folded: p.folded, won: p.won, handName: p.handName || "" };
      })
    };
    this.history.unshift({
      handNo: this.handNo,
      board: this.board.map(cardName).join(" "),
      lines: this.log.slice(),
      heroCards: this.players[0].cards.map(cardName).join(" "),
      heroWon: this.players[0].won
    });
    if (this.history.length > 30) this.history.pop();
  };

  // ---------- Computer players ----------
  // Uses only the bot's own cards, the board, bets, stacks and public actions.
  function preflopPercentile(c1, c2) {
    // Chen score mapped roughly to a 0..1 strength.
    var s = chenScore(c1, c2);
    return Math.max(0, Math.min(1, (s + 1) / 13));
  }

  PokerTable.prototype.equityEstimate = function (seat, samples) {
    var p = this.players[seat];
    var opponents = this.players.filter(function (q) { return q.inHand && !q.folded && q.id !== seat; }).length;
    if (this.board.length < 3) return null;
    var known = {};
    p.cards.concat(this.board).forEach(function (c) { known[c] = true; });
    var rest = freshDeck().filter(function (c) { return !known[c]; });
    var win = 0;
    for (var s = 0; s < samples; s++) {
      var pool = rest.slice();
      // partial shuffle
      var need = opponents * 2 + (5 - this.board.length);
      for (var i = 0; i < need; i++) {
        var j = i + randBelow(pool.length - i, this.rng);
        var t = pool[i]; pool[i] = pool[j]; pool[j] = t;
      }
      var board = this.board.slice();
      var k = opponents * 2;
      while (board.length < 5) board.push(pool[k++]);
      var mine = evaluate(p.cards.concat(board)).score;
      var lost = false, ties = 0;
      for (var o = 0; o < opponents; o++) {
        var os = evaluate([pool[o * 2], pool[o * 2 + 1]].concat(board)).score;
        var c = compareScores(os, mine);
        if (c > 0) { lost = true; break; }
        if (c === 0) ties++;
      }
      if (!lost) win += ties ? 1 / (ties + 1) : 1;
    }
    return win / samples;
  };

  PokerTable.prototype.positionFactor = function (seat) {
    // 0 = earliest, 1 = latest (button)
    var order = this.orderFromButton(); // left of button first ... button last
    var active = order.filter(function (i) { var p = this.players[i]; return p.inHand; }, this);
    var idx = active.indexOf(seat);
    return active.length <= 1 ? 1 : idx / (active.length - 1);
  };

  PokerTable.prototype.botDecide = function (seat) {
    var p = this.players[seat];
    var la = this.legalActions(seat);
    if (!la) return null;
    var st = STYLES[p.style] || STYLES.steady;
    var diff = this.difficulty;
    var noise = diff === "easy" ? 0.18 : diff === "sharp" ? 0.03 : 0.09;
    var rnd = randomFloat(this.rng);
    var pos = this.positionFactor(seat);
    var pot = this.potSize();
    var opponents = this.players.filter(function (q) { return q.inHand && !q.folded && q.id !== seat; }).length;

    function raiseTo(target) {
      var to = Math.round(target);
      if (to >= la.maxRaiseTo) return { action: "raise", amount: la.maxRaiseTo };
      if (to < la.minRaiseTo) to = la.minRaiseTo;
      return { action: "raise", amount: to };
    }
    var passive = function () { return la.check ? { action: "check" } : { action: "fold" }; };

    if (this.street === "preflop") {
      var pct = preflopPercentile(p.cards[0], p.cards[1]);
      var threshold = 1 - st.vpip - (pos - 0.5) * 0.14;
      if (opponents >= 4 && pos < 0.3) threshold += 0.04;
      threshold += (randomFloat(this.rng) - 0.5) * noise * 2;
      var raisesBefore = this.currentBet > this.bb;
      var strength = pct + (randomFloat(this.rng) - 0.5) * noise;
      if (la.toCall === 0) {
        if (la.canRaise && strength > threshold - 0.05) return raiseTo(this.bb * (2.5 + randomFloat(this.rng)));
        return { action: "check" };
      }
      if (!raisesBefore) {
        // limped pot or completing
        if (strength > threshold + 0.25 && la.canRaise && randomFloat(this.rng) < st.pfr + 0.2) return raiseTo(this.currentBet + this.bb * (2 + opponents * 0.5));
        if (strength > threshold - 0.08 || (la.toCall <= this.bb && strength > threshold - 0.2)) return { action: "call" };
        return passive();
      }
      var price = la.toCall / (pot + la.toCall);
      var premium = strength > 0.86;
      if (premium && la.canRaise && randomFloat(this.rng) < 0.7) {
        if (p.style === "tricky" && randomFloat(this.rng) < 0.3) return { action: "call" }; // slow play
        return raiseTo(this.currentBet * (2.4 + randomFloat(this.rng) * 0.8));
      }
      if (strength > threshold + 0.12 - price * 0.1) {
        if (la.canRaise && randomFloat(this.rng) < st.pfr * 0.5 && strength > 0.7) return raiseTo(this.currentBet * 2.6);
        return { action: "call" };
      }
      // occasional light 3-bet bluff from aggressive/tricky in position
      if (la.canRaise && pos > 0.5 && randomFloat(this.rng) < st.bluff * 0.5 && la.toCall < p.stack * 0.08) return raiseTo(this.currentBet * 2.8);
      if (strength > threshold - 0.05 && price < 0.12 + st.callSlack) return { action: "call" };
      return passive();
    }

    // Postflop
    var samples = diff === "sharp" ? 160 : 90;
    var eq = this.equityEstimate(seat, samples);
    eq += (randomFloat(this.rng) - 0.5) * noise;
    var made = evaluate(p.cards.concat(this.board)).score[0];
    if (la.toCall === 0) {
      if (!la.canRaise) return { action: "check" };
      var valueBet = eq > 0.62 - (opponents - 1) * 0.04;
      if (valueBet) {
        if (p.style === "tricky" && eq > 0.85 && randomFloat(this.rng) < 0.35) return { action: "check" }; // trap
        if (randomFloat(this.rng) < st.aggr + 0.2) return raiseTo(pot * (0.5 + randomFloat(this.rng) * 0.3) + (this.street === "river" ? pot * 0.15 : 0));
        return { action: "check" };
      }
      var bluffChance = st.bluff * (pos > 0.5 ? 1.4 : 0.8) * (opponents <= 2 ? 1 : 0.4) * (diff === "easy" ? 0.6 : 1);
      if (eq < 0.4 && made === 0 && randomFloat(this.rng) < bluffChance) return raiseTo(pot * 0.55);
      if (eq > 0.5 && randomFloat(this.rng) < st.aggr * 0.35) return raiseTo(pot * 0.5);
      return { action: "check" };
    }
    var odds = la.toCall / (pot + la.toCall);
    var margin = st.callSlack + (diff === "easy" ? 0.05 : 0);
    if (eq > 0.8 && la.canRaise && randomFloat(this.rng) < st.aggr + 0.15) {
      if (p.style === "tricky" && randomFloat(this.rng) < 0.3) return { action: "call" };
      return raiseTo(this.currentBet + pot * 0.75);
    }
    if (eq > 0.66 && la.canRaise && randomFloat(this.rng) < st.aggr * 0.6) return raiseTo(this.currentBet + pot * 0.7);
    if (eq >= odds + 0.04 - margin) {
      // big bets need stronger hands
      if (la.toCall > p.stack * 0.5 && eq < 0.55 && diff !== "easy") return { action: "fold" };
      return { action: "call" };
    }
    if (la.canRaise && eq < 0.3 && randomFloat(this.rng) < st.bluff * 0.35 && opponents === 1 && la.toCall < pot * 0.8) return raiseTo(this.currentBet + pot * 0.9);
    if (la.toCall <= this.bb && eq > odds - 0.05 && p.style === "loose") return { action: "call" };
    return { action: "fold" };
  };

  // Hint for the hero: current made hand or preflop description.
  PokerTable.prototype.heroHint = function () {
    var p = this.players[0];
    if (!p.cards || p.cards.length < 2 || !p.inHand) return "";
    if (this.board.length < 3) {
      var c1 = p.cards[0], c2 = p.cards[1];
      var r1 = cardRank(c1), r2 = cardRank(c2);
      var s = r1 === r2 ? "Pocket " + RANK_PLURAL[r1] : RANK_WORD[Math.max(r1, r2)] + "-" + RANK_WORD[Math.min(r1, r2)] + (cardSuit(c1) === cardSuit(c2) ? " suited" : " offsuit");
      var pct = preflopPercentile(c1, c2);
      return s + " · " + (pct > 0.75 ? "premium" : pct > 0.55 ? "strong" : pct > 0.38 ? "playable" : "weak");
    }
    var e = evaluate(p.cards.concat(this.board));
    var txt = e.name;
    if (this.board.length < 5) {
      var draws = drawInfo(p.cards, this.board);
      if (draws) txt += " · " + draws;
    }
    return txt;
  };
  function drawInfo(hole, board) {
    var all = hole.concat(board);
    var suits = [0, 0, 0, 0];
    all.forEach(function (c) { suits[cardSuit(c)]++; });
    var fd = suits.some(function (n) { return n === 4; });
    var mask = 0;
    all.forEach(function (c) { mask |= 1 << cardRank(c); });
    var outs = 0;
    for (var r = 0; r < 13; r++) {
      if (mask & (1 << r)) continue;
      if (straightHigh(mask | (1 << r)) >= 0) outs++;
    }
    var parts = [];
    if (fd) parts.push("flush draw");
    if (outs >= 2) parts.push("open-ended straight draw");
    else if (outs === 1) parts.push("gutshot straight draw");
    return parts.join(", ");
  }

  // Save / restore
  PokerTable.prototype.toJSON = function () {
    var copy = {};
    for (var k in this) if (k !== "rng") copy[k] = this[k];
    return copy;
  };
  PokerTable.fromJSON = function (data, rng) {
    var t = Object.create(PokerTable.prototype);
    for (var k in data) t[k] = data[k];
    t.rng = rng || null;
    return t;
  };

  // ---------- Blackjack ----------
  var BJ_DECKS = 6;
  function bjValue(c) { var r = cardRank(c); return r >= 8 && r <= 11 ? 10 : r + 2; }
  function bjTotal(cards) {
    var t = 0, aces = 0;
    cards.forEach(function (c) { if (cardRank(c) === 12) { aces++; t += 11; } else t += bjValue(c); });
    var soft = false;
    while (t > 21 && aces > 0) { t -= 10; aces--; }
    soft = aces > 0;
    return { total: t, soft: soft };
  }
  function isBlackjack(h) { return h.cards.length === 2 && !h.fromSplit && bjTotal(h.cards).total === 21; }

  function Blackjack(opts) {
    opts = opts || {};
    this.rng = opts.rng || null;
    this.shoe = [];
    this.cut = 0;
    this.needsShuffle = true;
    this.phase = "betting"; // betting, insurance, player, dealer, settle
    this.hands = [];
    this.dealer = [];
    this.dealerHoleHidden = true;
    this.spots = Math.max(1, Math.min(3, opts.spots || 1));
    this.bets = [10, 0, 0];
    this.active = 0;
    this.message = "Place your bets.";
    this.stats = { rounds: 0, hands: 0, wins: 0, losses: 0, pushes: 0, blackjacks: 0, wagered: 0, net: 0, streak: 0, bestStreak: 0 };
    this.roundLog = [];
    this.shuffleCount = 0;
    this.buildShoe();
  }
  Blackjack.prototype.buildShoe = function () {
    var s = [];
    for (var d = 0; d < BJ_DECKS; d++) for (var i = 0; i < 52; i++) s.push(i);
    shuffle(s, this.rng);
    this.shoe = s;
    // cut card placed with about 70-80% penetration
    var pen = 0.7 + randomFloat(this.rng) * 0.1;
    this.cutAt = Math.floor(s.length * pen);
    this.dealt = 0;
    this.needsShuffle = false;
    this.shuffleCount++;
    this.justShuffled = true;
  };
  Blackjack.prototype.draw = function () {
    var c = this.shoe.pop();
    this.dealt++;
    if (this.dealt >= this.cutAt) this.needsShuffle = true;
    return c;
  };
  Blackjack.prototype.cardsLeft = function () { return this.shoe.length; };

  Blackjack.prototype.deal = function (bets) {
    if (this.phase !== "betting" && this.phase !== "settle") return { ok: false, error: "Round in progress" };
    bets = bets || this.bets;
    var active = [];
    for (var i = 0; i < 3; i++) if (i < this.spots && bets[i] > 0) active.push(i);
    if (!active.length) return { ok: false, error: "Place a bet first" };
    var shuffled = false;
    if (this.needsShuffle) { this.buildShoe(); shuffled = true; }
    this.justShuffled = shuffled;
    this.bets = [bets[0] || 0, bets[1] || 0, bets[2] || 0];
    this.hands = active.map(function (i) { return { spot: i, cards: [], bet: bets[i], done: false, doubled: false, fromSplit: false, splitAces: false, result: "", payout: 0, insurance: 0, insuranceWin: 0 }; });
    this.dealer = [];
    this.dealerHoleHidden = true;
    this.roundLog = [];
    for (var r = 0; r < 2; r++) {
      for (var h = 0; h < this.hands.length; h++) this.hands[h].cards.push(this.draw());
      this.dealer.push(this.draw());
    }
    this.active = 0;
    var up = this.dealer[0];
    if (cardRank(up) === 12) { this.phase = "insurance"; this.message = "Dealer shows an Ace. Insurance?"; return { ok: true, shuffled: shuffled }; }
    if (bjValue(up) === 10 && bjTotal(this.dealer).total === 21) { this.dealerHoleHidden = false; this.settleRound(); return { ok: true, shuffled: shuffled }; }
    this.startPlay();
    return { ok: true, shuffled: shuffled };
  };

  Blackjack.prototype.insurance = function (take) {
    if (this.phase !== "insurance") return { ok: false };
    var self = this;
    if (take) this.hands.forEach(function (h) { h.insurance = h.bet / 2; });
    var dealerBJ = bjTotal(this.dealer).total === 21;
    if (dealerBJ) {
      this.dealerHoleHidden = false;
      this.hands.forEach(function (h) { if (h.insurance) h.insuranceWin = h.insurance * 3; });
      this.settleRound();
      return { ok: true, dealerBJ: true };
    }
    if (bjValue(this.dealer[0]) === 10 && false) {}
    this.startPlay();
    return { ok: true, dealerBJ: false };
  };

  Blackjack.prototype.startPlay = function () {
    var self = this;
    this.phase = "player";
    this.hands.forEach(function (h) { if (isBlackjack(h)) { h.done = true; h.result = "blackjack"; } });
    this.active = this.nextOpenHand(0, true);
    if (this.active < 0) { this.dealerPlay(); return; }
    this.message = "Your move.";
  };
  Blackjack.prototype.nextOpenHand = function (from, inclusive) {
    for (var i = inclusive ? from : from + 1; i < this.hands.length; i++) if (!this.hands[i].done) return i;
    return -1;
  };
  Blackjack.prototype.currentHand = function () { return this.phase === "player" ? this.hands[this.active] : null; };

  Blackjack.prototype.options = function () {
    var h = this.currentHand();
    if (!h) return { hit: false, stand: false, double: false, split: false };
    var two = h.cards.length === 2;
    return {
      hit: !h.splitAces,
      stand: true,
      double: two && !h.splitAces,
      split: two && cardRank(h.cards[0]) === cardRank(h.cards[1]) && this.hands.length < 3 && !(h.splitAces)
    };
  };

  Blackjack.prototype.afterAction = function () {
    var n = this.nextOpenHand(this.active, false);
    if (n < 0) n = this.nextOpenHand(0, true);
    if (n < 0) { this.dealerPlay(); return; }
    this.active = n;
  };

  Blackjack.prototype.hit = function () {
    var h = this.currentHand();
    if (!h || !this.options().hit) return { ok: false };
    h.cards.push(this.draw());
    var t = bjTotal(h.cards);
    if (t.total > 21) { h.done = true; h.result = "bust"; this.afterAction(); }
    else if (t.total === 21) { h.done = true; this.afterAction(); }
    return { ok: true };
  };
  Blackjack.prototype.stand = function () {
    var h = this.currentHand();
    if (!h) return { ok: false };
    h.done = true;
    this.afterAction();
    return { ok: true };
  };
  Blackjack.prototype.double = function () {
    var h = this.currentHand();
    if (!h || !this.options().double) return { ok: false };
    h.bet *= 2; h.doubled = true;
    h.cards.push(this.draw());
    if (bjTotal(h.cards).total > 21) h.result = "bust";
    h.done = true;
    this.afterAction();
    return { ok: true };
  };
  Blackjack.prototype.split = function () {
    var h = this.currentHand();
    if (!h || !this.options().split) return { ok: false };
    var aces = cardRank(h.cards[0]) === 12;
    var moved = h.cards.pop();
    var nh = { spot: h.spot, cards: [moved], bet: h.bet, done: false, doubled: false, fromSplit: true, splitAces: aces, result: "", payout: 0, insurance: 0, insuranceWin: 0 };
    h.fromSplit = true;
    h.splitAces = aces;
    h.cards.push(this.draw());
    nh.cards.push(this.draw());
    this.hands.splice(this.active + 1, 0, nh);
    var self = this;
    [h, nh].forEach(function (x) {
      if (aces) x.done = true; // split aces get one card each
      else if (bjTotal(x.cards).total === 21) x.done = true;
    });
    if (h.done) this.afterAction();
    return { ok: true };
  };

  Blackjack.prototype.dealerPlay = function () {
    this.phase = "dealer";
    this.dealerHoleHidden = false;
    var anyLive = this.hands.some(function (h) { return h.result !== "bust" && h.result !== "blackjack"; });
    if (anyLive) {
      // Dealer stands on soft 17.
      while (bjTotal(this.dealer).total < 17) this.dealer.push(this.draw());
    }
    this.settleRound();
  };

  Blackjack.prototype.settleRound = function () {
    var self = this;
    this.phase = "settle";
    this.dealerHoleHidden = false;
    var dt = bjTotal(this.dealer).total;
    var dealerBJ = this.dealer.length === 2 && dt === 21;
    var net = 0, wagered = 0;
    this.hands.forEach(function (h) {
      var pt = bjTotal(h.cards).total;
      var pbj = isBlackjack(h);
      var stake = h.bet + h.insurance;
      wagered += stake;
      var ret = 0; // chips returned including stake
      if (pbj && dealerBJ) { h.result = "push"; ret = h.bet; }
      else if (pbj) { h.result = "blackjack"; ret = h.bet + h.bet * 1.5; }
      else if (dealerBJ) { h.result = "lose"; ret = 0; }
      else if (pt > 21) { h.result = "bust"; ret = 0; }
      else if (dt > 21 || pt > dt) { h.result = "win"; ret = h.bet * 2; }
      else if (pt === dt) { h.result = "push"; ret = h.bet; }
      else { h.result = "lose"; ret = 0; }
      ret += h.insuranceWin;
      h.payout = ret; // total chips handed back
      h.net = ret - stake;
      net += h.net;
      var s = self.stats;
      s.hands++;
      if (h.result === "win" || h.result === "blackjack") { s.wins++; if (h.result === "blackjack") s.blackjacks++; }
      else if (h.result === "push") s.pushes++;
      else s.losses++;
    });
    this.stats.rounds++;
    this.stats.wagered += wagered;
    this.stats.net += net;
    if (net > 0) { this.stats.streak = Math.max(0, this.stats.streak) + 1; this.stats.bestStreak = Math.max(this.stats.bestStreak, this.stats.streak); }
    else if (net < 0) this.stats.streak = Math.min(0, this.stats.streak) - 1;
    this.roundNet = net;
    this.message = net > 0 ? "You win " + fmtChips(net) + "!" : net < 0 ? "Dealer wins this round." : "Push.";
  };

  function fmtChips(n) { return (Math.round(n * 2) / 2).toLocaleString("en-US"); }

  // Basic strategy for 6 decks, dealer stands on soft 17, double after split allowed, no surrender.
  // Returns "H", "S", "D" (double, else hit), "Ds" (double, else stand), "P" (split).
  function basicStrategy(cards, dealerUp, canDouble, canSplit) {
    var up = bjValue(dealerUp); // 2..10, ace = 11
    var pair = cards.length === 2 && cardRank(cards[0]) === cardRank(cards[1]);
    if (canSplit && pair) {
      var r = cardRank(cards[0]);
      if (r === 12) return "P";                                   // aces
      if (r === 7) return (up <= 6 || up === 8 || up === 9) ? "P" : "S"; // nines
      if (r === 6) return "P";                                   // eights
      if (r === 5) return up <= 7 ? "P" : "H";                   // sevens
      if (r === 4) return up <= 6 ? "P" : "H";                   // sixes (DAS)
      if (r === 3) { /* fives: play as a hard 10 */ }
      else if (r === 2) return (up === 5 || up === 6) ? "P" : "H"; // fours (DAS)
      else if (r === 1 || r === 0) return up <= 7 ? "P" : "H";   // threes, twos (DAS)
      /* fives: fall through and play as a hard 10 */
    }
    var t = bjTotal(cards);
    var hasAce = cards.some(function (c) { return cardRank(c) === 12; });
    if (t.soft && hasAce && t.total <= 21) {
      var s = t.total;
      if (s >= 20) return "S";
      if (s === 19) return (up === 6 && canDouble) ? "Ds" : "S";
      if (s === 18) {
        if (up >= 3 && up <= 6 && canDouble) return "Ds";
        if (up === 2 || up === 7 || up === 8) return "S";
        return "H";
      }
      if (s === 17) return (up >= 3 && up <= 6 && canDouble) ? "D" : "H";
      if (s === 16 || s === 15) return (up >= 4 && up <= 6 && canDouble) ? "D" : "H";
      if (s === 14 || s === 13) return (up >= 5 && up <= 6 && canDouble) ? "D" : "H";
      return "H";
    }
    var h = t.total;
    if (h >= 17) return "S";
    if (h >= 13) return up <= 6 ? "S" : "H";
    if (h === 12) return up >= 4 && up <= 6 ? "S" : "H";
    if (h === 11) return canDouble && up <= 10 ? "D" : "H";
    if (h === 10) return canDouble && up <= 9 ? "D" : "H";
    if (h === 9) return canDouble && up >= 3 && up <= 6 ? "D" : "H";
    return "H";
  }

  function strategyLabel(code) {
    return { H: "Hit", S: "Stand", D: "Double", Ds: "Double", P: "Split" }[code] || code;
  }

  Blackjack.prototype.toJSON = function () {
    var copy = {};
    for (var k in this) if (k !== "rng") copy[k] = this[k];
    return copy;
  };
  Blackjack.fromJSON = function (data, rng) {
    var b = Object.create(Blackjack.prototype);
    for (var k in data) b[k] = data[k];
    b.rng = rng || null;
    return b;
  };

  var api = {
    randBelow: randBelow, shuffle: shuffle, freshDeck: freshDeck, parseCard: parseCard, parseCards: parseCards, cardName: cardName, cardRank: cardRank, cardSuit: cardSuit,
    evaluate: evaluate, eval5: eval5, compareScores: compareScores, handName: handName, CATEGORY_NAMES: CATEGORY_NAMES,
    buildSidePots: buildSidePots, splitAmount: splitAmount,
    PokerTable: PokerTable, STYLES: STYLES, SNG_LEVELS: SNG_LEVELS, chenScore: chenScore,
    Blackjack: Blackjack, bjTotal: bjTotal, bjValue: bjValue, isBlackjack: isBlackjack, basicStrategy: basicStrategy, strategyLabel: strategyLabel,
    CASH_START: CASH_START, SNG_START: SNG_START
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.EV_CARD_ENGINE = api;
})(typeof window !== "undefined" ? window : globalThis);
