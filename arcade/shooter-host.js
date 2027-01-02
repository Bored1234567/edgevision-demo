/* Signal Breach — lazy loader & EdgeVision Arcade integration.
   Three.js is loaded ONLY when the player launches Signal Breach. */
(function (root) {
  "use strict";
  if (root.EV_SHOOTER) {
    if (root.EV_SHOOTER.register) root.EV_SHOOTER.register();
    return;
  }

  var STORE_KEY = "edgevision.signalbreach.v1";
  var enginePromise = null;
  var activeInstance = null;
  var currentOpts = null;
  var cssLoaded = false;

  function loadPrefs() {
    try {
      var d = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
      return {
        best: d && typeof d.best === "number" ? d.best : 0,
        sens: d && typeof d.sens === "number" ? d.sens : 1.0,
        aimAssist: d && typeof d.aimAssist === "boolean" ? d.aimAssist : true,
        difficulty: d && (d.difficulty === "easy" || d.difficulty === "normal" || d.difficulty === "hard") ? d.difficulty : null
      };
    } catch (e) { return { best: 0, sens: 1.0, aimAssist: true }; }
  }
  function savePrefs(patch) {
    var cur = Object.assign(loadPrefs(), patch || {});
    try { localStorage.setItem(STORE_KEY, JSON.stringify(cur)); } catch (e) {}
    return cur;
  }

  function ensureCss() {
    if (cssLoaded) return;
    cssLoaded = true;
    var link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "arcade/shooter/shooter.css?v=59";
    document.head.appendChild(link);
  }

  function track(ev, params) {
    try {
      if (root.EV_ANALYTICS && root.EV_ANALYTICS.track) root.EV_ANALYTICS.track(ev, params || {});
    } catch (e) {}
  }

  function ensureOverlay() {
    var el = document.getElementById("evShooterOverlay");
    if (el) return el;
    el = document.createElement("div");
    el.id = "evShooterOverlay";
    el.hidden = true;
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", "Signal Breach 3D FPS");
    el.innerHTML =
      '<div id="sbCanvasWrap" class="sb-canvas-wrap"></div>' +
      '<div id="sbVignette" class="sb-vignette"></div>' +
      '<div id="sbDmgArc" class="sb-dmg-arc"></div>' +
      '<div class="sb-hud-top">' +
        '<div class="sb-minimap-box"><canvas id="sbMinimap" width="128" height="128"></canvas></div>' +
        '<div class="sb-center-top">' +
          '<div id="sbCompass" class="sb-compass">N · 000°</div>' +
          '<div class="sb-stats-row">' +
            '<div class="sb-pill"><span>WAVE</span><b id="sbWave">1</b></div>' +
            '<div class="sb-pill"><span>SCORE</span><b id="sbScore">0</b></div>' +
            '<div class="sb-pill"><span>BOTS</span><b id="sbLeft">0</b></div>' +
          '</div>' +
        '</div>' +
        '<div class="sb-top-btns">' +
          '<button id="sbPauseBtn" class="sb-btn" type="button">Menu</button>' +
          '<button id="sbExitBtn" class="sb-btn exit" type="button">Exit</button>' +
        '</div>' +
      '</div>' +
      '<div id="sbCrosshair" class="sb-crosshair">' +
        '<div class="sb-ch-bar sb-ch-t"></div>' +
        '<div class="sb-ch-bar sb-ch-b"></div>' +
        '<div class="sb-ch-bar sb-ch-l"></div>' +
        '<div class="sb-ch-bar sb-ch-r"></div>' +
        '<div class="sb-ch-dot"></div>' +
      '</div>' +
      '<div id="sbHitmarker" class="sb-hitmarker"></div>' +
      '<div id="sbCallout" class="sb-callout"></div>' +
      '<div class="sb-hud-bot">' +
        '<div class="sb-hp-box">' +
          '<div class="sb-hp-head"><span>SHIELD / HP</span><span id="sbHpText">100</span></div>' +
          '<div class="sb-hp-bar"><div id="sbHpFill" class="sb-hp-fill"></div></div>' +
        '</div>' +
        '<div class="sb-wpn-box">' +
          '<div id="sbWpnName" class="sb-wpn-name">VX-47 PULSE RIFLE</div>' +
          '<div id="sbAmmo" class="sb-ammo-big">30 <small>/ 30</small></div>' +
          '<div id="sbUtilRow" class="sb-util-row">EMP [G]: 2 · MELEE [V] · [1-3] SWAP</div>' +
        '</div>' +
      '</div>' +
      '<div id="sbTouchLayer" class="sb-touch-layer" hidden>' +
        '<div id="sbJoyBase" class="sb-joy-base"><div id="sbJoyKnob" class="sb-joy-knob"></div></div>' +
        '<button id="sbBtnFire" class="sb-tbtn sb-tbtn-fire" type="button">FIRE</button>' +
        '<button id="sbBtnAds" class="sb-tbtn sb-tbtn-ads" type="button">ADS</button>' +
        '<button id="sbBtnJump" class="sb-tbtn sb-tbtn-jump" type="button">JMP</button>' +
        '<button id="sbBtnCrouch" class="sb-tbtn sb-tbtn-crouch" type="button">CRC</button>' +
        '<button id="sbBtnReload" class="sb-tbtn sb-tbtn-reload" type="button">RLD</button>' +
        '<button id="sbBtnSwap" class="sb-tbtn sb-tbtn-swap" type="button">SWP</button>' +
        '<button id="sbBtnEmp" class="sb-tbtn sb-tbtn-emp" type="button">EMP</button>' +
        '<button id="sbBtnMelee" class="sb-tbtn sb-tbtn-melee" type="button">MEL</button>' +
      '</div>' +
      '<div id="sbRotatePrompt" class="sb-rotate-prompt" hidden>' +
        '<div class="sb-rotate-icon">📱↻</div>' +
        '<h2>Rotate Your Phone</h2>' +
        '<p>Signal Breach plays in landscape mode for full dual-thumb FPS controls. Turn your device sideways to enter Studio Lot 99.</p>' +
        '<button id="sbRotateExit" class="sb-btn exit" type="button">Exit</button>' +
      '</div>' +
      '<div id="sbModal" class="sb-modal" hidden>' +
        '<div id="sbModalCard" class="sb-card"></div>' +
      '</div>';
    document.body.appendChild(el);
    return el;
  }

  function showModal(html) {
    var m = document.getElementById("sbModal");
    var c = document.getElementById("sbModalCard");
    if (!m || !c) return;
    c.innerHTML = html;
    m.hidden = false;
  }
  function hideModal() {
    var m = document.getElementById("sbModal");
    if (m) m.hidden = true;
  }

  function awardTickets(score) {
    var s = Math.max(0, Math.floor(score || 0));
    var prefs = loadPrefs();
    if (s > prefs.best) savePrefs({ best: s });
    if (currentOpts && typeof currentOpts.award === "function") {
      try { return currentOpts.award(s, "Signal Breach") || 0; } catch (e) {}
    }
    var A = root.EV_ARCADE;
    if (A && A.shared && A.saveShared) {
      try {
        var st = A.shared();
        if (st) {
          var tickets = Math.min(180, Math.max(8, Math.round(s * 0.004)));
          st.tickets = (st.tickets || 0) + tickets;
          st.lifetimeTickets = (st.lifetimeTickets || 0) + tickets;
          if (s > (st.highScores["signal-breach"] || 0)) st.highScores["signal-breach"] = s;
          if (st.playedGames && st.playedGames.indexOf("signal-breach") < 0) st.playedGames.push("signal-breach");
          A.saveShared();
          return tickets;
        }
      } catch (e) {}
    }
    return 0;
  }

  function loadEngine() {
    if (!enginePromise) enginePromise = import("./shooter/shooter-engine.mjs?v=59");
    return enginePromise;
  }

  function close() {
    if (document.pointerLockElement) {
      try { document.exitPointerLock(); } catch (e) {}
    }
    if (activeInstance) {
      try { activeInstance.destroy(); } catch (e) {}
      activeInstance = null;
    }
    var el = document.getElementById("evShooterOverlay");
    if (el) el.hidden = true;
    document.body.classList.remove("shooter-open");
    if (currentOpts && typeof currentOpts.onClose === "function") {
      try { currentOpts.onClose(); } catch (e) {}
    }
  }

  function open(opts) {
    currentOpts = opts || {};
    ensureCss();
    var ov = ensureOverlay();
    ov.hidden = false;
    document.body.classList.add("shooter-open");

    var exitBtn = document.getElementById("sbExitBtn");
    var rotExit = document.getElementById("sbRotateExit");
    if (exitBtn) exitBtn.onclick = close;
    if (rotExit) rotExit.onclick = close;

    showModal('<h2>Signal Breach</h2><p>Deploying into Studio Lot 99…</p>');
    track("arcade_game_start", { game_id: "signal-breach", game_source: (opts && opts.from) || "arcade", players: 1 });

    loadEngine().then(function (mod) {
      if (ov.hidden) return;
      if (activeInstance) {
        try { activeInstance.destroy(); } catch (e) {}
        activeInstance = null;
      }
      mod.mountShooter({
        overlay: ov,
        canvasWrap: document.getElementById("sbCanvasWrap"),
        showModal: showModal,
        hideModal: hideModal,
        loadPrefs: loadPrefs,
        savePrefs: savePrefs,
        onExit: close,
        onGameOver: function (finalScore) {
          var tickets = awardTickets(finalScore);
          track("arcade_game_end", {
            game_id: "signal-breach",
            game_source: (opts && opts.from) || "arcade",
            players: 1,
            end_reason: "defeated",
            score: Math.floor(finalScore || 0)
          });
          return tickets;
        }
      }).then(function (inst) {
        if (ov.hidden) { try { inst.destroy(); } catch (e) {} return; }
        activeInstance = inst;
      }).catch(function (err) {
        showModal(
          '<h2>WebGL Required</h2>' +
          '<p>Signal Breach needs WebGL 3D graphics to run on this device (' + String(err && err.message || err) + ').</p>' +
          '<div class="sb-card-actions"><button id="sbFallbackExit" class="sb-btn primary" type="button">Back to Arcade</button></div>'
        );
        var b = document.getElementById("sbFallbackExit");
        if (b) b.onclick = close;
      });
    }).catch(function (err) {
      showModal(
        '<h2>Could Not Load Signal Breach</h2>' +
        '<p>' + String(err && err.message || err) + '</p>' +
        '<div class="sb-card-actions"><button id="sbFallbackExit" class="sb-btn primary" type="button">Back to Arcade</button></div>'
      );
      var b = document.getElementById("sbFallbackExit");
      if (b) b.onclick = close;
    });
  }

  function registerWithArcade() {
    var G = root.EV_ARCADE_GAMES;
    if (!G || G.registry["signal-breach"]) return;
    G.register({
      id: "signal-breach",
      title: "Signal Breach",
      floor: "00s",
      category: "action",
      twoPlayer: false,
      kids: true,
      icon: "🎯",
      color: "#2be8ff",
      marquee: "linear-gradient(135deg,#0c2848,#2be8ff)",
      controls: "fps",
      hint: "3D Tactical FPS! Stop rogue broadcast robots in Studio Lot 99. WASD + Mouse / Dual-thumb touch.",
      ticketRate: 0.004,
      openCustom: open,
      closeCustom: close,
      create: function () {
        open({ from: "room" });
        return { width: 480, height: 360, update: function () {}, draw: function () {}, destroy: close };
      }
    });

    var ART = root.EV_ARCADE_ART;
    if (ART && ART.drawPreview) {
      var origDraw = ART.drawPreview;
      ART.drawPreview = function (ctx, id, t, W, H) {
        if (id !== "signal-breach") return origDraw.apply(this, arguments);
        W = W || 480; H = H || 360;
        ctx.save();
        ctx.setTransform(W / 480, 0, 0, H / 360, 0, 0);
        var g = ctx.createLinearGradient(0, 0, 0, 360);
        g.addColorStop(0, "#081428"); g.addColorStop(1, "#050712");
        ctx.fillStyle = g; ctx.fillRect(0, 0, 480, 360);

        // Perspective studio floor grid
        ctx.strokeStyle = "rgba(43,232,255,.22)";
        ctx.lineWidth = 1.5;
        for (var i = -4; i <= 4; i++) {
          ctx.beginPath(); ctx.moveTo(240 + i * 24, 190); ctx.lineTo(240 + i * 110, 360); ctx.stroke();
        }
        for (var y = 210; y < 360; y += 30) {
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(480, y); ctx.stroke();
        }

        // Rogue hover-drone silhouette
        var dx = 240 + Math.sin(t * 2.1) * 58;
        var dy = 148 + Math.cos(t * 3.0) * 14;
        ctx.fillStyle = "#1d2a44";
        ctx.strokeStyle = "#2be8ff";
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(dx, dy, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#ff3b5c";
        ctx.shadowColor = "#ff3b5c"; ctx.shadowBlur = 14;
        ctx.beginPath(); ctx.arc(dx, dy, 8, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;

        // Tactical reticle
        ctx.strokeStyle = "#38f2b0";
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(240, 170, 34, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(240, 124); ctx.lineTo(240, 146);
        ctx.moveTo(240, 194); ctx.lineTo(240, 216);
        ctx.moveTo(194, 170); ctx.lineTo(216, 170);
        ctx.moveTo(264, 170); ctx.lineTo(286, 170);
        ctx.stroke();

        // First-person rifle silhouette bottom-right
        ctx.fillStyle = "#1a2234";
        ctx.beginPath();
        ctx.moveTo(295, 360); ctx.lineTo(355, 255); ctx.lineTo(435, 275); ctx.lineTo(480, 360);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "#2be8ff"; ctx.lineWidth = 2; ctx.stroke();

        ctx.fillStyle = "#ffe37a";
        ctx.font = "900 26px monospace";
        ctx.textAlign = "center";
        ctx.fillText("SIGNAL BREACH", 240, 42);
        ctx.restore();
      };
    }
  }

  function checkDeepLink() {
    try {
      var sp = new URLSearchParams(location.search);
      var pl = (sp.get("play") || "").toLowerCase();
      if (pl === "signal-breach" || pl === "shooter" || pl === "fps") {
        setTimeout(function () { open({ from: "deeplink" }); }, 250);
      }
    } catch (e) {}
  }

  root.EV_SHOOTER = {
    open: open,
    close: close,
    instance: function () { return activeInstance; },
    register: registerWithArcade
  };

  registerWithArcade();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { registerWithArcade(); checkDeepLink(); });
  } else {
    checkDeepLink();
  }
})(window);
