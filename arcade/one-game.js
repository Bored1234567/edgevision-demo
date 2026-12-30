/* EdgeVision One — original card game. Rules engine, fair computer players and interface. */
(function (root, factory) {
  "use strict";
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.EV_ONE = api;
})(typeof window !== "undefined" ? window : globalThis, function (root) {
  "use strict";

  var COLORS = [
    { name: "Magenta", shape: "crescent", hex: "#ff62b4", dark: "#5c1148" },
    { name: "Cyan", shape: "star", hex: "#35e6ef", dark: "#084c59" },
    { name: "Amber", shape: "triangle", hex: "#ffb347", dark: "#633b08" },
    { name: "Violet", shape: "cross", hex: "#b79aff", dark: "#39236f" }
  ];
  var ACTIONS = {
    freeze: { name: "Freeze", points: 20, desc: "The next player loses a turn." },
    rebound: { name: "Rebound", points: 20, desc: "Play changes direction. With two players, you go again." },
    surge: { name: "Twin Surge", points: 20, desc: "The next player takes two cards and loses a turn." },
    prism: { name: "Prism", points: 50, desc: "Play on anything and choose the next color." },
    nova: { name: "Supernova", points: 50, desc: "Choose any color. The next player takes four cards and loses a turn." }
  };
  var PERSONALITIES = [
    { name: "Comet Bot", style: "Bold", tip: "Loves attack cards and goes after the leader.", icon: "☄" },
    { name: "Pixel Bot", style: "Careful", tip: "Builds around one color and saves special cards.", icon: "◈" },
    { name: "Orbit Bot", style: "Playful", tip: "Likes turning the table around and changing colors.", icon: "◉" }
  ];
  var DEFAULT_RULES = { stacking: false, drawUntil: false, sevenZero: false, jumpIn: false };

  // ---------- unbiased randomness ----------
  var pool = new Uint32Array(128), poolPos = pool.length;
  function random32() {
    if (poolPos >= pool.length) {
      var c = root.crypto || (typeof crypto !== "undefined" ? crypto : null);
      if (!c || !c.getRandomValues) throw new Error("Secure randomness is unavailable.");
      c.getRandomValues(pool);
      poolPos = 0;
    }
    return pool[poolPos++];
  }
  function unbiased(n, source) {
    if (!Number.isInteger(n) || n < 1 || n > 4294967296) throw new Error("Invalid random range.");
    if (n === 1) return 0;
    var limit = 4294967296 - (4294967296 % n);
    var x;
    do { x = (source || random32)(); } while (x >= limit);
    return x % n;
  }
  var cryptoInt = function (n) { return unbiased(n); };
  var rnd = cryptoInt;
  function randomChance() { return rnd(10000) / 10000; }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = rnd(i + 1), t = a[i];
      a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  var DECK = [];
  (function () {
    function add(color, value) { DECK.push({ id: DECK.length, color: color, value: value }); }
    for (var c = 0; c < 4; c++) {
      add(c, 0);
      var vals = [1, 2, 3, 4, 5, 6, 7, 8, 9, "freeze", "rebound", "surge"];
      vals.forEach(function (v) { add(c, v); add(c, v); });
    }
    for (var w = 0; w < 4; w++) { add(null, "prism"); add(null, "nova"); }
  })();

  function isWild(card) { return card && card.color === null; }
  function isNumeric(card) { return typeof card.value === "number"; }
  function cardPoints(card) { return isNumeric(card) ? card.value : ACTIONS[card.value].points; }
  function handPoints(hand) { return hand.reduce(function (n, id) { return n + cardPoints(DECK[id]); }, 0); }
  function drawAmount(card) { return card.value === "surge" ? 2 : card.value === "nova" ? 4 : 0; }
  function cardName(card) {
    if (isWild(card)) return ACTIONS[card.value].name;
    return COLORS[card.color].name + " " + (isNumeric(card) ? card.value : ACTIONS[card.value].name);
  }
  function step(s, from, n) {
    var count = s.players.length;
    return (((from + s.dir * (n == null ? 1 : n)) % count) + count) % count;
  }
  function top(s) { return DECK[s.discard[s.discard.length - 1]]; }
  function fail(msg) { return { ok: false, error: msg }; }

  function log(s, text, event) {
    s.log.push(text);
    if (s.log.length > 30) s.log.shift();
    s.last = text;
    if (event) {
      s.seq++;
      event.seq = s.seq;
      s.events.push(event);
      if (s.events.length > 40) s.events.shift();
    }
  }
  function event(s, e) {
    s.seq++;
    e.seq = s.seq;
    s.events.push(e);
    if (s.events.length > 40) s.events.shift();
  }

  function normalizeConfig(cfg) {
    cfg = cfg || {};
    var rules = {};
    Object.keys(DEFAULT_RULES).forEach(function (k) { rules[k] = !!(cfg.rules && cfg.rules[k]); });
    var count = Number(cfg.count);
    if ([2, 3, 4].indexOf(count) < 0) count = 4;
    return {
      mode: cfg.mode === "pass" ? "pass" : "cpu",
      count: count,
      difficulty: ["easy", "normal", "hard"].indexOf(cfg.difficulty) >= 0 ? cfg.difficulty : "normal",
      match: cfg.match === "points" ? "points" : "quick",
      target: [150, 300, 500].indexOf(Number(cfg.target)) >= 0 ? Number(cfg.target) : 300,
      rules: rules
    };
  }

  function create(cfg) {
    cfg = normalizeConfig(cfg);
    var players = [];
    for (var i = 0; i < cfg.count; i++) {
      var cpu = cfg.mode === "cpu" && i > 0;
      players.push({
        name: cfg.mode === "pass" ? "Player " + (i + 1) : i === 0 ? "You" : PERSONALITIES[i - 1].name,
        cpu: cpu,
        personality: cpu ? i - 1 : -1,
        hand: [], total: 0, safe: false, exposed: false
      });
    }
    var s = {
      version: 1,
      id: Date.now().toString(36) + "-" + random32().toString(36) + "-" + random32().toString(36),
      config: cfg, players: players, round: 0, dealer: rnd(cfg.count),
      seq: 0, events: [], log: [], phase: "", rewarded: false,
      stats: { reshuffles: 0, turns: 0 }
    };
    s.dealer = (s.dealer + cfg.count - 1) % cfg.count;
    startRound(s);
    // First match starts with player one, which makes the opening easier to follow.
    s.dealer = cfg.count - 1;
    s.turn = 0;
    return s;
  }

  function startRound(s) {
    s.round++;
    s.draw = shuffle(DECK.map(function (c) { return c.id; }));
    s.discard = [];
    s.dir = 1; s.pending = 0; s.drawnId = null; s.phase = "play";
    s.result = null; s.stalls = 0; s.events = [];
    s.players.forEach(function (p) { p.hand = []; p.safe = false; p.exposed = false; });
    if (s.round > 1) s.dealer = (s.dealer + 1) % s.players.length;
    else s.dealer = s.players.length - 1;
    s.turn = (s.dealer + 1) % s.players.length;
    for (var k = 0; k < 7; k++) {
      for (var j = 0; j < s.players.length; j++) {
        s.players[(s.turn + j) % s.players.length].hand.push(s.draw.pop());
      }
    }
    var skipped = [];
    while (!isNumeric(DECK[s.draw[s.draw.length - 1]])) skipped.push(s.draw.pop());
    s.discard.push(s.draw.pop());
    if (skipped.length) {
      // Reinsert set-aside action cards at random positions below the top.
      skipped.forEach(function (id) { s.draw.splice(rnd(s.draw.length + 1), 0, id); });
    }
    s.color = top(s).color;
    s.missing = s.players.map(function () { return [false, false, false, false]; });
    log(s, "Round " + s.round + " begins. Everyone has seven cards.", { type: "deal" });
  }

  function nextRound(s) {
    if (s.phase !== "roundEnd") return fail("This round is not finished.");
    startRound(s);
    return { ok: true };
  }

  function refill(s) {
    if (s.draw.length || s.discard.length <= 1) return;
    var keep = s.discard.pop();
    s.draw = shuffle(s.discard);
    s.discard = [keep];
    s.stats.reshuffles++;
    log(s, "The discard pile was shuffled into a fresh draw pile.", { type: "shuffle" });
  }

  function take(s, pi, count, kind) {
    var p = s.players[pi], got = [];
    for (var i = 0; i < count; i++) {
      refill(s);
      if (!s.draw.length) break;
      var id = s.draw.pop();
      p.hand.push(id);
      got.push(id);
    }
    if (got.length) {
      p.safe = false;
      p.exposed = false;
      event(s, { type: "draw", player: pi, count: got.length, kind: kind || "draw" });
    }
    return got;
  }

  // Only public table information plus the viewing player's own hand are exposed.
  function view(s, pi) {
    return {
      me: pi,
      hand: s.players[pi].hand.slice(),
      top: top(s),
      color: s.color,
      dir: s.dir,
      turn: s.turn,
      phase: s.phase,
      pending: s.pending,
      drawnId: s.drawnId,
      rules: Object.assign({}, s.config.rules),
      difficulty: s.config.difficulty,
      drawCount: s.draw.length,
      discards: s.discard.slice(),
      players: s.players.map(function (p, i) {
        return {
          name: p.name, count: p.hand.length, total: p.total,
          exposed: p.exposed, safe: p.safe, cpu: p.cpu,
          missing: s.missing[i].slice()
        };
      }),
      personality: s.players[pi].personality
    };
  }

  function basicMatch(v, card) {
    if (isWild(card)) return true;
    return card.color === v.color || card.value === v.top.value;
  }

  function legalView(v, id, pi) {
    if (pi == null) pi = v.me;
    if (v.phase !== "play" && v.phase !== "drawn") return false;
    var card = DECK[id];
    if (!card) return false;
    if (pi !== v.turn) {
      if (!v.rules.jumpIn || v.phase !== "play") return false;
      if (isWild(card) || isWild(v.top)) return false;
      if (card.color !== v.top.color || card.value !== v.top.value) return false;
      if (v.pending) {
        if (!v.rules.stacking || !drawAmount(card)) return false;
        return drawAmount(card) >= drawAmount(v.top);
      }
      return true;
    }
    if (v.phase === "drawn" && id !== v.drawnId) return false;
    if (v.pending) {
      if (!v.rules.stacking) return false;
      var amount = drawAmount(card);
      if (!amount) return false;
      if (amount < drawAmount(v.top)) return false;
      return basicMatch(v, card);
    }
    return basicMatch(v, card);
  }

  function canPlay(s, pi, id) {
    if (!s.players[pi] || s.players[pi].hand.indexOf(id) < 0) return false;
    return legalView({
      me: pi, hand: s.players[pi].hand, top: top(s), color: s.color,
      turn: s.turn, phase: s.phase, pending: s.pending, drawnId: s.drawnId,
      rules: s.config.rules
    }, id, pi);
  }
  function legal(s, pi) {
    return s.players[pi].hand.filter(function (id) { return canPlay(s, pi, id); });
  }
  function active(s) { return s.phase === "play" || s.phase === "drawn"; }

  function cards(n) { return n + (n === 1 ? " card" : " cards"); }
  function verb(s, pi, singular, plural) { return s.players[pi].name === "You" ? plural : singular; }

  function beginAction(s) {
    // The announcement window closes when another turn action starts.
    s.players.forEach(function (p) { p.exposed = false; });
    s.drawnId = null;
    s.phase = "play";
    s.stats.turns++;
  }

  function resolvePending(s, pi) {
    var amount = s.pending;
    s.pending = 0;
    var got = take(s, pi, amount, "penalty");
    var text = s.players[pi].name + " " + verb(s, pi, "takes", "take") + " " + cards(got.length) + " and " + verb(s, pi, "loses", "lose") + " a turn.";
    log(s, text);
  }

  function finishRound(s, winner, exhausted) {
    var points = 0;
    if (exhausted) {
      var best = Infinity;
      s.players.forEach(function (p, i) {
        var hp = handPoints(p.hand);
        if (hp < best) { best = hp; winner = i; }
      });
    }
    var breakdown = s.players.map(function (p, i) {
      var n = handPoints(p.hand);
      if (i !== winner) points += n;
      return n;
    });
    s.players[winner].total += points;
    s.players.forEach(function (p) { p.exposed = false; });
    s.pending = 0;
    s.drawnId = null;
    var matchOver = s.config.match === "quick" || s.players[winner].total >= s.config.target;
    s.result = { winner: winner, points: points, breakdown: breakdown, exhausted: !!exhausted };
    s.phase = matchOver ? "matchEnd" : "roundEnd";
    log(s, (exhausted ? "No more moves are possible. " : "") + s.players[winner].name + " " + verb(s, winner, "wins", "win") + " the round and " + verb(s, winner, "scores", "score") + " " + points + " points.", { type: "end", player: winner });
  }

  function swapEffects(s) {
    s.players.forEach(function (p, i) {
      p.safe = p.hand.length === 1 && p.safe;
      p.exposed = false;
      s.missing[i] = [false, false, false, false];
    });
  }

  function play(s, pi, id, choice) {
    choice = choice || {};
    if (!active(s)) return fail("The round is over.");
    if (!canPlay(s, pi, id)) return fail("That card cannot be played now.");
    var card = DECK[id], p = s.players[pi];
    var remaining = p.hand.length - 1;
    if (isWild(card) && [0, 1, 2, 3].indexOf(choice.color) < 0) return fail("Choose a color.");
    var wantsSwap = s.config.rules.sevenZero && card.value === 7 && remaining > 0;
    if (wantsSwap && (!Number.isInteger(choice.target) || choice.target === pi || !s.players[choice.target])) return fail("Choose a player to swap with.");

    var jumped = pi !== s.turn;
    var wasPending = s.pending;
    beginAction(s);
    s.turn = pi;
    p.hand.splice(p.hand.indexOf(id), 1);
    s.discard.push(id);
    s.color = isWild(card) ? choice.color : card.color;
    s.missing[pi][s.color] = false;
    s.stalls = 0;
    log(s, p.name + (jumped ? " " + verb(s, pi, "jumps", "jump") + " in and " : " ") + verb(s, pi, "plays", "play") + " " + cardName(card) + (isWild(card) ? ", choosing " + COLORS[s.color].name : "") + ".", { type: "play", player: pi, card: id, jump: jumped });

    var amount = drawAmount(card);
    var next = step(s, pi, 1);

    if (p.hand.length === 0) {
      if (amount) {
        s.pending = wasPending + amount;
        resolvePending(s, next);
      }
      p.safe = false;
      finishRound(s, pi, false);
      return { ok: true };
    }

    p.exposed = p.hand.length === 1 && !p.safe;
    if (p.hand.length !== 1) p.safe = false;

    if (card.value === "freeze") {
      log(s, s.players[next].name + " " + verb(s, next, "is", "are") + " frozen for a turn.");
      s.turn = step(s, pi, 2);
    } else if (card.value === "rebound") {
      s.dir *= -1;
      if (s.players.length === 2) s.turn = pi;
      else s.turn = step(s, pi, 1);
      log(s, s.players.length === 2 ? "Rebound! " + p.name + " " + verb(s, pi, "plays", "play") + " again." : "Rebound! The direction has changed.", { type: "reverse" });
    } else if (amount) {
      if (s.config.rules.stacking) {
        s.pending = wasPending + amount;
        s.turn = next;
        log(s, s.players[next].name + " " + verb(s, next, "faces", "face") + " a stack of " + cards(s.pending) + ".");
      } else {
        s.pending = amount;
        resolvePending(s, next);
        s.turn = step(s, pi, 2);
      }
    } else {
      s.turn = next;
    }

    if (wantsSwap) {
      var target = s.players[choice.target];
      var h = p.hand; p.hand = target.hand; target.hand = h;
      swapEffects(s);
      // A swapped hand with one card is publicly protected: the player did not choose it by discarding.
      p.safe = p.hand.length === 1;
      target.safe = target.hand.length === 1;
      log(s, p.name + " " + verb(s, pi, "swaps", "swap") + " hands with " + (target.name === "You" ? "you" : target.name) + ".", { type: "swap" });
    } else if (s.config.rules.sevenZero && card.value === 0) {
      var old = s.players.map(function (q) { return q.hand; });
      s.players.forEach(function (q, i) { s.players[step(s, i, 1)].hand = old[i]; });
      swapEffects(s);
      s.players.forEach(function (q) { q.safe = q.hand.length === 1; });
      log(s, "Every hand moves to the next player in the current direction.", { type: "swap" });
    }
    return { ok: true };
  }

  function endPass(s, pi, progressed) {
    s.turn = step(s, pi, 1);
    s.phase = "play";
    s.drawnId = null;
    if (progressed) s.stalls = 0;
    else s.stalls++;
    if (s.stalls >= s.players.length * 2) finishRound(s, 0, true);
  }

  function draw(s, pi) {
    if (!active(s) || s.turn !== pi) return fail("It is not your turn.");
    if (s.phase === "drawn") return fail("Play the card you drew or keep it.");
    beginAction(s);
    var p = s.players[pi];
    if (s.pending) {
      resolvePending(s, pi);
      s.turn = step(s, pi, 1);
      s.stalls = 0;
      return { ok: true };
    }
    s.missing[pi][s.color] = false;
    // Record only what an observer can infer: a player who draws may lack the current color.
    s.missing[pi][s.color] = true;

    var got = [], playable = null;
    for (;;) {
      var one = take(s, pi, 1, "draw");
      if (!one.length) break;
      got.push(one[0]);
      if (basicMatch({ color: s.color, top: top(s) }, DECK[one[0]])) { playable = one[0]; break; }
      if (!s.config.rules.drawUntil) break;
    }
    log(s, got.length ? p.name + " " + verb(s, pi, "draws", "draw") + " " + cards(got.length) + "." : "There are no cards left to draw.");
    if (playable !== null) {
      s.phase = "drawn";
      s.drawnId = playable;
      s.drawProgress = got.length;
    } else {
      endPass(s, pi, got.length > 0);
    }
    return { ok: true, drawn: got.length };
  }

  function pass(s, pi) {
    if (s.phase !== "drawn" || s.turn !== pi) return fail("Nothing to keep.");
    var progressed = (s.drawProgress || 0) > 0;
    log(s, s.players[pi].name + " " + verb(s, pi, "keeps", "keep") + " the drawn card.");
    endPass(s, pi, progressed);
    return { ok: true };
  }

  function canCall(s, pi) {
    if (!active(s) || !s.players[pi]) return false;
    var p = s.players[pi];
    if (p.hand.length === 1) return p.exposed;
    return p.hand.length === 2 && !p.safe && (s.turn === pi || legal(s, pi).length > 0);
  }
  function callOne(s, pi) {
    if (!canCall(s, pi)) return fail("Call One! when you have two cards on your turn or have just gone down to one.");
    var p = s.players[pi];
    p.safe = true; p.exposed = false;
    log(s, p.name + " " + verb(s, pi, "calls", "call") + " One!", { type: "call", player: pi });
    return { ok: true };
  }
  function canCatch(s, catcher, target) {
    return active(s) && !!s.players[catcher] && !!s.players[target] && catcher !== target &&
      s.players[target].exposed && s.players[target].hand.length === 1;
  }
  function catchPlayer(s, catcher, target) {
    if (!canCatch(s, catcher, target)) return fail("Nobody can be caught right now.");
    var got = take(s, target, 2, "caught");
    s.players[target].exposed = false;
    s.players[target].safe = false;
    log(s, s.players[catcher].name + " " + verb(s, catcher, "catches", "catch") + " " + (s.players[target].name === "You" ? "you" : s.players[target].name) + " without calling One! Penalty: " + cards(got.length) + ".", { type: "catch", player: target, by: catcher });
    return { ok: true };
  }

  // ---------- computer players ----------
  function colorCounts(hand) {
    var counts = [0, 0, 0, 0];
    hand.forEach(function (id) { var c = DECK[id]; if (c.color !== null) counts[c.color]++; });
    return counts;
  }
  function chooseColor(v, hand) {
    var counts = colorCounts(hand);
    var iNext = ((v.me + v.dir) % v.players.length + v.players.length) % v.players.length;
    var best = -Infinity, choices = [];
    for (var c = 0; c < 4; c++) {
      var score = counts[c] * 2;
      if (v.difficulty !== "easy") {
        hand.forEach(function (id) {
          if (DECK[id].color === c) score += cardPoints(DECK[id]) / 40;
        });
      }
      if (v.difficulty === "hard") {
        if (v.players[iNext].missing[c]) score += v.players[iNext].count <= 2 ? 5 : 2;
        v.players.forEach(function (p, i) {
          if (i !== v.me && p.missing[c]) score += p.count <= 2 ? 1.5 : 0.4;
        });
      }
      score += randomChance() * (v.difficulty === "easy" ? 2 : 0.15);
      if (score > best) { best = score; choices = [c]; }
    }
    return choices[0];
  }

  // Receives a filtered view only; never the full game state.
  function decide(v) {
    var me = v.me, hand = v.hand;
    var options = hand.filter(function (id) { return legalView(v, id, me); });
    if (!options.length) {
      if (v.me !== v.turn) return { type: "none" };
      if (v.phase === "drawn") return { type: "pass" };
      return { type: "draw" };
    }
    var n = v.players.length;
    var next = ((me + v.dir) % n + n) % n;
    var prev = ((me - v.dir) % n + n) % n;
    var target = -1, smallest = Infinity;
    for (var i = 0; i < n; i++) {
      if (i === me) continue;
      var size = v.players[i].count;
      if (size < smallest) { smallest = size; target = i; }
    }
    var chosen;
    if (v.difficulty === "easy" && randomChance() < 0.65) {
      chosen = options[rnd(options.length)];
    } else {
      var best = -Infinity;
      options.forEach(function (id) {
        var c = DECK[id];
        var rest = hand.filter(function (x) { return x !== id; });
        var counts = colorCounts(rest);
        var score = 0;
        var danger = v.players[next].count <= 2;
        if (c.color !== null) score += counts[c.color] * (v.personality === 1 ? 2.4 : 1.6);
        else {
          var col = 0;
          for (var k = 1; k < 4; k++) if (counts[k] > counts[col]) col = k;
          score += counts[col] * 0.8 - 5;
        }
        if (v.difficulty === "hard") score += cardPoints(c) / 12;
        if (drawAmount(c) || c.value === "freeze") {
          score += v.personality === 0 ? 3.5 : 1;
          if (danger) score += 9;
        }
        if (c.value === "rebound") {
          score += v.personality === 2 ? 3.5 : 0.7;
          if (n === 2) score += 3;
          if (n > 2 && danger) score += 6;
          if (n > 2 && v.players[prev].count <= 2) score -= 5;
        }
        if (c.value === "nova" && v.personality === 0) score += 2;
        if (isWild(c) && hand.length <= 3) score += 2;
        if (v.difficulty === "hard") {
          var possible = c.color !== null ? [c.color] : [0, 1, 2, 3];
          var bonus = 0;
          possible.forEach(function (k) {
            if (v.players[next].missing[k]) bonus = Math.max(bonus, danger ? 7 : 2.5);
          });
          score += bonus;
          // Prefer a color that still has matching cards left outside the visible discard pile.
          if (c.color !== null) {
            var seen = 0;
            v.discards.forEach(function (d) { if (DECK[d].color === c.color) seen++; });
            score += (25 - seen) / 15;
          }
        }
        if (v.rules.sevenZero && c.value === 7) score += (smallest < rest.length ? 8 + (rest.length - smallest) : -2);
        if (v.rules.sevenZero && c.value === 0) score += (v.players[prev].count < rest.length ? 6 : -2);
        if (v.pending) score += 6;
        if (!rest.length) score += 1000;
        score += randomChance() * (v.difficulty === "hard" ? 0.4 : v.difficulty === "normal" ? 2 : 4);
        if (score > best) { best = score; chosen = id; }
      });
    }
    var card = DECK[chosen];
    var move = { type: "play", card: chosen, color: null, target: null };
    if (isWild(card)) {
      move.color = chooseColor(v, hand.filter(function (x) { return x !== chosen; }));
    }
    if (v.rules.sevenZero && card.value === 7) {
      move.target = target;
      if (v.difficulty === "easy") {
        var others = [];
        for (var j = 0; j < n; j++) if (j !== me) others.push(j);
        move.target = others[rnd(others.length)];
      }
    }
    return move;
  }

  function cpuCatch(s, catcher) {
    var diff = s.config.difficulty;
    var chance = diff === "easy" ? 0.25 : diff === "normal" ? 0.6 : 0.9;
    if (s.players[catcher].personality === 0) chance += 0.08;
    if (s.players[catcher].personality === 2) chance -= 0.08;
    for (var t = 0; t < s.players.length; t++) {
      if (canCatch(s, catcher, t) && randomChance() < chance) {
        catchPlayer(s, catcher, t);
        return true;
      }
    }
    return false;
  }

  function forgetChance(s, pi) {
    var d = s.config.difficulty;
    var f = d === "easy" ? 0.5 : d === "normal" ? 0.3 : 0.12;
    if (s.players[pi].personality === 1) f *= 0.65;
    if (s.players[pi].personality === 2) f *= 1.25;
    return f;
  }

  function execute(s, pi, move) {
    if (move.type === "play") return play(s, pi, move.card, { color: move.color, target: move.target });
    if (move.type === "draw") return draw(s, pi);
    if (move.type === "pass") return pass(s, pi);
    return fail("No move.");
  }

  function cpuTurn(s, pi, options) {
    options = options || {};
    if (pi == null) pi = s.turn;
    if (!active(s)) return fail("The round is over.");
    var move = decide(view(s, pi));
    if (move.type === "none") return { ok: true, skipped: true };
    if (!options.skipCatch) cpuCatch(s, pi);
    if (move.type === "play" && s.players[pi].hand.length === 2 && canCall(s, pi)) {
      if (randomChance() >= forgetChance(s, pi)) callOne(s, pi);
    }
    var result = execute(s, pi, move);
    result.move = move;
    return result;
  }

  function validate(s) {
    try {
      if (!s || s.version !== 1 || !s.config || !Array.isArray(s.players) || s.players.length < 2 || s.players.length > 4) return false;
      if (!Array.isArray(s.draw) || !Array.isArray(s.discard) || !s.discard.length) return false;
      if (["play", "drawn", "roundEnd", "matchEnd"].indexOf(s.phase) < 0) return false;
      if (!s.players[s.turn] || [1, -1].indexOf(s.dir) < 0 || !COLORS[s.color]) return false;
      var all = s.draw.concat(s.discard);
      s.players.forEach(function (p) { all = all.concat(p.hand); });
      if (all.length !== DECK.length) return false;
      var seen = new Set(all);
      if (seen.size !== DECK.length) return false;
      for (var i = 0; i < all.length; i++) if (!Number.isInteger(all[i]) || !DECK[all[i]]) return false;
      if (!Array.isArray(s.missing) || !Array.isArray(s.log) || !Array.isArray(s.events) || !s.stats || !s.config.rules) return false;
      return true;
    } catch (e) { return false; }
  }

  function setTestRandom(fn) { rnd = fn || cryptoInt; }


  function installUI(E) {
    var SAVE = "edgevision_one_game_v1", PREFS = "edgevision_one_prefs_v1";
    var script = document.currentScript;
    var base = script && script.src ? script.src : new URL("arcade/one-game.js", location.href).href;
    var s = null, host = null, el = null, screen = "setup", modal = null;
    var timer = null, choice = null, viewer = null, jumpViewer = null;
    var notice = "", ticketResult = null, lastFocus = null, focusKey = null;
    var seenSeq = 0, busyUntil = 0, renderLocked = false;
    var catchChecks = {}, activeSounds = [];
    var media = root.matchMedia ? root.matchMedia("(prefers-reduced-motion: reduce)") : null;
    var prefs = { mode: "cpu", count: 4, difficulty: "normal", match: "quick", target: 300, rules: Object.assign({}, E.DEFAULT_RULES) };
    try {
      var savedPrefs = JSON.parse(localStorage.getItem(PREFS) || "null");
      if (savedPrefs) prefs = normalizeConfig(savedPrefs);
    } catch (e) {}

    function css() {
      if (document.getElementById("evOneCss")) return;
      var link = document.createElement("link");
      link.id = "evOneCss"; link.rel = "stylesheet";
      var u = new URL("one-game.css", base);
      u.search = new URL(base).search;
      link.href = u.href;
      document.head.appendChild(link);
    }
    css();

    var PATHS = {
      crescent: '<path d="M16.8 3.2A9.2 9.2 0 1 0 21 16.8 8 8 0 0 1 16.8 3.2Z" fill="currentColor" stroke="none"/>',
      star: '<path d="m12 2 2.7 7.3L22 12l-7.3 2.7L12 22l-2.7-7.3L2 12l7.3-2.7Z" fill="currentColor" stroke="none"/>',
      triangle: '<path d="M12 3 22 20H2Z" fill="currentColor" stroke="none"/>',
      cross: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z" fill="currentColor" stroke="none"/>',
      freeze: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M8.5 4.5 12 8l3.5-3.5M8.5 19.5 12 16l3.5 3.5M3.5 11l4.2-2.4-.7-4.7M20.5 13l-4.2 2.4.7 4.7M3.5 13l4.2 2.4-.7 4.7M20.5 11l-4.2-2.4.7-4.7"/>',
      rebound: '<path d="M4 10a8 8 0 0 1 13.5-5.5L20 7M20 2v5h-5M20 14A8 8 0 0 1 6.5 19.5L4 17M4 22v-5h5"/>',
      surge: '<path d="m4 5 7 7-7 7M12 5l7 7-7 7"/>',
      prism: '<path d="M12 2 22 16H2L12 2ZM12 2v19M2 16h20M7 9h10"/><path d="m15 18 7-2M15 21l7 1"/>',
      nova: '<path d="m12 1 2.5 6.5L21 4l-3.5 6.5L24 12l-6.5 2.5L21 21l-6.5-3.5L12 24l-2.5-6.5L3 21l3.5-6.5L0 12l6.5-1.5L3 4l6.5 3.5Z"/>'
    };
    function svg(name, cls) {
      return '<svg class="' + (cls || "one-icon") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (PATHS[name] || "") + '</svg>';
    }
    function esc(t) {
      return String(t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
    }
    function symbol(c) { return svg(E.COLORS[c].shape); }
    function colorTag(c) {
      return '<span class="one-color-tag" data-color="' + c + '">' + symbol(c) + '<span>' + E.COLORS[c].name + '</span></span>';
    }
    function cardHTML(id, attrs) {
      if (id === null || id === undefined) {
        return '<span class="one-card one-back"><span class="one-back-inner"><svg viewBox="0 0 80 120" aria-hidden="true"><path d="M40 12 68 28v64L40 108 12 92V28Z"/><path d="M40 23 58 34v52L40 97 22 86V34Z"/><path d="M12 92 40 76l28 16M22 80l18-10 18 10M31 90l9-5 9 5M40 35v8M27 43l3 3M53 43l-3 3"/><path d="M29 64a11 11 0 0 1 22 0Z"/><path d="M25 69h30"/></svg></span></span>';
      }
      var c = E.DECK[id];
      var numeric = typeof c.value === "number";
      var action = numeric ? null : E.ACTIONS[c.value];
      var short = numeric ? String(c.value) : ({ freeze: "II", rebound: "↻", surge: "+2", prism: "◇", nova: "+4" })[c.value];
      var index = numeric ? '<b>' + c.value + '</b>' : svg(c.value);
      if (c.value === "surge" || c.value === "nova") index = '<b>' + short + '</b>';
      var center = numeric ? '<span class="one-number">' + c.value + '</span>' :
        '<span class="one-action-art">' + svg(c.value) + ((c.value === "surge" || c.value === "nova") ? '<b>' + short + '</b>' : '') + '</span>';
      var attrs = attrs || "";
      var inner = '<span class="one-card-inner"><span class="one-index">' + index +
        (c.color === null ? svg("prism") : symbol(c.color)) + '</span>' +
        '<span class="one-watermark">' + (c.color === null ? svg("prism") : symbol(c.color)) + '</span>' +
        '<span class="one-center">' + center + '</span>' +
        '<span class="one-caption">' + (numeric ? symbol(c.color) + '<span>' + E.COLORS[c.color].name + '</span>' : '<span>' + action.name + '</span>') + '</span></span>';
      return '<span class="one-card ' + (c.color === null ? "one-wild" : "") + '" data-color="' + (c.color === null ? "wild" : c.color) + '" ' + attrs + '>' + inner + '</span>';
    }

    function reduced() { return !!(media && media.matches); }
    function soundOn() {
      return !!(root.EV_ARCADE_GAMES && root.EV_ARCADE_GAMES.SFX.isEnabled());
    }
    function stopSounds() {
      activeSounds.forEach(function (o) { try { o.stop(); } catch (e) {} });
      activeSounds = [];
    }
    function sound(kind) {
      if (!soundOn()) { stopSounds(); return; }
      try {
        var ctx = root.EV_ARCADE_GAMES.SFX.getCtx();
        if (!ctx) return;
        var patterns = {
          deal: [[520, .045]], draw: [[330, .07], [410, .07]], play: [[440, .07], [660, .10]],
          action: [[300, .07], [600, .07], [900, .13]], call: [[587, .10], [784, .10], [1175, .18]],
          catch: [[300, .12], [220, .18]], win: [[523, .12], [659, .12], [784, .12], [1047, .32]],
          lose: [[440, .14], [349, .14], [262, .28]], shuffle: [[240, .05], [300, .05], [270, .05], [350, .06]]
        };
        var p = patterns[kind] || patterns.play, t = ctx.currentTime;
        p.forEach(function (n) {
          var o = ctx.createOscillator(), g = ctx.createGain();
          o.type = kind === "catch" ? "sawtooth" : "triangle";
          o.frequency.setValueAtTime(n[0], t);
          g.gain.setValueAtTime(.0001, t);
          g.gain.exponentialRampToValueAtTime(.065, t + .008);
          g.gain.exponentialRampToValueAtTime(.0001, t + n[1]);
          o.connect(g); g.connect(ctx.destination);
          o.start(t); o.stop(t + n[1] + .02);
          activeSounds.push(o);
          o.onended = function () { activeSounds = activeSounds.filter(function (x) { return x !== o; }); };
          t += n[1] * .72;
        });
      } catch (e) {}
    }

    function loadSaved() {
      try {
        var saved = JSON.parse(localStorage.getItem(SAVE) || "null");
        if (saved && E.validate(saved) && saved.phase !== "matchEnd") return saved;
      } catch (e) {}
      return null;
    }
    function save() {
      if (!s) return;
      try {
        if (s.phase === "matchEnd") localStorage.removeItem(SAVE);
        else localStorage.setItem(SAVE, JSON.stringify(s));
      } catch (e) { notice = "This browser could not save your game."; }
    }
    function isOpen() { return !!el && !el.hidden; }
    function clearTimer() { if (timer) clearTimeout(timer); timer = null; }
    function hiddenView() {
      return !!(s && s.config.mode === "pass" && active(s) && viewer === null && jumpViewer === null);
    }
    function currentViewer() {
      if (!s) return 0;
      if (s.config.mode !== "pass") return 0;
      if (jumpViewer !== null) return jumpViewer;
      return viewer;
    }
    function normalizeViewer() {
      if (!s) return;
      if (s.config.mode === "pass") {
        jumpViewer = null;
        if (!active(s) || viewer !== s.turn) viewer = null;
      } else viewer = 0;
    }

    function btn(action, label, cls, extra) {
      return '<button type="button" class="one-btn ' + (cls || "") + '" data-act="' + action + '" data-key="' + action + '" ' + (extra || "") + '>' + label + '</button>';
    }
    function option(group, value, label, sub) {
      var selected = String(prefs[group]) === String(value);
      return '<button type="button" class="one-option ' + (selected ? "selected" : "") + '" data-act="pref" data-group="' + group + '" data-value="' + value + '" data-key="pref-' + group + '-' + value + '" aria-pressed="' + selected + '"><b>' + label + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</button>';
    }

    function header() {
      var kids = document.body.classList.contains("kids-mode");
      return '<header class="one-header"><div class="one-head-left">' +
        btn("back", '<span aria-hidden="true">←</span><span class="one-back-label">Back</span>', "one-quiet", 'aria-label="Back"') +
        '</div><div class="one-brand"><span class="one-brand-mark" aria-hidden="true">1</span><span>ONE</span>' +
        (kids ? '<small class="one-kids">Kids Mode</small>' : '') + '</div><div class="one-head-right">' +
        btn("help", '<span aria-hidden="true">?</span><span class="one-help-label">How to play</span>', "one-quiet", 'aria-label="How to play"') +
        btn("sound", '<svg class="one-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z"/>' + (soundOn() ? '<path d="M15 8a6 6 0 0 1 0 8M18 5a10 10 0 0 1 0 14"/>' : '<path d="m16 9 5 6m0-6-5 6"/>') + '</svg><span class="one-sound-label">' + (soundOn() ? 'Sound on' : 'Sound off') + '</span>', "one-quiet", 'aria-label="' + (soundOn() ? "Mute sound" : "Turn sound on") + '" aria-pressed="' + soundOn() + '"') +
        '</div></header>';
    }

    function setupHTML() {
      var saved = loadSaved();
      var passMode = prefs.mode === "pass";
      var html = '<main class="one-setup"><section class="one-hero">' +
        '<div class="one-eyebrow">EDGE ARCADE · CARD TABLE</div>' +
        '<h1>One<span>!</span></h1><p>Empty your hand before the others.<br>Match the signal, change the color,<br class="one-desktop-break"> and remember to call <b>One!</b></p>' +
        '<div class="one-hero-cards" aria-hidden="true">' + cardHTML(5) + cardHTML(28) + cardHTML(73) + cardHTML(61) + cardHTML(107) + '</div>' +
        '<div class="one-legend">' + E.COLORS.map(function (c, i) { return colorTag(i); }).join("") + '</div>' +
        '</section><section class="one-settings" aria-label="Game setup">';
      if (saved) {
        html += '<div class="one-resume"><div><b>Your unfinished game is saved</b><small>' +
          (saved.config.mode === "pass" ? "Pass and play" : "Against computer") + ' · ' + saved.players.length + ' players · Round ' + saved.round +
          '</small></div>' + btn("resume", "Resume game", "one-primary") + '</div>';
      }
      html += '<h2>Set up a game</h2><div class="one-field"><div class="one-options one-two">' +
        option("mode", "cpu", "Against computer", "You and 1–3 opponents") +
        option("mode", "pass", "Pass and play", "2–4 people, one device") +
        '</div></div>';
      html += '<div class="one-field"><h3>' + (passMode ? "Players" : "Computer opponents") + '</h3><div class="one-options one-three">';
      [2, 3, 4].forEach(function (n) {
        html += option("count", n, passMode ? n + " players" : (n - 1) + (n === 2 ? " opponent" : " opponents"));
      });
      html += '</div></div>';
      if (!passMode) {
        html += '<div class="one-field"><h3>Difficulty</h3><div class="one-options one-three">' +
          option("difficulty", "easy", "Easy", "Relaxed play") +
          option("difficulty", "normal", "Normal", "A fair challenge") +
          option("difficulty", "hard", "Hard", "Reads the table") + '</div><div class="one-personas">';
        for (var i = 0; i < prefs.count - 1; i++) {
          var p = E.PERSONALITIES[i];
          html += '<span>' + botAvatar(i) + '<b>' + p.name + '</b><small>' + p.style + '</small></span>';
        }
        html += '</div></div>';
      }
      html += '<div class="one-field"><h3>Game length</h3><div class="one-options one-two">' +
        option("match", "quick", "Quick round", "One round decides it") +
        option("match", "points", "Points match", "Race to a point target") + '</div>';
      if (prefs.match === "points") {
        html += '<div class="one-options one-three one-targets">' + [150, 300, 500].map(function (n) { return option("target", n, n + " points"); }).join("") + '</div>';
      }
      html += '</div><div class="one-field"><h3>House rules <small>Optional</small></h3><div class="one-rules-grid">';
      var rules = [
        ["stacking", "Stack draw cards", "Pass draw penalties onward with another draw card."],
        ["drawUntil", "Draw until playable", "Keep drawing until you find a card you can play."],
        ["sevenZero", "Seven swaps, zero rotates", "A 7 trades hands with a chosen player. A 0 passes every hand along."],
        ["jumpIn", "Cut in", "Play the exact same color and value out of turn."]
      ];
      rules.forEach(function (r) {
        html += '<label class="one-rule"><input type="checkbox" data-rule="' + r[0] + '" data-key="rule-' + r[0] + '"' + (prefs.rules[r[0]] ? " checked" : "") + '><span><b>' + r[1] + '</b><small>' + r[2] + '</small></span></label>';
      });
      html += '</div></div>' + btn("start", saved ? "Start a new game" : "Deal the cards", "one-primary one-start") +
        '<p class="one-footnote">Free to play. Your game saves automatically on this device.</p></section></main>';
      return html;
    }

    function botAvatar(i) {
      var color = ["#ff62b4", "#35e6ef", "#ffb347", "#b79aff"][i % 4];
      var faces = [
        '<path d="M7 11h3M14 11h3M8 16h8" />',
        '<circle cx="8.5" cy="11" r="1"/><circle cx="15.5" cy="11" r="1"/><path d="M9 15q3 3 6 0"/>',
        '<path d="m7 10 3 1-3 1m10-2-3 1 3 1M9 16h6"/>',
        '<path d="M8 11h1m6 0h1M8 15h8"/>'
      ];
      return '<span class="one-avatar" style="--av:' + color + '" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M12 2v3M4 7h16v13H4zM2 11v5m20-5v5"/>' + faces[i % 4] + '</svg></span>';
    }
    function avatar(i) {
      var p = s.players[i];
      if (p.cpu) return botAvatar(p.personality);
      return '<span class="one-avatar one-human" style="--av:#b79aff" aria-hidden="true">' + (s.config.mode === "pass" ? String(i + 1) : "★") + '</span>';
    }

    function sortedHand(hand) {
      function rank(v) {
        if (typeof v === "number") return v;
        return 10 + ["freeze", "rebound", "surge", "prism", "nova"].indexOf(v);
      }
      return hand.slice().sort(function (a, b) {
        var x = E.DECK[a], y = E.DECK[b];
        return ((x.color === null ? 4 : x.color) - (y.color === null ? 4 : y.color)) || rank(x.value) - rank(y.value) || a - b;
      });
    }

    function seatHTML(i, catcher) {
      var p = s.players[i];
      var turn = active(s) && s.turn === i;
      var catchable = catcher !== null && E.canCatch(s, catcher, i);
      return '<div class="one-seat ' + (turn ? "is-turn" : "") + '" data-seat="' + i + '">' +
        avatar(i) + '<div class="one-seat-info"><b>' + esc(p.name) + '</b><small>' +
        (p.cpu ? E.PERSONALITIES[p.personality].style : (turn ? "Playing now" : "Player")) +
        (s.config.match === "points" ? ' · ' + p.total + ' pts' : '') + '</small></div>' +
        '<div class="one-seat-count"><span class="one-mini-back"></span><b>' + p.hand.length + '</b><span class="one-sr">cards</span></div>' +
        (p.hand.length === 1 ? '<span class="one-last ' + (p.exposed ? "exposed" : "") + '">' + (p.exposed ? "No call yet" : "One!") + '</span>' : '') +
        (turn ? '<span class="one-turn-dot" aria-label="Current turn"></span>' : '') +
        (catchable ? '<button type="button" class="one-catch" data-act="catch" data-player="' + i + '" data-key="catch-' + i + '">Catch!</button>' : '') +
        '</div>';
    }

    function handHTML(me) {
      var hand = sortedHand(s.players[me].hand);
      var w = root.innerWidth;
      var cardW = w <= 600 ? 72 : w <= 900 ? 94 : 98;
      if (root.innerHeight < 700) cardW = 76;
      if (hand.length > 24) cardW = w <= 600 ? 52 : 54;
      var available = Math.min(w, 1280) - (w <= 600 ? 24 : 64);
      if (w >= 1100) available -= 270;
      var maxRows = root.innerHeight < 700 ? 2 : 3;
      var desiredStep = cardW * (w <= 600 ? .48 : .55);
      var perRow = Math.max(2, 1 + Math.floor((available - cardW) / desiredStep));
      var rows = Math.min(maxRows, Math.max(1, Math.ceil(hand.length / perRow)));
      perRow = Math.ceil(hand.length / rows);
      // Very large hands: use more overlap rather than hiding any cards.
      if (hand.length > 30 && rows < maxRows) { rows = maxRows; perRow = Math.ceil(hand.length / rows); }
      var html = '<div class="one-hand" id="oneHand" role="group" aria-label="Your hand" style="--cw:' + cardW + 'px">';
      var idx = 0;
      for (var r = 0; r < rows; r++) {
        var part = hand.slice(r * perRow, (r + 1) * perRow);
        if (!part.length) continue;
        var stepX = part.length > 1 ? Math.min(cardW + 6, (available - cardW) / (part.length - 1)) : 0;
        var compact = part.length > 1 && stepX < cardW * .40;
        html += '<div class="one-hand-row" style="width:' + (cardW + stepX * Math.max(0, part.length - 1)) + 'px">';
        part.forEach(function (id, j) {
          var ok = E.canPlay(s, me, id);
          var c = E.DECK[id];
          html += '<button type="button" class="one-hand-card ' + (ok ? "playable" : "unplayable") + (compact ? " compact" : "") + (stepX < cardW ? " overlapping" : "") + '" style="left:' + (j * stepX) + 'px;z-index:' + (j + 1) + '" data-act="card" data-card="' + id + '" data-key="card-' + id + '" aria-disabled="' + (!ok) + '" aria-label="' + esc(E.cardName(c)) + (c.color !== null ? ', ' + E.COLORS[c.color].shape : '') + (ok ? ', playable' : ', not playable') + '">' + cardHTML(id) + '</button>';
          idx++;
        });
        html += '</div>';
      }
      return html + '</div>';
    }

    function tableHTML() {
      var me = currentViewer();
      var hidden = hiddenView();
      var isPass = s.config.mode === "pass";
      var displayMe = me === null ? s.turn : me;
      var catcher = hidden ? null : me;
      if (!active(s) && isPass) { displayMe = 0; }
      var myTurn = !hidden && active(s) && s.turn === me;
      var others = [];
      for (var k = 1; k < s.players.length; k++) others.push((displayMe + k) % s.players.length);

      var html = '<main class="one-game ' + (!hidden && s.players[displayMe].hand.length > 14 ? "one-large-hand" : "") + '" data-color="' + s.color + '">';
      html += '<div class="one-main-column"><div class="one-seats one-seats-' + others.length + '">' +
        others.map(function (i) { return seatHTML(i, catcher); }).join("") + '</div>';

      html += '<section class="one-table" aria-label="Card table">' +
        '<div class="one-table-top"><span>' + (isPass ? "Pass and play" : "Against computer · " + s.config.difficulty.charAt(0).toUpperCase() + s.config.difficulty.slice(1)) + '</span><span>Round ' + s.round +
        (s.config.match === "points" ? ' · First to ' + s.config.target : ' · Quick round') + '</span></div>' +
        '<div class="one-board"><div class="one-orbit ' + (s.dir === 1 ? "clockwise" : "counter") + '" aria-hidden="true"><span></span><span></span></div>' +
        '<div class="one-pile-group"><button type="button" class="one-drawpile" id="oneDrawPile" data-act="draw" data-key="draw-pile" aria-label="Draw from pile, ' + s.draw.length + ' cards left"' +
        (!myTurn || s.phase === "drawn" ? ' aria-disabled="true"' : '') + '>' + cardHTML(null) + '</button><span>Draw pile · ' + s.draw.length + '</span></div>' +
        '<div class="one-direction" aria-label="' + (s.dir === 1 ? "Clockwise" : "Counterclockwise") + ' direction"><span class="one-dir-icon">' +
        (s.dir === 1 ? '↻' : '↺') + '</span><b>' + (s.dir === 1 ? "Clockwise" : "Counterclockwise") + '</b></div>' +
        '<div class="one-pile-group"><div class="one-discard" id="oneDiscard" aria-label="Top card: ' + esc(E.cardName(top(s))) + '">' +
        (s.discard.length > 1 ? '<div class="one-discard-under">' + cardHTML(s.discard[s.discard.length - 2]) + '</div>' : '') +
        '<div class="one-discard-top">' + cardHTML(s.discard[s.discard.length - 1]) + '</div></div><span>Top card</span></div>' +
        '</div><div class="one-current"><span>Match</span>' + colorTag(s.color) + '<span class="one-current-value">or ' +
        (isWild(top(s)) ? "any card-matching color" : esc(typeof top(s).value === "number" ? String(top(s).value) : E.ACTIONS[top(s).value].name)) + '</span></div>';

      // Fix wording for wild top cards below by replacing the generated segment.
      if (isWild(top(s))) html = html.replace(/or any card-matching color/, "or play a wild card");

      html += '<div class="one-status" role="status" aria-live="polite"><b>' + statusText(me, hidden) + '</b><span>' + esc(notice || s.last || "") + '</span></div></section>';

      if (!hidden && (active(s) || !isPass)) {
        var p = s.players[displayMe];
        var jumpOptions = !myTurn && active(s) ? E.legal(s, displayMe).length : 0;
        html += '<section class="one-player ' + (myTurn ? "is-turn" : "") + '" data-seat="' + displayMe + '">' +
          '<div class="one-hand-head"><div>' + avatar(displayMe) + '<b>' + (isPass ? esc(p.name) : "Your hand") + '</b><span>' + cards(p.hand.length) +
          (s.config.match === "points" ? ' · ' + p.total + ' pts' : '') + '</span></div>' +
          '<div class="one-hand-head-right">' + (jumpOptions ? '<span class="one-jump-hint">You can cut in!</span>' : '<span class="one-sort-label">Sorted by color</span>') + '</div></div>' +
          handHTML(displayMe) + '<div class="one-controls">';

        var primaryDraw = s.phase === "drawn" ?
          btn("keep", "Keep card", "", !myTurn ? "disabled" : "") :
          btn("draw", s.pending && myTurn ? "Take " + s.pending + " cards" : "Draw card", "", !myTurn ? "disabled" : "");
        html += primaryDraw;
        var call = E.canCall(s, displayMe);
        html += btn("call", p.safe && p.hand.length <= 2 ? "One! ✓" : "One!", "one-call " + (call ? "ready" : ""), call ? "" : "disabled");

        var catchTargets = [];
        s.players.forEach(function (q, i) { if (E.canCatch(s, displayMe, i)) catchTargets.push(i); });
        if (catchTargets.length) {
          html += '<button type="button" class="one-btn one-catch-main" data-act="catch" data-player="' + catchTargets[0] + '" data-key="catch-main">Catch ' + esc(s.players[catchTargets[0]].name === "You" ? "you" : s.players[catchTargets[0]].name) + '</button>';
        } else {
          html += btn("menu", "Game menu", "one-quiet");
        }
        if (isPass && jumpViewer !== null) html += btn("cancelJump", "Cancel cut-in");
        else if (isPass && s.config.rules.jumpIn && myTurn && s.phase === "play" && s.stats.turns > 0) {
          html += btn("offerJump", "Cut-in options", "one-quiet");
        }
        if (isPass && !catchTargets.length) {
          // Menu is already present.
        } else if (catchTargets.length) {
          html += btn("menu", "Menu", "one-quiet one-extra-menu");
        }
        html += '</div></section>';
      } else if (hidden) {
        html += '<section class="one-player one-covered"><div class="one-covered-cards" aria-hidden="true">' + cardHTML(null) + cardHTML(null) + cardHTML(null) + '</div><p>Hands are hidden while the device is passed.</p></section>';
      } else {
        html += '<section class="one-player one-covered"><p>Round complete.</p></section>';
      }
      html += '</div><aside class="one-sidebar"><h2>Table feed</h2><ol class="one-feed">' +
        s.log.slice(-9).reverse().map(function (line) { return '<li>' + esc(line) + '</li>'; }).join("") +
        '</ol><div class="one-side-help"><h2>Quick guide</h2><dl>' +
        ["freeze", "rebound", "surge", "prism", "nova"].map(function (a) {
          return '<div><dt>' + svg(a) + E.ACTIONS[a].name + '</dt><dd>' + E.ACTIONS[a].desc + '</dd></div>';
        }).join("") +
        '</dl></div><div class="one-keyguide"><b>Keyboard</b><br>← → choose a card · Enter play<br>D draw · O call One! · C catch</div></aside></main>';
      return html;
    }

    function statusText(me, hidden) {
      if (!active(s)) return "Round complete";
      if (hidden) return "Pass the device to " + esc(s.players[s.turn].name);
      if (jumpViewer !== null) return esc(s.players[jumpViewer].name) + ", choose an exact matching card";
      if (s.turn === me) {
        if (s.pending) return "Take " + cards(s.pending) + " or stack another draw card";
        if (s.phase === "drawn") return "Play the card you drew, or keep it";
        var n = E.legal(s, me).length;
        var prefix = s.config.mode === "pass" ? esc(s.players[me].name) + ", your turn" : "Your turn";
        return prefix + (n ? " — play a highlighted card" : " — draw a card");
      }
      var p = s.players[s.turn];
      if (s.players.some(function (q) { return q.exposed; })) {
        var ex = s.players.filter(function (q) { return q.exposed; })[0];
        return ex.name === "You" ? "You have one card left — call One!" : esc(ex.name) + " has one card and hasn't called One!";
      }
      return esc(p.name) + (p.cpu ? " is thinking…" : " is playing…");
    }

    function helpHTML() {
      return '<h2 id="oneDialogTitle">How to play One</h2><div class="one-help">' +
        '<p class="one-help-lead">Be the first to play every card in your hand. Each player starts with seven cards.</p>' +
        '<h3>Match the top card</h3><p>Play a card with the same color, number or action symbol. Highlighted cards are the ones you can play. Every color also has its own shape.</p>' +
        '<div class="one-legend">' + E.COLORS.map(function (c, i) { return colorTag(i); }).join("") + '</div>' +
        '<p>If you draw, you get one card. Play that card if it matches, or keep it and end your turn. When the draw pile runs out, the discards are shuffled, leaving the top card in place.</p>' +
        '<h3>Special cards</h3><div class="one-help-actions">' +
        ["freeze", "rebound", "surge", "prism", "nova"].map(function (a) {
          var id = E.DECK.findIndex(function (c) { return c.value === a && (c.color === 1 || c.color === null); });
          return '<div><span class="one-help-icon">' + svg(a) + '</span><span><b>' + E.ACTIONS[a].name + '</b><small>' + E.ACTIONS[a].desc + '</small></span></div>';
        }).join("") + '</div>' +
        '<h3>Call One!</h3><p>Press <b>One!</b> just before or right after going down to one card. Forget, and another player can catch you before the next move: you draw two cards. You can catch other players too.</p>' +
        '<h3>Scoring</h3><p>The round winner collects the value of everyone else\'s remaining cards. Numbers are worth their face value, colored action cards are 20, and Prism and Supernova are 50. In a points match, the first player to reach the target wins.</p>' +
        '<h3>Optional house rules</h3><ul><li><b>Stack draw cards:</b> answer a Twin Surge with another Twin Surge or a Supernova. Only a Supernova can follow a Supernova.</li>' +
        '<li><b>Draw until playable:</b> draw repeatedly until a card matches.</li>' +
        '<li><b>Seven swaps, zero rotates:</b> a 7 swaps your hand with a player you choose. A 0 moves every hand one seat along. Playing your last card still wins immediately.</li>' +
        '<li><b>Cut in:</b> out of turn, play a card identical in color and value to the top card. Play then continues from you. In pass and play, other players can request a private cut-in between turns.</li></ul>' +
        '<h3>Controls</h3><p>Tap or click a highlighted card. Keyboard: ← → select a card, Enter or Space plays it, D draws, K keeps a drawn card, O calls One!, C catches a player, and Esc closes a panel.</p>' +
        '</div>' + btn("closeModal", "Got it", "one-primary one-wide");
    }

    function resultHTML() {
      var r = s.result, done = s.phase === "matchEnd";
      var winner = s.players[r.winner];
      var title = done ? (winner.name === "You" ? "You win!" : esc(winner.name) + " wins!") :
        (winner.name === "You" ? "You win this round" : esc(winner.name) + " wins this round");
      var order = s.players.map(function (p, i) { return i; }).sort(function (a, b) {
        if (s.config.match === "points") return s.players[b].total - s.players[a].total || (b === r.winner) - (a === r.winner);
        return (b === r.winner) - (a === r.winner) || r.breakdown[a] - r.breakdown[b];
      });
      return '<div class="one-result-mark" aria-hidden="true">' + svg("star") + '</div><div class="one-eyebrow">' + (done ? "GAME COMPLETE" : "ROUND " + s.round + " COMPLETE") + '</div>' +
        '<h2 id="oneDialogTitle">' + title + '</h2><p class="one-result-sub">' +
        (r.exhausted ? "No cards remained to draw and nobody could play. The lowest-value hand wins. " : "") +
        'Round score: <b>+' + r.points + '</b></p><div class="one-scoreboard">' +
        '<div class="one-score-row one-score-head"><span>Player</span><span>Cards left</span><span>' + (s.config.match === "points" ? "Total" : "Value left") + '</span></div>' +
        order.map(function (i) {
          var p = s.players[i];
          return '<div class="one-score-row ' + (i === r.winner ? "winner" : "") + '"><span>' + (i === r.winner ? "★ " : "") + esc(p.name) + '</span><span>' + p.hand.length + '</span><b>' + (s.config.match === "points" ? p.total : r.breakdown[i]) + '</b></div>';
        }).join("") + '</div>' +
        (done && ticketResult !== null ? '<p class="one-reward">+' + ticketResult + ' arcade tickets</p>' : '') +
        '<div class="one-dialog-actions">' +
        (done ? btn("again", "Play again", "one-primary") + btn("menuSetupDone", "New setup") :
          btn("nextRound", "Next round", "one-primary") + btn("menuSetup", "Save and leave")) +
        '</div>';
    }

    function overlaysHTML() {
      if (modal === "help") return '<div class="one-backdrop"><section class="one-dialog one-help-dialog" role="dialog" aria-modal="true" aria-labelledby="oneDialogTitle">' + helpHTML() + '</section></div>';
      if (modal === "confirm") return '<div class="one-backdrop"><section class="one-dialog" role="dialog" aria-modal="true" aria-labelledby="oneDialogTitle"><h2 id="oneDialogTitle">Replace your saved game?</h2><p>Starting a new game removes the unfinished game saved on this device.</p><div class="one-dialog-actions">' + btn("confirmStart", "Start new game", "one-primary") + btn("closeModal", "Cancel") + '</div></section></div>';
      if (screen !== "game" || !s) return "";
      if (modal === "menu") {
        return '<div class="one-backdrop"><section class="one-dialog" role="dialog" aria-modal="true" aria-labelledby="oneDialogTitle"><h2 id="oneDialogTitle">Game paused</h2><p>Your unfinished game is saved automatically.</p><div class="one-stack">' +
          btn("closeModal", "Continue playing", "one-primary") + btn("help", "How to play") + btn("menuSetup", "Save and return to setup") + btn("exit", "Save and return to arcade") + '</div></section></div>';
      }
      if (!active(s)) {
        return '<div class="one-backdrop"><section class="one-dialog one-result" role="dialog" aria-modal="true" aria-labelledby="oneDialogTitle">' + resultHTML() + '</section></div>';
      }
      if (hiddenView()) {
        var pi = modal === "jumpPick" ? -1 : s.turn;
        var inner;
        if (modal === "jumpPick") {
          inner = '<h2 id="oneDialogTitle">Who wants to cut in?</h2><p>Only that player should look at the next screen.</p><div class="one-stack">' +
            s.players.map(function (p, i) {
              return i === s.turn ? '' : '<button type="button" class="one-btn" data-act="pickJump" data-player="' + i + '" data-key="pick-' + i + '">' + esc(p.name) + '</button>';
            }).join("") + btn("closeJumpPick", "Back") + '</div>';
        } else if (typeof modal === "string" && modal.indexOf("jumpReady:") === 0) {
          var jp = Number(modal.split(":")[1]);
          inner = '<div class="one-privacy-lock" aria-hidden="true">' + cardHTML(null) + '</div><div class="one-eyebrow">PRIVATE CUT-IN</div><h2 id="oneDialogTitle">Pass to ' + esc(s.players[jp].name) + '</h2><p>Make sure only ' + esc(s.players[jp].name) + ' can see the screen.</p>' +
            '<button type="button" class="one-btn one-primary one-wide" data-act="revealJump" data-player="' + jp + '" data-key="reveal-jump">Show my cards</button>' + btn("closeJumpPick", "Cancel", "one-quiet one-wide");
        } else {
          inner = '<div class="one-privacy-lock" aria-hidden="true">' + cardHTML(null) + '</div><div class="one-eyebrow">PASS AND PLAY</div><h2 id="oneDialogTitle">Pass to ' + esc(s.players[pi].name) + '</h2><p>Keep the other cards secret. Press the button when it\'s your turn to look.</p>';
          s.players.forEach(function (p, i) {
            if (!p.exposed) return;
            inner += '<div class="one-privacy-alert"><b>' + esc(p.name) + ' has one card left.</b><div class="one-dialog-actions">' +
              '<button type="button" class="one-btn" data-act="privacyCall" data-player="' + i + '" data-key="privacy-call-' + i + '">' + esc(p.name) + ': One!</button>' +
              (i !== pi ? '<button type="button" class="one-btn one-catch-main" data-act="privacyCatch" data-player="' + i + '" data-key="privacy-catch-' + i + '">Catch ' + esc(p.name) + '</button>' : '') +
              '</div></div>';
          });
          inner += btn("reveal", "I'm " + esc(s.players[pi].name) + " — show cards", "one-primary one-wide");
          if (s.config.rules.jumpIn && s.phase === "play") inner += btn("jumpPick", "Another player wants to cut in", "one-quiet one-wide");
        }
        return '<div class="one-backdrop one-privacy"><section class="one-dialog" role="dialog" aria-modal="true" aria-labelledby="oneDialogTitle">' + inner + '</section></div>';
      }
      if (choice) {
        var c = E.DECK[choice.id];
        var body = "";
        if (isWild(c)) {
          body = '<h2 id="oneDialogTitle">' + E.ACTIONS[c.value].name + ': choose a color</h2><p>' + E.ACTIONS[c.value].desc + '</p><div class="one-color-choices">' +
            E.COLORS.map(function (col, i) {
              return '<button type="button" class="one-color-choice" data-color="' + i + '" data-act="chooseColor" data-value="' + i + '" data-key="color-' + i + '">' + symbol(i) + '<b>' + col.name + '</b><small>' + col.shape + '</small></button>';
            }).join("") + '</div>';
        } else {
          body = '<h2 id="oneDialogTitle">Swap hands with…</h2><p>This 7 exchanges your remaining cards with the player you choose.</p><div class="one-stack">' +
            s.players.map(function (p, i) {
              return i === choice.player ? '' : '<button type="button" class="one-btn" data-act="chooseTarget" data-player="' + i + '" data-key="target-' + i + '">' + esc(p.name) + ' · ' + cards(p.hand.length) + '</button>';
            }).join("") + '</div>';
        }
        return '<div class="one-backdrop"><section class="one-dialog" role="dialog" aria-modal="true" aria-labelledby="oneDialogTitle">' + body + btn("cancelChoice", "Cancel", "one-quiet one-wide") + '</section></div>';
      }
      return "";
    }

    function rectCenter(node) {
      if (!node) return null;
      var r = node.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
    }
    function seatNode(i) {
      return el && el.querySelector('[data-seat="' + i + '"]');
    }
    function render(animateEvents) {
      if (!el) return;
      var focused = document.activeElement;
      var key = focused && el.contains(focused) ? focused.getAttribute("data-key") : null;
      var feedScroll = 0;
      var oldDialog = el.querySelector(".one-dialog");
      var dialogScroll = oldDialog ? oldDialog.scrollTop : 0;
      var previousOrigins = {};
      if (animateEvents && s) {
        animateEvents.forEach(function (ev) {
          if (ev.type === "play") {
            var node = el.querySelector('[data-card="' + ev.card + '"]');
            previousOrigins[ev.seq] = rectCenter(node || seatNode(ev.player));
          }
        });
      }
      var over = overlaysHTML();
      // Suppress private hands behind every pass-and-play dialog as an extra precaution.
      var content = screen === "setup" ? setupHTML() : tableHTML();
      el.innerHTML = header() + content + over + '<div class="one-fx" aria-hidden="true"></div>';
      el.classList.toggle("one-reduced", reduced());
      var dialog = el.querySelector(".one-dialog");
      Array.prototype.forEach.call(el.children, function (child) {
        if (child.classList.contains("one-backdrop") || child.classList.contains("one-fx")) return;
        if (dialog) child.setAttribute("inert", "");
        else child.removeAttribute("inert");
      });
      if (dialog) {
        dialog.scrollTop = dialogScroll;
        var restore = key && Array.prototype.find.call(dialog.querySelectorAll("[data-key]"), function (n) { return n.getAttribute("data-key") === key; });
        var first = restore || dialog.querySelector(".one-primary") || dialog.querySelector("button:not(:disabled)");
        if (first) first.focus({ preventScroll: true });
      } else if (key) {
        var target = Array.prototype.find.call(el.querySelectorAll("[data-key]"), function (n) { return n.getAttribute("data-key") === key; });
        if (target && !target.disabled) target.focus({ preventScroll: true });
        else {
          var nextCard = el.querySelector(".one-hand-card.playable") || el.querySelector(".one-controls button:not(:disabled)");
          if (nextCard) nextCard.focus({ preventScroll: true });
        }
      }
      if (animateEvents && animateEvents.length) animate(animateEvents, previousOrigins);
    }

    function fly(id, from, to, delay, duration) {
      if (!from || !to || !el || reduced()) return;
      var layer = el.querySelector(".one-fx");
      var ghost = document.createElement("div");
      ghost.className = "one-ghost";
      var w = root.innerWidth <= 600 ? 58 : 78;
      ghost.style.width = w + "px";
      ghost.style.height = (w * 1.45) + "px";
      ghost.innerHTML = cardHTML(id);
      layer.appendChild(ghost);
      var dx = to.x - from.x, dy = to.y - from.y;
      var start = "translate(" + (from.x - w / 2) + "px," + (from.y - w * .725) + "px) rotate(-12deg) scale(.65)";
      var end = "translate(" + (to.x - w / 2) + "px," + (to.y - w * .725) + "px) rotate(0deg) scale(1)";
      if (!ghost.animate) { ghost.remove(); return; }
      var a = ghost.animate([
        { transform: start, opacity: 0, offset: 0 },
        { transform: start, opacity: 1, offset: .12 },
        { transform: end, opacity: 1, offset: .88 },
        { transform: end, opacity: 0, offset: 1 }
      ], { duration: duration || 420, delay: delay || 0, easing: "cubic-bezier(.2,.75,.25,1)", fill: "both" });
      a.onfinish = function () { ghost.remove(); };
      a.oncancel = function () { ghost.remove(); };
    }

    function animate(events, origins) {
      var deck = rectCenter(el.querySelector("#oneDrawPile"));
      var discard = rectCenter(el.querySelector("#oneDiscard"));
      events.forEach(function (ev) {
        if (ev.type === "deal") {
          sound("deal");
          if (!reduced()) {
            for (var k = 0; k < 7; k++) {
              for (var i = 0; i < s.players.length; i++) {
                var dest = rectCenter(seatNode(i));
                fly(null, deck || discard, dest, (k * s.players.length + i) * 27, 350);
              }
            }
          }
        } else if (ev.type === "play") {
          var c = E.DECK[ev.card];
          sound(typeof c.value === "number" ? "play" : "action");
          fly(ev.card, origins[ev.seq] || rectCenter(seatNode(ev.player)), discard, 0, 360);
        } else if (ev.type === "draw") {
          sound("draw");
          for (var d = 0; d < Math.min(ev.count, 8); d++) fly(null, deck, rectCenter(seatNode(ev.player)), d * 90, 400);
        } else if (ev.type === "shuffle") sound("shuffle");
        else if (ev.type === "call") sound("call");
        else if (ev.type === "catch") sound("catch");
        else if (ev.type === "swap") {
          sound("action");
          s.players.forEach(function (_, i) { fly(null, rectCenter(seatNode(i)), rectCenter(step(s, i, 1)), 0, 500); });
        } else if (ev.type === "end") {
          sound(s.config.mode === "pass" || ev.player === 0 ? "win" : "lose");
        }
      });
    }

    function award() {
      if (!s || s.phase === "play" || s.phase === "drawn" || s.phase === "roundEnd" || s.rewarded) return;
      s.rewarded = true;
      var won = s.result.winner === 0;
      var score = s.config.mode === "pass" ? 120 : won ? (s.config.match === "points" ? 300 : 200) : 100;
      var message = s.players[s.result.winner].name === "You" ? "You won One!" : s.players[s.result.winner].name + " won One!";
      ticketResult = 0;
      if (host && host.award) ticketResult = host.award(score, message) || 0;
      if (s.config.mode === "pass" && root.EV_ARCADE && root.EV_ARCADE.unlock) root.EV_ARCADE.unlock("two-player");
    }

    function changed(beforeViewer) {
      var events;
      // Dealing resets the event list, while sequence numbers continue to increase.
      events = s.events.filter(function (ev) { return ev.seq > seenSeq; });
      seenSeq = s.seq;
      choice = null;
      if (s.config.mode === "pass") {
        jumpViewer = null;
        if (!active(s)) viewer = null;
        else if (viewer !== s.turn) viewer = null;
      }
      if (s.phase === "matchEnd") award();
      save();
      render(events);
      schedule();
    }

    function blocked() {
      return !isOpen() || screen !== "game" || !s || !!modal || !!choice || document.hidden;
    }

    function schedule() {
      clearTimer();
      if (blocked() || !active(s) || s.config.mode !== "cpu") return;
      var exposed = s.players.some(function (p) { return p.exposed; });
      var pi = s.turn;
      var delay = reduced() ? 450 : 780;
      if (exposed) delay = reduced() ? 2600 : 2900;
      if (Date.now() < busyUntil) delay = Math.max(delay, busyUntil - Date.now());

      if (s.pendingJump && s.pendingJump.seq === s.seq) {
        var j = s.pendingJump;
        timer = setTimeout(function () {
          timer = null;
          if (blocked()) return;
          s.pendingJump = null;
          if (active(s) && E.legal(s, j.player).length) {
            E.cpuTurn(s, j.player);
            planCpuJump();
            changed();
          } else { save(); schedule(); }
        }, exposed ? 2700 : 850);
        return;
      }

      if (!s.players[pi].cpu) {
        // Human cut-in opportunities and human turns don't need a timer unless another player is exposed...
        // If the human is exposed, someone must be able to catch them. Normally exposing ends the human's turn,
        // but Rebound in a two-player game can return the same player.
        if (exposed) {
          timer = setTimeout(function () {
            timer = null;
            if (blocked()) return;
            resolveCpuCatches();
            render(takeNewEvents());
            save();
          }, 3000);
        }
        return;
      }

      timer = setTimeout(function () {
        timer = null;
        if (blocked() || !active(s)) return;
        resolveCpuCatches();
        E.cpuTurn(s, s.turn, { skipCatch: true });
        planCpuJump();
        changed();
      }, delay);
    }

    function takeNewEvents() {
      var ev = s.events.filter(function (e) { return e.seq > seenSeq; });
      seenSeq = s.seq;
      return ev;
    }
    function resolveCpuCatches() {
      var exposureKey = s.round + ":" + s.stats.turns;
      if (catchChecks[exposureKey]) return;
      var any = s.players.some(function (p) { return p.exposed; });
      if (!any) return;
      catchChecks[exposureKey] = true;
      for (var i = 0; i < s.players.length; i++) {
        if (s.players[i].cpu) E.cpuCatch(s, i);
      }
    }
    function planCpuJump() {
      if (!s) return;
      s.pendingJump = null;
      if (!active(s) || s.config.mode !== "cpu" || !s.config.rules.jumpIn) return;
      var candidates = [];
      s.players.forEach(function (p, i) {
        if (p.cpu && i !== s.turn && E.legal(s, i).length) candidates.push(i);
      });
      if (candidates.length && rnd(100) < (s.config.difficulty === "easy" ? 20 : 40)) {
        s.pendingJump = { player: candidates[rnd(candidates.length)], seq: s.seq };
      }
    }

    function startNew() {
      clearTimer();
      modal = null; choice = null; notice = ""; ticketResult = null;
      try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch (e) {}
      s = E.create(prefs);
      screen = "game";
      viewer = s.config.mode === "pass" ? null : 0;
      jumpViewer = null;
      seenSeq = 0;
      catchChecks = {};
      busyUntil = Date.now() + (reduced() ? 0 : 1200);
      changed();
    }
    function resume() {
      var saved = loadSaved();
      if (!saved) { render(); return; }
      s = saved; screen = "game"; modal = null; choice = null; notice = "";
      viewer = s.config.mode === "pass" ? null : 0;
      jumpViewer = null;
      seenSeq = s.seq;
      ticketResult = null;
      render(); schedule();
    }
    function toSetup() {
      clearTimer();
      if (s && screen === "game") save();
      screen = "setup"; modal = null; choice = null; viewer = null; jumpViewer = null; notice = "";
      render();
    }
    function close() {
      if (!isOpen()) return;
      clearTimer();
      if (screen === "game") save();
      stopSounds();
      el.hidden = true;
      el.innerHTML = "";
      document.body.classList.remove("ev-one-open");
      if (root.EV_ARCADE) {
        var arcadeRoot = document.getElementById("arcadeRoot");
        if (arcadeRoot && arcadeRoot.inert) arcadeRoot.inert = false;
      }
      if (arcadeWasInert !== null) {
        var ar = document.getElementById("arcadeRoot");
        if (ar) ar.inert = arcadeWasInert;
        arcadeWasInert = null;
      }
      choice = null; viewer = null; jumpViewer = null; modal = null;
      var h = host; host = null;
      if (lastFocus && document.contains(lastFocus)) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
      if (h && h.onClose) h.onClose();
    }
    var arcadeWasInert = null;

    function open(opts) {
      opts = opts || {};
      css();
      if (!el) {
        el = document.createElement("div");
        el.id = "evOneGame";
        el.className = "ev-one";
        el.setAttribute("role", "dialog");
        el.setAttribute("aria-modal", "true");
        el.setAttribute("aria-label", "One");
        document.body.appendChild(el);
        el.addEventListener("click", onClick);
        el.addEventListener("change", onChange);
      }
      if (!isOpen()) lastFocus = document.activeElement;
      host = opts;
      if (opts.pass) prefs.mode = "pass";
      clearTimer();
      s = null; screen = "setup"; modal = null; choice = null; notice = "";
      viewer = null; jumpViewer = null;
      el.hidden = false;
      document.body.classList.add("ev-one-open");
      var ar = document.getElementById("arcadeRoot");
      if (ar && arcadeWasInert === null) { arcadeWasInert = !!ar.inert; ar.inert = true; }
      render();
      var first = el.querySelector('[data-act="resume"]') || el.querySelector('[data-act="start"]');
      if (first) first.focus({ preventScroll: true });
    }

    function apply(result) {
      if (!result || !result.ok) {
        notice = result && result.error || "That move is not available.";
        render(); schedule();
        return false;
      }
      notice = "";
      return true;
    }

    function commitCard(pi, id, ch) {
      var result = E.play(s, pi, id, ch);
      if (apply(result)) { modal = null; planCpuJump(); changed(); }
    }

    function onChange(e) {
      var rule = e.target.getAttribute && e.target.getAttribute("data-rule");
      if (!rule) return;
      prefs.rules[rule] = !!e.target.checked;
    }

    function onClick(e) {
      var b = e.target.closest("[data-act]");
      if (!b || !el.contains(b) || b.disabled) return;
      var act = b.getAttribute("data-act");
      var me = currentViewer();
      var pi = Number(b.getAttribute("data-player"));
      if (b.getAttribute("aria-disabled") === "true") {
        if (act === "card") {
          notice = s && s.pending ? "Stack a matching draw card or take the accumulated cards." :
            s && s.phase === "drawn" ? "You can only play the card you just drew." :
            s && s.turn === me ? "Match the current color, number or action symbol." : "Wait for your turn.";
          var st = el.querySelector(".one-status span");
          if (st) st.textContent = notice;
        }
        return;
      }
      switch (act) {
        case "back":
          if (modal || choice) { modal = null; choice = null; render(); schedule(); }
          else if (screen === "game") { modal = "menu"; clearTimer(); render(); }
          else close();
          break;
        case "exit": close(); break;
        case "help": modal = "help"; clearTimer(); render(); break;
        case "menu": modal = "menu"; clearTimer(); render(); break;
        case "closeModal": modal = null; render(); schedule(); break;
        case "menuSetup": toSetup(); break;
        case "menuSetupDone": toSetup(); break;
        case "sound":
          if (root.EV_ARCADE_GAMES) {
            var sfx = root.EV_ARCADE_GAMES.SFX;
            sfx.setEnabled(!sfx.isEnabled());
            if (!sfx.isEnabled()) stopSounds();
            var ab = document.getElementById("arcPlaySfx");
            if (ab) ab.textContent = sfx.isEnabled() ? "🔊 SFX" : "🔇 SFX";
            var jb = document.getElementById("arcBtnJukebox");
            if (jb && host && host.syncSound) host.syncSound();
            sound("play");
          }
          // Avoid interrupting an active computer timer when only sound changes.
          render();
          break;
        case "pref": {
          var group = b.getAttribute("data-group"), value = b.getAttribute("data-value");
          prefs[group] = group === "count" || group === "target" ? Number(value) : value;
          render(); break;
        }
        case "start":
          if (loadSaved()) { modal = "confirm"; render(); }
          else startNew();
          break;
        case "confirmStart": startNew(); break;
        case "resume": resume(); break;
        case "again":
          prefs = normalizeConfig(s.config);
          startNew(); break;
        case "nextRound":
          if (E.nextRound(s).ok) {
            viewer = s.config.mode === "pass" ? null : 0;
            busyUntil = Date.now() + (reduced() ? 0 : 1200);
            changed();
          }
          break;
        case "reveal":
          if (hiddenView()) { viewer = s.turn; jumpViewer = null; modal = null; notice = ""; render(); }
          break;
        case "offerJump":
          if (s && s.config.mode === "pass") { viewer = null; jumpViewer = null; modal = "jumpPick"; render(); }
          break;
        case "jumpPick": modal = "jumpPick"; render(); break;
        case "pickJump": modal = "jumpReady:" + pi; render(); break;
        case "revealJump":
          jumpViewer = pi; viewer = null; modal = null; notice = ""; render(); break;
        case "cancelJump":
        case "closeJumpPick":
          jumpViewer = null; viewer = null; modal = null; notice = ""; render(); break;
        case "card": {
          if (me === null || hiddenView()) return;
          var id = Number(b.getAttribute("data-card"));
          if (!E.canPlay(s, me, id)) return;
          var c = E.DECK[id];
          if (isWild(c) || (s.config.rules.sevenZero && c.value === 7 && s.players[me].hand.length > 1)) {
            choice = { player: me, id: id }; clearTimer(); render();
          } else commitCard(me, id, {});
          break;
        }
        case "chooseColor":
          if (choice) commitCard(choice.player, choice.id, { color: Number(b.getAttribute("data-value")) });
          break;
        case "chooseTarget":
          if (choice) commitCard(choice.player, choice.id, { target: pi });
          break;
        case "cancelChoice": choice = null; render(); schedule(); break;
        case "draw":
          if (me !== null && !hiddenView() && apply(E.draw(s, me))) { s.pendingJump = null; changed(); }
          break;
        case "keep":
          if (me !== null && !hiddenView() && apply(E.pass(s, me))) changed();
          break;
        case "call":
          if (me !== null && !hiddenView() && apply(E.callOne(s, me))) {
            // Calling does not cancel a computer's planned cut-in; rebind it to the new sequence.
            var pendingCall = s.pendingJump;
            if (pendingCall) pendingCall.seq = s.seq;
            var wasScheduled = !!timer;
            save(); render(takeNewEvents());
            if (!wasScheduled || !timer) schedule();
          }
          break;
        case "catch":
          if (me !== null && !hiddenView() && apply(E.catchPlayer(s, me, pi))) {
            if (s.pendingJump) s.pendingJump.seq = s.seq;
            save(); render(takeNewEvents());
            if (!timer) schedule();
          }
          break;
        case "privacyCall":
          if (hiddenView() && apply(E.callOne(s, pi))) { save(); render(takeNewEvents()); }
          break;
        case "privacyCatch":
          if (hiddenView() && apply(E.catchPlayer(s, s.turn, pi))) { save(); render(takeNewEvents()); }
          break;
      }
    }

    function onKey(e) {
      if (!isOpen()) return;
      // Keep arcade and site shortcuts from acting behind this table.
      e.stopImmediatePropagation();
      if (e.type !== "keydown") return;
      var k = e.key;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var dialog = el.querySelector(".one-dialog");
      if (k === "Escape") {
        e.preventDefault();
        if (choice) { choice = null; render(); schedule(); }
        else if (modal) {
          modal = null;
          render(); schedule();
        } else if (screen === "game") { modal = "menu"; clearTimer(); render(); }
        else close();
        return;
      }
      if (k === "Tab") {
        var scope = dialog || el;
        var items = Array.prototype.filter.call(scope.querySelectorAll("button:not(:disabled),input:not(:disabled),[tabindex='0']"), function (n) {
          return n.getClientRects().length > 0 && !n.closest("[inert]");
        });
        if (!items.length) return;
        var first = items[0], last = items[items.length - 1];
        if (e.shiftKey && (document.activeElement === first || !scope.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && (document.activeElement === last || !scope.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
        return;
      }
      if (choice && isWild(E.DECK[choice.id]) && /^[1-4]$/.test(k)) {
        e.preventDefault();
        commitCard(choice.player, choice.id, { color: Number(k) - 1 });
        return;
      }
      if (screen !== "game" || !s || dialog || hiddenView()) return;
      var hand = Array.prototype.slice.call(el.querySelectorAll(".one-hand-card"));
      var index = hand.indexOf(document.activeElement);
      if (k === "ArrowLeft" || k === "ArrowRight" || k === "ArrowUp" || k === "ArrowDown" || k === "Home" || k === "End") {
        if (!hand.length) return;
        e.preventDefault();
        var next = index;
        if (k === "Home") next = 0;
        else if (k === "End") next = hand.length - 1;
        else if (index < 0) {
          next = hand.findIndex(function (n) { return n.classList.contains("playable"); });
          if (next < 0) next = 0;
        } else next = (index + ((k === "ArrowLeft" || k === "ArrowUp") ? -1 : 1) + hand.length) % hand.length;
        hand[next].focus({ preventScroll: false });
        return;
      }
      if (e.repeat) return;
      var lower = k.toLowerCase(), target = null;
      if (lower === "d") target = el.querySelector('.one-controls [data-act="draw"]');
      else if (lower === "k") target = el.querySelector('.one-controls [data-act="keep"]');
      else if (lower === "o") target = el.querySelector('.one-controls [data-act="call"]');
      else if (lower === "c") target = el.querySelector('.one-controls [data-act="catch"]');
      else if (lower === "h" || k === "?") target = el.querySelector('[data-act="help"]');
      if (target) { e.preventDefault(); if (!target.disabled) target.click(); }
    }
    root.addEventListener("keydown", onKey, true);
    root.addEventListener("keyup", onKey, true);
    root.addEventListener("resize", function () { if (isOpen() && screen === "game") render(); });
    document.addEventListener("visibilitychange", function () {
      if (!isOpen()) return;
      if (document.hidden) {
        clearTimer();
        if (screen === "game") {
          save();
          if (s.config.mode === "pass" && active(s)) {
            viewer = null; jumpViewer = null; choice = null;
            render();
          }
        }
      } else schedule();
    });
    root.addEventListener("pagehide", function () { if (isOpen() && screen === "game") save(); });
    if (media && media.addEventListener) media.addEventListener("change", function () { if (isOpen()) render(); });

    E.open = open;
    E.close = close;
    E.isOpen = isOpen;

    // Direct link: ?one=1 or #one=1 opens One straight away (works in Kids Mode too).
    function directLink() {
      var want = false;
      try {
        var q = new URLSearchParams(location.search);
        if (q.get("one") || q.get("game") === "one-cards") want = true;
        if (/[#&]one=/.test(location.hash || "")) want = true;
      } catch (e) {}
      if (!want) return;
      var tries = 0;
      (function go() {
        tries++;
        if (root.EV_ARCADE_GAMES && root.EV_ARCADE_GAMES.registry && root.EV_ARCADE_GAMES.registry["one-cards"] && root.EV_ARCADE && document.getElementById("arcadeRoot")) {
          try {
            var skip = document.getElementById("introSkip");
            if (skip && !skip.hidden && skip.offsetParent !== null) skip.click();
          } catch (e) {}
          // Open through the cabinet so the finished game awards tickets like a normal visit.
          if (!isOpen()) {
            try { root.EV_ARCADE.openCabinet("one-cards", { mode: "normal" }); } catch (e) { open({}); }
            if (!isOpen()) open({});
          }
          return;
        }
        if (tries < 80) setTimeout(go, 150);
      })();
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", directLink);
    else directLink();

    function launchRoomOrArcade(opts) {
      var A = root.EV_ARCADE;
      open({
        pass: !!opts.twoPlayer,
        award: function (score, msg) {
          var st = A && A.shared();
          if (!st) return 0;
          var tickets = Math.max(5, Math.round(score * .05));
          st.tickets += tickets;
          st.lifetimeTickets += tickets;
          if (score > (st.highScores["one-cards"] || 0)) st.highScores["one-cards"] = score;
          A.saveShared();
          return tickets;
        }
      });
      return { width: 480, height: 360, update: function () {}, draw: function () {}, destroy: close };
    }

    var G = root.EV_ARCADE_GAMES;
    if (G && !G.registry["one-cards"]) {
      G.register({
        id: "one-cards", title: "One", floor: "80s", category: "cards",
        twoPlayer: true, kids: true, icon: "🃏", color: "#35e6ef",
        marquee: "linear-gradient(135deg,#35e6ef,#39236f)",
        controls: "cards", hint: "Match colors, numbers or symbols. Be first to empty your hand!",
        ticketRate: .05,
        openCustom: open,
        closeCustom: close,
        create: launchRoomOrArcade
      });
      var ART = root.EV_ARCADE_ART;
      if (ART && ART.drawPreview) {
        var original = ART.drawPreview;
        ART.drawPreview = function (ctx, id, t, W, H) {
          if (id !== "one-cards") return original.apply(this, arguments);
          W = W || 480; H = H || 360;
          ctx.save();
          ctx.setTransform(W / 480, 0, 0, H / 360, 0, 0);
          var grad = ctx.createLinearGradient(0, 0, 0, 360);
          grad.addColorStop(0, "#100c2c"); grad.addColorStop(1, "#09071b");
          ctx.fillStyle = grad; ctx.fillRect(0, 0, 480, 360);
          ctx.strokeStyle = "rgba(183,154,255,.25)"; ctx.lineWidth = 1;
          for (var x = -240; x <= 720; x += 60) { ctx.beginPath(); ctx.moveTo(240, 220); ctx.lineTo(x, 360); ctx.stroke(); }
          for (var y = 230; y < 360; y += 25) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(480, y); ctx.stroke(); }
          var vals = ["3", "7", "1", "9"];
          for (var i = 0; i < 4; i++) {
            ctx.save();
            ctx.translate(240 + (i - 1.5) * 82, 174 + Math.abs(i - 1.5) * 18 + (reduced() ? 0 : Math.sin(t * 1.8 + i) * 5));
            ctx.rotate((i - 1.5) * .13);
            ctx.shadowColor = E.COLORS[i].hex; ctx.shadowBlur = 18;
            ctx.fillStyle = "#17132f"; ctx.fillRect(-43, -66, 86, 132);
            ctx.shadowBlur = 0;
            ctx.strokeStyle = E.COLORS[i].hex; ctx.lineWidth = 3; ctx.strokeRect(-43, -66, 86, 132);
            ctx.fillStyle = E.COLORS[i].hex;
            ctx.font = "bold 58px monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillText(vals[i], 0, 0);
            ctx.fillRect(-32, 48, 64, 5);
            ctx.restore();
          }
          ctx.restore();
        };
      }
    }
  }

  var engine = {
    COLORS: COLORS, ACTIONS: ACTIONS, PERSONALITIES: PERSONALITIES, DECK: DECK,
    DEFAULT_RULES: DEFAULT_RULES, create: create, nextRound: nextRound, play: play,
    draw: draw, pass: pass, callOne: callOne, catchPlayer: catchPlayer,
    canCall: canCall, canCatch: canCatch, canPlay: canPlay, legal: legal,
    legalView: legalView, view: view, decide: decide, cpuTurn: cpuTurn, cpuCatch: cpuCatch,
    validate: validate, shuffle: shuffle, unbiased: unbiased, handPoints: handPoints,
    cardPoints: cardPoints, cardName: cardName, step: step, setTestRandom: setTestRandom,
    refill: refill, take: take
  };
  if (typeof document !== "undefined" && root && root.document) installUI(engine);
  return engine;
});
