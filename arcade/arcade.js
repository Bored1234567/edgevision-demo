/* EdgeVision Arcade — Floor, Cabinets, Prize Shop, Daily, Tournaments, Owner & Branded Builder, Jukebox */
(function () {
  "use strict";

  var G = window.EV_ARCADE_GAMES;
  if (!G || window.EV_ARCADE) return;
  var REG = G.registry;
  var SFX = G.SFX;

  var STORE_KEY = "edgevision_arcade_v1";
  var DB_NAME = "edgevision_arcade_db";

  var CAB_COLORS = [
    { id: "classic", name: "Classic Midnight", price: 0, cab: "#1b1528", trim: "#ff3fa4" },
    { id: "cyber", name: "Cyber Cyan", price: 80, cab: "#0d1f30", trim: "#2be8ff" },
    { id: "gold", name: "Gold Chrome", price: 160, cab: "#2b210c", trim: "#ffcf56" },
    { id: "wood", name: "Retro Woodgrain", price: 120, cab: "#2d1a0f", trim: "#d48844" },
    { id: "mint", name: "Mint Wave", price: 140, cab: "#0d2620", trim: "#38f2b0" },
    { id: "crimson", name: "Turbo Crimson", price: 200, cab: "#2b0d17", trim: "#ff4757" }
  ];

  var DECORATIONS = [
    { id: "disco", name: "Ceiling Disco Ball", price: 100, icon: "🪩", cls: "disco" },
    { id: "palms", name: "Neon Palm Trees", price: 120, icon: "🌴", cls: "palm" },
    { id: "trophy", name: "Champion Trophy Shelf", price: 150, icon: "🏆", cls: "trophy" },
    { id: "stars", name: "Retro Star Banner", price: 90, icon: "✨", cls: "stars" }
  ];

  var BADGE_DEFS = [
    { id: "first-play", name: "First Quarter", desc: "Play your first arcade game.", icon: "🪙" },
    { id: "tickets-200", name: "Ticket Collector", desc: "Earn 200 lifetime tickets.", icon: "🎟️" },
    { id: "tickets-1000", name: "High Roller", desc: "Earn 1,000 lifetime tickets.", icon: "👑" },
    { id: "streak-3", name: "3-Day Regular", desc: "Play 3 days in a row.", icon: "🔥" },
    { id: "streak-7", name: "Arcade Legend", desc: "Play 7 days in a row.", icon: "⚡" },
    { id: "daily-done", name: "Daily Contender", desc: "Complete a Daily Challenge.", icon: "📅" },
    { id: "tourney-done", name: "Tournament Entry", desc: "Post a Weekend Tournament run.", icon: "🏆" },
    { id: "explorer", name: "Floor Explorer", desc: "Play games on 1980s, 1990s, and 2000s floors.", icon: "🗺️" },
    { id: "prize-buyer", name: "Prize Counter VIP", desc: "Redeem your first item in the Prize Shop.", icon: "🎁" },
    { id: "two-player", name: "Couch Co-Op", desc: "Start a 2-Player same-screen match.", icon: "🤝" },
    { id: "claw-win", name: "Claw Master", desc: "Score 300+ on Cyber Claw.", icon: "🧸" },
    { id: "owner", name: "Arcade Boss", desc: "Customize your own arcade floor.", icon: "🏗️" }
  ];

  var FLOORS = {
    "80s": { id: "80s", label: "1980s Neon", bg: "assets/arcade-1980s.webp", accent: "#ff3fa4", accent2: "#2be8ff", games: ["one-cards", "pinball", "star-viper", "meteor-drift", "neon-chomp", "brick-breaker", "coil-courier", "ribbit-run", "echo-orbs", "cactus-standoff", "claw-machine", "skee-ball", "basketball"] },
    "90s": { id: "90s", label: "1990s Mall", bg: "assets/arcade-1990s.webp", accent: "#ff9f1a", accent2: "#38f2b0", games: ["pinball", "turbo-brawl", "highway-rush", "pixel-hopper", "block-drop", "orbit-pop", "critter-bonk", "sky-stack", "crate-crew", "bramblewood-run", "lanternwatch", "twin-sparks", "claw-machine", "skee-ball", "basketball"] },
    "00s": { id: "00s", label: "2000s Cyber", bg: "assets/arcade-2000s.webp", accent: "#2be8ff", accent2: "#ff7f32", games: ["signal-breach", "beat-pulse", "hyper-kart", "laser-range", "air-hockey", "comet-slicer", "moon-dock", "putt-pocket", "skyline-dash", "lantern-survivors", "ricochet-lab", "groove-circuit", "emberdeep-delve", "neon-drift-circuit", "starlit-deck", "claw-machine", "skee-ball", "basketball"] },
    "owner": { id: "owner", label: "My Arcade", bg: "assets/arcade-1990s.webp", accent: "#ffb547", accent2: "#2be8ff", games: [] }
  };

  function defaultState() {
    return {
      v: 1,
      tickets: 50,
      lifetimeTickets: 50,
      highScores: {},
      playedGames: [],
      playedFloors: [],
      unlockedColors: ["classic"],
      activeColor: "classic",
      unlockedDecor: [],
      activeDecor: [],
      bonusUnlocked: false,
      nameplateUnlocked: false,
      nameplateText: "",
      nickname: "Player 1",
      streak: 0,
      lastPlayDate: "",
      badges: [],
      dailyDone: {},
      tourneyScores: {},
      owner: {
        name: "My Retro Arcade",
        tagline: "Custom Floor",
        theme: "90s",
        payout: 1.0,
        cabinets: ["star-viper", "turbo-brawl", "hyper-kart", "beat-pulse", "claw-machine", "basketball"],
        brandMode: false,
        accent: "#ffb547",
        accent2: "#2be8ff",
        logoUrl: "",
        logoDataUrl: ""
      }
    };
  }

  var state = defaultState();
  var sharedOwnerFloor = null;
  var currentFloor = "90s";
  var isOpen = false;

  // ---------- Persistence (IndexedDB + localStorage mirror) ----------
  function openArcDb() {
    return new Promise(function (resolve) {
      if (!window.indexedDB) return resolve(null);
      try {
        var req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = function () { req.result.createObjectStore("kv"); };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
      } catch (e) { resolve(null); }
    });
  }

  function loadArcadeState() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          state = Object.assign(defaultState(), parsed);
          state.owner = Object.assign(defaultState().owner, parsed.owner || {});
        }
      }
    } catch (e) {}
    return openArcDb().then(function (db) {
      if (!db) return;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction("kv", "readonly");
          var req = tx.objectStore("kv").get(STORE_KEY);
          req.onsuccess = function () {
            if (req.result && typeof req.result === "object") {
              var merged = Object.assign(defaultState(), req.result);
              merged.owner = Object.assign(defaultState().owner, req.result.owner || {});
              if ((merged.lifetimeTickets || 0) >= (state.lifetimeTickets || 0)) state = merged;
            }
            resolve();
          };
          req.onerror = function () { resolve(); };
        } catch (e) { resolve(); }
      });
    });
  }

  function saveArcadeState() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
    openArcDb().then(function (db) {
      if (!db) return;
      try {
        var tx = db.transaction("kv", "readwrite");
        tx.objectStore("kv").put(state, STORE_KEY);
      } catch (e) {}
    });
  }

  // ---------- Calendar Helpers (Seasons, Floor Events, Daily, Weekend Tourney) ----------
  function todayKey() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function getSeasonInfo() {
    var m = new Date().getMonth(); // 0..11
    if (m === 11 || m === 0 || m === 1) return { id: "winter", name: "Winter Frost", icon: "❄️", fx: "snow", cls: "event-frost" };
    if (m >= 2 && m <= 4) return { id: "spring", name: "Spring Neon Bloom", icon: "🌸", fx: "petals", cls: "" };
    if (m >= 5 && m <= 7) return { id: "summer", name: "Summer Arcade Bash", icon: "☀️", fx: "sparkles", cls: "" };
    return { id: "fall", name: "Autumn Blacklight", icon: "🎃", fx: "sparks", cls: "event-blacklight" };
  }

  function getFloorEvent() {
    var dow = new Date().getDay();
    var events = [
      { floor: "90s", name: "Sunday Mall Marathon (+25% Tickets)", cls: "" },
      { floor: "80s", name: "80s High-Score Night (+25% Tickets)", cls: "" },
      { floor: "00s", name: "Cyber Rhythm Tuesday (+25% Tickets)", cls: "" },
      { floor: "90s", name: "90s Blacklight Jam (+25% Tickets)", cls: "event-blacklight" },
      { floor: "80s", name: "Neon Throwback Thursday (+25% Tickets)", cls: "" },
      { floor: "00s", name: "Friday Kart & Laser Rush (+25% Tickets)", cls: "" },
      { floor: "90s", name: "Saturday Arcade Fest (+25% Tickets)", cls: "" }
    ];
    return events[dow];
  }

  function getDailyChallenge() {
    var key = todayKey();
    var seed = G.hashSeed("ev-daily-" + key);
    var pool = Object.keys(REG).filter(function (id) { return !REG[id].unlockable && !REG[id].openCustom; });
    var slot = seed % (pool.length + 1);
    if (slot === pool.length) {
      return { key: key, seed: seed, gameId: "chess", chess: true, game: { id: "chess", title: "Daily Chess Puzzle", icon: "♟️" } };
    }
    var gameId = pool[slot];
    return { key: key, seed: seed, gameId: gameId, game: REG[gameId] };
  }

  function getTournamentInfo() {
    var d = new Date();
    var day = d.getDay(); // 0=Sun, 6=Sat
    var isWeekend = (day === 0 || day === 6);
    var startOfYear = new Date(d.getFullYear(), 0, 1);
    var weekNum = Math.ceil((((d - startOfYear) / 86400000) + startOfYear.getDay() + 1) / 7);
    var weekKey = d.getFullYear() + "-W" + String(weekNum).padStart(2, "0");
    var seed = G.hashSeed("ev-tourney-" + weekKey);
    var pool = ["star-viper", "meteor-drift", "neon-chomp", "highway-rush", "pixel-hopper", "beat-pulse", "hyper-kart", "laser-range", "skee-ball", "basketball"];
    var gameId = pool[seed % pool.length];
    return { weekKey: weekKey, seed: seed, gameId: gameId, game: REG[gameId], isWeekend: isWeekend };
  }

  // ---------- Badges & Streaks ----------
  function unlockBadge(id) {
    if (state.badges.indexOf(id) >= 0) return;
    state.badges.push(id);
    var def = BADGE_DEFS.find(function (b) { return b.id === id; });
    if (def) showToast("Badge Unlocked: " + def.icon + " " + def.name);
  }

  function updateStreak() {
    var today = todayKey();
    if (state.lastPlayDate === today) return;
    var y = new Date();
    y.setDate(y.getDate() - 1);
    var yKey = y.getFullYear() + "-" + String(y.getMonth() + 1).padStart(2, "0") + "-" + String(y.getDate()).padStart(2, "0");
    state.streak = (state.lastPlayDate === yKey) ? (state.streak + 1) : 1;
    state.lastPlayDate = today;
    if (state.streak >= 3) unlockBadge("streak-3");
    if (state.streak >= 7) unlockBadge("streak-7");
  }

  // ---------- URL Encode/Decode Helpers ----------
  function b64uEncode(obj) {
    var json = JSON.stringify(obj);
    var bytes = new TextEncoder().encode(json);
    var bin = "";
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).split("+").join("-").split("/").join("_").replace(/=+$/, "");
  }
  function b64uDecode(str) {
    var b64 = str.replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  // ---------- Jukebox & Synthesized Arcade Ambience ----------
  var jukeboxAudio = null;
  var jukeboxPlaying = false;
  var jukeboxStationIdx = 0;
  var ambienceOn = false;
  var ambienceTimer = null;

  function getJukeboxStations(floorId) {
    var era = (floorId === "80s" || floorId === "90s" || floorId === "00s") ? floorId : (state.owner.theme || "90s");
    var evStations = window.EV && window.EV.radioStations && window.EV.radioStations[era];
    if (evStations && evStations.length) return evStations;
    return [
      { name: "Heart 90s", credit: "Heart 90s", tracks: ["https://media-ssl.musicradio.com/Heart90sMP3"] }
    ];
  }

  function startJukebox(idx) {
    var list = getJukeboxStations(currentFloor);
    if (typeof idx === "number") jukeboxStationIdx = idx;
    if (jukeboxStationIdx >= list.length) jukeboxStationIdx = 0;
    var st = list[jukeboxStationIdx];
    if (!jukeboxAudio) {
      jukeboxAudio = new Audio();
      jukeboxAudio.preload = "none";
      jukeboxAudio.volume = 0.55;
    }
    jukeboxAudio.src = st.tracks[0];
    jukeboxPlaying = true;
    var p = jukeboxAudio.play();
    if (p && p.catch) p.catch(function () {});
    updateJukeboxBtn();
  }

  function stopJukebox() {
    jukeboxPlaying = false;
    if (jukeboxAudio) { try { jukeboxAudio.pause(); } catch (e) {} }
    updateJukeboxBtn();
  }

  function setAmbience(on) {
    ambienceOn = !!on;
    if (ambienceTimer) { clearInterval(ambienceTimer); ambienceTimer = null; }
    if (ambienceOn) {
      SFX.getCtx();
      ambienceTimer = setInterval(function () {
        if (!isOpen || !ambienceOn) return;
        try {
          var ctx = SFX.getCtx();
          if (!ctx) return;
          var o = ctx.createOscillator();
          var g = ctx.createGain();
          var freqs = [220, 330, 440, 587, 660, 880];
          o.type = "triangle";
          o.frequency.value = freqs[Math.floor(Math.random() * freqs.length)];
          g.gain.setValueAtTime(0.015, ctx.currentTime);
          g.gain.exponentialRampToValueAtTime(0.0005, ctx.currentTime + 0.14);
          o.connect(g); g.connect(ctx.destination);
          o.start(); o.stop(ctx.currentTime + 0.14);
        } catch (e) {}
      }, 1400);
    }
    updateJukeboxBtn();
  }

  function updateJukeboxBtn() {
    var b = document.getElementById("arcBtnJukebox");
    if (!b) return;
    var anyOn = jukeboxPlaying || ambienceOn || SFX.isEnabled();
    b.textContent = anyOn ? "🔊 Sound" : "🔇 Sound";
    b.classList.toggle("cyan", anyOn);
  }

  // ---------- DOM Construction ----------
  var root = null;
  var toastTimer = null;
  function showToast(msg) {
    var t = document.getElementById("arcToast");
    if (!t) return;
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2800);
  }

  function buildDOM() {
    if (root) return;
    root = document.createElement("div");
    root.id = "arcadeRoot";
    root.className = "ev-arcade-root";
    root.hidden = true;
    root.innerHTML =
      '<div class="arc-topbar">' +
        '<div class="arc-brand"><span class="arc-brand-dot"></span>EDGE<span>ARCADE</span></div>' +
        '<div class="arc-floors" id="arcFloorTabs" role="tablist" aria-label="Arcade Floors">' +
          '<button type="button" class="arc-pill" data-floor="80s">1980s</button>' +
          '<button type="button" class="arc-pill" data-floor="90s">1990s</button>' +
          '<button type="button" class="arc-pill" data-floor="00s">2000s</button>' +
          '<button type="button" class="arc-pill" data-floor="owner">My Arcade</button>' +
        '</div>' +
        '<div class="arc-hud-tools">' +
          '<button type="button" class="arc-ticket-chip" id="arcBtnShop" title="Prize Shop" aria-label="Prize Shop"><span class="arc-tic-ico" aria-hidden="true">🎟️</span><span id="arcTicketCount">0</span><span class="arc-shop-word">Prize Shop</span></button>' +
                  '<button type="button" class="arc-pill" id="arcBtnBadges" title="Badges &amp; Streak" aria-label="Badges and streak">🏅 <span class="arc-badge-word">Badges</span> <span class="arc-streak-pill"><span id="arcStreakCount">0</span>d</span></button>' +
          '<button type="button" class="arc-pill" id="arcBtnFinder">🔍 Finder</button>' +
          '<button type="button" class="arc-pill gold" id="arcBtnDaily">📅 Daily</button>' +
          '<button type="button" class="arc-pill" id="arcBtnTourney">🏆 Tourney</button>' +
          '<button type="button" class="arc-pill" id="arcBtnJukebox">🔇 Sound</button>' +
          '<button type="button" class="arc-pill" id="arcBtnBuilder">🏗️ Build</button>' +
          '<button type="button" class="arc-pill exit" id="arcBtnExit">✕ Back to TV</button>' +
        '</div>' +
      '</div>' +
      '<div class="arc-floor-wrap" id="arcFloorWrap">' +
        '<img class="arc-floor-bg" id="arcFloorBg" alt="Arcade floor background">' +
        '<div class="arc-floor-vignette"></div>' +
        '<div class="arc-decor-layer" id="arcDecorLayer"></div>' +
        '<canvas class="arc-fx-canvas" id="arcFxCanvas"></canvas>' +
        '<canvas class="arc-visitors-canvas" id="arcVisitorsCanvas"></canvas>' +
        '<div class="arc-floor-banner">' +
          '<div class="arc-floor-title-box">' +
            '<img class="arc-brand-logo-img" id="arcBrandLogo" hidden alt="Floor logo">' +
            '<div><div class="arc-floor-title" id="arcFloorTitle">1990s Mall Arcade</div><div class="arc-floor-sub" id="arcFloorSub">Tap any cabinet to walk up and play</div></div>' +
          '</div>' +
          '<div class="arc-event-tag" id="arcEventTag"></div>' +
        '</div>' +
        '<div class="arc-cabinet-row" id="arcCabinetRow" aria-label="Arcade cabinets"></div>' +
        '<button type="button" class="arc-swipe-hint" id="arcSwipeHint" hidden>Swipe for more cabinets <span aria-hidden="true">›</span></button>' +
      '</div>' +
      '<div class="arc-play-view" id="arcPlayView" hidden>' +
        '<div class="arc-play-head">' +
          '<button type="button" class="arc-pill" id="arcPlayBack">← Floor</button>' +
          '<span class="arc-play-title" id="arcPlayTitle">Game</span>' +
          '<button type="button" class="arc-pill" id="arcPlayReset" aria-label="Reset game">&#8635; Reset</button><button type="button" class="arc-pill" id="arcPlayFull">⛶ Full</button>' +
          '<button type="button" class="arc-pill" id="arcPlayPause" aria-label="Pause game">&#10074;&#10074; Pause</button>' +
          '<button type="button" class="arc-pill" id="arcPlaySfx">🔇 SFX</button>' +
          '<div class="arc-play-stats"><span id="arcPlayScore">Score: 0</span><span id="arcPlayExtra"></span></div>' +
        '</div>' +
        '<div class="arc-mode-banner" id="arcModeBanner" hidden></div>' +
        '<div class="arc-cab-shell" id="arcCabShell">' +
          '<div class="arc-nameplate" id="arcNameplate" hidden></div>' +
          '<div class="arc-canvas-wrap">' +
            '<canvas class="arc-game-canvas" id="arcGameCanvas" width="480" height="360"></canvas>' +
            '<div class="arc-screen-overlay" id="arcScreenOverlay">' +
              '<div class="arc-ov-title" id="arcOvTitle">Ready</div>' +
              '<div class="arc-ov-score" id="arcOvScore" hidden></div>' +
              '<div class="arc-ov-sub" id="arcOvSub"></div>' +
              '<div class="arc-ov-actions" id="arcOvActions"></div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="arc-controls" id="arcControls"></div>' +
        '<div class="arc-kb-hint" id="arcKbHint"></div>' +
      '</div>' +
      '<div class="arc-modal-backdrop" id="arcModalBackdrop" hidden>' +
        '<div class="arc-modal" role="dialog" aria-modal="true">' +
          '<div class="arc-modal-head"><h2 id="arcModalTitle">Modal</h2><button type="button" class="arc-pill" id="arcModalClose">✕</button></div>' +
          '<div class="arc-modal-body" id="arcModalBody"></div>' +
        '</div>' +
      '</div>' +
      '<div class="arc-toast" id="arcToast" hidden></div>';
    document.body.appendChild(root);

    // Wire top buttons
    root.querySelectorAll("#arcFloorTabs button").forEach(function (btn) {
      btn.addEventListener("click", function () {
        sharedOwnerFloor = null;
        switchFloor(btn.getAttribute("data-floor"));
      });
    });
    document.getElementById("arcBtnShop").addEventListener("click", openPrizeShop);
    document.getElementById("arcBtnFinder").addEventListener("click", openFinder);
    document.getElementById("arcBtnDaily").addEventListener("click", openDailyModal);
    document.getElementById("arcBtnTourney").addEventListener("click", openTourneyModal);
    document.getElementById("arcBtnBadges").addEventListener("click", openBadgesModal);
    document.getElementById("arcBtnJukebox").addEventListener("click", openJukeboxModal);
    document.getElementById("arcBtnBuilder").addEventListener("click", openBuilderModal);
    document.getElementById("arcBtnExit").addEventListener("click", closeArcade);
    document.getElementById("arcModalClose").addEventListener("click", closeModal);
    document.getElementById("arcModalBackdrop").addEventListener("click", function (e) {
      if (e.target === e.currentTarget) closeModal();
    });
    document.getElementById("arcPlayBack").addEventListener("click", closeCabinet);
    document.getElementById("arcPlayReset").addEventListener("click", function () {
      if (!activeGameDef) return;
      // Restart the current game with the same seed (daily, tournament and beat-my-score stay identical).
      startGameRun(!!(activeRunOpts && activeRunOpts.twoPlayer));
    });
    document.getElementById("arcPlayFull").addEventListener("click", function () {
      var pv = document.getElementById("arcPlayView");
      pv.classList.toggle("is-fullscreen");
    });
    document.getElementById("arcPlayPause").addEventListener("click", function () { setPaused(!gamePaused); });
    document.getElementById("arcPlaySfx").addEventListener("click", function () {
      SFX.setEnabled(!SFX.isEnabled());
      updateSfxButton();
      updateJukeboxBtn();
    });
  }

  function updateSfxButton() {
    var b = document.getElementById("arcPlaySfx");
    if (b) b.textContent = SFX.isEnabled() ? "🔊 SFX" : "🔇 SFX";
  }

  function refreshHud() {
    var tc = document.getElementById("arcTicketCount");
    var sc = document.getElementById("arcStreakCount");
    if (tc) tc.textContent = String(state.tickets);
    if (sc) sc.textContent = String(state.streak);
    var supCols = (window.EV_TIPS && window.EV_TIPS.cabinetSkins) ? window.EV_TIPS.cabinetSkins() : [];
    var col = CAB_COLORS.concat(supCols).find(function (c) { return c.id === state.activeColor; }) || CAB_COLORS[0];
    if (root) {
      root.style.setProperty("--arc-cab", col.cab);
      root.style.setProperty("--arc-cab-trim", col.trim);
    }
  }

  // ---------- Floor Rendering & Ambient FX / Visitors ----------
  var fxRaf = null;
  var fxParticles = [];
  var visitors = [];

  function initVisitors() {
    visitors = [];
    var colors = ["#ff3fa4", "#2be8ff", "#38f2b0", "#ffcf56", "#a270ff"];
    for (var i = 0; i < 6; i++) {
      visitors.push({
        x: 60 + Math.random() * 600,
        targetX: 80 + Math.random() * 580,
        col: colors[i % colors.length],
        wait: Math.floor(Math.random() * 90),
        bob: Math.random() * 6
      });
    }
  }

  function startFloorFxLoop() {
    if (fxRaf) cancelAnimationFrame(fxRaf);
    var fxCanvas = document.getElementById("arcFxCanvas");
    var visCanvas = document.getElementById("arcVisitorsCanvas");
    var season = getSeasonInfo();
    fxParticles = [];
    for (var i = 0; i < 28; i++) {
      fxParticles.push({ x: Math.random(), y: Math.random(), r: 1.5 + Math.random() * 2.5, sp: 0.001 + Math.random() * 0.002 });
    }
    initVisitors();

    function step() {
      if (!isOpen) { fxRaf = null; return; }
      if (fxCanvas && fxCanvas.offsetWidth > 0) {
        if (fxCanvas.width !== fxCanvas.offsetWidth || fxCanvas.height !== fxCanvas.offsetHeight) {
          fxCanvas.width = fxCanvas.offsetWidth;
          fxCanvas.height = fxCanvas.offsetHeight;
        }
        var ctx = fxCanvas.getContext("2d");
        ctx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
        ctx.fillStyle = season.id === "winter" ? "rgba(225,245,255,0.55)" : (season.id === "spring" ? "rgba(255,180,220,0.45)" : "rgba(255,215,120,0.35)");
        fxParticles.forEach(function (p) {
          p.y += p.sp;
          if (p.y > 1) { p.y = 0; p.x = Math.random(); }
          ctx.beginPath();
          ctx.arc(p.x * fxCanvas.width, p.y * fxCanvas.height, p.r, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      if (visCanvas && visCanvas.offsetWidth > 0) {
        if (visCanvas.width !== visCanvas.offsetWidth || visCanvas.height !== visCanvas.offsetHeight) {
          visCanvas.width = visCanvas.offsetWidth;
          visCanvas.height = visCanvas.offsetHeight;
        }
        var vctx = visCanvas.getContext("2d");
        vctx.clearRect(0, 0, visCanvas.width, visCanvas.height);
        if (currentFloor === "owner") {
          var baseY = visCanvas.height - 26;
          visitors.forEach(function (v) {
            v.bob += 0.12;
            if (v.wait > 0) {
              v.wait--;
            } else {
              var dx = v.targetX - v.x;
              if (Math.abs(dx) < 6) {
                v.wait = 70 + Math.floor(Math.random() * 110);
                v.targetX = 50 + Math.random() * Math.max(200, visCanvas.width - 100);
              } else {
                v.x += Math.sign(dx) * 1.1;
              }
            }
            var yOff = v.wait > 0 ? Math.sin(v.bob) * 1.5 : Math.abs(Math.sin(v.bob)) * -3;
            vctx.fillStyle = v.col;
            vctx.fillRect(v.x - 6, baseY - 22 + yOff, 12, 16);
            vctx.beginPath(); vctx.arc(v.x, baseY - 28 + yOff, 6, 0, Math.PI * 2); vctx.fill();
            if (v.wait > 40 && v.wait % 30 < 15) {
              vctx.fillStyle = "#ffcf56";
              vctx.font = "11px sans-serif";
              vctx.fillText("★", v.x - 4, baseY - 40);
            }
          });
        }
      }
      fxRaf = requestAnimationFrame(step);
    }
    fxRaf = requestAnimationFrame(step);
  }

  function renderDecorations() {
    var layer = document.getElementById("arcDecorLayer");
    if (!layer) return;
    layer.innerHTML = "";
    state.activeDecor.forEach(function (id) {
      if (id === "palms") {
        ["palm-l", "palm-r"].forEach(function (c) {
          var el = document.createElement("div");
          el.className = "arc-decor " + c;
          el.textContent = "🌴";
          layer.appendChild(el);
        });
      } else {
        var d = DECORATIONS.find(function (x) { return x.id === id; });
        if (d) {
          var el2 = document.createElement("div");
          el2.className = "arc-decor " + d.cls;
          el2.textContent = d.icon;
          layer.appendChild(el2);
        }
      }
    });
  }

  function switchFloor(floorId) {
    currentFloor = FLOORS[floorId] ? floorId : "90s";
    var wrap = document.getElementById("arcFloorWrap");
    var bg = document.getElementById("arcFloorBg");
    var titleEl = document.getElementById("arcFloorTitle");
    var subEl = document.getElementById("arcFloorSub");
    var logoEl = document.getElementById("arcBrandLogo");
    var evTag = document.getElementById("arcEventTag");
    var row = document.getElementById("arcCabinetRow");

    root.querySelectorAll("#arcFloorTabs button").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-floor") === currentFloor);
    });

    var season = getSeasonInfo();
    var ev = getFloorEvent();
    var cfg = currentFloor === "owner" ? (sharedOwnerFloor || state.owner) : null;
    var fl = FLOORS[currentFloor];
    var bgPath = cfg ? (FLOORS[cfg.theme || "90s"].bg) : fl.bg;
    bg.src = bgPath;

    wrap.classList.remove("event-blacklight", "event-frost");
    if (season.cls) wrap.classList.add(season.cls);
    if (ev.floor === currentFloor && ev.cls) wrap.classList.add(ev.cls);

    if (cfg) {
      root.style.setProperty("--arc-accent", cfg.accent || "#ffb547");
      root.style.setProperty("--arc-accent2", cfg.accent2 || "#2be8ff");
      titleEl.textContent = cfg.name || "My Retro Arcade";
      subEl.textContent = (cfg.tagline || "Owner Mode") + " · " + (cfg.payout || 1) + "x Ticket Payout";
      var logoSrc = cfg.logoDataUrl || cfg.logoUrl || "";
      if (logoSrc) { logoEl.src = logoSrc; logoEl.hidden = false; } else { logoEl.hidden = true; }
    } else {
      root.style.setProperty("--arc-accent", fl.accent);
      root.style.setProperty("--arc-accent2", fl.accent2);
      titleEl.textContent = fl.label + " Arcade";
      subEl.textContent = "Walk up to any cabinet to play";
      logoEl.hidden = true;
    }

    evTag.textContent = season.icon + " " + season.name + (ev.floor === currentFloor ? " · " + ev.name : "");

    // Build cabinets — NO floating text label chips! Marquee is cabinet art only.
    var gameIds = cfg ? (cfg.cabinets || []).slice(0, 6) : fl.games.slice();
    if (!cfg && state.bonusUnlocked && gameIds.indexOf("pinball-flux") < 0) {
      gameIds.splice(4, 0, "pinball-flux");
    }
    var daily = getDailyChallenge();
    row.innerHTML = "";
    gameIds.forEach(function (gid) {
      var g = REG[gid];
      if (!g) return;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "arc-cabinet" + (g.floor === "prize" ? " is-prize" : "") + (daily.gameId === gid ? " is-daily" : "");
      btn.style.setProperty("--cab-color", g.color);
      btn.style.setProperty("--cab-glow", g.color + "55");
      btn.style.setProperty("--cab-marquee", g.marquee);
      btn.setAttribute("aria-label", "Play " + g.title + (g.twoPlayer ? " (1P or 2P)" : ""));
      btn.setAttribute("data-game", g.id);
      btn.innerHTML =
        '<div class="cab-top" aria-hidden="true"></div>' +
        '<div class="cab-marquee"><span class="cab-marquee-art">' + g.title + '</span>' + (daily.gameId === gid ? '<span class="cab-daily-tag">DAILY 2X</span>' : '') + '</div>' +
        '<div class="cab-bezel"><div class="cab-screen"><canvas class="cab-preview" data-preview="' + g.id + '" width="120" height="90" aria-hidden="true"></canvas><span class="cab-screen-glass" aria-hidden="true"></span></div></div>' +
        '<div class="cab-deck" aria-hidden="true"><span class="cab-stick"><i></i></span><span class="cab-btns"><span></span><span></span><span></span></span></div>' +
        '<div class="cab-coin-door" aria-hidden="true"><span class="cab-slot"></span><span class="cab-slot"></span></div>' +
        '<div class="cab-kick" aria-hidden="true"></div>' +
        '<div class="cab-side cab-side-l" aria-hidden="true"></div><div class="cab-side cab-side-r" aria-hidden="true"></div>';
      btn.addEventListener("click", function () { openCabinet(g.id, { mode: "normal" }); });
      row.appendChild(btn);
    });

    if (!cfg) {
      var chessBtn = document.createElement("button");
      chessBtn.type = "button";
      chessBtn.className = "arc-cabinet";
      chessBtn.id = "arcChessCabinet";
      chessBtn.style.setProperty("--cab-color", "#d6b27a");
      chessBtn.style.setProperty("--cab-glow", "#d6b27a55");
      chessBtn.style.setProperty("--cab-marquee", "linear-gradient(135deg,#f0d7b0,#8a5a32)");
      chessBtn.setAttribute("aria-label", "Play Chess");
      chessBtn.setAttribute("data-game", "chess");
      chessBtn.innerHTML =
        '<div class="cab-top" aria-hidden="true"></div>' +
        '<div class="cab-marquee"><span class="cab-marquee-art">Chess</span></div>' +
        '<div class="cab-bezel"><div class="cab-screen"><span class="cab-chess-art" aria-hidden="true"></span><span class="cab-screen-glass" aria-hidden="true"></span></div></div>' +
        '<div class="cab-deck" aria-hidden="true"><span class="cab-stick"><i></i></span><span class="cab-btns"><span></span><span></span><span></span></span></div>' +
        '<div class="cab-coin-door" aria-hidden="true"><span class="cab-slot"></span><span class="cab-slot"></span></div>' +
        '<div class="cab-kick" aria-hidden="true"></div>' +
        '<div class="cab-side cab-side-l" aria-hidden="true"></div><div class="cab-side cab-side-r" aria-hidden="true"></div>';
      chessBtn.addEventListener("click", function () {
        if (window.EV_CHESS) window.EV_CHESS.open({ from: "arcade" });
      });
      row.appendChild(chessBtn);
    }

    renderDecorations();
    if (jukeboxPlaying) startJukebox(0);
    if (window.EV_READYMADE && window.EV_READYMADE.floorRendered) window.EV_READYMADE.floorRendered();
    row.scrollLeft = 0;
    updateSwipeHint();
    if (!row.dataset.swipeWired) {
      row.dataset.swipeWired = "1";
      row.addEventListener("scroll", updateSwipeHint, { passive: true });
      window.addEventListener("resize", updateSwipeHint);
      var sh = document.getElementById("arcSwipeHint");
      if (sh) sh.addEventListener("click", function () { row.scrollBy({ left: row.clientWidth * 0.7, behavior: "smooth" }); });
    }
  }

  function updateSwipeHint() {
    var row = document.getElementById("arcCabinetRow");
    var hint = document.getElementById("arcSwipeHint");
    if (!row || !hint) return;
    var more = row.scrollWidth - row.clientWidth - row.scrollLeft > 12;
    hint.hidden = !more;
    row.classList.toggle("has-more", more);
  }

  // Animated cabinet screen previews
  var previewRaf = null, previewLast = 0, previewBuf = null;
  function startPreviewLoop() {
    if (previewRaf) return;
    var t0 = performance.now();
    function step(now) {
      if (!isOpen) { previewRaf = null; return; }
      previewRaf = requestAnimationFrame(step);
      if (now - previewLast < 80) return; // ~12 fps is plenty for attract screens
      previewLast = now;
      var pv = document.getElementById("arcPlayView");
      if (pv && !pv.hidden) return;
      var art = window.EV_ARCADE_ART;
      if (!art || !art.drawPreview) return;
      root.querySelectorAll("canvas.cab-preview").forEach(function (cv) {
        var r = cv.getBoundingClientRect();
        if (r.width === 0 || r.right < 0 || r.left > window.innerWidth) return;
        var dpr = Math.min(2, window.devicePixelRatio || 1);
        var w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
        if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
        var c = cv.getContext("2d");
        var id = cv.getAttribute("data-preview");
        if (!previewBuf) { previewBuf = document.createElement("canvas"); previewBuf.width = 480; previewBuf.height = 360; }
        var pc = previewBuf.getContext("2d");
        pc.setTransform(1, 0, 0, 1, 0, 0);
        art.drawPreview(pc, id, (now - t0) / 1000 + (id.length * 0.7), 480, 360);
        // Fit the whole 4:3 scene to the cabinet width (nothing important gets cropped off the sides),
        // then fill any spare space above and below by stretching the scene's own top and bottom strips,
        // so tall phone cabinets look filled instead of showing a small band in the middle.
        var sc = Math.min(w / 480, h / 360);
        if (h > w) sc = Math.min(h / 360, Math.max(w / 480, Math.min(w / 400, h / 360)));
        var dw = 480 * sc, dh = 360 * sc;
        var dx = (w - dw) / 2, oy = (h - dh) / 2;
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.imageSmoothingEnabled = false;
        c.fillStyle = "#020106"; c.fillRect(0, 0, w, h);
        if (oy > 1) {
          c.drawImage(previewBuf, 0, 0, 480, 28, dx, 0, dw, Math.ceil(oy) + 1);
        }
        var below = h - (oy + dh);
        if (below > 1) {
          c.drawImage(previewBuf, 0, 332, 480, 28, dx, Math.floor(oy + dh) - 1, dw, Math.ceil(below) + 2);
        }
        if (dx > 1) {
          c.drawImage(previewBuf, 0, 0, 12, 360, 0, oy, Math.ceil(dx) + 1, dh);
          c.drawImage(previewBuf, 468, 0, 12, 360, Math.floor(dx + dw) - 1, oy, Math.ceil(dx) + 2, dh);
        }
        c.drawImage(previewBuf, dx, oy, dw, dh);
      });
    }
    previewRaf = requestAnimationFrame(step);
  }

  // ---------- Walk-Up Cabinet & Active Game Runner ----------
  var activeGame = null;
  var activeGameDef = null;
  var activeRunOpts = null;
  var gameRaf = null;
  var gamePaused = false;
  function setPaused(on) {
    gamePaused = !!on;
    var b = document.getElementById("arcPlayPause");
    if (b) { b.innerHTML = gamePaused ? "&#9654; Resume" : "&#10074;&#10074; Pause"; b.setAttribute("aria-label", gamePaused ? "Resume game" : "Pause game"); }
    if (gamePaused) resetInput();
    if (activeGame && activeGame.onPause) { try { activeGame.onPause(gamePaused); } catch (e) {} }
  }
  function drawPauseBadge() {
    if (!gameBuf) return;
    var c = gameBuf.getContext("2d");
    var w = gameBuf.width, h = gameBuf.height;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = "rgba(5,3,12,0.62)"; c.fillRect(0, 0, w, h);
    c.fillStyle = "#fff"; c.textAlign = "center"; c.textBaseline = "middle";
    c.font = "bold 30px monospace"; c.fillText("PAUSED", w / 2, h / 2 - 10);
    c.font = "bold 13px monospace"; c.fillStyle = "#ffcf56"; c.fillText("Press P or tap Resume", w / 2, h / 2 + 20);
    c.restore();
  }
  var inp = {
    left: false, right: false, up: false, down: false, a: false, b: false,
    p2Left: false, p2Right: false, p2Up: false, p2Down: false, p2A: false, p2B: false,
    r0: false, r1: false, r2: false, r3: false
  };

  function resetInput() {
    Object.keys(inp).forEach(function (k) { inp[k] = false; });
    inp.pendingDir = null;
    if (typeof clearHeldButtons === "function") clearHeldButtons(inp);
  }

  // ---------- Touch detection & labels ----------
  function isTouchPlay() {
    try {
      if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) return true;
      if (window.matchMedia && window.matchMedia("(hover: none)").matches && (navigator.maxTouchPoints || 0) > 0) return true;
    } catch (e) {}
    return false;
  }

  var ACTION_LABELS = {
    "star-viper": { a: "FIRE" },
    "meteor-drift": { a: "FIRE", b: "DASH" },
    "brick-breaker": { a: "LAUNCH" },
    "turbo-brawl": { a: "PUNCH", b: "BLAST" },
    "highway-rush": { a: "TURBO" },
    "pixel-hopper": { a: "JUMP" },
    "block-drop": { a: "CYCLE" },
    "hyper-kart": { a: "BOOST" },
    "claw-machine": { a: "DROP" },
    "skee-ball": { a: "HOLD & ROLL" },
    "basketball": { a: "SHOOT" },
    "pinball-flux": { a: "LEFT FLIP", b: "RIGHT FLIP" },
    "critter-bonk": { a: "BONK" },
    "orbit-pop": { a: "SHOOT" },
    "sky-stack": { a: "DROP" },
    "crate-crew": { a: "RESTART", b: "UNDO" },
    "putt-pocket": { a: "PUTT" },
    "comet-slicer": { a: "SLICE" },
    "moon-dock": { a: "THRUST" },
    "cactus-standoff": { a: "SHOOT" },
    "skyline-dash": { a: "JUMP", b: "SLIDE" },
    "ricochet-lab": { a: "LAUNCH" },
    "bramblewood-run": { a: "JUMP", b: "GLIDE" },
    "emberdeep-delve": { a: "SWORD", b: "DASH" },
    "lanternwatch": { a: "BUILD", b: "WAVE" },
    "neon-drift-circuit": { a: "GAS", b: "NITRO" },
    "starlit-deck": { a: "PLAY", b: "POTION" },
    "block-drop": { a: "CYCLE" }
  };
  function actionLabel(def, which) {
    var m = ACTION_LABELS[def.id] || {};
    return m[which] || (which === "a" ? "A" : "B");
  }
  function actLabel(text) {
    var sp = document.createElement("span");
    sp.className = "arc-act-label";
    sp.textContent = text;
    return sp;
  }

  var TOUCH_HINTS = {
    "star-viper": "D-pad moves your ship · FIRE shoots · grab orbs for spread shot & shield",
    "meteor-drift": "◀ ▶ turn · ▲ thrust · FIRE shoots · DASH dodges",
    "neon-chomp": "Use the D-pad to steer · grab Power Orbs to zap drones",
    "brick-breaker": "◀ ▶ or drag the screen to move · LAUNCH starts the ball",
    "turbo-brawl": "D-pad moves & jumps · PUNCH hits · BLAST fires",
    "highway-rush": "◀ ▶ steer · TURBO speeds up · dodge traffic & grab nitro",
    "pixel-hopper": "◀ ▶ run · JUMP to hop and stomp bots",
    "block-drop": "◀ ▶ move · CYCLE changes gems · ▼ fast drop",
    "beat-pulse": "Tap the colored pads when notes reach the ring",
    "hyper-kart": "◀ ▶ steer · BOOST speeds up · finish 3 laps",
    "laser-range": "Tap targets on the screen · avoid red X decoys",
    "air-hockey": "Drag your mallet or use the D-pad",
    "claw-machine": "◀ ▶ move the claw · DROP to grab",
    "skee-ball": "◀ ▶ aim · hold SHOOT, then let go to roll",
    "basketball": "◀ ▶ aim · SHOOT, or tap the screen",
    "pinball-flux": "LEFT FLIP and RIGHT FLIP work the flippers",
    "coil-courier": "D-pad or swipe to steer · eat parcels, avoid walls and your tail",
    "ribbit-run": "D-pad or swipe to hop · cross the road and ride the lily pads home",
    "echo-orbs": "Watch the orbs flash, then repeat with the D-pad or by tapping the orbs",
    "cactus-standoff": "▲ ▼ move · SHOOT fires · move while firing to angle bank shots · first to 7",
    "orbit-pop": "◀ ▶ aim · SHOOT, or tap where you want to shoot · match 3 or more",
    "critter-bonk": "Tap critters to bonk them, or move the hammer with the D-pad and press BONK",
    "sky-stack": "DROP or tap to stack · land blocks dead-center for PERFECT bonuses",
    "crate-crew": "D-pad or swipe to move · push every crate onto a dock · UNDO, or RESTART the room",
    "putt-pocket": "◀ ▶ aim · hold PUTT to charge, release to putt · or drag back and let go",
    "comet-slicer": "Swipe across comets, or move the blade with the D-pad while holding SLICE · avoid mines",
    "moon-dock": "◀ ▶ rotate · ▲ or THRUST to climb · land softly on a lit pad",
    "skyline-dash": "JUMP, and press again in the air for a double jump · SLIDE under obstacles · or swipe",
    "lantern-survivors": "D-pad or drag to move · your lantern attacks on its own · tap upgrade cards",
    "ricochet-lab": "Drag back from the launcher and release, or aim with the D-pad and press LAUNCH",
    "groove-circuit": "Tap the four pads when notes reach the line · keep the groove meter up"
  };
  function touchHintFor(def, twoPlayer) {
    if (twoPlayer) return "Each player uses the buttons on their own side";
    return TOUCH_HINTS[def.id] || "Use the on-screen buttons to play";
  }

  // Hold buttons: track each pointer so multi-touch works, release on up/cancel,
  // and remember quick taps so a press shorter than one frame still registers.
  var heldPointers = {};
  function bindHoldButton(el, key, target) {
    var mine = {};
    function refresh() {
      var any = Object.keys(mine).length > 0;
      if (!any) {
        var still = false;
        Object.keys(heldPointers).forEach(function (pid) { if (heldPointers[pid].key === key && heldPointers[pid].target === target) still = true; });
        any = still;
      }
      target[key] = any;
      el.classList.toggle("pressed", any);
    }
    el.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      mine[e.pointerId] = true;
      heldPointers[e.pointerId] = { key: key, target: target, el: el };
      target[key] = true;
      el.classList.add("pressed");
      if (key === "left" || key === "right" || key === "up" || key === "down") target.pendingDir = key;
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
    });
    function release(e) {
      if (e && e.cancelable) e.preventDefault();
      if (e && e.pointerId !== undefined) { delete mine[e.pointerId]; delete heldPointers[e.pointerId]; }
      refresh();
    }
    el.addEventListener("pointerup", release);
    el.addEventListener("pointercancel", release);
    el.addEventListener("lostpointercapture", release);
    el.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  }
  function clearHeldButtons(target) {
    Object.keys(heldPointers).forEach(function (pid) {
      var h = heldPointers[pid];
      if (!target || h.target === target) { h.el.classList.remove("pressed"); delete heldPointers[pid]; }
    });
  }

  function buildControlsForGame(def, twoPlayer) {
    var box = document.getElementById("arcControls");
    var hint = document.getElementById("arcKbHint");
    box.innerHTML = "";
    var touch = isTouchPlay();
    hint.textContent = touch ? touchHintFor(def, twoPlayer) : (def.hint || "");
    hint.classList.toggle("is-touch", touch);
    root.classList.toggle("is-touch", touch);

    function bindHold(el, key) { bindHoldButton(el, key, inp); }

    if (def.controls === "rhythm") {
      var wrap = document.createElement("div");
      wrap.className = "arc-rhythm-pads";
      var syms = ["◀", "▼", "▲", "▶"];
      var cols = ["#ff3fa4", "#2be8ff", "#38f2b0", "#ffcf56"];
      for (var i = 0; i < 4; i++) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "arc-rhythm-pad";
        b.style.background = cols[i] + "33";
        b.style.borderColor = cols[i];
        b.textContent = syms[i];
        bindHold(b, "r" + i);
        wrap.appendChild(b);
      }
      box.appendChild(wrap);
      return;
    }

    if (twoPlayer) {
      var row = document.createElement("div");
      row.className = "arc-2p-controls";
      function mkSide(tag, prefix) {
        var side = document.createElement("div");
        side.className = "arc-2p-side";
        side.innerHTML = '<span class="arc-2p-tag">' + tag + '</span>';
        var keys = def.id === "air-hockey"
          ? [["◀", prefix + "Left"], ["▲", prefix + "Up"], ["▼", prefix + "Down"], ["▶", prefix + "Right"]]
          : [["◀", prefix + "Left"], ["▲", prefix + "Up"], ["▶", prefix + "Right"], ["A", prefix + "A"], ["B", prefix + "B"]];
        keys.forEach(function (kv) {
          var bt = document.createElement("button");
          bt.type = "button";
          bt.className = "arc-pad-btn";
          bt.textContent = kv[0];
          if (kv[1].slice(-1) === "A" || kv[1].slice(-1) === "B") { bt.textContent = ""; bt.appendChild(actLabel(actionLabel(def, kv[1].slice(-1) === "A" ? "a" : "b"))); bt.classList.add("is-action"); }
          bindHold(bt, kv[1]);
          side.appendChild(bt);
        });
        return side;
      }
      var s1 = document.createElement("div");
      s1.className = "arc-2p-side";
      s1.innerHTML = '<span class="arc-2p-tag">P1</span>';
      var p1keys = def.id === "air-hockey"
        ? [["◀", "left"], ["▲", "up"], ["▼", "down"], ["▶", "right"]]
        : [["◀", "left"], ["▲", "up"], ["▶", "right"], ["A", "a"], ["B", "b"]];
      p1keys.forEach(function (kv) {
        var bt = document.createElement("button");
        bt.type = "button"; bt.className = "arc-pad-btn"; bt.textContent = kv[0];
        if (kv[1] === "a" || kv[1] === "b") { bt.textContent = ""; bt.appendChild(actLabel(actionLabel(def, kv[1]))); bt.classList.add("is-action"); }
        bindHold(bt, kv[1]); s1.appendChild(bt);
      });
      row.appendChild(s1);
      row.appendChild(mkSide("P2", "p2"));
      box.appendChild(row);
      return;
    }

    // Standard 1P controls
    var dpad = document.createElement("div");
    dpad.className = "arc-dpad";
    var slots = [
      null, ["▲", "up"], null,
      ["◀", "left"], ["▼", "down"], ["▶", "right"]
    ];
    slots.forEach(function (s) {
      if (!s) { dpad.appendChild(document.createElement("div")); return; }
      var b = document.createElement("button");
      b.type = "button"; b.className = "arc-pad-btn"; b.textContent = s[0];
      bindHold(b, s[1]);
      dpad.appendChild(b);
    });
    box.appendChild(dpad);

    var acts = document.createElement("div");
    acts.className = "arc-action-group";
    var pointerOnly = def.controls === "pointer";
    if (def.controls === "dpad") {
      // movement-only game: no action button needed
    } else if (!pointerOnly) {
      var bA = document.createElement("button");
      bA.type = "button"; bA.className = "arc-act-btn";
      bA.appendChild(actLabel(def.id === "pinball-flux" ? "LEFT FLIP" : actionLabel(def, "a")));
      bA.setAttribute("aria-label", def.id === "pinball-flux" ? "Left flipper" : actionLabel(def, "a"));
      bindHold(bA, "a");
      acts.appendChild(bA);
    }
    if (def.controls === "dpad-ab" || def.controls === "fight" || def.id === "pinball-flux") {
      var bB = document.createElement("button");
      bB.type = "button"; bB.className = "arc-act-btn alt";
      bB.appendChild(actLabel(def.id === "pinball-flux" ? "RIGHT FLIP" : actionLabel(def, "b")));
      bB.setAttribute("aria-label", def.id === "pinball-flux" ? "Right flipper" : actionLabel(def, "b"));
      bindHold(bB, "b");
      acts.appendChild(bB);
    }
    if (pointerOnly) {
      var tapNote = document.createElement("div");
      tapNote.className = "arc-tap-note";
      tapNote.textContent = "Tap targets on the screen";
      acts.appendChild(tapNote);
    }
    box.appendChild(acts);
  }

  function openCabinet(gameId, runOpts) {
    var def = REG[gameId];
    if (!def) return;
    if (def.openCustom) {
      activeGameDef = def;
      activeRunOpts = Object.assign({ mode: "normal", seed: 1, twoPlayer: false }, runOpts || {});
      def.openCustom({
        pass: !!activeRunOpts.twoPlayer,
        award: function (score, msg) {
          var before = state.tickets;
          showCabinetOverlay("over", score, msg);
          var ovEl = document.getElementById("arcScreenOverlay");
          if (ovEl) ovEl.hidden = true;
          return state.tickets - before;
        },
        syncSound: updateJukeboxBtn
      });
      return;
    }
    activeGameDef = def;
    activeRunOpts = Object.assign({ mode: "normal", seed: Math.floor(Math.random() * 999999) + 1, twoPlayer: false }, runOpts || {});
    if (activeRunOpts.mode === "daily") {
      var dc = getDailyChallenge();
      activeRunOpts.seed = dc.seed;
    } else if (activeRunOpts.mode === "tourney") {
      var ti = getTournamentInfo();
      activeRunOpts.seed = ti.seed;
    }

    var pv = document.getElementById("arcPlayView");
    pv.hidden = false;
    document.getElementById("arcPlayTitle").textContent = def.icon + " " + def.title;
    document.getElementById("arcPlayScore").textContent = "Score: 0";
    document.getElementById("arcPlayExtra").textContent = "";
    updateSfxButton();

    var np = document.getElementById("arcNameplate");
    if (state.nameplateUnlocked && state.nameplateText) {
      np.textContent = state.nameplateText;
      np.hidden = false;
    } else {
      np.hidden = true;
    }

    var banner = document.getElementById("arcModeBanner");
    if (activeRunOpts.mode === "daily") {
      banner.textContent = "📅 DAILY CHALLENGE · Shared Seed · 2x Ticket Payout!";
      banner.hidden = false;
    } else if (activeRunOpts.mode === "tourney") {
      banner.textContent = "🏆 WEEKEND TOURNAMENT · Seeded Run · Bonus Tickets!";
      banner.hidden = false;
    } else if (activeRunOpts.mode === "bms") {
      banner.textContent = "⚔️ BEAT MY SCORE: Try to beat " + (activeRunOpts.targetNick || "Friend") + "'s score of " + activeRunOpts.targetScore + "!";
      banner.hidden = false;
    } else {
      banner.hidden = true;
    }

    buildControlsForGame(def, false);
    showCabinetOverlay("ready");
    drawReadyPreview(def);
  }

  // Attract preview on the cabinet screen before the game starts
  var readyRaf = null;
  function drawReadyPreview(def) {
    if (readyRaf) cancelAnimationFrame(readyRaf);
    var canvas = document.getElementById("arcGameCanvas");
    canvas.width = 480; canvas.height = 360;
    fitCanvasDisplay();
    var ctx = canvas.getContext("2d");
    var t0 = performance.now();
    function step() {
      var ov = document.getElementById("arcScreenOverlay");
      if (!ov || ov.hidden || document.getElementById("arcPlayView").hidden) { readyRaf = null; return; }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (window.EV_ARCADE_ART && window.EV_ARCADE_ART.drawPreview) window.EV_ARCADE_ART.drawPreview(ctx, def.id, (performance.now() - t0) / 1000, 480, 360);
      presentGame(canvas);
      readyRaf = requestAnimationFrame(step);
    }
    readyRaf = requestAnimationFrame(step);
  }

  function showCabinetOverlay(kind, finalScore, msg) {
    if (!document.getElementById("arcScreenOverlay")) buildDOM();
    var ov = document.getElementById("arcScreenOverlay");
    var title = document.getElementById("arcOvTitle");
    var scEl = document.getElementById("arcOvScore");
    var sub = document.getElementById("arcOvSub");
    var acts = document.getElementById("arcOvActions");
    ov.hidden = false;
    acts.innerHTML = "";

    if (kind === "ready") {
      title.textContent = activeGameDef.icon + " " + activeGameDef.title;
      scEl.hidden = true;
      var best = state.highScores[activeGameDef.id] || 0;
      var hintTxt = isTouchPlay() ? touchHintFor(activeGameDef, false) : activeGameDef.hint;
      sub.textContent = hintTxt + (best ? " · Your Best: " + best : "");

      var b1 = document.createElement("button");
      b1.type = "button"; b1.className = "arc-btn-primary"; b1.textContent = activeGameDef.twoPlayer ? "Play 1P" : "Start Game";
      b1.addEventListener("click", function () { startGameRun(false); });
      acts.appendChild(b1);

      if (activeGameDef.twoPlayer && activeRunOpts.mode === "normal") {
        var b2 = document.createElement("button");
        b2.type = "button"; b2.className = "arc-btn-secondary"; b2.textContent = "Play 2P (Same Screen)";
        b2.addEventListener("click", function () { startGameRun(true); });
        acts.appendChild(b2);
      }
      return;
    }

    // Game Over summary + tickets + Beat-My-Score link
    var score = Math.max(0, Math.floor(finalScore || 0));
    var mult = 1;
    if (activeRunOpts.mode === "daily") mult = 2;
    else if (activeRunOpts.mode === "tourney") mult = 1.5;
    else if (currentFloor === "owner") mult = (sharedOwnerFloor || state.owner).payout || 1;
    if (getFloorEvent().floor === currentFloor) mult += 0.25;

    var ticketsWon = Math.max(5, Math.round(score * (activeGameDef.ticketRate || 0.06) * mult));
    if (activeRunOpts.mode === "bms" && score > (activeRunOpts.targetScore || 0)) {
      ticketsWon += 40;
    }

    state.tickets += ticketsWon;
    state.lifetimeTickets += ticketsWon;
    if (score > (state.highScores[activeGameDef.id] || 0)) state.highScores[activeGameDef.id] = score;
    if (state.playedGames.indexOf(activeGameDef.id) < 0) state.playedGames.push(activeGameDef.id);
    if (["80s", "90s", "00s"].indexOf(currentFloor) >= 0 && state.playedFloors.indexOf(currentFloor) < 0) state.playedFloors.push(currentFloor);
    updateStreak();
    unlockBadge("first-play");
    if (state.lifetimeTickets >= 200) unlockBadge("tickets-200");
    if (state.lifetimeTickets >= 1000) unlockBadge("tickets-1000");
    if (state.playedFloors.length >= 3) unlockBadge("explorer");
    if (activeGameDef.id === "claw-machine" && score >= 300) unlockBadge("claw-win");
    if (activeRunOpts.mode === "daily") {
      state.dailyDone[todayKey()] = Math.max(state.dailyDone[todayKey()] || 0, score);
      unlockBadge("daily-done");
    }
    if (activeRunOpts.mode === "tourney") {
      var ti = getTournamentInfo();
      if (!state.tourneyScores[ti.weekKey]) state.tourneyScores[ti.weekKey] = [];
      state.tourneyScores[ti.weekKey].push({ nick: state.nickname || "You", score: score, date: todayKey(), self: true });
      state.tourneyScores[ti.weekKey].sort(function (a, b) { return b.score - a.score; });
      state.tourneyScores[ti.weekKey] = state.tourneyScores[ti.weekKey].slice(0, 12);
      unlockBadge("tourney-done");
    }
    saveArcadeState();
    refreshHud();

    var extraMsg = msg || "Game Over";
    if (activeRunOpts.mode === "bms") {
      extraMsg = score > (activeRunOpts.targetScore || 0)
        ? "🎉 You beat " + (activeRunOpts.targetNick || "Friend") + "'s score of " + activeRunOpts.targetScore + "! (+40 bonus tickets)"
        : "Target was " + activeRunOpts.targetScore + " — try again!";
    }
    title.textContent = extraMsg;
    scEl.textContent = "Score: " + score + " · +" + ticketsWon + " 🎟️";
    scEl.hidden = false;
    sub.textContent = "Personal Best: " + (state.highScores[activeGameDef.id] || score);

    var again = document.createElement("button");
    again.type = "button"; again.className = "arc-btn-primary"; again.textContent = "Play Again";
    again.addEventListener("click", function () { startGameRun(activeRunOpts.twoPlayer); });
    acts.appendChild(again);

    var shareBtn = document.createElement("button");
    shareBtn.type = "button"; shareBtn.className = "arc-btn-secondary"; shareBtn.textContent = "🔗 Beat-My-Score Link";
    shareBtn.addEventListener("click", function () {
      var nick = encodeURIComponent((state.nickname || "Player1").slice(0, 16));
      var base = location.origin + location.pathname;
      var url = base + "?arcade=1&bms=" + activeGameDef.id + "." + activeRunOpts.seed + "." + score + "." + nick;
      copyShareLink(url, "Beat-My-Score link copied!");
    });
    acts.appendChild(shareBtn);

    if (activeRunOpts.mode === "tourney") {
      var tShare = document.createElement("button");
      tShare.type = "button"; tShare.className = "arc-btn-secondary"; tShare.textContent = "🏆 Share Tourney Score";
      tShare.addEventListener("click", function () {
        var ti2 = getTournamentInfo();
        var nick2 = encodeURIComponent((state.nickname || "Player1").slice(0, 16));
        var url2 = location.origin + location.pathname + "?arcade=1&tourney=" + ti2.weekKey + "." + score + "." + nick2;
        copyShareLink(url2, "Tournament score link copied!");
      });
      acts.appendChild(tShare);
    }
  }

  function copyShareLink(url, msg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { showToast(msg); }).catch(function () { prompt("Copy link:", url); });
    } else {
      prompt("Copy link:", url);
    }
  }

  function startGameRun(twoP) {
    if (gameRaf) cancelAnimationFrame(gameRaf);
    setPaused(false);
    resetInput();
    activeRunOpts.twoPlayer = !!twoP;
    if (twoP) unlockBadge("two-player");
    document.getElementById("arcScreenOverlay").hidden = true;
    buildControlsForGame(activeGameDef, !!twoP);

    var canvas = document.getElementById("arcGameCanvas");
    activeGame = activeGameDef.create({
      seed: activeRunOpts.seed,
      twoPlayer: !!twoP,
      onHud: function (h) {
        document.getElementById("arcPlayScore").textContent = "Score: " + (h.score || 0);
        document.getElementById("arcPlayExtra").textContent = h.extra || "";
      },
      onGameOver: function (finalScore, msg) {
        if (gameRaf) { cancelAnimationFrame(gameRaf); gameRaf = null; }
        try { if (window.EV_ANALYTICS) window.EV_ANALYTICS.gameEnd("arcade", "completed", Number(finalScore) || 0); } catch (e) {}
        showCabinetOverlay("over", finalScore, msg);
      }
    });
    if (/[?&]evtest=1/.test(location.search)) window.__EV_ACTIVE_GAME = activeGame;
    if (activeGame.setPortrait) {
      var initWrap = document.getElementById("arcGameCanvas").parentElement;
      activeGame.setPortrait(initWrap.clientHeight > initWrap.clientWidth * 1.05);
    }
    var gw = activeGame.width || 480, gh = activeGame.height || 360;
    if (!gameBuf) gameBuf = document.createElement("canvas");
    gameBuf.width = gw; gameBuf.height = gh;
    var ctx = gameBuf.getContext("2d");
    fitCanvasDisplay();

    // Pointer events for direct-touch games (Laser Range, Brick Breaker, Air Hockey, Skee-Ball, Basketball)
    canvas.onpointerdown = function (e) { forwardPointer(canvas, e, "down"); };
    canvas.onpointermove = function (e) { if (e.buttons > 0 || e.pointerType === "touch") forwardPointer(canvas, e, "move"); };
    canvas.onpointerup = function (e) { forwardPointer(canvas, e, "up"); };
    canvas.onpointercancel = function (e) { forwardPointer(canvas, e, "up"); };

    function syncOrientation() {
      if (!activeGame || !activeGame.setPortrait) return;
      var wrap = canvas.parentElement;
      activeGame.setPortrait(wrap.clientHeight > wrap.clientWidth * 1.05);
      if (gameBuf.width !== activeGame.width || gameBuf.height !== activeGame.height) {
        gameBuf.width = activeGame.width; gameBuf.height = activeGame.height;
      }
    }
    function loop() {
      if (!activeGame) return;
      syncOrientation();
      if (!gamePaused) activeGame.update(inp);
      if (!activeGame) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      activeGame.draw(ctx);
      if (gamePaused) drawPauseBadge();
      presentGame(canvas);
      gameRaf = requestAnimationFrame(loop);
    }
    gameRaf = requestAnimationFrame(loop);
    try { if (window.EV_ANALYTICS) window.EV_ANALYTICS.gameStart("arcade", activeGameDef.id, !!twoP); } catch (e) {}
  }

  // ---------- Canvas presentation: fill the play area, extend the backdrop into spare space ----------
  var gameBuf = null;
  var presentInfo = { dx: 0, dy: 0, dw: 480, dh: 360, scale: 1 };
  var blurBuf = null;

  function fitCanvasDisplay() {
    var canvas = document.getElementById("arcGameCanvas");
    // The arcade script can preload before its interface is built.
    if (!canvas || !canvas.parentElement) return;
    var wrap = canvas.parentElement;
    var cw = Math.max(1, wrap.clientWidth), ch = Math.max(1, wrap.clientHeight);
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var pw = Math.round(cw * dpr), ph = Math.round(ch * dpr);
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
  }

  var edgeCache = { t: 0, val: null, src: null };
  function sampleEdges(buf) {
    var now = performance.now();
    if (edgeCache.val && edgeCache.src === buf && now - edgeCache.t < 250) return edgeCache.val;
    var c = buf.getContext("2d", { willReadFrequently: true });
    var w = buf.width, h = buf.height;
    function avg(x, y, ww, hh) {
      try {
        var d = c.getImageData(x, y, ww, hh).data;
        var r = 0, g = 0, b = 0, n = 0;
        for (var i = 0; i < d.length; i += 16) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
        n = Math.max(1, n);
        return "rgb(" + Math.round(r / n) + "," + Math.round(g / n) + "," + Math.round(b / n) + ")";
      } catch (e) { return "#05030a"; }
    }
    var val = { top: avg(0, 0, w, 3), bottom: avg(0, h - 3, w, 3), left: avg(0, 0, 3, h), right: avg(w - 3, 0, 3, h) };
    edgeCache = { t: now, val: val, src: buf };
    return val;
  }
  function shade(rgb, f) {
    var m = /rgb\((\d+),(\d+),(\d+)\)/.exec(rgb);
    if (!m) return rgb;
    return "rgb(" + Math.round(m[1] * f) + "," + Math.round(m[2] * f) + "," + Math.round(m[3] * f) + ")";
  }

  function presentGame(canvas) {
    if (!gameBuf) return;
    fitCanvasDisplay();
    var ctx = canvas.getContext("2d");
    var cw = canvas.width, ch = canvas.height;
    var gw = gameBuf.width, gh = gameBuf.height;
    var scale = Math.min(cw / gw, ch / gh);
    // On tall portrait screens allow the game to grow a little past "contain" only if it still fits width.
    var dw = Math.round(gw * scale), dh = Math.round(gh * scale);
    var dx = Math.round((cw - dw) / 2), dy = Math.round((ch - dh) / 2);
    presentInfo = { dx: dx, dy: dy, dw: dw, dh: dh, scaleX: dw / gw, scaleY: dh / gh };

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    var spare = dw < cw - 2 || dh < ch - 2;
    ctx.fillStyle = "#05030a";
    ctx.fillRect(0, 0, cw, ch);
    if (spare) {
      // Fill spare bands with the game's own edge colors, fading darker outward,
      // so the screen reads as one continuous play area instead of black bars.
      var edge = sampleEdges(gameBuf);
      if (dy > 1) {
        var gt = ctx.createLinearGradient(0, 0, 0, dy + 1);
        gt.addColorStop(0, shade(edge.top, 0.45)); gt.addColorStop(1, edge.top);
        ctx.fillStyle = gt; ctx.fillRect(0, 0, cw, dy + 1);
        var gb = ctx.createLinearGradient(0, dy + dh - 1, 0, ch);
        gb.addColorStop(0, edge.bottom); gb.addColorStop(1, shade(edge.bottom, 0.45));
        ctx.fillStyle = gb; ctx.fillRect(0, dy + dh - 1, cw, ch - (dy + dh) + 1);
      }
      if (dx > 1) {
        var gl = ctx.createLinearGradient(0, 0, dx + 1, 0);
        gl.addColorStop(0, shade(edge.left, 0.45)); gl.addColorStop(1, edge.left);
        ctx.fillStyle = gl; ctx.fillRect(0, dy, dx + 1, dh);
        var gr = ctx.createLinearGradient(dx + dw - 1, 0, cw, 0);
        gr.addColorStop(0, edge.right); gr.addColorStop(1, shade(edge.right, 0.45));
        ctx.fillStyle = gr; ctx.fillRect(dx + dw - 1, dy, cw - (dx + dw) + 1, dh);
        // corners
        ctx.fillStyle = shade(edge.top, 0.6);
        ctx.fillRect(0, 0, dx, dy); ctx.fillRect(dx + dw, 0, cw - dx - dw, dy);
        ctx.fillStyle = shade(edge.bottom, 0.6);
        ctx.fillRect(0, dy + dh, dx, ch - dy - dh); ctx.fillRect(dx + dw, dy + dh, cw - dx - dw, ch - dy - dh);
      }
    }
    ctx.drawImage(gameBuf, dx, dy, dw, dh);
    if (false) {
      // soft edge so the game screen blends into the extended backdrop
      ctx.strokeStyle = "rgba(255,255,255,0.10)";
      ctx.lineWidth = 2;
      ctx.strokeRect(dx - 1, dy - 1, dw + 2, dh + 2);
    }
  }
  window.addEventListener("resize", function () { fitCanvasDisplay(); });
  window.addEventListener("orientationchange", function () { setTimeout(fitCanvasDisplay, 150); });

  function forwardPointer(canvas, e, type) {
    if (!activeGame || !activeGame.onPointer || gamePaused) return;
    var r = canvas.getBoundingClientRect();
    var px = (e.clientX - r.left) * (canvas.width / Math.max(1, r.width));
    var py = (e.clientY - r.top) * (canvas.height / Math.max(1, r.height));
    var nx = Math.max(0, Math.min(1, (px - presentInfo.dx) / Math.max(1, presentInfo.dw)));
    var ny = Math.max(0, Math.min(1, (py - presentInfo.dy) / Math.max(1, presentInfo.dh)));
    activeGame.onPointer(nx, ny, type, e.pointerId);
  }

  function closeCabinet() {
    try { if (window.EV_ANALYTICS) window.EV_ANALYTICS.gameEnd("arcade", "closed"); } catch (e) {}
    if (gameRaf) { cancelAnimationFrame(gameRaf); gameRaf = null; }
    if (readyRaf) { cancelAnimationFrame(readyRaf); readyRaf = null; }
    activeGame = null;
    setPaused(false);
    resetInput();
    var pv = document.getElementById("arcPlayView");
    if (pv) { pv.hidden = true; pv.classList.remove("is-fullscreen"); }
  }

  // ---------- Keyboard Listener ----------
  function onKey(e, isDown) {
    if (!isOpen) return;
    if (isDown && e.key === "Escape") {
      if (!document.getElementById("arcModalBackdrop").hidden) closeModal();
      else if (!document.getElementById("arcPlayView").hidden) closeCabinet();
      else closeArcade();
      return;
    }
    if (!activeGame) return;
    var k = e.key.toLowerCase();
    if (k === "p") {
      if (isDown && !e.repeat && document.getElementById("arcScreenOverlay").hidden) setPaused(!gamePaused);
      return;
    }
    if (gamePaused) return;
    var twoP = activeRunOpts && activeRunOpts.twoPlayer;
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
      // Rhythm lane keys D/F/J/K
      if (k === "d") inp.r0 = isDown;
      if (k === "f") inp.r1 = isDown;
      if (k === "j") inp.r2 = isDown;
      if (k === "k") inp.r3 = isDown;
    }
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].indexOf(e.key) >= 0) e.preventDefault();
  }
  window.addEventListener("keydown", function (e) { onKey(e, true); });
  window.addEventListener("keyup", function (e) { onKey(e, false); });

  // ---------- Modals ----------
  function openModal(title, renderFn) {
    document.getElementById("arcModalTitle").textContent = title;
    var body = document.getElementById("arcModalBody");
    body.innerHTML = "";
    renderFn(body);
    document.getElementById("arcModalBackdrop").hidden = false;
  }
  function closeModal() {
    document.getElementById("arcModalBackdrop").hidden = true;
  }

  // 1. Game Finder with Floors Menu
  function openFinder() {
    openModal("🔍 Game Finder & Floors Menu", function (body) {
      var search = document.createElement("input");
      search.className = "arc-input";
      search.placeholder = "Search games by title or genre...";
      body.appendChild(search);

      var filterFloor = "all";
      var filterCat = "all";

      var floorRow = document.createElement("div");
      floorRow.className = "arc-filter-row";
      [["all", "All Floors"], ["80s", "1980s"], ["90s", "1990s"], ["00s", "2000s"], ["prize", "Prize Machines"]].forEach(function (f) {
        var b = document.createElement("button");
        b.type = "button"; b.className = "arc-pill" + (f[0] === "all" ? " active" : ""); b.textContent = f[1];
        b.addEventListener("click", function () {
          filterFloor = f[0];
          floorRow.querySelectorAll("button").forEach(function (x) { x.classList.remove("active"); });
          b.classList.add("active");
          renderList();
        });
        floorRow.appendChild(b);
      });
      body.appendChild(floorRow);

      var catRow = document.createElement("div");
      catRow.className = "arc-filter-row";
      [["all", "All Genres"], ["action", "Action"], ["racing", "Racing"], ["puzzles", "Puzzles"], ["sports", "Sports"], ["2p", "Two-Player"]].forEach(function (c) {
        var b = document.createElement("button");
        b.type = "button"; b.className = "arc-pill" + (c[0] === "all" ? " active" : ""); b.textContent = c[1];
        b.addEventListener("click", function () {
          filterCat = c[0];
          catRow.querySelectorAll("button").forEach(function (x) { x.classList.remove("active"); });
          b.classList.add("active");
          renderList();
        });
        catRow.appendChild(b);
      });
      var randBtn = document.createElement("button");
      randBtn.type = "button"; randBtn.className = "arc-pill gold"; randBtn.textContent = "🎲 Random Cabinet";
      randBtn.addEventListener("click", function () {
        var avail = Object.keys(REG).filter(function (id) { return !REG[id].unlockable || state.bonusUnlocked; });
        var pick = avail[Math.floor(Math.random() * avail.length)];
        closeModal();
        openCabinet(pick, { mode: "normal" });
      });
      catRow.appendChild(randBtn);
      body.appendChild(catRow);

      var grid = document.createElement("div");
      grid.className = "arc-grid";
      body.appendChild(grid);

      function renderList() {
        var q = search.value.trim().toLowerCase();
        grid.innerHTML = "";
        Object.keys(REG).forEach(function (id) {
          var g = REG[id];
          if (g.unlockable && !state.bonusUnlocked) return;
          if (filterFloor !== "all" && g.floor !== filterFloor) return;
          if (filterCat === "2p" && !g.twoPlayer) return;
          if (filterCat !== "all" && filterCat !== "2p" && g.category !== filterCat) return;
          if (q && (g.title + " " + g.category + " " + g.floor).toLowerCase().indexOf(q) < 0) return;

          var card = document.createElement("div");
          card.className = "arc-card";
          card.innerHTML = "<h3>" + g.icon + " " + g.title + "</h3><p>" + g.floor.toUpperCase() + " · " + g.category + (g.twoPlayer ? " · 2P" : "") + "</p>";
          var btn = document.createElement("button");
          btn.type = "button"; btn.className = "arc-pill active"; btn.textContent = "Walk Up & Play";
          btn.addEventListener("click", function () { closeModal(); openCabinet(g.id, { mode: "normal" }); });
          card.appendChild(btn);
          grid.appendChild(card);
        });
        var chessOk = (filterFloor === "all") && (filterCat === "all" || filterCat === "puzzles" || filterCat === "2p") && (!q || "chess puzzles two-player".indexOf(q) >= 0 || q.indexOf("chess") >= 0);
        if (chessOk) {
          var cc = document.createElement("div");
          cc.className = "arc-card";
          cc.innerHTML = "<h3>♟️ Chess</h3><p>ALL FLOORS · puzzles · 2P</p>";
          var cb = document.createElement("button");
          cb.type = "button"; cb.className = "arc-pill active"; cb.textContent = "Walk Up & Play";
          cb.addEventListener("click", function () {
            closeModal();
            if (window.EV_CHESS) window.EV_CHESS.open({ from: "arcade" });
          });
          cc.appendChild(cb);
          grid.appendChild(cc);
        }
      }
      search.addEventListener("input", renderList);
      renderList();
    });
  }

  // 2. Prize Shop
  function openPrizeShop() {
    openModal("🎟️ Prize Shop (" + state.tickets + " Tickets)", function (body) {
      var h1 = document.createElement("h3"); h1.textContent = "Cabinet Colors"; body.appendChild(h1);
      var g1 = document.createElement("div"); g1.className = "arc-grid";
      var supSkins = (window.EV_TIPS && window.EV_TIPS.cabinetSkins) ? window.EV_TIPS.cabinetSkins() : [];
      CAB_COLORS.concat(supSkins.map(function (s) { return { id: s.id, name: s.name + " (Supporter)", price: 0, cab: s.cab, trim: s.trim, supporter: true }; })).forEach(function (c) {
        var owned = c.supporter || state.unlockedColors.indexOf(c.id) >= 0;
        var active = state.activeColor === c.id;
        var card = document.createElement("div"); card.className = "arc-card";
        card.innerHTML = '<h3 style="color:' + c.trim + '">' + c.name + '</h3><p>' + (owned ? (active ? "Equipped" : "Owned") : c.price + " 🎟️") + '</p>';
        var b = document.createElement("button"); b.type = "button"; b.className = "arc-pill" + (active ? " active" : " gold");
        b.textContent = active ? "Active" : (owned ? "Equip" : "Redeem (" + c.price + ")");
        b.addEventListener("click", function () {
          if (owned) { state.activeColor = c.id; }
          else if (state.tickets >= c.price) { state.tickets -= c.price; state.unlockedColors.push(c.id); state.activeColor = c.id; unlockBadge("prize-buyer"); SFX.win(); }
          else { showToast("Need " + (c.price - state.tickets) + " more tickets!"); return; }
          saveArcadeState(); refreshHud(); openPrizeShop();
        });
        card.appendChild(b); g1.appendChild(card);
      });
      body.appendChild(g1);

      var h2 = document.createElement("h3"); h2.textContent = "Floor Decorations"; body.appendChild(h2);
      var g2 = document.createElement("div"); g2.className = "arc-grid";
      DECORATIONS.forEach(function (d) {
        var owned = state.unlockedDecor.indexOf(d.id) >= 0;
        var on = state.activeDecor.indexOf(d.id) >= 0;
        var card = document.createElement("div"); card.className = "arc-card";
        card.innerHTML = "<h3>" + d.icon + " " + d.name + "</h3><p>" + (owned ? (on ? "Displayed on floor" : "Owned") : d.price + " 🎟️") + "</p>";
        var b = document.createElement("button"); b.type = "button"; b.className = "arc-pill" + (on ? " active" : " gold");
        b.textContent = owned ? (on ? "Hide" : "Display") : "Redeem (" + d.price + ")";
        b.addEventListener("click", function () {
          if (owned) {
            if (on) state.activeDecor = state.activeDecor.filter(function (x) { return x !== d.id; });
            else state.activeDecor.push(d.id);
          } else if (state.tickets >= d.price) {
            state.tickets -= d.price; state.unlockedDecor.push(d.id); state.activeDecor.push(d.id); unlockBadge("prize-buyer"); SFX.win();
              try { if (window.EV_ANALYTICS) window.EV_ANALYTICS.track("decoration_purchase", { item_id: d.id, item_source: "arcade", ticket_cost: d.price }); } catch (e) {}
          } else { showToast("Need " + (d.price - state.tickets) + " more tickets!"); return; }
          saveArcadeState(); refreshHud(); renderDecorations(); openPrizeShop();
        });
        card.appendChild(b); g2.appendChild(card);
      });
      body.appendChild(g2);

      var h3 = document.createElement("h3"); h3.textContent = "Special Prizes"; body.appendChild(h3);
      var g3 = document.createElement("div"); g3.className = "arc-grid";
      // Bonus Game
      var cBonus = document.createElement("div"); cBonus.className = "arc-card";
      cBonus.innerHTML = "<h3>⚡ Pinball Flux (Bonus Game)</h3><p>Unlock the neon pinball cabinet on every floor.</p>";
      var bBonus = document.createElement("button"); bBonus.type = "button"; bBonus.className = "arc-pill" + (state.bonusUnlocked ? " active" : " gold");
      bBonus.textContent = state.bonusUnlocked ? "Unlocked! Play Now" : "Unlock (250 🎟️)";
      bBonus.addEventListener("click", function () {
        if (state.bonusUnlocked) { closeModal(); openCabinet("pinball-flux", { mode: "normal" }); return; }
        if (state.tickets < 250) { showToast("Need " + (250 - state.tickets) + " more tickets!"); return; }
        state.tickets -= 250; state.bonusUnlocked = true; unlockBadge("prize-buyer"); SFX.win();
        saveArcadeState(); refreshHud(); switchFloor(currentFloor); openPrizeShop();
      });
      cBonus.appendChild(bBonus); g3.appendChild(cBonus);

      // Cabinet Nameplate
      var cNp = document.createElement("div"); cNp.className = "arc-card";
      cNp.innerHTML = "<h3>🏷️ Engraved Cabinet Nameplate</h3><p>Put your custom brass nameplate on top of every cabinet screen.</p>";
      var inpNp = document.createElement("input"); inpNp.className = "arc-input"; inpNp.placeholder = "Your Nameplate (e.g. MIKE)"; inpNp.value = state.nameplateText || "";
      cNp.appendChild(inpNp);
      var bNp = document.createElement("button"); bNp.type = "button"; bNp.className = "arc-pill" + (state.nameplateUnlocked ? " active" : " gold");
      bNp.textContent = state.nameplateUnlocked ? "Save Nameplate" : "Unlock (120 🎟️)";
      bNp.addEventListener("click", function () {
        if (!state.nameplateUnlocked) {
          if (state.tickets < 120) { showToast("Need " + (120 - state.tickets) + " more tickets!"); return; }
          state.tickets -= 120; state.nameplateUnlocked = true; unlockBadge("prize-buyer"); SFX.win();
        }
        state.nameplateText = inpNp.value.trim().slice(0, 22) || "EDGE CHAMPION";
        saveArcadeState(); refreshHud(); showToast("Nameplate saved!"); openPrizeShop();
      });
      cNp.appendChild(bNp); g3.appendChild(cNp);
      body.appendChild(g3);
    });
  }

  // 3. Daily Challenge
  function openDailyModal() {
    var dc = getDailyChallenge();
    openModal("📅 Daily Challenge · " + dc.key, function (body) {
      var bestToday = state.dailyDone[dc.key] || 0;
      var card = document.createElement("div"); card.className = "arc-card";
      card.innerHTML = "<h3>" + dc.game.icon + " " + dc.game.title + "</h3>" +
        "<p>Everyone playing today gets the exact same seeded layout & waves. Pays <strong>2x tickets</strong>!</p>" +
        "<p>Your Best Today: <strong>" + (bestToday || "Not played yet") + "</strong></p>";
      var b = document.createElement("button"); b.type = "button"; b.className = "arc-btn-primary"; b.textContent = "Play Daily Challenge";
      b.addEventListener("click", function () {
        closeModal();
        if (dc.chess && window.EV_CHESS) window.EV_CHESS.open({ from: "arcade", daily: true });
        else openCabinet(dc.gameId, { mode: "daily", seed: dc.seed });
      });
      card.appendChild(b);
      body.appendChild(card);
    });
  }

  // 4. Weekend Tournament (Local Standings + Shared Score Links, ZERO fake players!)
  function openTourneyModal() {
    var ti = getTournamentInfo();
    openModal("🏆 Weekend Tournament · " + ti.weekKey, function (body) {
      var card = document.createElement("div"); card.className = "arc-card";
      card.innerHTML = "<h3>" + ti.game.icon + " " + ti.game.title + "</h3>" +
        "<p>Status: <strong>" + (ti.isWeekend ? "LIVE THIS WEEKEND!" : "Practice / Qualifying open (official weekend runs Sat–Sun)") + "</strong></p>" +
        "<p>Seeded weekly run with <strong>1.5x bonus tickets</strong>. Standings below show only your local runs and scores shared by real friends via links.</p>";
      var nickIn = document.createElement("input"); nickIn.className = "arc-input"; nickIn.placeholder = "Your nickname for standings"; nickIn.value = state.nickname || "";
      nickIn.addEventListener("change", function () { state.nickname = nickIn.value.trim().slice(0, 16) || "Player 1"; saveArcadeState(); });
      card.appendChild(nickIn);
      var b = document.createElement("button"); b.type = "button"; b.className = "arc-btn-primary"; b.textContent = "Start Tournament Run";
      b.addEventListener("click", function () { closeModal(); openCabinet(ti.gameId, { mode: "tourney", seed: ti.seed }); });
      card.appendChild(b);
      body.appendChild(card);

      var list = state.tourneyScores[ti.weekKey] || [];
      var board = document.createElement("div"); board.className = "arc-card";
      if (!list.length) {
        board.innerHTML = "<h3>Local Standings</h3><p>No scores recorded yet for " + ti.weekKey + ". Play a run to post the first score!</p>";
      } else {
        board.innerHTML = "<h3>Local Standings (" + ti.weekKey + ")</h3>" + list.map(function (r, idx) {
          return "<p>#" + (idx + 1) + " <strong>" + r.nick + "</strong> — " + r.score + " pts (" + r.date + ")</p>";
        }).join("");
      }
      body.appendChild(board);
    });
  }

  // 5. Badges & Streaks
  function openBadgesModal() {
    openModal("🏅 Badges & Streaks", function (body) {
      var top = document.createElement("div"); top.className = "arc-card";
      top.innerHTML = "<h3>🔥 Current Play Streak: " + state.streak + " day" + (state.streak === 1 ? "" : "s") + "</h3>" +
        "<p>Lifetime Tickets: " + state.lifetimeTickets + " · Games Tried: " + state.playedGames.length + "/" + Object.keys(REG).length + "</p>";
      body.appendChild(top);
      var grid = document.createElement("div"); grid.className = "arc-grid";
      BADGE_DEFS.forEach(function (b) {
        var got = state.badges.indexOf(b.id) >= 0;
        var c = document.createElement("div"); c.className = "arc-card";
        c.style.opacity = got ? "1" : "0.48";
        c.innerHTML = "<h3>" + b.icon + " " + b.name + (got ? " ✓" : "") + "</h3><p>" + b.desc + "</p>";
        grid.appendChild(c);
      });
      body.appendChild(grid);
    });
  }

  // 6. Jukebox & Arcade Sounds
  function openJukeboxModal() {
    openModal("🎵 Jukebox & Arcade Sounds", function (body) {
      var stations = getJukeboxStations(currentFloor);
      var c1 = document.createElement("div"); c1.className = "arc-card";
      c1.innerHTML = "<h3>Decade Jukebox (Live Radio)</h3><p>Audio stays off until you start it. Uses EdgeVision's decade radio stations.</p>";
      var row = document.createElement("div"); row.className = "arc-filter-row";
      stations.forEach(function (st, idx) {
        var b = document.createElement("button"); b.type = "button";
        b.className = "arc-pill" + (jukeboxPlaying && jukeboxStationIdx === idx ? " active" : "");
        b.textContent = st.name;
        b.addEventListener("click", function () { startJukebox(idx); openJukeboxModal(); });
        row.appendChild(b);
      });
      if (jukeboxPlaying) {
        var stopB = document.createElement("button"); stopB.type = "button"; stopB.className = "arc-pill exit"; stopB.textContent = "Stop Jukebox";
        stopB.addEventListener("click", function () { stopJukebox(); openJukeboxModal(); });
        row.appendChild(stopB);
      }
      c1.appendChild(row);
      body.appendChild(c1);

      var c2 = document.createElement("div"); c2.className = "arc-card";
      c2.innerHTML = "<h3>Arcade Room Ambience & Game SFX</h3><p>Synthesized retro bleeps and cabinet sound effects.</p>";
      var row2 = document.createElement("div"); row2.className = "arc-filter-row";
      var ambBtn = document.createElement("button"); ambBtn.type = "button"; ambBtn.className = "arc-pill" + (ambienceOn ? " active" : "");
      ambBtn.textContent = ambienceOn ? "Arcade Ambience: ON" : "Arcade Ambience: OFF";
      ambBtn.addEventListener("click", function () { setAmbience(!ambienceOn); openJukeboxModal(); });
      var sfxBtn = document.createElement("button"); sfxBtn.type = "button"; sfxBtn.className = "arc-pill" + (SFX.isEnabled() ? " active" : "");
      sfxBtn.textContent = SFX.isEnabled() ? "Game SFX: ON" : "Game SFX: OFF";
      sfxBtn.addEventListener("click", function () { SFX.setEnabled(!SFX.isEnabled()); updateJukeboxBtn(); openJukeboxModal(); });
      row2.appendChild(ambBtn); row2.appendChild(sfxBtn);
      c2.appendChild(row2);
      body.appendChild(c2);
    });
  }

  // 7. Owner Mode & Branded Floor Builder
  function openBuilderModal() {
    openModal("🏗️ Arcade Owner & Branded Floor Builder", function (body) {
      var o = state.owner;
      var form = document.createElement("div"); form.className = "arc-card";
      form.innerHTML =
        '<label>Arcade / Brand Name<input class="arc-input" id="ownName" maxlength="36"></label>' +
        '<label>Tagline<input class="arc-input" id="ownTag" maxlength="48"></label>' +
        '<div class="arc-filter-row">' +
          '<label style="flex:1">Floor Theme<select class="arc-select" id="ownTheme"><option value="80s">1980s Neon</option><option value="90s">1990s Mall</option><option value="00s">2000s Cyber</option></select></label>' +
          '<label style="flex:1">Ticket Payout<select class="arc-select" id="ownPayout"><option value="0.5">0.5x Tight</option><option value="1">1x Standard</option><option value="1.5">1.5x Generous</option><option value="2">2x Jackpot</option></select></label>' +
        '</div>' +
        '<div class="arc-filter-row">' +
          '<label style="flex:1">Primary Color<input type="color" id="ownCol1" class="arc-input" style="height:40px;padding:3px"></label>' +
          '<label style="flex:1">Accent Color<input type="color" id="ownCol2" class="arc-input" style="height:40px;padding:3px"></label>' +
        '</div>' +
        '<label>Logo Image URL (travels in share links)<input class="arc-input" id="ownLogoUrl" placeholder="https://... (optional)"></label>' +
        '<label>Or Upload Logo Locally (saved on this device only — too large for URL)<input type="file" accept="image/*" id="ownLogoFile" class="arc-input"></label>';
      body.appendChild(form);

      form.querySelector("#ownName").value = o.name || "My Retro Arcade";
      form.querySelector("#ownTag").value = o.tagline || "Custom Floor";
      form.querySelector("#ownTheme").value = o.theme || "90s";
      form.querySelector("#ownPayout").value = String(o.payout || 1);
      form.querySelector("#ownCol1").value = o.accent || "#ffb547";
      form.querySelector("#ownCol2").value = o.accent2 || "#2be8ff";
      form.querySelector("#ownLogoUrl").value = o.logoUrl || "";

      form.querySelector("#ownLogoFile").addEventListener("change", function (e) {
        var f = e.target.files && e.target.files[0];
        if (!f) return;
        var reader = new FileReader();
        reader.onload = function () {
          o.logoDataUrl = String(reader.result || "");
          saveArcadeState();
          showToast("Logo saved locally on this device!");
        };
        reader.readAsDataURL(f);
      });

      // Pick up to 6 cabinets
      var cPick = document.createElement("div"); cPick.className = "arc-card";
      cPick.innerHTML = "<h3>Place Up to 6 Cabinets on Your Floor</h3>";
      var sel = (o.cabinets || []).slice(0, 6);
      var pickRow = document.createElement("div"); pickRow.className = "arc-filter-row";
      Object.keys(REG).forEach(function (id) {
        var g = REG[id];
        if (g.unlockable && !state.bonusUnlocked) return;
        var b = document.createElement("button"); b.type = "button";
        b.className = "arc-pill" + (sel.indexOf(id) >= 0 ? " active" : "");
        b.textContent = g.icon + " " + g.title;
        b.addEventListener("click", function () {
          var idx = sel.indexOf(id);
          if (idx >= 0) sel.splice(idx, 1);
          else if (sel.length < 6) sel.push(id);
          else { showToast("Max 6 cabinets on your floor!"); return; }
          b.classList.toggle("active", sel.indexOf(id) >= 0);
        });
        pickRow.appendChild(b);
      });
      cPick.appendChild(pickRow);
      body.appendChild(cPick);

      var actions = document.createElement("div"); actions.className = "arc-filter-row";
      var saveBtn = document.createElement("button"); saveBtn.type = "button"; saveBtn.className = "arc-btn-primary"; saveBtn.textContent = "Save & Visit My Arcade";
      saveBtn.addEventListener("click", function () {
        o.name = form.querySelector("#ownName").value.trim().slice(0, 36) || "My Retro Arcade";
        o.tagline = form.querySelector("#ownTag").value.trim().slice(0, 48) || "Custom Floor";
        o.theme = form.querySelector("#ownTheme").value;
        o.payout = Number(form.querySelector("#ownPayout").value) || 1;
        o.accent = form.querySelector("#ownCol1").value;
        o.accent2 = form.querySelector("#ownCol2").value;
        o.logoUrl = form.querySelector("#ownLogoUrl").value.trim();
        o.cabinets = sel.length ? sel : ["star-viper", "turbo-brawl", "claw-machine"];
        sharedOwnerFloor = null;
        unlockBadge("owner");
        saveArcadeState();
        closeModal();
        switchFloor("owner");
      });
      var shareBtn = document.createElement("button"); shareBtn.type = "button"; shareBtn.className = "arc-btn-secondary"; shareBtn.textContent = "🔗 Share Floor Link";
      shareBtn.addEventListener("click", function () {
        var payload = {
          name: form.querySelector("#ownName").value.trim().slice(0, 36) || "My Retro Arcade",
          tagline: form.querySelector("#ownTag").value.trim().slice(0, 48) || "Custom Floor",
          theme: form.querySelector("#ownTheme").value,
          payout: Number(form.querySelector("#ownPayout").value) || 1,
          accent: form.querySelector("#ownCol1").value,
          accent2: form.querySelector("#ownCol2").value,
          logoUrl: form.querySelector("#ownLogoUrl").value.trim(),
          cabinets: sel.length ? sel : ["star-viper", "turbo-brawl", "claw-machine"]
        };
        var url = location.origin + location.pathname + "?arcade=1&own=" + b64uEncode(payload);
        copyShareLink(url, "Custom arcade floor link copied!");
      });
      actions.appendChild(saveBtn); actions.appendChild(shareBtn);
      body.appendChild(actions);
    });
  }

  // ---------- Open & Close Arcade ----------
  function mapDecadeToFloor(dec) {
    if (dec === "80s" || dec === "60s" || dec === "70s") return "80s";
    if (dec === "90s") return "90s";
    return "00s";
  }

  function openArcade(opts) {
    opts = opts || {};
    buildDOM();
    isOpen = true;
    if (window.EV && window.EV.enterArcade) window.EV.enterArcade();
    root.hidden = false;
    loadArcadeState().then(function () {
      refreshHud();
      var startFloor = opts.floor || mapDecadeToFloor(window.EV && window.EV.currentDecade ? window.EV.currentDecade() : "90s");
      if (opts.own) {
        try { sharedOwnerFloor = b64uDecode(opts.own); startFloor = "owner"; } catch (e) {}
      }
      switchFloor(startFloor);
      startFloorFxLoop();
      startPreviewLoop();

      if (opts.bms) {
        var parts = String(opts.bms).split(".");
        if (parts.length >= 3 && REG[parts[0]]) {
          openCabinet(parts[0], {
            mode: "bms",
            seed: Number(parts[1]) || 1337,
            targetScore: Number(parts[2]) || 0,
            targetNick: decodeURIComponent(parts[3] || "Friend")
          });
        }
      } else if (opts.tourney) {
        var tp = String(opts.tourney).split(".");
        if (tp.length >= 3) {
          var wk = tp[0], sc = Number(tp[1]) || 0, nk = decodeURIComponent(tp[2] || "Friend");
          if (!state.tourneyScores[wk]) state.tourneyScores[wk] = [];
          if (!state.tourneyScores[wk].some(function (x) { return x.nick === nk && x.score === sc; })) {
            state.tourneyScores[wk].push({ nick: nk, score: sc, date: "Shared", self: false });
            state.tourneyScores[wk].sort(function (a, b) { return b.score - a.score; });
            saveArcadeState();
          }
          openTourneyModal();
        }
      }
    });
  }

  function closeArcade() {
    if (window.EV_ONE) window.EV_ONE.close();
    if (window.EV_PINBALL) window.EV_PINBALL.close();
    if (window.EV_SHOOTER) window.EV_SHOOTER.close();
    closeCabinet();
    closeModal();
    stopJukebox();
    setAmbience(false);
    isOpen = false;
    if (fxRaf) { cancelAnimationFrame(fxRaf); fxRaf = null; }
    if (root) root.hidden = true;
    if (window.EV && window.EV.exitArcade) window.EV.exitArcade();
  }

  var sharedStateReady = null;
  window.EV_ARCADE = {
    // Shared saved state (tickets, scores, badges) for the room game systems.
    ensureState: function () {
      if (!sharedStateReady) sharedStateReady = loadArcadeState();
      return sharedStateReady;
    },
    shared: function () { return state; },
    saveShared: function () { saveArcadeState(); },
    registry: function () { return REG; },
    unlock: function (id) { unlockBadge(id); },
    isTouch: function () { return isTouchPlay(); },
    actionLabel: function (def, which) { return actionLabel(def, which); },
    touchHint: function (def) { return touchHintFor(def, false); },
    sfx: function () { return SFX; },
    open: openArcade,
    close: closeArcade,
    openCabinet: openCabinet,
    games: function () { return Object.keys(REG); },
    state: function () { return state; }
  };
})();
