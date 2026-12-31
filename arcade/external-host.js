/* EdgeVision ready-made games host (v53).
   Lazy iframe cabinets, following arcade/chess-host.js.
   These games are not in the arcade registry, so they stay out of tickets,
   the daily challenge and tournaments. */
(function () {
  "use strict";
  if (window.EV_READYMADE) return;

  /* Kids Mode switch for Freedoom. true allows Freedoom everywhere in Kids Mode,
     including cabinets, the finder, the room console and direct links.
     Set to false to hide Freedoom everywhere in Kids Mode. */
  var EV_FREEDOOM_IN_KIDS_MODE = true;

  var GAMES = [
    { id: "freedoom", title: "Freedoom", floor: "90s", category: "action", kidsBlocked: true, src: "arcade/external/freedoom/index.html", color: "#8a3b2a", marquee: "linear-gradient(135deg,#e0a070,#6a2818)" },
    { id: "radius-raid", title: "Radius Raid", floor: "80s", category: "action", src: "arcade/external/radius-raid/index.html", color: "#2be8ff", marquee: "linear-gradient(135deg,#9af6ff,#146a88)" },
    { id: "norman", title: "Norman the Necromancer", floor: "90s", category: "action", src: "arcade/external/norman/index.html", color: "#b48cff", marquee: "linear-gradient(135deg,#dcc8ff,#5a3a88)" },
    { id: "2048", title: "2048", floor: "00s", category: "puzzles", src: "arcade/external/2048/index.html", color: "#edc22e", marquee: "linear-gradient(135deg,#f6e2a0,#b8860b)" },
    { id: "onoff", title: "ONOFF", floor: "00s", category: "action", src: "arcade/external/onoff/index.html", color: "#f2f2f2", marquee: "linear-gradient(135deg,#ffffff,#555555)" },
    { id: "hextris", title: "Hextris", floor: "00s", category: "puzzles", src: "arcade/external/hextris/index.html", color: "#e74c3c", marquee: "linear-gradient(135deg,#ffb0a8,#8e241c)" }
  ];

  var overlay = null, frame = null, returnTo = null, returnFloor = null, openId = null;

  function kidsOn() {
    return document.body.classList.contains("kids-mode");
  }
  function allowed(g) {
    if (!g) return false;
    if (g.kidsBlocked && kidsOn() && !EV_FREEDOOM_IN_KIDS_MODE) return false;
    return true;
  }
  function byId(id) {
    for (var i = 0; i < GAMES.length; i++) if (GAMES[i].id === id) return GAMES[i];
    return null;
  }
  function currentFloor() {
    var active = document.querySelector("#arcFloorTabs .arc-pill.active");
    return active ? active.getAttribute("data-floor") : "";
  }

  function displayName(g) {
    return g.id === "freedoom" ? "Freedoom (Doom-style)" : g.title;
  }

  function cabinetHtml(g) {
    return '<div class="cab-top" aria-hidden="true"></div>' +
      '<div class="cab-marquee"><span class="cab-marquee-art">' + (g.id === "freedoom" ? 'Freedoom<br>(Doom-style)' : g.title) + '</span></div>' +
      '<div class="cab-bezel"><div class="cab-screen cab-ext-screen"><img class="cab-ext-backdrop" src="arcade/cabinet-art/' + g.id + '.webp?v=55" alt="" aria-hidden="true" draggable="false"><img class="cab-ext-art cab-ext-shot" src="arcade/cabinet-art/' + g.id + '.webp?v=55" alt="" aria-hidden="true" decoding="async" draggable="false">' + (g.id === "freedoom" ? '<span class="cab-new-tag">NEW</span>' : '') + '<span class="cab-screen-glass" aria-hidden="true"></span></div></div>' +
      '<div class="cab-deck" aria-hidden="true"><span class="cab-stick"><i></i></span><span class="cab-btns"><span></span><span></span><span></span></span></div>' +
      '<div class="cab-coin-door" aria-hidden="true"><span class="cab-slot"></span><span class="cab-slot"></span></div>' +
      '<div class="cab-kick" aria-hidden="true"></div>' +
      '<div class="cab-side cab-side-l" aria-hidden="true"></div><div class="cab-side cab-side-r" aria-hidden="true"></div>';
  }


  // v54: the four Card Lounge tables (poker, blackjack, baccarat, roulette) sit together
  // right after the featured Freedoom cabinet on every floor.
  var LOUNGE_ORDER = ["cards-poker", "cards-blackjack", "cards-baccarat", "cards-roulette", "cards-slots"];
  function isLoungeCab(el) {
    var g = el.getAttribute && el.getAttribute("data-game");
    return !!g && LOUNGE_ORDER.indexOf(g) >= 0;
  }
  function loungeCabinets(row) {
    var list = Array.prototype.slice.call(row.children).filter(isLoungeCab);
    list.sort(function (a, b) { return LOUNGE_ORDER.indexOf(a.getAttribute("data-game")) - LOUNGE_ORDER.indexOf(b.getAttribute("data-game")); });
    return list;
  }

  function arrangeCabinets(row, floor) {
    if (floor !== "80s" && floor !== "90s" && floor !== "00s" && floor !== "owner") return false;
    var changed = false;
    var children = Array.prototype.slice.call(row.children);
    var fd = row.querySelector(':scope > [data-external="freedoom"]');
    var lounge = loungeCabinets(row);
    var others = children.filter(function (el) { return !el.hasAttribute("data-external") && !isLoungeCab(el); });
    var mine = [];
    GAMES.forEach(function (g) {
      if (g.id === "freedoom") return;
      var el = row.querySelector(':scope > [data-external="' + g.id + '"]');
      if (el && g.floor === floor) mine.push(el);
    });
    var wanted;
    if (floor === "owner") {
      // Keep the saved custom layout intact; show Freedoom as a featured guest.
      // Lounge tables are placed as a group below; leave them out here so they are not listed twice.
      wanted = children.filter(function (el) { return el !== fd && !isLoungeCab(el); });
    } else if (floor === "80s") {
      // One remains the first regular game on the 80s floor; Radius Raid follows it.
      var lead = others.findIndex ? others.findIndex(function (el) { return el.getAttribute("data-game") === "one-cards"; }) : -1;
      if (lead > 0) others.unshift(others.splice(lead, 1)[0]);
      wanted = others.slice(0, 1).concat(mine, others.slice(1));
    } else {
      wanted = mine.concat(others);
    }
    // Featured on every floor, whichever room the visitor opens the arcade from.
    if (fd) wanted.unshift(fd);
    // Lounge tables directly after Freedoom (or first when Freedoom is hidden).
    var at = fd ? wanted.indexOf(fd) + 1 : 0;
    wanted = wanted.slice(0, at).concat(lounge, wanted.slice(at));
    wanted.forEach(function (el, i) {
      var at = row.children[i] || null;
      if (at !== el) { row.insertBefore(el, at); changed = true; }
    });
    return changed;
  }

  var userScrolled = false;
  function markUserScroll(e) {
    if (e.target && e.target.closest && e.target.closest("#arcCabinetRow, #arcSwipeHint")) userScrolled = true;
  }
  document.addEventListener("touchstart", markUserScroll, { passive: true, capture: true });
  document.addEventListener("pointerdown", markUserScroll, { passive: true, capture: true });
  document.addEventListener("wheel", markUserScroll, { passive: true, capture: true });

  function syncCabinets() {
    var row = document.getElementById("arcCabinetRow");
    if (!row) return;
    var floor = currentFloor();
    var added = false;
    GAMES.forEach(function (g) {
      var existing = row.querySelector('[data-external="' + g.id + '"]');
      var show = allowed(g) && !!floor && (floor === g.floor || floor === "owner" || g.id === "freedoom");
      if (!show) { if (existing) existing.remove(); return; }
      if (existing) return;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "arc-cabinet";
      btn.setAttribute("data-game", g.id);
      btn.setAttribute("data-external", g.id);
      btn.setAttribute("aria-label", "Play " + displayName(g) + (g.id === "freedoom" ? " (new)" : ""));
      btn.style.setProperty("--cab-color", g.color);
      btn.style.setProperty("--cab-glow", g.color + "55");
      btn.style.setProperty("--cab-marquee", g.marquee);
      btn.innerHTML = cabinetHtml(g);
      btn.addEventListener("click", function () { openGame(g.id, { from: "arcade" }); });
      row.appendChild(btn);
      added = true;
    });
    var moved = arrangeCabinets(row, floor);
    // Inserting cabinets before existing ones can shift a snapped mobile row.
    if ((added || moved) && !userScrolled) row.scrollLeft = 0;
  }

  function matchesQuery(g, q) {
    if (!q) return true;
    var aliases = g.id === "freedoom" ? " doom free doom fps shooter first-person shooter" : "";
    var decade = g.floor === "00s" ? " 2000s" : " 19" + g.floor.replace("s", "") + "s";
    var text = (g.title + " " + g.id + " " + g.category + " " + g.floor + decade + aliases).toLowerCase();
    if (text.indexOf(q) >= 0) return true;
    return g.id === "freedoom" && q.replace(/[^a-z0-9]/g, "") === "freedoom";
  }

  function syncFinder() {
    var search = document.querySelector('#arcadeRoot input[placeholder^="Search games"]');
    if (!search) return;
    var body = search.parentNode;
    var grid = body.querySelector(":scope > .arc-grid");
    if (!grid) return;
    var q = search.value.trim().toLowerCase();
    var filters = body.querySelectorAll(":scope > .arc-filter-row");
    var floorValues = { "All Floors": "all", "1980s": "80s", "1990s": "90s", "2000s": "00s", "Prize Machines": "prize" };
    var catValues = { "All Genres": "all", "Action": "action", "Racing": "racing", "Puzzles": "puzzles", "Sports": "sports", "Two-Player": "2p" };
    var ff = filters[0] && filters[0].querySelector(".arc-pill.active");
    var cf = filters[1] && filters[1].querySelector(".arc-pill.active");
    var floorFilter = ff ? (floorValues[ff.textContent.trim()] || "all") : "all";
    var catFilter = cf ? (catValues[cf.textContent.trim()] || "all") : "all";

    GAMES.forEach(function (g) {
      var card = grid.querySelector('[data-external-card="' + g.id + '"]');
      var show = allowed(g) && matchesQuery(g, q) &&
        (floorFilter === "all" || floorFilter === g.floor || (g.id === "freedoom" && (floorFilter === "80s" || floorFilter === "00s"))) &&
        (catFilter === "all" || catFilter === g.category);
      if (!show) { if (card) card.remove(); return; }
      if (card) return;
      card = document.createElement("div");
      card.className = "arc-card";
      card.setAttribute("data-external-card", g.id);
      card.innerHTML = "<h3>" + displayName(g) + (g.id === "freedoom" ? ' <span class="arc-finder-new">NEW</span>' : "") + "</h3><p>" + g.floor.toUpperCase() + " · " + g.category + "</p>";
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "arc-pill active";
      btn.textContent = "Walk Up & Play";
      btn.addEventListener("click", function () {
        var closer = document.getElementById("arcModalClose");
        if (closer) closer.click();
        openGame(g.id, { from: "arcade" });
      });
      card.appendChild(btn);
      grid.appendChild(card);
    });

    orderLoungeFinder();
  }

  function loungeFinderCards(grid) {
    var out = [];
    ["poker", "blackjack"].forEach(function (k) { var c = grid.querySelector(':scope > .cl-findercard[data-kind="' + k + '"]'); if (c) out.push(c); });
    ["baccarat", "roulette"].forEach(function (k) { var c = grid.querySelector(':scope > .tb-findercard[data-kind="' + k + '"]'); if (c) out.push(c); });
    var slots = grid.querySelector(':scope > .ss-findercard[data-kind="slots"]');
    if (slots) out.push(slots);
    return out;
  }

  // v54: one stable finder order: Freedoom, the four lounge tables, the other ready-made games, then everything else.
  function orderLoungeFinder() {
    var search = document.querySelector('#arcadeRoot input[placeholder^="Search games"]');
    if (!search) return;
    var grid = search.parentNode.querySelector(":scope > .arc-grid");
    if (!grid) return;
    var wanted = [];
    var fd = grid.querySelector(':scope > [data-external-card="freedoom"]');
    if (fd) wanted.push(fd);
    wanted = wanted.concat(loungeFinderCards(grid));
    GAMES.forEach(function (g) {
      if (g.id === "freedoom") return;
      var c = grid.querySelector(':scope > [data-external-card="' + g.id + '"]');
      if (c) wanted.push(c);
    });
    wanted.forEach(function (el, i) {
      var at = grid.children[i] || null;
      if (at !== el) grid.insertBefore(el, at);
    });
  }

  function syncRoom() {
    var grid = document.querySelector(".rc-pick-grid");
    if (!grid) return;
    GAMES.forEach(function (g) {
      var existing = grid.querySelector('[data-external-room="' + g.id + '"]');
      if (!allowed(g)) { if (existing) existing.remove(); return; }
      if (existing) return;
      var b = document.createElement("button");
      b.type = "button";
      b.className = "rc-pick-game";
      b.setAttribute("data-external-room", g.id);
      b.innerHTML = (g.id === "freedoom"
          ? '<img class="rc-ext-shot" src="arcade/cabinet-art/freedoom.webp?v=55" alt="" aria-hidden="true" draggable="false">'
          : '<span class="rc-pick-ico" aria-hidden="true">&#127918;</span>') +
          '<span class="rc-pick-name">' + displayName(g) + "</span>" +
          (g.id === "freedoom" ? "<small>NEW</small>" : "");
      b.addEventListener("click", function () { openGame(g.id, { from: "room" }); });
      grid.appendChild(b);
    });
    var featured = grid.querySelector('[data-external-room="freedoom"]');
    if (featured && grid.firstElementChild !== featured) grid.insertBefore(featured, grid.firstElementChild);
    syncRoomLounge(grid);
  }

  var ROOM_LOUNGE = [
    { kind: "poker", name: "Starlight Hold'em (Poker)", ico: "&#9824;" },
    { kind: "blackjack", name: "Moonlit Blackjack", ico: "&#9829;" },
    { kind: "baccarat", name: "Velvet Baccarat", ico: "&#9830;" },
    { kind: "roulette", name: "Ivory Roulette", ico: "&#127905;" },
    { kind: "slots", name: "Starfall Slots", ico: "7&#65039;&#8419;" }
  ];
  function syncRoomLounge(grid) {
    ROOM_LOUNGE.forEach(function (g) {
      if (grid.querySelector('[data-lounge-room="' + g.kind + '"]')) return;
      var b = document.createElement("button");
      b.type = "button";
      b.className = "rc-pick-game tb-room-lounge";
      b.setAttribute("data-lounge-room", g.kind);
      b.innerHTML = '<span class="rc-pick-ico" aria-hidden="true">' + g.ico + '</span><span class="rc-pick-name">' + g.name + "</span>";
      b.addEventListener("click", function () {
        if (g.kind === "poker" || g.kind === "blackjack") { if (window.EV_CARDS) window.EV_CARDS.open(g.kind); }
        else if (g.kind === "slots") { if (window.EV_SLOTS) window.EV_SLOTS.open(); }
        else if (window.EV_TABLES) window.EV_TABLES.open(g.kind);
      });
      grid.appendChild(b);
    });
    var fd = grid.querySelector('[data-external-room="freedoom"]');
    var anchor = fd ? fd.nextElementSibling : grid.firstElementChild;
    var items = ROOM_LOUNGE.map(function (g) { return grid.querySelector('[data-lounge-room="' + g.kind + '"]'); });
    var ordered = true, prev = fd;
    for (var i = 0; i < items.length; i++) {
      var expect = prev ? prev.nextElementSibling : grid.firstElementChild;
      if (expect !== items[i]) { ordered = false; break; }
      prev = items[i];
    }
    if (ordered) return;
    while (anchor && items.indexOf(anchor) >= 0) anchor = anchor.nextElementSibling;
    items.forEach(function (b) { grid.insertBefore(b, anchor); });
  }

  function closeGame() {
    if (overlay) overlay.hidden = true;
    if (frame) { frame.remove(); frame = null; }
    document.body.classList.remove("ev-external-open");
    openId = null;
    if (returnTo === "arcade" && window.EV_ARCADE && window.EV_ARCADE.open) {
      try { window.EV_ARCADE.open(returnFloor ? { floor: returnFloor } : {}); } catch (e) {}
    }
    returnTo = null;
  }

  function openGame(id, opts) {
    var g = byId(id);
    if (!allowed(g)) return;
    opts = opts || {};
    returnTo = opts.from || "arcade";
    returnFloor = returnTo === "arcade" ? (currentFloor() || g.floor) : null;
    openId = id;
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "evExternalOverlay";
      overlay.setAttribute("role", "dialog");
      overlay.style.cssText = "position:fixed;inset:0;z-index:12000;background:#07040d;";
      document.body.appendChild(overlay);
    }
    overlay.hidden = false;
    overlay.setAttribute("aria-label", g.title);
    overlay.innerHTML = "";
    frame = document.createElement("iframe");
    frame.id = "evExternalFrame";
    frame.title = g.title;
    frame.setAttribute("allow", "autoplay; fullscreen");
    frame.src = g.src + "?v=55";
    frame.style.cssText = "border:0;width:100%;height:100%;display:block;background:#07040d;";
    overlay.appendChild(frame);
    var exitBtn = document.createElement("button");
    exitBtn.type = "button";
    exitBtn.id = "evExternalExit";
    exitBtn.className = "ev-external-exit";
    exitBtn.setAttribute("aria-label", "Exit to arcade");
    exitBtn.textContent = "✕ Exit";
    exitBtn.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); closeGame(); });
    overlay.appendChild(exitBtn);
    document.body.classList.add("ev-external-open");
    frame.addEventListener("load", function () {
      syncEmbeddedExit();
      try { frame.contentWindow.focus(); } catch (e) {}
    });
  }

  window.addEventListener("message", function (e) {
    if (e.origin !== location.origin || !e.data || e.data.source !== "ev-external") return;
    if (e.data.type === "back") closeGame();
  });

  // v54: when a game's own Exit sits under the host Exit, show only the host one.
  // Other games keep their separate in-game Exit as an additional way out.
  function syncEmbeddedExit() {
    if (!frame || !openId) return;
    try {
      var host = document.getElementById("evExternalExit");
      var d = frame.contentDocument;
      var inner = d && d.getElementById("evExit");
      if (!host || !inner) return;
      var h = host.getBoundingClientRect(), f = frame.getBoundingClientRect(), r = inner.getBoundingClientRect();
      var overlap = r.width > 0 && r.height > 0 &&
        f.left + r.left < h.right + 4 && f.left + r.right > h.left - 4 &&
        f.top + r.top < h.bottom + 4 && f.top + r.bottom > h.top - 4;
      if (overlap && inner.getAttribute("data-ev-duplicate") !== "1") {
        inner.setAttribute("data-ev-duplicate", "1");
        inner.setAttribute("data-ev-tabindex", inner.getAttribute("tabindex") || "");
        inner.style.setProperty("visibility", "hidden", "important");
        inner.style.setProperty("pointer-events", "none", "important");
        inner.setAttribute("aria-hidden", "true");
        inner.setAttribute("tabindex", "-1");
      } else if (!overlap && inner.getAttribute("data-ev-duplicate") === "1") {
        inner.removeAttribute("data-ev-duplicate");
        inner.style.removeProperty("visibility");
        inner.style.removeProperty("pointer-events");
        inner.removeAttribute("aria-hidden");
        var old = inner.getAttribute("data-ev-tabindex");
        inner.removeAttribute("data-ev-tabindex");
        if (old) inner.setAttribute("tabindex", old); else inner.removeAttribute("tabindex");
      }
    } catch (e) {}
  }
  window.addEventListener("resize", function () { syncEmbeddedExit(); });

  function tick() {
    syncEmbeddedExit();
    syncCabinets();
    syncFinder();
    syncRoom();
    orderLoungeFinder();
    if (openId) {
      var g = byId(openId);
      if (!allowed(g)) closeGame();
    }
  }
  setInterval(tick, 400);

  // Reapply immediately after any floor render, finder change or Kids Mode change.
  var syncQueued = false;
  function queueSync() {
    if (syncQueued) return;
    syncQueued = true;
    Promise.resolve().then(function () { syncQueued = false; tick(); });
  }
  function watch() {
    if (!document.body) return;
    new MutationObserver(function (records) {
      for (var i = 0; i < records.length; i++) {
        var r = records[i];
        var t = r.target.nodeType === 1 ? r.target : r.target.parentElement;
        if (!t) continue;
        if (t === document.body || t.closest("#arcadeRoot, #rcLayer")) { queueSync(); return; }
        for (var j = 0; j < r.addedNodes.length; j++) {
          var n = r.addedNodes[j];
          if (n.nodeType === 1 && (n.id === "arcadeRoot" || n.id === "rcLayer" || (n.querySelector && n.querySelector("#arcadeRoot, #rcLayer")))) { queueSync(); return; }
        }
      }
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    document.body.addEventListener("input", queueSync);
    queueSync();
  }
  if (document.body) watch();
  else document.addEventListener("DOMContentLoaded", watch);

  function ensureArcade(cb) {
    if (window.EV_ARCADE) { cb(); return; }
    var chain = Promise.resolve();
    ["arcade/arcade-art.js", "arcade/arcade-games.js", "arcade/arcade-more-games.js", "arcade/games-pack2.js", "arcade/games-plus.js", "arcade/games-plus-up.js", "arcade/games-plus-flag.js", "arcade/games-plus-flag2.js", "arcade/arcade.js"].forEach(function (src) {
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
    chain.then(cb).catch(function () { cb(); });
  }

  function openDirect() {
    var params = new URLSearchParams(location.search);
    var id = params.get("play");
    if (!id || !byId(id)) return;
    var start = function () {
      ensureArcade(function () {
        if (window.EV_ARCADE && window.EV_ARCADE.open) {
          try { window.EV_ARCADE.open({}); } catch (e) {}
        }
        openGame(id, { from: "arcade" });
      });
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
    else start();
  }

  function wireMore() {
    var b = document.getElementById("btnFreedoomMore");
    if (!b) return;
    b.addEventListener("click", function () {
      try { if (window.EV && window.EV.closeSheet) window.EV.closeSheet("moreSheet"); } catch (e) {}
      var sheet = document.getElementById("moreSheet");
      if (sheet) sheet.hidden = true;
      ensureArcade(function () {
        if (window.EV_ARCADE && window.EV_ARCADE.open) window.EV_ARCADE.open({ floor: "90s" });
        openGame("freedoom", { from: "arcade" });
      });
    });
  }
  wireMore();

  window.EV_READYMADE = {
    open: openGame,
    close: closeGame,
    sync: function () { tick(); },
    games: GAMES,
    floorRendered: function () {
      userScrolled = false;
      tick();
    },
    flags: { freedoomInKidsMode: function () { return EV_FREEDOOM_IN_KIDS_MODE; } }
  };
  openDirect();
})();
