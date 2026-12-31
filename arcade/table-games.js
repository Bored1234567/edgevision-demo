/* EdgeVision Card Lounge tables: Velvet Baccarat (8-deck punto banco) and Ivory Roulette
   (single-zero European, optional double-zero American).
   Own files: table-engine.js, table-games.js, table-games.css. Loaded after card-games.js.
   Shares the Card Lounge free play chip bank (localStorage "edgevision_card_lounge_v1") through
   window.EV_CARDS._save(). Free play chips only: never touches tickets, prizes or tips.
   Available in Kids Mode. Not part of the daily challenge or tournaments. */
(function () {
  "use strict";
  if (window.EV_TABLES) return;
  var T = window.EV_TABLE_ENGINE;
  var E = window.EV_CARD_ENGINE;
  if (!T || !E || !window.EV_CARDS) return;

  var SAVE_KEY = "edgevision_card_lounge_v1";
  var REFILL_TO = 2000;
  var NAMES = { baccarat: "Velvet Baccarat", roulette: "Ivory Roulette" };

  // ---------- Shared chip bank ----------
  function bank() { return window.EV_CARDS._save(); }
  function wallet() { return bank().chips; }
  function persist() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(bank())); } catch (e) {}
  }
  function settings() { return bank().settings || {}; }
  function round2(x) { return T.round2(x); }
  function fmt(n) { n = round2(n); return n.toLocaleString("en-US", { maximumFractionDigits: 2 }); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  // Chips on the tables that are not in the wallet: poker stacks and live blackjack bets (as the lounge counts them),
  // plus baccarat/roulette stakes already taken for a round in progress.
  function totalChips() {
    var n = window.EV_CARDS.chips();
    n += held.baccarat + held.roulette;
    return round2(n);
  }
  var held = { baccarat: 0, roulette: 0 };


  // A round interrupted by a reload or closed tab is refunded on the next visit, so stakes never vanish.
  function setPending(which, amt) {
    var b = bank();
    if (!b.tables) b.tables = {};
    if (!b.tables.pending) b.tables.pending = {};
    b.tables.pending[which] = amt || 0;
  }
  function refundInterrupted() {
    var b = bank();
    var p = b.tables && b.tables.pending;
    if (!p) return;
    var amt = (Number(p.baccarat) || 0) + (Number(p.roulette) || 0);
    if (amt > 0) { b.chips = round2(b.chips + amt); }
    b.tables.pending = {};
    persist();
  }

  // ---------- Sound (same synth style as the lounge, follows the same settings) ----------
  var actx = null;
  function soundOn() {
    if (settings().sound === false) return false;
    try { if (window.EV_ARCADE && window.EV_ARCADE.sfx) return !!window.EV_ARCADE.sfx().isEnabled(); } catch (e) {}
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
    chip: function () { noiseBurst(0.05, 5200, 0.45, "highpass"); setTimeout(function () { noiseBurst(0.04, 4200, 0.3, "highpass"); }, 45); },
    tick: function () { noiseBurst(0.025, 6000, 0.25, "highpass"); },
    win: function () { [523, 659, 784, 1046].forEach(function (f, i) { setTimeout(function () { tone(f, 0.16, "triangle", 0.08); }, i * 90); }); },
    lose: function () { tone(300, 0.3, "sawtooth", 0.05, 140); },
    click: function () { tone(700, 0.04, "triangle", 0.04); }
  };

  function reduced() {
    if (settings().reduced) return true;
    try { return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; }
  }
  function delay(ms) { return settings().fast ? Math.round(ms * 0.35) : (reduced() ? Math.round(ms * 0.6) : ms); }

  // ---------- Cards (same markup as the lounge) ----------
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
  function chipStackHTML(amount) {
    if (!amount) return "";
    var colors = [[500, "#6d3fb8"], [100, "#222"], [25, "#2f8f4e"], [10, "#2b5fb8"], [5, "#c8323c"], [1, "#d8d2c4"]];
    var left = amount, chips = [];
    colors.forEach(function (c) { while (left >= c[0] && chips.length < 6) { chips.push(c); left -= c[0]; } });
    if (!chips.length) chips.push(colors[5]);
    var html = '<span class="chipstack tb-stack">';
    chips.forEach(function (c, i) { html += '<b style="bottom:' + (i * 3) + "px;background:" + c[1] + '"></b>'; });
    html += '</span><span class="tb-stack-amt">' + fmt(amount) + "</span>";
    return html;
  }
  var CHIP_COLORS = { 5: "#c8323c", 10: "#2b5fb8", 25: "#2f8f4e", 100: "#222", 500: "#6d3fb8" };
  function chipRowHTML(action, selected) {
    return [5, 10, 25, 100, 500].map(function (v) {
      return '<button type="button" class="bj-chipbtn tb-chip' + (selected === v ? " sel" : "") + '" style="background:' + CHIP_COLORS[v] + '" data-t="' + action + '" data-v="' + v + '" aria-label="' + v + ' chip" aria-pressed="' + (selected === v) + '">' + v + "</button>";
    }).join("");
  }

  // ---------- Overlay ----------
  var overlay = null, view = null, timers = [], returnFocus = null;
  function later(fn, ms) { var id = setTimeout(fn, ms); timers.push(id); return id; }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }

  function ensureOverlay() {
    if (overlay) return;
    overlay = document.createElement("div");
    overlay.id = "evTablesOverlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "Card Lounge tables");
    overlay.hidden = true;
    document.body.appendChild(overlay);
    overlay.addEventListener("click", onClick);
  }
  function topbar(title) {
    return '<div class="cl-top">' +
      '<button type="button" class="cl-btn" data-t="back">\u2190 Lounge</button>' +
      "<h1>" + esc(title) + "</h1>" +
      '<span class="cl-chips" title="Free play chips"><span class="cl-chipicon" aria-hidden="true"></span><span id="tbChipCount">' + fmt(totalChips()) + "</span></span>" +
      '<button type="button" class="cl-btn icon" data-t="settings" aria-label="Settings">\u2699\uFE0F</button>' +
      '<button type="button" class="cl-btn icon" data-t="close" aria-label="Close">\u2715</button>' +
      "</div>";
  }
  function noteBar() { return '<div class="cl-note">Free play chips, no cash value \u00B7 chips can\'t be bought, cashed out or traded for tickets</div>'; }
  function refreshChips() {
    var el = document.getElementById("tbChipCount");
    if (el) el.textContent = fmt(totalChips());
  }
  function loungeOverlay() { return document.getElementById("evCardsOverlay"); }

  function open(which) {
    ensureOverlay();
    settlePending();
    var lo = loungeOverlay();
    if (lo && !lo.hidden) window.EV_CARDS.close();
    if (overlay.hidden) returnFocus = document.activeElement;
    overlay.hidden = false;
    overlay.classList.toggle("cl-reduced", !!settings().reduced);
    document.body.classList.add("ev-cards-open");
    if (which === "baccarat") showBaccarat();
    else if (which === "roulette") showRoulette();
    else showTableLobby();
    return true;
  }
  function close() {
    if (!overlay || overlay.hidden) return;
    settlePending();
    clearTimers();
    stopWheel();
    overlay.hidden = true;
    view = null;
    document.body.classList.remove("ev-cards-open");
    persist();
    if (returnFocus && returnFocus.focus) { try { returnFocus.focus(); } catch (e) {} }
  }
  function goLounge() {
    settlePending();
    clearTimers();
    stopWheel();
    overlay.hidden = true;
    view = null;
    persist();
    window.EV_CARDS.open();
  }

  function closePanel() { var p = overlay && overlay.querySelector(".cl-panel"); if (p) p.remove(); }
  function panel(title, html) {
    closePanel();
    var p = document.createElement("div");
    p.className = "cl-panel";
    p.innerHTML = '<div class="cl-sheet" role="dialog" aria-label="' + esc(title) + '"><header><h2>' + esc(title) + '</h2><button type="button" class="cl-btn icon" data-t="panel-close" aria-label="Close">\u2715</button></header><div class="content">' + html + "</div></div>";
    overlay.appendChild(p);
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
  function sw(name, on) {
    return '<button type="button" class="cl-btn cl-switch" data-t="toggle" data-key="' + name + '" aria-pressed="' + !!on + '">' + (on ? "On" : "Off") + "</button>";
  }
  function settingsHTML() {
    var s = settings();
    var h = "";
    h += '<div class="cl-opt"><span>Sound effects</span>' + sw("sound", s.sound !== false) + "</div>";
    h += '<div class="cl-opt"><span>Fast play</span>' + sw("fast", s.fast) + "</div>";
    h += '<div class="cl-opt"><span>Reduced motion</span>' + sw("reduced", s.reduced) + "</div>";
    h += '<h3>Free play chips</h3><p>You have ' + fmt(totalChips()) + ' free play chips, shared with Starlight Hold\'em and Moonlit Blackjack. They have no cash value and can\'t be bought, sold, cashed out, transferred, or traded for arcade tickets, prizes or tips. If you run out, a free refill is always available right away.</p>';
    if (totalChips() < 5) h += '<button type="button" class="cl-primary" data-t="refill">Free refill to ' + fmt(REFILL_TO) + "</button>";
    return h;
  }
  function refillHTML() {
    if (wallet() >= 5 || totalChips() >= 5) return "";
    return '<div class="cl-refill">You\'re out of free play chips. <button type="button" class="cl-primary" data-t="refill">Free refill to ' + fmt(REFILL_TO) + "</button></div>";
  }
  function doRefill() {
    if (totalChips() < REFILL_TO) { bank().chips = round2(bank().chips + REFILL_TO - Math.max(0, totalChips())); bank().refills = (bank().refills || 0) + 1; persist(); SND.chip(); }
    closePanel();
    rerender();
    toast("Free refill added");
  }

  function showTableLobby() {
    view = "lobby";
    overlay.innerHTML = topbar("Card Lounge") + '<div class="cl-body"><div class="cl-lobby"><h2>The Card Lounge</h2><div class="cl-games">' + lobbyCardsHTML() + "</div></div></div>" + noteBar();
  }
  function lobbyCardsHTML() {
    return '<div class="cl-gamecard tb-lobbycard"><div class="cl-mini-cards">' + cardHTML(E.parseCard("9h")) + cardHTML(E.parseCard("Kd")) + '<span class="tb-mini-total">9</span></div>' +
      "<h3>Velvet Baccarat</h3><p>Baccarat, punto banco style with an 8-deck shoe. Bet on Player, Banker or Tie, plus optional Player Pair and Banker Pair.</p>" +
      '<button type="button" class="cl-primary" data-t="go-baccarat">Play Baccarat</button></div>' +
      '<div class="cl-gamecard tb-lobbycard"><div class="tb-mini-wheel" aria-hidden="true"><span>17</span></div>' +
      "<h3>Ivory Roulette</h3><p>Roulette on a single-zero European wheel, with an American double-zero option. Straight, split, street, corner and six-line bets plus all the outside bets.</p>" +
      '<button type="button" class="cl-primary" data-t="go-roulette">Play Roulette</button></div>';
  }

  // ======================= BACCARAT =======================
  var shoe = null;
  var bac = null; // { bets, chip, phase: bet|deal|done, coup, shown, settled, history, msg }
  var BAC_SPOTS = [
    ["playerPair", "Player Pair", "11:1"],
    ["player", "Player", "1:1"],
    ["tie", "Tie", "8:1"],
    ["banker", "Banker", "1:1*"],
    ["bankerPair", "Banker Pair", "11:1"]
  ];
  function bacStore() {
    var b = bank();
    if (!b.tables) b.tables = {};
    if (!b.tables.baccarat) b.tables.baccarat = { history: [], lastBets: null, rounds: 0 };
    return b.tables.baccarat;
  }
  function showBaccarat() {
    clearTimers();
    view = "baccarat";
    if (!shoe) shoe = new T.BaccaratShoe();
    var st = bacStore();
    if (!bac) bac = { bets: { player: 0, banker: 0, tie: 0, playerPair: 0, bankerPair: 0 }, chip: 10, phase: "bet", coup: null, shown: 0, settle: null, msg: "" };
    if (bac.phase === "deal") { /* resumed mid-deal after re-render: finish instantly */ finishBaccarat(); }
    renderBaccarat();
  }
  function bacTotal() {
    return round2(T.BET_KEYS.reduce(function (s, k) { return s + (bac.bets[k] || 0); }, 0));
  }
  function renderBaccarat() {
    if (view !== "baccarat" || !bac) return;
    var st = bacStore();
    var c = bac.coup;
    var done = bac.phase === "done";
    var html = topbar(NAMES.baccarat) + '<div class="cl-body"><div class="tb-wrap bc-wrap"><div class="bc-felt">';
    html += '<div class="bc-head"><span>BACCARAT \u00B7 PUNTO BANCO \u00B7 8-DECK SHOE</span><span class="bc-shoe" title="Cards left in the shoe">Shoe ' + shoe.remaining() + "</span></div>";
    // hands
    var pShown = [], bShown = [];
    if (c) {
      // reveal order: P1, B1, P2, B2, then thirds
      var order = [];
      order.push(["p", 0], ["b", 0], ["p", 1], ["b", 1]);
      if (c.player.length > 2) order.push(["p", 2]);
      if (c.banker.length > 2) order.push(["b", 2]);
      order.slice(0, bac.shown).forEach(function (o) { (o[0] === "p" ? pShown : bShown).push(o); });
    }
    function handHTML(side, list, cards, total, label) {
      var cls = side === "p" ? "player" : "banker";
      var complete = c && bac.shown >= dealCount(c);
      var win = done && c && ((side === "p" && c.outcome === "player") || (side === "b" && c.outcome === "banker"));
      var h = '<div class="bc-hand ' + cls + (win ? " winner" : "") + '"><div class="bc-hand-label">' + label + (list.length ? ' <b>' + visibleTotal(cards, list.length) + "</b>" : "") + "</div><div class=\"bc-cards\">";
      if (!list.length) h += slotHTML() + slotHTML();
      list.forEach(function (o, i) { h += cardHTML(cards[o[1]], { deal: !done && o === order[bac.shown - 1], win: win && complete, dim: done && c && c.outcome !== "tie" && !win }); });
      h += "</div></div>";
      return h;
    }
    html += '<div class="bc-hands">' + handHTML("p", pShown, c ? c.player : [], 0, "PLAYER") + '<div class="bc-vs">VS</div>' + handHTML("b", bShown, c ? c.banker : [], 0, "BANKER") + "</div>";
    html += '<div class="bc-msg" aria-live="polite">' + esc(bacMessage()) + "</div>";
    html += '<div class="bc-notes">' + (c && bac.shown >= dealCount(c) ? c.notes.map(function (n) { return "<span>" + esc(n) + "</span>"; }).join("") : "") + "</div>";
    // spots
    html += '<div class="bc-spots">';
    BAC_SPOTS.forEach(function (s) {
      var k = s[0];
      var line = done && bac.settle ? bac.settle.lines[k] : null;
      var state = line && line.bet ? " " + line.status : "";
      html += '<button type="button" class="bc-spot ' + k + state + '" data-t="bc-spot" data-k="' + k + '"' + (bac.phase !== "bet" ? " disabled" : "") + ' aria-label="Bet on ' + s[1] + ", pays " + s[2].replace("*", "") + ", current bet " + fmt(bac.bets[k]) + '">' +
        '<span class="bc-spot-name">' + s[1] + '</span><span class="bc-spot-pay">' + s[2] + "</span>" +
        '<span class="bc-spot-chips">' + chipStackHTML(bac.bets[k]) + "</span>" +
        (line && line.bet ? '<span class="bc-spot-res">' + (line.status === "win" ? "+" + fmt(line.net) : line.status === "push" ? "Push" : "\u2212" + fmt(line.bet)) + "</span>" : "") +
        "</button>";
    });
    html += "</div>";
    html += '<div class="bc-history" aria-label="History board">' + historyHTML(st.history) + "</div>";
    html += "</div>";
    // controls
    html += '<div class="cl-controls bc-controls">';
    html += refillHTML();
    if (bac.phase === "bet") {
      var tot = bacTotal();
      html += '<div class="bj-bet-row">' + chipRowHTML("bc-chip", bac.chip) +
        '<button type="button" class="cl-btn" data-t="bc-clear"' + (tot ? "" : " disabled") + ">Clear</button>" +
        '<button type="button" class="cl-btn" data-t="bc-repeat"' + (st.lastBets ? "" : " disabled") + ">Repeat</button></div>";
      html += '<div class="bj-actions"><button type="button" class="cl-act raise" data-t="bc-deal"' + (tot > 0 && tot <= wallet() ? "" : " disabled") + ">Deal" + (tot ? " \u00B7 " + fmt(tot) : "") + "</button></div>";
    } else if (bac.phase === "deal") {
      html += '<div class="bj-actions"><button type="button" class="cl-btn" data-t="bc-skip">Skip animation</button></div>';
    } else {
      html += '<div class="bj-actions"><button type="button" class="cl-act raise" data-t="bc-next">New Round</button>' +
        '<button type="button" class="cl-act hit" data-t="bc-rebet"' + (st.lastBets && betsSum(st.lastBets) <= wallet() ? "" : " disabled") + ">Rebet &amp; Deal</button></div>";
    }
    html += '<div class="cl-toolbar"><button type="button" class="cl-btn" data-t="bc-rules">How to Play</button><button type="button" class="cl-btn" data-t="bc-history">History</button><span class="tb-hint">Tap a spot to add the selected chip</span></div>';
    html += "</div></div></div>" + noteBar();
    overlay.innerHTML = html;
    refreshChips();
  }
  function betsSum(b) { return round2(T.BET_KEYS.reduce(function (s, k) { return s + (b[k] || 0); }, 0)); }
  function dealCount(c) { return c.player.length + c.banker.length; }
  function visibleTotal(cards, n) { return T.handTotal(cards.slice(0, n)); }
  function bacMessage() {
    var c = bac.coup;
    if (bac.phase === "deal") return "Dealing\u2026";
    if (bac.phase === "done" && c && bac.settle) {
      var who = c.outcome === "tie" ? "Tie, " + c.playerTotal + " to " + c.bankerTotal : (c.outcome === "player" ? "Player" : "Banker") + " wins, " + Math.max(c.playerTotal, c.bankerTotal) + " to " + Math.min(c.playerTotal, c.bankerTotal);
      var net = bac.settle.net;
      var tail = net > 0 ? " You win " + fmt(net) + " chips." : net < 0 ? " Down " + fmt(-net) + " chips." : " Your bets push.";
      if (bac.settle.commission) tail += " Banker commission " + fmt(bac.settle.commission) + ".";
      return who + "." + tail;
    }
    if (wallet() < 5 && bacTotal() === 0) return "Out of chips. Take a free refill to keep playing.";
    return "Place your bets on Player, Banker or Tie.";
  }
  function historyHTML(hist) {
    if (!hist.length) return '<span class="bc-hist-empty">History board \u00B7 results appear here</span>';
    return hist.slice(-24).map(function (h) {
      var l = h.o === "player" ? "P" : h.o === "banker" ? "B" : "T";
      return '<span class="bc-bead ' + h.o + '" title="' + (h.o === "player" ? "Player" : h.o === "banker" ? "Banker" : "Tie") + " " + h.p + " to " + h.b + '">' + l + (h.pp ? '<i class="pp"></i>' : "") + (h.bp ? '<i class="bp"></i>' : "") + "</span>";
    }).join("");
  }
  function bacDeal(reuse) {
    if (bac.phase === "deal") return;
    if (reuse) {
      var lb = bacStore().lastBets;
      if (!lb) return;
      bac.bets = Object.assign({ player: 0, banker: 0, tie: 0, playerPair: 0, bankerPair: 0 }, lb);
    }
    var tot = bacTotal();
    if (tot <= 0) { toast("Place a bet first"); return; }
    if (tot > wallet()) { toast("Not enough free play chips"); return; }
    bank().chips = round2(wallet() - tot);
    held.baccarat = tot;
    setPending("baccarat", tot);
    bacStore().lastBets = Object.assign({}, bac.bets);
    bac.coup = shoe.deal();
    bac.settle = null;
    bac.shown = 0;
    bac.phase = "deal";
    persist();
    renderBaccarat();
    dealStep();
  }
  function dealStep() {
    var c = bac.coup;
    if (bac.phase !== "deal") return;
    if (bac.shown >= dealCount(c)) { later(finishBaccarat, delay(350)); return; }
    bac.shown++;
    SND.deal();
    renderBaccarat();
    later(dealStep, delay(bac.shown >= 4 ? 750 : 480));
  }
  function finishBaccarat() {
    if (!bac || bac.phase !== "deal" || !bac.coup) return;
    clearTimers();
    var c = bac.coup;
    bac.shown = dealCount(c);
    var s = T.settleBaccarat(bac.bets, c);
    bank().chips = round2(wallet() + s.returned);
    held.baccarat = 0;
    setPending("baccarat", 0);
    bac.settle = s;
    bac.phase = "done";
    var st = bacStore();
    st.history.push({ o: c.outcome, p: c.playerTotal, b: c.bankerTotal, pp: c.playerPair, bp: c.bankerPair });
    if (st.history.length > 60) st.history = st.history.slice(-60);
    st.rounds = (st.rounds || 0) + 1;
    persist();
    if (s.net > 0) SND.win(); else if (s.net < 0) SND.lose();
    if (view === "baccarat") renderBaccarat();
  }
  function bacRulesHTML() {
    return "<p><b>Velvet Baccarat</b> is punto banco with an 8-deck shoe. Two hands are dealt, Player and Banker. You bet on which hand ends closer to 9, or on a tie. You never make decisions during the deal; the drawing rules are fixed.</p>" +
      "<h3>Card values</h3><p>Ace counts 1, 2 to 9 count face value, and 10, jack, queen and king count 0. Only the last digit of the total counts, so 7 + 8 = 5.</p>" +
      "<h3>Drawing rules</h3><p>If either hand starts with 8 or 9 (a natural), no more cards are drawn. Otherwise Player draws a third card with 0 to 5 and stands on 6 or 7. The Banker then follows a fixed table based on its own total and Player's third card. The table explains each draw after every round.</p>" +
      "<h3>Payouts</h3><p>Player pays 1:1. Banker pays 1:1 less a 5% commission. Tie pays 8:1. If the round is a tie, Player and Banker bets are returned (a push). Player Pair and Banker Pair pay 11:1 when that hand's first two cards are the same rank.</p>" +
      "<h3>Commission rule</h3><p>The 5% commission on a winning Banker bet is rounded to the nearest hundredth of a chip (half rounds up). A 10-chip Banker win pays 9.5 profit, a 5-chip win pays 4.75, and a 25-chip win pays 23.75.</p>" +
      "<h3>History board</h3><p>P is a Player win, B a Banker win, T a tie. A blue dot marks a Player Pair and a red dot a Banker Pair.</p>" +
      "<p>Free play chips only. No cash value.</p>";
  }

  // ======================= ROULETTE =======================
  var rl = null;
  function rlStore() {
    var b = bank();
    if (!b.tables) b.tables = {};
    if (!b.tables.roulette) b.tables.roulette = { kind: "european", recent: { european: [], american: [] }, lastBets: null };
    var s = b.tables.roulette;
    if (s.kind !== "american") s.kind = "european";
    if (!s.recent) s.recent = { european: [], american: [] };
    return s;
  }
  function showRoulette() {
    clearTimers();
    view = "roulette";
    var st = rlStore();
    if (!rl) rl = { bets: [], chip: 10, phase: "bet", undo: [], result: null, settle: null, spin: null, orient: null };
    if (rl.kind !== st.kind) { rl.kind = st.kind; rl.bets = []; rl.undo = []; }
    if (rl.phase === "spin") finishSpin();
    renderRoulette();
  }
  function rlPlaced() { return round2(rl.bets.reduce(function (s, b) { return s + b.amount; }, 0)); }
  function available() { return round2(wallet() - (rl.phase === "bet" ? rlPlaced() : 0)); }

  function renderRoulette() {
    if (view !== "roulette" || !rl) return;
    var st = rlStore();
    var kind = st.kind;
    var html = topbar(NAMES.roulette) + '<div class="cl-body"><div class="tb-wrap rl-wrap' + (rl.phase === "spin" ? " rl-spinning" : "") + '">';
    html += '<div class="rl-stage"><div class="rl-wheelbox"><canvas id="rlWheel" aria-label="Roulette wheel"></canvas>' +
      (rl.phase === "done" && rl.result != null ? '<div class="rl-win ' + T.colorOf(rl.result) + '">' + rl.result + "</div>" : "") + "</div>" +
      '<div class="rl-side"><div class="rl-kind" role="group" aria-label="Wheel type">' +
      '<button type="button" class="cl-btn' + (kind === "european" ? " on" : "") + '" data-t="rl-kind" data-k="european"' + (rl.phase === "spin" ? " disabled" : "") + ">European \u00B7 0</button>" +
      '<button type="button" class="cl-btn' + (kind === "american" ? " on" : "") + '" data-t="rl-kind" data-k="american"' + (rl.phase === "spin" ? " disabled" : "") + ">American \u00B7 00</button></div>" +
      '<div class="rl-msg" aria-live="polite">' + esc(rlMessage()) + "</div>" +
      '<div class="rl-recent" aria-label="Recent numbers">' + recentHTML(st.recent[kind]) + "</div></div></div>";
    html += '<div class="rl-boardwrap"><div class="rl-board" id="rlBoard">' + boardHTML(kind) + "</div></div>";
    html += "</div>";
    html += '<div class="cl-controls rl-controls">';
    html += refillHTML();
    var placed = rlPlaced();
    if (rl.phase !== "spin") {
      html += '<div class="bj-bet-row rl-chips">' + chipRowHTML("rl-chip", rl.chip) + "</div>";
      html += '<div class="rl-actions">' +
        '<button type="button" class="cl-btn" data-t="rl-undo"' + (rl.undo.length && rl.phase === "bet" ? "" : " disabled") + ">Undo</button>" +
        '<button type="button" class="cl-btn" data-t="rl-clear"' + (placed && rl.phase === "bet" ? "" : " disabled") + ">Clear</button>" +
        '<button type="button" class="cl-btn" data-t="rl-double"' + (placed && rl.phase === "bet" && placed * 2 <= wallet() ? "" : " disabled") + ">Double</button>" +
        '<button type="button" class="cl-btn" data-t="rl-repeat"' + (st.lastBets && st.lastBets.kind === kind && rl.phase !== "spin" ? "" : " disabled") + ">Repeat</button>" +
        '<button type="button" class="cl-act raise rl-spin" data-t="rl-spin"' + (placed > 0 && placed <= wallet() && rl.phase === "bet" ? "" : " disabled") + ">Spin" + (placed ? " \u00B7 " + fmt(placed) : "") + "</button>" +
        "</div>";
    } else {
      html += '<div class="rl-actions"><button type="button" class="cl-btn" data-t="rl-skip">Skip spin</button></div>';
    }
    html += '<div class="cl-toolbar"><button type="button" class="cl-btn" data-t="rl-rules">How to Play</button><span class="tb-hint">Tap a number to bet it \u00B7 tap an edge or corner to split</span></div>';
    html += "</div></div>" + noteBar();
    overlay.innerHTML = html;
    refreshChips();
    positionMarkers();
    requestAnimationFrame(positionMarkers);
    drawWheelStatic();
  }
  function recentHTML(list) {
    if (!list || !list.length) return '<span class="rl-recent-empty">Recent numbers</span>';
    return list.slice(-12).map(function (n, i, arr) { return '<span class="rl-num ' + T.colorOf(n) + (i === arr.length - 1 ? " latest" : "") + '">' + n + "</span>"; }).join("");
  }
  function rlMessage() {
    if (rl.phase === "spin") return "No more bets\u2026";
    if (rl.phase === "done" && rl.settle) {
      var n = rl.result;
      var col = T.colorOf(n);
      var net = rl.settle.net;
      return n + " " + col + ". " + (net > 0 ? "You win " + fmt(net) + " chips." : net < 0 ? "Down " + fmt(-net) + " chips." : "Bets returned.");
    }
    if (wallet() < 5 && !rlPlaced()) return "Out of chips. Take a free refill to keep playing.";
    var p = rlPlaced();
    return p ? "Bets on the table: " + fmt(p) + ". Tap Spin." : "Place your bets.";
  }

  // Board geometry. Portrait: vertical (3 columns x 12 rows, zero on top). Landscape/desktop: horizontal.
  function boardHTML(kind) {
    var vertical = window.innerHeight >= window.innerWidth || window.innerWidth < 700;
    rl.orient = vertical ? "v" : "h";
    var amer = kind === "american";
    var h = '<div class="rl-grid ' + rl.orient + (amer ? " amer" : "") + '" data-orient="' + rl.orient + '">';
    var winN = rl.phase === "done" ? rl.result : null;
    function cell(n, style) {
      var k = String(n);
      return '<button type="button" class="rl-cell n ' + T.colorOf(n) + (winN != null && String(winN) === k ? " hit" : "") + '" data-n="' + k + '" style="' + style + '" aria-label="' + k + " " + T.colorOf(n) + '">' + k + "</button>";
    }
    var r, c, n;
    if (rl.orient === "v") {
      // columns: 1 zero | 2..4 numbers | 5 columns bet. rows: 1 zero, 2..13 numbers, 14 dozens, 15-16 even money
      h += '<div class="rl-zero' + (amer ? " two" : "") + '" style="grid-column:4 / span 9;grid-row:1">';
      if (amer) {
        h += '<button type="button" class="rl-cell n green' + (winN === 0 ? " hit" : "") + '" data-n="0" aria-label="0 green">0</button><button type="button" class="rl-cell n green' + (winN === "00" ? " hit" : "") + '" data-n="00" aria-label="00 green">00</button>';
      } else h += '<button type="button" class="rl-cell n green' + (winN === 0 ? " hit" : "") + '" data-n="0" aria-label="0 green">0</button>';
      h += "</div>";
      for (r = 0; r < 12; r++) for (c = 0; c < 3; c++) {
        n = r * 3 + c + 1;
        h += cell(n, "grid-column:" + (4 + c * 3) + " / span 3;grid-row:" + (r + 2));
      }
      for (c = 0; c < 3; c++) h += '<button type="button" class="rl-cell col" data-out="column" data-v="' + (c + 1) + '" style="grid-column:' + (4 + c * 3) + ' / span 3;grid-row:14" aria-label="Column ' + (c + 1) + ', pays 2 to 1">2:1</button>';
      h += '<button type="button" class="rl-cell dozen" data-out="dozen" data-v="1" style="grid-column:1 / span 3;grid-row:2 / span 4">1st 12</button>';
      h += '<button type="button" class="rl-cell dozen" data-out="dozen" data-v="2" style="grid-column:1 / span 3;grid-row:6 / span 4">2nd 12</button>';
      h += '<button type="button" class="rl-cell dozen" data-out="dozen" data-v="3" style="grid-column:1 / span 3;grid-row:10 / span 4">3rd 12</button>';
      // Outside bets: two rows of three across the full board width.
      var ev = [["low", "1-18"], ["even", "Even"], ["red", "\u25C6 Red"], ["black", "\u25C6 Black"], ["odd", "Odd"], ["high", "19-36"]];
      ev.forEach(function (e, i) {
        h += '<button type="button" class="rl-cell outside ' + e[0] + '" data-out="' + e[0] + '" style="grid-column:' + (1 + (i % 3) * 4) + " / span 4;grid-row:" + (15 + Math.floor(i / 3)) + '" aria-label="' + ({ low: "1 to 18", high: "19 to 36", red: "Red", black: "Black", odd: "Odd", even: "Even" })[e[0]] + '">' + e[1] + "</button>";
      });
    } else {
      // horizontal: rows 1..3 numbers (top row 3,6,..36), row 4 dozens, row 5 even money. columns: 1 zero, 2..13 streets, 14 column bets
      h += '<div class="rl-zero' + (amer ? " two" : "") + '" style="grid-column:1;grid-row:1 / span 3">';
      if (amer) {
        h += '<button type="button" class="rl-cell n green' + (winN === "00" ? " hit" : "") + '" data-n="00" aria-label="00 green">00</button><button type="button" class="rl-cell n green' + (winN === 0 ? " hit" : "") + '" data-n="0" aria-label="0 green">0</button>';
      } else h += '<button type="button" class="rl-cell n green' + (winN === 0 ? " hit" : "") + '" data-n="0" aria-label="0 green">0</button>';
      h += "</div>";
      for (c = 0; c < 12; c++) for (r = 0; r < 3; r++) {
        n = c * 3 + (3 - r);
        h += cell(n, "grid-column:" + (c + 2) + ";grid-row:" + (r + 1));
      }
      for (r = 0; r < 3; r++) h += '<button type="button" class="rl-cell col" data-out="column" data-v="' + (3 - r) + '" style="grid-column:14;grid-row:' + (r + 1) + '" aria-label="Column ' + (3 - r) + ', pays 2 to 1">2:1</button>';
      for (c = 0; c < 3; c++) h += '<button type="button" class="rl-cell dozen" data-out="dozen" data-v="' + (c + 1) + '" style="grid-column:' + (2 + c * 4) + ' / span 4;grid-row:4">' + ["1st 12", "2nd 12", "3rd 12"][c] + "</button>";
      [["low", "1 to 18"], ["even", "Even"], ["red", "\u25C6 Red"], ["black", "\u25C6 Black"], ["odd", "Odd"], ["high", "19 to 36"]].forEach(function (e, i) {
        h += '<button type="button" class="rl-cell outside ' + e[0] + '" data-out="' + e[0] + '" style="grid-column:' + (2 + i * 2) + ' / span 2;grid-row:5" aria-label="' + e[1].replace("\u25C6 ", "") + '">' + e[1] + "</button>";
      });
    }
    h += '<div class="rl-chips-layer" aria-hidden="true">' + chipsLayerHTML() + "</div>";
    h += "</div>";
    return h;
  }
  // Chip markers are positioned after layout.
  function chipsLayerHTML() {
    return rl.bets.map(function (b, i) {
      var res = rl.phase === "done" && rl.settle ? rl.settle.results[i] : null;
      return '<span class="rl-marker' + (res ? (res.win ? " won" : " lost") : "") + '" data-i="' + i + '" style="background:' + markerColor(b.amount) + '">' + fmt(b.amount) + "</span>";
    }).join("");
  }
  function markerColor(a) { return a >= 500 ? "#6d3fb8" : a >= 100 ? "#222" : a >= 25 ? "#2f8f4e" : a >= 10 ? "#2b5fb8" : "#c8323c"; }

  function positionMarkers() {
    var grid = overlay && overlay.querySelector(".rl-grid");
    if (!grid) return;
    var g = grid.getBoundingClientRect();
    function rectOf(sel) { var el = grid.querySelector(sel); return el ? el.getBoundingClientRect() : null; }
    rl.bets.forEach(function (b, i) {
      var m = grid.querySelector('.rl-marker[data-i="' + i + '"]');
      if (!m) return;
      var x, y;
      var ns = b.numbers || [];
      if (b.type === "dozen" || b.type === "column") {
        var rr = rectOf('[data-out="' + b.type + '"][data-v="' + ns[0] + '"]');
        if (!rr) return;
        x = rr.left + rr.width / 2; y = rr.top + rr.height / 2;
      } else if (!ns.length) {
        var ro = rectOf('[data-out="' + b.type + '"]');
        if (!ro) return;
        x = ro.left + ro.width / 2; y = ro.top + ro.height / 2;
      } else {
        var sx = 0, sy = 0, cnt = 0;
        ns.forEach(function (n) {
          var rc = rectOf('.rl-cell.n[data-n="' + n + '"]');
          if (rc) { sx += rc.left + rc.width / 2; sy += rc.top + rc.height / 2; cnt++; }
        });
        if (!cnt) return;
        x = sx / cnt; y = sy / cnt;
      }
      m.style.left = (x - g.left) + "px";
      m.style.top = (y - g.top) + "px";
    });
  }

  // Decide which bet a tap on a number cell means, from where inside the cell it landed.
  function betFromTap(cellEl, ev) {
    var grid = overlay.querySelector(".rl-grid");
    var orient = grid.getAttribute("data-orient");
    var kind = rlStore().kind;
    var n = cellEl.getAttribute("data-n");
    var rc = cellEl.getBoundingClientRect();
    var px = (ev.clientX - rc.left) / rc.width, py = (ev.clientY - rc.top) / rc.height;
    if (n === "0" || n === "00") return zeroTap(n, px, py, orient, kind);
    n = Number(n);
    var E_ = 0.26; // edge zone
    var col = ((n - 1) % 3) + 1; // 1,2,3 within the street
    var street = Math.ceil(n / 3);
    // Map screen edges to layout neighbours.
    // vertical board: right = col+1, down = street+1. horizontal: left = col+1? top row is 3, so up = col+1; right = street+1.
    var sides = {}; // left/right/up/down -> {kind:'col'|'street', dir:+1/-1}
    if (orient === "v") {
      sides.left = { axis: "col", dir: -1 }; sides.right = { axis: "col", dir: 1 };
      sides.up = { axis: "street", dir: -1 }; sides.down = { axis: "street", dir: 1 };
    } else {
      sides.up = { axis: "col", dir: 1 }; sides.down = { axis: "col", dir: -1 };
      sides.left = { axis: "street", dir: -1 }; sides.right = { axis: "street", dir: 1 };
    }
    var nearH = px < E_ ? "left" : px > 1 - E_ ? "right" : null;
    var nearV = py < E_ ? "up" : py > 1 - E_ ? "down" : null;
    function neighbour(side) {
      var s = sides[side];
      if (s.axis === "col") {
        var c2 = col + s.dir;
        if (c2 < 1 || c2 > 3) return null;
        return n + s.dir;
      }
      var st2 = street + s.dir;
      if (st2 < 1 || st2 > 12) return { zero: st2 === 0, six: false };
      return n + 3 * s.dir;
    }
    var hN = nearH ? neighbour(nearH) : null;
    var vN = nearV ? neighbour(nearV) : null;
    function isNum(x) { return typeof x === "number"; }
    // corner: both edges and both neighbours exist
    if (nearH && nearV && isNum(hN) && isNum(vN)) {
      var hSide = sides[nearH], vSide = sides[nearV];
      var colDir = hSide.axis === "col" ? hSide.dir : vSide.dir;
      var base = Math.min(n, hN, vN, n + (hN - n) + (vN - n));
      var four = [n, hN, vN, n + (hN - n) + (vN - n)];
      if (T.validBet("corner", four, kind)) return { type: "corner", numbers: four.sort(function (a, b) { return a - b; }) };
    }
    // street: outer edge of the street on the side where streets are bet (left on vertical board, bottom on horizontal)
    var streetSide = orient === "v" ? "left" : "down";
    if ((nearH === streetSide || nearV === streetSide) && col === 1) {
      var s0 = (street - 1) * 3 + 1;
      // six line if also near the boundary between two streets
      var along = orient === "v" ? nearV : nearH;
      if (along) {
        var dirS = sides[along].dir;
        var other = street + dirS;
        if (other >= 1 && other <= 12) {
          var a = Math.min(street, other);
          var six = [];
          for (var i = 0; i < 6; i++) six.push((a - 1) * 3 + 1 + i);
          return { type: "sixline", numbers: six };
        }
      }
      return { type: "street", numbers: [s0, s0 + 1, s0 + 2] };
    }
    if (nearH && isNum(hN)) return { type: "split", numbers: [n, hN].sort(function (a, b) { return a - b; }) };
    if (nearV && isNum(vN)) return { type: "split", numbers: [n, vN].sort(function (a, b) { return a - b; }) };
    // edge toward zero: split with zero (first street)
    if (street === 1) {
      var zeroSide = orient === "v" ? "up" : "left";
      if (nearH === zeroSide || nearV === zeroSide) {
        if (kind === "american" && n === 2) return { type: "trio", numbers: [0, "00", 2] };
        return { type: "split", numbers: [0, n] };
      }
    }
    return { type: "straight", numbers: [n] };
  }
  function zeroTap(n, px, py, orient, kind) {
    var amer = kind === "american";
    // Edge facing the numbers: European split with 1/2/3 or first four; American depends on which zero.
    if (!amer) {
      var toward = orient === "v" ? py > 0.7 : px > 0.7;
      if (toward) {
        var along = orient === "v" ? px : 1 - py; // 0..1 across the three numbers
        if (along < 0.2) return { type: "split", numbers: [0, 1] };
        if (along > 0.8) return { type: "split", numbers: [0, 3] };
        if (along > 0.4 && along < 0.6) return { type: "split", numbers: [0, 2] };
        return { type: "firstfour", numbers: [0, 1, 2, 3] };
      }
      return { type: "straight", numbers: [0] };
    }
    return { type: "straight", numbers: [n === "00" ? "00" : 0] };
  }

  function rlSnapshot() {
    rl.undo.push(rl.bets.map(function (b) { return { type: b.type, numbers: (b.numbers || []).slice(), amount: b.amount }; }));
  }
  function placeBet(bet) {
    if (rl.phase === "spin") return;
    if (rl.phase === "done") { rl.phase = "bet"; rl.bets = []; rl.undo = []; rl.settle = null; }
    if (available() < rl.chip) { toast(wallet() < 5 ? "Out of chips. Take a free refill." : "Not enough free play chips"); return; }
    rlSnapshot();
    var id = T.betId(bet);
    var ex = rl.bets.filter(function (b) { return T.betId(b) === id; })[0];
    if (ex) ex.amount = round2(ex.amount + rl.chip);
    else rl.bets.push({ type: bet.type, numbers: (bet.numbers || []).slice(), amount: rl.chip });
    SND.chip();
    renderRoulette();
  }
  function rlUndo() {
    if (rl.phase !== "bet" || !rl.undo.length) return;
    rl.bets = rl.undo.pop();
    SND.click();
    renderRoulette();
  }
  function rlRepeat() {
    var st = rlStore();
    if (!st.lastBets || st.lastBets.kind !== st.kind) return;
    var sum = st.lastBets.bets.reduce(function (s, b) { return s + b.amount; }, 0);
    if (sum > wallet()) { toast("Not enough free play chips to repeat"); return; }
    rl.bets = st.lastBets.bets.map(function (b) { return { type: b.type, numbers: b.numbers.slice(), amount: b.amount }; });
    rl.undo = [];
    rl.phase = "bet"; rl.settle = null;
    SND.chip();
    renderRoulette();
  }

  // ---------- Wheel ----------
  var wheelAnim = null;
  var wheelState = { rot: 0, ball: null, kind: "european", highlight: null };
  function stopWheel() { if (wheelAnim) { cancelAnimationFrame(wheelAnim); wheelAnim = null; } }
  function drawWheel(rot, ballAngle, ballR, highlight) {
    var cv = document.getElementById("rlWheel");
    if (!cv) return;
    var box = cv.parentNode.getBoundingClientRect();
    var size = Math.max(80, Math.floor(Math.min(box.width, box.height)));
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== size * dpr) { cv.width = size * dpr; cv.height = size * dpr; cv.style.width = size + "px"; cv.style.height = size + "px"; }
    var ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    var cx = size / 2, cy = size / 2, R = size / 2 - 2;
    var order = T.wheelOrder(wheelState.kind);
    var N = order.length, step = Math.PI * 2 / N;
    // outer wooden bowl
    var wood = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.2, cx, cy, R);
    wood.addColorStop(0, "#8a5430"); wood.addColorStop(0.75, "#5a3418"); wood.addColorStop(1, "#2e1a0c");
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fillStyle = wood; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.93, 0, Math.PI * 2); ctx.strokeStyle = "#d9b36a"; ctx.lineWidth = Math.max(1.5, R * 0.015); ctx.stroke();
    // ball track
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.9, 0, Math.PI * 2); ctx.fillStyle = "#3b2212"; ctx.fill();
    var rOut = R * 0.82, rIn = R * 0.55;
    for (var i = 0; i < N; i++) {
      var a0 = rot - Math.PI / 2 + i * step - step / 2, a1 = a0 + step;
      var col = T.colorOf(order[i]);
      ctx.beginPath(); ctx.arc(cx, cy, rOut, a0, a1); ctx.arc(cx, cy, rIn, a1, a0, true); ctx.closePath();
      ctx.fillStyle = col === "red" ? "#b8202e" : col === "black" ? "#15151a" : "#1f8a4c";
      ctx.fill();
      if (highlight != null && String(order[i]) === String(highlight)) {
        ctx.save(); ctx.fillStyle = "rgba(255, 220, 110, .45)"; ctx.fill(); ctx.strokeStyle = "#ffe08a"; ctx.lineWidth = Math.max(2, R * 0.02); ctx.stroke(); ctx.restore();
      }
      ctx.strokeStyle = "#d9c28a"; ctx.lineWidth = Math.max(0.6, R * 0.006); ctx.stroke();
      // number
      var am = rot - Math.PI / 2 + i * step;
      ctx.save();
      ctx.translate(cx + Math.cos(am) * (rOut + rIn) / 2, cy + Math.sin(am) * (rOut + rIn) / 2);
      ctx.rotate(am + Math.PI / 2);
      ctx.fillStyle = "#fff8e8";
      ctx.font = "bold " + Math.max(7, Math.floor(R * (N > 37 ? 0.105 : 0.115))) + "px Georgia, serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(String(order[i]), 0, 0);
      ctx.restore();
    }
    // cone
    var cone = ctx.createRadialGradient(cx - R * 0.15, cy - R * 0.2, R * 0.05, cx, cy, rIn);
    cone.addColorStop(0, "#f3d38a"); cone.addColorStop(0.5, "#b8863b"); cone.addColorStop(1, "#6e4f1e");
    ctx.beginPath(); ctx.arc(cx, cy, rIn, 0, Math.PI * 2); ctx.fillStyle = cone; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, rIn * 0.62, 0, Math.PI * 2); ctx.fillStyle = "#5a3418"; ctx.fill();
    // turret spokes
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
    ctx.strokeStyle = "#e8c77a"; ctx.lineWidth = Math.max(2, R * 0.025);
    for (var s = 0; s < 4; s++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(-rIn * 0.55, 0); ctx.lineTo(rIn * 0.55, 0); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(0, 0, R * 0.06, 0, Math.PI * 2); ctx.fillStyle = "#f7e2a8"; ctx.fill();
    ctx.restore();
    // pointer at top
    ctx.beginPath(); ctx.moveTo(cx - R * 0.05, 1); ctx.lineTo(cx + R * 0.05, 1); ctx.lineTo(cx, R * 0.09); ctx.closePath(); ctx.fillStyle = "#ffe08a"; ctx.fill();
    // ball
    if (ballAngle != null) {
      var bx = cx + Math.cos(ballAngle) * ballR, by = cy + Math.sin(ballAngle) * ballR;
      var br = Math.max(3, R * 0.04);
      var bg = ctx.createRadialGradient(bx - br * 0.3, by - br * 0.3, br * 0.2, bx, by, br);
      bg.addColorStop(0, "#ffffff"); bg.addColorStop(1, "#b9b3a6");
      ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fillStyle = bg; ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,.4)"; ctx.lineWidth = 1; ctx.stroke();
    }
  }
  function drawWheelStatic() {
    wheelState.kind = rlStore().kind;
    var cv = document.getElementById("rlWheel");
    if (!cv) return;
    requestAnimationFrame(function () {
      if (rl && rl.phase === "spin" && wheelAnim) return;
      var show = rl && rl.phase === "done" ? rl.result : null;
      if (show != null) {
        var order = T.wheelOrder(wheelState.kind);
        var idx = order.map(String).indexOf(String(show));
        var step = Math.PI * 2 / order.length;
        wheelState.rot = -idx * step;
        var R = cv.getBoundingClientRect().width / 2 - 2;
        drawWheel(wheelState.rot, -Math.PI / 2, R * 0.685, show);
      } else drawWheel(wheelState.rot, null, 0, null);
    });
  }
  function rlSpin() {
    if (rl.phase === "spin") return;
    if (rl.phase === "done") { /* spin again keeps bets */ rl.phase = "bet"; }
    var placed = rlPlaced();
    if (placed <= 0) { toast("Place a bet first"); return; }
    if (placed > wallet()) { toast("Not enough free play chips"); return; }
    var st = rlStore();
    bank().chips = round2(wallet() - placed);
    held.roulette = placed;
    setPending("roulette", placed);
    st.lastBets = { kind: st.kind, bets: rl.bets.map(function (b) { return { type: b.type, numbers: b.numbers.slice(), amount: b.amount }; }) };
    rl.pending = { kind: st.kind, bets: rl.bets.map(function (b) { return { type: b.type, numbers: b.numbers.slice(), amount: b.amount }; }), result: T.spin(st.kind) };
    rl.phase = "spin";
    persist();
    renderRoulette();
    animateSpin(rl.pending.result, st.kind);
  }
  function animateSpin(result, kind) {
    stopWheel();
    var order = T.wheelOrder(kind);
    var N = order.length, step = Math.PI * 2 / N;
    var idx = order.map(String).indexOf(String(result));
    var finalRot = -idx * step;
    if (reduced()) {
      later(finishSpin, settings().fast ? 300 : 700);
      return;
    }
    var dur = settings().fast ? 2200 : 5600;
    var start = performance.now();
    var rot0 = wheelState.rot;
    // wheel turns clockwise ~3 turns and ends at finalRot
    var twoPi = Math.PI * 2;
    var target = finalRot;
    while (target < rot0 + twoPi * 3) target += twoPi;
    var ballStart = -Math.PI / 2;
    var ballEnd = -Math.PI / 2;
    var ballTravel = twoPi * 7;
    function ease(t) { return 1 - Math.pow(1 - t, 3); }
    function frame(now) {
      var t = Math.min(1, (now - start) / dur);
      var e = ease(t);
      var rot = rot0 + (target - rot0) * e;
      wheelState.rot = rot;
      var cv = document.getElementById("rlWheel");
      var R = cv ? cv.getBoundingClientRect().width / 2 - 2 : 100;
      var ballAngle, ballR;
      if (t < 0.72) {
        var tb = t / 0.72;
        ballAngle = ballStart - ballTravel * (1 - Math.pow(1 - tb, 2.2));
        ballR = R * 0.87;
      } else {
        // drop into the pocket: ball follows the wheel to the winning pocket at the top
        var td = (t - 0.72) / 0.28;
        var pocketAngle = rot - Math.PI / 2 + idx * step;
        // normalize pocket angle near top
        var bounce = Math.sin(td * Math.PI * 3) * (1 - td) * R * 0.05;
        ballAngle = pocketAngle;
        ballR = R * 0.87 - (R * 0.87 - R * 0.685) * ease(td) + bounce;
      }
      drawWheel(rot, ballAngle, ballR, t >= 1 ? result : null);
      if (t < 1) wheelAnim = requestAnimationFrame(frame);
      else { wheelAnim = null; finishSpin(); }
    }
    wheelAnim = requestAnimationFrame(frame);
    // ball ticks
    var ticks = settings().fast ? 4 : 9;
    for (var i = 1; i <= ticks; i++) (function (i) { later(function () { if (rl && rl.phase === "spin") SND.tick(); }, dur * 0.72 * i / (ticks + 1)); })(i);
  }
  function finishSpin() {
    if (!rl || rl.phase !== "spin" || !rl.pending) return;
    stopWheel();
    clearTimers();
    var p = rl.pending;
    var s = T.settleRoulette(p.bets, p.result);
    bank().chips = round2(wallet() + s.returned);
    held.roulette = 0;
    setPending("roulette", 0);
    rl.result = p.result;
    rl.settle = s;
    rl.bets = p.bets;
    rl.phase = "done";
    rl.pending = null;
    var st = rlStore();
    st.recent[p.kind] = (st.recent[p.kind] || []).concat([p.result]).slice(-20);
    persist();
    if (s.net > 0) SND.win(); else if (s.net < 0) SND.lose();
    if (view === "roulette" && overlay && !overlay.hidden) renderRoulette();
  }
  function settlePending() {
    if (bac && bac.phase === "deal") finishBaccarat();
    if (rl && rl.phase === "spin") finishSpin();
  }
  function rlRulesHTML() {
    return "<p><b>Ivory Roulette</b> uses a single-zero European wheel (0 to 36) by default. Switch to the American wheel to add 00.</p>" +
      "<h3>Inside bets</h3><p>Straight (one number) pays 35:1. Split (two numbers, tap the line between them) pays 17:1. Street (a row of three, tap the outer edge) pays 11:1. Corner (four numbers, tap where they meet) pays 8:1. Six line (two rows of three, tap the outer edge where they meet) pays 5:1.</p>" +
      "<h3>Outside bets</h3><p>Red, black, odd, even, 1-18 and 19-36 pay 1:1. Dozens and columns pay 2:1. Zero (and 00) wins only for bets that include it.</p>" +
      "<h3>Controls</h3><p>Pick a chip, then tap the board. Undo takes back your last chip, Clear removes all bets, Double doubles every bet, and Repeat puts back the bets from your last spin.</p>" +
      "<p>Free play chips only. No cash value.</p>";
  }

  function rerender() {
    if (view === "baccarat") renderBaccarat();
    else if (view === "roulette") renderRoulette();
    else if (view === "lobby") showTableLobby();
  }

  // ---------- Events ----------
  function onClick(e) {
    var b = e.target.closest("[data-t]");
    if (!b || !overlay.contains(b)) {
      // roulette number cells carry data-n
      var cell = e.target.closest(".rl-cell.n");
      if (cell && overlay.contains(cell)) { placeBet(betFromTap(cell, e)); return; }
      var out = e.target.closest(".rl-cell[data-out]");
      if (out && overlay.contains(out)) {
        var t = out.getAttribute("data-out");
        placeBet({ type: t, numbers: out.getAttribute("data-v") ? [Number(out.getAttribute("data-v"))] : [] });
        return;
      }
      if (e.target.classList && e.target.classList.contains("cl-panel")) closePanel();
      return;
    }
    var a = b.getAttribute("data-t");
    switch (a) {
      case "back":
        if (view === "lobby") { close(); }
        else goLounge();
        break;
      case "close": close(); break;
      case "settings": panel("Settings", settingsHTML()); break;
      case "panel-close": closePanel(); break;
      case "toggle": {
        var k = b.getAttribute("data-key");
        settings()[k] = !(k === "sound" ? settings().sound !== false : settings()[k]);
        persist();
        overlay.classList.toggle("cl-reduced", !!settings().reduced);
        panel("Settings", settingsHTML());
        break;
      }
      case "refill": doRefill(); break;
      case "go-baccarat": showBaccarat(); break;
      case "go-roulette": showRoulette(); break;
      case "go-poker": close(); window.EV_CARDS.open("poker"); break;
      case "go-blackjack": close(); window.EV_CARDS.open("blackjack"); break;
      // baccarat
      case "bc-chip": bac.chip = Number(b.getAttribute("data-v")); SND.click(); renderBaccarat(); break;
      case "bc-spot": {
        if (bac.phase === "done") { bac.phase = "bet"; bac.coup = null; bac.settle = null; T.BET_KEYS.forEach(function (k) { bac.bets[k] = 0; }); }
        if (bac.phase !== "bet") break;
        if (bacTotal() + bac.chip > wallet()) { toast(wallet() < 5 ? "Out of chips. Take a free refill." : "Not enough free play chips"); break; }
        var key = b.getAttribute("data-k");
        bac.bets[key] = round2((bac.bets[key] || 0) + bac.chip);
        SND.chip(); renderBaccarat(); break;
      }
      case "bc-clear": T.BET_KEYS.forEach(function (k) { bac.bets[k] = 0; }); renderBaccarat(); break;
      case "bc-repeat": {
        var lb = bacStore().lastBets;
        if (lb && betsSum(lb) <= wallet()) { bac.bets = Object.assign({}, lb); SND.chip(); }
        else if (lb) toast("Not enough free play chips");
        renderBaccarat(); break;
      }
      case "bc-deal": bacDeal(false); break;
      case "bc-rebet": bac.phase = "bet"; bacDeal(true); break;
      case "bc-next": bac.phase = "bet"; bac.coup = null; bac.settle = null; T.BET_KEYS.forEach(function (k) { bac.bets[k] = 0; }); renderBaccarat(); break;
      case "bc-skip": finishBaccarat(); break;
      case "bc-rules": panel("How to Play Baccarat", bacRulesHTML()); break;
      case "bc-history": panel("Baccarat History", '<div class="bc-history big">' + historyHTML(bacStore().history) + "</div><p>Rounds played: " + (bacStore().rounds || 0) + "</p>"); break;
      // roulette
      case "rl-chip": rl.chip = Number(b.getAttribute("data-v")); SND.click(); renderRoulette(); break;
      case "rl-undo": rlUndo(); break;
      case "rl-clear": if (rl.phase !== "spin") { rl.bets = []; rl.undo = []; if (rl.phase === "done") rl.settle = null; rl.phase = "bet"; renderRoulette(); } break;
      case "rl-double":
        if (rl.phase === "bet" && rlPlaced() * 2 <= wallet()) { rlSnapshot(); rl.bets.forEach(function (x) { x.amount = round2(x.amount * 2); }); SND.chip(); renderRoulette(); }
        break;
      case "rl-repeat": rlRepeat(); break;
      case "rl-spin": rlSpin(); break;
      case "rl-skip": finishSpin(); break;
      case "rl-kind": {
        if (rl.phase === "spin") break;
        var nk = b.getAttribute("data-k");
        rlStore().kind = nk; rl.kind = nk; rl.bets = []; rl.undo = []; rl.phase = "bet"; rl.settle = null; rl.result = null;
        wheelState.rot = 0;
        persist(); SND.click(); renderRoulette(); break;
      }
      case "rl-rules": panel("How to Play Roulette", rlRulesHTML()); break;
    }
  }

  document.addEventListener("keydown", function (e) {
    if (!overlay || overlay.hidden) return;
    if (e.key === "Escape") { if (overlay.querySelector(".cl-panel")) closePanel(); else close(); e.preventDefault(); return; }
    if (overlay.querySelector(".cl-panel")) return;
    if (e.key === "Enter" && e.target.tagName !== "BUTTON") {
      if (view === "baccarat" && bac && bac.phase === "bet") bacDeal(false);
      if (view === "roulette" && rl && rl.phase === "bet") rlSpin();
    }
  });
  window.addEventListener("resize", function () {
    if (!overlay || overlay.hidden) return;
    if (view === "roulette") renderRoulette();
    else positionMarkers();
  });

  // ---------- Lounge lobby cards ----------
  function injectLobby() {
    var lo = loungeOverlay();
    if (!lo || lo.hidden) return;
    var games = lo.querySelector(".cl-lobby .cl-games");
    if (!games || games.querySelector(".tb-lobbycard")) return;
    var tmp = document.createElement("div");
    tmp.innerHTML = lobbyCardsHTML();
    while (tmp.firstChild) games.appendChild(tmp.firstChild);
    games.classList.add("tb-four");
    // The main lounge's own click handler doesn't know these two cards, so wire their buttons here.
    games.querySelectorAll(".tb-lobbycard [data-t]").forEach(function (b) {
      b.addEventListener("click", function (e) {
        var t = b.getAttribute("data-t");
        if (t !== "go-baccarat" && t !== "go-roulette") return;
        e.preventDefault(); e.stopPropagation();
        open(t === "go-baccarat" ? "baccarat" : "roulette");
      });
    });
  }

  // ---------- Arcade cabinets and finder ----------
  function cabinetHTML(kind) {
    var title = kind === "baccarat" ? "Velvet<br>Baccarat" : "Ivory<br>Roulette";
    var art = kind === "baccarat" ? '<span class="bk">9\u2665</span><span class="rd">K\u2666</span>' : '<i class="tb-wheel-art"></i>';
    return '<div class="cab-top" aria-hidden="true"></div>' +
      '<div class="cab-marquee"><span class="cab-marquee-art">' + title + '</span></div>' +
      '<div class="cab-bezel"><div class="cab-screen"><span class="tb-new-tag">NEW</span><span class="cab-cards-art tb-' + kind + '-art" aria-hidden="true">' + art + '</span><span class="cab-screen-glass" aria-hidden="true"></span></div></div>' +
      '<div class="cab-deck" aria-hidden="true"><span class="cab-stick"><i></i></span><span class="cab-btns"><span></span><span></span><span></span></span></div>' +
      '<div class="cab-coin-door" aria-hidden="true"><span class="cab-slot"></span><span class="cab-slot"></span></div>' +
      '<div class="cab-kick" aria-hidden="true"></div>' +
      '<div class="cab-side cab-side-l" aria-hidden="true"></div><div class="cab-side cab-side-r" aria-hidden="true"></div>';
  }
  function injectArcade() {
    var row = document.getElementById("arcCabinetRow");
    if (row && row.querySelectorAll(".tb-tablecab").length !== 2) {
      row.querySelectorAll(".tb-tablecab").forEach(function (x) { x.remove(); });
      ["baccarat", "roulette"].forEach(function (kind) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "arc-cabinet tb-tablecab";
        btn.id = kind === "baccarat" ? "arcBaccaratCabinet" : "arcRouletteCabinet";
        btn.style.setProperty("--cab-color", kind === "baccarat" ? "#c9a24a" : "#d9553f");
        btn.style.setProperty("--cab-glow", kind === "baccarat" ? "#c9a24a55" : "#d9553f55");
        btn.style.setProperty("--cab-marquee", kind === "baccarat" ? "linear-gradient(135deg,#f6e2a8,#8a6420)" : "linear-gradient(135deg,#f7b7a8,#8a2418)");
        btn.setAttribute("aria-label", kind === "baccarat" ? "Play Velvet Baccarat" : "Play Ivory Roulette");
        btn.setAttribute("data-game", "cards-" + kind);
        btn.innerHTML = cabinetHTML(kind);
        btn.addEventListener("click", function () { open(kind); });
        var bj = document.getElementById("arcBlackjackCabinet");
        if (bj && bj.parentNode === row) row.insertBefore(btn, bj.nextSibling);
        else row.appendChild(btn);
      });
      // insertion above puts roulette before baccarat when both go after blackjack; fix order
      var bc = document.getElementById("arcBaccaratCabinet"), rr = document.getElementById("arcRouletteCabinet");
      if (bc && rr && bc.nextSibling !== rr) bc.parentNode.insertBefore(rr, bc.nextSibling);
    } else if (row) {
      // keep them right after blackjack if the lounge re-added its cabinets later
      var bj2 = document.getElementById("arcBlackjackCabinet");
      var bc2 = document.getElementById("arcBaccaratCabinet"), rr2 = document.getElementById("arcRouletteCabinet");
      if (bj2 && bc2 && bj2.nextSibling !== bc2) { row.insertBefore(bc2, bj2.nextSibling); row.insertBefore(rr2, bc2.nextSibling); }
    }
    var grids = document.querySelectorAll("#arcadeRoot .arc-grid");
    grids.forEach(function (grid) {
      var isFinder = !!grid.parentNode.querySelector('input[placeholder^="Search games"]');
      if (!isFinder || grid.querySelector(".tb-findercard")) return;
      var search = grid.parentNode.querySelector('input[placeholder^="Search games"]');
      var q = search ? search.value.trim().toLowerCase() : "";
      [["baccarat", "\u2666\uFE0F Velvet Baccarat", "CARD LOUNGE \u00B7 baccarat \u00B7 punto banco \u00B7 cards", "baccarat punto banco cards lounge"],
       ["roulette", "\uD83C\uDFA1 Ivory Roulette", "CARD LOUNGE \u00B7 roulette \u00B7 wheel \u00B7 european", "roulette wheel european american casino"]].forEach(function (g) {
        if (q && (g[1] + " " + g[2] + " " + g[3]).toLowerCase().indexOf(q) < 0) return;
        var card = document.createElement("div");
        card.className = "arc-card tb-findercard"; card.setAttribute("data-kind", g[0]);
        card.innerHTML = "<h3>" + g[1] + ' <span class="tb-finder-new">NEW</span></h3><p>' + g[2] + "</p>";
        var btn = document.createElement("button");
        btn.type = "button"; btn.className = "arc-pill active"; btn.textContent = "Walk Up & Play";
        btn.addEventListener("click", function () {
          var closer = document.getElementById("arcModalClose");
          if (closer) closer.click();
          open(g[0]);
        });
        card.appendChild(btn);
        var anchor = grid.querySelector('.cl-findercard[data-kind="blackjack"]');
        if (anchor) grid.insertBefore(card, anchor.nextSibling); else grid.appendChild(card);
      });
      // keep baccarat before roulette
      var fb = grid.querySelector('.tb-findercard[data-kind="baccarat"]'), fr = grid.querySelector('.tb-findercard[data-kind="roulette"]');
      if (fb && fr && fb.nextSibling !== fr) fb.parentNode.insertBefore(fr, fb.nextSibling);
    });
    injectLobby();
  }
  var queued = false;
  function queueInject() {
    if (queued) return;
    queued = true;
    setTimeout(function () {
      queued = false;
      try { injectArcade(); } catch (e) {}
      try { positionMarkers(); } catch (e) {}
    }, 45);
  }

  // Direct links: ?cards=baccarat, ?cards=roulette, ?cards=lounge, or #cards=...
  function wantedLink() {
    var want = null;
    try {
      var qs = new URLSearchParams(location.search);
      if (qs.get("cards")) want = qs.get("cards");
      var m = (location.hash || "").match(/[#&]cards=([\w]+)/);
      if (m) want = m[1];
    } catch (e) {}
    return want;
  }
  function directLink() {
    var want = wantedLink();
    if (want !== "baccarat" && want !== "roulette" && want !== "lounge") return;
    // The lounge opens its lobby for unknown values after 400 ms; take over after that.
    setTimeout(function () { open(want === "lounge" ? null : want); }, 520);
  }

  window.EV_TABLES = {
    open: open, close: close, chips: totalChips,
    _bac: function () { return bac; }, _rl: function () { return rl; }, _shoe: function () { return shoe; },
    _betFromTap: function () { return betFromTap; }
  };

  function boot() {
    try { refundInterrupted(); } catch (e) {}
    new MutationObserver(queueInject).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    document.body.addEventListener("input", function (e) {
      if (e.target && e.target.placeholder && e.target.placeholder.indexOf("Search games") === 0) {
        setTimeout(function () { document.querySelectorAll("#arcadeRoot .tb-findercard").forEach(function (x) { x.remove(); }); queueInject(); }, 0);
      }
    });
    queueInject();
    directLink();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
