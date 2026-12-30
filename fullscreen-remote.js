/* EdgeVision fullscreen remote + reveal layer (scratch build on v37). */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var body = document.body;

  // ---------- reveal layer: covers the whole screen while controls are idle ----------
  var wake = $("fullscreenWake");
  if (wake) {
    var cover = document.createElement("div");
    cover.className = "fullscreen-wake-cover";
    var handle = document.createElement("div");
    handle.className = "fullscreen-wake-handle";
    handle.textContent = "Tap for controls";
    cover.appendChild(handle);
    wake.appendChild(cover);
    // A tap that wakes the controls should not also press whatever is underneath.
    cover.addEventListener("click", function (e) { e.stopPropagation(); });
  }
  function inFullscreen() { return body.classList.contains("fullscreen-ui"); }
  function isIdle() { return inFullscreen() && body.classList.contains("fullscreen-idle"); }
  function syncWake() {
    if (!wake) return;
    wake.classList.toggle("fullscreen-wake-full", isIdle());
    var coarse = false;
    try { coarse = window.matchMedia("(pointer: coarse)").matches; } catch (e) {}
    var h = wake.querySelector(".fullscreen-wake-handle");
    if (h) h.textContent = coarse ? "Tap for controls" : "Move the mouse for controls";
    // Show the hint briefly, then leave a completely clear screen. The transparent layer still wakes on tap or movement.
    if (isIdle() && !handleIdle) {
      handleIdle = true;
      wake.classList.remove("fullscreen-hint-hidden");
      clearTimeout(handleTimer);
      handleTimer = setTimeout(function () { wake.classList.add("fullscreen-hint-hidden"); }, 3000);
    } else if (!isIdle() && handleIdle) {
      handleIdle = false;
      clearTimeout(handleTimer);
      wake.classList.remove("fullscreen-hint-hidden");
    }
  }
  var handleIdle = false, handleTimer = null;

  // ---------- remote ----------
  var remote = document.createElement("div");
  remote.id = "fsRemote";
  remote.setAttribute("role", "group");
  remote.setAttribute("aria-label", "Full screen remote");
  remote.innerHTML =
    '<div class="fsr-panel" id="fsrPanel" hidden>' +
      '<div class="fsr-brand">EDGEVISION</div>' +
      '<div class="fsr-display" aria-live="polite"><div class="fsr-ch" id="fsrCh">CH --</div><div class="fsr-name" id="fsrName"></div><div class="fsr-entry" id="fsrEntry"></div></div>' +
      '<div class="fsr-kids" id="fsrKids" hidden>Kids Mode: kid-safe channels only</div>' +
      '<div class="fsr-row fsr-chrow">' +
        '<button class="fsr-btn ch" type="button" data-fsr="chup" aria-label="Channel up">CH &#9650;</button>' +
        '<button class="fsr-btn ch" type="button" data-fsr="chdown" aria-label="Channel down">CH &#9660;</button>' +
        '<button class="fsr-btn" type="button" data-fsr="last" aria-label="Last channel">LAST</button>' +
      '</div>' +
      '<div class="fsr-keys" id="fsrKeys"></div>' +
      '<div class="fsr-row fsr-volrow">' +
        '<button class="fsr-btn" type="button" data-fsr="voldown" aria-label="Volume down">VOL &minus;</button>' +
        '<button class="fsr-btn" type="button" data-fsr="mute" aria-label="Sound on or off">SOUND</button>' +
        '<button class="fsr-btn" type="button" data-fsr="volup" aria-label="Volume up">VOL +</button>' +
      '</div>' +
      '<div class="fsr-row fsr-actrow">' +
        '<button class="fsr-btn" type="button" data-fsr="pause" aria-label="Pause or play">PAUSE</button>' +
        '<button class="fsr-btn exit" type="button" data-fsr="exit" aria-label="Exit full screen">EXIT</button>' +
        '<button class="fsr-btn" type="button" data-fsr="close" aria-label="Collapse remote">&#9660; HIDE</button>' +
      '</div>' +
      '<div class="fsr-guide" id="fsrGuide" hidden>' +
        '<input type="search" id="fsrSearch" placeholder="Find a channel" aria-label="Find a channel">' +
        '<div class="fsr-list" id="fsrList"></div>' +
      '</div>' +
    '</div>' +
    '<button class="fsr-toggle" id="fsrToggle" type="button" aria-expanded="false" aria-controls="fsrPanel">&#9783; Remote</button>';
  body.appendChild(remote);

  var keys = $("fsrKeys");
  ["1","2","3","4","5","6","7","8","9","fav","0","guide"].forEach(function (k) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "fsr-btn";
    if (/^[0-9]$/.test(k)) { b.dataset.digit = k; b.textContent = k; }
    else if (k === "fav") { b.dataset.fsr = "fav"; b.innerHTML = "&#9733;"; b.setAttribute("aria-label", "Next favorite channel"); }
    else { b.dataset.fsr = "guide"; b.textContent = "LIST"; b.setAttribute("aria-label", "Channel list"); b.setAttribute("aria-expanded", "false"); b.setAttribute("aria-controls", "fsrGuide"); }
    keys.appendChild(b);
  });

  function clickId(id) { var el = $(id); if (el) el.click(); }
  function pressDigit(d) {
    var b = document.querySelector('#keypad .key[data-digit="' + d + '"]');
    if (b) b.click();
    syncDisplay();
  }
  function exitFullscreen() {
    if (body.classList.contains("room-fullscreen")) clickId("btnRoomExitFull");
    else clickId("btnExitFull");
  }
  function syncSkin() {
    var deck = $("remote");
    ["brass", "emerald", "neon"].forEach(function (s) {
      var cls = "sup-remote-" + s;
      remote.classList.toggle(cls, !!(deck && deck.classList.contains(cls) && !body.classList.contains("kids-mode")));
    });
  }
  function setOpen(open) {
    var wasOpen = !$("fsrPanel").hidden;
    $("fsrPanel").hidden = !open;
    $("fsrToggle").setAttribute("aria-expanded", open ? "true" : "false");
    if (!open) setGuide(false);
    if (open) syncDisplay();
    if (wasOpen !== open && open) document.dispatchEvent(new Event("ev-fullscreen-remote-open"));
  }
  function setGuide(open) {
    $("fsrGuide").hidden = !open;
    var g = remote.querySelector('[data-fsr="guide"]');
    g.setAttribute("aria-expanded", open ? "true" : "false");
    g.classList.toggle("on", open);
    if (open) renderList();
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function pad(n) { n = Number(n) || 0; return (n < 10 ? "0" : "") + n; }
  function renderList() {
    var list = $("fsrList");
    if (!window.EV || !EV.guideChannels) return;
    var q = ($("fsrSearch").value || "").trim().toLowerCase();
    var st = EV.state ? EV.state() : {};
    var chans = EV.guideChannels(); // already filtered by Kids Mode
    list.innerHTML = "";
    chans.forEach(function (c) {
      var label = pad(c.num) + " " + (c.name || "") + " " + (c.call || "");
      if (q && label.toLowerCase().indexOf(q) < 0) return;
      var b = document.createElement("button");
      b.type = "button";
      b.className = "fsr-item" + (c.id === st.channel ? " on" : "");
      b.dataset.tune = c.id;
      b.innerHTML = "<b>" + esc(pad(c.num)) + "</b><span>" + esc(c.name) + "</span>";
      list.appendChild(b);
    });
    if (!list.children.length) list.innerHTML = '<div class="fsr-kids">No channels match.</div>';
    var on = list.querySelector(".fsr-item.on");
    if (on && !q) list.scrollTop = Math.max(0, on.offsetTop - list.offsetTop - 60);
  }
  function syncDisplay() {
    var ch = $("nowCh"), nm = $("nowName"), en = $("remoteEntry");
    if (ch) $("fsrCh").textContent = ch.textContent;
    if (nm) $("fsrName").textContent = nm.textContent;
    if (en) $("fsrEntry").textContent = en.textContent;
    $("fsrKids").hidden = !body.classList.contains("kids-mode");
    syncSkin();
    var pause = remote.querySelector('[data-fsr="pause"]');
    if (pause) {
      var paused = false;
      try { paused = !!(window.EV && EV.isPaused && EV.isPaused()); } catch (e) {}
      pause.textContent = paused ? "PLAY" : "PAUSE";
    }
    var mute = $("rbMute");
    var m = remote.querySelector('[data-fsr="mute"]');
    if (mute && m) m.textContent = mute.textContent;
  }

  remote.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("button");
    if (!t) return;
    if (t.id === "fsrToggle") { setOpen($("fsrPanel").hidden); return; }
    if (t.dataset.tune) {
      if (window.EV && EV.changeChannel) EV.changeChannel(t.dataset.tune);
      renderList(); syncDisplay();
      return;
    }
    if (t.dataset.digit) { pressDigit(t.dataset.digit); return; }
    switch (t.dataset.fsr) {
      case "chup": clickId("rbChUp"); break;
      case "chdown": clickId("rbChDown"); break;
      case "last": clickId("rbLast"); break;
      case "fav": clickId("rbFav"); break;
      case "voldown": clickId("rbVolDown"); break;
      case "volup": clickId("rbVolUp"); break;
      case "mute": clickId("rbMute"); break;
      case "pause": if (window.EV && EV.togglePause) EV.togglePause(); break;
      case "guide": setGuide($("fsrGuide").hidden); break;
      case "exit": exitFullscreen(); setOpen(false); break;
      case "close": setOpen(false); break;
    }
    setTimeout(syncDisplay, 50);
  });
  $("fsrSearch").addEventListener("input", renderList);

  // Keep the remote inside the element that is fullscreen, otherwise it is not drawn.
  function hostFor() {
    var fs = document.fullscreenElement || document.webkitFullscreenElement;
    if (fs) return fs;
    if (body.classList.contains("room-fullscreen")) return $("stageWrap");
    if (body.classList.contains("tv-fullscreen")) return $("screenBox");
    return body;
  }
  var wasIdle = false;
  function sync() {
    var host = inFullscreen() ? hostFor() : body;
    if (remote.parentNode !== host) host.appendChild(remote);
    if (wake && inFullscreen() && wake.parentNode !== host && host !== body) host.appendChild(wake);
    var idle = isIdle();
    remote.classList.toggle("is-idle", idle);
    if (idle && !wasIdle) {
      setOpen(false);
      // Focus inside the remote would keep keys from being seen if it were hidden; drop it.
      if (remote.contains(document.activeElement) && document.activeElement.blur) document.activeElement.blur();
    }
    if (!inFullscreen()) setOpen(false);
    wasIdle = idle;
    syncWake();
  }
  new MutationObserver(sync).observe(body, { attributes: true, attributeFilter: ["class"] });
  document.addEventListener("fullscreenchange", function () { setTimeout(sync, 0); });
  document.addEventListener("webkitfullscreenchange", function () { setTimeout(sync, 0); });
  ["nowCh", "nowName", "remoteEntry"].forEach(function (id) {
    var el = $(id);
    if (el) new MutationObserver(syncDisplay).observe(el, { childList: true, characterData: true, subtree: true });
  });
  if ($("remote")) new MutationObserver(syncSkin).observe($("remote"), { attributes: true, attributeFilter: ["class"] });
  new MutationObserver(syncSkin).observe(body, { attributes: true, attributeFilter: ["class"] });
  sync();
  syncDisplay();
})();
