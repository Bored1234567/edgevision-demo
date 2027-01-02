/* EdgeVision demo app. Original code. */
(function () {
  "use strict";

  var BUILTIN = window.EDGEVISION_CHANNELS || [];
  var ALIASES = window.EDGEVISION_CHANNEL_ALIASES || {};
  function resolveChannelId(id) { return (typeof id === "string" && ALIASES[id]) ? ALIASES[id] : id; }
  var ROOMS = window.EDGEVISION_ROOMS || [];
  var DECADES = window.EDGEVISION_DECADES || [
    { id: "90s", label: "1990s", defaultRoom: "store", defaultChannel: "b02" }
  ];
  var IMG_W = 1280, IMG_H = 720;
  function roomSize(r) {
    return { w: (r && r.imgW) || 1280, h: (r && r.imgH) || 720 };
  }
  var EPOCH = Date.UTC(2026, 0, 1, 0, 0, 0); // fixed schedule start so every viewer sees the same "live" point
  var LS_KEY = "edgevision.v1";
  var DB_NAME = "edgevision", DB_STORE = "kv";
  var CUSTOM_NUM_START = 80; // built-in channels now go up to 55, so custom channels start at 80
  var sessionChannels = []; // shared "just watch" channels, kept in memory for this visit only

  var $ = function (id) { return document.getElementById(id); };
  function evTrack(name, params) {
    try {
      if (window.EV_ANALYTICS) return window.EV_ANALYTICS.track(name, params);
    } catch (e) {}
    return false;
  }
  function evSync() {
    try { if (window.EV_ANALYTICS) window.EV_ANALYTICS.sync(); } catch (e) {}
  }
  var state = null;
  var saveState = { db: null, dbOk: false, lsOk: false, blocked: false, timer: null, lastSaved: null };

  // ---------- storage (IndexedDB primary, localStorage mirror, read-back verified) ----------
  function defaults() {
    return {
      v: 1, room: "store", channel: "b02", lastChannel: null, favorites: [], recent: [], custom: [],
      kidsMode: false, kidsPin: "", roomDecor: [],
      decade: "90s", decadeMemory: {},
      power: true, volume: 60, muted: true, zoomOut: false,
      streamer: { brand: "EdgeVision", tag: "", color: "#ff3fa4", brandPos: "tl", bg: "room", cam: true, camPos: "br", camShape: "rect", camLive: false, info: true },
      durs: {}, playlists: {}
    };
  }
  function sanitize(o) {
    var d = defaults();
    if (!o || typeof o !== "object") return d;
    var s = Object.assign(d, o);
    s.favorites = Array.isArray(s.favorites) ? Array.from(new Set(s.favorites.filter(function (x) { return typeof x === "string"; }).map(resolveChannelId))) : [];
    s.recent = Array.isArray(s.recent) ? Array.from(new Set(s.recent.filter(function (x) { return typeof x === "string"; }).map(resolveChannelId))).slice(0, 12) : [];
    s.channel = resolveChannelId(s.channel);
    if (s.lastChannel) s.lastChannel = resolveChannelId(s.lastChannel);
    s.kidsMode = !!s.kidsMode;
    s.kidsPin = typeof s.kidsPin === "string" ? s.kidsPin.slice(0, 8) : "";
    s.roomDecor = Array.isArray(s.roomDecor) ? s.roomDecor.filter(function (x) { return typeof x === "string"; }) : [];
    s.custom = Array.isArray(s.custom) ? s.custom.filter(function (c) { return c && typeof c.id === "string" && Array.isArray(c.items); }).map(function (c) {
      return { id: c.id, num: Number(c.num) || 0, name: String(c.name || "My Channel").slice(0, 40), items: c.items.filter(function (i) { return i && (i.yt || i.list); }).map(function (i) {
        return { yt: i.yt || null, list: i.list || null, title: String(i.title || "").slice(0, 160), by: String(i.by || "").slice(0, 80), dur: Number(i.dur) || 0 };
      }) };
    }) : [];
    s.durs = (s.durs && typeof s.durs === "object") ? s.durs : {};
    // Drop durations that earlier versions saved for live streams.
    BUILTIN.forEach(function (bc) {
      (bc.items || []).forEach(function (bi) { if (bi.live && bi.yt && Object.prototype.hasOwnProperty.call(s.durs, bi.yt)) delete s.durs[bi.yt]; });
    });
    s.playlists = (s.playlists && typeof s.playlists === "object") ? s.playlists : {};
    s.streamer = Object.assign(defaults().streamer, s.streamer || {});
    if (!ROOMS.some(function (r) { return r.id === s.room; })) s.room = "store";
    if (!s.decadeMemory || typeof s.decadeMemory !== "object") s.decadeMemory = {};
    if (!DECADES.some(function (d) { return d.id === s.decade; })) s.decade = decadeOfRoom(s.room);
    if (decadeOfRoom(s.room) !== s.decade) s.room = decadeById(s.decade).defaultRoom;
    var cur = BUILTIN.filter(function (c) { return c.id === s.channel; })[0];
    // Channels from any decade can play in any room, so a saved channel from another decade is kept.
    if (!cur && !s.custom.some(function (c) { return c.id === s.channel; })) {
      var fallback = decadeById(s.decade).defaultChannel;
      if (!BUILTIN.some(function (c) { return c.id === s.channel; })) s.channel = fallback;
    }
    s.volume = Math.max(0, Math.min(100, Number(s.volume) || 0));
    return s;
  }
  function openDb() {
    return new Promise(function (resolve) {
      try {
        if (!window.indexedDB) return resolve(null);
        var req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = function () { req.result.createObjectStore(DB_STORE); };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
        req.onblocked = function () { resolve(null); };
        setTimeout(function () { resolve(null); }, 2500);
      } catch (e) { resolve(null); }
    });
  }
  function dbGet(key) {
    return new Promise(function (resolve) {
      if (!saveState.db) return resolve(undefined);
      try {
        var tx = saveState.db.transaction(DB_STORE, "readonly");
        var rq = tx.objectStore(DB_STORE).get(key);
        rq.onsuccess = function () { resolve(rq.result); };
        rq.onerror = function () { resolve(undefined); };
      } catch (e) { resolve(undefined); }
    });
  }
  function dbPut(key, val) {
    return new Promise(function (resolve) {
      if (!saveState.db) return resolve(false);
      try {
        var tx = saveState.db.transaction(DB_STORE, "readwrite");
        tx.objectStore(DB_STORE).put(val, key);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { resolve(false); };
        tx.onabort = function () { resolve(false); };
      } catch (e) { resolve(false); }
    });
  }
  function lsGet(key) {
    try { var v = localStorage.getItem(key); saveState.lsOk = true; return v ? JSON.parse(v) : undefined; }
    catch (e) { return undefined; }
  }
  function lsPut(key, obj) {
    try { localStorage.setItem(key, JSON.stringify(obj)); saveState.lsOk = true; return localStorage.getItem(key) === JSON.stringify(obj); }
    catch (e) { return false; }
  }
  function setStatus(text, bad) {
    var el = $("saveStatus");
    el.textContent = text;
    el.classList.toggle("bad", !!bad);
  }
  function isSessionChannel(id) { return sessionChannels.some(function (c) { return c.id === id; }); }
  function snapshot() {
    var snap = JSON.parse(JSON.stringify(state));
    // Never persist a temporary shared channel as the current channel.
    if (isSessionChannel(snap.channel)) {
      var back = snap.lastChannel;
      snap.channel = (back && !isSessionChannel(back) && (BUILTIN.some(function (b) { return b.id === back; }) || snap.custom.some(function (c) { return c.id === back; }))) ? back : BUILTIN[0].id;
    }
    if (isSessionChannel(snap.lastChannel)) snap.lastChannel = null;
    return snap;
  }
  function saveNow() {
    if (!state) return Promise.resolve(false);
    clearTimeout(saveState.timer);
    var snap = snapshot();
    // Reloading or closing during the opening intro must not forget the visitor's last channel.
    if (introStartup && snap.channel === "intro") {
      if (introReturnTo) { snap.channel = introReturnTo; delete snap.introNoPrevious; }
      else snap.introNoPrevious = true;
    } else {
      delete snap.introNoPrevious;
    }
    snap.savedAt = Date.now();
    var json = JSON.stringify(snap);
    var lsOk = lsPut(LS_KEY, snap);
    return dbPut(LS_KEY, snap).then(function (dbWrote) {
      return dbWrote ? dbGet(LS_KEY) : Promise.resolve(undefined);
    }).then(function (back) {
      var dbOk = !!back && JSON.stringify(back) === json;
      saveState.dbOk = dbOk;
      if (dbOk || lsOk) {
        saveState.blocked = false;
        saveState.lastSaved = new Date();
        setStatus("Saved on this device", false);
        $("storageWarn").hidden = true;
        return true;
      }
      saveState.blocked = true;
      setStatus("Not saved on this device", true);
      $("storageWarn").hidden = false;
      return false;
    });
  }
  function save() {
    setStatus("Saving…", false);
    clearTimeout(saveState.timer);
    saveState.timer = setTimeout(saveNow, 150);
  }
  var hadSavedState = false;
  function loadState() {
    return openDb().then(function (db) {
      saveState.db = db;
      return dbGet(LS_KEY);
    }).then(function (fromDb) {
      var fromLs = lsGet(LS_KEY);
      var pick = null;
      hadSavedState = false;
      if (fromDb && fromLs) pick = (fromDb.savedAt || 0) >= (fromLs.savedAt || 0) ? fromDb : fromLs;
      else pick = fromDb || fromLs || null;
      hadSavedState = !!pick;
      return dbGet(CUSTOM_ROOM_KEY).then(function (savedRooms) {
        applyCustomRooms(savedRooms);
        state = sanitize(pick);
      });
      // Probe whether storage works at all, so the status is honest before the first change.
      var probeLs = false;
      try { localStorage.setItem(LS_KEY + ".probe", "1"); probeLs = localStorage.getItem(LS_KEY + ".probe") === "1"; localStorage.removeItem(LS_KEY + ".probe"); } catch (e) { probeLs = false; }
      return dbPut(LS_KEY + ".probe", 1).then(function (ok) {
        if (!ok && !probeLs) {
          saveState.blocked = true;
          setStatus("Not saved on this device", true);
          $("storageWarn").hidden = false;
        } else if (pick) {
          setStatus("Saved on this device", false);
        }
      });
    });
  }
  window.addEventListener("pagehide", function () { saveMovieProgress(); if (state) saveNow(); });
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") { saveMovieProgress(); if (state) saveNow(); } });

  // ---------- channels ----------
  function customChannels() { return state.custom; }
  function decadeOfChannel(c) { return (c && c.decade) || (c && Array.isArray(c.decades) && c.decades[0]) || "90s"; }
  function channelInDecade(c, dec) {
    if (!c) return false;
    if (Array.isArray(c.decades) && c.decades.length) return c.decades.indexOf(dec) >= 0;
    return decadeOfChannel(c) === dec;
  }
  var MATURE_TYPES = { truecrime: true, horror: true, news: true, local: true, crypto: true };
  function isKidSafeChannel(ch) {
    if (!ch) return false;
    if (ch.custom) return false;
    if (MATURE_TYPES[ch.type]) return false;
    return ch.kids === true;
  }
  function allowedByKids(ch) {
    if (!state || !state.kidsMode) return true;
    return isKidSafeChannel(ch);
  }
  function decadeOfRoom(id) {
    var r = ROOMS.filter(function (x) { return x.id === id; })[0];
    return (r && r.decade) || "90s";
  }
  function decadeById(id) {
    return DECADES.filter(function (d) { return d.id === id; })[0] || DECADES.filter(function (d) { return d.id === "90s"; })[0] || DECADES[0];
  }
  function builtinForDecade(decade) {
    return BUILTIN.filter(function (c) { return channelInDecade(c, decade) && allowedByKids(c); });
  }
  function channelFitsDecade(ch, decade) {
    if (!ch) return false;
    if (ch.custom) return true;
    return channelInDecade(ch, decade);
  }
  function everyChannels() {
    var saved = state.decade;
    var out = [];
    DECADES.forEach(function (d) {
      state.decade = d.id;
      allChannels().forEach(function (c) {
        if (!out.some(function (x) { return x.id === c.id; })) out.push(c);
      });
    });
    state.decade = saved;
    return out;
  }
  function allChannels() {
    var decade = (state && state.decade) || "90s";
    var list = builtinForDecade(decade).map(function (c) { return Object.assign({ custom: false }, c); });
    var used = {};
    BUILTIN.forEach(function (c) { used[c.num] = true; });
    var next = CUSTOM_NUM_START;
    customChannels().forEach(function (c) {
      var num = c.num;
      if (!num || used[num]) { while (used[next]) next++; num = next; }
      used[num] = true;
      list.push({ id: c.id, num: num, call: "MY" + num, name: c.name, desc: "Your channel", items: c.items, custom: true });
    });
    sessionChannels.forEach(function (c) {
      var num = c.num;
      if (!num || used[num]) { while (used[next]) next++; num = next; }
      used[num] = true;
      list.push({ id: c.id, num: num, call: "SHR" + num, name: c.name, desc: "Shared (this visit only)", items: c.items, custom: true, temp: true });
    });
    return list.sort(function (a, b) { return a.num - b.num; });
  }
  function findChannel(id) {
    var rid = resolveChannelId(id);
    var hit = BUILTIN.filter(function (c) { return c.id === rid; })[0];
    if (hit) return Object.assign({ custom: false }, hit);
    return everyChannels().filter(function (c) { return c.id === rid; })[0] || null;
  }
  function findByNum(n) {
    // Channel numbers are unique across the guide.
    var hits = guideChannels().filter(function (c) { return c.num === n; });
    if (!hits.length) return null;
    var here = hits.filter(function (c) { return !c.custom && decadeOfChannel(c) === state.decade; })[0];
    if (here) return here;
    var cur = findChannel(state.channel);
    if (cur && !cur.custom) {
      var same = hits.filter(function (c) { return !c.custom && decadeOfChannel(c) === decadeOfChannel(cur); })[0];
      if (same) return same;
    }
    return hits.filter(function (c) { return c.custom; })[0] || hits[0];
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function itemDur(it) {
    if (it.list || it.live) return 0; // Live streams have no fixed duration; ignore any duration saved earlier.
    return it.dur || (it.yt && state.durs[it.yt]) || 0;
  }

  // Items as they play. A YouTube playlist entry is expanded into its videos once the
  // player has reported the playlist contents, so playlist channels follow the live schedule too.
  var failedLive = {};
  var failedLiveChannel = {};
  function liveEl() { return $("livePlayer"); }
  function showLiveEmbed(ytChannelId) {
    var f = liveEl(), box = $("screenBox");
    if (!f || !ytChannelId) return false;
    showDm(false); showArchive(false);
    try { if (player && playerReady) player.stopVideo(); } catch (e) {}
    f.hidden = false;
    if (box) box.classList.add("live-on");
    var mute = (state && (state.muted || state.volume === 0 || radioOn)) ? 1 : 0;
    f.src = "https://www.youtube.com/embed/live_stream?channel=" + encodeURIComponent(ytChannelId) + "&autoplay=1&mute=" + mute + "&playsinline=1&rel=0";
    return true;
  }
  function hideLiveEmbed() {
    var f = liveEl(), box = $("screenBox");
    if (f) { f.hidden = true; f.removeAttribute("src"); }
    if (box) box.classList.remove("live-on");
  }
  var movieMode = null;
  var radioOn = false;
  var manualHold = false;
  var userPaused = false; // pause or manual seek; drift correction must not undo it // { movie, startedAt } while a picked movie plays from the beginning
  function playItems(ch) {
    var out = [];
    var source = ch.items || [];
    var usable = source.filter(function (it) { return !(it.live && it.yt && failedLive[it.yt]); });
    if (!usable.length) usable = source;
    usable.forEach(function (it, src) {
      var pl = it.list && state.playlists[it.list];
      if (pl && pl.length) {
        pl.forEach(function (v, k) {
          out.push({ yt: v.yt, title: v.title || ((it.title || "YouTube playlist") + " (" + (k + 1) + "/" + pl.length + ")"), by: it.by || "", dur: v.dur || state.durs[v.yt] || 0, src: src, fromList: it.list });
        });
      } else {
        out.push(Object.assign({ src: src }, it));
      }
    });
    return out;
  }

  // Where a channel is in its schedule at time t (ms).
  function scheduleAt(ch, t) {
    var items = playItems(ch);
    if (!items.length) return null;
    var durs = items.map(itemDur);
    if (durs.some(function (d) { return !d; })) return { index: 0, offset: 0, unknown: true, dur: 0 };
    var total = durs.reduce(function (a, b) { return a + b; }, 0);
    if (ch && ch.id === "intro") return { index: 0, offset: 0, dur: durs[0], unknown: false, total: total };
    var sec = ((t - EPOCH) / 1000) % total;
    if (sec < 0) sec += total;
    for (var i = 0; i < items.length; i++) {
      if (sec < durs[i]) return { index: i, offset: sec, dur: durs[i], unknown: false, total: total };
      sec -= durs[i];
    }
    return { index: 0, offset: 0, dur: durs[0], unknown: false, total: total };
  }

  // ---------- YouTube player ----------
  var player = null, playerReady = false, apiReady = false, pendingTune = null;
  var tuned = false; // user has turned the TV on (allows sound later)
  var current = { chId: null, index: -1, key: null };
  var loadToken = 0;

  window.onYouTubeIframeAPIReady = function () {
    apiReady = true;
    // Build the player shell now, before the viewer taps, so the first loadVideoById can run
    // inside the tap itself instead of after an asynchronous player setup.
    if (!player) { try { ensurePlayer(function () {}); } catch (e) {} }
    if (pendingTune && playerReady) { var p = pendingTune; pendingTune = null; tune(p.chId, p.opts); }
  };
  function loadApi() {
    if (window.YT && window.YT.Player) { apiReady = true; return; }
    var s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.onerror = function () { setNowStatus("YouTube's player could not load. Check the internet connection."); };
    document.head.appendChild(s);
  }

  // Hosted video files: absolute http(s) URLs, or same-site paths like "intro.mp4" resolved against the current page at runtime.
  function isFileSrc(it) { return !!(it && typeof it.src === "string" && (/^https?:\/\//.test(it.src) || (/^[\w./-]+\.(mp4|webm)$/i.test(it.src) && it.src.indexOf("..") < 0 && it.src.charAt(0) !== "/"))); }
  function fileSrcUrl(src) {
    if (/^https?:\/\//.test(src)) return src;
    try { return new URL(src, location.href).href; } catch (e) { return src; }
  }
  function itemKey(it) { return isFileSrc(it) ? "src:" + it.src : (it.dm ? "dm:" + it.dm : (it.ia ? "ia:" + it.ia : (it.list ? "list:" + it.list : "v:" + it.yt))); }

  function ensurePlayer(cb) {
    if (player && playerReady) return cb();
    if (!apiReady) { pendingTune = { chId: state.channel, opts: { cb: cb } }; return; }
    if (player) { pendingTune = { chId: state.channel, opts: { cb: cb } }; return; }
    player = new YT.Player("player", {
      host: "https://www.youtube.com",
      width: "100%", height: "100%",
      playerVars: { autoplay: 1, mute: 1, controls: 0, disablekb: 1, fs: 0, iv_load_policy: 3, playsinline: 1, rel: 0, enablejsapi: 1, origin: location.origin && location.origin !== "null" ? location.origin : undefined },
      events: {
        onReady: function () {
          playerReady = true;
          try { player.setVolume(state.volume); if (state.muted) player.mute(); } catch (e) {}
          fitVideo();
          var p = pendingTune; pendingTune = null;
          if (p && p.opts && p.opts.cb) p.opts.cb();
          else if (p) tune(p.chId, p.opts || {});
          else if (cb) cb();
        },
        onStateChange: onPlayerState,
        onError: onPlayerError
      }
    });
  }

  // Fit the whole YouTube player inside the CRT glass without cropping, so YouTube's own
  // controls and branding are never cut off. Widescreen video is letterboxed by the player,
  // like a widescreen tape on a 4:3 TV. Nothing is drawn on top of the player.
  function fitVideo() {
    var ifr = $("screenBox").querySelector("iframe");
    if (!ifr) return;
    ifr.style.width = "100%";
    ifr.style.height = "100%";
    ifr.style.left = "0px";
    ifr.style.top = "0px";
  }

  function setNowStatus(t) { $("nowStatus").textContent = t || ""; }



  var dmState = { paused: false, time: 0, duration: 0 };
  var dmAnalyticsPlaying = false;
  function dmEl() { return $("dmPlayer"); }
  function dmShowing() {
    var f = dmEl();
    return !!(f && !f.hidden);
  }
  function showDm(on) {
    var f = dmEl();
    var box = $("screenBox");
    if (f) f.hidden = !on;
    if (box) box.classList.toggle("dm-on", !!on);
    if (!on && f) f.removeAttribute("src");
  }
  function dmCommand(command, value) {
    var f = dmEl();
    if (!f || !f.contentWindow) return;
    var msg = { command: command };
    if (value !== undefined) msg.parameter = value;
    try { f.contentWindow.postMessage(JSON.stringify(msg), "*"); } catch (e) {}
  }
  window.addEventListener("message", function (e) {
    if (!e || typeof e.data !== "string" || e.data.indexOf("event=") !== 0 && e.data.charAt(0) !== "{") return;
    var data = null;
    try {
      if (e.data.charAt(0) === "{") data = JSON.parse(e.data);
      else {
        data = {};
        e.data.split("&").forEach(function (part) {
          var kv = part.split("=");
          data[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || "");
        });
      }
    } catch (err) { return; }
    if (!data) return;
    if (data.event === "timeupdate" && data.time != null) dmState.time = Number(data.time) || 0;
    if (data.event === "durationchange" && data.duration != null) dmState.duration = Number(data.duration) || dmState.duration;
    if (data.event === "pause") dmState.paused = true;
    if (data.event === "play" || data.event === "playing") dmState.paused = false;
    if (dmEl() && e.source === dmEl().contentWindow) {
      if (data.event === "play" || data.event === "playing") { dmAnalyticsPlaying = true; evSync(); }
      if (data.event === "pause" || data.event === "ended" || data.event === "waiting") { dmAnalyticsPlaying = false; evSync(); }
    }
  });

  var dmHeldSrc = "";
  function playDm(it, offset) {
    var f = dmEl();
    if (!f) return;
    showArchive(false);
    try { if (player && playerReady) player.stopVideo(); } catch (e) {}
    showDm(true);
    dmState = { paused: false, time: offset || 0, duration: it.dur || 0 };
    dmAnalyticsPlaying = false;
    var start = Math.max(0, Math.floor(offset || 0));
    var dmSrc = "https://geo.dailymotion.com/player/x2dszu5.html?video=" + encodeURIComponent(it.dm) + "&autoplay=true&mute=true&startTime=" + start;
    if (radioOn) {
      dmHeldSrc = dmSrc;
      f.removeAttribute("src");
    } else {
      dmHeldSrc = "";
      f.src = dmSrc;
    }
  }

  function archiveEl() { return $("archivePlayer"); }
  function showArchive(on) {
    if (on && typeof showDm === "function") showDm(false);
    var v = archiveEl();
    var box = $("screenBox");
    if (v) v.hidden = !on;
    if (box) box.classList.toggle("archive-on", !!on);
    if (!on && v) { try { v.pause(); } catch (e) {} }
  }
  function archiveUrl(it) {
    if (isFileSrc(it)) return fileSrcUrl(it.src);
    return "https://archive.org/download/" + encodeURIComponent(it.ia) + "/" + encodeURIComponent(it.file);
  }
  function applyArchiveSound() {
    var v = archiveEl();
    if (!v) return;
    v.muted = !!(state.muted || state.volume === 0 || radioOn);
    v.volume = Math.max(0, Math.min(1, (state.volume || 0) / 100));
  }
  function playArchive(it, offset) {
    var v = archiveEl();
    if (!v) return;
    showArchive(true);
    try { if (player && playerReady) player.stopVideo(); } catch (e) {}
    var url = archiveUrl(it);
    // Same files with a version suffix so returning visitors don't reuse a cached older intro.
    if (it && it.src === "intro.mp4") url = fileSrcUrl("intro.mp4?v=55");
    if (it && it.src === "intro.mp4") v.setAttribute("poster", fileSrcUrl("poster.jpg?v=55")); else v.removeAttribute("poster");
    if (v.getAttribute("src") !== url) v.src = url;
    var start = Math.max(0, offset || 0);
    if (it && it.src === "intro.mp4" && !movieMode) {
      v.playsInline = true;
      v.defaultMuted = true;
      v.setAttribute("muted", "");
      applyArchiveSound();
      if (v.defaultMuted && !v.muted) { v.defaultMuted = false; v.removeAttribute("muted"); }
      try { if (v.currentTime > 0 || v.ended) v.currentTime = start; } catch (e) {}
      var introToken = loadToken;
      var blocked = function (err) {
        if (introToken !== loadToken || state.channel !== "intro" || movieMode || !state.power) return;
        if (err && err.name === "AbortError") return;
        if (introAutoTrying) {
          introAutoTrying = false;
          tuned = false;
          try { v.pause(); } catch (e) {}
          layout();
          renderNow();
        } else {
          setNowStatus("Tap the TV to start the intro.");
        }
      };
      try {
        var introPlay = v.play();
        if (introPlay && introPlay.then) introPlay.then(function () {
          if (introToken === loadToken) { introAutoTrying = false; syncIntroControls(); }
        }, blocked);
        else introAutoTrying = false;
      } catch (e) { blocked(e); }
      return;
    }
    var go = function () {
      try { if (start > 0 && isFinite(v.duration)) v.currentTime = Math.min(start, Math.max(0, v.duration - 0.5)); } catch (e) {}
      applyArchiveSound();
      var p = v.play();
      if (p && p.catch) p.catch(function () { setNowStatus("Tap the TV to start this archive video."); });
    };
    if (v.readyState >= 1) go();
    else v.onloadedmetadata = go;
  }
  function playYouTubeItem(it, offset) {
    showArchive(false);
    if (typeof showDm === "function") showDm(false);
    if (!player || !playerReady) return;
    if (it.list) player.loadPlaylist({ list: it.list, listType: "playlist", index: 0 });
    else if (it.live) player.loadVideoById({ videoId: it.yt });
    else player.loadVideoById({ videoId: it.yt, startSeconds: Math.max(0, (offset || 0) - 0.5) });
    applySound();
  }
  function movieButton() {
    var b = $("btnMovies");
    if (b) b.hidden = false;
    if ($("btnMoviesMore")) $("btnMoviesMore").hidden = false;
    if ($("btnMoviesStage")) $("btnMoviesStage").hidden = document.body.classList.contains("streamer");
    var layer = $("shelfLayer");
    if (layer) layer.hidden = state.room !== "store" || document.body.classList.contains("streamer");
    var back = $("btnBackLive");
    if (back) back.hidden = !movieMode;
  }


  var MOVIES = window.EDGEVISION_MOVIES || [];
  var movieGenre = "all";

  var MOVIE_PROGRESS_KEY = "edgevision.movieProgress";
  function readMovieProgress() {
    try { return JSON.parse(localStorage.getItem(MOVIE_PROGRESS_KEY) || "{}") || {}; } catch (e) { return {}; }
  }
  function writeMovieProgress(map) {
    try { localStorage.setItem(MOVIE_PROGRESS_KEY, JSON.stringify(map)); } catch (e) {}
  }
  function formatMovieTime(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    var mm = (h ? String(m).padStart(2, "0") : String(m));
    return (h ? h + ":" : "") + mm + ":" + String(s).padStart(2, "0");
  }
  function moviePosition() {
    try {
      if (typeof dmShowing === "function" && dmShowing()) return dmState.time || 0;
      if (archiveShowing()) { var v = archiveEl(); return v ? (v.currentTime || 0) : 0; }
      if (player && playerReady && player.getCurrentTime) return player.getCurrentTime() || 0;
    } catch (e) {}
    return 0;
  }
  function movieDurationNow() {
    try {
      if (typeof dmShowing === "function" && dmShowing()) return dmState.duration || 0;
      if (archiveShowing()) { var v = archiveEl(); return v && isFinite(v.duration) ? v.duration : 0; }
      if (player && playerReady && player.getDuration) return player.getDuration() || 0;
    } catch (e) {}
    return 0;
  }
  function savedMovieTime(id) {
    var row = readMovieProgress()[id];
    if (!row || !(row.t > 15)) return 0;
    if (row.d && row.t > row.d - 30) return 0;
    return row.t;
  }
  function saveMovieProgress() {
    if (!movieMode || !movieMode.movie) return;
    var id = movieMode.movie.id;
    var t = moviePosition();
    var d = movieDurationNow() || movieMode.movie.dur || 0;
    var map = readMovieProgress();
    if (movieMode.resumeTarget && t < 8 && movieMode.resumeTarget > 15) return;
    if (d && t > d - 30) { delete map[id]; writeMovieProgress(map); return; }
    if (t < 15) return;
    map[id] = { t: Math.floor(t), d: Math.floor(d || 0), at: Date.now(), title: movieMode.movie.title || "Movie" };
    writeMovieProgress(map);
  }
  function clearMovieProgress(id) {
    var map = readMovieProgress();
    delete map[id];
    writeMovieProgress(map);
  }
  function renderContinueWatching() {
    var box = $("continueWatching");
    if (!box) return;
    var map = readMovieProgress();
    var rows = MOVIES.map(function (m) {
      if (state && state.kidsMode && !m.kids) return null;
      var t = savedMovieTime(m.id);
      return t ? { m: m, t: t, at: (map[m.id] && map[m.id].at) || 0 } : null;
    }).filter(Boolean).sort(function (a, b) { return b.at - a.at; });
    if (!rows.length) { box.hidden = true; box.innerHTML = ""; return; }
    box.hidden = false;
    box.innerHTML = "<h3>Continue watching</h3>";
    rows.slice(0, 8).forEach(function (row) {
      var wrap = document.createElement("div");
      wrap.className = "continue-row";
      var resume = document.createElement("button");
      resume.type = "button";
      resume.className = "continue-resume";
      resume.dataset.resumeMovie = row.m.id;
      resume.textContent = "Resume " + (row.m.title || "movie") + " from " + formatMovieTime(row.t);
      var restart = document.createElement("button");
      restart.type = "button";
      restart.className = "continue-restart";
      restart.dataset.restartMovie = row.m.id;
      restart.textContent = "Start over";
      wrap.appendChild(resume);
      wrap.appendChild(restart);
      box.appendChild(wrap);
    });
  }

  function playMovie(movie, resume) {
    if (!movie) return;
    if (movieMode && movieMode.movie && movieMode.movie.id !== movie.id) saveMovieProgress();
    manualHold = false;
    var startAt = 0;
    if (resume === "restart") clearMovieProgress(movie.id);
    else if (resume) startAt = savedMovieTime(movie.id);
    movieMode = { movie: movie, startedAt: Date.now(), resumeTarget: startAt };
    introAutoTrying = false;
    evSync();
    state.power = true;
    document.body.classList.remove("powered-off");
    tuned = true;
    $("tuneOverlay").hidden = true;
    if (movie.dm) {
      playDm(movie, startAt);
    } else if (movie.ia || isFileSrc(movie)) {
      playArchive(movie, startAt);
    } else {
      if (!playerReady) {
        var queued = movie;
        pendingTune = { chId: state.channel, opts: { cb: function () { playMovie(queued, resume); } } };
        if (!apiReady) loadApi();
        else ensurePlayer(function () { playMovie(queued, resume); });
        renderNow();
        movieButton();
        return;
      }
      showArchive(false);
      try { player.loadVideoById({ videoId: movie.yt, startSeconds: Math.floor(startAt) }); applySound(); } catch (e) {}
    }
    var fromText = startAt > 15 ? (" · resumed at " + formatMovieTime(startAt)) : " · from the beginning";
    setNowStatus((movie.ia || isFileSrc(movie)) ? ((movie.by || "Open video") + fromText) : ("Movie" + fromText));
    movieButton();
    renderNow();
    if (window.EV_ANALYTICS) {
      var analyticsMovie = window.EV_ANALYTICS.movieParams(movie, startAt > 0);
      if (analyticsMovie) evTrack("movie_play", analyticsMovie);
    }
  }
  var pendingMovie = null;
  function backToLive() {
    saveMovieProgress();
    movieMode = null;
    evSync();
    if (introStartup && state.channel === "intro") { showArchive(false); movieButton(); finishIntro(); return; }
    showArchive(false);
    tune(state.channel, { auto: true, leaveMovie: true });
    movieButton();
    renderNow();
  }
  var movieSort = "title";
  var movieShown = 0;
  var MOVIE_PAGE = 48;
  var movieFiltered = [];
  var movieCatalogState = "idle";
  var movieCatalogWait = [];
  var movieObserver = null;
  var movieById = null;

  function indexMovies() {
    movieById = {};
    MOVIES.forEach(function (m) { if (m && m.id) movieById[m.id] = m; });
  }
  function findMovie(id) {
    if (!movieById) indexMovies();
    return movieById[id] || null;
  }
  function applyMovieCatalog() {
    var extra = window.EDGEVISION_MOVIE_CATALOG;
    if (!Array.isArray(extra) || !extra.length) return;
    var seen = {};
    var merged = [];
    MOVIES.forEach(function (m) {
      if (!m || !m.id || seen[m.id]) return;
      seen[m.id] = true;
      merged.push(m);
    });
    extra.forEach(function (m) {
      if (!m || !m.id || seen[m.id]) return;
      seen[m.id] = true;
      merged.push(m);
    });
    MOVIES = merged;
    indexMovies();
    movieCatalogState = "ready";
  }
  function ensureMovieCatalog(cb) {
    if (movieCatalogState === "ready" || window.EDGEVISION_MOVIE_CATALOG) {
      if (movieCatalogState !== "ready") applyMovieCatalog();
      if (cb) cb();
      return;
    }
    if (cb) movieCatalogWait.push(cb);
    if (movieCatalogState === "loading") return;
    movieCatalogState = "loading";
    var sc = document.createElement("script");
    sc.src = "movies-catalog.js?v=55";
    sc.async = true;
    sc.onload = function () {
      applyMovieCatalog();
      var wait = movieCatalogWait; movieCatalogWait = [];
      wait.forEach(function (fn) { try { fn(); } catch (e) {} });
    };
    sc.onerror = function () {
      movieCatalogState = "error";
      var wait = movieCatalogWait; movieCatalogWait = [];
      wait.forEach(function (fn) { try { fn(); } catch (e) {} });
    };
    document.head.appendChild(sc);
  }
  function movieYear(m) {
    if (m && m.year) return Number(m.year) || 0;
    var t = (m && m.title) || "";
    var hit = t.match(/\((18|19|20)\d\d\)/);
    return hit ? Number(hit[0].slice(1, 5)) : 0;
  }
  function movieKidSafe(m) {
    return !!(m && m.kids);
  }
  function syncMovieGenres() {
    var box = $("movieGenres");
    if (!box) return;
    var kids = !!(state && state.kidsMode);
    var present = {};
    MOVIES.forEach(function (m) {
      if (kids && !movieKidSafe(m)) return;
      if (m.genre) present[m.genre] = true;
    });
    var order = ["Family", "Holiday", "Comedy", "Adventure", "Animation", "Classic", "Drama", "Romance", "Western", "Action", "Sci-Fi", "Thriller", "Horror", "Documentary", "Kids"];
    var labels = { Classic: "Classic archive", Kids: "Kids picks" };
    var html = '<button class="guide-cat' + (movieGenre === "all" ? " on" : "") + '" type="button" data-genre="all">All</button>';
    html += '<button class="guide-cat' + (movieGenre === "kids" ? " on" : "") + '" type="button" data-genre="kids">Kids</button>';
    order.forEach(function (g) {
      if (!present[g]) return;
      if (kids && (g === "Horror" || g === "Thriller")) return;
      html += '<button class="guide-cat' + (movieGenre === g ? " on" : "") + '" type="button" data-genre="' + g + '">' + (labels[g] || g) + "</button>";
    });
    box.innerHTML = html;
    if (kids && (movieGenre === "Horror" || movieGenre === "Thriller")) movieGenre = "all";
  }
  function movieCard(m) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "movie-card";
    b.dataset.movie = m.id;
    var img = m.yt ? "https://i.ytimg.com/vi/" + m.yt + "/hqdefault.jpg" : (m.thumb || (m.ia ? "https://archive.org/services/img/" + encodeURIComponent(m.ia) : ""));
    var mins = m.dur ? Math.round(m.dur / 60) + " min" : "";
    b.innerHTML = '<img alt="" loading="lazy" decoding="async" src="' + img + '">' +
      '<span class="movie-meta"><b>' + escapeHtml(m.title || "Movie") + '</b><small>' + escapeHtml((m.by || "") + (mins ? " · " + mins : "") + " · " + (m.genre || "")) + (m.adFree ? " · no ads" : "") + "</small></span>";
    return b;
  }
  function appendMoviePage() {
    var list = $("movieList");
    if (!list) return;
    var more = $("movieMore");
    if (more) more.remove();
    var end = Math.min(movieFiltered.length, movieShown + MOVIE_PAGE);
    var frag = document.createDocumentFragment();
    for (var i = movieShown; i < end; i++) frag.appendChild(movieCard(movieFiltered[i]));
    movieShown = end;
    list.appendChild(frag);
    if (movieShown < movieFiltered.length) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.id = "movieMore";
      btn.className = "movie-more";
      btn.textContent = "Show more movies";
      list.appendChild(btn);
      if (movieObserver) movieObserver.observe(btn);
    }
    var count = $("movieCount");
    if (count) {
      var total = movieFiltered.length;
      count.textContent = total ? ("Showing " + movieShown + " of " + total + (total === 1 ? " movie" : " movies")) : "";
    }
  }
  function buildMovieFilter() {
    var q = ($("movieSearch") && $("movieSearch").value || "").trim().toLowerCase();
    var kids = !!(state && state.kidsMode);
    var out = [];
    MOVIES.forEach(function (m) {
      if (kids && !movieKidSafe(m)) return;
      if (movieGenre === "kids" && !movieKidSafe(m)) return;
      if (movieGenre !== "all" && movieGenre !== "kids" && m.genre !== movieGenre) return;
      if (q) {
        var hay = ((m.title || "") + " " + (m.by || "") + " " + (m.genre || "") + " " + (m.year || "")).toLowerCase();
        if (hay.indexOf(q) < 0) return;
      }
      out.push(m);
    });
    var sort = movieSort || "title";
    out.sort(function (a, b) {
      if (sort === "year-desc" || sort === "year-asc") {
        var ya = movieYear(a), yb = movieYear(b);
        if (!ya && yb) return 1;
        if (ya && !yb) return -1;
        if (ya !== yb) return sort === "year-desc" ? yb - ya : ya - yb;
      } else if (sort === "long" || sort === "short") {
        var da = Number(a.dur) || 0, db = Number(b.dur) || 0;
        if (da !== db) return sort === "long" ? db - da : da - db;
      }
      return String(a.title || "").localeCompare(String(b.title || ""), undefined, { sensitivity: "base" });
    });
    return out;
  }
  function renderMovies() {
    var list = $("movieList");
    if (!list) return;
    if (movieCatalogState !== "ready") {
      if (movieCatalogState !== "error") {
        list.innerHTML = '<p class="hint">Loading movies…</p>';
        ensureMovieCatalog(function () { renderMovies(); renderContinueWatching(); });
        return;
      }
    }
    syncMovieGenres();
    movieFiltered = buildMovieFilter();
    movieShown = 0;
    list.innerHTML = "";
    if (!movieFiltered.length) {
      list.innerHTML = '<p class="hint">No movies match.</p>';
      if ($("movieCount")) $("movieCount").textContent = "";
      return;
    }
    appendMoviePage();
  }
  function openMovies() {
    renderMovies();
    renderContinueWatching();
    openSheet("movieSheet");
  }

  function tune(chId, opts) {
    opts = opts || {};
    if (movieMode && opts.auto && !opts.leaveMovie) { renderNow(); return; }
    if (manualHold && opts.auto && !opts.leaveMovie) { renderNow(); return; }
    if (!opts.keepHold) { manualHold = false; userPaused = false; }
    if (!opts.keepMovie) movieMode = null;
    var ch = findChannel(chId) || allChannels()[0];
    state.channel = ch.id;
    evSync();
    if (!state.power) { current.chId = ch.id; renderNow(); return; }
    if (!tuned && !opts.auto) { renderNow(); return; }
    if (!playerReady) {
      // The local intro does not need to wait for YouTube.
      if (ch.id === "intro" && archiveEl()) {
        pendingTune = null;
      } else {
        if (!apiReady) { pendingTune = { chId: ch.id, opts: {} }; loadApi(); renderNow(); return; }
        ensurePlayer(function () { tune(ch.id, opts); });
        renderNow();
        return;
      }
    } else if (ch.id === "intro") {
      pendingTune = null;
    }
    var items = playItems(ch);
    var pos = scheduleAt(ch, Date.now());
    if (!pos) { setNowStatus("This channel has no videos yet."); renderNow(); return; }
    var it = items[pos.index];
    var token = ++loadToken;
    current = { chId: ch.id, index: pos.index, key: itemKey(it), token: token, startedAt: Date.now(), expectOffset: pos.offset };
    hideLiveEmbed();
    try {
      if (it.dm) playDm(it, pos.offset);
      else if (it.ia || isFileSrc(it)) playArchive(it, pos.offset);
      else playYouTubeItem(it, pos.offset);
    } catch (e) { setNowStatus("The player had a problem loading this channel."); }
    if (it.live) setNowStatus("Live stream");
    else if (it.ia || isFileSrc(it)) setNowStatus((it.by || "Open video") + (it.adFree ? " · no ads" : ""));
    else setNowStatus(pos.unknown ? "Learning this channel's timing…" : "");
    movieButton();
    renderNow();
  }

  function onPlayerState(e) {
    setTimeout(evSync, 0);
    var S = YT.PlayerState;
    if (e.data === S.PLAYING) {
      errorSkips = 0;
      setNowStatus("");
      learnPlaylist();
      learnDuration();
      checkDrift();
      applySound();
    }
    if (e.data === S.ENDED) {
      if (movieMode) { if (movieMode.movie) clearMovieProgress(movieMode.movie.id); setNowStatus("Movie finished. Back to live TV when you are ready."); return; }
      var ch = findChannel(current.chId);
      var endedItems = ch ? playItems(ch) : [];
      var endedIt = endedItems[current.index];
      if (endedIt && endedIt.live && endedIt.yt) failedLive[endedIt.yt] = true;
      if (ch) tune(ch.id, { auto: true });
    }
  }
  var errorSkips = 0;
  function onPlayerError(e) {
    if (movieMode) { setNowStatus("This movie can't play here (YouTube code " + e.data + ")."); return; }
    var ch = findChannel(current.chId);
    if (!ch) return;
    var liveItems = playItems(ch);
    var liveIt = liveItems[current.index];
    if (liveIt && liveIt.live && liveIt.yt) {
      failedLive[liveIt.yt] = true;
      if (ch.ytChannelId && !failedLiveChannel[ch.id]) {
        failedLiveChannel[ch.id] = true;
        setNowStatus("Switching to channel's live stream…");
        if (showLiveEmbed(ch.ytChannelId)) return;
      }
      setNowStatus("The live stream isn't available. Playing the fallback…");
      tune(ch.id, { auto: true });
      return;
    }
    var items = playItems(ch);
    var it = items[current.index];
    errorSkips++;
    setNowStatus("This video can't play here (YouTube code " + e.data + "). Skipping ahead…");
    if (errorSkips > items.length) { setNowStatus("None of the videos on this channel can play here right now."); errorSkips = 0; return; }
    // Skip to the next item by playing it from the start; the schedule resumes on the next change.
    var next = (current.index + 1) % items.length;
    var nit = items[next];
    current.index = next; current.key = itemKey(nit);
    try {
      if (nit.dm) playDm(nit, 0);
      else if (nit.ia || isFileSrc(nit)) playArchive(nit, 0);
      else if (nit.list) player.loadPlaylist({ list: nit.list, listType: "playlist" });
      else if (nit.live) player.loadVideoById({ videoId: nit.yt });
      else player.loadVideoById({ videoId: nit.yt, startSeconds: 0 });
    } catch (x) {}
  }

  // Each video may trigger at most one rescheduling reload per channel, so repeated PLAYING events can't loop.
  var learnedDurationRetunes = {};
  function learnDuration() {
    var ch = findChannel(current.chId);
    if (!ch || !player || movieMode) return;
    var items = playItems(ch);
    var it = items[current.index];
    if (!it || it.list || it.live || it.dur || it.dm || it.ia || isFileSrc(it) || !it.yt) return;
    if (state.durs[it.yt] > 0) return; // Already learned; keep playing.
    var d = 0;
    try {
      var vd = player.getVideoData && player.getVideoData();
      if (vd && vd.video_id && vd.video_id !== it.yt) return; // Stale data from the previous video.
      if (vd && vd.isLive) return;
      d = player.getDuration();
    } catch (e) {}
    d = Math.round(Number(d) || 0);
    if (isFinite(d) && d > 0) {
      state.durs[it.yt] = d;
      var c = state.custom.filter(function (x) { return x.id === ch.id; })[0];
      if (c) c.items.forEach(function (ci) { if (ci.yt === it.yt && !ci.dur) ci.dur = d; });
      if (it.fromList && state.playlists[it.fromList]) state.playlists[it.fromList].forEach(function (v) { if (v.yt === it.yt) v.dur = d; });
      save();
      // Now that timing is known, join the live schedule point, but only once.
      var key = ch.id + "|" + it.yt;
      if (learnedDurationRetunes[key]) return;
      learnedDurationRetunes[key] = true;
      var pos = scheduleAt(ch, Date.now());
      if (pos && !pos.unknown && !manualHold) tune(ch.id, { auto: true });
    }
  }

  // When an unexpanded playlist is playing, record its video list (and the current video's
  // duration), then rejoin the channel at the live schedule point.
  function learnPlaylist() {
    var ch = findChannel(current.chId);
    if (!ch || !player) return;
    var it = playItems(ch)[current.index];
    if (!it || !it.list || (state.playlists[it.list] && state.playlists[it.list].length)) return;
    var ids = null;
    try { ids = player.getPlaylist(); } catch (e) {}
    if (!ids || !ids.length) return;
    var vid = null, d = 0;
    try { var vd = player.getVideoData(); vid = vd && vd.video_id; d = player.getDuration(); } catch (e) {}
    state.playlists[it.list] = ids.slice(0, 200).map(function (id) {
      var dur = state.durs[id] || 0;
      if (id === vid && d > 0) { dur = Math.round(d); state.durs[id] = dur; }
      return { yt: id, dur: dur };
    });
    save();
    if (!manualHold) tune(ch.id, { auto: true });
  }

  // Keep playback close to the channel's schedule (e.g. after buffering or a skipped video).

  function archiveShowing() {
    var v = archiveEl();
    return !!(v && !v.hidden);
  }
  function currentPlayItem() {
    if (movieMode && movieMode.movie) return movieMode.movie;
    var ch = findChannel(current.chId || state.channel);
    if (!ch) return null;
    var items = playItems(ch);
    return items[current.index] || null;
  }
  function isLiveItem() {
    var it = currentPlayItem();
    return !!(it && it.live);
  }
  function playbackPaused() {
    if (dmShowing()) return !!dmState.paused;
    if (archiveShowing()) {
      var v = archiveEl();
      return !!(v && v.paused);
    }
    if (userPaused) return true;
    try {
      if (player && playerReady && player.getPlayerState) return player.getPlayerState() === 2;
    } catch (e) {}
    return false;
  }
  function syncTransport() {
    var paused = playbackPaused();
    var label = paused ? "Play" : "Pause";
    ["rbPause", "fsPause"].forEach(function (id) {
      var b = $(id);
      if (!b) return;
      b.textContent = label;
      b.setAttribute("aria-label", label);
    });
    var showLive = !!(manualHold || movieMode);
    ["rbLive", "fsLive"].forEach(function (id) {
      var b = $(id);
      if (b) b.hidden = !showLive;
    });
    var ft = $("fullTransport");
    if (ft) ft.hidden = !(isTvFull() || (typeof isRoomFull === "function" && isRoomFull()));
  }
  function togglePause() {
    if (!state.power) return;
    manualHold = true;
    if (dmShowing()) {
      if (dmState.paused) { userPaused = false; dmState.paused = false; dmCommand("play"); }
      else { userPaused = true; dmState.paused = true; dmCommand("pause"); }
    } else if (archiveShowing()) {
      var v = archiveEl();
      if (v.paused) { userPaused = false; var p = v.play(); if (p && p.catch) p.catch(function () {}); }
      else { userPaused = true; v.pause(); }
    } else if (player && playerReady) {
      try {
        if (userPaused || player.getPlayerState() === 2) { userPaused = false; player.playVideo(); }
        else { userPaused = true; player.pauseVideo(); }
      } catch (e) {}
    }
    syncTransport();
    evSync();
    setNowStatus(playbackPaused() ? "Paused" : "");
  }
  function seekBy(delta) {
    if (!state.power) return;
    if (isLiveItem()) {
      setNowStatus("This is a live stream, so rewind and fast forward aren't available.");
      return;
    }
    manualHold = true;
    if (dmShowing()) {
      var next = (dmState.time || 0) + delta;
      if (next < 0) next = 0;
      if (dmState.duration && next > dmState.duration - 0.5) next = Math.max(0, dmState.duration - 0.5);
      dmState.time = next;
      dmCommand("seek", next);
    } else if (archiveShowing()) {
      var v = archiveEl();
      var dur = isFinite(v.duration) ? v.duration : null;
      var next = (v.currentTime || 0) + delta;
      if (next < 0) next = 0;
      if (dur && next > dur - 0.5) next = Math.max(0, dur - 0.5);
      try { v.currentTime = next; } catch (e) {}
    } else if (player && playerReady) {
      try {
        var ct = player.getCurrentTime() || 0;
        var d = player.getDuration() || 0;
        var n = ct + delta;
        if (n < 0) n = 0;
        if (d && n > d - 0.5) n = Math.max(0, d - 0.5);
        player.seekTo(n, true);
      } catch (e) {}
    }
    syncTransport();
    setNowStatus(delta < 0 ? "Rewound 30 seconds" : "Skipped ahead 30 seconds");
  }
  function returnToLive() {
    manualHold = false;
    userPaused = false;
    if (movieMode) { backToLive(); syncTransport(); return; }
    tune(state.channel, { auto: true, leaveMovie: true });
    if (dmShowing()) { dmState.paused = false; dmCommand("play"); }
    else if (archiveShowing()) { try { archiveEl().play(); } catch (e) {} }
    else if (player && playerReady) { try { player.playVideo(); } catch (e) {} }
    syncTransport();
  }

  function checkDrift() {
    if (movieMode || manualHold) return;
    var ch = findChannel(current.chId);
    if (!ch || !state.power) return;
    // The intro always plays from its own start, so it has no schedule position to drift back to.
    if (ch.id === "intro") return;
    var items0 = playItems(ch);
    var curIt = items0[current.index];
    if (curIt && curIt.live) return;
    if (curIt && (curIt.ia || isFileSrc(curIt))) {
      var v = archiveEl();
      var posA = scheduleAt(ch, Date.now());
      if (!v || !posA || posA.unknown) return;
      try {
        if (posA.index !== current.index) { tune(ch.id, { auto: true }); return; }
        if (Math.abs(v.currentTime - posA.offset) > 8 && Date.now() - (current.startedAt || 0) > 4000) v.currentTime = posA.offset;
      } catch (e) {}
      return;
    }
    if (!player) return;
    var pos = scheduleAt(ch, Date.now());
    if (!pos || pos.unknown) return;
    var items = playItems(ch);
    var it = items[pos.index];
    if (it.list) { learnPlaylist(); return; }
    try {
      if (pos.index !== current.index || itemKey(it) !== current.key) {
        if (Date.now() - (current.startedAt || 0) > 4000) tune(ch.id, { auto: true });
        return;
      }
      var ct = player.getCurrentTime();
      if (Math.abs(ct - pos.offset) > 6 && Date.now() - (current.startedAt || 0) > 4000) player.seekTo(pos.offset, true);
    } catch (e) {}
  }

  function applySound() {
    applyArchiveSound();
    if (!player || !playerReady) {
      if ($("rbMute")) {
        $("rbMute").textContent = (state.muted || state.volume === 0) ? "SOUND" : "MUTE";
        $("rbMute").setAttribute("aria-label", (state.muted || state.volume === 0) ? "Turn sound on" : "Mute");
      }
      syncIntroControls();
      return;
    }
    try {
      player.setVolume(state.volume);
      if (state.muted || state.volume === 0 || radioOn) player.mute(); else player.unMute();
    } catch (e) {}
    syncIntroControls();
    $("rbMute").textContent = (state.muted || state.volume === 0) ? "SOUND" : "MUTE";
    $("rbMute").setAttribute("aria-label", (state.muted || state.volume === 0) ? "Turn sound on" : "Mute");
  }

  // ---------- rendering ----------
  function roomById(id) { return ROOMS.filter(function (r) { return r.id === id; })[0] || ROOMS[0]; }

  function renderDecades() {
    var wrap = $("decadeSwitch");
    if (!wrap) return;
    wrap.innerHTML = "";
    DECADES.forEach(function (d) {
      var b = document.createElement("button");
      b.type = "button";
      b.dataset.decade = d.id;
      b.className = state.decade === d.id ? "on" : "";
      b.setAttribute("aria-pressed", state.decade === d.id ? "true" : "false");
      b.textContent = d.label;
      b.addEventListener("click", function () { setDecade(d.id); });
      wrap.appendChild(b);
    });
  }
  function rememberDecade() {
    if (!state.decadeMemory || typeof state.decadeMemory !== "object") state.decadeMemory = {};
    state.decadeMemory[state.decade] = { room: state.room, channel: state.channel };
  }
  function setDecade(id, opts) {
    opts = opts || {};
    var d = decadeById(id);
    if (!opts.force && state.decade === d.id && decadeOfRoom(state.room) === d.id) {
      renderDecades();
      return;
    }
    var previousAnalyticsDecade = state.decade;
    if (state.decade !== d.id) rememberDecade();
    state.decade = d.id;
    var mem = state.decadeMemory[d.id] || {};
    var room = opts.room || mem.room || d.defaultRoom;
    if (decadeOfRoom(room) !== d.id) room = d.defaultRoom;
    var chId = opts.channel || mem.channel || d.defaultChannel;
    var ch = findChannel(chId);
    if (!channelFitsDecade(ch, d.id)) chId = d.defaultChannel;
    setRoom(room);
    if (state.channel !== chId) changeChannel(chId, { auto: true });
    else { renderNow(); renderDecades(); }
    save();
    if (previousAnalyticsDecade !== state.decade) {
      evTrack("decade_select", { decade: state.decade });
    }
  }


  var THEME_LABELS = { general: "Shows", crime: "True crime", ufo: "UFO & sci-fi", horror: "Horror", kids: "Kids", sports: "Sports", movies: "Movies", sleep: "Sleep", cartoons: "Cartoons", science: "Science", music: "Music", nature: "Nature", scifi: "Sci-fi", "2020s": "2020s", "50s": "1950s" };
  function tuneThemedRoom(r) {
    if (!r || !r.themed || !r.tuneChannel) return;
    var ch = findChannel(r.tuneChannel);
    if (!ch || !allowedByKids(ch)) return; // Kids mode never gets tuned to a mature channel
    if (state.channel !== ch.id) changeChannel(ch.id, { auto: true });
  }
  function renderRoomsGallery() {
    var wrap = $("roomsGallery");
    if (!wrap) return;
    wrap.innerHTML = "";
    function galleryHead(text) {
      var h = document.createElement("div");
      h.className = "rooms-group-head";
      h.textContent = text;
      wrap.appendChild(h);
    }
    function galleryCard(r, sub) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "room-card" + (state.room === r.id ? " on" : "");
        b.dataset.room = r.id;
        var flag = '';
        b.innerHTML = '<img alt="" src="' + escapeHtml(r.img) + '" loading="lazy">' +
          '<span class="room-card-meta"><b>' + escapeHtml(r.name) + '</b><small>' + escapeHtml(sub) + (r.custom ? " · yours" : "") + '</small>' + flag + '</span>';
        b.addEventListener("click", function () { chooseRoomFromGallery(r.id); });
        wrap.appendChild(b);
        if (r.custom) {
          var del = document.createElement("button");
          del.type = "button";
          del.className = "room-card-delete";
          del.textContent = "Remove";
          del.addEventListener("click", function (e) { e.stopPropagation(); deleteCustomRoom(r.id); });
          b.appendChild(del);
        }
    }
    var supRooms = ROOMS.filter(function (r) { return r.supportersOnly && !supporterRoomLocked(r); });
    if (supRooms.length) {
      galleryHead("Supporters");
      supRooms.forEach(function (r) { galleryCard(r, "Supporter reward"); });
    }
    var themed = ROOMS.filter(function (r) { return r.themed && !r.custom && !r.supportersOnly; });
    if (themed.length) {
      galleryHead("Themed rooms");
      themed.forEach(function (r) {
        var d = decadeById(r.decade || "90s");
        galleryCard(r, (THEME_LABELS[r.category] || "Themed") + " · " + d.label);
      });
    }
    DECADES.forEach(function (d) {
      var list = ROOMS.filter(function (r) { return (r.decade || "90s") === d.id && !r.themed && !r.supportersOnly; });
      if (!list.length) return;
      galleryHead(d.label + " rooms");
      list.forEach(function (r) { galleryCard(r, d.label); });
    });
    var customRooms = ROOMS.filter(function (r) { return r.custom; });
    if (customRooms.length) {
      galleryHead("Your rooms");
      customRooms.forEach(function (r) { galleryCard(r, decadeById(r.decade || "90s").label); });
    }
  }
  function chooseRoomFromGallery(id) {
    var r = roomById(id);
    if (supporterRoomLocked(r)) return;
    var dec = r.decade || "90s";
    closeSheet("roomsSheet");
    var changed = state.room !== r.id;
    if (state.decade !== dec || decadeOfRoom(state.room) !== dec) {
      setDecade(dec, { room: r.id, force: true });
    } else if (changed) {
      setRoom(r.id);
    }
    // Opening a themed room tunes a matching channel once; the viewer can change channels freely afterwards.
    if (changed) tuneThemedRoom(roomById(r.id));
  }
  function openRoomsGallery() {
    renderRoomsGallery();
    openSheet("roomsSheet");
  }

  function renderRooms() {
    var wrap = $("roomSwitch");
    wrap.innerHTML = "";
    ROOMS.filter(function (r) { return (r.decade || "90s") === state.decade && !supporterRoomLocked(r); }).forEach(function (r) {
      var b = document.createElement("button");
      b.type = "button";
      b.dataset.room = r.id;
      b.className = state.room === r.id ? "on" : "";
      b.innerHTML = escapeHtml(r.name);
      b.addEventListener("click", function () { setRoom(r.id); });
      wrap.appendChild(b);
    });
  }
  function supporterRoomLocked(r) {
    return !!(r && r.supportersOnly && !(window.EV_TIPS && window.EV_TIPS.roomAllowed(r.id)));
  }
  function setRoom(id) {
    var previousAnalyticsRoom = state.room;
    var r = roomById(id);
    if (supporterRoomLocked(r)) r = roomById("store");
    state.room = r.id;
    if (r.decade && state.decade !== r.decade) state.decade = r.decade;
    Array.prototype.slice.call(document.body.classList).forEach(function (c) { if (c.indexOf("room-") === 0) document.body.classList.remove(c); });
    document.body.classList.add("room-" + r.id);
    var img = $("roomImg");
    img.src = r.imgData || r.img;
    img.alt = r.alt || r.name;
    renderRooms();
    renderDecades();
    layout();
    if (typeof syncRadioRoom === "function") syncRadioRoom();
    if (typeof renderRoomObjects === "function") renderRoomObjects();
    if (window.EV_ROOM_CONSOLE) {
      if (window.EV_ROOM_CONSOLE.isOn()) window.EV_ROOM_CONSOLE.off();
      window.EV_ROOM_CONSOLE.setEra(radioEraSafe());
    } else if (consoleEraWanted !== radioEraSafe()) {
      consoleEraWanted = radioEraSafe();
    }
    save();
    if (previousAnalyticsRoom !== state.room && window.EV_ANALYTICS) {
      evTrack("room_select", window.EV_ANALYTICS.roomParams(r, state.decade));
    }
  }

  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fmt(sec) {
    sec = Math.max(0, Math.floor(sec));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return (h ? h + ":" + (m < 10 ? "0" : "") + m : m) + ":" + (s < 10 ? "0" : "") + s;
  }

  function renderNow() {
    evSync();
    syncIntroControls();
    if (movieMode && movieMode.movie) {
      var mv = movieMode.movie;
      $("nowCh").textContent = "MOVIE";
      $("nowCall").textContent = "VHS";
      $("nowName").textContent = mv.title || "Movie";
      $("nowTitle").textContent = (mv.by ? mv.by + " · " : "") + "Playing from the beginning";
      $("nowProg").style.width = "0%";
      $("nowTime").textContent = "";
      $("nowNext").textContent = "Back to live TV returns to the channel schedule.";
      if (!state.power) $("nowTitle").textContent = "TV is off";
      movieButton();
      updateStreamerInfo();
      return;
    }
    var ch = findChannel(state.channel) || allChannels()[0];
    $("nowCh").textContent = "CH " + pad(ch.num);
    $("nowCall").textContent = ch.call;
    $("nowName").textContent = ch.name + (ch.custom ? "" : "");
    var pos = scheduleAt(ch, Date.now());
    var pitems = playItems(ch);
    if (pos) {
      var it = pitems[pos.index];
      var liveTitle = "";
      if (player && playerReady && current.chId === ch.id) { try { var vd = player.getVideoData(); if (vd && vd.title) liveTitle = vd.title; } catch (e) {} }
      $("nowTitle").textContent = it.list ? (liveTitle || "YouTube playlist") : (it.title || liveTitle || "YouTube video");
      if (!pos.unknown && pos.dur) {
        $("nowProg").style.width = Math.min(100, pos.offset / pos.dur * 100) + "%";
        $("nowTime").textContent = fmt(pos.offset) + " / " + fmt(pos.dur);
        var nx = pitems[(pos.index + 1) % pitems.length];
        $("nowNext").textContent = pitems.length > 1 ? "Next: " + (nx.list ? "playlist" : (nx.title || "video")) : "";
      } else {
        $("nowProg").style.width = "0%";
        $("nowTime").textContent = "";
        $("nowNext").textContent = "";
      }
    } else {
      $("nowTitle").textContent = "No videos on this channel";
    }
    var fav = state.favorites.indexOf(ch.id) >= 0;
    $("btnStar").innerHTML = fav ? "&#9733;" : "&#9734;";
    $("btnStar").classList.toggle("on", fav);
    $("btnStar").setAttribute("aria-label", fav ? "Remove from favorites" : "Add to favorites");
    if (!state.power) { $("nowTitle").textContent = "TV is off"; $("nowProg").style.width = "0%"; }
    updateStreamerInfo();
  }

  // ---------- layout: align the player to the CRT glass ----------
  var zoomed = false;
  var lastView = { z: 1, tx: 0, ty: 0, stageW: 1280, stageH: 720, imgW: 1280, imgH: 720 };


  var fakeRoomFull = false;
  var roomFullZoomSaved = null;
  function isRoomFull() {
    var stage = $("stageWrap");
    return fakeRoomFull || fullscreenElement() === stage;
  }
  function syncRoomFullButtons() {
    if (typeof restoreSheetsFromRoomFull === "function") restoreSheetsFromRoomFull();
    var on = isRoomFull();
    if (!on && roomFullZoomSaved !== null && !fakeRoomFull) {
      state.zoomOut = roomFullZoomSaved;
      roomFullZoomSaved = null;
    }
    document.body.classList.toggle("room-fullscreen", on || fakeRoomFull);
    var rcT = $("roomControlsToggle");
    if (rcT) {
      rcT.hidden = !on;
      if (!on) { document.body.classList.remove("room-controls-open"); rcT.setAttribute("aria-expanded", "false"); }
    }
    var b = $("btnFullRoom");
    if (b) {
      b.textContent = on ? "Exit room full screen" : "Full screen room";
      b.setAttribute("aria-pressed", on ? "true" : "false");
    }
    syncRoomExitIcon(on);
    var exit = $("btnExitFull");
    if (exit && on) {
      exit.hidden = false;
    }
    if (typeof syncTransport === "function") syncTransport();
  }
  var fsMode = "";
  var fsTimer = null;
  var fsPointer = "mouse";
  var fsGesture = false;
  var fsReleaseTimer = null;
  var fsAutoIds = ["fullTransport", "roomControlsToggle", "btnExitFull", "btnRoomExitFull"];
  var fsWake = document.createElement("div");
  fsWake.id = "fullscreenWake";
  fsWake.hidden = true;
  fsWake.setAttribute("aria-hidden", "true");
  ["top", "bottom", "left", "right"].forEach(function (side) {
    var strip = document.createElement("div");
    strip.className = "fullscreen-wake-" + side;
    fsWake.appendChild(strip);
  });
  document.body.appendChild(fsWake);

  function fsKeyboardFocus(el) {
    var a = document.activeElement;
    if (!a || !el.contains(a)) return false;
    try { return a.matches(":focus-visible"); } catch (e) { return true; }
  }
  function fsKeepVisible(el) {
    // Fullscreen controls always fade when idle, even if the room Controls panel is open
    // or the mouse rests on a button. Only keyboard focus keeps a control visible.
    if (fsKeyboardFocus(el)) return true;
    if (el.id === "roomControlsToggle") {
      var rc = $("roomControls");
      if (rc && fsKeyboardFocus(rc)) return true;
    }
    return false;
  }
  function fsUpdateWakeZones() {
    var idle = false;
    fsAutoIds.forEach(function (id) {
      var el = $(id);
      if (el && !el.hidden && el.classList.contains("is-idle")) idle = true;
    });
    if (!fsMode) {
      fsWake.hidden = true;
    } else if (!fsGesture) {
      fsWake.hidden = !idle;
    }
  }
  function fsReleaseGesture() {
    clearTimeout(fsReleaseTimer);
    fsReleaseTimer = null;
    fsGesture = false;
    fsAutoIds.forEach(function (id) {
      var el = $(id);
      if (el) el.classList.remove("fs-wake-through");
    });
    fsUpdateWakeZones();
  }
  function fsScheduleRelease(delay) {
    if (!fsGesture) return;
    clearTimeout(fsReleaseTimer);
    fsReleaseTimer = setTimeout(fsReleaseGesture, delay);
  }
  function wakeRoomExit() {
    if (!fsMode) return;
    fsAutoIds.forEach(function (id) {
      var el = $(id);
      if (el) el.classList.remove("is-idle");
    });
    document.body.classList.remove("fullscreen-idle");
    fsUpdateWakeZones();
    clearTimeout(fsTimer);
    fsTimer = setTimeout(function () {
      fsTimer = null;
      if (!fsMode) return;
      if (fsGesture) { wakeRoomExit(); return; }
      document.body.classList.add("fullscreen-idle");
      fsAutoIds.forEach(function (id) {
        var el = $(id);
        if (el) el.classList.toggle("is-idle", !fsKeepVisible(el));
      });
      // Keys pressed while focus sits inside the YouTube frame never reach this page,
      // so hand focus back when the controls go idle and a key press can wake them.
      var ae = document.activeElement;
      if (ae && ae.tagName === "IFRAME" && ae.blur) { try { ae.blur(); } catch (e) {} }
      fsUpdateWakeZones();
    }, ($("fsrPanel") && !$("fsrPanel").hidden) ? 6000 : 2500);
  }
  document.addEventListener("ev-fullscreen-remote-open", function () { if (fsMode) wakeRoomExit(); });
  function syncFullscreenAutoHide() {
    var room = isRoomFull();
    var tv = !room && isTvFull();
    var mode = room ? "room" : tv ? "tv" : "";
    var host = room ? $("stageWrap") : tv ? $("screenBox") : document.body;
    if (host && fsWake.parentNode !== host) host.appendChild(fsWake);
    document.body.classList.toggle("fullscreen-ui", !!mode);
    if (mode === fsMode) return;
    fsMode = mode;
    clearTimeout(fsTimer);
    fsTimer = null;
    fsReleaseGesture();
    fsAutoIds.forEach(function (id) {
      var el = $(id);
      if (el) el.classList.remove("is-idle");
    });
    document.body.classList.remove("fullscreen-idle");
    if (mode) wakeRoomExit();
    fsUpdateWakeZones();
  }
  function syncRoomExitIcon(on) {
    var btn = $("btnRoomExitFull");
    if (btn) btn.hidden = !on;
    syncFullscreenAutoHide();
  }

  ["pointerdown", "pointermove", "touchstart", "wheel", "keydown", "click", "focusin"].forEach(function (type) {
    document.addEventListener(type, function (e) {
      if (!fsMode) return;
      if (type === "pointerdown" || type === "pointermove") {
        if (e.pointerType) fsPointer = e.pointerType === "mouse" ? "mouse" : "touch";
      } else if (type === "touchstart") {
        fsPointer = "touch";
      } else if (type === "keydown") {
        if (e.key === "Tab") fsPointer = "keyboard";
      }
      if (type === "pointerdown") {
        fsReleaseGesture();
        var waking = false;
        fsAutoIds.forEach(function (id) {
          var el = $(id);
          if (el && el.classList.contains("is-idle")) {
            el.classList.add("fs-wake-through");
            waking = true;
          }
        });
        if (!fsWake.hidden && fsWake.contains(e.target)) waking = true;
        fsGesture = waking;
      }
      wakeRoomExit();
    }, { capture: true, passive: true });
  });
  document.addEventListener("pointerup", function () { fsScheduleRelease(350); }, true);
  document.addEventListener("pointercancel", function () { fsScheduleRelease(100); }, true);
  document.addEventListener("click", function () { fsScheduleRelease(0); }, true);
  // A first tap or click inside a cross-origin video frame moves focus into that frame.
  window.addEventListener("blur", function () {
    if (!fsMode) return;
    setTimeout(function () {
      if (fsMode && document.activeElement && document.activeElement.tagName === "IFRAME" &&
          $("screenBox").contains(document.activeElement)) {
        wakeRoomExit();
      }
    }, 0);
  });
  window.addEventListener("resize", wakeRoomExit);

  fsWake.addEventListener("click", function (e) {
    e.stopPropagation();
    if (!fsMode) return;
    fsWake.style.display = "none";
    var hit = document.elementFromPoint(e.clientX, e.clientY);
    fsWake.style.display = "";
    if (hit && hit !== document.documentElement && hit !== document.body && hit.tagName !== "IFRAME" &&
        !fsAutoIds.some(function (id) { var el = $(id); return el && el.contains(hit); })) {
      hit.dispatchEvent(new MouseEvent("click", {
        bubbles: true, cancelable: true, view: window,
        clientX: e.clientX, clientY: e.clientY, detail: e.detail || 1
      }));
    }
    fsScheduleRelease(0);
  });

  fsAutoIds.forEach(function (id) {
    var el = $(id);
    if (!el) return;
    el.addEventListener("pointerleave", function (e) {
      if (e.pointerType === "mouse" && fsMode) wakeRoomExit();
    });
    el.addEventListener("focusout", function () {
      setTimeout(function () { if (fsMode) wakeRoomExit(); }, 0);
    });
  });
  if ($("btnRoomExitFull")) {
    $("btnRoomExitFull").addEventListener("click", function (e) {
      e.stopPropagation();
      if (isRoomFull()) exitRoomFull();
    });
  }

  function enterFakeRoomFull() {
    fakeRoomFull = true;
    syncRoomFullButtons();
    layout();
  }
  function exitRoomFull() {
    if (roomFullZoomSaved !== null) {
      state.zoomOut = roomFullZoomSaved;
      roomFullZoomSaved = null;
    }
    if (fakeRoomFull) {
      fakeRoomFull = false;
      syncRoomFullButtons();
      syncFullButtons();
      layout();
      return;
    }
    if (fullscreenElement() === $("stageWrap")) {
      var doc = document;
      var exit = doc.exitFullscreen || doc.webkitExitFullscreen;
      if (exit) {
        try {
          var ret = exit.call(doc);
          if (ret && ret.catch) ret.catch(function () {});
        } catch (e) {}
      }
    }
    syncRoomFullButtons();
    layout();
  }
  function enterRoomFull() {
    if (isRoomFull()) { exitRoomFull(); return; }
    if (isTvFull()) exitTvFull();
    if (roomFullZoomSaved === null) roomFullZoomSaved = !!state.zoomOut;
    state.zoomOut = true; // show the entire room, not a zoom into the TV
    var stage = $("stageWrap");
    var req = stage.requestFullscreen || stage.webkitRequestFullscreen;
    if (req) {
      try {
        var ret = req.call(stage);
        if (ret && ret.then) {
          ret.then(function () { syncRoomFullButtons(); layout(); }).catch(function () { enterFakeRoomFull(); });
        } else {
          setTimeout(function () {
            if (fullscreenElement() !== stage) enterFakeRoomFull();
            else { syncRoomFullButtons(); layout(); }
          }, 250);
        }
        return;
      } catch (e) {
        enterFakeRoomFull();
        return;
      }
    }
    enterFakeRoomFull();
  }

  var fakeFull = false;
  function fullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }
  function isTvFull() {
    return fakeFull || fullscreenElement() === $("screenBox");
  }
  function syncFullButtons() {
    var on = isTvFull();
    var exit = $("btnExitFull");
    var btn = $("btnFull");
    if (exit) exit.hidden = !on;
    if (btn) {
      btn.textContent = on ? "Exit full screen TV" : "Full screen TV";
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    }
    document.body.classList.toggle("tv-fullscreen", fakeFull);
    var ft = $("fullTransport");
    var box = $("screenBox");
    var stage = $("stage");
    if (ft && box && stage) {
      if (on && ft.parentNode !== box) box.appendChild(ft);
      else if (!on && ft.parentNode !== stage) stage.appendChild(ft);
    }
    if (typeof syncTransport === "function") syncTransport();
    syncFullscreenAutoHide();
  }
  function enterFakeFull() {
    fakeFull = true;
    syncFullButtons();
    layout();
  }
  function exitTvFull() {
    if (fakeFull) {
      fakeFull = false;
      syncFullButtons();
      layout();
      return;
    }
    var doc = document;
    if (fullscreenElement()) {
      var exit = doc.exitFullscreen || doc.webkitExitFullscreen;
      if (exit) {
        try {
          var ret = exit.call(doc);
          if (ret && ret.catch) ret.catch(function () {});
        } catch (e) {}
      }
    }
    syncFullButtons();
  }
  function enterTvFull() {
    var box = $("screenBox");
    if (isTvFull()) { exitTvFull(); return; }
    if (isRoomFull()) exitRoomFull();
    var req = box.requestFullscreen || box.webkitRequestFullscreen;
    if (req) {
      try {
        var ret = req.call(box);
        if (ret && ret.then) {
          ret.then(function () { syncFullButtons(); }).catch(function () { enterFakeFull(); });
        } else {
          setTimeout(function () {
            if (fullscreenElement() !== box) enterFakeFull();
            else syncFullButtons();
          }, 250);
        }
        return;
      } catch (e) {
        enterFakeFull();
        return;
      }
    }
    enterFakeFull();
  }


  function evFullscreen() {
    if (!window.EV_ANALYTICS) return;
    var mode = isRoomFull() ? "room" : isTvFull() ? "tv" : fullscreenElement() ? "other" : "";
    try { window.EV_ANALYTICS.fullscreen(mode); } catch (e) {}
  }
  var originalSyncRoomFull = syncRoomFullButtons;
  syncRoomFullButtons = function () {
    var result = originalSyncRoomFull.apply(this, arguments);
    evFullscreen();
    return result;
  };
  var originalSyncFull = syncFullButtons;
  syncFullButtons = function () {
    var result = originalSyncFull.apply(this, arguments);
    evFullscreen();
    return result;
  };
  function applyQuad(el, r, boxW, boxH, pxPerImg) {
    if (!r.quad || isTvFull()) {
      el.style.transform = "";
      el.style.transformOrigin = "";
      return;
    }
    var q = r.quad;
    var xs = q.map(function (p) { return p[0]; });
    var ys = q.map(function (p) { return p[1]; });
    var minX = Math.min.apply(null, xs), minY = Math.min.apply(null, ys);
    var dst = q.map(function (p) { return [(p[0] - minX) * pxPerImg, (p[1] - minY) * pxPerImg]; });
    el.style.transformOrigin = "0 0";
    el.style.transform = quadMatrix(boxW, boxH, dst);
  }

  function quadMatrix(w, h, d) {
    // Map rectangle (0,0),(w,0),(w,h),(0,h) onto quad d[0..3] (TL, TR, BR, BL).
    var x0 = d[0][0], y0 = d[0][1], x1 = d[1][0], y1 = d[1][1];
    var x2 = d[2][0], y2 = d[2][1], x3 = d[3][0], y3 = d[3][1];
    var dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
    var dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
    var a, b, c, dd, e, f, g, hh;
    if (Math.abs(dx3) < 1e-6 && Math.abs(dy3) < 1e-6) {
      a = x1 - x0; b = x3 - x0; c = x0;
      dd = y1 - y0; e = y3 - y0; f = y0;
      g = 0; hh = 0;
    } else {
      var den = dx1 * dy2 - dx2 * dy1;
      g = (dx3 * dy2 - dx2 * dy3) / den;
      hh = (dx1 * dy3 - dx3 * dy1) / den;
      a = x1 - x0 + g * x1;
      b = x3 - x0 + hh * x3;
      c = x0;
      dd = y1 - y0 + g * y1;
      e = y3 - y0 + hh * y3;
      f = y0;
    }
    // normalize to element size: source coords are pixels of the box
    a /= w; dd /= w; g /= w;
    b /= h; e /= h; hh /= h;
    return "matrix3d(" + [a, dd, 0, g, b, e, 0, hh, 0, 0, 1, 0, c, f, 0, 1].join(",") + ")";
  }

  function layout() {
    var wrap = $("stageWrap"), stage = $("stage");
    var r = roomById(state.room);
    var streamer = document.body.classList.contains("streamer");
    var availW = wrap.clientWidth;
    var availH;
    var roomFull = typeof isRoomFull === "function" && isRoomFull();
    if (streamer || roomFull) {
      availW = window.innerWidth; availH = window.innerHeight;
    } else {
      availH = Infinity;
    }
    var dim = roomSize(r);
    var IMG_W = dim.w, IMG_H = dim.h;
    stage.style.aspectRatio = IMG_W + " / " + IMG_H;
    var scale = availW / IMG_W; // stage width in px per image px, before zoom
    var stageW = availW, stageH = availW * IMG_H / IMG_W;
    if (streamer || roomFull) {
      // fit the whole room inside the window
      scale = Math.min(availW / IMG_W, availH / IMG_H);
      stageW = IMG_W * scale; stageH = IMG_H * scale;
      stage.style.width = stageW + "px";
      stage.style.height = stageH + "px";
      stage.style.margin = "0 auto";
    } else {
      stage.style.width = "";
      stage.style.height = "";
    }
    var scr = r.screen;
    var screenW = scr.w * (stageW / IMG_W);
    var screenH = scr.h * (stageH / IMG_H);
    // On small screens the CRT would be too small for YouTube's minimum player size (200x200),
    // so zoom into the TV unless the viewer asks to see the whole room.
    var needsZoom = !streamer && !roomFull && (screenW < 230 || screenH < 150);
    zoomed = needsZoom && !state.zoomOut;
    var z = 1, tx = 0, ty = 0;
    if (zoomed) {
      var targetW = Math.min(stageW * 0.94, Math.max(300, stageW * 0.8));
      z = Math.max(1, targetW / screenW);
      // keep height reasonable on very tall zoom
      var cx = (scr.x + scr.w / 2) / IMG_W * stageW;
      var cy = (scr.y + scr.h / 2) / IMG_H * stageH;
      tx = stageW / 2 - cx * z;
      ty = stageH / 2 - cy * z;
      // clamp so no empty edges show
      tx = Math.min(0, Math.max(stageW - stageW * z, tx));
      ty = Math.min(0, Math.max(stageH - stageH * z, ty));
    }
    var tr = "translate(" + tx + "px," + ty + "px) scale(" + z + ")";
    lastView = { z: z, tx: tx, ty: ty, stageW: stageW, stageH: stageH, imgW: IMG_W, imgH: IMG_H };
    var img = $("roomImg");
    img.style.transformOrigin = "0 0";
    img.style.transform = tr;
    [ $("screenBox"), $("screenOff"), $("tuneOverlay") ].forEach(function (el) {
      var x = scr.x / IMG_W * stageW, y = scr.y / IMG_H * stageH, w = scr.w / IMG_W * stageW, h = scr.h / IMG_H * stageH;
      el.style.left = (x * z + tx) + "px";
      el.style.top = (y * z + ty) + "px";
      el.style.width = (w * z) + "px";
      el.style.height = (h * z) + "px";
      el.style.borderRadius = (Math.min(w, h) * z * r.radius) + "px";
      applyQuad(el, r, w * z, h * z, stageW / IMG_W * z);
    });
    $("screenOff").hidden = state.power;
    $("screenBox").style.visibility = state.power ? "visible" : "hidden";
    $("tuneOverlay").hidden = !(!tuned && state.power);
    var zb = $("btnZoom");
    zb.hidden = !needsZoom || streamer;
    zb.textContent = state.zoomOut ? "Zoom to the TV" : "See whole room";
    fitVideo();
    layoutStreamerBits(stageW, stageH);
    if (window.EdgeAds) window.EdgeAds.refresh();
    var shelf = $("shelfLayer");
    if (shelf) {
      shelf.style.transformOrigin = "0 0";
      shelf.style.transform = img.style.transform || "";
      var sw = stage.clientWidth, sh = stage.clientHeight;
      Array.prototype.forEach.call(shelf.querySelectorAll(".shelf-hit"), function (el) {
        el.style.left = (Number(el.dataset.x) / IMG_W * sw) + "px";
        el.style.top = (Number(el.dataset.y) / IMG_H * sh) + "px";
        el.style.width = (Number(el.dataset.w) / IMG_W * sw) + "px";
        el.style.height = (Number(el.dataset.h) / IMG_H * sh) + "px";
      });
    }
    movieButton();
    if (typeof layoutRoomObjects === "function") layoutRoomObjects();
    if (typeof restoreRoomDevices === "function") restoreRoomDevices();
    if (typeof placeRoomConsole === "function") placeRoomConsole();
    if (typeof layoutRadio === "function") layoutRadio();
    if (typeof placeRealObjects === "function") placeRealObjects();
    if (window.EV_ON_LAYOUT) window.EV_ON_LAYOUT(lastView);
  }

  // ---------- channel changes ----------
  var evListeners = [];
  function emitEvState(reason) {
    evListeners.forEach(function (fn) { try { fn(reason); } catch (e) {} });
  }
  function changeChannel(id, opts) {
    var ch = findChannel(id);
    if (!ch || !allowedByKids(ch)) return;
    // A channel from another decade plays right here; the room stays as it is.
    if (!(opts && opts.fromIntro)) {
      introStartup = false;
      introAutoTrying = false;
    }
    if (state.channel !== ch.id) { state.lastChannel = state.channel; }
    if (ch.id === "intro") {
      introManual = !(opts && opts.introAuto);
      introReturnTo = introManual && state.lastChannel && state.lastChannel !== "intro" ? state.lastChannel : null;
      markIntroSeen();
    } else if (!(opts && opts.fromIntro)) {
      introManual = false;
    }
    errorSkips = 0;
    state.channel = ch.id;
    evSync();
    if (!Array.isArray(state.recent)) state.recent = [];
    state.recent = [ch.id].concat(state.recent.filter(function (x) { return x !== ch.id; })).slice(0, 10);
    if (!tuned) { tuned = true; } // picking a channel counts as turning on
    tune(ch.id, opts);
    save();
    renderNow();
    emitEvState("channel");
  }
  var TYPE_ORDER = ["intro", "kids", "creators", "comedy", "shows", "truecrime", "movies", "horror", "scifi", "docs", "nature", "news", "local", "sports", "music", "sleep", "cams", "games", "crypto", "more"];
  var TYPE_LABELS = { intro: "EdgeVision", kids: "Kids & Cartoons", creators: "YouTube Creators", comedy: "Comedy", shows: "Shows", truecrime: "True Crime", movies: "Movies", horror: "Horror", scifi: "Sci-Fi & Paranormal", docs: "Documentary & Science", nature: "Nature", news: "News & Weather", local: "Local News", sports: "Sports", music: "Music", sleep: "Sleep", cams: "Live Cams", games: "Games", crypto: "Crypto", more: "More", mine: "My Channels" };
  function channelType(ch) {
    if (!ch || ch.custom) return "mine";
    return ch.type || "more";
  }
  function typeRank(ch) {
    if (!ch || ch.custom) return TYPE_ORDER.length + 1;
    var i = TYPE_ORDER.indexOf(channelType(ch));
    return i < 0 ? TYPE_ORDER.length : i;
  }
  function byTypeThenNum(a, b) {
    var d = typeRank(a) - typeRank(b);
    if (d) return d;
    return a.num - b.num;
  }
  // Every channel from every decade, grouped by type, then custom channels.
  function guideChannels() {
    var out = BUILTIN.filter(allowedByKids).map(function (c) { return Object.assign({ custom: false }, c); });
    if (!state || !state.kidsMode) {
      allChannels().forEach(function (c) { if (c.custom && !out.some(function (x) { return x.id === c.id; })) out.push(c); });
    }
    return out.sort(byTypeThenNum);
  }
  function decadeShort(id) {
    var d = decadeById(id);
    return d && d.label ? d.label : id;
  }
  function step(dir, favOnly) {
    var list = guideChannels().slice().sort(byTypeThenNum);
    if (favOnly) list = list.filter(function (c) { return state.favorites.indexOf(c.id) >= 0; });
    if (!list.length) { toast(favOnly ? "No favorites yet. Tap the star to add one." : "No channels"); return; }
    var idx = list.findIndex(function (c) { return c.id === state.channel; });
    var next;
    if (idx < 0) {
      // current channel not in list: pick nearest in direction by number
      var cur = findChannel(state.channel);
      var n = cur ? cur.num : 0;
      var after = list.filter(function (c) { return dir > 0 ? c.num > n : c.num < n; });
      next = dir > 0 ? (after[0] || list[0]) : (after[after.length - 1] || list[list.length - 1]);
    } else {
      next = list[(idx + dir + list.length) % list.length];
    }
    changeChannel(next.id);
  }
  function toggleFav(id) {
    id = id || state.channel;
    var i = state.favorites.indexOf(id);
    if (i >= 0) state.favorites.splice(i, 1); else state.favorites.push(id);
    if (window.EV_ANALYTICS) {
      var favParams = window.EV_ANALYTICS.channelParams(findChannel(id));
      if (favParams) evTrack(i >= 0 ? "favorite_remove" : "favorite_add", favParams);
    }
    save();
    renderNow();
    if (!$("guideSheet").hidden) renderGuide();
    if (!$("favSheet").hidden) renderFavs();
  }
  function setPower(on) {
    state.power = on;
    document.body.classList.toggle("powered-off", !on);
    if (!on) {
      saveMovieProgress();
      try { if (player && playerReady) player.stopVideo(); } catch (e) {}
      try { if (archiveEl()) archiveEl().pause(); } catch (e) {}
      hideLiveEmbed();
    } else if (movieMode) { playMovie(movieMode.movie, true); }
    else { tuned = true; tune(state.channel, { auto: true }); }
    layout();
    renderNow();
    save();
    evSync();
  }

  // number entry
  var entry = "";
  var entryTimer = null;
  function digit(d) {
    entry += d;
    if (entry.length > 4) entry = entry.slice(-4);
    $("remoteEntry").textContent = "CH " + entry + (entry.length < 4 ? "_" : "");
    clearTimeout(entryTimer);
    if (entry.length === 4) commitEntry();
    else entryTimer = setTimeout(commitEntry, 1800);
  }
  function commitEntry() {
    clearTimeout(entryTimer);
    if (!entry) return;
    var n = parseInt(entry, 10);
    entry = "";
    var ch = findByNum(n);
    if (ch) { $("remoteEntry").textContent = ""; changeChannel(ch.id); }
    else { $("remoteEntry").textContent = "CH " + pad(n) + " not found"; setTimeout(function () { if (!entry) $("remoteEntry").textContent = ""; }, 1600); }
  }

  // ---------- guide ----------

  var guideCat = "all";
  var guideDecade = "all";
  var CAT_LABELS = { sleep: "Sleep & Snoopy", kids: "Kids", cartoons: "Cartoons", movies: "Movies", live: "Live streams", shows: "Shows", music: "Music", nature: "Nature & science", sports: "Sports", comedy: "Comedy", games: "Games", news: "News", local: "Local News", crypto: "Crypto", other: "More" };
  var CAT_BY_ID = {
    b02:"cartoons", b03:"cartoons", b04:"comedy", b05:"nature", b06:"nature", b07:"games", b08:"kids", b09:"comedy",
    b10:"music", b11:"music", b12:"music", b13:"music", b14:"music", b15:"sports", b16:"sports", b17:"sports", b18:"sports", b19:"sports", b20:"sports",
    b21:"other", b22:"nature", b23:"nature", b24:"nature", b25:"nature", b26:"nature", b27:"other", b28:"cartoons", b29:"comedy", b30:"comedy", b31:"games",
    b32:"other", b33:"other", b34:"sleep",
    e02:"cartoons", e03:"kids", e04:"music", e05:"music", e06:"music", e07:"cartoons", e08:"comedy", e09:"other", e10:"games", e11:"kids", e12:"kids", e13:"sports", e14:"sports", e15:"nature",
    t02:"music", t03:"music", t04:"music", t05:"music", t06:"games", t07:"shows", t08:"cartoons", t09:"shows", t10:"other", t11:"kids", t12:"nature", t13:"other"
  };
  function channelCat(ch) {
    if (!ch) return "other";
    if (ch.custom) return "other";
    if (ch.type === "local") return "local";
    if (ch.type === "news") return "news";
    if (ch.type === "crypto") return "crypto";
    return ch.cat || CAT_BY_ID[ch.id] || "other";
  }
  function renderGuideCats() {
    var box = $("guideCats");
    if (!box) return;
    var present = {};
    guideChannels().forEach(function (ch) { present[channelCat(ch)] = true; });
    var order = ["all", "sleep", "kids", "cartoons", "live", "movies", "shows", "music", "nature", "sports", "comedy", "games", "news", "local", "crypto", "other"];
    box.innerHTML = "";
    order.forEach(function (id) {
      if (id !== "all" && !present[id]) return;
      var b = document.createElement("button");
      b.type = "button";
      b.className = "guide-cat" + (guideCat === id ? " on" : "");
      b.dataset.cat = id;
      b.textContent = id === "all" ? "All" : (CAT_LABELS[id] || id);
      b.setAttribute("aria-pressed", guideCat === id ? "true" : "false");
      box.appendChild(b);
    });
  }

  function renderGuideDecades() {
    var box = $("guideDecades");
    if (!box) return;
    box.innerHTML = "";
    var opts = [{ id: "all", label: "All decades" }].concat(DECADES.map(function (d) { return { id: d.id, label: d.label }; }));
    if (guideChannels().some(function (c) { return c.custom; })) opts.push({ id: "mine", label: "My Channels" });
    opts.forEach(function (o) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "guide-cat guide-decade" + (guideDecade === o.id ? " on" : "");
      b.dataset.decade = o.id;
      b.textContent = o.label + (o.id === state.decade ? " (this room)" : "");
      b.setAttribute("aria-pressed", guideDecade === o.id ? "true" : "false");
      box.appendChild(b);
    });
  }
  function guideOrder() {
    var list = guideChannels();
    if (guideDecade !== "all") {
      list = list.filter(function (c) { return guideDecade === "mine" ? c.custom : (!c.custom && channelInDecade(c, guideDecade)); });
    }
    return list.slice().sort(byTypeThenNum);
  }
  var guideHeadShown = "";
  function renderGuide() {
    var q = $("guideSearch").value.trim().toLowerCase();
    var favOnly = $("guideFavOnly").checked;
    var list = $("guideList");
    list.innerHTML = "";
    renderGuideCats();
    renderGuideDecades();
    if (!favOnly && guideCat === "all" && guideDecade === "all" && !q && Array.isArray(state.recent) && state.recent.length) {
      var recChs = state.recent.map(findChannel).filter(function (c) { return c && allowedByKids(c); });
      if (recChs.length) {
        var rhd = document.createElement("div");
        rhd.className = "guide-era-head";
        rhd.textContent = "Recently watched";
        list.appendChild(rhd);
        var rwrap = document.createElement("div");
        rwrap.className = "guide-recent-row";
        recChs.slice(0, 8).forEach(function (rc) {
          var rb = document.createElement("button");
          rb.type = "button";
          rb.className = "guide-recent-chip" + (rc.id === state.channel ? " on" : "");
          rb.dataset.tune = rc.id;
          rb.innerHTML = "<b>" + pad(rc.num) + "</b> " + escapeHtml(rc.name);
          rwrap.appendChild(rb);
        });
        list.appendChild(rwrap);
      }
    }
    guideHeadShown = "";
    guideOrder().forEach(function (ch) {
      if (favOnly && state.favorites.indexOf(ch.id) < 0) return;
      if (guideCat !== "all" && channelCat(ch) !== guideCat) return;
      var posPre = scheduleAt(ch, Date.now());
      var gitemsPre = playItems(ch);
      var nowPre = "", nextPre = "";
      if (posPre && gitemsPre.length) {
        nowPre = (gitemsPre[posPre.index] && gitemsPre[posPre.index].title) || "";
        if (gitemsPre.length > 1) nextPre = (gitemsPre[(posPre.index + 1) % gitemsPre.length] && gitemsPre[(posPre.index + 1) % gitemsPre.length].title) || "";
      }
      var titles = (ch.items || []).map(function (it) { return (it.title || "") + " " + (it.by || ""); }).join(" ");
      var decs = Array.isArray(ch.decades) ? ch.decades.map(decadeShort).join(" ") : decadeShort(decadeOfChannel(ch));
      var eraTxt = ch.custom ? "my channels" : decs;
      var typeKey = channelType(ch);
      var typeTxt = typeKey + " " + (TYPE_LABELS[typeKey] || "") + " " + channelCat(ch) + " " + (CAT_LABELS[channelCat(ch)] || "");
      if (q && (ch.name + " " + ch.call + " " + ch.num + " " + pad(ch.num) + " " + eraTxt + " " + (ch.desc || "") + " " + typeTxt + " " + nowPre + " " + nextPre + " " + titles).toLowerCase().indexOf(q) < 0) return;
      var headKey = channelType(ch);
      if (headKey !== guideHeadShown) {
        guideHeadShown = headKey;
        var hd = document.createElement("div");
        hd.className = "guide-era-head";
        hd.textContent = TYPE_LABELS[headKey] || headKey;
        list.appendChild(hd);
      }
      var pos = scheduleAt(ch, Date.now());
      var gitems = playItems(ch);
      var nowTxt = "—", nextTxt = "";
      if (pos) {
        var it = gitems[pos.index];
        nowTxt = it.list ? "YouTube playlist" : (it.title || "YouTube video");
        if (!pos.unknown) nowTxt += " · " + fmt(pos.offset) + " in";
        var nx = gitems[(pos.index + 1) % gitems.length];
        if (gitems.length > 1) nextTxt = "Next: " + (nx.list ? "playlist" : (nx.title || "video"));
      }
      var row = document.createElement("div");
      row.className = "grow" + (ch.id === state.channel ? " on" : "");
      row.dataset.ch = ch.id;
      row.innerHTML = '<div class="gnum">' + pad(ch.num) + '<br><small>' + escapeHtml(ch.call) + '</small>' + (ch.custom ? '' : '<span class="gera">' + escapeHtml(decadeShort(decadeOfChannel(ch))) + '</span>') + '</div>' +
        '<div class="gname">' + escapeHtml(ch.name) + (ch.custom ? ' <span class="paid-tag small" style="background:rgba(46,230,214,.12);color:#9ff7ee;border-color:rgba(46,230,214,.5)">MY CHANNEL</span>' : '') + '<small>' + escapeHtml(ch.desc || "") + '</small></div>' +
        '<div class="gnow">Now: ' + escapeHtml(nowTxt) + '<small>' + escapeHtml(nextTxt) + '</small></div>' +
        '<div class="gbtns"><button class="gstar' + (state.favorites.indexOf(ch.id) >= 0 ? " on" : "") + '" type="button" data-fav="' + ch.id + '" aria-label="Favorite ' + escapeHtml(ch.name) + '">' + (state.favorites.indexOf(ch.id) >= 0 ? "&#9733;" : "&#9734;") + '</button><button class="btn" type="button" data-tune="' + ch.id + '">Watch</button></div>';
      list.appendChild(row);
    });
    if (!list.children.length) list.innerHTML = '<p class="hint">No channels match.</p>';
  }

  // ---------- custom channels ----------
  var editingId = null;
  function parseLink(raw) {
    var s = String(raw || "").trim();
    if (!s) return null;
    if (/^[\w-]{11}$/.test(s)) return { yt: s };
    var url;
    try { url = new URL(/^https?:\/\//i.test(s) ? s : "https://" + s); } catch (e) { return { error: s }; }
    var host = url.hostname.replace(/^www\.|^m\.|^music\./, "");
    var list = url.searchParams.get("list");
    if (host === "youtu.be") {
      var id = url.pathname.split("/")[1];
      if (/^[\w-]{11}$/.test(id)) return { yt: id };
    }
    if (host === "youtube.com" || host === "youtube-nocookie.com") {
      var m = url.pathname.match(/^\/(?:embed|shorts|live|v)\/([\w-]{11})/);
      if (m) return { yt: m[1] };
      var v = url.searchParams.get("v");
      if (v && /^[\w-]{11}$/.test(v)) return { yt: v };
      if (url.pathname === "/playlist" && list) return { list: list };
      if (list && !v) return { list: list };
    }
    return { error: s };
  }
  function oembed(item) {
    var u = item.list ? "https://www.youtube.com/playlist?list=" + encodeURIComponent(item.list) : "https://www.youtube.com/watch?v=" + encodeURIComponent(item.yt);
    return fetch("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent(u))
      .then(function (r) {
        if (r.status === 200) return r.json().then(function (j) { return { ok: true, title: j.title, by: j.author_name }; });
        if (r.status === 401) return { ok: false, reason: "embedding is turned off by the owner" };
        if (r.status === 404) return { ok: false, reason: "not found or private" };
        return { ok: false, reason: "YouTube said " + r.status };
      })
      .catch(function () { return { ok: null, reason: "could not check (offline?)" }; });
  }
  function renderMine() {
    var list = $("mineList");
    list.innerHTML = "";
    var chans = allChannels().filter(function (c) { return c.custom; });
    if (!chans.length) list.innerHTML = '<p class="hint">No custom channels yet. Add one below with YouTube links.</p>';
    chans.forEach(function (ch) {
      var row = document.createElement("div");
      row.className = "mrow";
      row.dataset.ch = ch.id;
      row.innerHTML = '<div class="minfo"><b>CH ' + pad(ch.num) + " · " + escapeHtml(ch.name) + '</b><small>' + ch.items.length + (ch.items.length === 1 ? " video" : " videos") + '</small></div>' +
        '<button class="btn" type="button" data-tune="' + ch.id + '">Watch</button>' +
        '<button class="btn" type="button" data-share="' + ch.id + '">Share</button>' +
        '<button class="btn" type="button" data-edit="' + ch.id + '">Edit</button>' +
        '<button class="btn danger" type="button" data-del="' + ch.id + '">Delete</button>';
      list.appendChild(row);
    });
  }
  function startEdit(id) {
    var c = state.custom.filter(function (x) { return x.id === id; })[0];
    if (!c) return;
    editingId = id;
    $("chanFormTitle").textContent = "Edit channel";
    $("chanName").value = c.name;
    $("chanLinks").value = c.items.map(function (i) { return i.list ? "https://www.youtube.com/playlist?list=" + i.list : "https://www.youtube.com/watch?v=" + i.yt; }).join("\n");
    $("chanSave").textContent = "Save changes";
    $("chanCancel").hidden = false;
    $("chanPreview").innerHTML = "";
    $("chanName").focus();
  }
  function cancelEdit() {
    editingId = null;
    $("chanFormTitle").textContent = "Add a channel";
    $("chanName").value = "";
    $("chanLinks").value = "";
    $("chanSave").textContent = "Save channel";
    $("chanCancel").hidden = true;
    $("chanPreview").innerHTML = "";
  }
  function newId() { return "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function nextCustomNum() {
    var used = {};
    allChannels().forEach(function (c) { used[c.num] = true; });
    var n = CUSTOM_NUM_START;
    while (used[n]) n++;
    return n;
  }
  function submitChannel(ev) {
    ev.preventDefault();
    var name = $("chanName").value.trim() || "My Channel";
    var lines = $("chanLinks").value.split(/[\n,\s]+/).map(function (s) { return s.trim(); }).filter(Boolean);
    var parsed = lines.map(parseLink);
    var prev = $("chanPreview");
    if (!lines.length) { prev.innerHTML = '<div class="bad">Paste at least one YouTube link.</div>'; return; }
    var bad = parsed.filter(function (p) { return !p || p.error; });
    if (bad.length) { prev.innerHTML = bad.map(function (p) { return '<div class="bad">Not a YouTube link: ' + escapeHtml(p.error) + "</div>"; }).join(""); return; }
    // de-duplicate
    var seen = {};
    parsed = parsed.filter(function (p) { var k = p.list ? "l" + p.list : "v" + p.yt; if (seen[k]) return false; seen[k] = true; return true; });
    prev.innerHTML = '<div>Checking links with YouTube…</div>';
    $("chanSave").disabled = true;
    Promise.all(parsed.map(oembed)).then(function (results) {
      $("chanSave").disabled = false;
      var items = [], msgs = [];
      parsed.forEach(function (p, i) {
        var r = results[i];
        var label = p.list ? "playlist " + p.list : p.yt;
        if (r.ok === false) { msgs.push('<div class="bad">Skipped ' + escapeHtml(label) + ": " + escapeHtml(r.reason) + "</div>"); return; }
        var old = null;
        if (editingId) {
          var c = state.custom.filter(function (x) { return x.id === editingId; })[0];
          if (c) old = c.items.filter(function (o) { return (p.yt && o.yt === p.yt) || (p.list && o.list === p.list); })[0];
        }
        items.push({ yt: p.yt || null, list: p.list || null, title: r.title || (old && old.title) || "", by: r.by || (old && old.by) || "", dur: (old && old.dur) || (p.yt && state.durs[p.yt]) || 0 });
        msgs.push('<div class="ok">Added: ' + escapeHtml(r.title || label) + (r.ok === null ? " (not checked)" : "") + "</div>");
      });
      prev.innerHTML = msgs.join("");
      if (!items.length) { prev.innerHTML += '<div class="bad">None of those videos can be played here.</div>'; return; }
      var id;
      if (editingId) {
        var ch = state.custom.filter(function (x) { return x.id === editingId; })[0];
        ch.name = name; ch.items = items; id = ch.id;
      } else {
        id = newId();
        state.custom.push({ id: id, num: nextCustomNum(), name: name, items: items });
      }
      cancelEditKeepPreview(prev.innerHTML);
      saveNow().then(function (ok) { if (!ok) toast("Couldn't save on this device. Use Backup to keep a copy."); });
      renderMine();
      if (state.channel === id || !editingId) { /* stay */ }
      if (!findChannel(state.channel)) state.channel = id;
      if (current.chId === id) tune(id, { auto: true });
      renderNow();
    });
  }
  function cancelEditKeepPreview(html) { cancelEdit(); $("chanPreview").innerHTML = html; }
  function deleteChannel(id) {
    var ch = findChannel(id);
    confirmAsk("Delete channel “" + (ch ? ch.name : "") + "”?", function () {
      state.custom = state.custom.filter(function (c) { return c.id !== id; });
      state.favorites = state.favorites.filter(function (f) { return f !== id; });
      if (state.channel === id) { state.channel = BUILTIN[0].id; evSync(); tune(state.channel, { auto: true }); }
      saveNow();
      renderMine(); renderNow();
    });
  }

  // ---------- favorites ----------
  function renderFavs() {
    var list = $("favList");
    list.innerHTML = "";
    var favs = everyChannels().filter(function (c) { return state.favorites.indexOf(c.id) >= 0; });
    if (!favs.length) { list.innerHTML = '<p class="hint">No favorites yet.</p>'; return; }
    favs.forEach(function (ch) {
      var row = document.createElement("div");
      row.className = "mrow";
      var era = ch.custom ? "" : " · " + decadeById(decadeOfChannel(ch)).label;
      row.innerHTML = '<div class="minfo"><b>CH ' + pad(ch.num) + " · " + escapeHtml(ch.name) + escapeHtml(era) + '</b></div>' +
        '<button class="btn" type="button" data-tune="' + ch.id + '">Watch</button>' +
        '<button class="btn" type="button" data-unfav="' + ch.id + '">Remove</button>';
      list.appendChild(row);
    });
  }

  // ---------- sharing ----------
  function b64urlEncode(str) {
    var bytes = new TextEncoder().encode(str), bin = "";
    bytes.forEach(function (b) { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function b64urlDecode(s) {
    s = s.replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    var bin = atob(s), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  function baseUrl() { return location.href.split("#")[0]; }
  function channelSharePayload(ch) {
    if (!ch.custom) return { t: "ch", b: ch.id, r: state.room, d: state.decade };
    return { t: "cu", r: state.room, d: state.decade, c: { name: ch.name, items: ch.items.map(function (i) { return [i.yt || "", i.list || "", i.title || "", i.by || "", i.dur || 0]; }) } };
  }
  function allSharePayload() {
    return { t: "all", r: state.room, d: state.decade, fav: state.favorites.filter(function (f) { return findChannel(f) && !findChannel(f).custom; }),
      c: state.custom.map(function (c) { return { name: c.name, fav: state.favorites.indexOf(c.id) >= 0, items: c.items.map(function (i) { return [i.yt || "", i.list || "", i.title || "", i.by || "", i.dur || 0]; }) }; }) };
  }
  function shareLink(payload) { return baseUrl() + "#ev=" + b64urlEncode(JSON.stringify(payload)); }
  function itemsFromArr(arr) {
    return (arr || []).filter(function (a) { return Array.isArray(a) && (a[0] || a[1]); }).map(function (a) {
      return { yt: a[0] || null, list: a[1] || null, title: String(a[2] || "").slice(0, 160), by: String(a[3] || "").slice(0, 80), dur: Number(a[4]) || 0 };
    });
  }
  function renderShare() {
    var ch = findChannel(state.channel) || allChannels()[0];
    $("shareChDesc").textContent = "CH " + pad(ch.num) + " · " + ch.name + (ch.custom ? " (your channel, included in the link)" : "");
    $("shareChLink").value = shareLink(channelSharePayload(ch));
    $("shareAllLink").value = shareLink(allSharePayload());
    $("shareNote").textContent = "";
    $("shareFileNote").hidden = location.protocol !== "file:";
  }
  function copyText(text, noteEl) {
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) {}
      document.body.removeChild(ta);
      return ok;
    }
    var done = function (ok) { if (noteEl) noteEl.textContent = ok ? "Link copied." : "Couldn't copy automatically. Select the link and copy it."; };
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(fallback()); });
    } else done(fallback());
  }

  var incoming = null;
  function handleHash() {
    var m = location.hash.match(/[#&]ev=([A-Za-z0-9\-_]+)/);
    var sm = location.hash.match(/[#&]streamer=1/);
    if (sm) {
      var applied = applyStreamerState();
      setRoom(state.room);
      enterStreamer(true);
      if (applied) {
        // Start the carried channel right away (muted), since OBS cannot tap "Turn on the TV".
        tuned = true;
        state.power = true;
        document.body.classList.remove("powered-off");
        $("tuneOverlay").hidden = true;
        tune(state.channel, { auto: true });
        layout();
        renderNow();
      }
    }
    if (!m) return;
    var p;
    try { p = JSON.parse(b64urlDecode(m[1])); } catch (e) { toast("That share link couldn't be read."); return; }
    if (!p || typeof p !== "object") return;
    if (p.d && DECADES.some(function (d) { return d.id === p.d; })) state.decade = p.d;
    else if (p.r && ROOMS.some(function (r) { return r.id === p.r; })) state.decade = decadeOfRoom(p.r);
    if (p.r && ROOMS.some(function (r) { return r.id === p.r; })) setRoom(p.r);
    else if (p.d && DECADES.some(function (d) { return d.id === p.d; })) setRoom(decadeById(p.d).defaultRoom);
    if (p.t === "ch" && findChannel(p.b)) {
      changeChannel(p.b);
      toast("Tuned to " + findChannel(p.b).name);
    } else if (p.t === "cu" && p.c) {
      incoming = { channels: [{ name: String(p.c.name || "Shared channel").slice(0, 40), items: itemsFromArr(p.c.items), fav: false }], fav: [] };
      showIncoming();
    } else if (p.t === "all") {
      incoming = { channels: (p.c || []).map(function (c) { return { name: String(c.name || "Shared channel").slice(0, 40), items: itemsFromArr(c.items), fav: !!c.fav }; }), fav: (p.fav || []).filter(function (f) { return !!findChannel(f); }) };
      showIncoming();
    }
  }
  function showIncoming() {
    var body = $("incomingBody");
    var html = "";
    incoming.channels.forEach(function (c) {
      html += "<p><b>" + escapeHtml(c.name) + "</b> · " + c.items.length + (c.items.length === 1 ? " video" : " videos") + "</p><ul>" +
        c.items.slice(0, 8).map(function (i) { return "<li>" + escapeHtml(i.title || (i.list ? "YouTube playlist" : i.yt)) + "</li>"; }).join("") + (c.items.length > 8 ? "<li>…</li>" : "") + "</ul>";
    });
    if (incoming.fav.length) html += "<p>Favorites: " + incoming.fav.map(function (f) { return escapeHtml(findChannel(f).name); }).join(", ") + "</p>";
    if (!incoming.channels.length && !incoming.fav.length) html = "<p>This link has no channels.</p>";
    body.innerHTML = html;
    $("incomingWatch").hidden = !incoming.channels.length;
    $("incomingAdd").hidden = !incoming.channels.length && !incoming.fav.length;
    openSheet("incomingSheet");
  }
  function addIncoming() {
    var firstId = null;
    incoming.channels.forEach(function (c) {
      var existing = state.custom.filter(function (x) { return x.name === c.name && JSON.stringify(x.items.map(function (i) { return i.yt || i.list; })) === JSON.stringify(c.items.map(function (i) { return i.yt || i.list; })); })[0];
      var id = existing ? existing.id : newId();
      if (!existing) state.custom.push({ id: id, num: nextCustomNum(), name: c.name, items: c.items });
      if (c.fav && state.favorites.indexOf(id) < 0) state.favorites.push(id);
      if (!firstId) firstId = id;
    });
    incoming.fav.forEach(function (f) { if (state.favorites.indexOf(f) < 0) state.favorites.push(f); });
    saveNow();
    closeSheet("incomingSheet");
    clearHash();
    if (firstId) changeChannel(firstId);
    toast("Added to My Channels");
  }
  function watchIncoming() {
    var c = incoming.channels[0];
    var id = newId();
    // Temporary channel for this visit only: kept in memory, never written to saved channels.
    sessionChannels.push({ id: id, num: nextCustomNum(), name: c.name, items: c.items });
    closeSheet("incomingSheet");
    clearHash();
    changeChannel(id);
    toast("Watching shared channel for this visit. Use My Channels to keep it.");
  }
  function clearHash() { try { history.replaceState(null, "", baseUrl()); } catch (e) {} }

  // ---------- streamer mode ----------
  function applyStreamer() {
    var s = state.streamer;
    var b = $("streamerBrand");
    b.className = "streamer-brand pos-" + s.brandPos;
    b.style.setProperty("--accent", s.color);
    b.innerHTML = '<div class="sb-name">' + escapeHtml(s.brand || "EdgeVision") + "</div>" + (s.tag ? '<div class="sb-tag">' + escapeHtml(s.tag) + "</div>" : "") + (s.info ? '<div class="sb-ch" id="sbCh"></div>' : "");
    var w = $("webcamBox");
    w.className = "webcam-box pos-" + s.camPos + (s.camShape === "round" ? " round" : s.camShape === "circle" ? " circle" : "");
    w.style.setProperty("--accent", s.color);
    ["bg-clean", "bg-green", "bg-transparent"].forEach(function (c) { document.body.classList.remove(c); });
    if (s.bg !== "room") document.body.classList.add("bg-" + s.bg);
    var on = document.body.classList.contains("streamer");
    b.hidden = !on;
    w.hidden = !(on && s.cam);
    updateStreamerInfo();
    if (on && s.cam && s.camLive) startCam(); else stopCam();
  }
  function updateStreamerInfo() {
    var el = $("sbCh");
    if (!el) return;
    var ch = findChannel(state.channel);
    if (ch) el.textContent = "CH " + pad(ch.num) + " · " + ch.name;
  }
  var camStream = null;
  function startCam() {
    if (camStream || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { if (!navigator.mediaDevices) $("webcamLabel").textContent = "WEBCAM AREA"; return; }
    navigator.mediaDevices.getUserMedia({ video: true, audio: false }).then(function (st) {
      camStream = st;
      $("webcamVideo").srcObject = st;
      $("webcamBox").classList.add("live");
    }).catch(function () { $("webcamLabel").textContent = "WEBCAM AREA"; toast("Camera not available. The webcam area stays as a placeholder."); });
  }
  function stopCam() {
    if (camStream) { camStream.getTracks().forEach(function (t) { t.stop(); }); camStream = null; }
    $("webcamVideo").srcObject = null;
    $("webcamBox").classList.remove("live");
  }
  function layoutStreamerBits(stageW, stageH) {
    if (!document.body.classList.contains("streamer")) return;
    var w = $("webcamBox");
    var ww = stageW * 0.22;
    w.style.width = ww + "px";
    w.style.height = (state.streamer.camShape === "circle" ? ww : ww * 9 / 16) + "px";
  }
  function enterStreamer(fromLink) {
    document.body.classList.add("streamer");
    $("exitStreamer").hidden = !!fromLink && /[?&#]obs=1/.test(location.href);
    applyStreamer();
    layout();
  }
  function exitStreamer() {
    document.body.classList.remove("streamer", "ui-hidden");
    $("exitStreamer").hidden = true;
    stopCam();
    applyStreamer();
    layout();
    if (/streamer=1/.test(location.hash)) clearHash();
  }
  function fillStreamerForm() {
    var s = state.streamer;
    $("stBrand").value = s.brand; $("stTag").value = s.tag; $("stColor").value = s.color;
    $("stBrandPos").value = s.brandPos; $("stBg").value = s.bg; $("stCam").checked = !!s.cam;
    $("stCamPos").value = s.camPos; $("stCamShape").value = s.camShape; $("stCamLive").checked = !!s.camLive; $("stInfo").checked = !!s.info;
    $("stNote").textContent = "";
  }
  function readStreamerForm() {
    var s = state.streamer;
    s.brand = $("stBrand").value.trim().slice(0, 32); s.tag = $("stTag").value.trim().slice(0, 48); s.color = $("stColor").value;
    s.brandPos = $("stBrandPos").value; s.bg = $("stBg").value; s.cam = $("stCam").checked;
    s.camPos = $("stCamPos").value; s.camShape = $("stCamShape").value; s.camLive = $("stCamLive").checked; s.info = $("stInfo").checked;
    save();
    applyStreamer();
    layout();
  }
  function streamerLink() {
    // OBS Browser Source has its own storage, so carry the streamer settings, room and channel in the link.
    var ch = findChannel(state.channel);
    var payload = { s: state.streamer, r: state.room, d: state.decade, ch: state.channel };
    if (ch && ch.custom) payload.c = { name: ch.name, items: ch.items.map(function (i) { return [i.yt || "", i.list || "", i.title || "", i.by || "", i.dur || 0]; }) };
    return baseUrl() + "#streamer=1&obs=1&st=" + b64urlEncode(JSON.stringify(payload));
  }
  function applyStreamerState() {
    var stMatch = location.hash.match(/[#&]st=([A-Za-z0-9\-_]+)/);
    if (!stMatch) return false;
    try {
      var st = JSON.parse(b64urlDecode(stMatch[1]));
      if (!st || typeof st !== "object") return false;
      if (st.s && typeof st.s === "object") state.streamer = Object.assign(defaults().streamer, st.s);
      if (st.r && ROOMS.some(function (r) { return r.id === st.r; })) state.room = st.r;
      if (st.d && DECADES.some(function (d) { return d.id === st.d; })) state.decade = st.d;
      else state.decade = decadeOfRoom(state.room);
      if (decadeOfRoom(state.room) !== state.decade) state.room = decadeById(state.decade).defaultRoom;
      if (st.c && Array.isArray(st.c.items)) {
        var items = itemsFromArr(st.c.items);
        if (items.length) {
          var sid = newId();
          sessionChannels.push({ id: sid, num: nextCustomNum(), name: String(st.c.name || "Shared channel").slice(0, 40), items: items });
          state.channel = sid;
        }
      } else if (typeof st.ch === "string" && findChannel(st.ch)) {
        state.channel = st.ch;
      }
      evSync();
      return true;
    } catch (e) { return false; }
  }

  // ---------- sheets ----------
  var openSheets = [];
  function hostSheetsInRoomFull() {
    var wrap = $("stageWrap");
    if (!wrap || typeof isRoomFull !== "function" || !isRoomFull()) return;
    Array.prototype.forEach.call(document.querySelectorAll(".sheet"), function (sheet) {
      if (sheet.parentNode !== wrap) wrap.appendChild(sheet);
    });
  }
  function restoreSheetsFromRoomFull() {
    if (typeof isRoomFull === "function" && isRoomFull()) return;
    Array.prototype.forEach.call(document.querySelectorAll(".sheet"), function (sheet) {
      if (sheet.parentNode !== document.body) document.body.appendChild(sheet);
    });
  }
  function openSheet(id) {
    hostSheetsInRoomFull();
    var el = $(id);
    el.hidden = false;
    openSheets.push(id);
    if (id === "guideSheet") { renderGuide(); if (window.EdgeAds) window.EdgeAds.refresh(); }
    if (id === "mineSheet") renderMine();
    if (id === "favSheet") renderFavs();
    if (id === "shareSheet") renderShare();
    if (id === "streamerSheet") fillStreamerForm();
    if (id === "settingsSheet") $("settingsSaveInfo").textContent = saveState.blocked ? "Changes are not being saved on this device." : "Your channels, favorites, room and settings are saved automatically on this device.";
  }
  function closeSheet(id) {
    $(id).hidden = true;
    openSheets = openSheets.filter(function (x) { return x !== id; });
  }
  var confirmCb = null;
  function confirmAsk(text, cb) { $("confirmText").textContent = text; confirmCb = cb; openSheet("confirmSheet"); }

  var toastTimer = null;
  function toast(t) {
    var el = $("toast");
    el.textContent = t; el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2600);
  }

  // ---------- backup ----------
  function downloadBackup() {
    var data = { format: "edgevision-backup", version: 1, savedAt: new Date().toISOString(), state: snapshot() };
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    var d = new Date();
    a.href = URL.createObjectURL(blob);
    a.download = "edgevision-backup-" + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + ".json";
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    $("settingsNote").textContent = "Backup downloaded.";
  }
  function restoreBackup(file) {
    var fr = new FileReader();
    fr.onload = function () {
      try {
        var o = JSON.parse(fr.result);
        if (!o || o.format !== "edgevision-backup" || !o.state) throw new Error("bad");
        var keepPower = state.power;
        state = sanitize(o.state);
        introStartup = false;
        introAutoTrying = false;
        evSync();
        state.power = keepPower;
        setRoom(state.room);
        tuned = true;
        tune(state.channel, { auto: true });
        saveNow();
        renderNow();
        $("settingsNote").textContent = "Backup restored.";
      } catch (e) { $("settingsNote").textContent = "That file isn't an EdgeVision backup."; }
    };
    fr.readAsText(file);
  }

  // ---------- events ----------
  function bind() {
    $("btnTune").addEventListener("click", function () {
      tuned = true;
      introAutoTrying = false;
      state.muted = true; // start muted so autoplay is allowed; Sound button unmutes
      $("tuneOverlay").hidden = true;
      tune(state.channel, { auto: true });
      if (state.channel === "intro") { markIntroSeen(); syncIntroControls(); }
      else toast("TV on. Tap SOUND on the remote to hear it.");
    });
    $("rbPower").addEventListener("click", function () { setPower(!state.power); });
    $("rbChUp").addEventListener("click", function () { step(1); });
    $("rbChDown").addEventListener("click", function () { step(-1); });
    $("rbFav").addEventListener("click", function () { step(1, true); });
    $("rbLast").addEventListener("click", function () { if (state.lastChannel && findChannel(state.lastChannel)) changeChannel(state.lastChannel); });
    $("rbMute").addEventListener("click", function () {
      if (!tuned) { tuned = true; tune(state.channel, { auto: true }); }
      if (radioOn && (state.muted || state.volume === 0)) stopRadio(true);
      state.muted = !(state.muted || state.volume === 0);
      if (!state.muted && state.volume === 0) state.volume = 60;
      if (state.muted) state.volume = state.volume || 60;
      applySound(); save();
    });
    $("rbVolUp").addEventListener("click", function () { if (!tuned) { tuned = true; tune(state.channel, { auto: true }); } if (radioOn) stopRadio(true); state.volume = Math.min(100, state.volume + 10); state.muted = false; applySound(); save(); toast("Volume " + state.volume); });
    $("rbVolDown").addEventListener("click", function () { if (!tuned) { tuned = true; tune(state.channel, { auto: true }); } state.volume = Math.max(0, state.volume - 10); if (state.volume === 0) state.muted = true; applySound(); save(); toast("Volume " + state.volume); });
    Array.prototype.forEach.call(document.querySelectorAll(".key[data-digit]"), function (b) { b.addEventListener("click", function () { digit(b.dataset.digit); }); });
    $("rbGuide").addEventListener("click", function () { openSheet("guideSheet"); });
    $("btnStar").addEventListener("click", function () { toggleFav(); });
    $("btnGuide").addEventListener("click", function () { openSheet("guideSheet"); });
    $("btnMine").addEventListener("click", function () { openSheet("mineSheet"); });
    $("btnFavs").addEventListener("click", function () { openSheet("favSheet"); });
    $("btnShare").addEventListener("click", function () { openSheet("shareSheet"); });
    $("btnStreamer").addEventListener("click", function () { openSheet("streamerSheet"); });
    $("btnSettings").addEventListener("click", function () { openSheet("settingsSheet"); });
    $("btnMore").addEventListener("click", function () { openSheet("moreSheet"); });
    if ($("btnRooms")) $("btnRooms").addEventListener("click", openRoomsGallery);
    if ($("btnRoomsTop")) $("btnRoomsTop").addEventListener("click", openRoomsGallery);
    if ($("btnRoomsMore")) $("btnRoomsMore").addEventListener("click", function () { closeSheet("moreSheet"); openRoomsGallery(); });
    if ($("guideDecades")) $("guideDecades").addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest("[data-decade]") : null;
      if (!b) return;
      guideDecade = b.dataset.decade;
      renderGuide();
    });
    if ($("guideCats")) $("guideCats").addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest("[data-cat]") : null;
      if (!b) return;
      guideCat = b.dataset.cat;
      renderGuide();
    });
    if ($("btnMovies")) $("btnMovies").addEventListener("click", openMovies);
    if ($("btnMoviesMore")) $("btnMoviesMore").addEventListener("click", function () { closeSheet("moreSheet"); openMovies(); });
    if ($("btnMoviesStage")) $("btnMoviesStage").addEventListener("click", openMovies);
    if ($("shelfLayer")) $("shelfLayer").addEventListener("click", openMovies);
    if ($("movieSearch")) $("movieSearch").addEventListener("input", renderMovies);
    if ($("movieSort")) $("movieSort").addEventListener("change", function () { movieSort = $("movieSort").value || "title"; renderMovies(); });
    if ($("movieList")) {
      $("movieList").addEventListener("click", function (e) {
        var more = e.target.closest ? e.target.closest("#movieMore") : null;
        if (more) { appendMoviePage(); }
      });
      if (window.IntersectionObserver) {
        movieObserver = new IntersectionObserver(function (entries) {
          entries.forEach(function (en) { if (en.isIntersecting) appendMoviePage(); });
        }, { root: $("movieSheet") ? $("movieSheet").querySelector(".sheet-card") : null, rootMargin: "240px" });
      }
    }
    if ($("movieGenres")) $("movieGenres").addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest("[data-genre]") : null;
      if (!b) return;
      movieGenre = b.dataset.genre;
      Array.prototype.forEach.call($("movieGenres").querySelectorAll("[data-genre]"), function (x) { x.classList.toggle("on", x === b); });
      renderMovies();
    });
    if ($("movieList")) $("movieList").addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest("[data-movie]") : null;
      if (!b) return;
      var m = findMovie(b.dataset.movie);
      if (!m) return;
      if (state.kidsMode && !movieKidSafe(m)) return;
      closeSheet("movieSheet");
      playMovie(m, savedMovieTime(m.id) ? true : false);
    });
    if ($("continueWatching")) $("continueWatching").addEventListener("click", function (e) {
      var resumeBtn = e.target.closest ? e.target.closest("[data-resume-movie]") : null;
      var restartBtn = e.target.closest ? e.target.closest("[data-restart-movie]") : null;
      var id = resumeBtn ? resumeBtn.dataset.resumeMovie : (restartBtn ? restartBtn.dataset.restartMovie : "");
      if (!id) return;
      var m = findMovie(id);
      if (!m) return;
      if (state.kidsMode && !movieKidSafe(m)) return;
      closeSheet("movieSheet");
      playMovie(m, restartBtn ? "restart" : true);
    });
    if ($("btnBackLive")) $("btnBackLive").addEventListener("click", backToLive);
    ["rbPause", "fsPause"].forEach(function (id) { if ($(id)) $(id).addEventListener("click", togglePause); });
    ["rbRew", "fsRew"].forEach(function (id) { if ($(id)) $(id).addEventListener("click", function () { seekBy(-30); }); });
    ["rbFfwd", "fsFfwd"].forEach(function (id) { if ($(id)) $(id).addEventListener("click", function () { seekBy(30); }); });
    ["rbLive", "fsLive"].forEach(function (id) { if ($(id)) $(id).addEventListener("click", returnToLive); });
    if (archiveEl()) {
      archiveEl().addEventListener("ended", function () {
        if (movieMode) { if (movieMode.movie) clearMovieProgress(movieMode.movie.id); setNowStatus("Movie finished. Back to live TV when you are ready."); return; }
        var ch = findChannel(current.chId);
        if (ch && ch.id === "intro") { finishIntro(); return; }
        if (ch) tune(ch.id, { auto: true });
      });
      archiveEl().addEventListener("error", function () {
        if (movieMode) { setNowStatus("This archive movie could not be loaded."); return; }
        setNowStatus("This archive video could not be loaded.");
      });
    }
    $("btnZoom").addEventListener("click", function () { state.zoomOut = !state.zoomOut; layout(); save(); });
    if ($("roomControlsToggle")) $("roomControlsToggle").addEventListener("click", function () {
      var open = !document.body.classList.contains("room-controls-open");
      document.body.classList.toggle("room-controls-open", open);
      this.setAttribute("aria-expanded", open ? "true" : "false");
      this.setAttribute("aria-label", open ? "Hide room controls" : "Show room controls");
    });
    if ($("roomControls")) $("roomControls").addEventListener("click", function (e) {
      if (e.target.closest && e.target.closest("button") && document.body.classList.contains("room-fullscreen") && e.target.closest("button").id !== "btnZoom" && e.target.closest("button").id !== "btnFullRoom") {
        document.body.classList.remove("room-controls-open");
        if ($("roomControlsToggle")) $("roomControlsToggle").setAttribute("aria-expanded", "false");
      }
    });
    if ($("btnFull")) $("btnFull").addEventListener("click", enterTvFull);
    if ($("btnFullRoom")) $("btnFullRoom").addEventListener("click", enterRoomFull);
    if ($("btnExitFull")) $("btnExitFull").addEventListener("click", function () {
      if (isRoomFull()) exitRoomFull();
      else exitTvFull();
    });
    document.addEventListener("fullscreenchange", function () { syncFullButtons(); syncRoomFullButtons(); layout(); });
    document.addEventListener("webkitfullscreenchange", function () { syncFullButtons(); syncRoomFullButtons(); layout(); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && fakeFull) exitTvFull();
      if (e.key === "Escape" && fakeRoomFull) exitRoomFull();
    });
    $("guideSearch").addEventListener("input", function () {
      // A search looks across every decade and category, so a leftover filter can't hide matches.
      if ($("guideSearch").value.trim()) { guideDecade = "all"; guideCat = "all"; }
      renderGuide();
    });
    $("guideFavOnly").addEventListener("change", renderGuide);

    document.addEventListener("click", function (e) {
      var t = e.target.closest ? e.target.closest("[data-close],[data-tune],[data-fav],[data-edit],[data-del],[data-share],[data-unfav],[data-more]") : null;
      if (!t) {
        if (e.target.classList && e.target.classList.contains("sheet")) closeSheet(e.target.id);
        return;
      }
      if (t.dataset.close) closeSheet(t.dataset.close);
      else if (t.dataset.fav) toggleFav(t.dataset.fav);
      else if (t.dataset.unfav) toggleFav(t.dataset.unfav);
      else if (t.dataset.tune) { changeChannel(t.dataset.tune); openSheets.slice().forEach(closeSheet); }
      else if (t.dataset.edit) startEdit(t.dataset.edit);
      else if (t.dataset.del) deleteChannel(t.dataset.del);
      else if (t.dataset.share) { var ch = findChannel(t.dataset.share); openSheet("shareSheet"); $("shareChDesc").textContent = "CH " + pad(ch.num) + " · " + ch.name + " (your channel, included in the link)"; $("shareChLink").value = shareLink(channelSharePayload(ch)); }
      else if (t.dataset.more) { closeSheet("moreSheet"); openSheet(t.dataset.more); }
    });

    $("chanForm").addEventListener("submit", submitChannel);
    $("chanCancel").addEventListener("click", cancelEdit);
    $("shareChCopy").addEventListener("click", function () { copyText($("shareChLink").value, $("shareNote")); });
    $("shareAllCopy").addEventListener("click", function () { copyText($("shareAllLink").value, $("shareNote")); });
    $("incomingAdd").addEventListener("click", addIncoming);
    $("incomingWatch").addEventListener("click", watchIncoming);

    ["stBrand", "stTag", "stColor", "stBrandPos", "stBg", "stCam", "stCamPos", "stCamShape", "stCamLive", "stInfo"].forEach(function (id) {
      $(id).addEventListener("input", readStreamerForm);
      $(id).addEventListener("change", readStreamerForm);
    });
    $("stEnter").addEventListener("click", function () { readStreamerForm(); closeSheet("streamerSheet"); enterStreamer(false); });
    $("stCopy").addEventListener("click", function () { readStreamerForm(); copyText(streamerLink(), $("stNote")); });
    $("btnExitStreamer").addEventListener("click", exitStreamer);
    $("btnStreamerSettings").addEventListener("click", function () { openSheet("streamerSheet"); });

    $("btnBackup").addEventListener("click", downloadBackup);
    $("btnRestore").addEventListener("click", function () { $("restoreFile").click(); });
    $("restoreFile").addEventListener("change", function () { if (this.files[0]) restoreBackup(this.files[0]); this.value = ""; });
    $("btnReset").addEventListener("click", function () {
      confirmAsk("Reset EdgeVision? This removes your custom channels and favorites on this device.", function () {
        var fresh = defaults();
        state = fresh;
        evSync();
        try { localStorage.removeItem(LS_KEY); } catch (e) {}
        dbPut(LS_KEY, Object.assign(snapshot(), { savedAt: Date.now() }));
        state.decade = "90s";
        setRoom("store");
        tune(state.channel, { auto: true });
        saveNow();
        closeSheet("settingsSheet");
        toast("EdgeVision reset");
      });
    });
    $("confirmYes").addEventListener("click", function () { closeSheet("confirmSheet"); var cb = confirmCb; confirmCb = null; if (cb) cb(); });
    $("confirmNo").addEventListener("click", function () { closeSheet("confirmSheet"); confirmCb = null; });

    document.addEventListener("keydown", function (e) {
      var tag = (e.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if (e.key === "Escape") { if (openSheets.length) closeSheet(openSheets[openSheets.length - 1]); else if (document.body.classList.contains("streamer")) exitStreamer(); return; }
      if (openSheets.length) return;
      if (e.key === "ArrowUp" || e.key === "PageUp") { e.preventDefault(); step(1); }
      else if (e.key === "ArrowDown" || e.key === "PageDown") { e.preventDefault(); step(-1); }
      else if (/^[0-9]$/.test(e.key)) digit(e.key);
      else if (e.key === "Enter" && entry) commitEntry();
      else if (e.key === "m" || e.key === "M") $("rbMute").click();
      else if (e.key === "f" || e.key === "F") toggleFav();
      else if (e.key === "g" || e.key === "G") openSheet("guideSheet");
      else if (e.key === "p" || e.key === "P") setPower(!state.power);
      else if (e.key === "l" || e.key === "L") $("rbLast").click();
      else if ((e.key === "h" || e.key === "H") && document.body.classList.contains("streamer")) document.body.classList.toggle("ui-hidden");
    });
    window.addEventListener("resize", layout);
    window.addEventListener("orientationchange", function () { setTimeout(layout, 200); });
    window.addEventListener("hashchange", handleHash);
  }

  function iaAudio(id, file) {
    return "https://archive.org/download/" + encodeURIComponent(id) + "/" + encodeURIComponent(file);
  }
  var RADIO_STATIONS = {
    "1950s": [
      { name: "50s on Radio", credit: "0 N 50s on Radio: 1950s rock and roll, pop and doo-wop", tracks: ["https://0n-50s.radionetz.de/0n-50s.mp3"] }
    ],
    "60s": [
      { name: "60s on Radio", credit: "0 N 60s on Radio: 1960s rock, pop and soul", tracks: ["https://0n-60s.radionetz.de/0n-60s.mp3"] },
      { name: "Greatest Hits Radio 60s", credit: "Greatest Hits Radio 60s", tracks: ["https://stream-al.hellorayo.co.uk/ghr60s.aac?aw_0_1st.skey=1602676850&direct=true&rp_source=1"] },
      { name: "FluxFM 60s", credit: "FluxFM 60s: 1960s pop and rock", tracks: ["https://fluxmusic.api.radiosphere.io/channels/60s/stream.mp3?quality=1"] },
      { name: "4U Motown", credit: "4U Motown: Motown and soul", tracks: ["https://live.4uradios.com/4umotown.mp3?provider=radiobrowser"] }
    ],
    "70s": [
      { name: "Super 70s", credit: "181.FM Super 70s", tracks: ["https://listen.181fm.com/181-70s_128k.mp3"] },
      { name: "Disco and Funk", credit: "70s 80s Disco Funk Modern Soul Boogie", tracks: ["https://discofunk.streamingmedia.it/usa"] },
      { name: "70s on Radio", credit: "0 N 70s on Radio: 1970s pop and classic hits", tracks: ["https://0n-70s.radionetz.de/0n-70s.mp3"] }
    ],
    "80s": [
      { name: "Heart 80s", credit: "Heart 80s: 1980s pop", tracks: ["https://media-ssl.musicradio.com/Heart80sMP3"] },
      { name: "80s New Wave", credit: "BeGoodRadio 80s New Wave", tracks: ["https://ors.cdnstream1.com/5214_128"] },
      { name: "Oxygen 80s Hits", credit: "Oxygen The 80s Hits", tracks: ["https://oxygenmusic.hu:8443/oxygenthe80shits"] }
    ],
    "90s": [
      { name: "Heart 90s", credit: "Heart 90s: 1990s pop", tracks: ["https://media-ssl.musicradio.com/Heart90sMP3"] },
      { name: "Grunge FM", credit: "Big R Radio Grunge FM", tracks: ["https://ais-edge82-bigr-dal03.cdnstream.com/5200_128"] },
      { name: "90s Hip Hop", credit: "90s90s Hip Hop", tracks: ["https://streams.90s90s.de/hiphop/aac-64/surfmusik/"] },
      { name: "90s Soul and R&B", credit: "90s90s Soul and R&B", tracks: ["https://regiocast.streamabc.net/regc-90s90srnb9791660-mp3-192-2459421"] }
    ],
    "00s": [
      { name: "2000s on Radio", credit: "0 N 2000s on Radio: 2000s pop and hits", tracks: ["https://0n-2000s.radionetz.de/0n-2000s.mp3"] },
      { name: "Hit FM 2000s", credit: "Hit FM 2000s Hits", tracks: ["https://radio3.dixi.md/listen/hit_fm_2000s_hits/hitfm2000hit128.aac"] },
      { name: "2000s R&B", credit: "Cherie FM RNB 2000", tracks: ["https://streaming.nrjaudio.fm/oupqhgbgddr9"] }
    ],
    "10s": [
      { name: "2010s on Radio", credit: "0 N 2010s on Radio: 2010s pop and hits", tracks: ["https://0n-2010s.radionetz.de/0n-2010s.mp3"] },
      { name: "2010er Hits", credit: "Antenne Bayern 2010er Hits", tracks: ["https://s8-webradio.antenne.de/2010er-hits/stream/mp3"] },
      { name: "Boomerang 2010s", credit: "Boomerang 2010s", tracks: ["https://drive.uber.radio/uber/boomerang2010s/icecast.audio"] }
    ],
    "20s": [
      { name: "Best Hits 2020-2026", credit: "NRJ Best Hits 2020-2026", tracks: ["https://streaming.nrjaudio.fm/ouue4t5n3nje"] },
      { name: "Boomerang 2020s", credit: "Boomerang 2020s", tracks: ["https://drive.uber.radio/uber/boomerang2020s/icecast.audio"] },
      { name: "Power 181 Top 40", credit: "181.FM Power 181 Top 40", tracks: ["https://listen.181fm.com/181-power_128k.mp3"] }
    ],
    "50s": [
      { name: "Nightride FM", credit: "Nightride FM: synthwave and electronic", tracks: ["https://stream.nightride.fm/nightride.mp3"] },
      { name: "Spacesynth", credit: "Nightride FM Spacesynth: space synth and electronic", tracks: ["https://stream.nightride.fm/spacesynth.mp3"] },
      { name: "Datawave", credit: "Nightride FM Datawave: glitchy electronic", tracks: ["https://stream.nightride.fm/datawave.mp3"] }
    ],
    "2070s": [
      { name: "Datawave", credit: "Nightride FM Datawave: glitchy electronic", tracks: ["https://stream.nightride.fm/datawave.mp3"] },
      { name: "Nightride FM", credit: "Nightride FM: synthwave and electronic", tracks: ["https://stream.nightride.fm/nightride.mp3"] },
      { name: "Spacesynth", credit: "Nightride FM Spacesynth: space synth and electronic", tracks: ["https://stream.nightride.fm/spacesynth.mp3"] }
    ]
  };
  var radioStation = 0;
  var radioTrack = 0;
  var radioDecade = "";
  function radioEra() {
    var r = roomById(state.room);
    return (r && r.decade) || state.decade || "90s";
  }
  function radioList() {
    return RADIO_STATIONS[radioEra()] || RADIO_STATIONS["90s"];
  }
  function radioStyle() {
    var btn = $("roomRadio");
    if (!btn) return;
    var era = radioEra();
    var changed = !btn.classList.contains("radio-" + era);
    btn.className = "room-radio radio-" + era + (radioOn ? " on" : "");
    var names = { "1950s": "1950s radio", "60s": "1960s radio", "70s": "1970s radio", "80s": "1980s boombox", "90s": "1990s radio", "00s": "2000s digital radio", "10s": "2010s radio", "20s": "2020s speaker", "50s": "2050s radio", "2070s": "2070s radio" };
    btn.setAttribute("aria-label", (names[era] || "Radio") + (radioOn ? ", on" : ", off"));
    btn.setAttribute("aria-expanded", $("radioPanel") && !$("radioPanel").hidden ? "true" : "false");
    if (changed && typeof layout === "function" && typeof lastView !== "undefined" && lastView && btn.offsetParent !== null) layout();
  }
  function renderRadioPanel() {
    var list = radioList();
    if (radioStation >= list.length) radioStation = 0;
    var era = radioEra();
    var labels = { "1950s": "1950s radio", "60s": "1960s radio", "70s": "1970s radio", "80s": "1980s boombox", "90s": "1990s radio", "00s": "2000s digital radio", "10s": "2010s radio", "20s": "2020s speaker", "50s": "2050s future radio", "2070s": "2070s future radio" };
    if ($("radioEra")) $("radioEra").textContent = labels[era] || "Radio";
    var st = list[radioStation];
    if ($("radioNow")) $("radioNow").textContent = radioOn ? ("Playing " + st.name) : ("Off · " + st.name);
    if ($("radioPower")) $("radioPower").textContent = radioOn ? "Turn off" : "Turn on";
    if ($("radioCredit")) $("radioCredit").textContent = st.credit || "";
    var box = $("radioStations");
    if (box) {
      box.innerHTML = "";
      list.forEach(function (station, i) {
        var b = document.createElement("button");
        b.type = "button";
        b.textContent = station.name;
        b.className = i === radioStation ? "on" : "";
        b.addEventListener("click", function () { radioStation = i; radioTrack = 0; startRadio(); });
        box.appendChild(b);
      });
    }
    radioStyle();
  }
  function playRadioTrack() {
    var audio = $("radioAudio");
    var list = radioList();
    var st = list[radioStation];
    if (!audio || !st || !st.tracks.length) return;
    if (radioTrack >= st.tracks.length) radioTrack = 0;
    audio.src = st.tracks[radioTrack];
    audio.volume = 0.85;
    var p = audio.play();
    if (p && p.catch) p.catch(function () { if (radioOn && $("radioNow")) $("radioNow").textContent = "Tap Turn on to start the radio."; });
  }
  function muteTvForRadio() {
    applySound();
    try {
      var dm = dmEl();
      if (dm && !dm.hidden && dm.getAttribute("src")) {
        dmHeldSrc = dm.getAttribute("src");
        var t = Math.max(0, Math.floor(dmState.time || 0));
        if (t > 0 && dmHeldSrc.indexOf("startTime=") >= 0) dmHeldSrc = dmHeldSrc.replace(/startTime=\d+/, "startTime=" + t);
        dm.removeAttribute("src");
      }
    } catch (e) {}
  }
  function startRadio() {
    radioOn = true;
    evSync();
    radioDecade = radioEra();
    muteTvForRadio();
    playRadioTrack();
    renderRadioPanel();
  }
  function stopRadio(keepTvMuted) {
    radioOn = false;
    evSync();
    var audio = $("radioAudio");
    if (audio) { try { audio.pause(); } catch (e) {} }
    if (!keepTvMuted) applySound();
    else applySound();
    try {
      var dmBack = dmEl();
      if (dmHeldSrc && dmBack && !dmBack.hidden) {
        dmBack.src = dmHeldSrc;
        dmHeldSrc = "";
      }
    } catch (e) {}
    renderRadioPanel();
  }
  function stepRadio(dir) {
    var list = radioList();
    radioStation = (radioStation + dir + list.length) % list.length;
    radioTrack = 0;
    if (radioOn) startRadio();
    else renderRadioPanel();
  }
  function syncRadioRoom() {
    var era = radioEra();
    if (radioDecade && radioDecade !== era) {
      radioStation = 0;
      radioTrack = 0;
      radioDecade = era;
      if (radioOn) startRadio();
    }
    radioStyle();
    if ($("radioPanel") && !$("radioPanel").hidden) renderRadioPanel();
  }
  function bindRadio() {
    var btn = $("roomRadio");
    if (!btn) return;
    btn.addEventListener("click", function () {
      var panel = $("radioPanel");
      panel.hidden = !panel.hidden;
      renderRadioPanel();
    });
    $("radioClose").addEventListener("click", function () { $("radioPanel").hidden = true; radioStyle(); });
    $("radioPower").addEventListener("click", function () { if (radioOn) stopRadio(); else startRadio(); });
    $("radioPrev").addEventListener("click", function () { stepRadio(-1); });
    $("radioNext").addEventListener("click", function () { stepRadio(1); });
    var audio = $("radioAudio");
    if (audio) audio.addEventListener("ended", function () {
      if (!radioOn) return;
      radioTrack += 1;
      playRadioTrack();
    });
    radioStyle();
  }



  var ROOM_OBJECTS = {
    store: [
      { name: "Popcorn machine", action: "fun", text: "Fresh popcorn. The movie shelves are right beside it.", x: 20, y: 180, w: 180, h: 360 },
      { name: "Tape shelves", action: "movies", x: 20, y: 80, w: 250, h: 120 },
      { name: "Neon lights", action: "lamp", x: 360, y: 10, w: 560, h: 70 }
    ],
    basement: [
      { name: "Lava lamp", action: "lamp", x: 900, y: 20, w: 120, h: 180 },
      { name: "Game console", action: "console", x: 760, y: 500, w: 280, h: 160 },
      { name: "Tape stack", action: "movies", x: 860, y: 280, w: 120, h: 200 }
    ],
    living80s: [
      { name: "Floor lamp", action: "lamp", x: 300, y: 80, w: 160, h: 360 },
      { name: "VHS tapes", action: "movies", x: 760, y: 330, w: 180, h: 140 },
      { name: "Rubik's cube", action: "fun", text: "The cube is scrambled. Give it a twist.", x: 930, y: 360, w: 90, h: 80 }
    ],
    living10s: [
      { name: "Floor lamp", action: "lamp", x: 120, y: 180, w: 140, h: 280 },
      { name: "Window plants", action: "fun", text: "The plants by the window look freshly watered.", x: 1100, y: 280, w: 160, h: 140 },
      { name: "Media console", action: "movies", x: 400, y: 380, w: 420, h: 140 }
    ],
    living60s: [
      { name: "Table lamp", action: "lamp", x: 200, y: 140, w: 150, h: 280 },
      { name: "TV Guide", action: "guide", x: 470, y: 470, w: 180, h: 120 },
      { name: "Magazines", action: "movies", x: 300, y: 450, w: 160, h: 120 }
    ],
    living70a: [
      { name: "Table lamp", action: "lamp", x: 540, y: 140, w: 160, h: 220 },
      { name: "LIFE magazine", action: "guide", x: 330, y: 430, w: 180, h: 110 },
      { name: "Plant", action: "fun", text: "The big plant beside the sofa is doing fine.", x: 380, y: 120, w: 180, h: 220 }
    ],
    living70b: [
      { name: "Table lamp", action: "lamp", x: 300, y: 150, w: 140, h: 220 },
      { name: "LIFE magazine", action: "guide", x: 250, y: 470, w: 180, h: 120 },
      { name: "Record stack", action: "radio", x: 430, y: 560, w: 180, h: 90 }
    ],
    living80pink: [
      { name: "Floor lamp", action: "lamp", x: 180, y: 180, w: 150, h: 280 },
      { name: "Tape shelves", action: "movies", x: 820, y: 180, w: 180, h: 280 },
      { name: "TV Guide", action: "guide", x: 560, y: 470, w: 160, h: 100 }
    ],
    living90a: [
      { name: "Table lamp", action: "lamp", x: 220, y: 250, w: 140, h: 200 },
      { name: "Tape shelves", action: "movies", x: 500, y: 160, w: 140, h: 180 },
      { name: "Remote", action: "guide", x: 400, y: 500, w: 120, h: 60 }
    ],
    living90b: [
      { name: "Table lamp", action: "lamp", x: 180, y: 250, w: 140, h: 200 },
      { name: "Tape shelves", action: "movies", x: 470, y: 120, w: 280, h: 120 },
      { name: "Remote", action: "guide", x: 620, y: 500, w: 120, h: 60 }
    ],
    living00s: [
      { name: "Table lamp", action: "lamp", x: 20, y: 250, w: 140, h: 200 },
      { name: "Shelf movies", action: "movies", x: 300, y: 180, w: 120, h: 260 },
      { name: "Remote", action: "guide", x: 430, y: 500, w: 110, h: 50 }
    ],
    living10flat: [
      { name: "Floor lamp", action: "lamp", x: 10, y: 180, w: 120, h: 260 },
      { name: "Books", action: "movies", x: 430, y: 430, w: 140, h: 80 },
      { name: "Remote", action: "guide", x: 560, y: 430, w: 120, h: 60 }
    ],
    living20s: [
      { name: "Floor lamp", action: "lamp", x: 330, y: 160, w: 110, h: 280 },
      { name: "Wall panel", action: "radio", x: 1120, y: 180, w: 70, h: 90 },
      { name: "Books", action: "movies", x: 430, y: 460, w: 140, h: 70 }
    ],
    living50s: [
      { name: "Tablet", action: "guide", x: 180, y: 400, w: 140, h: 100 },
      { name: "Wall panel", action: "lamp", x: 230, y: 180, w: 80, h: 180 },
      { name: "Chair controls", action: "fun", text: "The chair panel lights up. Comfort mode.", x: 960, y: 520, w: 160, h: 70 }
    ],
    living70f: [
      { name: "Wall panel", action: "guide", x: 930, y: 250, w: 80, h: 110 },
      { name: "Sofa controls", action: "lamp", x: 280, y: 600, w: 150, h: 60 },
      { name: "Speaker", action: "radio", x: 180, y: 400, w: 80, h: 80 }
    ]
  };
  var CUSTOM_OBJECTS = [
    { name: "Room lights", action: "lamp", x: 40, y: 40, w: 160, h: 90 },
    { name: "Movies", action: "movies", x: 40, y: 560, w: 160, h: 90 },
    { name: "Guide", action: "guide", x: 1080, y: 40, w: 150, h: 90 }
  ];
  function objectsForRoom() {
    var r = roomById(state.room);
    if (r && (r.custom || r.imgData)) return CUSTOM_OBJECTS;
    return ROOM_OBJECTS[state.room] || CUSTOM_OBJECTS;
  }
  function runRoomObject(obj) {
    if (!obj) return;
    if (obj.action === "movies") openMovies();
    else if (obj.action === "guide") openSheet("guideSheet");
    else if (obj.action === "console") loadRoomConsole(true);
    else if (obj.action === "radio") {
      var panel = $("radioPanel");
      if (panel) { panel.hidden = false; renderRadioPanel(); }
    } else if (obj.action === "lamp") {
      var dim = $("lightsDim");
      if (dim) dim.hidden = !dim.hidden;
      toast(dim && !dim.hidden ? "Lights dimmed" : "Lights back up");
    } else if (obj.action === "clock") {
      toast(new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }));
    } else {
      toast(obj.text || obj.name);
    }
  }
  function renderRoomObjects() {
    var layer = $("objectLayer");
    if (!layer) return;
    var list = objectsForRoom();
    layer.innerHTML = "";
    list.forEach(function (obj, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "room-object";
      b.dataset.obj = String(i);
      b.setAttribute("aria-label", obj.name);
      b.addEventListener("click", function () { runRoomObject(obj); });
      layer.appendChild(b);
    });
    var things = $("thingsList");
    if (things) {
      things.innerHTML = "";
      list.forEach(function (obj) {
        var b = document.createElement("button");
        b.type = "button";
        b.textContent = obj.name;
        b.addEventListener("click", function () { $("thingsPanel").hidden = true; runRoomObject(obj); });
        things.appendChild(b);
      });
      if (typeof addConsoleToThings === "function") addConsoleToThings();
      if (things && !document.getElementById("thingsChess")) {
        var cb = document.createElement("button");
        cb.type = "button"; cb.id = "thingsChess"; cb.textContent = "Chess";
        cb.addEventListener("click", function () { $("thingsPanel").hidden = true; if (window.EV_CHESS) window.EV_CHESS.openFrom({ from: "room" }); });
        things.insertBefore(cb, things.firstChild);
      }
    }
    layoutRoomObjects();
  }
  function layoutRoomObjects() {
    var layer = $("objectLayer");
    var img = $("roomImg");
    var stage = $("stage");
    if (!layer || !stage) return;
    layer.style.transformOrigin = "0 0";
    layer.style.transform = (img && img.style.transform) || "";
    var sw = stage.clientWidth, sh = stage.clientHeight;
    var list = objectsForRoom();
    Array.prototype.forEach.call(layer.querySelectorAll(".room-object"), function (el) {
      var obj = list[Number(el.dataset.obj)];
      if (!obj) return;
      el.style.left = (obj.x / 1280 * sw) + "px";
      el.style.top = (obj.y / 720 * sh) + "px";
      el.style.width = (obj.w / 1280 * sw) + "px";
      el.style.height = (obj.h / 720 * sh) + "px";
    });
  }
  function bindRoomObjects() {
    if ($("btnThings")) $("btnThings").addEventListener("click", function () {
      var panel = $("thingsPanel");
      panel.hidden = !panel.hidden;
      $("btnThings").setAttribute("aria-expanded", panel.hidden ? "false" : "true");
      renderRoomObjects();
    });
    if ($("thingsClose")) $("thingsClose").addEventListener("click", function () { $("thingsPanel").hidden = true; });
    renderRoomObjects();
  }


  var CUSTOM_ROOM_KEY = "edgevision.customRooms";
  var uploadDraft = null;
  function applyCustomRooms(list) {
    if (!Array.isArray(list)) return;
    list.forEach(function (r) {
      if (!r || !r.id || !r.img) return;
      if (ROOMS.some(function (x) { return x.id === r.id; })) return;
      r.custom = true;
      r.paid = false;
      r.imgData = r.img;
      ROOMS.push(r);
    });
  }
  function saveCustomRooms() {
    var list = ROOMS.filter(function (r) { return r.custom; }).map(function (r) {
      return { id: r.id, name: r.name, decade: r.decade, img: r.img, imgW: r.imgW, imgH: r.imgH, screen: r.screen, alt: r.alt, custom: true, paid: false };
    });
    return dbPut(CUSTOM_ROOM_KEY, list);
  }
  function placeUploadBox() {
    var box = $("uploadTvBox");
    if (!box) return;
    box.style.left = $("tvLeft").value + "%";
    box.style.top = $("tvTop").value + "%";
    box.style.width = $("tvWidth").value + "%";
    box.style.height = $("tvHeight").value + "%";
  }
  function bindUploadRoom() {
    var file = $("uploadRoomFile");
    if (!$("btnUploadRoom") || !file) return;
    $("btnUploadRoom").addEventListener("click", function () { file.click(); });
    file.addEventListener("change", function () {
      var f = file.files && file.files[0];
      file.value = "";
      if (!f) return;
      var reader = new FileReader();
      reader.onload = function () {
        var img = new Image();
        img.onload = function () {
          var max = 1400;
          var scale = Math.min(1, max / Math.max(img.width, img.height));
          var w = Math.max(1, Math.round(img.width * scale));
          var h = Math.max(1, Math.round(img.height * scale));
          var c = document.createElement("canvas");
          c.width = w; c.height = h;
          c.getContext("2d").drawImage(img, 0, 0, w, h);
          var data = c.toDataURL("image/jpeg", 0.82);
          uploadDraft = { img: data, imgW: w, imgH: h };
          $("uploadPreviewImg").src = data;
          $("uploadRoomPanel").hidden = false;
          placeUploadBox();
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(f);
    });
    ["tvLeft", "tvTop", "tvWidth", "tvHeight"].forEach(function (id) {
      $(id).addEventListener("input", placeUploadBox);
    });
    var drag = null;
    var box = $("uploadTvBox");
    box.addEventListener("pointerdown", function (e) {
      var prev = $("uploadPreview").getBoundingClientRect();
      drag = { x: e.clientX, y: e.clientY, left: Number($("tvLeft").value), top: Number($("tvTop").value), w: prev.width, h: prev.height };
      box.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    box.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var dx = (e.clientX - drag.x) / drag.w * 100;
      var dy = (e.clientY - drag.y) / drag.h * 100;
      var bw = Number($("tvWidth").value), bh = Number($("tvHeight").value);
      $("tvLeft").value = String(Math.max(0, Math.min(100 - bw, drag.left + dx)));
      $("tvTop").value = String(Math.max(0, Math.min(100 - bh, drag.top + dy)));
      placeUploadBox();
    });
    box.addEventListener("pointerup", function () { drag = null; });
    $("btnCancelUploadRoom").addEventListener("click", function () { $("uploadRoomPanel").hidden = true; uploadDraft = null; });
    $("btnSaveUploadRoom").addEventListener("click", function () {
      if (!uploadDraft) return;
      var left = Number($("tvLeft").value) / 100;
      var top = Number($("tvTop").value) / 100;
      var ww = Number($("tvWidth").value) / 100;
      var hh = Number($("tvHeight").value) / 100;
      var room = {
        id: "custom-" + Date.now(),
        name: ($("uploadRoomName").value || "My living room").slice(0, 40),
        decade: $("uploadRoomDecade").value || "90s",
        img: uploadDraft.img,
        imgData: uploadDraft.img,
        imgW: uploadDraft.imgW,
        imgH: uploadDraft.imgH,
        screen: {
          x: Math.round(left * uploadDraft.imgW),
          y: Math.round(top * uploadDraft.imgH),
          w: Math.round(ww * uploadDraft.imgW),
          h: Math.round(hh * uploadDraft.imgH)
        },
        alt: "Your uploaded living room",
        custom: true,
        paid: false
      };
      ROOMS.push(room);
      saveCustomRooms().then(function () {
        $("uploadRoomPanel").hidden = true;
        uploadDraft = null;
        renderRoomsGallery();
        chooseRoomFromGallery(room.id);
        toast("Your living room is saved on this device");
      });
    });
  }
  function deleteCustomRoom(id) {
    var idx = ROOMS.findIndex(function (r) { return r.id === id && r.custom; });
    if (idx < 0) return;
    ROOMS.splice(idx, 1);
    saveCustomRooms();
    if (state.room === id) setRoom("store");
    renderRoomsGallery();
  }


  var deviceMarkers = {};
  function restoreRoomDevices() {
    Object.keys(deviceMarkers).forEach(function (id) {
      var el = $(id), marker = deviceMarkers[id];
      if (el && marker.parentNode) {
        marker.parentNode.replaceChild(el, marker);
        el.style.left = ""; el.style.top = ""; el.style.right = ""; el.style.bottom = "";
        el.style.transform = ""; el.style.transformOrigin = "";
        el.style.width = ""; el.style.height = "";
        el.style.position = "";
        el.style.visibility = "";
      }
      delete deviceMarkers[id];
    });
    var strip = $("roomDeviceStrip");
    if (strip) strip.hidden = true;
  }
  function dockZoomedDevices() {
    var strip = $("roomDeviceStrip"), radio = $("roomRadio"), con = $("roomConsole");
    return false; // objects always stay inside the room, even when zoomed
    if (!strip || !radio || !lastView || lastView.z <= 1.01) return false;
    if (document.body.classList.contains("streamer")) return false;

    strip.hidden = false;
    [radio, con].forEach(function (el) {
      if (!el) return;
      if (el.parentNode === strip) return;
      var marker = document.createComment("room device");
      el.parentNode.replaceChild(marker, el);
      deviceMarkers[el.id] = marker;
      strip.appendChild(el);
      el.style.visibility = "";
      el.style.left = ""; el.style.top = ""; el.style.right = ""; el.style.bottom = "";
      el.style.transform = "none"; el.style.transformOrigin = "left top";
    });
    radio.removeAttribute("data-tv-hidden");
    if (con) { con.tabIndex = 0; con.removeAttribute("aria-hidden"); }
    var W = strip.clientWidth, H = 72;
    var rb = radio.getBoundingClientRect();
    var contentBottom = rb.bottom;
    Array.prototype.forEach.call(radio.children, function (child) {
      var cr = child.getBoundingClientRect();
      if (cr.height) contentBottom = Math.max(contentBottom, cr.bottom);
    });
    var rw = radio.offsetWidth, rh = Math.max(radio.offsetHeight, contentBottom - rb.top);
    var f = Math.min(1, (H - 8) / Math.max(rh, 1), (W * .48 - 16) / Math.max(rw, 1));
    radio.style.transform = "scale(" + f + ")";
    radio.style.left = (W * .25 - rw * f / 2) + "px";
    radio.style.top = ((H - rh * f) / 2) + "px";
    radio.style.bottom = "auto";
    if (con) {
      var cw = Math.min(116, W * .36), ch = cw * .6;
      con.style.position = "absolute";
      con.style.width = cw + "px"; con.style.height = ch + "px";
      con.style.left = (W * .75 - cw / 2) + "px";
      con.style.top = ((H - ch) / 2) + "px";
      con.style.bottom = "auto";
    }
    return true;
  }

  function layoutRadio() {
    var radio = $("roomRadio"), stage = $("stage"), sb = $("screenBox");
    if (!radio || !stage || !sb) return;
    radio.style.left = ""; radio.style.top = ""; radio.style.bottom = ""; radio.style.right = "";
    radio.style.transform = ""; radio.style.transformOrigin = "";
    radio.style.visibility = "";
    radio.removeAttribute("data-tv-hidden");
    if (dockZoomedDevices()) return;
    if (document.body.classList.contains("room-console-on")) return;
    if (radio.classList.contains("real-placed")) return;
    var st = stage.getBoundingClientRect();
    var rr = radio.getBoundingClientRect(), tv = sb.getBoundingClientRect();
    var screen = { x: tv.left - st.left - 3, y: tv.top - st.top - 3, w: tv.width + 6, h: tv.height + 6 };
    function hit(a, c) {
      var w = Math.min(a.x + a.w, c.x + c.w) - Math.max(a.x, c.x);
      var h = Math.min(a.y + a.h, c.y + c.h) - Math.max(a.y, c.y);
      return w > 0 && h > 0 ? w * h : 0;
    }
    var con = $("roomConsole"), cb = null;
    if (con && con.style.visibility !== "hidden" && con.offsetWidth) {
      var cr = con.getBoundingClientRect();
      cb = { x: cr.left - st.left, y: cr.top - st.top, w: cr.width, h: cr.height };
    }
    var initial = { x: rr.left - st.left, y: rr.top - st.top, w: rr.width, h: rr.height };
    if (!hit(initial, screen) && (!cb || !hit(initial, cb))) return;

    var W = st.width, H = st.height;
    var scales = [1, .72];
    for (var si = 0; si < scales.length; si++) {
      var f = scales[si], w = rr.width * f, h = rr.height * f;
      var spots = [
        [10, H - h - 8], [W - w - 10, H - h - 8],
        [10, 8], [W - w - 10, 8],
        [10, (H - h) / 2], [W - w - 10, (H - h) / 2],
        [(W - w) / 2, H - h - 8], [(W - w) / 2, 8]
      ];
      for (var j = 0; j < spots.length; j++) {
        var box = { x: spots[j][0], y: spots[j][1], w: w, h: h };
        if (box.x < 0 || box.y < 0 || box.x + w > W + 1 || box.y + h > H + 1) continue;
        if (hit(box, screen) || (cb && hit(box, cb))) continue;
        // Use layout offsets: existing phone CSS scales the radio from its bottom-left corner.
        var ow = radio.offsetWidth, oh = radio.offsetHeight;
        var sx = w / ow, sy = h / oh;
        radio.style.transformOrigin = "left top";
        radio.style.transform = "scale(" + sx + "," + sy + ")";
        radio.style.left = box.x + "px";
        radio.style.top = box.y + "px";
        radio.style.bottom = "auto";
        radio.dataset.moved = String(f);
        return;
      }
    }
    radio.style.visibility = "hidden";
    radio.setAttribute("data-tv-hidden", "1");
  }

    // ---------- room game systems (lazy-loaded with the arcade code) ----------
  var consoleEraWanted = null;
  function radioEraSafe() {
    var rr = roomById(state.room);
    return (rr && rr.decade) || state.decade || "90s";
  }
  function consoleObjects() {
    var list = (typeof objectsForRoom === "function") ? objectsForRoom() : [];
    var rr = roomById(state.room);
    var dim = roomSize(rr);
    return list.map(function (o) { return { x: o.x / 1280 * dim.w, y: o.y / 720 * dim.h, w: o.w / 1280 * dim.w, h: o.h / 720 * dim.h }; });
  }
  function placeRoomConsole() {
    if (!window.EV_ROOM_CONSOLE) return;
    var rr = roomById(state.room);
    window.EV_ROOM_CONSOLE.setEra(radioEraSafe());
    window.EV_ROOM_CONSOLE.place({
      imgW: lastView.imgW, imgH: lastView.imgH, screen: rr.screen, quad: rr.quad,
      z: lastView.z, tx: lastView.tx, ty: lastView.ty, stageW: lastView.stageW, stageH: lastView.stageH,
      objects: consoleObjects()
    });
  }
  var consoleHold = null;
  window.EV_ROOM_HOST = {
    pauseTv: function () {
      consoleHold = { wasPaused: playbackPaused() };
      try { if (player && player.mute) player.mute(); if (player && player.pauseVideo) player.pauseVideo(); } catch (e) {}
      try { var av = $("archivePlayer"); if (av) { av.muted = true; av.pause(); } } catch (e) {}
      try {
        var dm = dmEl();
        if (dm && !dm.hidden && dm.getAttribute("src")) { consoleHold.dmSrc = dm.getAttribute("src"); dm.removeAttribute("src"); }
      } catch (e) {}
      if (radioOn) stopRadio(true);
    },
    resumeTv: function () {
      var h = consoleHold || {};
      consoleHold = null;
      try { var dm = dmEl(); if (h.dmSrc && dm && !dm.hidden) dm.src = h.dmSrc; } catch (e) {}
      if (!h.wasPaused && state && state.power && tuned) {
        try { if (player && player.playVideo) player.playVideo(); } catch (e) {}
        try { var av = $("archivePlayer"); if (av && !av.hidden && av.src) { var p = av.play(); if (p && p.catch) p.catch(function () {}); } } catch (e) {}
      }
      applySound();
    },
    layout: function () { layout(); },
    ready: function () { layout(); if (pendingConsoleOpen) { pendingConsoleOpen = false; window.EV_ROOM_CONSOLE.open(); } }
  };
  var pendingConsoleOpen = false;
  var consoleLoading = null;
  function loadRoomConsole(open) {
    if (window.EV_ROOM_CONSOLE) { if (open) window.EV_ROOM_CONSOLE.open(); return; }
    if (open) pendingConsoleOpen = true;
    if (consoleLoading) return;
    if (!document.getElementById("evArcadeCss")) {
      var lk = document.createElement("link");
      lk.id = "evArcadeCss";
      lk.rel = "stylesheet";
      lk.href = "arcade/arcade.css?v=55";
      document.head.appendChild(lk);
    }
    var chain = Promise.resolve();
    ["arcade/arcade-art.js", "arcade/arcade-games.js", "arcade/arcade-more-games.js", "arcade/games-pack2.js", "arcade/games-plus.js", "arcade/games-plus-up.js", "arcade/games-plus-flag.js", "arcade/games-plus-flag2.js", "arcade/one-game.js", "arcade/pinball-host.js", "arcade/shooter-host.js", "arcade/arcade.js", "arcade/room-console.js"].forEach(function (src) {
      chain = chain.then(function () {
        return (function (src) {
          var ex = document.querySelector('script[src="' + src + '?v=55"]');
          if (ex) {
            if (ex.dataset.evLoaded === "1") return Promise.resolve();
            return new Promise(function (resolve, reject) {
              ex.addEventListener("load", function () { resolve(); });
              ex.addEventListener("error", reject);
            });
          }
          return new Promise(function (resolve, reject) {
            var sc = document.createElement("script");
            sc.src = src + "?v=55";
            sc.onload = function () { sc.dataset.evLoaded = "1"; resolve(); };
            sc.onerror = reject;
            document.body.appendChild(sc);
          });
        })(src);
      });
    });
    consoleLoading = chain.catch(function () { consoleLoading = null; });
  }
$("btnGames").addEventListener("click", function () {
    var panel = $("thingsPanel");
    if (panel) panel.hidden = true;
    loadRoomConsole(true);
  });
  function addRadioToThings() {
    var things = $("thingsList");
    if (!things || $("thingsRadio")) return;
    var b = document.createElement("button");
    b.type = "button";
    b.id = "thingsRadio";
    b.textContent = "Radio";
    b.addEventListener("click", function () {
      $("thingsPanel").hidden = true;
      var panel = $("radioPanel");
      if (panel) { panel.hidden = false; renderRadioPanel(); radioStyle(); }
    });
    things.appendChild(b);
  }
  setInterval(addRadioToThings, 900);

  function addConsoleToThings() {
    var things = $("thingsList");
    if (!things || $("thingsConsole")) return;
    var b = document.createElement("button");
    b.type = "button";
    b.id = "thingsConsole";
    b.textContent = "Game system";
    b.addEventListener("click", function () { $("thingsPanel").hidden = true; loadRoomConsole(true); });
    things.insertBefore(b, things.firstChild);
  }



  // ---------- intro channel (channel 1) ----------
  var introManual = false;
  var introReturnTo = null;
  var introStartup = false;
  var introAutoTrying = false;
  function markIntroSeen() {
    try { localStorage.setItem("edgevision.introSeen", "1"); } catch (e) {}
  }
  function introFollowOn() {
    // Lively general-audience channel after the tour; in Kids Mode use one Kids Mode allows.
    var picks = state.kidsMode ? ["w38", "b15", "b14"] : ["t03", "b10", "b09"];
    for (var i = 0; i < picks.length; i++) {
      var c = findChannel(picks[i]);
      if (c && allowedByKids(c)) return c.id;
    }
    var any = allChannels().filter(function (c) { return c.id !== "intro" && allowedByKids(c) && (state.kidsMode || c.type !== "kids"); })[0];
    return any ? any.id : allChannels()[0].id;
  }
  function validIntroReturn(id) {
    var c = id && id !== "intro" ? findChannel(id) : null;
    return c && allowedByKids(c) ? c.id : null;
  }
  function finishIntro() {
    markIntroSeen();
    var back = (introStartup || introManual) && validIntroReturn(introReturnTo) ? introReturnTo : null;
    introManual = false;
    introReturnTo = null;
    introStartup = false;
    introAutoTrying = false;
    tuned = true;
    state.power = true;
    document.body.classList.remove("powered-off");
    changeChannel(back || introFollowOn(), { auto: true, fromIntro: true });
    layout();
  }
  function introTargetedLink() {
    var h = location.hash || "";
    // Shared links, Watch Together and Phone Remote links keep their own target.
    if (/[#&](ev|watch|remote|streamer|st|ch|channel|room|arcade|one|cards|bms|chess)=/.test(h)) return true;
    try {
      var q = new URLSearchParams(location.search);
      return ["arcade", "one", "cards", "bms", "tourney", "own", "chess", "room", "ev", "watch", "remote", "streamer", "ch", "channel"].some(function (k) { return !!q.get(k); });
    } catch (e) { return false; }
  }
  function maybeStartIntro() {
    if (introTargetedLink()) return;
    var candidates = [];
    if (hadSavedState && !state.introNoPrevious) {
      candidates.push(state.channel);
    }
    if (hadSavedState && state.channel === "intro" && !state.introNoPrevious) {
      candidates = candidates.concat([state.lastChannel], state.recent || []);
    }
    var back = null;
    for (var i = 0; i < candidates.length && !back; i++) back = validIntroReturn(candidates[i]);
    delete state.introNoPrevious;
    var intro = findChannel("intro");
    if (!intro || !allowedByKids(intro)) {
      if (state.kidsMode) state.channel = back || introFollowOn();
      return;
    }
    state.channel = "intro";
    state.power = true;
    introManual = false;
    introReturnTo = back;
    introStartup = true;
    markIntroSeen();
  }

  function syncIntroControls() {
    var bar = $("introControls");
    if (!bar || !state) return;
    var active = state.channel === "intro" && state.power && !movieMode && !document.body.classList.contains("streamer");
    var fs = document.fullscreenElement || document.webkitFullscreenElement;
    var host = fs || (document.body.classList.contains("tv-fullscreen") ? $("screenBox") : $("stage"));
    if (bar.parentNode !== host) host.appendChild(bar);
    bar.hidden = !active;
    if (!active) return;
    $("introSound").hidden = !tuned || !(state.muted || state.volume === 0);
  }
  function bindIntroControls() {
    $("introSound").addEventListener("click", function (e) {
      e.stopPropagation();
      if (radioOn) stopRadio(true);
      state.muted = false;
      if (state.volume === 0) state.volume = 60;
      var v = archiveEl();
      if (v) { v.defaultMuted = false; v.removeAttribute("muted"); }
      applySound();
      if (v && state.channel === "intro" && v.paused && !v.ended && !userPaused) {
        var p = v.play();
        if (p && p.catch) p.catch(function () {});
      }
      save();
      renderNow();
    });
    $("introSkip").addEventListener("click", function (e) {
      e.stopPropagation();
      if (state.channel !== "intro" || movieMode) return;
      var v = archiveEl();
      if (v) { try { v.pause(); } catch (err) {} }
      finishIntro();
    });
    document.addEventListener("fullscreenchange", syncIntroControls);
    document.addEventListener("webkitfullscreenchange", syncIntroControls);
    new MutationObserver(syncIntroControls).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    var v = archiveEl();
    if (v) ["volumechange", "play", "playing", "pause"].forEach(function (ev) { v.addEventListener(ev, syncIntroControls); });
  }

  // ---------- boot ----------
  loadState().then(function () {
    state.zoomOut = true; // phones and iPads open on the whole-room view; "Zoom to the TV" is optional
    maybeStartIntro();
    bind();
    bindRadio();
    bindRoomObjects();
    loadRoomConsole(false);
    bindUploadRoom();
    setRoom(state.room);
    document.body.classList.toggle("powered-off", !state.power);
    renderNow();
    loadApi();
    handleHash();
    layout();
    setInterval(function () {
      renderNow();
      if (!$("guideSheet").hidden) renderGuide();
    }, 1000);
    setInterval(checkDrift, 5000);
    setInterval(saveMovieProgress, 5000);
  // expose for tests

    window.EV = {
      state: function () { return snapshot(); },
      channels: allChannels,
      scheduleAt: function (id, t) { return scheduleAt(findChannel(id), t); },
      current: function () { return JSON.parse(JSON.stringify(current)); },
      playItems: function (id) { return JSON.parse(JSON.stringify(playItems(findChannel(id)))); },
      session: function () { return JSON.parse(JSON.stringify(sessionChannels)); },
      streamerLink: streamerLink,
      player: function () { return player; },
      saveNow: saveNow,
      screenRect: function () { return $("screenBox").getBoundingClientRect(); },
      zoomed: function () { return zoomed; },
      openSheet: openSheet,
      tuned: function () { return tuned; },
      currentDecade: function () { return radioEra(); },
      radioStations: RADIO_STATIONS,
      enterArcade: function () {
        arcadeHold = {
          wasRadio: !!radioOn,
          wasMuted: !!(state && state.muted),
          wasPaused: playbackPaused()
        };
        if (radioOn) stopRadio(true);
        try { if (player && player.mute) player.mute(); if (player && player.pauseVideo) player.pauseVideo(); } catch (e) {}
        try { var av = $("archivePlayer"); if (av) { av.muted = true; av.pause(); } } catch (e) {}
        try {
          var dm = dmEl();
          if (dm && !dm.hidden && dm.getAttribute("src")) {
            arcadeHold.dmSrc = dm.getAttribute("src");
            dm.removeAttribute("src");
          }
        } catch (e) {}
      },
      exitArcade: function () {
        if (!arcadeHold) return;
        var h = arcadeHold;
        arcadeHold = null;
        try {
          var dm = dmEl();
          if (h.dmSrc && dm && !dm.hidden) dm.src = h.dmSrc;
        } catch (e) {}
        if (!h.wasPaused && state && state.power) {
          try { if (player && player.playVideo) player.playVideo(); } catch (e) {}
          try { var av = $("archivePlayer"); if (av && !av.hidden) av.play(); } catch (e) {}
        }
        if (h.wasRadio) startRadio();
        else applySound();
      },
      openArcade: function (opts) { return loadAndOpenArcade(opts); },
      changeChannel: changeChannel,
      step: step,
      togglePause: function () { togglePause(); emitEvState("pause"); },
      seekBy: function (sec) { seekBy(sec); emitEvState("seek"); },
      setPower: function (on) { setPower(on); emitEvState("power"); },
      setVolume: function (v) {
        state.volume = Math.max(0, Math.min(100, Number(v) || 0));
        if (state.volume === 0) state.muted = true; else state.muted = false;
        applySound(); renderNow(); save(); emitEvState("volume");
      },
      toggleMute: function () {
        if (!tuned) { tuned = true; tune(state.channel, { auto: true }); }
        state.muted = !state.muted;
        if (!state.muted && state.volume === 0) state.volume = 60;
        applySound(); renderNow(); save(); emitEvState("volume");
      },
      guideChannels: guideChannels,
      findChannel: findChannel,
      renderGuide: renderGuide,
      renderNow: renderNow,
      layout: layout,
      toast: toast,
      closeSheet: closeSheet,
      roomById: roomById,
      setRoom: function (id) { setRoom(id); },
      lastView: function () { return lastView; },
      isPaused: playbackPaused,
      baseUrl: baseUrl,
      onStateChange: function (fn) { if (typeof fn === "function") evListeners.push(fn); },
      setKidsMode: function (on, pin) {
        state.kidsMode = !!on;
        evSync();
        if (typeof pin === "string" && pin) state.kidsPin = pin;
        document.body.classList.toggle("kids-mode", state.kidsMode);
        if (supporterRoomLocked(roomById(state.room))) setRoom("store");
        var cur = findChannel(state.channel);
        if (state.kidsMode && (!cur || !isKidSafeChannel(cur))) {
          var safe = guideChannels()[0];
          if (safe) changeChannel(safe.id);
        }
        if (!$("guideSheet").hidden) renderGuide();
        if (!$("movieSheet").hidden) renderMovies();
        save(); renderNow(); emitEvState("kids");
      },
      setRoomDecor: function (arr) {
        state.roomDecor = Array.isArray(arr) ? arr.slice() : [];
        save();
        if (window.EV_ON_LAYOUT) window.EV_ON_LAYOUT(lastView);
      },
      triggerLiveFallback: function () {
        var ch = findChannel(state.channel);
        if (!ch) return;
        failedLiveChannel[ch.id] = true;
        hideLiveEmbed();
        tune(ch.id, { auto: true });
      },
      testLiveEmbed: showLiveEmbed
    };

    var arcadeHold = null;
    var arcadeLoading = null;
    function loadScript(src) {
      return new Promise(function (resolve, reject) {
        var s = document.createElement("script");
        s.src = src + "?v=55";
        s.onload = resolve;
        s.onerror = reject;
        document.body.appendChild(s);
      });
    }
    function loadAndOpenArcade(opts) {
      if (window.EV_ARCADE) { window.EV_ARCADE.open(opts); return Promise.resolve(); }
      if (!arcadeLoading) {
        if (!document.getElementById("evArcadeCss")) {
          var lk = document.createElement("link");
          lk.id = "evArcadeCss";
          lk.rel = "stylesheet";
          lk.href = "arcade/arcade.css?v=55";
          document.head.appendChild(lk);
        }
        var loadOnce = function (src) {
          var ex = document.querySelector('script[src="' + src + '?v=55"]');
          if (ex) {
            if (ex.dataset.evLoaded === "1") return Promise.resolve();
            return new Promise(function (resolve, reject) {
              ex.addEventListener("load", function () { resolve(); });
              ex.addEventListener("error", reject);
            });
          }
          return new Promise(function (resolve, reject) {
            var sc = document.createElement("script");
            sc.src = src + "?v=55";
            sc.onload = function () { sc.dataset.evLoaded = "1"; resolve(); };
            sc.onerror = reject;
            document.body.appendChild(sc);
          });
        };
        arcadeLoading = loadOnce("arcade/arcade-art.js")
          .then(function () { return loadOnce("arcade/arcade-games.js"); })
          .then(function () { return loadOnce("arcade/arcade-more-games.js"); })
          .then(function () { return loadOnce("arcade/games-pack2.js"); })
          .then(function () { return loadOnce("arcade/games-plus.js"); })
          .then(function () { return loadOnce("arcade/games-plus-up.js"); })
          .then(function () { return loadOnce("arcade/games-plus-flag.js"); })
          .then(function () { return loadOnce("arcade/games-plus-flag2.js"); })
          .then(function () { return loadOnce("arcade/one-game.js"); })
          .then(function () { return loadOnce("arcade/pinball-host.js"); })
          .then(function () { return loadOnce("arcade/shooter-host.js"); })
          .then(function () { return loadOnce("arcade/arcade.js"); });
      }
      return arcadeLoading.then(function () {
        if (window.EV_ARCADE) window.EV_ARCADE.open(opts);
      });
    }
    ["btnArcadeTop", "btnArcade"].forEach(function (id) {
      var el = $(id);
      if (el) el.addEventListener("click", function () { loadAndOpenArcade({}); });
    });
    bindIntroControls();
    try {
      var qs = new URLSearchParams(location.search);
      var oneLink = !!qs.get("one") || qs.get("game") === "one-cards" || /[#&]one=/.test(location.hash || "");
      if (qs.get("arcade") || oneLink) {
        loadAndOpenArcade({
          floor: qs.get("floor") || "",
          bms: qs.get("bms") || "",
          tourney: qs.get("tourney") || "",
          own: qs.get("own") || ""
        });
      }
    } catch (e) {}
    if (window.EV_ANALYTICS) {
      window.EV_ANALYTICS.init(function () {
        if (!state) return null;
        var ch = findChannel(state.channel);
        var playing = false;
        try {
          if (state.power && tuned && !radioOn && !userPaused &&
              !(typeof arcadeHold !== "undefined" && arcadeHold) &&
              !(window.EV_ROOM_CONSOLE && window.EV_ROOM_CONSOLE.isOn()) &&
              !document.body.classList.contains("ev-chess-open")) {
            if (dmShowing()) {
              playing = !!(dmEl().getAttribute("src") && dmAnalyticsPlaying);
            } else if (archiveShowing()) {
              // Internet Archive videos and the same-site MP4 intro (channel 1) both use this <video> element.
              var av = archiveEl();
              playing = !!(av && !av.paused && !av.ended && av.readyState >= 2);
            } else if (liveEl() && !liveEl().hidden && liveEl().getAttribute("src")) {
              playing = !manualHold;
            } else if (player && playerReady && player.getPlayerState &&
                       (movieMode || current.chId === state.channel)) {
              playing = player.getPlayerState() === 1;
            }
          }
        } catch (e) { playing = false; }
        return {
          kidsMode: !!state.kidsMode,
          channel: ch,
          movie: movieMode && movieMode.movie ? movieMode.movie : null,
          playing: playing,
          remote: /[#&]remote=/.test(location.hash || "") ||
                  document.body.classList.contains("phone-remote-mode")
        };
      });
    }
    if (introStartup && state.channel === "intro") {
      // Start muted immediately; the viewer can turn sound on with one tap.
      state.muted = true;
      tuned = true;
      introAutoTrying = true;
      $("tuneOverlay").hidden = true;
      tune("intro", { auto: true });
      layout();
      renderNow();
    } else {
      syncIntroControls();
    }
  });

  // ---------- realistic room objects (chessboard, game system, radio) ----------
  function realEraKey(e) { return e === "2070s" ? "70f" : (e || "90s"); }
  function realObjSrc(kind, era) { return "assets/objects/" + kind + "-" + realEraKey(era) + ".webp"; }
  function setRealImg(btn, kind, era, roomId) {
    if (!btn) return;
    var blended = !!(roomId && (window.EDGEVISION_OBJECT_SPOTS || {})[roomId] && window.EDGEVISION_OBJECT_SPOTS[roomId][kind]);
    var src = blended ? "assets/objects/rooms/" + roomId + "-" + kind + ".webp?v=55" : realObjSrc(kind, era);
    if (blended) btn.setAttribute("data-blended", "1"); else btn.removeAttribute("data-blended");
    var img = btn.querySelector("img.real-obj-img");
    if (!img) {
      img = document.createElement("img");
      img.className = "real-obj-img";
      img.alt = "";
      img.draggable = false;
      img.setAttribute("aria-hidden", "true");
      img.addEventListener("load", function () { placeRealObjects(); });
      btn.appendChild(img);
    }
    if (img.getAttribute("src") !== src) img.setAttribute("src", src);
    btn.classList.add("real-obj");
  }
  function placeRealOne(btn, spot, lv) {
    if (!btn) return;
    var strip = $("roomDeviceStrip");
    var inStrip = strip && btn.parentNode === strip;
    if (inStrip) {
      if (btn.classList.contains("real-placed")) {
        btn.classList.remove("real-placed");
        ["left","top","right","bottom","width","height"].forEach(function (p) { btn.style.removeProperty(p); });
        if (typeof layoutRadio === "function") setTimeout(layoutRadio, 0);
      }
      return;
    }
    if (!spot) {
      if (btn.classList.contains("real-placed")) {
        btn.classList.remove("real-placed");
        ["left","top","right","bottom","width","height"].forEach(function (p) { btn.style.removeProperty(p); });
      }
      return;
    }
    var stage = $("stage");
    var sw = stage.clientWidth, sh = stage.clientHeight;
    var z = lv.z || 1, tx = lv.tx || 0, ty = lv.ty || 0;
    var kx = sw / lv.imgW * z, ky = sh / lv.imgH * z;
    var w = spot[2] * kx;
    btn.style.left = (spot[0] * kx + tx - w / 2) + "px";
    btn.style.width = w + "px";
    var im = btn.querySelector("img.real-obj-img");
    var ratio = (im && im.naturalWidth) ? im.naturalHeight / im.naturalWidth : 0.6;
    btn.style.height = (w * ratio) + "px";
    btn.style.right = "auto";
    btn.style.bottom = "auto";
    btn.classList.add("real-placed");
    btn.style.visibility = "";
    if (btn.hasAttribute("data-blended")) {
      var exactH = w * ratio;
      btn.style.height = exactH + "px";
      btn.style.top = (spot[1] * ky + ty - exactH) + "px";
      btn.removeAttribute("data-tv-hidden");
      return;
    }
    btn.removeAttribute("data-tv-hidden");
    var h = btn.offsetHeight || w * 0.6;
    btn.style.top = (spot[1] * ky + ty - h) + "px";
  }
  function placeRealObjects() {
    var stage = $("stage");
    if (!stage || !state) return;
    var rr = roomById(state.room);
    var era = radioEraSafe();
    var radio = $("roomRadio"), con = $("roomConsole"), chess = $("roomChess");
    var spots = (!rr || rr.custom) ? null : ((window.EDGEVISION_OBJECT_SPOTS || {})[rr.id] || null);
    setRealImg(radio, "radio", era, spots && spots.radio ? rr.id : null);
    setRealImg(con, "console", era, spots && spots.console ? rr.id : null);
    setRealImg(chess, "chess", era, spots && spots.chess ? rr.id : null);
    var lv = lastView;
    placeRealOne(chess, spots && spots.chess, lv);
    placeRealOne(con, spots && spots.console, lv);
    placeRealOne(radio, spots && spots.radio, lv);
  }
  window.EV_PLACE_REAL = placeRealObjects;
})();


/* v56: dynamic deep-link titles & share_click analytics */
(function () {
  var BASE_TITLE = "EdgeVision — Free Retro TV, 8,500+ Movies & Retro Arcade";
  var CARD_TITLES = {
    poker: "Starlight Hold'em · EdgeVision Card Lounge",
    blackjack: "Moonlit Blackjack · EdgeVision Card Lounge",
    baccarat: "Velvet Baccarat · EdgeVision Card Lounge",
    roulette: "Ivory Roulette · EdgeVision Card Lounge",
    slots: "Starfall Slots · EdgeVision Card Lounge",
    lounge: "Card Lounge · EdgeVision"
  };
  var PLAY_TITLES = {
    freedoom: "Freedoom · EdgeVision Arcade",
    pinball: "Channel 99 Pinball · EdgeVision Arcade",
    "signal-breach": "Signal Breach · EdgeVision Arcade",
    "2048": "2048 · EdgeVision Arcade",
    hextris: "Hextris · EdgeVision Arcade",
    clumsy: "Clumsy Bird · EdgeVision Arcade",
    pacman: "Pac-Man · EdgeVision Arcade",
    tetris: "Tetris · EdgeVision Arcade",
    snake: "Snake · EdgeVision Arcade"
  };
  function setMetaTitle(t) {
    if (!t) return;
    document.title = t;
    var og = document.querySelector('meta[property="og:title"]');
    if (og) og.setAttribute("content", t);
    var tw = document.querySelector('meta[name="twitter:title"]');
    if (tw) tw.setAttribute("content", t);
  }
  function updateTitleFromLocation() {
    try {
      var sp = new URLSearchParams(location.search);
      var c = (sp.get("cards") || "").toLowerCase();
      if (c) { setMetaTitle(CARD_TITLES[c] || "Card Lounge · EdgeVision"); return; }
      var pl = (sp.get("play") || "").toLowerCase();
      if (pl) { setMetaTitle(PLAY_TITLES[pl] || (pl.charAt(0).toUpperCase() + pl.slice(1) + " · EdgeVision Arcade")); return; }
      if (sp.get("arcade") === "1") { setMetaTitle("Retro Arcade · EdgeVision"); return; }
      var st = window.EV && window.EV.state ? window.EV.state() : null;
      if (st && st.channel && window.EDGEVISION_CHANNELS) {
        var ch = window.EDGEVISION_CHANNELS.filter(function (x) { return x.id === st.channel; })[0];
        if (ch) { setMetaTitle("CH " + String(ch.num).padStart(2, "0") + " · " + ch.name + " · EdgeVision"); return; }
      }
      setMetaTitle(BASE_TITLE);
    } catch (e) {}
  }
  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest ? e.target.closest("#btnShare, #copyShareCh, #copyShareAll, [data-share]") : null;
    if (!t || !window.EV_ANALYTICS || !window.EV_ANALYTICS.track) return;
    var st = window.EV && window.EV.state ? window.EV.state() : null;
    var shareType = t.id === "copyShareCh" ? "channel_copy" : t.id === "copyShareAll" ? "all_copy" : t.id === "btnShare" ? "sheet_open" : "channel_row";
    var chId = (t.getAttribute("data-share") || (st && st.channel) || "");
    window.EV_ANALYTICS.track("share_click", { share_type: shareType, channel_id: chId });
  }, true);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", updateTitleFromLocation);
  else updateTitleFromLocation();
  setTimeout(function () {
    updateTitleFromLocation();
    if (window.EV && window.EV.onStateChange) window.EV.onStateChange(updateTitleFromLocation);
  }, 500);
})();
