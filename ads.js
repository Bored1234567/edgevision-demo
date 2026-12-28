/* EdgeVision ad manager. Published ads come from ads/ads.json.
   Drafts made in the manager stay on this device until a package is exported and published. */
(function () {
  "use strict";

  var POSTERS = {
    store: { x: 36, y: 78, w: 168, h: 220 },
    basement: { x: 42, y: 16, w: 156, h: 196 },
    living80s: { x: 28, y: 36, w: 150, h: 190 },
    living10s: { x: 18, y: 70, w: 140, h: 190 },
    living60s: { x: 28, y: 250, w: 120, h: 150 },
    living70a: { x: 24, y: 300, w: 120, h: 150 },
    living70b: { x: 30, y: 40, w: 120, h: 150 },
    living80pink: { x: 24, y: 40, w: 110, h: 140 },
    living90a: { x: 24, y: 40, w: 120, h: 150 },
    living90b: { x: 24, y: 40, w: 120, h: 150 },
    living00s: { x: 24, y: 40, w: 120, h: 150 },
    living10flat: { x: 24, y: 40, w: 120, h: 150 },
    living20s: { x: 24, y: 40, w: 120, h: 150 },
    living50s: { x: 18, y: 520, w: 110, h: 140 },
    living70f: { x: 20, y: 40, w: 120, h: 150 }
  };
  var IMG_W = 1280, IMG_H = 720;
  var DB_NAME = "edgevision-ads", DB_STORE = "kv", LS_KEY = "edgevision.ads.v1";
  var published = [];
  var drafts = [];
  var previewLocal = true;
  var editingId = null;
  var pendingImage = null;
  var pendingVideo = null;
  var objectUrls = [];

  function $(id) { return document.getElementById(id); }
  function uid() { return "ad" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  function openDb() {
    return new Promise(function (resolve) {
      try {
        var req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = function () { req.result.createObjectStore(DB_STORE); };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
      } catch (e) { resolve(null); }
    });
  }
  function dbGet(key) {
    return openDb().then(function (db) {
      if (!db) return undefined;
      return new Promise(function (resolve) {
        try {
          var rq = db.transaction(DB_STORE, "readonly").objectStore(DB_STORE).get(key);
          rq.onsuccess = function () { resolve(rq.result); };
          rq.onerror = function () { resolve(undefined); };
        } catch (e) { resolve(undefined); }
      });
    });
  }
  function dbPut(key, val) {
    return openDb().then(function (db) {
      if (!db) return false;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(DB_STORE, "readwrite");
          tx.objectStore(DB_STORE).put(val, key);
          tx.oncomplete = function () { resolve(true); };
          tx.onerror = function () { resolve(false); };
        } catch (e) { resolve(false); }
      });
    });
  }
  function saveDrafts() {
    return dbPut(LS_KEY, drafts).then(function () {
      try { localStorage.setItem(LS_KEY, JSON.stringify(drafts.map(stripBlobs))); } catch (e) {}
    });
  }
  function stripBlobs(ad) {
    var copy = Object.assign({}, ad);
    return copy;
  }

  function safeUrl(url) {
    try {
      var u = new URL(url, location.href);
      return (u.protocol === "http:" || u.protocol === "https:") ? u.href : "";
    } catch (e) { return ""; }
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function currentRoom() {
    var st = window.EV && window.EV.state && window.EV.state();
    return st ? st.room : "store";
  }
  function currentEra() {
    var st = window.EV && window.EV.state && window.EV.state();
    return st && st.decade ? st.decade : "90s";
  }

  function mediaUrl(ad, kind) {
    var data = kind === "video" ? ad.videoData : ad.imageData;
    if (data) {
      var url = URL.createObjectURL(data);
      objectUrls.push(url);
      return url;
    }
    var path = kind === "video" ? ad.video : ad.image;
    if (!path) return "";
    if (/^(https?:|blob:|data:)/.test(path)) return path;
    return path;
  }

  function visibleAds() {
    var list = published.filter(function (a) { return a && a.enabled !== false; });
    if (previewLocal) {
      drafts.forEach(function (d) {
        if (d && d.enabled !== false) list.push(d);
      });
    }
    return list;
  }

  function matches(ad, placement) {
    if (!ad) return false;
    var places = ad.placements || [];
    if (places.indexOf(placement) < 0) return false;
    var eras = ad.eras || [];
    if (eras.length && eras.indexOf(currentEra()) < 0) return false;
    if (placement === "poster") {
      var rooms = ad.rooms || [];
      if (rooms.length && rooms.indexOf(currentRoom()) < 0) return false;
    }
    return !!(ad.image || ad.imageData || ad.video || ad.videoData);
  }

  function renderPosters() {
    var layer = $("sponsorLayer");
    if (!layer) return;
    layer.innerHTML = "";
    if (document.body.classList.contains("streamer")) { layer.hidden = true; return; }
    var ads = visibleAds().filter(function (a) { return matches(a, "poster"); });
    if (!ads.length) { layer.hidden = true; return; }
    layer.hidden = false;
    var spot = POSTERS[currentRoom()] || POSTERS.store;
    ads.slice(0, 1).forEach(function (ad) {
      var href = safeUrl(ad.href || "");
      var a = document.createElement(href ? "a" : "div");
      a.className = "sponsor-poster";
      if (href) {
        a.href = href;
        a.target = "_blank";
        a.rel = "noopener noreferrer sponsored";
      }
      a.dataset.x = spot.x; a.dataset.y = spot.y; a.dataset.w = spot.w; a.dataset.h = spot.h;
      var label = document.createElement("span");
      label.className = "sponsor-label";
      label.textContent = "SPONSOR";
      a.appendChild(label);
      var videoUrl = mediaUrl(ad, "video");
      var imageUrl = mediaUrl(ad, "image");
      if (videoUrl) {
        var v = document.createElement("video");
        v.src = videoUrl;
        v.muted = true; v.loop = true; v.playsInline = true; v.autoplay = true;
        v.setAttribute("muted", "");
        if (imageUrl) v.poster = imageUrl;
        a.appendChild(v);
        v.play().catch(function () {});
      } else if (imageUrl) {
        var img = document.createElement("img");
        img.src = imageUrl;
        img.alt = (ad.name || "Sponsor") + " sponsor poster";
        a.appendChild(img);
      }
      var name = document.createElement("span");
      name.className = "sponsor-name";
      name.textContent = ad.name || "Sponsor";
      a.appendChild(name);
      layer.appendChild(a);
    });
    layoutPosters();
  }

  function layoutPosters() {
    var layer = $("sponsorLayer");
    var stage = $("stage");
    var img = $("roomImg");
    if (!layer || !stage || !img) return;
    layer.style.transformOrigin = "0 0";
    layer.style.transform = img.style.transform || "";
    var stageW = stage.clientWidth;
    var stageH = stage.clientHeight;
    var room = (window.EDGEVISION_ROOMS || []).filter(function (r) { return r.id === currentRoom(); })[0];
    var IMG_W = (room && room.imgW) || 1280;
    var IMG_H = (room && room.imgH) || 720;
    Array.prototype.forEach.call(layer.querySelectorAll(".sponsor-poster"), function (el) {
      var x = Number(el.dataset.x), y = Number(el.dataset.y), w = Number(el.dataset.w), h = Number(el.dataset.h);
      el.style.left = (x / IMG_W * stageW) + "px";
      el.style.top = (y / IMG_H * stageH) + "px";
      el.style.width = (w / IMG_W * stageW) + "px";
      el.style.height = (h / IMG_H * stageH) + "px";
    });
  }

  function renderGuideBanner() {
    var box = $("guideSponsor");
    if (!box) return;
    box.innerHTML = "";
    var ads = visibleAds().filter(function (a) { return matches(a, "guide"); });
    if (!ads.length) { box.hidden = true; return; }
    box.hidden = false;
    ads.slice(0, 2).forEach(function (ad) {
      var href = safeUrl(ad.href || "");
      var a = document.createElement(href ? "a" : "div");
      a.className = "guide-banner";
      if (href) {
        a.href = href;
        a.target = "_blank";
        a.rel = "noopener noreferrer sponsored";
      }
      var label = document.createElement("span");
      label.className = "sponsor-label";
      label.textContent = "SPONSOR";
      a.appendChild(label);
      var imageUrl = mediaUrl(ad, "image");
      if (imageUrl) {
        var img = document.createElement("img");
        img.src = imageUrl;
        img.alt = (ad.name || "Sponsor") + " sponsor banner";
        a.appendChild(img);
      }
      var name = document.createElement("span");
      name.className = "sponsor-name";
      name.textContent = ad.name || "Sponsor";
      a.appendChild(name);
      box.appendChild(a);
    });
  }

  function renderAll() {
    renderPosters();
    renderGuideBanner();
    renderList();
  }

  function renderList() {
    var list = $("adsList");
    if (!list) return;
    list.innerHTML = "";
    if (!drafts.length && !published.length) {
      list.innerHTML = '<p class="hint">No ads yet. Add one below. Published ads from the site file will also show here.</p>';
      return;
    }
    function row(ad, source) {
      var el = document.createElement("div");
      el.className = "mrow ad-row";
      var places = (ad.placements || []).join(", ");
      el.innerHTML = '<div class="minfo"><b>' + escapeHtml(ad.name || "Untitled ad") + '</b><small>' +
        escapeHtml(source) + (ad.enabled === false ? " · off" : " · on") + " · " + escapeHtml(places) +
        '</small></div>';
      if (source === "On this device") {
        var toggle = document.createElement("button");
        toggle.className = "btn";
        toggle.type = "button";
        toggle.textContent = ad.enabled === false ? "Enable" : "Disable";
        toggle.addEventListener("click", function () {
          ad.enabled = ad.enabled === false;
          saveDrafts().then(renderAll);
        });
        var edit = document.createElement("button");
        edit.className = "btn";
        edit.type = "button";
        edit.textContent = "Edit";
        edit.addEventListener("click", function () { startEdit(ad); });
        var del = document.createElement("button");
        del.className = "btn danger";
        del.type = "button";
        del.textContent = "Delete";
        del.addEventListener("click", function () {
          drafts = drafts.filter(function (d) { return d.id !== ad.id; });
          if (editingId === ad.id) resetForm();
          saveDrafts().then(renderAll);
        });
        el.appendChild(toggle);
        el.appendChild(edit);
        el.appendChild(del);
      }
      list.appendChild(el);
    }
    drafts.forEach(function (ad) { row(ad, "On this device"); });
    published.forEach(function (ad) { row(ad, "Published on the site"); });
  }

  function checkedValues(sel) {
    return Array.prototype.map.call(document.querySelectorAll(sel + ":checked"), function (el) { return el.value; });
  }
  function setChecks(sel, values) {
    Array.prototype.forEach.call(document.querySelectorAll(sel), function (el) {
      el.checked = !values || !values.length || values.indexOf(el.value) >= 0;
    });
  }

  function resetForm() {
    editingId = null;
    pendingImage = null;
    pendingVideo = null;
    $("adForm").reset();
    $("adFormTitle").textContent = "Add an ad";
    $("adCancel").hidden = true;
    $("adImagePreview").hidden = true;
    $("adImagePreview").innerHTML = "";
    $("adFormNote").textContent = "";
    $("adPlacePoster").checked = true;
    $("adPlaceGuide").checked = true;
    $("adEnabled").checked = true;
    setChecks(".ad-era");
    setChecks(".ad-room");
  }

  function startEdit(ad) {
    editingId = ad.id;
    pendingImage = ad.imageData || null;
    pendingVideo = ad.videoData || null;
    $("adFormTitle").textContent = "Edit ad";
    $("adCancel").hidden = false;
    $("adName").value = ad.name || "";
    $("adHref").value = ad.href || "";
    $("adPlacePoster").checked = (ad.placements || []).indexOf("poster") >= 0;
    $("adPlaceGuide").checked = (ad.placements || []).indexOf("guide") >= 0;
    $("adEnabled").checked = ad.enabled !== false;
    setChecks(".ad-era", ad.eras || []);
    setChecks(".ad-room", ad.rooms || []);
    $("adFormNote").textContent = "Leave the image empty to keep the current one.";
    $("adForm").scrollIntoView({ block: "start" });
  }

  function readFile(file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(r.result); };
      r.onerror = function () { reject(r.error); };
      r.readAsArrayBuffer(file);
    });
  }

  function submitAd(ev) {
    ev.preventDefault();
    var name = $("adName").value.trim();
    var href = $("adHref").value.trim();
    if (!name) { $("adFormNote").textContent = "Add a sponsor name."; return; }
    if (!safeUrl(href)) { $("adFormNote").textContent = "Add a destination link that starts with https:// or http://."; return; }
    var placements = [];
    if ($("adPlacePoster").checked) placements.push("poster");
    if ($("adPlaceGuide").checked) placements.push("guide");
    if (!placements.length) { $("adFormNote").textContent = "Choose at least one placement."; return; }
    var eras = checkedValues(".ad-era");
    var rooms = checkedValues(".ad-room");
    if (!eras.length) { $("adFormNote").textContent = "Choose at least one era."; return; }
    var imageFile = $("adImage").files[0];
    var videoFile = $("adVideo").files[0];
    var existing = drafts.filter(function (d) { return d.id === editingId; })[0];
    Promise.all([
      imageFile ? readFile(imageFile) : Promise.resolve(null),
      videoFile ? readFile(videoFile) : Promise.resolve(null)
    ]).then(function (bufs) {
      var imageData = bufs[0] ? new Blob([bufs[0]], { type: imageFile.type || "image/jpeg" }) : (pendingImage || (existing && existing.imageData) || null);
      var videoData = bufs[1] ? new Blob([bufs[1]], { type: videoFile.type || "video/mp4" }) : (pendingVideo || (existing && existing.videoData) || null);
      if (!imageData && !(existing && existing.image)) {
        $("adFormNote").textContent = "Add an image for this ad.";
        return;
      }
      var ad = {
        id: editingId || uid(),
        name: name.slice(0, 60),
        href: safeUrl(href),
        enabled: $("adEnabled").checked,
        placements: placements,
        eras: eras,
        rooms: rooms,
        imageData: imageData,
        videoData: videoData,
        imageName: imageFile ? imageFile.name : (existing && existing.imageName) || "image.jpg",
        videoName: videoFile ? videoFile.name : (existing && existing.videoName) || ""
      };
      if (existing) drafts = drafts.map(function (d) { return d.id === existing.id ? ad : d; });
      else drafts.push(ad);
      return saveDrafts().then(function () {
        resetForm();
        renderAll();
        $("adsNote").textContent = "Saved on this device. Export the package when you want it published for everyone.";
      });
    }).catch(function () {
      $("adFormNote").textContent = "That file could not be read.";
    });
  }

  function extOf(name, fallback) {
    var m = String(name || "").toLowerCase().match(/\.([a-z0-9]{2,5})$/);
    return m ? m[1] : fallback;
  }

  function crc32(buf) {
    var c, crc = 0 ^ (-1);
    for (var i = 0; i < buf.length; i++) {
      c = (crc ^ buf[i]) & 0xff;
      for (var k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      crc = (crc >>> 8) ^ c;
    }
    return (crc ^ (-1)) >>> 0;
  }
  function u16(n) { return [n & 255, (n >>> 8) & 255]; }
  function u32(n) { return [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]; }
  function zipStore(files) {
    var chunks = [], central = [], offset = 0;
    files.forEach(function (f) {
      var name = new TextEncoder().encode(f.name);
      var data = f.data;
      var crc = crc32(data);
      var local = new Uint8Array([].concat(
        [0x50, 0x4b, 0x03, 0x04], u16(20), u16(0), u16(0), u16(0), u16(0),
        u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0)
      ));
      chunks.push(local, name, data);
      var cen = new Uint8Array([].concat(
        [0x50, 0x4b, 0x01, 0x02], u16(20), u16(20), u16(0), u16(0), u16(0), u16(0),
        u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset)
      ));
      central.push(cen, name);
      offset += local.length + name.length + data.length;
    });
    var centralSize = central.reduce(function (n, c) { return n + c.length; }, 0);
    var end = new Uint8Array([].concat(
      [0x50, 0x4b, 0x05, 0x06], u16(0), u16(0), u16(files.length), u16(files.length),
      u32(centralSize), u32(offset), u16(0)
    ));
    return new Blob(chunks.concat(central, [end]), { type: "application/zip" });
  }

  function blobBytes(blob) {
    if (!blob) return Promise.resolve(null);
    return blob.arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }

  function exportPackage() {
    var source = drafts.length ? drafts : published;
    if (!source.length) { $("adsNote").textContent = "There are no ads to export yet."; return; }
    var files = [];
    var config = { version: 1, ads: [] };
    var jobs = source.map(function (ad, i) {
      return Promise.all([blobBytes(ad.imageData), blobBytes(ad.videoData)]).then(function (pair) {
        var imagePath = ad.image || "";
        var videoPath = ad.video || "";
        if (pair[0]) {
          imagePath = "ads/" + ad.id + "." + extOf(ad.imageName, "jpg");
          files.push({ name: imagePath, data: pair[0] });
        }
        if (pair[1]) {
          videoPath = "ads/" + ad.id + "." + extOf(ad.videoName, "mp4");
          files.push({ name: videoPath, data: pair[1] });
        }
        config.ads.push({
          id: ad.id,
          name: ad.name,
          href: ad.href,
          enabled: ad.enabled !== false,
          placements: ad.placements || [],
          eras: ad.eras || [],
          rooms: ad.rooms || [],
          image: imagePath,
          video: videoPath || null
        });
      });
    });
    Promise.all(jobs).then(function () {
      var json = new TextEncoder().encode(JSON.stringify(config, null, 2));
      files.unshift({ name: "ads/ads.json", data: json });
      var readme = new TextEncoder().encode(
        "EdgeVision ad package\n\n" +
        "Put the ads folder from this zip into the EdgeVision site, replacing ads/ads.json and adding the image and video files.\n" +
        "After that is published, every visitor sees the enabled ads.\n" +
        "Ads saved only in the manager stay on that device.\n"
      );
      files.push({ name: "README-ads.txt", data: readme });
      var blob = zipStore(files);
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "edgevision-ads.zip";
      document.body.appendChild(a);
      a.click();
      a.remove();
      $("adsNote").textContent = "Package downloaded. Publish the ads folder from it to show these ads to all visitors.";
    });
  }

  function loadPublished() {
    return fetch("ads/ads.json", { cache: "no-store" }).then(function (res) {
      if (!res.ok) return { ads: [] };
      return res.json();
    }).then(function (data) {
      published = Array.isArray(data && data.ads) ? data.ads.filter(function (a) { return a && a.id; }) : [];
    }).catch(function () { published = []; });
  }

  function loadDrafts() {
    return dbGet(LS_KEY).then(function (fromDb) {
      if (Array.isArray(fromDb)) { drafts = fromDb; return; }
      try {
        var raw = localStorage.getItem(LS_KEY);
        drafts = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(drafts)) drafts = [];
      } catch (e) { drafts = []; }
    });
  }

  function bind() {
    if ($("btnAds")) $("btnAds").addEventListener("click", function () {
      if (window.EV && window.EV.openSheet) window.EV.openSheet("adsSheet");
      else $("adsSheet").hidden = false;
      renderList();
    });
    if ($("adForm")) $("adForm").addEventListener("submit", submitAd);
    if ($("adCancel")) $("adCancel").addEventListener("click", resetForm);
    if ($("adExport")) $("adExport").addEventListener("click", exportPackage);
    if ($("adImage")) $("adImage").addEventListener("change", function () {
      var f = this.files[0];
      var box = $("adImagePreview");
      if (!f) { box.hidden = true; return; }
      box.hidden = false;
      box.innerHTML = "";
      var img = document.createElement("img");
      img.src = URL.createObjectURL(f);
      img.alt = "Ad image preview";
      box.appendChild(img);
    });
    document.addEventListener("click", function (e) {
      var t = e.target.closest ? e.target.closest("[data-more]") : null;
      if (t && t.dataset.more === "adsSheet") setTimeout(renderList, 0);
    });
    window.addEventListener("resize", layoutPosters);
  }

  window.EdgeAds = {
    refresh: function () { renderPosters(); renderGuideBanner(); },
    layout: layoutPosters
  };

  function boot() {
    bind();
    Promise.all([loadPublished(), loadDrafts()]).then(renderAll);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
