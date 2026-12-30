/* EdgeVision ready-made games host (v51).
   Lazy iframe cabinets, following arcade/chess-host.js.
   These games are not in the arcade registry, so they stay out of tickets,
   the daily challenge and tournaments. */
(function () {
  "use strict";
  if (window.EV_READYMADE) return;

  /* Kids Mode switch for Freedoom. false hides Freedoom everywhere in Kids Mode,
     including direct links. Set to true only if the owner wants Freedoom in Kids Mode. */
  var EV_FREEDOOM_IN_KIDS_MODE = false;

  var GAMES = [
    { id: "freedoom", title: "Freedoom", floor: "90s", category: "action", kidsBlocked: true, src: "arcade/external/freedoom/index.html", color: "#8a3b2a", marquee: "linear-gradient(135deg,#e0a070,#6a2818)" },
    { id: "radius-raid", title: "Radius Raid", floor: "80s", category: "action", src: "arcade/external/radius-raid/index.html", color: "#2be8ff", marquee: "linear-gradient(135deg,#9af6ff,#146a88)" },
    { id: "norman", title: "Norman the Necromancer", floor: "90s", category: "action", src: "arcade/external/norman/index.html", color: "#b48cff", marquee: "linear-gradient(135deg,#dcc8ff,#5a3a88)" },
    { id: "2048", title: "2048", floor: "00s", category: "puzzles", src: "arcade/external/2048/index.html", color: "#edc22e", marquee: "linear-gradient(135deg,#f6e2a0,#b8860b)" },
    { id: "onoff", title: "ONOFF", floor: "00s", category: "action", src: "arcade/external/onoff/index.html", color: "#f2f2f2", marquee: "linear-gradient(135deg,#ffffff,#555555)" },
    { id: "hextris", title: "Hextris", floor: "00s", category: "puzzles", src: "arcade/external/hextris/index.html", color: "#e74c3c", marquee: "linear-gradient(135deg,#ffb0a8,#8e241c)" }
  ];

  var overlay = null, frame = null, returnTo = null, openId = null;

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

  function cabinetHtml(g) {
    return '<div class="cab-top" aria-hidden="true"></div>' +
      '<div class="cab-marquee"><span class="cab-marquee-art">' + g.title + '</span></div>' +
      '<div class="cab-bezel"><div class="cab-screen"><span class="cab-ext-art" aria-hidden="true">' + g.title + '</span><span class="cab-screen-glass" aria-hidden="true"></span></div></div>' +
      '<div class="cab-deck" aria-hidden="true"><span class="cab-stick"><i></i></span><span class="cab-btns"><span></span><span></span><span></span></span></div>' +
      '<div class="cab-coin-door" aria-hidden="true"><span class="cab-slot"></span><span class="cab-slot"></span></div>' +
      '<div class="cab-kick" aria-hidden="true"></div>' +
      '<div class="cab-side cab-side-l" aria-hidden="true"></div><div class="cab-side cab-side-r" aria-hidden="true"></div>';
  }

  function syncCabinets() {
    var row = document.getElementById("arcCabinetRow");
    if (!row) return;
    var floor = currentFloor();
    GAMES.forEach(function (g) {
      var existing = row.querySelector('[data-external="' + g.id + '"]');
      var show = allowed(g) && (floor === g.floor || floor === "owner");
      if (!show) { if (existing) existing.remove(); return; }
      if (existing) return;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "arc-cabinet";
      btn.setAttribute("data-game", g.id);
      btn.setAttribute("data-external", g.id);
      btn.setAttribute("aria-label", "Play " + g.title);
      btn.style.setProperty("--cab-color", g.color);
      btn.style.setProperty("--cab-glow", g.color + "55");
      btn.style.setProperty("--cab-marquee", g.marquee);
      btn.innerHTML = cabinetHtml(g);
      btn.addEventListener("click", function () { openGame(g.id, { from: "arcade" }); });
      row.appendChild(btn);
    });
  }

  function syncFinder() {
    var grids = document.querySelectorAll(".arc-grid");
    if (!grids.length) return;
    var grid = grids[grids.length - 1];
    var modal = grid.closest(".arc-modal, .arc-modal-body, [role=dialog]") || grid.parentNode;
    var search = modal && modal.querySelector ? modal.querySelector("input[type=search], input") : null;
    var q = search ? search.value.trim().toLowerCase() : "";
    var floorBtn = modal && modal.querySelector ? modal.querySelector(".arc-filter-row .arc-pill.active, [data-filter-floor].active") : null;
    GAMES.forEach(function (g) {
      var card = grid.querySelector('[data-external-card="' + g.id + '"]');
      var text = (g.title + " " + g.category + " " + g.floor).toLowerCase();
      var show = allowed(g) && (!q || text.indexOf(q) >= 0);
      if (!show) { if (card) card.remove(); return; }
      if (card) return;
      card = document.createElement("div");
      card.className = "arc-card";
      card.setAttribute("data-external-card", g.id);
      card.innerHTML = "<h3>" + g.title + "</h3><p>" + g.floor.toUpperCase() + " · " + g.category + "</p>";
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "arc-pill active";
      btn.textContent = "Walk Up & Play";
      btn.addEventListener("click", function () {
        var closer = document.querySelector(".arc-modal-close, .arc-close");
        if (closer) closer.click();
        openGame(g.id, { from: "arcade" });
      });
      card.appendChild(btn);
      grid.appendChild(card);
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
      b.innerHTML = '<span class="rc-pick-ico" aria-hidden="true">&#127918;</span><span class="rc-pick-name">' + g.title + "</span>";
      b.addEventListener("click", function () { openGame(g.id, { from: "room" }); });
      grid.appendChild(b);
    });
  }

  function closeGame() {
    if (overlay) overlay.hidden = true;
    if (frame) { frame.remove(); frame = null; }
    document.body.classList.remove("ev-external-open");
    openId = null;
    if (returnTo === "arcade" && window.EV_ARCADE && window.EV_ARCADE.open) {
      try { window.EV_ARCADE.open({}); } catch (e) {}
    }
    returnTo = null;
  }

  function openGame(id, opts) {
    var g = byId(id);
    if (!allowed(g)) return;
    opts = opts || {};
    returnTo = opts.from || "arcade";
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
    frame.src = g.src + "?v=51";
    frame.style.cssText = "border:0;width:100%;height:100%;display:block;background:#07040d;";
    overlay.appendChild(frame);
    document.body.classList.add("ev-external-open");
    frame.addEventListener("load", function () {
      try { frame.contentWindow.focus(); } catch (e) {}
    });
  }

  window.addEventListener("message", function (e) {
    if (e.origin !== location.origin || !e.data || e.data.source !== "ev-external") return;
    if (e.data.type === "back") closeGame();
  });

  function tick() {
    syncCabinets();
    syncFinder();
    syncRoom();
    if (openId) {
      var g = byId(openId);
      if (!allowed(g)) closeGame();
    }
  }
  setInterval(tick, 400);

  function ensureArcade(cb) {
    if (window.EV_ARCADE) { cb(); return; }
    var chain = Promise.resolve();
    ["arcade/arcade-art.js", "arcade/arcade-games.js", "arcade/arcade-more-games.js", "arcade/games-pack2.js", "arcade/games-plus.js", "arcade/games-plus-up.js", "arcade/games-plus-flag.js", "arcade/games-plus-flag2.js", "arcade/arcade.js"].forEach(function (src) {
      chain = chain.then(function () {
        return (function (src) {
          var ex = document.querySelector('script[src="' + src + '?v=51"]');
          if (ex) {
            if (ex.dataset.evLoaded === "1") return Promise.resolve();
            return new Promise(function (resolve, reject) {
              ex.addEventListener("load", function () { resolve(); });
              ex.addEventListener("error", reject);
            });
          }
          return new Promise(function (resolve, reject) {
            var sc = document.createElement("script");
            sc.src = src + "?v=51";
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

  window.EV_READYMADE = {
    open: openGame,
    close: closeGame,
    games: GAMES,
    flags: { freedoomInKidsMode: function () { return EV_FREEDOOM_IN_KIDS_MODE; } }
  };
  openDirect();
})();
