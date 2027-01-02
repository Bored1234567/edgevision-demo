/* Channel 99 Pinball — lazy loader & EdgeVision Arcade integration.
   Three.js and Rapier3D-compat WASM are loaded ONLY when the player opens Pinball. */
(function (root) {
  "use strict";
  if (root.EV_PINBALL) { if (root.EV_PINBALL.register) root.EV_PINBALL.register(); return; }

  var STORE_KEY = "edgevision.pinball.v1";
  var enginePromise = null;
  var activeInstance = null;
  var currentOpts = null;
  var cssLoaded = false;

  function loadBest() {
    try {
      var d = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
      return d && typeof d.best === "number" ? d.best : 0;
    } catch (e) { return 0; }
  }
  function saveBest(score) {
    var best = Math.max(loadBest(), Math.floor(score || 0));
    try { localStorage.setItem(STORE_KEY, JSON.stringify({ best: best })); } catch (e) {}
    return best;
  }

  function ensureCss() {
    if (cssLoaded) return;
    cssLoaded = true;
    var link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "arcade/pinball/pinball.css?v=59";
    document.head.appendChild(link);
  }

  function track(ev, params) {
    try {
      if (root.EV_ANALYTICS && root.EV_ANALYTICS.track) root.EV_ANALYTICS.track(ev, params || {});
    } catch (e) {}
  }

  function ensureOverlay() {
    var el = document.getElementById("evPinballOverlay");
    if (el) return el;
    el = document.createElement("div");
    el.id = "evPinballOverlay";
    el.hidden = true;
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", "Channel 99 Pinball");
    el.innerHTML =
      '<div class="pb-top">' +
        '<div class="pb-brand">CH<span>99</span></div>' +
        '<div class="pb-hud">' +
          '<div class="pb-stat"><small>Score</small><b id="pbScore">0</b></div>' +
          '<div class="pb-stat"><small>Ball</small><b id="pbBall">1/3</b></div>' +
          '<div class="pb-stat"><small>Mult</small><b id="pbMult">1X</b></div>' +
          '<div class="pb-stat pb-hide-sm"><small>Best</small><b id="pbBest">0</b></div>' +
        '</div>' +
        '<button id="pbNudgeBtn" class="pb-btn pb-nudge-top" type="button" title="Nudge table (W / Up)">Nudge</button>' +
        '<button id="pbSoundBtn" class="pb-btn" type="button" aria-label="Toggle sound">SFX</button>' +
        '<button id="pbHelpBtn" class="pb-btn" type="button">Help</button>' +
        '<button id="pbExitBtn" class="pb-btn exit" type="button">Exit</button>' +
      '</div>' +
      '<div class="pb-stage">' +
        '<div id="pbCanvasWrap" class="pb-canvas-wrap"></div>' +
        '<div id="pbCallout" class="pb-callout"></div>' +
        '<div id="pbPlungerPad" class="pb-plunger-pad" hidden>' +
          '<div class="pb-plunger-lbl">PULL<br>LAUNCH</div>' +
          '<div class="pb-plunger-track"><div id="pbPlungerFill" class="pb-plunger-fill"></div></div>' +
          '<div class="pb-plunger-lbl">HOLD</div>' +
        '</div>' +
        '<div id="pbDanger" class="pb-danger" aria-label="Tilt danger meter"><span>DANGER</span><div class="pb-danger-track"><div id="pbDangerFill" class="pb-danger-fill"></div></div></div>' +
        '<div class="pb-nudge-pad" aria-label="Nudge controls">' +
          '<button id="pbNudgeL" class="pb-nudge-b" type="button" aria-label="Nudge left">◀</button>' +
          '<button id="pbNudgeUp" class="pb-nudge-b pb-nudge-up" type="button" aria-label="Nudge up">NUDGE</button>' +
          '<button id="pbNudgeR" class="pb-nudge-b" type="button" aria-label="Nudge right">▶</button>' +
        '</div>' +
        '<div class="pb-touch-hints">' +
          '<span>Tap Left = L Flipper</span>' +
          '<span>Tap Right = R Flipper</span>' +
        '</div>' +
        '<div id="pbModal" class="pb-modal" hidden>' +
          '<div id="pbModalCard" class="pb-card"></div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(el);
    return el;
  }

  function showModal(html) {
    var m = document.getElementById("pbModal");
    var c = document.getElementById("pbModalCard");
    if (!m || !c) return;
    c.innerHTML = html;
    m.hidden = false;
  }
  function hideModal() {
    var m = document.getElementById("pbModal");
    if (m) m.hidden = true;
  }

  function awardTickets(score) {
    var s = Math.max(0, Math.floor(score || 0));
    saveBest(s);
    if (currentOpts && typeof currentOpts.award === "function") {
      try { return currentOpts.award(s, "Channel 99 Pinball") || 0; } catch (e) {}
    }
    var A = root.EV_ARCADE;
    if (A && A.shared && A.saveShared) {
      try {
        var st = A.shared();
        if (st) {
          var tickets = Math.min(150, Math.max(5, Math.round(s * 0.002)));
          st.tickets = (st.tickets || 0) + tickets;
          st.lifetimeTickets = (st.lifetimeTickets || 0) + tickets;
          if (s > (st.highScores["pinball"] || 0)) st.highScores["pinball"] = s;
          if (st.playedGames && st.playedGames.indexOf("pinball") < 0) st.playedGames.push("pinball");
          A.saveShared();
          return tickets;
        }
      } catch (e) {}
    }
    return 0;
  }

  function loadEngine() {
    if (!enginePromise) {
      enginePromise = import("./pinball/pinball-engine.mjs?v=59");
    }
    return enginePromise;
  }

  function close() {
    if (activeInstance) {
      try { activeInstance.destroy(); } catch (e) {}
      activeInstance = null;
    }
    var el = document.getElementById("evPinballOverlay");
    if (el) el.hidden = true;
    document.body.classList.remove("pinball-open");
    if (currentOpts && typeof currentOpts.onClose === "function") {
      try { currentOpts.onClose(); } catch (e) {}
    }
  }

  function open(opts) {
    currentOpts = opts || {};
    ensureCss();
    var ov = ensureOverlay();
    ov.hidden = false;
    document.body.classList.add("pinball-open");

    var bestEl = document.getElementById("pbBest");
    if (bestEl) bestEl.textContent = loadBest().toLocaleString();

    var exitBtn = document.getElementById("pbExitBtn");
    if (exitBtn) exitBtn.onclick = close;

    showModal('<h2>Channel 99 Pinball</h2><p>Warming up the 3D physics engine &amp; CRT backglass…</p>');
    track("arcade_game_start", { game_id: "pinball", game_source: (opts && opts.from) || "arcade", players: 1 });

    loadEngine().then(function (mod) {
      if (ov.hidden) return;
      if (activeInstance) {
        try { activeInstance.destroy(); } catch (e) {}
        activeInstance = null;
      }
      mod.mountPinball({
        overlay: ov,
        canvasWrap: document.getElementById("pbCanvasWrap"),
        showModal: showModal,
        hideModal: hideModal,
        loadBest: loadBest,
        saveBest: saveBest,
        onExit: close,
        onGameOver: function (finalScore) {
          var tickets = awardTickets(finalScore);
          track("arcade_game_end", {
            game_id: "pinball",
            game_source: (opts && opts.from) || "arcade",
            players: 1,
            end_reason: "ball_drain",
            score: Math.floor(finalScore || 0)
          });
          return tickets;
        }
      }).then(function (inst) {
        if (ov.hidden) {
          try { inst.destroy(); } catch (e) {}
          return;
        }
        activeInstance = inst;
      }).catch(function (err) {
        showModal(
          '<h2>WebGL Required</h2>' +
          '<p>Channel 99 Pinball needs WebGL 3D graphics to run on this device (' + String(err && err.message || err) + ').</p>' +
          '<div class="pb-card-actions"><button id="pbFallbackExit" class="pb-btn primary" type="button">Back to Arcade</button></div>'
        );
        var b = document.getElementById("pbFallbackExit");
        if (b) b.onclick = close;
      });
    }).catch(function (err) {
      showModal(
        '<h2>Could Not Load Pinball</h2>' +
        '<p>' + String(err && err.message || err) + '</p>' +
        '<div class="pb-card-actions"><button id="pbFallbackExit" class="pb-btn primary" type="button">Back to Arcade</button></div>'
      );
      var b = document.getElementById("pbFallbackExit");
      if (b) b.onclick = close;
    });
  }

  function registerWithArcade() {
    var G = root.EV_ARCADE_GAMES;
    if (!G || G.registry["pinball"]) return;
    G.register({
      id: "pinball",
      title: "Channel 99 Pinball",
      floor: "80s",
      category: "action",
      twoPlayer: false,
      kids: true,
      icon: "🪩",
      color: "#2be8ff",
      marquee: "linear-gradient(135deg,#ff3fa4,#2be8ff)",
      controls: "flippers",
      hint: "3D physics pinball! Tap left/right halves or arrow keys for flippers, pull plunger to launch.",
      ticketRate: 0.002,
      openCustom: open,
      closeCustom: close,
      create: function () {
        open({ from: "room" });
        return { width: 480, height: 360, update: function () {}, draw: function () {}, destroy: close };
      }
    });

    // Animated retro-TV 3D pinball cabinet preview art
    var ART = root.EV_ARCADE_ART;
    if (ART && ART.drawPreview) {
      var origDraw = ART.drawPreview;
      ART.drawPreview = function (ctx, id, t, W, H) {
        if (id !== "pinball") return origDraw.apply(this, arguments);
        W = W || 480; H = H || 360;
        ctx.save();
        ctx.setTransform(W / 480, 0, 0, H / 360, 0, 0);
        var g = ctx.createLinearGradient(0, 0, 0, 360);
        g.addColorStop(0, "#1d0936"); g.addColorStop(1, "#090414");
        ctx.fillStyle = g; ctx.fillRect(0, 0, 480, 360);

        // Playfield trapezoid perspective
        ctx.fillStyle = "#16102d";
        ctx.strokeStyle = "#2be8ff";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(125, 36); ctx.lineTo(355, 36);
        ctx.lineTo(405, 336); ctx.lineTo(75, 336);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        // Retro TV color-bar stripes
        var cols = ["#ff3fa4", "#ffcf56", "#2be8ff", "#38f2b0"];
        for (var i = 0; i < 4; i++) {
          ctx.fillStyle = cols[i];
          ctx.globalAlpha = 0.22;
          ctx.fillRect(150 + i * 45, 50, 38, 120);
        }
        ctx.globalAlpha = 1;

        // 3 Pop bumpers pulsing
        var bumps = [[240, 108, "#ff3fa4"], [185, 160, "#2be8ff"], [295, 160, "#ffcf56"]];
        for (var b = 0; b < bumps.length; b++) {
          var pulse = 1 + Math.sin(t * 4 + b * 2) * 0.1;
          ctx.save();
          ctx.translate(bumps[b][0], bumps[b][1]);
          ctx.scale(pulse, pulse);
          ctx.shadowColor = bumps[b][2]; ctx.shadowBlur = 16;
          ctx.fillStyle = bumps[b][2];
          ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = "#130924";
          ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }

        // Flippers
        var lf = Math.sin(t * 5) > 0.65 ? -0.35 : 0.28;
        var rf = Math.sin(t * 5 + 2.2) > 0.65 ? 0.35 : -0.28;
        ctx.lineCap = "round"; ctx.lineWidth = 12; ctx.strokeStyle = "#ffe37a";
        ctx.beginPath(); ctx.moveTo(150, 290); ctx.lineTo(150 + Math.cos(lf) * 68, 290 + Math.sin(lf) * 68); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(330, 290); ctx.lineTo(330 - Math.cos(rf) * 68, 290 - Math.sin(rf) * 68); ctx.stroke();

        // Gleaming chrome steel ball
        var bx = 240 + Math.sin(t * 3.1) * 70;
        var by = 215 + Math.cos(t * 2.4) * 42;
        var bg = ctx.createRadialGradient(bx - 4, by - 4, 2, bx, by, 13);
        bg.addColorStop(0, "#ffffff"); bg.addColorStop(0.5, "#b8d6f0"); bg.addColorStop(1, "#3b4c6b");
        ctx.fillStyle = bg;
        ctx.beginPath(); ctx.arc(bx, by, 12, 0, Math.PI * 2); ctx.fill();

        // Title badge
        ctx.fillStyle = "#fff5d6";
        ctx.font = "900 22px monospace";
        ctx.textAlign = "center";
        ctx.fillText("CHANNEL 99", 240, 28);
        ctx.restore();
      };
    }
  }

  function checkDeepLink() {
    try {
      var sp = new URLSearchParams(location.search);
      var pl = (sp.get("play") || "").toLowerCase();
      if (pl === "pinball" || pl === "channel-99") {
        setTimeout(function () { open({ from: "deeplink" }); }, 250);
      }
    } catch (e) {}
  }

  root.EV_PINBALL = {
    open: open,
    close: close,
    instance: function () { return activeInstance; },
    best: loadBest,
    register: registerWithArcade
  };

  registerWithArcade();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { registerWithArcade(); checkDeepLink(); });
  } else {
    checkDeepLink();
  }
})(window);
