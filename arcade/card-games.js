/* EdgeVision Card Lounge: Starlight Hold'em (No-limit Texas Hold'em) and Moonlit Blackjack.
   Free play chips only. Chips live in their own local save and never touch arcade tickets, prizes or tips.
   Available in Kids Mode like every other game. Not part of the daily challenge or tournaments. */
(function () {
  "use strict";
  if (window.EV_CARDS) return;
  var E = window.EV_CARD_ENGINE;
  if (!E) return;

  var SAVE_KEY = "edgevision_card_lounge_v1";
  var START_CHIPS = 2000;
  var REFILL_TO = 2000;
  var VERSION = (function () {
    var s = document.currentScript && document.currentScript.getAttribute("src");
    var m = s && s.match(/v=([\w.]+)/);
    return m ? m[1] : "48";
  })();

  // ---------- Save ----------
  function defaults() {
    return {
      v: 1, chips: START_CHIPS, refills: 0,
      settings: { sound: true, fast: false, reduced: false, hint: true, coach: false, difficulty: "regular", opponents: 4, pokerMode: "cash" },
      poker: null, blackjack: null, bjStats: null, bjBets: null, bjSpots: 1
    };
  }
  var save = defaults();
  function loadSave() {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        var p = JSON.parse(raw);
        if (p && typeof p === "object") {
          save = Object.assign(defaults(), p);
          save.settings = Object.assign(defaults().settings, p.settings || {});
          if (typeof save.chips !== "number" || !isFinite(save.chips) || save.chips < 0) save.chips = START_CHIPS;
        }
      }
    } catch (e) {}
  }
  function writeSave() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
  }
  loadSave();

  // ---------- Sound (follows the arcade's Game SFX setting) ----------
  var actx = null;
  function soundOn() {
    if (!save.settings.sound) return false;
    try {
      if (window.EV_ARCADE && window.EV_ARCADE.sfx) return !!window.EV_ARCADE.sfx().isEnabled();
    } catch (e) {}
    return true;
  }
  function ac() {
    if (!actx && (window.AudioContext || window.webkitAudioContext)) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx && actx.state === "suspended") { try { actx.resume(); } catch (e) {} }
    return actx;
  }
  function noiseBurst(dur, freq, vol, type) {
    if (!soundOn()) return;
    try {
      var ctx = ac(); if (!ctx) return;
      var n = Math.floor(ctx.sampleRate * dur);
      var buf = ctx.createBuffer(1, n, ctx.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.2);
      var src = ctx.createBufferSource(); src.buffer = buf;
      var f = ctx.createBiquadFilter(); f.type = type || "bandpass"; f.frequency.value = freq; f.Q.value = 0.9;
      var g = ctx.createGain(); g.gain.value = vol;
      src.connect(f); f.connect(g); g.connect(ctx.destination);
      src.start();
    } catch (e) {}
  }
  function tone(freq, dur, type, vol, slide) {
    if (!soundOn()) return;
    try {
      var ctx = ac(); if (!ctx) return;
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || "triangle";
      o.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, ctx.currentTime + dur);
      g.gain.setValueAtTime(vol, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0008, ctx.currentTime + dur);
      o.connect(g); g.connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + dur + 0.02);
    } catch (e) {}
  }
  var SND = {
    deal: function () { noiseBurst(0.09, 3200, 0.35); },
    flip: function () { noiseBurst(0.07, 1800, 0.3); },
    chip: function () { noiseBurst(0.05, 5200, 0.45, "highpass"); setTimeout(function () { noiseBurst(0.04, 4200, 0.3, "highpass"); }, 45); },
    fold: function () { noiseBurst(0.14, 900, 0.25, "lowpass"); },
    check: function () { tone(180, 0.06, "square", 0.05); setTimeout(function () { tone(160, 0.06, "square", 0.05); }, 90); },
    win: function () { [523, 659, 784, 1046].forEach(function (f, i) { setTimeout(function () { tone(f, 0.16, "triangle", 0.08); }, i * 90); }); },
    lose: function () { tone(300, 0.3, "sawtooth", 0.05, 140); },
    click: function () { tone(700, 0.04, "triangle", 0.04); }
  };

  function reduced() {
    if (save.settings.reduced) return true;
    try { return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; }
  }
  function delay(ms) { return save.settings.fast ? Math.round(ms * 0.35) : (reduced() ? Math.round(ms * 0.6) : ms); }
  function fmt(n) { n = Math.round(n * 100) / 100; return n.toLocaleString("en-US"); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  // ---------- Card rendering ----------
  var SUIT_CH = { c: "\u2663", d: "\u2666", h: "\u2665", s: "\u2660" };
  function cardHTML(c, opts) {
    opts = opts || {};
    if (c == null || opts.back) return '<div class="pc back' + (opts.deal ? " deal" : "") + '" aria-label="Face-down card"></div>';
    var name = E.cardName(c);
    var r = name[0] === "T" ? "10" : name[0];
    var s = name[1];
    var red = s === "d" || s === "h";
    return '<div class="pc' + (red ? " red" : "") + (opts.deal ? " deal" : "") + (opts.dim ? " dim" : "") + (opts.win ? " win" : "") + '" aria-label="' + r + " of " + { c: "clubs", d: "diamonds", h: "hearts", s: "spades" }[s] + '">' +
      '<span class="r">' + r + '</span><span class="s">' + SUIT_CH[s] + '</span><span class="big">' + SUIT_CH[s] + "</span></div>";
  }
  function slotHTML() { return '<div class="pc slot" aria-hidden="true"></div>'; }

  // ---------- Overlay shell ----------
  var overlay = null, view = "lobby", timers = [], returnFocus = null;
  function later(fn, ms) { var id = setTimeout(fn, ms); timers.push(id); return id; }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }

  function ensureOverlay() {
    if (overlay) return;
    overlay = document.createElement("div");
    overlay.id = "evCardsOverlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "Card Lounge");
    overlay.hidden = true;
    document.body.appendChild(overlay);
    overlay.addEventListener("click", onClick);
    overlay.addEventListener("input", onInput);
  }

  function topbar(title, backLabel) {
    return '<div class="cl-top">' +
      '<button type="button" class="cl-btn" data-a="back">' + (backLabel || "\u2190 Lounge") + "</button>" +
      '<h1>' + esc(title) + "</h1>" +
      '<span class="cl-chips" title="Free play chips"><span class="cl-chipicon" aria-hidden="true"></span><span id="clChipCount">' + fmt(totalChips()) + "</span></span>" +
      '<button type="button" class="cl-btn icon" data-a="settings" aria-label="Settings">\u2699\uFE0F</button>' +
      '<button type="button" class="cl-btn icon" data-a="close" aria-label="Close Card Lounge">\u2715</button>' +
      "</div>";
  }
  function noteBar() { return '<div class="cl-note">Free play chips, no cash value \u00B7 chips can\'t be bought, cashed out or traded for tickets</div>'; }

  // Chips shown: wallet plus chips sitting in front of the hero at the poker table.
  function totalChips() {
    var n = save.chips;
    if (poker && poker.table && poker.table.mode === "cash") {
      var h = poker.table.players[0];
      n += h.stack + (h.inHand && poker.table.phase !== "idle" ? h.committed : 0);
    }
    if (bj && bj.game && (bj.game.phase === "player" || bj.game.phase === "dealer" || bj.game.phase === "insurance")) {
      bj.game.hands.forEach(function (h) { n += h.bet + h.insurance; });
    }
    return n;
  }
  function refreshChips() {
    var el = document.getElementById("clChipCount");
    if (el) el.textContent = fmt(totalChips());
  }

  function openLounge(which) {
    ensureOverlay();
    if (overlay.hidden) returnFocus = document.activeElement;
    overlay.hidden = false;
    overlay.classList.toggle("cl-reduced", !!save.settings.reduced);
    document.body.classList.add("ev-cards-open");
    if (which === "poker") showPoker();
    else if (which === "blackjack") showBlackjack();
    else showLobby();
    return true;
  }
  function closeLounge() {
    if (!overlay) return;
    clearTimers();
    persistAll();
    overlay.hidden = true;
    closePanel();
    document.body.classList.remove("ev-cards-open");
    if (returnFocus && returnFocus.focus) { try { returnFocus.focus(); } catch (e) {} }
  }
  function persistAll() {
    if (poker && poker.table) save.poker = { setup: poker.setup, table: poker.table.toJSON(), buyIn: poker.buyIn };
    if (bj && bj.game) { save.blackjack = bj.game.toJSON(); save.bjStats = bj.game.stats; }
    writeSave();
  }

  // ---------- Panels ----------
  function closePanel() {
    var p = overlay && overlay.querySelector(".cl-panel");
    if (p) p.remove();
  }
  function panel(title, html) {
    closePanel();
    var p = document.createElement("div");
    p.className = "cl-panel";
    p.innerHTML = '<div class="cl-sheet" role="dialog" aria-label="' + esc(title) + '"><header><h2>' + esc(title) + '</h2><button type="button" class="cl-btn icon" data-a="panel-close" aria-label="Close">\u2715</button></header><div class="content">' + html + "</div></div>";
    overlay.appendChild(p);
    var b = p.querySelector("button");
    if (b) b.focus();
  }
  function toast(msg) {
    var t = overlay.querySelector(".cl-toast");
    if (t) t.remove();
    t = document.createElement("div");
    t.className = "cl-toast";
    t.setAttribute("role", "status");
    t.textContent = msg;
    overlay.appendChild(t);
    setTimeout(function () { if (t.parentNode) t.remove(); }, 2400);
  }

  function seg(name, options, current) {
    return '<div class="cl-seg" data-seg="' + name + '">' + options.map(function (o) {
      return '<button type="button" data-a="seg" data-seg="' + name + '" data-val="' + o[0] + '" class="' + (String(current) === String(o[0]) ? "on" : "") + '" aria-pressed="' + (String(current) === String(o[0])) + '">' + o[1] + "</button>";
    }).join("") + "</div>";
  }
  function sw(name, on) {
    return '<button type="button" class="cl-btn cl-switch" data-a="toggle" data-key="' + name + '" aria-pressed="' + !!on + '">' + (on ? "On" : "Off") + "</button>";
  }

  function settingsHTML() {
    var s = save.settings;
    var h = "";
    h += '<div class="cl-opt"><span>Sound effects</span>' + sw("sound", s.sound) + "</div>";
    h += '<div class="cl-opt"><span>Fast play</span>' + sw("fast", s.fast) + "</div>";
    h += '<div class="cl-opt"><span>Reduced motion</span>' + sw("reduced", s.reduced) + "</div>";
    h += '<div class="cl-opt"><span>Poker hand-strength hint</span>' + sw("hint", s.hint) + "</div>";
    h += '<div class="cl-opt"><span>Blackjack strategy coach</span>' + sw("coach", s.coach) + "</div>";
    h += '<h3>Free play chips</h3><p>You have ' + fmt(totalChips()) + ' free play chips. They have no cash value and can\'t be bought, sold, cashed out, transferred, or traded for arcade tickets, prizes or tips. If you run out, a free refill is always available right away.</p>';
    if (totalChips() < 10) h += '<button type="button" class="cl-primary" data-a="refill">Free refill to ' + fmt(REFILL_TO) + "</button>";
    h += '<h3>Keyboard</h3><p>Poker: F fold, C or Space check/call, R raise or bet, \u2190 \u2192 adjust the raise, Enter confirm raise, N next hand.<br>Blackjack: Enter deal, H hit, S stand, D double, P split, I take insurance, N decline insurance.</p>';
    return h;
  }

  // ---------- Lobby ----------
  function showLobby() {
    clearTimers();
    view = "lobby";
    var pk = save.poker && save.poker.table;
    var bjs = save.blackjack;
    overlay.innerHTML = topbar("Card Lounge", "\u2190 Back") +
      '<div class="cl-body"><div class="cl-lobby">' +
      "<h2>The Card Lounge</h2>" +
      '<p class="sub">Pull up a chair. Play poker against a table of characters or sit down for blackjack. Everything here uses free play chips.</p>' +
      '<div class="cl-games">' +
        '<div class="cl-gamecard"><div class="cl-mini-cards">' + cardHTML(E.parseCard("As")) + cardHTML(E.parseCard("Ks")) + cardHTML(E.parseCard("Qs")) + "</div>" +
          "<h3>Starlight Hold'em</h3><p>No-limit Texas Hold'em against 3 to 5 computer players with their own styles. Cash-style table or a sit-and-go tournament with rising blinds.</p>" +
          (pk ? '<span class="cl-resume">Your table is saved. Pick up where you left off.</span>' : "") +
          '<button type="button" class="cl-primary" data-a="go-poker">' + (pk ? "Resume Poker" : "Play Poker") + "</button></div>" +
        '<div class="cl-gamecard"><div class="cl-mini-cards">' + cardHTML(E.parseCard("Ah")) + cardHTML(E.parseCard("Kd")) + "</div>" +
          "<h3>Moonlit Blackjack</h3><p>Six-deck shoe, blackjack pays 3:2, dealer stands on soft 17. Split, double and insurance, up to three hands at once, with an optional strategy coach.</p>" +
          (bjs && bjs.phase && bjs.phase !== "betting" && bjs.phase !== "settle" ? '<span class="cl-resume">A round is waiting for you.</span>' : "") +
          '<button type="button" class="cl-primary" data-a="go-blackjack">Play Blackjack</button></div>' +
      "</div></div>" + noteBar();
  }

  // ======================= POKER =======================
  var poker = null; // { table, setup, buyIn, raiseTo, busy }

  function showPoker() {
    clearTimers();
    view = "poker";
    if (save.poker && save.poker.table) {
      poker = { setup: save.poker.setup, table: E.PokerTable.fromJSON(save.poker.table), buyIn: save.poker.buyIn || 0, raiseTo: 0, busy: false };
      renderPoker();
      continuePoker();
      return;
    }
    pokerSetup();
  }

  function pokerSetup() {
    var s = save.settings;
    overlay.innerHTML = topbar("Starlight Hold'em") +
      '<div class="cl-body"><div class="cl-lobby"><h2>Starlight Hold\'em</h2>' +
      '<div class="cl-gamecard" style="width:min(520px,100%)">' +
      '<div class="cl-opt"><span>Table</span>' + seg("pokerMode", [["cash", "Cash-style"], ["sng", "Sit-and-go"]], s.pokerMode) + "</div>" +
      '<div class="cl-opt"><span>Computer players</span>' + seg("opponents", [[3, "3"], [4, "4"], [5, "5"]], s.opponents) + "</div>" +
      '<div class="cl-opt"><span>Difficulty</span>' + seg("difficulty", [["easy", "Easy"], ["regular", "Regular"], ["sharp", "Sharp"]], s.difficulty) + "</div>" +
      '<p>' + (s.pokerMode === "sng" ? "Sit-and-go: everyone starts with 1,500 tournament chips. Blinds rise every 6 hands. Last player with chips wins." : "Cash-style: blinds 5/10. You sit down with up to 1,000 of your free play chips. Anyone who runs out gets a free refill between hands.") + "</p>" +
      '<p>Your opponents: Velvet (tight), Comet (loose), Moth (aggressive), Radio (tricky)' + (Number(s.opponents) === 5 ? ", Owl (steady)" : "") + ".</p>" +
      '<button type="button" class="cl-primary" data-a="poker-start">Take a Seat</button>' +
      "</div></div></div>" + noteBar();
  }

  function startPokerTable() {
    var s = save.settings;
    var table = new E.PokerTable({ opponents: Number(s.opponents), mode: s.pokerMode, difficulty: s.difficulty });
    var buyIn = 0;
    if (s.pokerMode === "cash") {
      if (save.chips <= 0) { save.chips = REFILL_TO; save.refills++; }
      buyIn = Math.min(1000, save.chips);
      save.chips -= buyIn;
      table.players[0].stack = buyIn;
      // keep chip accounting: totalIn tracks table chips; hero buy-in replaces the default 1000
      table.totalIn = table.totalIn - 1000 + buyIn;
    }
    poker = { setup: { opponents: Number(s.opponents), mode: s.pokerMode, difficulty: s.difficulty }, table: table, buyIn: buyIn, raiseTo: 0, busy: false };
    table.startHand();
    SND.deal();
    renderPoker();
    persistAll();
    continuePoker();
  }

  function leavePokerTable() {
    if (poker && poker.table) {
      if (poker.table.mode === "cash") {
        var h = poker.table.players[0];
        save.chips += h.stack + (h.inHand && poker.table.phase === "betting" ? h.committed : 0);
        h.stack = 0;
      }
      save.poker = null;
    }
    poker = null;
    writeSave();
  }

  var SEAT_POS = {
    4: [[50, 93], [8, 50], [50, 12], [92, 50]],
    5: [[50, 93], [7, 62], [24, 13], [76, 13], [93, 62]],
    6: [[50, 93], [7, 64], [16, 15], [50, 10], [84, 15], [93, 64]]
  };
  var BET_POS = {
    4: [[50, 72], [22, 50], [50, 30], [78, 50]],
    5: [[50, 72], [21, 58], [34, 30], [66, 30], [79, 58]],
    6: [[50, 72], [21, 60], [28, 31], [50, 27], [72, 31], [79, 60]]
  };

  function renderPoker() {
    if (view !== "poker" || !poker) return;
    var t = poker.table;
    var n = t.players.length;
    var pos = SEAT_POS[n], bpos = BET_POS[n];
    var phone = window.innerWidth <= 520;
    var html = topbar("Starlight Hold'em", "\u2190 Lounge");
    html += '<div class="cl-body"><div class="pk-wrap">';
    var modeTxt = t.mode === "sng" ? "Sit-and-go \u00B7 Level " + (t.level + 1) + " \u00B7 Blinds " + t.sb + "/" + t.bb : "Cash-style \u00B7 Blinds " + t.sb + "/" + t.bb;
    html += '<div class="pk-info"><span>' + modeTxt + '</span><span>Hand #' + t.handNo + " \u00B7 " + esc(cap(t.difficulty)) + "</span></div>";
    html += '<div class="pk-table"><div class="pk-felt"></div>';
    // board and pot
    var board = "";
    for (var b = 0; b < 5; b++) board += b < t.board.length ? cardHTML(t.board[b], { deal: isNewBoard(b) }) : slotHTML();
    var pot = t.phase === "handOver" && t.result ? t.result.pots.reduce(function (s, p) { return s + (p.refund ? 0 : p.amount); }, 0) : t.potSize();
    html += '<div class="pk-center"><div class="pk-pot">Pot ' + fmt(pot) + '</div><div class="pk-board">' + board + '</div><div class="pk-msg" id="pkMsg" aria-live="polite">' + esc(pokerMessage()) + "</div></div>";
    // seats: hero is index 0 at bottom; others clockwise
    for (var i = 1; i < n; i++) {
      var p = t.players[i];
      var x = pos[i][0], y = pos[i][1];
      if (phone && y > 40 && y < 80 && x < 20) { x = 15; y += 6; }
      else if (phone && y > 40 && y < 80 && x > 80) { x = 85; y += 6; }
      var cls = "pk-seat" + (t.toAct === i && t.phase === "betting" ? " turn" : "") + (p.folded && p.inHand ? " folded" : "") + (p.out || !p.inHand && t.phase !== "idle" && p.stack <= 0 ? " out" : "");
      var hole = "";
      if (p.inHand && p.cards.length) {
        if (p.shown) hole = p.cards.map(function (c) { return cardHTML(c, { dim: p.folded }); }).join("");
        else if (!p.folded) hole = cardHTML(null, { back: true }) + cardHTML(null, { back: true });
      }
      var st = E.STYLES[p.style];
      html += '<div class="' + cls + '" style="left:' + x + "%;top:" + y + '%">' +
        '<div class="pk-hole">' + hole + "</div>" +
        '<div class="pk-plate"><div class="pk-name">' + esc(p.name) + (p.out ? " (out)" : "") + '</div><div class="pk-stack">' + fmt(p.stack) + '</div><div class="pk-style">' + (st ? st.name : "") + "</div></div>" +
        '<div class="pk-act">' + esc(p.inHand ? (p.lastAction || "") : "") + "</div></div>";
      if (p.inHand && p.bet > 0 && t.phase === "betting") html += '<div class="pk-bet" style="left:' + bpos[i][0] + "%;top:" + bpos[i][1] + '%"><i></i>' + fmt(p.bet) + "</div>";
    }
    // dealer button
    var db = t.button;
    var dpos = db === 0 ? [62, 80] : [bpos[db][0] + (bpos[db][0] < 50 ? -7 : bpos[db][0] > 50 ? 7 : 8), bpos[db][1] + 4];
    html += '<div class="pk-dealer" style="left:' + dpos[0] + "%;top:" + dpos[1] + '%" title="Dealer button" aria-label="Dealer button">D</div>';
    // hero
    var h = t.players[0];
    var heroCards = "";
    if (h.inHand && h.cards.length) heroCards = h.cards.map(function (c) { return cardHTML(c, { dim: h.folded }); }).join("");
    var hint = save.settings.hint && h.inHand && !h.folded && t.phase !== "idle" ? t.heroHint() : "";
    html += '<div class="pk-hero"><div class="pk-hole">' + heroCards + "</div>" +
      '<div class="pk-plate' + (t.toAct === 0 && t.phase === "betting" ? "" : "") + '" style="' + (t.toAct === 0 && t.phase === "betting" ? "border-color:#ffd86b;box-shadow:0 0 14px rgba(255,216,107,.8)" : "") + '"><div class="pk-name">You' + (t.button === 0 ? ' <span class="pk-dbtn">D</span>' : "") + (h.inHand && h.lastAction ? " \u00B7 " + esc(h.lastAction) : "") + '</div><div class="pk-stack">' + fmt(h.stack) + "</div></div>" +
      (hint ? '<div class="pk-hint">' + esc(hint) + "</div>" : "") + "</div>";
    if (h.inHand && h.bet > 0 && t.phase === "betting") html += '<div class="pk-bet" style="left:' + (phone ? 70 : 64) + '%;top:74%"><i></i>' + fmt(h.bet) + "</div>";
    html += "</div>"; // table

    html += '<div class="cl-controls">' + pokerControls() +
      '<div class="cl-toolbar">' +
      '<button type="button" class="cl-btn" data-a="pk-history">Hand History</button>' +
      '<button type="button" class="cl-btn" data-a="pk-ranks">Hand Rankings</button>' +
      '<button type="button" class="cl-btn" data-a="pk-players">Players</button>' +
      '<button type="button" class="cl-btn" data-a="pk-leave">Leave Table</button>' +
      "</div></div></div></div>" + noteBar();
    overlay.innerHTML = html;
    lastBoardLen = t.board.length;
    refreshChips();
  }
  var lastBoardLen = 0;
  function isNewBoard(b) { return b >= lastBoardLen; }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ""; }

  function pokerMessage() {
    var t = poker.table;
    if (t.tournamentOver) {
      var h = t.players[0];
      return h.place === 1 || (!h.out && t.players.filter(function (p) { return !p.out; }).length === 1) ? "You won the sit-and-go!" : "Tournament over. You finished " + ordinal(h.place || t.players.length) + ".";
    }
    if (t.phase === "handOver" && t.result) {
      var won = t.players[0].won;
      var winners = [];
      t.result.pots.forEach(function (p) { if (!p.refund) p.winners.forEach(function (id) { if (winners.indexOf(id) < 0) winners.push(id); }); });
      var names = winners.map(function (id) { return t.players[id].name; }).join(" & ");
      var hn = winners.length === 1 && t.result.showdown ? " with " + (t.players[winners[0]].handName || "") : "";
      return names + (winners.length > 1 ? " split the pot" : " wins") + hn + (won > 0 ? " \u00B7 you won " + fmt(won) : "");
    }
    if (t.phase === "betting" && t.toAct === 0) return "Your turn";
    if (t.phase === "betting" && t.toAct > 0) return t.players[t.toAct].name + " is thinking\u2026";
    return "";
  }
  function ordinal(n) { var s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }

  function pokerControls() {
    var t = poker.table;
    if (t.tournamentOver) {
      return '<div class="pk-actions"><button type="button" class="cl-act raise" data-a="pk-new">New Tournament</button></div>';
    }
    if (t.phase === "handOver") {
      var h = t.players[0];
      var refill = "";
      if (t.mode === "cash" && h.stack <= 0) refill = '<div class="cl-refill">Out of chips? <button type="button" class="cl-primary" data-a="pk-next">Free refill &amp; next hand</button></div>';
      return refill || '<div class="pk-actions"><button type="button" class="cl-act raise" data-a="pk-next">Next Hand (N)</button></div>';
    }
    if (t.phase === "betting" && t.toAct === 0) {
      var la = t.legalActions(0);
      var html = "";
      if (la.canRaise) {
        if (!poker.raiseTo || poker.raiseTo < la.minRaiseTo || poker.raiseTo > la.maxRaiseTo) poker.raiseTo = la.minRaiseTo;
        var pot = la.pot;
        var base = t.currentBet;
        var quick = [["min", "Min", la.minRaiseTo], ["half", "\u00BD Pot", base + Math.round((pot + la.toCall) / 2)], ["pot", "Pot", base + pot + la.toCall], ["allin", "All-in", la.maxRaiseTo]];
        html += '<div class="pk-raise"><span class="pk-amt" id="pkAmt">' + fmt(poker.raiseTo) + "</span>" +
          '<input type="range" id="pkSlider" min="' + la.minRaiseTo + '" max="' + la.maxRaiseTo + '" step="1" value="' + poker.raiseTo + '" aria-label="Raise amount">' +
          quick.map(function (q) { return '<button type="button" class="cl-quick" data-a="pk-quick" data-to="' + Math.max(la.minRaiseTo, Math.min(la.maxRaiseTo, q[2])) + '">' + q[1] + "</button>"; }).join("") +
          "</div>";
      }
      html += '<div class="pk-actions">';
      html += '<button type="button" class="cl-act fold" data-a="pk-fold"' + (la.fold ? "" : " disabled") + ">Fold</button>";
      html += la.check ? '<button type="button" class="cl-act call" data-a="pk-call">Check</button>' : '<button type="button" class="cl-act call" data-a="pk-call">Call ' + fmt(la.callAmount) + (la.callAmount >= t.players[0].stack ? " (all-in)" : "") + "</button>";
      if (la.canRaise) html += '<button type="button" class="cl-act raise" data-a="pk-raise">' + la.raiseLabel + " to " + fmt(poker.raiseTo) + "</button>";
      html += "</div>";
      return html;
    }
    return '<div class="pk-actions"><button type="button" class="cl-act call" disabled>' + (t.phase === "betting" ? "Waiting for other players\u2026" : "Dealing\u2026") + "</button></div>";
  }

  function continuePoker() {
    var t = poker && poker.table;
    if (!t || view !== "poker") return;
    if (t.phase === "betting" && t.toAct > 0) {
      later(function () {
        if (!poker || view !== "poker" || overlay.hidden) return;
        var seat = t.toAct;
        if (t.phase !== "betting" || seat <= 0) return;
        var d = t.botDecide(seat);
        var res = t.act(seat, d.action, d.amount);
        if (!res.ok) { var L = t.legalActions(seat); t.act(seat, L.check ? "check" : "call"); }
        var a = d.action;
        if (a === "fold") SND.fold(); else if (a === "check") SND.check(); else SND.chip();
        poker.raiseTo = 0;
        renderPoker();
        persistAll();
        continuePoker();
      }, delay(850));
    } else if (t.phase === "handOver") {
      SND.flip();
      if (t.players[0].won > 0) later(function () { SND.win(); }, 250);
    }
  }

  function heroAct(action, amount) {
    var t = poker.table;
    if (t.phase !== "betting" || t.toAct !== 0) return;
    var res = t.act(0, action, amount);
    if (!res.ok) { toast(res.error); return; }
    if (action === "fold") SND.fold(); else if (action === "check") SND.check(); else SND.chip();
    poker.raiseTo = 0;
    renderPoker();
    persistAll();
    continuePoker();
  }

  function nextHand() {
    var t = poker.table;
    if (t.phase !== "handOver" || t.tournamentOver) return;
    if (t.mode === "cash" && t.players[0].stack <= 0 && save.chips > 0) {
      // bring remaining wallet chips to the table
      var add = Math.min(1000, save.chips);
      save.chips -= add;
      t.players[0].stack += add;
      t.totalIn += add;
    }
    if (!t.startHand()) { renderPoker(); persistAll(); return; }
    lastBoardLen = 0;
    SND.deal();
    renderPoker();
    persistAll();
    continuePoker();
  }

  function rankingsHTML() {
    var rows = [
      ["Royal Flush", "As Ks Qs Js Ts"], ["Straight Flush", "9h 8h 7h 6h 5h"], ["Four of a Kind", "Qc Qd Qh Qs 7d"],
      ["Full House", "Jc Jd Jh 4s 4c"], ["Flush", "Kd Jd 8d 5d 2d"], ["Straight", "8c 7d 6h 5s 4c"],
      ["Straight (wheel)", "As 2d 3h 4s 5c"], ["Three of a Kind", "7c 7d 7h Ks 2d"], ["Two Pair", "Ac Ad 9h 9s 3c"],
      ["Pair", "Tc Td Ah 6s 2c"], ["High Card", "Ac Jd 8h 6s 3c"]
    ];
    return "<p>Best five-card hand wins. Ties go to the higher kickers. Suits never break ties.</p>" + rows.map(function (r) {
      return '<div class="cl-rank"><div class="cards">' + E.parseCards(r[1]).map(function (c) { return cardHTML(c); }).join("") + "</div><b>" + r[0] + "</b></div>";
    }).join("") + "<h3>At this table</h3><p>No-limit: you can bet any amount up to your stack. A raise must be at least as big as the previous bet or raise, unless you are all-in. If a player is all-in for less, side pots decide who can win what.</p>";
  }
  function historyHTML() {
    var t = poker.table;
    if (!t.history.length) return "<p>No hands finished yet.</p>";
    return t.history.map(function (h) {
      return '<div class="cl-hist"><b>Hand #' + h.handNo + "</b> \u00B7 your cards " + esc(h.heroCards) + (h.board ? " \u00B7 board " + esc(h.board) : "") + (h.heroWon ? " \u00B7 won " + fmt(h.heroWon) : "") +
        h.lines.map(function (l) { return "<div>" + esc(l) + "</div>"; }).join("") + "</div>";
    }).join("");
  }
  function playersHTML() {
    var t = poker.table;
    return t.players.slice(1).map(function (p) {
      var st = E.STYLES[p.style];
      return '<div class="cl-opt"><span><b>' + esc(p.name) + "</b> \u00B7 " + st.name + "<br><small>" + st.desc + "</small></span><span>" + fmt(p.stack) + (p.out ? " (out)" : "") + "</span></div>";
    }).join("") + '<div class="cl-opt"><span>Difficulty</span><span>' + cap(t.difficulty) + "</span></div>";
  }

  // ======================= BLACKJACK =======================
  var bj = null; // { game, bets:[..], spots }

  function showBlackjack() {
    clearTimers();
    view = "blackjack";
    var g;
    if (save.blackjack) {
      g = E.Blackjack.fromJSON(save.blackjack);
    } else {
      g = new E.Blackjack({ spots: save.bjSpots || 1 });
      if (save.bjStats) g.stats = save.bjStats;
    }
    bj = { game: g, bets: (save.bjBets || [10, 0, 0]).slice(), spots: g.spots || 1, selected: 0, lastDealt: 0 };
    if (save.chips <= 0 && totalChips() <= 0 && g.phase !== "player" && g.phase !== "insurance") { /* refill offered in UI */ }
    renderBlackjack();
    if (g.phase === "dealer") { g.dealerPlay(); renderBlackjack(); }
  }

  function bjInRound() {
    var p = bj.game.phase;
    return p === "player" || p === "insurance" || p === "dealer";
  }

  function renderBlackjack() {
    if (view !== "blackjack" || !bj) return;
    var g = bj.game;
    var html = topbar("Moonlit Blackjack", "\u2190 Lounge") + '<div class="cl-body"><div class="bj-wrap"><div class="bj-felt">';
    html += '<div class="bj-dealer"><div class="bj-label">Dealer' + (g.dealer.length && !g.dealerHoleHidden ? " \u00B7 " + totalLabel(g.dealer) : (g.dealer.length ? " \u00B7 " + E.bjValue(g.dealer[0]) + " showing" : "")) + "</div>";
    html += '<div class="bj-cards">';
    if (!g.dealer.length) html += slotHTML() + slotHTML();
    g.dealer.forEach(function (c, i) { html += cardHTML(c, { back: g.dealerHoleHidden && i === 1 }); });
    html += "</div></div>";
    html += '<div class="bj-rules-arc">BLACKJACK PAYS 3 TO 2 \u00B7 DEALER STANDS ON SOFT 17 \u00B7 SIX-DECK SHOE</div>';
    html += '<div class="bj-msg" aria-live="polite">' + esc(bjMessage()) + "</div>";
    var coach = coachText();
    if (coach) html += '<div class="bj-coach">Coach: ' + esc(coach) + "</div>";
    html += '<div class="bj-hands">';
    var betting = !bjInRound();
    if (betting && g.phase !== "settle") {
      for (var s = 0; s < bj.spots; s++) {
        html += '<div class="bj-hand"><button type="button" class="bj-spot' + (bj.bets[s] > 0 ? " on" : "") + (bj.selected === s ? " active" : "") + '" data-a="bj-spot" data-spot="' + s + '" aria-label="Bet spot ' + (s + 1) + ", bet " + bj.bets[s] + '">' + chipStackHTML(bj.bets[s]) + "</button>" +
          '<div class="bj-label">Hand ' + (s + 1) + " \u00B7 " + fmt(bj.bets[s]) + "</div></div>";
      }
    } else {
      g.hands.forEach(function (h, i) {
        var active = g.phase === "player" && g.active === i;
        html += '<div class="bj-hand' + (active ? " active" : "") + '"><div class="bj-cards">' + h.cards.map(function (c) { return cardHTML(c); }).join("") + "</div>" +
          '<div class="bj-label">' + totalLabel(h.cards) + (h.doubled ? " \u00B7 doubled" : "") + "</div>" +
          '<div class="bj-spot on">' + chipStackHTML(h.bet) + "</div>" +
          (g.phase === "settle" && h.result ? '<div class="bj-result ' + h.result + '">' + resultLabel(h) + "</div>" : '<div class="bj-label">Bet ' + fmt(h.bet) + (h.insurance ? " + ins. " + fmt(h.insurance) : "") + "</div>") +
          "</div>";
      });
    }
    html += "</div></div>";
    html += '<div class="cl-controls">' + bjControls() +
      '<div class="cl-toolbar">' +
      '<button type="button" class="cl-btn" data-a="bj-rules">Rules</button>' +
      '<button type="button" class="cl-btn" data-a="bj-stats">Stats</button>' +
      '<button type="button" class="cl-btn" data-a="bj-coach" aria-pressed="' + !!save.settings.coach + '">Coach: ' + (save.settings.coach ? "On" : "Off") + "</button>" +
      "</div></div></div></div>" + noteBar();
    overlay.innerHTML = html;
    refreshChips();
  }

  function totalLabel(cards) {
    var t = E.bjTotal(cards);
    if (t.total > 21) return "Bust " + t.total;
    if (cards.length === 2 && t.total === 21) return "21";
    return (t.soft ? "Soft " : "") + t.total;
  }
  function resultLabel(h) {
    var map = { blackjack: "Blackjack! +" + fmt(h.net), win: "Win +" + fmt(h.net), push: "Push", lose: "Lose " + fmt(h.net), bust: "Bust " + fmt(h.net) };
    var s = map[h.result] || h.result;
    if (h.insurance) s += h.insuranceWin ? " \u00B7 insurance paid" : " \u00B7 insurance lost";
    return s;
  }
  function chipStackHTML(amount) {
    if (!amount) return "";
    var colors = [[500, "#6d3fb8"], [100, "#222"], [25, "#2f8f4e"], [10, "#2b5fb8"], [5, "#c8323c"], [1, "#d8d2c4"]];
    var left = amount, chips = [];
    colors.forEach(function (c) { while (left >= c[0] && chips.length < 8) { chips.push(c); left -= c[0]; } });
    if (!chips.length) chips.push(colors[5]);
    var html = '<span class="chipstack">';
    chips.forEach(function (c, i) { html += '<b style="bottom:' + (i * 4) + "px;background:" + c[1] + '"></b>'; });
    html += '</span><span style="position:absolute;bottom:-2px;font-size:11px;font-weight:900;color:#fff6df;text-shadow:0 1px 2px #000;transform:translateY(100%)">' + fmt(amount) + "</span>";
    return html;
  }

  function bjMessage() {
    var g = bj.game;
    if (g.phase === "insurance") return "Dealer shows an Ace. Insurance?";
    if (g.phase === "player") return "Your move" + (g.hands.length > 1 ? " \u00B7 hand " + (g.active + 1) + " of " + g.hands.length : "");
    if (g.phase === "settle") {
      var net = g.roundNet || 0;
      return (net > 0 ? "You win " + fmt(net) + " chips." : net < 0 ? "Down " + fmt(-net) + " chips this round." : "Push.") + (g.justShuffled ? "" : "");
    }
    if (save.chips <= 0) return "Out of chips. Take a free refill to keep playing.";
    return "Tap a chip to bet, then deal." + (g.needsShuffle && g.dealt > 0 ? " The shoe will be shuffled." : "");
  }

  function coachText() {
    var g = bj.game;
    if (!save.settings.coach || g.phase !== "player") return "";
    var h = g.currentHand();
    if (!h) return "";
    var o = g.options();
    var code = E.basicStrategy(h.cards, g.dealer[0], o.double, o.split);
    var label = E.strategyLabel(code);
    if ((code === "D" || code === "Ds") && !o.double) label = code === "Ds" ? "Stand" : "Hit";
    if (code === "P" && !o.split) label = "Play the total";
    var t = E.bjTotal(h.cards);
    return label + " (" + (t.soft ? "soft " : "") + t.total + " vs dealer " + (E.cardRank(g.dealer[0]) === 12 ? "Ace" : E.bjValue(g.dealer[0])) + ")";
  }

  function bjControls() {
    var g = bj.game;
    if (g.phase === "insurance") {
      var cost = g.hands.reduce(function (s, h) { return s + h.bet / 2; }, 0);
      return '<div class="bj-actions"><button type="button" class="cl-act dbl" data-a="bj-ins-yes"' + (save.chips >= cost ? "" : " disabled") + ">Insurance " + fmt(cost) + " (I)</button>" +
        '<button type="button" class="cl-act call" data-a="bj-ins-no">No Insurance (N)</button></div>';
    }
    if (g.phase === "player") {
      var o = g.options();
      var h = g.currentHand();
      return '<div class="bj-actions">' +
        '<button type="button" class="cl-act hit" data-a="bj-hit"' + (o.hit ? "" : " disabled") + ">Hit (H)</button>" +
        '<button type="button" class="cl-act stand" data-a="bj-stand">Stand (S)</button>' +
        '<button type="button" class="cl-act dbl" data-a="bj-double"' + (o.double && h && save.chips >= h.bet ? "" : " disabled") + ">Double (D)</button>" +
        '<button type="button" class="cl-act split" data-a="bj-split"' + (o.split && h && save.chips >= h.bet ? "" : " disabled") + ">Split (P)</button>" +
        "</div>";
    }
    var total = bj.bets.slice(0, bj.spots).reduce(function (a, b) { return a + b; }, 0);
    var html = "";
    if (save.chips <= 0 && total === 0) {
      html += '<div class="cl-refill">You\'re out of free play chips. <button type="button" class="cl-primary" data-a="refill">Free refill to ' + fmt(REFILL_TO) + "</button></div>";
    }
    html += '<div class="bj-bet-row">';
    html += '<div class="bj-spotsel" role="group" aria-label="Number of hands">' + [1, 2, 3].map(function (n) { return '<button type="button" class="cl-btn' + (bj.spots === n ? " on" : "") + '" data-a="bj-spots" data-n="' + n + '" aria-pressed="' + (bj.spots === n) + '">' + n + (n === 1 ? " hand" : " hands") + "</button>"; }).join("") + "</div>";
    [5, 10, 25, 100, 500].forEach(function (v, i) {
      var col = ["#c8323c", "#2b5fb8", "#2f8f4e", "#222", "#6d3fb8"][i];
      html += '<button type="button" class="bj-chipbtn" style="background:' + col + '" data-a="bj-chip" data-v="' + v + '" aria-label="Add ' + v + ' chip">' + v + "</button>";
    });
    html += '<button type="button" class="cl-btn" data-a="bj-clear">Clear</button>';
    html += "</div>";
    html += '<div class="bj-actions"><button type="button" class="cl-act raise" data-a="bj-deal"' + (total > 0 && total <= save.chips ? "" : " disabled") + ">" + (g.phase === "settle" ? "Deal Again" : "Deal") + (total ? " \u00B7 " + fmt(total) : "") + " (Enter)</button></div>";
    return html;
  }

  function bjDeal() {
    var g = bj.game;
    if (bjInRound()) return;
    var bets = bj.bets.slice();
    for (var i = bj.spots; i < 3; i++) bets[i] = 0;
    var total = bets.reduce(function (a, b) { return a + b; }, 0);
    if (total <= 0) { toast("Place a bet first"); return; }
    if (total > save.chips) { toast("Not enough chips"); return; }
    save.chips -= total;
    g.spots = bj.spots;
    g.phase = "betting";
    g.deal(bets);
    SND.deal();
    save.bjBets = bj.bets.slice();
    finishBjIfSettled();
    renderBlackjack();
    persistAll();
  }
  function finishBjIfSettled() {
    var g = bj.game;
    if (g.phase !== "settle" || g._paid) return;
    g.hands.forEach(function (h) { save.chips += h.payout; });
    g._paid = true;
    save.bjStats = g.stats;
    if (g.roundNet > 0) SND.win(); else if (g.roundNet < 0) SND.lose();
    refreshChips();
  }
  function bjAction(kind) {
    var g = bj.game;
    if (g.phase !== "player") return;
    var h = g.currentHand();
    if (!h) return;
    var o = g.options();
    if (kind === "double") { if (!o.double || save.chips < h.bet) return; save.chips -= h.bet; g.double(); SND.chip(); SND.deal(); }
    else if (kind === "split") { if (!o.split || save.chips < h.bet) return; save.chips -= h.bet; g.split(); SND.chip(); SND.deal(); }
    else if (kind === "hit") { if (!o.hit) return; g.hit(); SND.deal(); }
    else if (kind === "stand") { g.stand(); SND.click(); }
    finishBjIfSettled();
    renderBlackjack();
    persistAll();
  }
  function bjInsurance(take) {
    var g = bj.game;
    if (g.phase !== "insurance") return;
    if (take) {
      var cost = g.hands.reduce(function (s, h) { return s + h.bet / 2; }, 0);
      if (save.chips < cost) { toast("Not enough chips for insurance"); return; }
      save.chips -= cost;
      SND.chip();
    }
    g.insurance(take);
    finishBjIfSettled();
    renderBlackjack();
    persistAll();
  }

  function bjRulesHTML() {
    return "<ul>" +
      "<li>Six-deck shoe, shuffled when the cut card comes out (about three quarters through the shoe).</li>" +
      "<li>Blackjack (an Ace plus a ten-value card on your first two cards) pays 3 to 2.</li>" +
      "<li>The dealer draws to 16 and stands on all 17s, including soft 17.</li>" +
      "<li>Double down on any first two cards, including after a split. Doubling takes one more card.</li>" +
      "<li>Split any pair of the same rank. You can split again up to three hands. Aces split get one card each and can't be hit or resplit. A 21 after a split is not a blackjack and pays even money.</li>" +
      "<li>If the dealer shows an Ace you may take insurance for half your bet. It pays 2 to 1 if the dealer has blackjack.</li>" +
      "<li>Play up to three hands at once, each with its own bet.</li>" +
      "<li>Free play chips only, no cash value.</li></ul>";
  }
  function bjStatsHTML() {
    var s = bj.game.stats;
    var rows = [["Rounds", s.rounds], ["Hands played", s.hands], ["Wins", s.wins], ["Losses", s.losses], ["Pushes", s.pushes], ["Blackjacks", s.blackjacks],
      ["Chips wagered", fmt(s.wagered)], ["Net chips", (s.net > 0 ? "+" : "") + fmt(s.net)], ["Best win streak", s.bestStreak], ["Shoe shuffles", bj.game.shuffleCount]];
    return '<div class="cl-stats">' + rows.map(function (r) { return "<span>" + r[0] + "</span><b>" + r[1] + "</b>"; }).join("") + "</div>" +
      '<p style="margin-top:10px"><button type="button" class="cl-btn" data-a="bj-stats-reset">Reset stats</button></p>';
  }

  // ---------- Events ----------
  function onInput(e) {
    if (e.target && e.target.id === "pkSlider" && poker) {
      poker.raiseTo = Number(e.target.value);
      var amt = document.getElementById("pkAmt");
      if (amt) amt.textContent = fmt(poker.raiseTo);
      var rb = overlay.querySelector('[data-a="pk-raise"]');
      var la = poker.table.legalActions(0);
      if (rb && la) rb.textContent = la.raiseLabel + " to " + fmt(poker.raiseTo);
    }
  }

  function onClick(e) {
    var b = e.target.closest("[data-a]");
    if (!b || !overlay.contains(b)) {
      if (e.target.classList && e.target.classList.contains("cl-panel")) closePanel();
      return;
    }
    var a = b.getAttribute("data-a");
    switch (a) {
      case "back":
        if (view === "lobby" || overlay.querySelector(".cl-gamecard") && view === "poker" && !poker) { if (view === "lobby") closeLounge(); else showLobby(); }
        else if (view === "poker" && !poker) showLobby();
        else { persistAll(); showLobby(); }
        break;
      case "close": closeLounge(); break;
      case "settings": panel("Settings", settingsHTML()); break;
      case "panel-close": closePanel(); break;
      case "go-poker": showPoker(); break;
      case "go-blackjack": showBlackjack(); break;
      case "seg": {
        var sg = b.getAttribute("data-seg"), v = b.getAttribute("data-val");
        save.settings[sg] = (sg === "opponents") ? Number(v) : v;
        writeSave();
        if (view === "poker" && !poker) pokerSetup();
        break;
      }
      case "toggle": {
        var k = b.getAttribute("data-key");
        save.settings[k] = !save.settings[k];
        writeSave();
        overlay.classList.toggle("cl-reduced", !!save.settings.reduced);
        panel("Settings", settingsHTML());
        break;
      }
      case "refill":
        if (totalChips() < REFILL_TO) { save.chips += REFILL_TO - Math.max(0, totalChips()); save.refills++; writeSave(); SND.chip(); }
        closePanel();
        rerender();
        toast("Free refill added");
        break;
      case "poker-start": startPokerTable(); break;
      case "pk-fold": heroAct("fold"); break;
      case "pk-call": { var la2 = poker.table.legalActions(0); heroAct(la2 && la2.check ? "check" : "call"); break; }
      case "pk-raise": heroAct("raise", poker.raiseTo); break;
      case "pk-quick": {
        poker.raiseTo = Number(b.getAttribute("data-to"));
        var sl = document.getElementById("pkSlider"); if (sl) sl.value = poker.raiseTo;
        var am = document.getElementById("pkAmt"); if (am) am.textContent = fmt(poker.raiseTo);
        var rb2 = overlay.querySelector('[data-a="pk-raise"]'); var la3 = poker.table.legalActions(0);
        if (rb2 && la3) rb2.textContent = la3.raiseLabel + " to " + fmt(poker.raiseTo);
        SND.click();
        break;
      }
      case "pk-next": nextHand(); break;
      case "pk-new": poker = null; save.poker = null; writeSave(); pokerSetup(); break;
      case "pk-history": panel("Hand History", historyHTML()); break;
      case "pk-ranks": panel("Hand Rankings", rankingsHTML()); break;
      case "pk-players": panel("Players", playersHTML()); break;
      case "pk-leave": leavePokerTable(); showLobby(); break;
      case "bj-spot": bj.selected = Number(b.getAttribute("data-spot")); renderBlackjack(); break;
      case "bj-spots": {
        var n = Number(b.getAttribute("data-n"));
        bj.spots = n; bj.game.spots = n; save.bjSpots = n;
        if (bj.selected >= n) bj.selected = 0;
        for (var i = 0; i < 3; i++) { if (i >= n) bj.bets[i] = 0; else if (!bj.bets[i]) bj.bets[i] = bj.bets[0] || 10; }
        writeSave(); renderBlackjack(); break;
      }
      case "bj-chip": {
        var v2 = Number(b.getAttribute("data-v"));
        var placed = bj.bets.slice(0, bj.spots).reduce(function (x, y) { return x + y; }, 0);
        if (placed + v2 > save.chips) { toast("Not enough free play chips"); break; }
        bj.bets[bj.selected] = (bj.bets[bj.selected] || 0) + v2;
        SND.chip(); renderBlackjack(); break;
      }
      case "bj-clear": bj.bets[bj.selected] = 0; renderBlackjack(); break;
      case "bj-deal": bjDeal(); break;
      case "bj-hit": bjAction("hit"); break;
      case "bj-stand": bjAction("stand"); break;
      case "bj-double": bjAction("double"); break;
      case "bj-split": bjAction("split"); break;
      case "bj-ins-yes": bjInsurance(true); break;
      case "bj-ins-no": bjInsurance(false); break;
      case "bj-rules": panel("Blackjack Rules", bjRulesHTML()); break;
      case "bj-stats": panel("Blackjack Stats", bjStatsHTML()); break;
      case "bj-stats-reset": bj.game.stats = { rounds: 0, hands: 0, wins: 0, losses: 0, pushes: 0, blackjacks: 0, wagered: 0, net: 0, streak: 0, bestStreak: 0 }; save.bjStats = bj.game.stats; writeSave(); panel("Blackjack Stats", bjStatsHTML()); break;
      case "bj-coach": save.settings.coach = !save.settings.coach; writeSave(); renderBlackjack(); break;
    }
  }

  function rerender() {
    if (view === "poker") { if (poker) renderPoker(); else pokerSetup(); }
    else if (view === "blackjack") renderBlackjack();
    else showLobby();
  }

  document.addEventListener("keydown", function (e) {
    if (!overlay || overlay.hidden) return;
    var k = e.key;
    if (k === "Escape") { if (overlay.querySelector(".cl-panel")) closePanel(); else closeLounge(); e.preventDefault(); return; }
    if (overlay.querySelector(".cl-panel")) return;
    if (e.target && (e.target.tagName === "INPUT" && e.target.type !== "range")) return;
    var key = k.length === 1 ? k.toLowerCase() : k;
    if (view === "poker" && poker) {
      var t = poker.table;
      if (t.phase === "betting" && t.toAct === 0) {
        var la = t.legalActions(0);
        if (key === "f" && la.fold) { heroAct("fold"); e.preventDefault(); }
        else if ((key === "c" || key === " ") && e.target.tagName !== "BUTTON") { heroAct(la.check ? "check" : "call"); e.preventDefault(); }
        else if (key === "c") { heroAct(la.check ? "check" : "call"); e.preventDefault(); }
        else if (key === "r" && la.canRaise) { heroAct("raise", poker.raiseTo); e.preventDefault(); }
        else if (key === "Enter" && la.canRaise && e.target.tagName !== "BUTTON") { heroAct("raise", poker.raiseTo); e.preventDefault(); }
        else if ((key === "ArrowLeft" || key === "ArrowRight") && la.canRaise && e.target.id !== "pkSlider") {
          var step = Math.max(1, t.bb);
          poker.raiseTo = Math.max(la.minRaiseTo, Math.min(la.maxRaiseTo, (poker.raiseTo || la.minRaiseTo) + (key === "ArrowRight" ? step : -step)));
          renderPoker(); e.preventDefault();
        }
      } else if (key === "n" || key === "Enter" && e.target.tagName !== "BUTTON") { nextHand(); }
    } else if (view === "blackjack" && bj) {
      var g = bj.game;
      if (g.phase === "player") {
        if (key === "h") bjAction("hit"); else if (key === "s") bjAction("stand"); else if (key === "d") bjAction("double"); else if (key === "p") bjAction("split");
      } else if (g.phase === "insurance") {
        if (key === "i") bjInsurance(true); else if (key === "n") bjInsurance(false);
      } else if (key === "Enter" && e.target.tagName !== "BUTTON") { bjDeal(); e.preventDefault(); }
      else if (key === "Enter" && g.phase === "settle") { /* button handles itself */ }
    }
  });

  // ---------- Arcade entry points (no arcade.js edits needed) ----------
  function cabinetHTML(kind) {
    var title = kind === "poker" ? "Hold'em" : "Blackjack";
    var art = kind === "poker" ? '<span class="bk">A\u2660</span><span class="rd">K\u2665</span>' : '<span class="rd">A\u2666</span><span class="bk">J\u2663</span>';
    return '<div class="cab-top" aria-hidden="true"></div>' +
      '<div class="cab-marquee"><span class="cab-marquee-art">' + title + "</span></div>" +
      '<div class="cab-bezel"><div class="cab-screen"><span class="cab-cards-art' + (kind === "bj" ? " bj" : "") + '" aria-hidden="true">' + art + '</span><span class="cab-screen-glass" aria-hidden="true"></span></div></div>' +
      '<div class="cab-deck" aria-hidden="true"><span class="cab-stick"><i></i></span><span class="cab-btns"><span></span><span></span><span></span></span></div>' +
      '<div class="cab-coin-door" aria-hidden="true"><span class="cab-slot"></span><span class="cab-slot"></span></div>' +
      '<div class="cab-kick" aria-hidden="true"></div>' +
      '<div class="cab-side cab-side-l" aria-hidden="true"></div><div class="cab-side cab-side-r" aria-hidden="true"></div>';
  }

  function injectArcade() {
    var row = document.getElementById("arcCabinetRow");
    if (row) {
      var ownerFloor = !!document.getElementById("arcBrandLogo") && !document.getElementById("arcChessCabinet");
      var existing = row.querySelectorAll(".cl-cardcab");
      if (existing.length !== 2) {
        existing.forEach(function (x) { x.remove(); });
        ["poker", "blackjack"].forEach(function (kind) {
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className = "arc-cabinet cl-cardcab";
          btn.id = kind === "poker" ? "arcPokerCabinet" : "arcBlackjackCabinet";
          btn.style.setProperty("--cab-color", kind === "poker" ? "#3fbf7f" : "#4fb3d9");
          btn.style.setProperty("--cab-glow", kind === "poker" ? "#3fbf7f55" : "#4fb3d955");
          btn.style.setProperty("--cab-marquee", kind === "poker" ? "linear-gradient(135deg,#b8f0cf,#1f7a52)" : "linear-gradient(135deg,#bfe8f7,#1d6f8a)");
          btn.setAttribute("aria-label", kind === "poker" ? "Play Starlight Hold'em poker" : "Play Moonlit Blackjack");
          btn.setAttribute("data-game", "cards-" + kind);
          btn.innerHTML = cabinetHTML(kind);
          btn.addEventListener("click", function () { openLounge(kind); });
          row.appendChild(btn);
        });
      }
    }
    // Game Finder: the modal body holds .arc-grid
    var grids = document.querySelectorAll("#arcadeRoot .arc-grid");
    grids.forEach(function (grid) {
      var modalText = grid.parentNode ? grid.parentNode.textContent : "";
      var isFinder = !!grid.parentNode.querySelector('input[placeholder^="Search games"]');
      if (!isFinder) return;
      var have = grid.querySelector(".cl-findercard");
      if (have) return;
      var search = grid.parentNode.querySelector('input[placeholder^="Search games"]');
      var q = search ? search.value.trim().toLowerCase() : "";
      [["poker", "\u2660\uFE0F Starlight Hold'em", "CARD LOUNGE \u00B7 poker \u00B7 texas hold'em"], ["blackjack", "\u2665\uFE0F Moonlit Blackjack", "CARD LOUNGE \u00B7 blackjack \u00B7 cards"]].forEach(function (g) {
        if (q && (g[1] + " " + g[2]).toLowerCase().indexOf(q) < 0 && !(g[0] === "poker" && "poker holdem hold'em cards".indexOf(q) >= 0) && !(g[0] === "blackjack" && "blackjack cards 21".indexOf(q) >= 0)) return;
        var card = document.createElement("div");
        card.className = "arc-card cl-findercard"; card.setAttribute("data-kind", g[0]);
        card.innerHTML = "<h3>" + g[1] + "</h3><p>" + g[2] + "</p>";
        var btn = document.createElement("button");
        btn.type = "button"; btn.className = "arc-pill active"; btn.textContent = "Walk Up & Play";
        btn.addEventListener("click", function () {
          var close = document.getElementById("arcModalClose");
          if (close) close.click();
          openLounge(g[0]);
        });
        card.appendChild(btn);
        grid.appendChild(card);
      });
    });
  }

  var injectQueued = false;
  function queueInject() {
    if (injectQueued) return;
    injectQueued = true;
    setTimeout(function () { injectQueued = false; try { injectArcade(); } catch (e) {} }, 30);
  }
  function startObserver() {
    if (!document.body) return;
    new MutationObserver(queueInject).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    document.body.addEventListener("input", function (e) {
      if (e.target && e.target.placeholder && e.target.placeholder.indexOf("Search games") === 0) {
        setTimeout(function () { var grid = document.querySelector("#arcadeRoot .arc-grid"); if (grid) grid.querySelectorAll(".cl-findercard").forEach(function (x) { x.remove(); }); queueInject(); }, 0);
      }
    });
    queueInject();
  }

  // Direct links: ?cards=poker, ?cards=blackjack, ?cards=1 or #cards=...
  function directLink() {
    var want = null;
    try {
      var qs = new URLSearchParams(location.search);
      var c = qs.get("cards");
      if (c) want = c;
      var m = (location.hash || "").match(/[#&]cards=([\w]+)/);
      if (m) want = m[1];
    } catch (e) {}
    if (!want) return;
    // wait for intro to finish? Open right away on top.
    setTimeout(function () { openLounge(want === "poker" || want === "blackjack" ? want : null); }, 400);
  }

  window.EV_CARDS = {
    open: openLounge,
    close: closeLounge,
    chips: totalChips,
    _poker: function () { return poker; },
    _bj: function () { return bj; },
    _save: function () { return save; }
  };

  function boot() {
    startObserver();
    directLink();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
