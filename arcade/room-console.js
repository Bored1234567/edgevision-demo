/* EdgeVision room game systems: play the arcade games on the room TV through a decade-matched console.
   Loaded lazily together with the arcade files. Uses the shared arcade state for scores and tickets. */
(function () {
  "use strict";
  var A = window.EV_ARCADE;
  if (!A || window.EV_ROOM_CONSOLE) return;

  var CONSOLES = {
    "60s":   { name: "Beam-O-Matic", desc: "1960s TV game box with two paddle knobs", era: ["brick-breaker", "pinball-flux", "skee-ball"] },
    "70s":   { name: "Woodgrain Pongster", desc: "1970s wood-grain paddle console", era: ["brick-breaker", "air-hockey", "pinball-flux", "basketball"] },
    "80s":   { name: "Cartridge Cruiser", desc: "1980s cartridge console with a wired joystick", era: ["star-viper", "meteor-drift", "neon-chomp", "brick-breaker"] },
    "90s":   { name: "TurboDeck 16", desc: "1990s 16-bit console with a wired pad", era: ["turbo-brawl", "highway-rush", "pixel-hopper", "block-drop"] },
    "00s":   { name: "DiscWave", desc: "2000s disc console with a wireless pad", era: ["beat-pulse", "hyper-kart", "laser-range", "air-hockey"] },
    "10s":   { name: "MotionSlate", desc: "2010s slim console with motion wand", era: ["beat-pulse", "hyper-kart", "laser-range", "claw-machine"] },
    "20s":   { name: "StreamBox Mini", desc: "2020s compact streaming console", era: ["hyper-kart", "beat-pulse", "block-drop", "basketball"] },
    "50s":   { name: "HoloCore", desc: "2050s hovering hologram console", era: ["laser-range", "star-viper", "meteor-drift", "beat-pulse"] },
    "2070s": { name: "Synapse Orb", desc: "2070s floating orb console", era: ["neon-chomp", "laser-range", "pinball-flux", "claw-machine"] }
  };

  var $ = function (id) { return document.getElementById(id); };
  var era = "90s";
  var active = false;       // console is on (picker or game showing on TV)
  var expanded = false;
  var gameId = null;
  var game = null, def = null, raf = null, buf = null;
  var phase = "pick";       // pick | ready | play | over
  var twoP = false;
  var lastResult = null;
  var inp = { left: false, right: false, up: false, down: false, a: false, b: false, p2Left: false, p2Right: false, p2Up: false, p2Down: false, p2A: false, p2B: false, r0: false, r1: false, r2: false, r3: false };
  function resetInput() { Object.keys(inp).forEach(function (k) { inp[k] = false; }); }

  function host() { return window.EV_ROOM_HOST || {}; }
  function con() { return CONSOLES[era] || CONSOLES["90s"]; }

  // ---------- DOM ----------
  var layer, canvas, overlay, pad, pick;
  function buildDom() {
    if (layer) return;
    var sb = $("screenBox");
    layer = document.createElement("div");
    layer.id = "rcLayer";
    layer.className = "rc-layer";
    layer.hidden = true;
    layer.innerHTML =
      '<canvas id="rcCanvas" class="rc-canvas" width="480" height="360"></canvas>' +
      '<div id="rcOverlay" class="rc-overlay"></div>' +
      '<div class="rc-topbar"><span id="rcTitle" class="rc-title"></span><span id="rcScore" class="rc-score"></span>' +
      '<button type="button" id="rcExpand" class="rc-mini" aria-label="Expand game">&#9974; Expand</button>' +
      '<button type="button" id="rcOff" class="rc-mini rc-off" aria-label="Turn off the game system">&#9211; Off</button></div>';
    sb.appendChild(layer);
    canvas = $("rcCanvas");
    overlay = $("rcOverlay");

    pad = document.createElement("div");
    pad.id = "rcPad";
    pad.className = "rc-pad";
    pad.hidden = true;
    pad.setAttribute("aria-label", "Game controller");
    var bar = $("roomControls");
    if (bar && bar.parentNode) bar.parentNode.insertBefore(pad, bar.nextSibling);
    else document.body.appendChild(pad);

    canvas.addEventListener("pointerdown", function (e) { fwd(e, "down"); });
    canvas.addEventListener("pointermove", function (e) { if (e.buttons > 0 || e.pointerType === "touch") fwd(e, "move"); });
    canvas.addEventListener("pointerup", function (e) { fwd(e, "up"); });
    $("rcExpand").addEventListener("click", function () { setExpanded(!expanded); });
    $("rcOff").addEventListener("click", function () { turnOff(); });
  }

  // ---------- placement of the console object near the TV ----------
  var objBtn = null;
  function ensureObject() {
    if (objBtn) return objBtn;
    objBtn = document.createElement("button");
    objBtn.type = "button";
    objBtn.id = "roomConsole";
    objBtn.className = "room-console";
    objBtn.innerHTML = '<span class="rc-obj-art" aria-hidden="true"><i class="rc-o-body"></i><i class="rc-o-slot"></i><i class="rc-o-light"></i><i class="rc-o-pad"></i><i class="rc-o-wire"></i></span>';
    objBtn.addEventListener("click", function () { openPicker(); });
    $("stage").appendChild(objBtn);
    return objBtn;
  }
  function setEra(e) {
    era = CONSOLES[e] ? e : "90s";
    var b = ensureObject();
    b.className = "room-console rc-" + era + (active ? " on" : "");
    b.setAttribute("aria-label", con().name + ", " + con().desc + ". Play games on this TV");
    if (pad) pad.className = "rc-pad rc-" + era + (expanded ? " is-expanded" : "");
    if (layer) layer.className = "rc-layer rc-" + era;
  }
  // Place near the TV: prefer just below the screen, else beside it, else above; avoid the radio corner.
  function place(info) {
    var b = ensureObject();
    if (!info) return;
    var W = info.imgW, H = info.imgH, s = info.screen;
    var cw = 150, ch = 92;
    var cands = [
      { x: s.x + s.w / 2 - cw / 2 + s.w * 0.25, y: s.y + s.h + 14 },
      { x: s.x + s.w / 2 - cw / 2 - s.w * 0.25, y: s.y + s.h + 14 },
      { x: s.x + s.w + 18, y: s.y + s.h - ch },
      { x: s.x - cw - 18, y: s.y + s.h - ch },
      { x: s.x + s.w + 18, y: s.y + 10 },
      { x: s.x - cw - 18, y: s.y + 10 },
      { x: s.x + s.w / 2 - cw / 2, y: s.y - ch - 14 },
      { x: s.x + s.w - cw, y: s.y + s.h + 14 }
    ];
    var radio = $("roomRadio");
    var radioBox = null;
    if (radio && info.stageW) {
      // radio sits at the bottom-left of the stage, not zoomed; convert to image coords
      var rr = radio.getBoundingClientRect(), st = $("stage").getBoundingClientRect();
      var z = info.z || 1;
      radioBox = { x: ((rr.left - st.left) - info.tx) / z / info.stageW * W, y: ((rr.top - st.top) - info.ty) / z / info.stageH * H,
        w: rr.width / z / info.stageW * W, h: rr.height / z / info.stageH * H };
    }
    function hits(a, c) { return !(a.x + a.w < c.x || c.x + c.w < a.x || a.y + a.h < c.y || c.y + c.h < a.y); }
    var objs = info.objects || [];
    var best = null, bestScore = -1e9;
    cands.forEach(function (c, i) {
      var box = { x: c.x, y: c.y, w: cw, h: ch };
      var score = -i * 3;
      if (c.x < 8 || c.y < 8 || c.x + cw > W - 8 || c.y + ch > H - 8) score -= 1000;
      if (hits(box, { x: s.x, y: s.y, w: s.w, h: s.h })) score -= 500;
      if (radioBox && hits(box, radioBox)) score -= 300;
      objs.forEach(function (o) { if (hits(box, o)) score -= 40; });
      if (score > bestScore) { bestScore = score; best = box; }
    });
    b.dataset.x = best.x; b.dataset.y = best.y; b.dataset.w = cw; b.dataset.h = ch;
    layoutObject(info);
  }
  function layoutObject(info) {
    var b = ensureObject();
    var stage = $("stage");
    var sw = stage.clientWidth, sh = stage.clientHeight;
    var W = (info && info.imgW) || 1280, H = (info && info.imgH) || 720;
    var x = Number(b.dataset.x || 40), y = Number(b.dataset.y || 560), w = Number(b.dataset.w || 150), h = Number(b.dataset.h || 92);
    var z = (info && info.z) || 1, tx = (info && info.tx) || 0, ty = (info && info.ty) || 0;
    var left = x / W * sw * z + tx, top = y / H * sh * z + ty;
    var bw = w / W * sw * z, bh = h / H * sh * z;
    b.classList.remove("is-pinned");
    // When the phone view is zoomed into the TV, keep the console in sight at the lower right of the view.
    var clipped = left < -2 || top < -2 || left + bw > sw + 2 || top + bh > sh + 2;
    if (clipped && z > 1.01) {
      bw = Math.max(bw, Math.min(84, sw * 0.22)); bh = bw * 0.62;
      left = sw - bw - 14; top = sh - bh - 8;
      b.classList.add("is-pinned");
    }
    b.style.left = left + "px";
    b.style.top = top + "px";
    b.style.width = bw + "px";
    b.style.height = bh + "px";
  }

  // ---------- picker ----------
  function gameList() {
    var REG = A.registry();
    var ids = Object.keys(REG);
    var first = con().era.filter(function (id) { return ids.indexOf(id) >= 0; });
    return first.concat(ids.filter(function (id) { return first.indexOf(id) < 0; }));
  }
  function renderPicker() {
    var REG = A.registry();
    var st = A.shared();
    var first = con().era;
    var html = '<div class="rc-pick"><div class="rc-pick-head"><b>' + con().name + '</b><span>&#127915; ' + st.tickets + ' tickets</span></div>' +
      '<div class="rc-pick-grid">';
    gameList().forEach(function (id) {
      var g = REG[id];
      var best = st.highScores[id] || 0;
      html += '<button type="button" class="rc-pick-game' + (first.indexOf(id) >= 0 ? " era" : "") + '" data-game="' + id + '">' +
        '<span class="rc-pick-ico" aria-hidden="true">' + (g.icon || "&#127918;") + '</span><span class="rc-pick-name">' + g.title + '</span>' +
        (best ? '<small>Best ' + best + '</small>' : '') + '</button>';
    });
    html += '</div><p class="rc-pick-note">Games from this era are listed first.</p></div>';
    overlay.innerHTML = html;
    overlay.hidden = false;
    Array.prototype.forEach.call(overlay.querySelectorAll("[data-game]"), function (b) {
      b.addEventListener("click", function () { chooseGame(b.dataset.game); });
    });
    $("rcTitle").textContent = con().name;
    $("rcScore").textContent = "";
  }

  function openPicker() {
    buildDom();
    A.ensureState().then(function () {
      if (!active) {
        active = true;
        if (host().pauseTv) host().pauseTv();
        document.body.classList.add("room-console-on");
      }
      stopGame();
      phase = "pick";
      layer.hidden = false;
      ensureObject().classList.add("on");
      drawIdle();
      renderPicker();
      buildPad(null);
      pad.hidden = false;
      // On phones the TV in the room can be small, so expand right away for comfortable play.
      // Start expanded so the picker and controls are easy to use; Shrink shows the game inside the room TV.
      setExpanded(true);
    });
  }

  function chooseGame(id) {
    var REG = A.registry();
    def = REG[id];
    if (!def) return;
    gameId = id;
    phase = "ready";
    twoP = false;
    $("rcTitle").textContent = def.title;
    $("rcScore").textContent = "";
    showReady();
    buildPad(def);
    drawIdle();
  }

  function showReady() {
    var st = A.shared();
    var best = st.highScores[def.id] || 0;
    var hint = A.isTouch() ? A.touchHint(def) : (def.hint || "");
    overlay.hidden = false;
    overlay.innerHTML = '<div class="rc-card"><b>' + (def.icon || "") + " " + def.title + '</b><small>' + hint + (best ? " &middot; Best " + best : "") + '</small>' +
      '<div class="rc-card-actions"><button type="button" class="rc-go" data-start="1">' + (def.twoPlayer ? "Play 1P" : "Start") + '</button>' +
      (def.twoPlayer ? '<button type="button" class="rc-alt" data-start="2">Play 2P</button>' : '') +
      '<button type="button" class="rc-alt" data-back="1">Games</button></div></div>';
    bindCard();
  }
  function bindCard() {
    Array.prototype.forEach.call(overlay.querySelectorAll("[data-start]"), function (b) {
      b.addEventListener("click", function () { startRun(b.dataset.start === "2"); });
    });
    var back = overlay.querySelector("[data-back]");
    if (back) back.addEventListener("click", function () { stopGame(); phase = "pick"; renderPicker(); buildPad(null); drawIdle(); });
  }

  // ---------- running a game ----------
  function startRun(tp) {
    stopGame();
    twoP = !!tp;
    resetInput();
    phase = "play";
    overlay.hidden = true;
    var st = A.shared();
    if (st.playedGames.indexOf(def.id) < 0) st.playedGames.push(def.id);
    if (twoP) A.unlock("two-player");
    game = def.create({
      seed: Math.floor(Math.random() * 999999) + 1,
      twoPlayer: twoP,
      onHud: function (h) { $("rcScore").textContent = "Score: " + (h.score || 0) + (h.extra ? " · " + h.extra : ""); },
      onGameOver: function (finalScore, msg) { endRun(finalScore, msg); }
    });
    if (!buf) buf = document.createElement("canvas");
    buf.width = game.width || 480; buf.height = game.height || 360;
    buildPad(def);
    var ctx = buf.getContext("2d");
    function loop() {
      if (!game) return;
      game.update(inp);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      game.draw(ctx);
      present();
      raf = requestAnimationFrame(loop);
    }
    raf = requestAnimationFrame(loop);
  }

  function endRun(finalScore, msg) {
    if (raf) { cancelAnimationFrame(raf); raf = null; }
    phase = "over";
    var st = A.shared();
    var score = Math.max(0, Math.floor(finalScore || 0));
    var tickets = Math.max(5, Math.round(score * (def.ticketRate || 0.06)));
    st.tickets += tickets;
    st.lifetimeTickets += tickets;
    if (score > (st.highScores[def.id] || 0)) st.highScores[def.id] = score;
    if (st.lifetimeTickets >= 200) A.unlock("tickets-200");
    if (st.lifetimeTickets >= 1000) A.unlock("tickets-1000");
    A.saveShared();
    lastResult = { score: score, tickets: tickets };
    game = null;
    overlay.hidden = false;
    overlay.innerHTML = '<div class="rc-card"><b>' + (msg || "Game Over") + '</b><small>Score: ' + score + ' &middot; +' + tickets + ' &#127915; &middot; Best ' + (st.highScores[def.id] || score) + '</small>' +
      '<div class="rc-card-actions"><button type="button" class="rc-go" data-start="1">Play Again</button>' +
      '<button type="button" class="rc-alt" data-back="1">Games</button>' +
      '<button type="button" class="rc-alt" data-off="1">Turn off</button></div></div>';
    bindCard();
    var off = overlay.querySelector("[data-off]");
    if (off) off.addEventListener("click", function () { turnOff(); });
  }

  function stopGame() {
    if (raf) { cancelAnimationFrame(raf); raf = null; }
    game = null;
    resetInput();
  }

  function fit() {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var cw = Math.max(1, layer.clientWidth), ch = Math.max(1, layer.clientHeight);
    var pw = Math.round(cw * dpr), ph = Math.round(ch * dpr);
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
  }
  var pinfo = { dx: 0, dy: 0, dw: 1, dh: 1 };
  function present() {
    if (!buf) return;
    fit();
    var ctx = canvas.getContext("2d");
    var cw = canvas.width, ch = canvas.height, gw = buf.width, gh = buf.height;
    var sc = Math.min(cw / gw, ch / gh);
    var dw = Math.round(gw * sc), dh = Math.round(gh * sc);
    var dx = Math.round((cw - dw) / 2), dy = Math.round((ch - dh) / 2);
    pinfo = { dx: dx, dy: dy, dw: dw, dh: dh };
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#05030a"; ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(buf, dx, dy, dw, dh);
  }
  var idleRaf = null;
  function drawIdle() {
    if (idleRaf) cancelAnimationFrame(idleRaf);
    if (!buf) buf = document.createElement("canvas");
    buf.width = 480; buf.height = 360;
    var ctx = buf.getContext("2d");
    var t0 = performance.now();
    var art = window.EV_ARCADE_ART;
    function step() {
      if (!active || game || !layer || layer.hidden) { idleRaf = null; return; }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (phase === "pick") {
        ctx.fillStyle = "#070414"; ctx.fillRect(0, 0, 480, 360);
      } else if (art && art.drawPreview && def) art.drawPreview(ctx, def.id, (performance.now() - t0) / 1000, 480, 360);
      else {
        ctx.fillStyle = "#070414"; ctx.fillRect(0, 0, 480, 360);
        ctx.fillStyle = "#2be8ff"; ctx.font = "bold 30px monospace"; ctx.textAlign = "center";
        ctx.fillText(con().name, 240, 170);
        ctx.fillStyle = "#ffb547"; ctx.font = "bold 16px monospace"; ctx.fillText("Pick a game", 240, 205);
      }
      present();
      idleRaf = requestAnimationFrame(step);
    }
    idleRaf = requestAnimationFrame(step);
  }

  function fwd(e, type) {
    if (!game || !game.onPointer) return;
    var r = canvas.getBoundingClientRect();
    var px = (e.clientX - r.left) * (canvas.width / Math.max(1, r.width));
    var py = (e.clientY - r.top) * (canvas.height / Math.max(1, r.height));
    var nx = Math.max(0, Math.min(1, (px - pinfo.dx) / Math.max(1, pinfo.dw)));
    var ny = Math.max(0, Math.min(1, (py - pinfo.dy) / Math.max(1, pinfo.dh)));
    game.onPointer(nx, ny, type);
    e.preventDefault();
  }

  // ---------- controller ----------
  function bindHold(el, key) {
    var down = function (e) { e.preventDefault(); inp[key] = true; el.classList.add("pressed"); };
    var up = function (e) { if (e.cancelable) e.preventDefault(); inp[key] = false; el.classList.remove("pressed"); };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointerleave", up);
    el.addEventListener("pointercancel", up);
  }
  function mkBtn(cls, text, key, label) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = cls;
    b.textContent = text;
    if (label) b.setAttribute("aria-label", label);
    bindHold(b, key);
    return b;
  }
  function buildPad(d) {
    if (!pad) return;
    pad.innerHTML = "";
    pad.className = "rc-pad rc-" + era + (expanded ? " is-expanded" : "");
    var head = document.createElement("div");
    head.className = "rc-pad-head";
    head.innerHTML = '<span class="rc-pad-name"></span>';
    head.querySelector(".rc-pad-name").textContent = con().name;
    var ex = document.createElement("button");
    ex.type = "button"; ex.className = "rc-mini"; ex.id = "rcPadExpand";
    ex.innerHTML = expanded ? "&#9974; Shrink" : "&#9974; Expand";
    ex.addEventListener("click", function () { setExpanded(!expanded); });
    var off = document.createElement("button");
    off.type = "button"; off.className = "rc-mini rc-off"; off.id = "rcPadOff";
    off.innerHTML = "&#9211; Turn off";
    off.addEventListener("click", function () { turnOff(); });
    var games = document.createElement("button");
    games.type = "button"; games.className = "rc-mini"; games.id = "rcPadGames";
    games.textContent = "Games";
    games.addEventListener("click", function () { stopGame(); phase = "pick"; def = null; renderPicker(); buildPad(null); drawIdle(); });
    head.appendChild(games); head.appendChild(ex); head.appendChild(off);
    pad.appendChild(head);

    var body = document.createElement("div");
    body.className = "rc-pad-body";
    pad.appendChild(body);
    if (!d) {
      var note = document.createElement("p");
      note.className = "rc-pad-note";
      note.textContent = "Choose a game on the TV.";
      body.appendChild(note);
      return;
    }
    if (d.controls === "rhythm") {
      var wrap = document.createElement("div");
      wrap.className = "rc-rhythm";
      var syms = ["◀", "▼", "▲", "▶"];
      for (var i = 0; i < 4; i++) wrap.appendChild(mkBtn("rc-rbtn rc-r" + i, syms[i], "r" + i, "Lane " + (i + 1)));
      body.appendChild(wrap);
      return;
    }
    function dpad(prefix) {
      var dp = document.createElement("div");
      dp.className = "rc-dpad";
      var slots = [null, ["▲", "Up"], null, ["◀", "Left"], ["▼", "Down"], ["▶", "Right"]];
      slots.forEach(function (s) {
        if (!s) { dp.appendChild(document.createElement("i")); return; }
        var key = prefix ? prefix + s[1] : s[1].toLowerCase();
        dp.appendChild(mkBtn("rc-dbtn", s[0], key, s[1]));
      });
      return dp;
    }
    function actions(prefix) {
      var ag = document.createElement("div");
      ag.className = "rc-actions";
      if (d.controls === "pointer") {
        var n = document.createElement("span");
        n.className = "rc-pad-note";
        n.textContent = "Tap the TV screen";
        ag.appendChild(n);
        return ag;
      }
      var la = d.id === "pinball-flux" ? "L FLIP" : A.actionLabel(d, "a");
      ag.appendChild(mkBtn("rc-abtn", la, prefix ? prefix + "A" : "a", la));
      if (d.controls === "dpad-ab" || d.controls === "fight" || d.id === "pinball-flux") {
        var lb = d.id === "pinball-flux" ? "R FLIP" : A.actionLabel(d, "b");
        ag.appendChild(mkBtn("rc-abtn alt", lb, prefix ? prefix + "B" : "b", lb));
      }
      return ag;
    }
    if (twoP) {
      var s1 = document.createElement("div"); s1.className = "rc-side";
      s1.innerHTML = '<span class="rc-tag">P1</span>';
      s1.appendChild(dpad("")); s1.appendChild(actions(""));
      var s2 = document.createElement("div"); s2.className = "rc-side";
      s2.innerHTML = '<span class="rc-tag">P2</span>';
      s2.appendChild(dpad("p2")); s2.appendChild(actions("p2"));
      body.appendChild(s1); body.appendChild(s2);
      body.classList.add("is-2p");
      return;
    }
    body.appendChild(dpad(""));
    body.appendChild(actions(""));
  }

  // ---------- expand / off ----------
  function setExpanded(on) {
    expanded = !!on;
    document.body.classList.toggle("room-game-expanded", expanded);
    if (pad) pad.classList.toggle("is-expanded", expanded);
    var e1 = $("rcExpand");
    if (e1) e1.innerHTML = expanded ? "&#9974; Shrink" : "&#9974; Expand";
    var e2 = $("rcPadExpand");
    if (e2) e2.innerHTML = expanded ? "&#9974; Shrink" : "&#9974; Expand";
    if (host().layout) host().layout();
    setTimeout(function () { if (game || active) present(); }, 60);
  }

  function turnOff() {
    stopGame();
    if (idleRaf) { cancelAnimationFrame(idleRaf); idleRaf = null; }
    active = false;
    phase = "pick";
    def = null;
    if (layer) layer.hidden = true;
    if (pad) pad.hidden = true;
    document.body.classList.remove("room-console-on");
    expanded = false;
    document.body.classList.remove("room-game-expanded");
    if (objBtn) objBtn.classList.remove("on");
    if (host().resumeTv) host().resumeTv();
    if (host().layout) host().layout();
  }

  // keyboard
  function onKey(e, isDown) {
    if (!active) return;
    if (isDown && e.key === "Escape") { if (expanded) setExpanded(false); else turnOff(); return; }
    if (!game) return;
    var k = e.key.toLowerCase();
    if (twoP) {
      if (k === "a") inp.left = isDown;
      if (k === "d") inp.right = isDown;
      if (k === "w") inp.up = isDown;
      if (k === "s") inp.down = isDown;
      if (k === "f" || k === " ") inp.a = isDown;
      if (k === "g") inp.b = isDown;
      if (e.key === "ArrowLeft") inp.p2Left = isDown;
      if (e.key === "ArrowRight") inp.p2Right = isDown;
      if (e.key === "ArrowUp") inp.p2Up = isDown;
      if (e.key === "ArrowDown") inp.p2Down = isDown;
      if (k === "k" || k === "enter") inp.p2A = isDown;
      if (k === "l") inp.p2B = isDown;
    } else {
      if (e.key === "ArrowLeft" || k === "a") inp.left = isDown;
      if (e.key === "ArrowRight" || k === "d") inp.right = isDown;
      if (e.key === "ArrowUp" || k === "w") inp.up = isDown;
      if (e.key === "ArrowDown" || k === "s") inp.down = isDown;
      if (k === " " || k === "z" || k === "f" || k === "enter") inp.a = isDown;
      if (k === "x" || k === "g" || k === "shift") inp.b = isDown;
      if (k === "d") inp.r0 = isDown;
      if (k === "f") inp.r1 = isDown;
      if (k === "j") inp.r2 = isDown;
      if (k === "k") inp.r3 = isDown;
    }
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].indexOf(e.key) >= 0) { e.preventDefault(); e.stopPropagation(); }
  }
  window.addEventListener("keydown", function (e) { onKey(e, true); }, true);
  window.addEventListener("keyup", function (e) { onKey(e, false); }, true);
  window.addEventListener("resize", function () { if (active) setTimeout(present, 80); });

  window.EV_ROOM_CONSOLE = {
    setEra: setEra,
    place: place,
    layout: layoutObject,
    open: openPicker,
    off: turnOff,
    isOn: function () { return active; },
    consoles: CONSOLES
  };
  if (host().ready) host().ready();
})();
