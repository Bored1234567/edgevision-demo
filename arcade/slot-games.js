/* EdgeVision Card Lounge: Starfall Slots.
   Three reels, one center payline. Free play chips only, shared with the other Card Lounge games
   (localStorage "edgevision_card_lounge_v1"). Never touches tickets, prizes or tips.
   Available in Kids Mode. Not part of the daily challenge or tournaments. */
(function () {
  "use strict";
  if (window.EV_SLOTS || !window.EV_CARDS) return;

  var SAVE_KEY = "edgevision_card_lounge_v1";
  var REFILL_TO = 2000, MIN_BET = 5, MAX_BET = 500;
  var NAME = "Starfall Slots";
  var SYMBOLS = ["◎", "🐕", "🐶", "🪐", "🚀", "💎", "7️⃣"];
  var LABELS = ["Solana ring", "Dog", "Puppy", "Planet", "Rocket", "Diamond", "Lucky seven"];
  var COLORS = { 5: "#c8323c", 10: "#2b5fb8", 25: "#2f8f4e", 100: "#222" };

  // ---------- Shared chip bank ----------
  function bank() { return window.EV_CARDS._save(); }
  function wallet() { return bank().chips; }
  function persist() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(bank())); return true; } catch (e) { return false; }
  }
  function settings() { return bank().settings || {}; }
  function round2(x) { return Math.round((x + Number.EPSILON) * 100) / 100; }
  function fmt(n) { return round2(Number(n) || 0).toLocaleString("en-US", { maximumFractionDigits: 2 }); }
  function validSymbol(n) { return Number.isInteger(n) && n >= 0 && n < SYMBOLS.length; }
  function validLine(r) { return Array.isArray(r) && r.length === 3 && r.every(validSymbol); }

  function store() {
    var b = bank();
    if (!b.slots || typeof b.slots !== "object" || Array.isArray(b.slots)) b.slots = {};
    var s = b.slots;
    if (!Array.isArray(s.recent)) s.recent = [];
    if (!Number.isInteger(s.bet) || s.bet < MIN_BET || s.bet > MAX_BET) s.bet = 10;
    s.rounds = Number(s.rounds) || 0;
    s.pending = Math.max(0, Number(s.pending) || 0);
    return s;
  }
  function totalChips() { return round2(window.EV_CARDS.chips() + (spinState ? spinState.bet : 0)); }

  // Kept separate from tables.pending: the table module clears that object on startup.
  function refundInterrupted() {
    var b = bank();
    if (!b.slots) return 0;
    var s = store(), amt = s.pending;
    if (amt > 0) {
      b.chips = round2(b.chips + amt);
      s.pending = 0;
      persist();
      return amt;
    }
    return 0;
  }

  // ---------- Fair random outcomes and exact payout ----------
  function randBelow(n) {
    var c = window.crypto;
    if (!c || !c.getRandomValues) throw new Error("Secure randomness unavailable");
    var buf = new Uint32Array(1);
    var limit = Math.floor(4294967296 / n) * n;
    do { c.getRandomValues(buf); } while (buf[0] >= limit);
    return buf[0] % n;
  }
  function evaluate(r) {
    var a = r[0], b = r[1], c = r[2];
    if (a === b && b === c) {
      var m = a === 6 ? 20 : a === 0 ? 10 : 5;
      return { multiplier: m, kind: "triple", label: "Three " + SYMBOLS[a], matches: [0, 1, 2] };
    }
    if (a === b) return { multiplier: 1.5, kind: "pair", label: "Pair of " + SYMBOLS[a], matches: [0, 1] };
    if (a === c) return { multiplier: 1.5, kind: "pair", label: "Pair of " + SYMBOLS[a], matches: [0, 2] };
    if (b === c) return { multiplier: 1.5, kind: "pair", label: "Pair of " + SYMBOLS[b], matches: [1, 2] };
    return { multiplier: 0, kind: "none", label: "No win", matches: [] };
  }
  var STATS = (function () {
    var s = { total: 0, returned: 0, seven: 0, ring: 0, other: 0, pair: 0, none: 0 };
    for (var a = 0; a < 7; a++) for (var b = 0; b < 7; b++) for (var c = 0; c < 7; c++) {
      var e = evaluate([a, b, c]);
      s.total++; s.returned += e.multiplier;
      if (e.kind === "triple") { if (a === 6) s.seven++; else if (a === 0) s.ring++; else s.other++; }
      else if (e.kind === "pair") s.pair++;
      else s.none++;
    }
    s.rtp = s.returned / s.total;
    s.hit = (s.total - s.none) / s.total;
    
    return s;
  })();

  // ---------- Sound and motion: same shared settings as the lounge ----------
  var actx = null;
  function soundOn() {
    if (settings().sound === false) return false;
    try { if (window.EV_ARCADE && window.EV_ARCADE.sfx) return !!window.EV_ARCADE.sfx().isEnabled(); } catch (e) {}
    return true;
  }
  function tone(freq, dur, type, vol, slide, wait) {
    if (!soundOn()) return;
    try {
      if (!actx && (window.AudioContext || window.webkitAudioContext)) actx = new (window.AudioContext || window.webkitAudioContext)();
      if (!actx) return;
      if (actx.state === "suspended") { try { actx.resume(); } catch (e) {} }
      var t = actx.currentTime + (wait || 0);
      var o = actx.createOscillator(), g = actx.createGain();
      o.type = type || "triangle";
      o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      o.connect(g); g.connect(actx.destination);
      o.start(t); o.stop(t + dur + 0.02);
    } catch (e) {}
  }
  var SND = {
    start: function () { tone(180, 0.22, "triangle", 0.09, 420); },
    tick: function () { tone(950, 0.035, "square", 0.012, 700); },
    stop: function () { tone(240, 0.12, "triangle", 0.12, 110); tone(620, 0.06, "sine", 0.04); },
    chip: function () { tone(1100, 0.06, "triangle", 0.05, 1500); tone(1400, 0.07, "triangle", 0.04, 0, 0.045); },
    lose: function () { tone(300, 0.25, "triangle", 0.045, 180); },
    win: function (m) {
      var notes = m >= 20 ? [523, 659, 784, 1046, 1318, 1568, 2093] : m >= 5 ? [523, 659, 784, 1046, 1318] : [523, 659, 784];
      notes.forEach(function (f, i) { tone(f, i === notes.length - 1 ? 0.4 : 0.16, "triangle", 0.075, 0, i * 0.09); });
    }
  };
  function reduced() {
    if (settings().reduced) return true;
    try { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; }
  }

  // ---------- View ----------
  var overlay = null, returnFocus = null, panelFocus = null, toastTimer = null;
  var spinState = null, timers = [], animations = [null, null, null], counterRaf = 0;
  var current = [0, 1, 4], neighbors = [[3, 5], [2, 6], [1, 0]];
  var last = null, message = "", stopped = [false, false, false];

  function isOpen() { return !!overlay && !overlay.hidden; }
  function $(sel) { return overlay ? overlay.querySelector(sel) : null; }
  function later(fn, ms) { var id = setTimeout(fn, ms); timers.push(id); return id; }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }

  function setClass(el, name, on) {
    if (el && el.classList.contains(name) !== !!on) el.classList.toggle(name, !!on);
  }
  function text(sel, value) {
    var el = $(sel);
    if (el && el.textContent !== String(value)) el.textContent = String(value);
  }
  function sym(n, center) {
    return '<div class="ss-sym ss-s' + n + (center ? " ss-center" : "") + '"><span>' + SYMBOLS[n] + "</span></div>";
  }
  function drawStrip(i, list) {
    var strip = $("#ssStrip" + i);
    if (!strip) return;
    if (animations[i]) {
      try { animations[i].cancel(); } catch (e) {}
      animations[i] = null;
    }
    strip.style.transform = "translateY(0)";
    strip.innerHTML = list.map(function (n, k) { return sym(n, list.length === 3 && k === 1); }).join("");
  }
  function showStatic(i) {
    drawStrip(i, [neighbors[i][0], current[i], neighbors[i][1]]);
    var reel = $("#ssReel" + i);
    if (reel) {
      setClass(reel, "is-spinning", false);
      setClass(reel, "is-waiting", false);
      reel.setAttribute("aria-label", "Reel " + (i + 1) + ": " + LABELS[current[i]]);
    }
  }

  function fitBet() {
    var s = store(), w = wallet();
    if (!spinState && w >= MIN_BET && s.bet > w) s.bet = Math.min(MAX_BET, Math.floor(w));
    return s.bet;
  }

  function ensureOverlay() {
    if (overlay) return;
    overlay = document.createElement("div");
    overlay.id = "evSlotsOverlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", NAME);
    overlay.tabIndex = -1;
    overlay.hidden = true;
    document.body.appendChild(overlay);
    overlay.addEventListener("click", onClick);
  }

  function miniPay() {
    return '<div class="ss-pay"><div><span class="ss-seven-mini" aria-label="Three sevens">777</span><b>20×</b></div>' +
      '<div><span aria-label="Three Solana rings"><i class="ss-ring">◎ ◎ ◎</i></span><b>10×</b></div>' +
      '<div><span>Any other triple</span><b>5×</b></div>' +
      '<div><span>Any pair</span><b>1.5×</b></div></div>';
  }

  function render() {
    var reels = [0, 1, 2].map(function (i) {
      return '<div class="ss-reel" id="ssReel' + i + '" role="img"><div class="ss-strip" id="ssStrip' + i + '"></div><div class="ss-glass" aria-hidden="true"></div></div>';
    }).join("");
    var chips = [5, 10, 25, 100].map(function (v) {
      return '<button type="button" class="bj-chipbtn ss-chip" data-s="add" data-v="' + v + '" style="background:' + COLORS[v] + '" aria-label="Add ' + v + ' chips to bet">+' + v + "</button>";
    }).join("");
    overlay.innerHTML =
      '<div class="cl-top">' +
        '<button type="button" class="cl-btn ss-back" data-s="back">← Lounge</button>' +
        "<h1>" + NAME + "</h1>" +
        '<span class="cl-chips" title="Free play chips"><span class="cl-chipicon" aria-hidden="true"></span><span id="ssChipCount"></span></span>' +
        '<button type="button" class="cl-btn icon" data-s="settings" aria-label="Settings">⚙️</button>' +
        '<button type="button" class="cl-btn icon" data-s="close" aria-label="Close">✕</button>' +
      "</div>" +
      '<div class="cl-body ss-body"><div class="ss-layout">' +
        '<section class="ss-machine" id="ssMachine" aria-label="Slot machine">' +
          '<div class="ss-marquee"><span class="ss-stars" aria-hidden="true">✦ ✧ ✦</span><div class="ss-title">STARFALL</div><div class="ss-sub">THREE REELS · ONE CENTER LINE</div></div>' +
          '<div class="ss-window" id="ssWindow">' + reels + '<div class="ss-line" aria-hidden="true"><i></i><i></i></div></div>' +
          '<div class="ss-meters"><div><small>BET</small><b id="ssBetMeter"></b></div>' +
            '<div class="ss-winmeter"><small>WIN</small><b id="ssWin" aria-live="off">0</b></div>' +
            '<div><small>AVAILABLE</small><b id="ssAvailable"></b></div></div>' +
          '<p class="ss-message" id="ssMessage" role="status" aria-live="polite"></p>' +
        "</section>" +
        '<section class="ss-controls" aria-label="Slot controls">' +
          '<div class="ss-refill" id="ssRefill"></div>' +
          '<div class="ss-bethead"><div><span class="ss-kicker">YOUR BET</span><strong id="ssBet"></strong></div>' +
            '<div class="ss-limits"><button type="button" class="cl-btn" data-s="min">Min 5</button><button type="button" class="cl-btn" data-s="down" aria-label="Decrease bet by 5">−</button><button type="button" class="cl-btn" data-s="max">Max</button></div></div>' +
          '<div class="ss-chips">' + chips + "</div>" +
          '<p class="ss-hint">Tap chips to add. Bet 5–500 free play chips.</p>' +
          '<button type="button" class="cl-primary ss-spin" id="ssSpin" data-s="spin">SPIN</button>' +
          '<div class="ss-paybox"><div class="ss-kicker">PAYTABLE</div>' + miniPay() + '<div class="ss-rtp">Return to player ' + (STATS.rtp * 100).toFixed(2) + '% · pays include your bet</div></div>' +
          '<div class="ss-toolbar"><button type="button" class="cl-btn" data-s="rules">How to Play</button></div>' +
          '<div class="ss-history"><div class="ss-kicker">RECENT RESULTS</div><div id="ssHistory" class="ss-history-list"></div></div>' +
        "</section>" +
      "</div></div>" +
      '<div class="cl-note">Free play chips, no cash value · chips can\'t be bought, cashed out or traded for tickets</div>';
    [0, 1, 2].forEach(showStatic);
    update();
  }

  function update() {
    if (!isOpen()) return;
    setClass(overlay, "cl-reduced", !!settings().reduced);
    var s = store(), busy = !!spinState, bet = busy ? spinState.bet : fitBet(), w = wallet();
    text("#ssChipCount", fmt(totalChips()));
    text("#ssBetMeter", fmt(bet));
    text("#ssBet", fmt(bet) + " chips");
    text("#ssAvailable", fmt(w));
    text("#ssMessage", message || "Choose a bet and match symbols on the center line.");
    var cap = Math.min(MAX_BET, Math.floor(w));
    Array.prototype.forEach.call(overlay.querySelectorAll(".ss-controls [data-s]"), function (b) {
      var a = b.getAttribute("data-s");
      if (a === "add") b.disabled = busy || w < MIN_BET || bet >= cap;
      if (a === "min" || a === "down") b.disabled = busy || bet <= MIN_BET;
      if (a === "max") b.disabled = busy || w < MIN_BET || bet >= cap;
    });
    var spin = $("#ssSpin");
    if (spin) {
      spin.disabled = !busy && w < MIN_BET;
      spin.setAttribute("data-s", busy ? "skip" : "spin");
      spin.textContent = busy ? "SKIP TO RESULT" : "SPIN · " + fmt(bet) + " CHIPS";
    }
    var refill = $("#ssRefill"), rh = "";
    if (!busy && w < MIN_BET) {
      if (totalChips() < MIN_BET)
        rh = '<div class="cl-refill">You\'re out of free play chips. <button type="button" class="cl-primary" data-s="refill">Free refill to ' + fmt(REFILL_TO) + "</button></div>";
      else
        rh = '<div class="cl-refill">Your remaining chips are at another table. Leave that table to bring them back.</div>';
    }
    if (refill && refill.getAttribute("data-html") !== rh) { refill.innerHTML = rh; refill.setAttribute("data-html", rh); }
    setClass(refill, "empty", !rh);

    var machine = $("#ssMachine"), win = !busy && last && last.multiplier > 0;
    setClass(machine, "is-win", win);
    setClass(machine, "is-jackpot", win && last.multiplier === 20);
    setClass(machine, "is-spinning", busy);
    [0, 1, 2].forEach(function (i) {
      var r = $("#ssReel" + i);
      setClass(r, "is-match", win && last.matches.indexOf(i) >= 0);
    });

    var recent = s.recent.filter(function (h) { return h && validLine(h.r); });
    var html = recent.length ? recent.slice().reverse().map(function (h) {
      return '<div class="ss-result' + (h.ret > 0 ? " win" : "") + '" title="' + (h.ret > 0 ? "Returned " + fmt(h.ret) + " chips" : "No win") + '" aria-label="' +
        h.r.map(function (n) { return LABELS[n]; }).join(", ") + ", " + (h.ret > 0 ? "returned " + fmt(h.ret) + " chips" : "no win") + '">' +
        '<span class="ss-result-syms">' + h.r.map(function (n) { return n === 0 ? '<i class="ss-ring">◎</i>' : SYMBOLS[n]; }).join("") + "</span>" +
        "<b>" + (h.ret > 0 ? "+" + fmt(h.ret) : "—") + "</b></div>";
    }).join("") : '<span class="ss-empty">Your spins will appear here.</span>';
    var hist = $("#ssHistory");
    if (hist && hist.getAttribute("data-html") !== html) { hist.innerHTML = html; hist.setAttribute("data-html", html); }
  }

  // ---------- Spin and settlement ----------
  function startSpin() {
    if (spinState || !isOpen()) return;
    var s = store(), bet = fitBet();
    if (wallet() < MIN_BET) { update(); toast("Not enough free play chips. Take a free refill or return chips from another table."); return; }
    if (!Number.isInteger(bet) || bet < MIN_BET || bet > MAX_BET || bet > wallet()) { toast("Choose a valid bet."); return; }
    var result, nextNeighbors;
    try {
      result = [randBelow(7), randBelow(7), randBelow(7)];
      nextNeighbors = result.map(function () { return [randBelow(7), randBelow(7)]; });
    } catch (e) {
      toast("This browser can't provide secure randomness, so the spin didn't start. No chips were taken.");
      return;
    }
    var b = bank();
    var before = { line: current.slice(), neighbors: neighbors.map(function (n) { return n.slice(); }) };
    b.chips = round2(b.chips - bet);
    s.pending = bet;
    spinState = { bet: bet, result: result, neighbors: nextNeighbors, startedAt: performance.now() };
    persist();
    clearTimers();
    stopCounter();
    last = null;
    stopped = [false, false, false];
    text("#ssWin", "0");
    message = "Spinning…";
    SND.start();
    update();

    var calm = reduced(), fast = !!settings().fast;
    var times = calm ? (fast ? [80, 140, 200] : [150, 300, 450]) : [1000, 1550, 2150].map(function (t) { return fast ? Math.round(t * 0.4) : t; });
    // A little suspense when the first two reels match. The outcome is already fixed.
    var suspense = result[0] === result[1];
    if (suspense && !calm && !fast) times[2] += 350;

    for (var i = 0; i < 3; i++) {
      (function (i) {
        if (!calm) animateReel(i, times[i], before);
        later(function () { stopReel(i); }, times[i]);
      })(i);
    }
    if (!calm) {
      for (var t = 120; t < times[2]; t += fast ? 110 : 150) later(function () { if (spinState) SND.tick(); }, t);
    }
  }

  function animateReel(i, duration, before) {
    var strip = $("#ssStrip" + i), reel = $("#ssReel" + i);
    if (!strip) return;
    // Final symbols are at the top; the strip travels downward to reveal them.
    var p = spinState;
    var list = [p.neighbors[i][0], p.result[i], p.neighbors[i][1]];
    var count = 14 + i * 6;
    for (var k = 0; k < count; k++) list.push((before.line[i] + k * 3 + i + 1) % 7);
    // End with the previous visible symbols.
    if (list.length % 3 !== 0) while (list.length % 3 !== 0) list.push(0);
    list = list.slice(0, list.length - 3).concat([before.neighbors[i][0], before.line[i], before.neighbors[i][1]]);
    drawStrip(i, list);
    setClass(reel, "is-spinning", true);
    var start = -((list.length - 3) / list.length) * 100;
    if (strip.animate) {
      animations[i] = strip.animate([
        { transform: "translateY(" + start + "%)", offset: 0, easing: "cubic-bezier(.25,.55,.3,1)" },
        { transform: "translateY(" + (0.10 / list.length * 100) + "%)", offset: 0.91, easing: "ease-in-out" },
        { transform: "translateY(0)", offset: 1 }
      ], { duration: duration, fill: "forwards" });
    } else {
      showStatic(i);
    }
  }

  function stopReel(i) {
    if (!spinState || stopped[i]) return;
    stopped[i] = true;
    current[i] = spinState.result[i];
    neighbors[i] = spinState.neighbors[i].slice();
    showStatic(i);
    SND.stop();
    if (i === 1 && spinState.result[0] === spinState.result[1] && !reduced()) {
      setClass($("#ssReel2"), "is-waiting", true);
      message = "Two match… here comes the last reel!";
      text("#ssMessage", message);
    }
    if (stopped[0] && stopped[1] && stopped[2]) settle(false);
  }

  function stopCounter() {
    if (counterRaf) cancelAnimationFrame(counterRaf);
    counterRaf = 0;
  }
  function countWin(amount, instant) {
    stopCounter();
    if (!amount || instant || reduced() || !isOpen()) { text("#ssWin", fmt(amount)); return; }
    var start = performance.now();
    var duration = settings().fast ? 300 : amount >= 0 && last && last.multiplier >= 5 ? 1100 : 550;
    function frame(now) {
      var p = Math.min(1, Math.max(0, (now - start) / duration));
      var v = amount * (1 - Math.pow(1 - p, 3));
      if (p < 1) {
        text("#ssWin", fmt(Math.floor(v * 2) / 2));
        counterRaf = requestAnimationFrame(frame);
      } else {
        text("#ssWin", fmt(amount));
        counterRaf = 0;
      }
    }
    counterRaf = requestAnimationFrame(frame);
  }

  function settle(instant) {
    if (!spinState) return;
    clearTimers();
    var p = spinState, e = evaluate(p.result), s = store(), b = bank();
    var ret = round2(p.bet * e.multiplier);
    spinState = null;
    b.chips = round2(b.chips + ret);
    s.pending = 0;
    s.rounds++;
    s.recent = s.recent.concat([{ r: p.result.slice(), bet: p.bet, ret: ret }]).slice(-12);
    persist();
    current = p.result.slice();
    neighbors = p.neighbors.map(function (n) { return n.slice(); });
    last = Object.assign({ bet: p.bet, returned: ret, result: p.result.slice() }, e);
    stopped = [true, true, true];
    message = ret > 0
      ? (e.multiplier === 20 ? "Jackpot! " : "") + e.label + " · " + e.multiplier + "× · " + fmt(ret) + " chips returned"
      : "No win this time. Try another spin whenever you like.";
    if (isOpen()) [0, 1, 2].forEach(showStatic);
    if (!instant) { if (ret > 0) SND.win(e.multiplier); else SND.lose(); }
    update();
    countWin(ret, instant);
    if (isOpen() && $("#ssSpin") && document.activeElement === document.body) {
      try { $("#ssSpin").focus({ preventScroll: true }); } catch (err) {}
    }
  }

  // ---------- Open and close ----------
  function restoreLast() {
    var s = store(), h = s.recent[s.recent.length - 1];
    if (!last && h && validLine(h.r)) {
      current = h.r.slice();
      last = Object.assign({ bet: h.bet, returned: h.ret, result: h.r.slice() }, evaluate(h.r));
      neighbors = h.r.map(function (n, i) { return [(n + 1 + i) % 7, (n + 3 + i) % 7]; });
    }
  }
  function open() {
    ensureOverlay();
    if (isOpen()) return true;
    var lo = document.getElementById("evCardsOverlay"), tb = document.getElementById("evTablesOverlay");
    returnFocus = document.activeElement;
    if (tb && !tb.hidden && window.EV_TABLES) window.EV_TABLES.close();
    if (lo && !lo.hidden) window.EV_CARDS.close();
    restoreLast();
    message = "";
    overlay.hidden = false;
    overlay.scrollTop = 0;
    document.body.classList.add("ev-cards-open");
    render();
    text("#ssWin", fmt(last ? last.returned : 0));
    if (refunded > 0) {
      message = "Your interrupted spin was refunded: " + fmt(refunded) + " free play chips.";
      refunded = 0;
      update();
    }
    try { overlay.querySelector("#ssSpin").focus({ preventScroll: true }); } catch (e) {}
    return true;
  }
  function hide() {
    if (!isOpen()) return;
    settle(true);
    clearTimers();
    stopCounter();
    animations.forEach(function (a, i) { if (a) { try { a.cancel(); } catch (e) {} animations[i] = null; } });
    overlay.hidden = true;
    document.body.classList.remove("ev-cards-open");
    persist();
  }
  function close() {
    if (!isOpen()) return;
    hide();
    if (returnFocus && returnFocus.isConnected && returnFocus.focus) {
      try { returnFocus.focus({ preventScroll: true }); } catch (e) {}
    }
  }
  function goLounge() {
    hide();
    window.EV_CARDS.open();
  }

  // ---------- Rules and settings ----------
  function closePanel() {
    var p = $(".cl-panel");
    if (!p) return;
    p.remove();
    if (panelFocus && panelFocus.isConnected) { try { panelFocus.focus({ preventScroll: true }); } catch (e) {} }
    panelFocus = null;
  }
  function panel(title, html, kind) {
    var old = $(".cl-panel");
    if (old) old.remove(); else panelFocus = document.activeElement;
    var p = document.createElement("div");
    p.className = "cl-panel";
    p.setAttribute("data-panel", kind || "");
    p.innerHTML = '<div class="cl-sheet" role="dialog" aria-label="' + title + '"><header><h2>' + title + '</h2><button type="button" class="cl-btn icon" data-s="panel-close" aria-label="Close">✕</button></header><div class="content">' + html + "</div></div>";
    overlay.appendChild(p);
    if (!old) { try { p.querySelector("button").focus({ preventScroll: true }); } catch (e) {} }
  }
  function toast(msg) {
    var t = $(".cl-toast");
    if (t) t.remove();
    clearTimeout(toastTimer);
    t = document.createElement("div");
    t.className = "cl-toast";
    t.setAttribute("role", "status");
    t.textContent = msg;
    overlay.appendChild(t);
    toastTimer = setTimeout(function () { if (t.parentNode) t.remove(); }, 2400);
  }
  function sw(name, label, on) {
    return '<div class="cl-opt"><span>' + label + '</span><button type="button" class="cl-btn cl-switch" data-s="toggle" data-key="' + name + '" aria-label="' + label + '" aria-pressed="' + !!on + '">' + (on ? "On" : "Off") + "</button></div>";
  }
  function settingsHTML() {
    var s = settings();
    var h = sw("sound", "Sound effects", s.sound !== false) + sw("fast", "Fast play", !!s.fast) + sw("reduced", "Reduced motion", !!s.reduced);
    h += "<h3>Free play chips</h3><p>You have " + fmt(totalChips()) + " free play chips, shared with Starlight Hold'em, Moonlit Blackjack, Velvet Baccarat and Ivory Roulette. They have no cash value and can't be bought, sold, cashed out, transferred, or traded for arcade tickets, prizes or tips. If you run out, a free refill is always available right away.</p>";
    if (!spinState && totalChips() < MIN_BET) h += '<button type="button" class="cl-primary" data-s="refill">Free refill to ' + fmt(REFILL_TO) + "</button>";
    h += "<h3>Keyboard</h3><p>Enter or Space on the Spin button starts a spin. Enter also spins when no button is focused. Escape closes a panel or the game.</p>";
    return h;
  }
  function rulesHTML() {
    var pct = function (n) { return (100 * n / STATS.total).toFixed(2) + "%"; };
    return "<p><b>Starfall Slots</b> has three reels and one payline, across the center. The symbols above and below it are only decoration.</p>" +
      "<p>Tap chips to add to your bet, from <b>5</b> to <b>500</b> free play chips. Min resets it to 5, − takes away 5, and Max sets the highest bet you can make. Press <b>Spin</b>. Reels stop from left to right; you can skip to the result.</p>" +
      "<h3>Paytable</h3><table class='ss-table'><thead><tr><th>Center line</th><th>Pays</th><th>Chance</th></tr></thead><tbody>" +
      "<tr><td>Three 7️⃣</td><td>20×</td><td>" + pct(STATS.seven) + " (" + STATS.seven + "/343)</td></tr>" +
      "<tr><td>Three ◎</td><td>10×</td><td>" + pct(STATS.ring) + " (" + STATS.ring + "/343)</td></tr>" +
      "<tr><td>Any other three of a kind<br><small>🐕 🐶 🪐 🚀 💎</small></td><td>5×</td><td>" + pct(STATS.other) + " (" + STATS.other + "/343)</td></tr>" +
      "<tr><td>Any pair (exactly two matching)</td><td>1.5×</td><td>" + pct(STATS.pair) + " (" + STATS.pair + "/343)</td></tr>" +
      "<tr><td>All three different</td><td>0×</td><td>" + pct(STATS.none) + " (" + STATS.none + "/343)</td></tr>" +
      "</tbody></table>" +
      "<p>Payouts are the total chips returned, including your bet. They don't stack. For example, a 10-chip bet returns 200 chips for three 7s, or 15 chips for a pair.</p>" +
      "<h3>Return to player: " + (STATS.rtp * 100).toFixed(2) + "%</h3>" +
      "<p>Each reel independently picks one of the seven symbols, all equally likely, using your browser's cryptographic random number generator. There are 7 × 7 × 7 = 343 equally likely results. Adding up every payout gives " + STATS.returned + ", and " + STATS.returned + " ÷ 343 = <b>" + (STATS.rtp * 100).toFixed(2) + "%</b>.</p>" +
      "<p>Over a very long run, that means about " + (STATS.rtp * 100).toFixed(2) + " free play chips come back for every 100 bet. About " + (STATS.hit * 100).toFixed(2) + "% of spins return any chips. Every bet size has the same return. Past spins don't affect future ones.</p>" +
      "<h3>Leaving the game</h3><p>Closing the game or returning to the lounge during a spin finishes that spin and pays its result. If the page reloads or the tab closes mid-spin, that spin's bet is refunded on your next visit.</p>" +
      "<p>Free play chips only. No cash value. Your chips are shared with every Card Lounge game. Starfall Slots isn't part of the daily challenge or tournaments.</p>";
  }
  function doRefill() {
    if (spinState) return;
    if (totalChips() < MIN_BET) {
      bank().chips = round2(bank().chips + REFILL_TO - Math.max(0, totalChips()));
      bank().refills = (bank().refills || 0) + 1;
      persist();
      SND.chip();
      message = "Free refill added. You have " + fmt(wallet()) + " free play chips.";
      closePanel();
      update();
      toast("Free refill added");
    }
  }

  function onClick(e) {
    var b = e.target.closest ? e.target.closest("[data-s]") : null;
    if (!b || !overlay.contains(b)) {
      if (e.target.classList && e.target.classList.contains("cl-panel")) closePanel();
      return;
    }
    if (b.disabled) return;
    var a = b.getAttribute("data-s"), s = store();
    switch (a) {
      case "back": goLounge(); break;
      case "close": close(); break;
      case "settings": panel("Settings", settingsHTML(), "settings"); break;
      case "rules": panel("How to Play Starfall Slots", rulesHTML(), "rules"); break;
      case "panel-close": closePanel(); break;
      case "toggle": {
        var k = b.getAttribute("data-key");
        if (["sound", "fast", "reduced"].indexOf(k) < 0) break;
        settings()[k] = !(k === "sound" ? settings().sound !== false : settings()[k]);
        persist();
        if (reduced() && spinState) settle(true);
        else if (reduced() && last) countWin(last.returned, true);
        update();
        panel("Settings", settingsHTML(), "settings");
        var again = $('[data-s="toggle"][data-key="' + k + '"]');
        if (again) again.focus({ preventScroll: true });
        break;
      }
      case "refill": doRefill(); break;
      case "add": {
        if (spinState) break;
        var cap = Math.min(MAX_BET, Math.floor(wallet()));
        var v = Number(b.getAttribute("data-v"));
        if ([5, 10, 25, 100].indexOf(v) < 0) break;
        s.bet = Math.max(MIN_BET, Math.min(cap, fitBet() + v));
        persist(); SND.chip(); update(); break;
      }
      case "min": if (!spinState) { s.bet = MIN_BET; persist(); SND.chip(); update(); } break;
      case "down": if (!spinState) { s.bet = Math.max(MIN_BET, fitBet() - 5); persist(); SND.chip(); update(); } break;
      case "max": if (!spinState && wallet() >= MIN_BET) { s.bet = Math.min(MAX_BET, Math.floor(wallet())); persist(); SND.chip(); update(); } break;
      case "spin": startSpin(); break;
      case "skip": if (spinState && performance.now() - spinState.startedAt > 400) settle(false); break;
    }
  }

  window.addEventListener("keydown", function (e) {
    if (!isOpen()) return;
    var p = $(".cl-panel");
    if (e.key === "Escape") {
      if (p) closePanel(); else close();
      e.preventDefault(); e.stopImmediatePropagation(); return;
    }
    if (e.key === "Tab") {
      var scope = p || overlay;
      var list = Array.prototype.filter.call(scope.querySelectorAll("button:not([disabled]), [href], input, [tabindex]:not([tabindex='-1'])"), function (el) { return el.getClientRects().length > 0; });
      if (!list.length) { e.preventDefault(); return; }
      var first = list[0], end = list[list.length - 1];
      if (e.shiftKey && (document.activeElement === first || !scope.contains(document.activeElement))) { end.focus(); e.preventDefault(); }
      else if (!e.shiftKey && (document.activeElement === end || !scope.contains(document.activeElement))) { first.focus(); e.preventDefault(); }
      return;
    }
    if (!p && e.key === "Enter" && e.target && e.target.tagName !== "BUTTON") {
      e.preventDefault();
      if (!e.repeat && !spinState) startSpin();
    }
    // Keep game shortcuts underneath from reacting; preserve browser shortcuts.
    if (!e.ctrlKey && !e.metaKey && !e.altKey) e.stopPropagation();
  }, true);

  // ---------- Arcade, finder and lounge entries ----------
  function ensureAfter(el, anchor) {
    if (anchor.nextElementSibling !== el) anchor.parentNode.insertBefore(el, anchor.nextElementSibling);
  }
  function makeCabinet() {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "arc-cabinet ss-slotcab";
    btn.id = "arcSlotsCabinet";
    btn.style.setProperty("--cab-color", "#a66be0");
    btn.style.setProperty("--cab-glow", "#a66be055");
    btn.style.setProperty("--cab-marquee", "linear-gradient(135deg,#e5c8ff,#63348f)");
    btn.setAttribute("aria-label", "Play Starfall Slots");
    btn.setAttribute("data-game", "cards-slots");
    btn.innerHTML = '<div class="cab-top" aria-hidden="true"></div>' +
      '<div class="cab-marquee"><span class="cab-marquee-art">Starfall<br>Slots</span></div>' +
      '<div class="cab-bezel"><div class="cab-screen"><span class="tb-new-tag">NEW</span><span class="cab-cards-art ss-cab-art" aria-hidden="true"><span>7️⃣</span><span>7️⃣</span><span>7️⃣</span></span><span class="cab-screen-glass" aria-hidden="true"></span></div></div>' +
      '<div class="cab-deck" aria-hidden="true"><span class="cab-stick"><i></i></span><span class="cab-btns"><span></span><span></span><span></span></span></div>' +
      '<div class="cab-coin-door" aria-hidden="true"><span class="cab-slot"></span><span class="cab-slot"></span></div>' +
      '<div class="cab-kick" aria-hidden="true"></div><div class="cab-side cab-side-l" aria-hidden="true"></div><div class="cab-side cab-side-r" aria-hidden="true"></div>';
    btn.addEventListener("click", open);
    return btn;
  }
  var FINDER_TEXT = "🃏 starfall slots slot machine slot reels three reels card lounge free play 7️⃣ solana";

  function sync() {
    var row = document.getElementById("arcCabinetRow");
    if (row) {
      var rr = row.querySelector(':scope > #arcRouletteCabinet');
      if (rr) {
        var cabs = row.querySelectorAll(".ss-slotcab");
        for (var i = 1; i < cabs.length; i++) cabs[i].remove();
        var cab = cabs[0] || makeCabinet();
        if (cab.parentNode !== row) rr.parentNode.insertBefore(cab, rr.nextSibling);
        ensureAfter(cab, rr);
      }
    }

    var grids = document.querySelectorAll("#arcadeRoot .arc-grid");
    Array.prototype.forEach.call(grids, function (grid) {
      var search = grid.parentNode && grid.parentNode.querySelector('input[placeholder^="Search games"]');
      if (!search) return;
      var q = search.value.trim().toLowerCase();
      var show = !q || FINDER_TEXT.indexOf(q) >= 0;
      var cards = grid.querySelectorAll(":scope > .ss-findercard");
      for (var j = show ? 1 : 0; j < cards.length; j++) cards[j].remove();
      if (!show) return;
      var card = cards[0];
      var anchor = grid.querySelector(':scope > .tb-findercard[data-kind="roulette"]') ||
                   grid.querySelector(':scope > .tb-findercard[data-kind="baccarat"]') ||
                   grid.querySelector(':scope > .cl-findercard[data-kind="blackjack"]') ||
                   grid.querySelector(':scope > .cl-findercard[data-kind="poker"]');
      if (!card) {
        card = document.createElement("div");
        card.className = "arc-card ss-findercard";
        card.setAttribute("data-kind", "slots");
        card.innerHTML = '<h3>7️⃣ Starfall Slots <span class="tb-finder-new">NEW</span></h3><p>CARD LOUNGE · slots · three reels · free play</p>';
        var play = document.createElement("button");
        play.type = "button"; play.className = "arc-pill active"; play.textContent = "Walk Up & Play";
        play.addEventListener("click", function () {
          var closer = document.getElementById("arcModalClose");
          if (closer) closer.click();
          open();
        });
        card.appendChild(play);
        if (anchor) grid.insertBefore(card, anchor.nextSibling); else grid.appendChild(card);
      }
      if (anchor) ensureAfter(card, anchor);
    });

    var lo = document.getElementById("evCardsOverlay");
    if (lo && !lo.hidden) {
      var games = lo.querySelector(".cl-lobby .cl-games");
      if (games && (!window.EV_TABLES || games.querySelector(".tb-lobbycard"))) {
        var existing = games.querySelectorAll(".ss-lobbycard");
        for (var k = 1; k < existing.length; k++) existing[k].remove();
        if (!existing.length) {
          var lc = document.createElement("div");
          lc.className = "cl-gamecard ss-lobbycard";
          lc.innerHTML = '<div class="ss-lobby-art" aria-hidden="true"><span>◎</span><span>🪐</span><span>7️⃣</span></div>' +
            "<h3>Starfall Slots</h3><p>Three reels, one center line. Match symbols to win free play chips; three 7s pay 20×.</p>" +
            '<button type="button" class="cl-primary">Play Slots</button>';
          lc.querySelector("button").addEventListener("click", open);
          games.appendChild(lc);
          games.classList.add("ss-five");
        } else if (games.lastElementChild !== existing[0]) {
          games.appendChild(existing[0]);
        }
      }
    }
  }

  var queued = false;
  function queueSync() {
    if (queued) return;
    queued = true;
    setTimeout(function () { queued = false; sync(); }, 70);
  }

  function wantedLink() {
    var want = null;
    try {
      want = new URLSearchParams(location.search).get("cards");
      var m = (location.hash || "").match(/[#&]cards=([\w]+)/);
      if (m) want = m[1];
    } catch (e) {}
    return want;
  }

  var refunded = 0;
  try { refunded = refundInterrupted(); } catch (e) {}

  window.EV_SLOTS = {
    open: open, close: close, sync: sync,
    isOpen: isOpen,
    evaluate: evaluate,
    stats: function () { return Object.assign({}, STATS); },
    symbols: SYMBOLS.slice(),
    state: function () { return { spinning: !!spinState, last: last, bet: store().bet }; }
  };

  function boot() {
    [window.EV_CARDS, window.EV_TABLES].forEach(function (api) {
      if (!api || typeof api.open !== "function") return;
      var original = api.open;
      api.open = function () {
        if (isOpen()) hide();
        return original.apply(this, arguments);
      };
    });

    new MutationObserver(function (records) {
      for (var i = 0; i < records.length; i++) {
        var r = records[i];
        var t = r.target.nodeType === 1 ? r.target : r.target.parentElement;
        if (!t || (overlay && overlay.contains(t))) continue;
        if (t === document.body || t.closest("#arcadeRoot, #evCardsOverlay")) { queueSync(); return; }
        for (var j = 0; j < r.addedNodes.length; j++) {
          var n = r.addedNodes[j];
          if (n.nodeType === 1 && (n.id === "arcadeRoot" || n.id === "evCardsOverlay")) { queueSync(); return; }
        }
      }
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
    document.body.addEventListener("input", function (e) {
      if (e.target && e.target.placeholder && e.target.placeholder.indexOf("Search games") === 0) queueSync();
    });
    document.body.addEventListener("click", function (e) {
      if (e.target && e.target.closest && e.target.closest("#arcadeRoot .arc-filter-row")) queueSync();
    });
    sync();

    if (wantedLink() === "slots") {
      // The lounge opens its lobby for unknown values after 400 ms; take over after that.
      setTimeout(open, 520);
    }
    window.addEventListener("hashchange", function () {
      var m = (location.hash || "").match(/[#&]cards=([\w]+)/);
      if (m && m[1] === "slots") open();
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
