/* EdgeVision v35 features: Kids mode, Picture-in-Picture, Room decorations, Watch Together, Phone Remote */
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var ARCADE_KEY = "edgevision_arcade_v1";

  function whenReady(cb) {
    if (window.EV) return cb();
    var t = setInterval(function () {
      if (window.EV) { clearInterval(t); cb(); }
    }, 60);
  }

  // ---------- 1. Kids Mode (with 4-digit parent PIN) ----------
  var pinMode = ""; // "set" | "unlock"
  function syncKidsUi() {
    var st = window.EV.state();
    var on = !!st.kidsMode;
    document.body.classList.toggle("kids-mode", on);
    ["btnKidsGuide", "btnKidsSettings", "btnKidsMore"].forEach(function (id) {
      var b = $(id);
      if (!b) return;
      b.textContent = on ? "Kids Mode: ON" : "Kids Mode";
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    var badge = $("kidsBadge");
    if (badge) badge.hidden = !on;
  }

  function openKidsPinModal(mode) {
    pinMode = mode;
    var title = $("kidsPinTitle");
    var hint = $("kidsPinHint");
    var inp = $("kidsPinInput");
    var err = $("kidsPinErr");
    var btn = $("kidsPinSubmit");
    if (!title || !inp) return;
    inp.value = "";
    err.textContent = "";
    if (mode === "set") {
      title.textContent = "Turn on Kids Mode";
      hint.textContent = "Choose a 4-digit parent PIN. You'll need it to turn Kids Mode off.";
      btn.textContent = "Turn on Kids Mode";
    } else {
      title.textContent = "Turn off Kids Mode";
      hint.textContent = "Enter your 4-digit parent PIN to unlock all channels and movies.";
      btn.textContent = "Unlock";
    }
    window.EV.openSheet("kidsPinSheet");
    setTimeout(function () { try { inp.focus(); } catch (e) {} }, 60);
  }

  function toggleKidsMode() {
    var st = window.EV.state();
    if (!st.kidsMode) {
      if (st.kidsPin && st.kidsPin.length >= 4) {
        window.EV.setKidsMode(true, st.kidsPin);
        syncKidsUi();
        window.EV.toast("Kids Mode on — showing kid-safe channels & movies.");
      } else {
        openKidsPinModal("set");
      }
    } else {
      openKidsPinModal("unlock");
    }
  }

  function initKidsMode() {
    syncKidsUi();
    ["btnKidsGuide", "btnKidsSettings", "btnKidsMore", "kidsBadge"].forEach(function (id) {
      var b = $(id);
      if (b) b.addEventListener("click", function () {
        if (id === "btnKidsMore") window.EV.closeSheet("moreSheet");
        toggleKidsMode();
      });
    });
    var form = $("kidsPinForm");
    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var val = ($("kidsPinInput").value || "").replace(/\D/g, "").slice(0, 6);
        var err = $("kidsPinErr");
        if (val.length < 4) { err.textContent = "Please enter at least 4 digits."; return; }
        var st = window.EV.state();
        if (pinMode === "set") {
          window.EV.setKidsMode(true, val);
          window.EV.closeSheet("kidsPinSheet");
          syncKidsUi();
          window.EV.toast("Kids Mode on — showing kid-safe channels & movies.");
        } else {
          if (val !== st.kidsPin) {
            err.textContent = "Wrong PIN. Try again.";
            $("kidsPinInput").select();
            return;
          }
          window.EV.setKidsMode(false);
          window.EV.closeSheet("kidsPinSheet");
          syncKidsUi();
          window.EV.toast("Kids Mode off — all channels unlocked.");
        }
      });
    }
  }

  // ---------- 2. Picture-in-Picture (Document PiP + floating mini-player fallback) ----------
  var pipWin = null;
  var miniPipOn = false;
  var miniBar = null;

  function ensureMiniBar() {
    if (miniBar) return miniBar;
    miniBar = document.createElement("div");
    miniBar.id = "miniPipBar";
    miniBar.className = "mini-pip-bar";
    miniBar.hidden = true;
    miniBar.innerHTML =
      '<button type="button" data-pip="prev" aria-label="Previous channel">&#9664;</button>' +
      '<button type="button" data-pip="pause" aria-label="Play or pause">&#9208;</button>' +
      '<button type="button" data-pip="next" aria-label="Next channel">&#9654;</button>' +
      '<button type="button" data-pip="close" aria-label="Return to room">&times;</button>';
    miniBar.addEventListener("click", function (e) {
      var btn = e.target.closest && e.target.closest("button[data-pip]");
      if (!btn) return;
      var act = btn.dataset.pip;
      if (act === "prev") window.EV.step(-1);
      else if (act === "next") window.EV.step(1);
      else if (act === "pause") window.EV.togglePause();
      else if (act === "close") exitPip();
    });
    var box = $("screenBox");
    if (box) box.appendChild(miniBar);
    return miniBar;
  }

  function updatePipButtons() {
    var active = !!(pipWin || miniPipOn);
    var b = $("btnPip");
    if (b) {
      b.textContent = active ? "Exit PiP" : "PiP";
      b.setAttribute("aria-pressed", active ? "true" : "false");
    }
  }

  function exitPip() {
    if (pipWin) {
      try { pipWin.close(); } catch (e) {}
      restoreFromDocPip();
    }
    if (miniPipOn) {
      try { window.EV_ANALYTICS && window.EV_ANALYTICS.track("picture_in_picture", { action: "exit", display_mode: "mini" }); } catch (e) {}
      miniPipOn = false;
      document.body.classList.remove("mini-pip");
      if (miniBar) miniBar.hidden = true;
      window.EV.layout();
    }
    updatePipButtons();
  }

  function restoreFromDocPip() {
    var wasDocPip = !!pipWin;
    var box = $("screenBox"), stage = $("stage");
    if (box && stage && box.parentNode !== stage) {
      var shelf = $("shelfLayer");
      if (shelf && shelf.nextSibling) stage.insertBefore(box, shelf.nextSibling);
      else stage.appendChild(box);
    }
    if (miniBar) miniBar.hidden = true;
    pipWin = null;
    document.body.classList.remove("doc-pip");
    window.EV.layout();
    updatePipButtons();
    if (wasDocPip) { try { window.EV_ANALYTICS && window.EV_ANALYTICS.track("picture_in_picture", { action: "exit", display_mode: "document" }); } catch (e) {} }
  }

  function openPip() {
    if (pipWin || miniPipOn) { exitPip(); return; }
    var box = $("screenBox");
    if (!box) return;
    if (window.documentPictureInPicture && typeof window.documentPictureInPicture.requestWindow === "function") {
      window.documentPictureInPicture.requestWindow({ width: 420, height: 260 }).then(function (w) {
        pipWin = w;
        var st = w.document.createElement("style");
        st.textContent =
          "html,body{margin:0;padding:0;width:100%;height:100%;background:#000;overflow:hidden;font-family:system-ui,sans-serif;}" +
          "#screenBox{position:fixed!important;inset:0!important;width:100%!important;height:100%!important;left:0!important;top:0!important;transform:none!important;border-radius:0!important;}" +
          "#screenBox iframe,#screenBox video,#screenBox #player{position:absolute;inset:0;width:100%;height:100%;border:0;}" +
          ".mini-pip-bar{position:fixed;left:50%;bottom:8px;transform:translateX(-50%);z-index:20;display:flex;gap:4px;background:rgba(10,7,16,.78);border:1px solid rgba(255,181,71,.5);border-radius:999px;padding:3px 6px;}" +
          ".mini-pip-bar button{background:transparent;border:0;color:#ffe2a8;font-size:13px;font-weight:700;padding:4px 8px;cursor:pointer;border-radius:999px;}" +
          ".mini-pip-bar button:hover{background:rgba(255,255,255,.14);}";
        w.document.head.appendChild(st);
        ensureMiniBar().hidden = false;
        w.document.body.appendChild(box);
        document.body.classList.add("doc-pip");
        updatePipButtons();
        try { window.EV_ANALYTICS && window.EV_ANALYTICS.track("picture_in_picture", { action: "enter", display_mode: "document" }); } catch (e) {}
        w.addEventListener("pagehide", restoreFromDocPip);
      }).catch(function () {
        enterMiniPip();
      });
    } else {
      enterMiniPip();
    }
  }

  function enterMiniPip() {
    miniPipOn = true;
    document.body.classList.add("mini-pip");
    ensureMiniBar().hidden = false;
    updatePipButtons();
    try { window.EV_ANALYTICS && window.EV_ANALYTICS.track("picture_in_picture", { action: "enter", display_mode: "mini" }); } catch (e) {}
  }

  // ---------- 3. Room Decorations with Tickets ----------
  var DECOR_CATALOG = [
    { id: "lava-lamp", name: "Lava Lamp", price: 30, img: "assets/decor/lava-lamp.webp", slot: 0 },
    { id: "plant", name: "Potted Pothos", price: 25, img: "assets/decor/plant.webp", slot: 1 },
    { id: "trophy", name: "Arcade Trophy", price: 45, img: "assets/decor/trophy.webp", slot: 2 },
    { id: "vinyl-crate", name: "Vinyl Crate", price: 35, img: "assets/decor/vinyl-crate.webp", slot: 3 },
    { id: "plasma-ball", name: "Plasma Globe", price: 40, img: "assets/decor/plasma-ball.webp", slot: 4 },
    { id: "flip-clock", name: "Retro Flip Clock", price: 30, img: "assets/decor/flip-clock.webp", slot: 5 }
  ];

  if (window.EVTipsCore) window.EVTipsCore.DECOR.forEach(function (d) {
    DECOR_CATALOG.push({ id: d.id, name: d.name, price: 0, img: d.img, slot: d.slot, supporter: true, tier: d.tier });
  });

  // Clean non-overlapping room spots [centerX, baseY, width] in 1280x720 room coordinates
  // Placed along lower-left/lower-right furniture edges and corners away from TV, chess, console, radio
  var DECOR_SLOTS = [
    [135, 650, 56],   // 0: Lava Lamp (left side)
    [1155, 645, 92],  // 1: Potted Plant (right side)
    [225, 665, 64],   // 2: Arcade Trophy (left-mid)
    [1045, 675, 98],  // 3: Vinyl Crate (right-floor)
    [325, 675, 64],   // 4: Plasma Globe (left-center low)
    [940, 670, 74],   // 5: Retro Flip Clock (right-center low)
    [62, 600, 52],    // 6: Gold Star Trophy
    [1218, 600, 50],  // 7: White Orchid
    [62, 440, 46],    // 8: Crystal Table Lamp
    [1218, 440, 34],  // 9: Velvet Rope Stanchion
    [160, 560, 58],   // 10: Brass Gramophone
    [1120, 560, 44],  // 11: Marble Chess Knight
    [270, 470, 60],   // 12: Neon Heart
    [1010, 470, 80]   // 13: Crystal Decanter Set
  ];

  function readArcadeData() {
    if (window.EV_ARCADE && window.EV_ARCADE.shared) {
      var s = window.EV_ARCADE.shared();
      if (s && typeof s.tickets === "number") return s;
    }
    try {
      var raw = localStorage.getItem(ARCADE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed.tickets === "number") return parsed;
      }
    } catch (e) {}
    return { tickets: 50, unlockedRoomDecor: [] };
  }

  function writeArcadeData(data) {
    if (window.EV_ARCADE && window.EV_ARCADE.shared) {
      var s = window.EV_ARCADE.shared();
      if (s) {
        s.tickets = data.tickets;
        s.unlockedRoomDecor = data.unlockedRoomDecor;
        window.EV_ARCADE.saveShared();
        return;
      }
    }
    try { localStorage.setItem(ARCADE_KEY, JSON.stringify(data)); } catch (e) {}
  }

  function getOwnedDecor() {
    var d = readArcadeData();
    if (!Array.isArray(d.unlockedRoomDecor)) d.unlockedRoomDecor = [];
    return d.unlockedRoomDecor;
  }

  function addSupporterDecor() {
    if (!window.EVTipsCore || DECOR_CATALOG.some(function (x) { return x.supporter; })) return;
    window.EVTipsCore.DECOR.forEach(function (d) {
      DECOR_CATALOG.push({ id: d.id, name: d.name, price: 0, img: d.img, slot: d.slot, supporter: true, tier: d.tier });
    });
  }

  function renderDecorShop() {
    var grid = $("decorGrid");
    var bal = $("decorTickets");
    if (!grid) return;
    addSupporterDecor();
    var arc = readArcadeData();
    var owned = Array.isArray(arc.unlockedRoomDecor) ? arc.unlockedRoomDecor : [];
    var active = (window.EV.state().roomDecor || []);
    if (bal) bal.textContent = String(arc.tickets || 0);
    grid.innerHTML = "";
    DECOR_CATALOG.forEach(function (item) {
      var supLocked = item.supporter && !(window.EV_TIPS && window.EV_TIPS.decorUnlocked(item.id));
      if (item.supporter && window.EV_TIPS && window.EV_TIPS.kidsOn()) return;
      var isOwned = item.supporter ? !supLocked : owned.indexOf(item.id) >= 0;
      var isActive = active.indexOf(item.id) >= 0;
      var card = document.createElement("div");
      card.className = "decor-card" + (isActive ? " on" : "") + (supLocked ? " sup-locked" : "");
      card.innerHTML =
        '<img src="' + item.img + '?v=48" alt="' + item.name + '" loading="lazy">' +
        '<div class="decor-name">' + item.name + '</div>' +
        '<button type="button" class="btn' + (isActive ? " primary" : "") + '" data-decor="' + item.id + '">' +
        (item.supporter ? (supLocked ? "Supporter reward · $" + (item.tier === 2 ? 10 : item.tier === 3 ? 20 : 50) + " tier" : (isActive ? "In room (Remove)" : "Place in room")) : (isOwned ? (isActive ? "In room (Remove)" : "Place in room") : ("Buy · " + item.price + " tickets"))) +
        '</button>';
      grid.appendChild(card);
    });
  }

  function handleDecorClick(id) {
    var item = DECOR_CATALOG.filter(function (x) { return x.id === id; })[0];
    if (!item) return;
    if (item.supporter) {
      if (!(window.EV_TIPS && window.EV_TIPS.decorUnlocked(id))) { window.EV.toast("This decoration is a fixed supporter reward."); return; }
      var act = (window.EV.state().roomDecor || []).slice();
      var ai = act.indexOf(id);
      if (ai >= 0) act.splice(ai, 1); else act.push(id);
      window.EV.setRoomDecor(act);
      renderDecorShop();
      layoutRoomDecor(window.EV.lastView());
      return;
    }
    var arc = readArcadeData();
    if (!Array.isArray(arc.unlockedRoomDecor)) arc.unlockedRoomDecor = [];
    var owned = arc.unlockedRoomDecor.indexOf(id) >= 0;
    var active = (window.EV.state().roomDecor || []).slice();
    if (!owned) {
      if ((arc.tickets || 0) < item.price) {
        window.EV.toast("Need " + (item.price - (arc.tickets || 0)) + " more arcade tickets. Play Arcade or Chess to earn more!");
        return;
      }
      arc.tickets -= item.price;
      arc.unlockedRoomDecor.push(id);
      writeArcadeData(arc);
      if (active.indexOf(id) < 0) active.push(id);
      window.EV.setRoomDecor(active);
      try { window.EV_ANALYTICS && window.EV_ANALYTICS.track("decoration_purchase", { item_id: item.id, item_source: "room", ticket_cost: item.price }); } catch (e) {}
      window.EV.toast("Bought " + item.name + " and placed it in your room!");
    } else {
      var idx = active.indexOf(id);
      if (idx >= 0) active.splice(idx, 1);
      else active.push(id);
      window.EV.setRoomDecor(active);
    }
    renderDecorShop();
    layoutRoomDecor(window.EV.lastView());
  }

  function layoutRoomDecor(lv) {
    var stage = $("stage");
    if (!stage || !lv) return;
    var layer = $("decorLayer");
    if (!layer) {
      layer = document.createElement("div");
      layer.id = "decorLayer";
      layer.className = "decor-layer";
      var objLayer = $("objectLayer");
      if (objLayer) stage.insertBefore(layer, objLayer);
      else stage.appendChild(layer);
    }
    var active = (window.EV.state().roomDecor || []);
    layer.innerHTML = "";
    if (!active.length) return;
    var sw = lv.stageW || stage.clientWidth || 1280;
    var sh = lv.stageH || stage.clientHeight || 720;
    var z = lv.z || 1, tx = lv.tx || 0, ty = lv.ty || 0;
    active.forEach(function (id) {
      var item = DECOR_CATALOG.filter(function (x) { return x.id === id; })[0];
      if (!item) return;
      if (item.supporter && !(window.EV_TIPS && window.EV_TIPS.decorUnlocked(id))) return;
      var slot = DECOR_SLOTS[item.slot % DECOR_SLOTS.length];
      var wPx = (slot[2] / 1280) * sw * z;
      var cxPx = (slot[0] / 1280) * sw * z + tx;
      var byPx = (slot[1] / 720) * sh * z + ty;
      var img = document.createElement("img");
      img.className = "room-decor-item";
      img.src = item.img + "?v=48";
      img.alt = "";
      img.draggable = false;
      img.style.width = wPx + "px";
      img.style.left = (cxPx - wPx / 2) + "px";
      img.style.top = byPx + "px";
      img.style.transform = "translateY(-100%)";
      layer.appendChild(img);
    });
  }

  function injectDecorIntoThings() {
    var list = $("thingsList");
    if (!list || list.querySelector("[data-open-decor]")) return;
    var b = document.createElement("button");
    b.type = "button";
    b.dataset.openDecor = "1";
    b.textContent = "Room Decor Shop (spend tickets)";
    b.addEventListener("click", function () {
      var tp = $("thingsPanel");
      if (tp) tp.hidden = true;
      renderDecorShop();
      window.EV.openSheet("decorSheet");
    });
    list.appendChild(b);
  }

  // ---------- 4 & 5. Shared PeerJS Connection Layer (Watch Together + Phone Remote) ----------
  var peerLibPromise = null;
  function loadScriptOnce(src, check) {
    if (check()) return Promise.resolve();
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = src + "?v=48";
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  function loadPeerJs() {
    if (!peerLibPromise) peerLibPromise = loadScriptOnce("chess/vendor/peerjs.min.js", function () { return !!window.Peer; });
    return peerLibPromise;
  }
  function loadQrJs() {
    return loadScriptOnce("chess/vendor/qrcode.min.js", function () { return !!window.qrcode; });
  }
  function randCode(prefix) {
    var chars = "abcdefghjkmnpqrstuvwxyz23456789";
    var out = "";
    for (var i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return prefix + "-" + out;
  }

  // Watch Together state
  var watchPeer = null;
  var watchRole = ""; // "host" | "guest"
  var watchRoom = "";
  var watchConns = [];
  var watchGuestConn = null;
  var watchApplying = false;

  function watchStatePayload() {
    var st = window.EV.state();
    return {
      type: "sync",
      channel: st.channel,
      paused: window.EV.isPaused(),
      ts: Date.now()
    };
  }

  function broadcastWatch() {
    if (watchRole !== "host") return;
    var payload = watchStatePayload();
    watchConns = watchConns.filter(function (c) { return c && c.open; });
    watchConns.forEach(function (c) { try { c.send(payload); } catch (e) {} });
    updateWatchUi();
  }

  function applyWatchPayload(msg) {
    if (!msg || msg.type !== "sync") return;
    watchApplying = true;
    try {
      var st = window.EV.state();
      if (msg.channel && msg.channel !== st.channel) {
        window.EV.changeChannel(msg.channel, { fromSync: true });
      }
      if (typeof msg.paused === "boolean" && msg.paused !== window.EV.isPaused()) {
        window.EV.togglePause();
      }
    } finally {
      watchApplying = false;
    }
    updateWatchUi();
  }

  function updateWatchUi() {
    var pill = $("watchStatusPill");
    var txt = $("watchStatusText");
    var linkBox = $("watchLinkWrap");
    var linkInp = $("watchLinkInput");
    var status = $("watchSheetStatus");
    if (!watchRole) {
      if (pill) pill.hidden = true;
      if (linkBox) linkBox.hidden = true;
      if (status) status.textContent = "Start a room to watch the same channel in sync with friends.";
      return;
    }
    if (pill) pill.hidden = false;
    if (watchRole === "host") {
      var n = watchConns.filter(function (c) { return c && c.open; }).length;
      var msg = "Watch Together · " + n + (n === 1 ? " friend" : " friends");
      if (txt) txt.textContent = msg;
      if (status) status.textContent = "Hosting room " + watchRoom + " (" + n + " connected).";
      if (linkBox && linkInp) {
        linkBox.hidden = false;
        linkInp.value = window.EV.baseUrl() + "#watch=" + encodeURIComponent(watchRoom);
      }
    } else {
      var connected = !!(watchGuestConn && watchGuestConn.open);
      if (txt) txt.textContent = connected ? "Watch Together · Synced" : "Watch Together · Connecting…";
      if (status) status.textContent = connected ? ("Connected to room " + watchRoom + ".") : ("Connecting to " + watchRoom + "…");
    }
  }

  function stopWatch() {
    watchConns.forEach(function (c) { try { c.close(); } catch (e) {} });
    watchConns = [];
    if (watchGuestConn) { try { watchGuestConn.close(); } catch (e) {} watchGuestConn = null; }
    if (watchPeer) { try { watchPeer.destroy(); } catch (e) {} watchPeer = null; }
    watchRole = "";
    watchRoom = "";
    updateWatchUi();
  }

  var PEER_OPTS = { host: "0.peerjs.com", port: 443, path: "/", secure: true };
  function startWatchHost() {
    stopWatch();
    var code = randCode("evw");
    watchRole = "host";
    watchRoom = code;
    updateWatchUi();
    return loadPeerJs().then(function () {
      watchPeer = new window.Peer(code, PEER_OPTS);
      watchPeer.on("open", function () {
        updateWatchUi();
        try { window.EV_ANALYTICS && window.EV_ANALYTICS.track("watch_together", { action: "host_start" }); } catch (e) {}
      });
      watchPeer.on("connection", function (conn) {
        watchConns.push(conn);
        conn.on("open", function () {
          try { conn.send(watchStatePayload()); } catch (e) {}
          updateWatchUi();
        });
        conn.on("data", function (msg) {
          if (msg && msg.type === "reqSync") {
            try { conn.send(watchStatePayload()); } catch (e) {}
          }
        });
        conn.on("close", updateWatchUi);
      });
      watchPeer.on("error", function (err) {
        var st = $("watchSheetStatus");
        if (st) st.textContent = "Connection notice: " + (err && err.type || "offline");
      });
    });
  }

  function joinWatchGuest(code) {
    stopWatch();
    watchRole = "guest";
    watchRoom = code;
    updateWatchUi();
    return loadPeerJs().then(function () {
      watchPeer = new window.Peer(PEER_OPTS);
      watchPeer.on("open", function () {
        var conn = watchPeer.connect(code, { reliable: true });
        watchGuestConn = conn;
        conn.on("open", function () {
          updateWatchUi();
          try { window.EV_ANALYTICS && window.EV_ANALYTICS.track("watch_together", { action: "join" }); } catch (e) {}
          try { conn.send({ type: "reqSync" }); } catch (e) {}
          window.EV.toast("Joined Watch Together!");
        });
        conn.on("data", applyWatchPayload);
        conn.on("close", function () {
          updateWatchUi();
          window.EV.toast("Watch Together host disconnected.");
        });
      });
      watchPeer.on("error", function () { updateWatchUi(); });
    });
  }

  // ---------- Phone as a TV Remote ----------
  var remPeer = null;
  var remConn = null;
  var remRoom = "";
  var remRole = ""; // "host" | "phone"

  function tvStatusPayload() {
    var st = window.EV.state();
    var ch = window.EV.findChannel(st.channel);
    return {
      type: "status",
      channel: st.channel,
      num: ch ? ch.num : 0,
      call: ch ? ch.call : "",
      name: ch ? ch.name : "",
      nowTitle: ($("nowTitle") && $("nowTitle").textContent) || "",
      paused: window.EV.isPaused(),
      muted: !!st.muted,
      volume: st.volume,
      power: !!st.power
    };
  }

  function sendTvStatus() {
    if (remRole === "host" && remConn && remConn.open) {
      try { remConn.send(tvStatusPayload()); } catch (e) {}
    }
  }

  function handleRemoteCommand(msg) {
    if (!msg || !msg.cmd) return;
    if (msg.cmd === "chUp") window.EV.step(1);
    else if (msg.cmd === "chDown") window.EV.step(-1);
    else if (msg.cmd === "volUp") window.EV.setVolume(window.EV.state().volume + 10);
    else if (msg.cmd === "volDown") window.EV.setVolume(window.EV.state().volume - 10);
    else if (msg.cmd === "mute") window.EV.toggleMute();
    else if (msg.cmd === "pause") window.EV.togglePause();
    else if (msg.cmd === "rew") window.EV.seekBy(-30);
    else if (msg.cmd === "ffwd") window.EV.seekBy(30);
    else if (msg.cmd === "power") window.EV.setPower(!window.EV.state().power);
    else if (msg.cmd === "tune" && msg.channel) window.EV.changeChannel(msg.channel);
    else if (msg.cmd === "getGuide" && remConn && remConn.open) {
      var list = window.EV.guideChannels().map(function (c) {
        return { id: c.id, num: c.num, call: c.call, name: c.name, type: c.type || "more" };
      });
      try { remConn.send({ type: "guide", channels: list }); } catch (e) {}
    }
    setTimeout(sendTvStatus, 60);
  }

  function drawQrToCanvas(canvas, text) {
    return loadQrJs().then(function () {
      var qr = window.qrcode(0, "M");
      qr.addData(text);
      qr.make();
      var count = qr.getModuleCount();
      var size = 180;
      var cell = Math.floor(size / (count + 4));
      var realSize = cell * (count + 4);
      canvas.width = realSize;
      canvas.height = realSize;
      var ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, realSize, realSize);
      ctx.fillStyle = "#110a1a";
      for (var r = 0; r < count; r++) {
        for (var c = 0; c < count; c++) {
          if (qr.isDark(r, c)) ctx.fillRect((c + 2) * cell, (r + 2) * cell, cell, cell);
        }
      }
    });
  }

  function startRemoteHost() {
    if (remPeer) { try { remPeer.destroy(); } catch (e) {} remPeer = null; }
    remConn = null;
    remRole = "host";
    remRoom = randCode("evr");
    var url = window.EV.baseUrl() + "#remote=" + encodeURIComponent(remRoom);
    var inp = $("remoteLinkInput");
    var stEl = $("remoteHostStatus");
    var qrCanvas = $("remoteQrCanvas");
    if (inp) inp.value = url;
    if (stEl) stEl.textContent = "Scan the QR code or open this link on your phone.";
    if (qrCanvas) drawQrToCanvas(qrCanvas, url);
    return loadPeerJs().then(function () {
      remPeer = new window.Peer(remRoom, PEER_OPTS);
      remPeer.on("connection", function (conn) {
        remConn = conn;
        conn.on("open", function () {
          if (stEl) stEl.textContent = "Phone remote connected!";
          try { window.EV_ANALYTICS && window.EV_ANALYTICS.track("phone_remote_pair", { action: "connected" }); } catch (e) {}
          window.EV.toast("Phone remote connected!");
          sendTvStatus();
        });
        conn.on("data", handleRemoteCommand);
        conn.on("close", function () {
          if (stEl) stEl.textContent = "Phone remote disconnected. Scan again to reconnect.";
        });
      });
    });
  }

  // Phone Remote client view (when opened with #remote=<code>)
  var phoneGuideData = [];
  function renderPhoneGuide() {
    var list = $("phoneRemoteGuideList");
    if (!list) return;
    var q = (($("phoneRemoteSearch") && $("phoneRemoteSearch").value) || "").trim().toLowerCase();
    list.innerHTML = "";
    phoneGuideData.forEach(function (c) {
      if (q && (c.name + " " + c.num + " " + c.call + " " + c.type).toLowerCase().indexOf(q) < 0) return;
      var b = document.createElement("button");
      b.type = "button";
      b.className = "phone-guide-item";
      b.innerHTML = "<b>" + c.num + "</b> <span>" + c.name + "</span>";
      b.addEventListener("click", function () {
        if (remConn && remConn.open) remConn.send({ cmd: "tune", channel: c.id });
      });
      list.appendChild(b);
    });
  }

  function startPhoneRemoteClient(code) {
    remRole = "phone";
    remRoom = code;
    var overlay = $("phoneRemoteOverlay");
    if (overlay) overlay.hidden = false;
    document.body.classList.add("phone-remote-mode");
    var stEl = $("phoneRemoteStatus");
    if (stEl) stEl.textContent = "Connecting to TV…";

    function sendCmd(cmd, extra) {
      if (!remConn || !remConn.open) return;
      remConn.send(Object.assign({ cmd: cmd }, extra || {}));
    }

    if (overlay && !overlay.dataset.wired) {
      overlay.dataset.wired = "1";
      overlay.addEventListener("click", function (e) {
        var b = e.target.closest && e.target.closest("button[data-rcmd]");
        if (!b) return;
        var cmd = b.dataset.rcmd;
        if (cmd === "guide") {
          var box = $("phoneRemoteGuideBox");
          if (box) {
            box.hidden = !box.hidden;
            if (!box.hidden && !phoneGuideData.length) sendCmd("getGuide");
          }
          return;
        }
        if (cmd === "exit") {
          if (remPeer) { try { remPeer.destroy(); } catch (err) {} remPeer = null; }
          overlay.hidden = true;
          document.body.classList.remove("phone-remote-mode");
          try { history.replaceState(null, "", window.EV.baseUrl()); } catch (err) {}
          return;
        }
        sendCmd(cmd);
      });
      var srch = $("phoneRemoteSearch");
      if (srch) srch.addEventListener("input", renderPhoneGuide);
    }

    return loadPeerJs().then(function () {
      remPeer = new window.Peer(PEER_OPTS);
      remPeer.on("open", function () {
        var conn = remPeer.connect(code, { reliable: true });
        remConn = conn;
        conn.on("open", function () {
          if (stEl) stEl.textContent = "Connected to TV";
          sendCmd("getGuide");
        });
        conn.on("data", function (msg) {
          if (!msg) return;
          if (msg.type === "status") {
            var chEl = $("phoneRemoteCh");
            var titleEl = $("phoneRemoteNow");
            var volEl = $("phoneRemoteVol");
            if (chEl) chEl.textContent = "CH " + msg.num + " · " + msg.name;
            if (titleEl) titleEl.textContent = msg.power ? (msg.nowTitle || (msg.paused ? "Paused" : "Playing")) : "TV is off";
            if (volEl) volEl.textContent = msg.muted ? "Muted" : ("Vol " + msg.volume + "%");
          } else if (msg.type === "guide" && Array.isArray(msg.channels)) {
            phoneGuideData = msg.channels;
            renderPhoneGuide();
          }
        });
        conn.on("close", function () {
          if (stEl) stEl.textContent = "Disconnected from TV";
        });
      });
    });
  }

  // ---------- Wire everything up ----------
  whenReady(function () {
    initKidsMode();

    // PiP button
    var btnPip = $("btnPip");
    if (btnPip) btnPip.addEventListener("click", openPip);

    // Decor shop wiring
    var decorGrid = $("decorGrid");
    if (decorGrid) {
      decorGrid.addEventListener("click", function (e) {
        var b = e.target.closest && e.target.closest("button[data-decor]");
        if (b) handleDecorClick(b.dataset.decor);
      });
    }
    ["btnDecorMore", "btnDecorThings"].forEach(function (id) {
      var b = $(id);
      if (b) b.addEventListener("click", function () {
        if (id === "btnDecorMore") window.EV.closeSheet("moreSheet");
        renderDecorShop();
        window.EV.openSheet("decorSheet");
      });
    });
    window.EV_ON_LAYOUT = layoutRoomDecor;
    layoutRoomDecor(window.EV.lastView());
    setInterval(injectDecorIntoThings, 800);

    // Watch Together wiring
    if ($("btnWatchTogetherOpen")) $("btnWatchTogetherOpen").addEventListener("click", function () {
      window.EV.closeSheet("shareSheet");
      window.EV.openSheet("watchSheet");
      if (!watchRole) startWatchHost();
    });
    if ($("btnWatchMore")) $("btnWatchMore").addEventListener("click", function () {
      window.EV.closeSheet("moreSheet");
      window.EV.openSheet("watchSheet");
      if (!watchRole) startWatchHost();
    });
    if ($("btnWatchStart")) $("btnWatchStart").addEventListener("click", startWatchHost);
    if ($("btnWatchLeave")) $("btnWatchLeave").addEventListener("click", stopWatch);
    if ($("btnWatchPillLeave")) $("btnWatchPillLeave").addEventListener("click", stopWatch);
    if ($("btnWatchCopy")) $("btnWatchCopy").addEventListener("click", function () {
      var v = $("watchLinkInput") && $("watchLinkInput").value;
      if (!v) return;
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(v).then(function () { window.EV.toast("Watch Together link copied!"); });
    });

    // Phone Remote host wiring
    ["btnRemoteOpen", "btnRemoteMore"].forEach(function (id) {
      var b = $(id);
      if (b) b.addEventListener("click", function () {
        if (id === "btnRemoteOpen") window.EV.closeSheet("shareSheet");
        if (id === "btnRemoteMore") window.EV.closeSheet("moreSheet");
        window.EV.openSheet("remoteSheet");
        startRemoteHost();
      });
    });
    if ($("btnRemoteCopy")) $("btnRemoteCopy").addEventListener("click", function () {
      var v = $("remoteLinkInput") && $("remoteLinkInput").value;
      if (!v) return;
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(v).then(function () { window.EV.toast("Phone remote link copied!"); });
    });

    // Propagate TV state changes to Watch Together guests & Phone Remote
    window.EV.onStateChange(function () {
      if (!watchApplying) broadcastWatch();
      sendTvStatus();
    });

    // Check hash for #watch=<code> or #remote=<code>
    var hash = location.hash || "";
    var wm = hash.match(/[#&]watch=([a-zA-Z0-9_-]+)/);
    if (wm) joinWatchGuest(decodeURIComponent(wm[1]));
    var rm = hash.match(/[#&]remote=([a-zA-Z0-9_-]+)/);
    if (rm) startPhoneRemoteClient(decodeURIComponent(rm[1]));

    // Expose for Playwright testing
    window.EV_FEATURES = {
      startWatchHost: startWatchHost,
      joinWatchGuest: joinWatchGuest,
      stopWatch: stopWatch,
      watchRoom: function () { return watchRoom; },
      startRemoteHost: startRemoteHost,
      startPhoneRemoteClient: startPhoneRemoteClient,
      remoteRoom: function () { return remRoom; },
      openPip: openPip,
      exitPip: exitPip,
      renderDecorShop: renderDecorShop,
      handleDecorClick: handleDecorClick,
      getTickets: function () { return readArcadeData().tickets; }
    };
  });
})();
