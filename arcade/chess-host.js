/* EdgeVision chess host: lazy iframe for the trimmed Edge5 Chess. */
(function () {
  "use strict";
  if (window.EV_CHESS) return;
  var overlay = null, frame = null, returnTo = null;

  function decadeNow(hint) {
    if (hint) return hint;
    try {
      if (window.EV && window.EV.currentDecade) return window.EV.currentDecade() || "90s";
    } catch (e) {}
    return "90s";
  }

  function tickets() {
    try {
      if (window.EV_ARCADE && window.EV_ARCADE.ensureState) {
        var st = window.EV_ARCADE.shared();
        return st ? st.tickets || 0 : 0;
      }
    } catch (e) {}
    return 0;
  }

  function award(kind, id, daily) {
    if (!window.EV_ARCADE) return 0;
    var st = window.EV_ARCADE.shared();
    if (!st) return 0;
    if (!st.chessAwards) st.chessAwards = {};
    var key = kind + ":" + id;
    if (st.chessAwards[key]) return 0;
    st.chessAwards[key] = Date.now();
    var n = kind === "puzzle" ? (daily ? 30 : 15) : 25;
    st.tickets = (st.tickets || 0) + n;
    st.lifetimeTickets = (st.lifetimeTickets || 0) + n;
    window.EV_ARCADE.saveShared();
    return n;
  }

  function sendTickets() {
    if (!frame || !frame.contentWindow) return;
    try { frame.contentWindow.postMessage({ source: "ev-host", type: "tickets", tickets: tickets() }, location.origin); } catch (e) {}
  }

  function closeChess() {
    if (overlay) overlay.hidden = true;
    if (frame) { frame.remove(); frame = null; }
    document.body.classList.remove("ev-chess-open");
    if (returnTo === "arcade" && window.EV_ARCADE && window.EV_ARCADE.open) {
      try { window.EV_ARCADE.open({}); } catch (e) {}
    }
    returnTo = null;
  }

  function openChess(opts) {
    if (window.EV_ARCADE && window.EV_ARCADE.ensureState) {
      window.EV_ARCADE.ensureState().then(function () { openChessNow(opts); });
      return;
    }
    openChessNow(opts);
  }
  function openChessNow(opts) {
    opts = opts || {};
    returnTo = opts.from || null;
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "evChessOverlay";
      overlay.setAttribute("role", "dialog");
      overlay.setAttribute("aria-label", "Chess");
      overlay.style.cssText = "position:fixed;inset:0;z-index:12000;background:#07040d;";
      document.body.appendChild(overlay);
    }
    overlay.hidden = false;
    overlay.innerHTML = "";
    var q = "ev=1&decade=" + encodeURIComponent(decadeNow(opts.decade));
    if (opts.daily) q += "&daily=1";
    if (opts.room) q += "&room=" + encodeURIComponent(opts.room) + (opts.host ? "&host=" + encodeURIComponent(opts.host) : "");
    frame = document.createElement("iframe");
    frame.id = "evChessFrame";
    frame.title = "Chess";
    frame.allow = "clipboard-write";
    frame.src = "chess/index.html?v=55&" + q + (opts.hash || "");
    frame.style.cssText = "border:0;width:100%;height:100%;display:block;background:#07040d;";
    overlay.appendChild(frame);
    document.body.classList.add("ev-chess-open");
    frame.addEventListener("load", sendTickets);
  }

  window.addEventListener("message", function (e) {
    if (e.origin !== location.origin || !e.data || e.data.source !== "ev-chess") return;
    if (e.data.type === "back") closeChess();
    if (e.data.type === "ready") sendTickets();
    if (e.data.type === "win") { award("win", e.data.id || String(Date.now()), false); sendTickets(); }
    if (e.data.type === "puzzle") { award("puzzle", e.data.id || String(Date.now()), !!e.data.daily); sendTickets(); }
  });

  function loadHost() {
    return Promise.resolve(window.EV_CHESS);
  }

  window.EV_CHESS = { open: openChess, close: closeChess, load: loadHost };

  function ensureArcade(cb) {
    if (window.EV_ARCADE) { window.EV_ARCADE.ensureState().then(cb); return; }
    if (window.EV && window.EV.openArcade) {
      // Load arcade scripts without necessarily showing? openArcade opens it.
    }
    var chain = Promise.resolve();
    ["arcade/arcade-art.js", "arcade/arcade-games.js", "arcade/arcade-more-games.js", "arcade/games-pack2.js", "arcade/games-plus.js", "arcade/games-plus-up.js", "arcade/games-plus-flag.js", "arcade/games-plus-flag2.js", "arcade/one-game.js", "arcade/pinball-host.js", "arcade/shooter-host.js", "arcade/arcade.js"].forEach(function (src) {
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
    chain.then(function () {
      if (window.EV_ARCADE && window.EV_ARCADE.ensureState) return window.EV_ARCADE.ensureState();
    }).then(cb).catch(function () { cb(); });
  }

  window.EV_CHESS.openFrom = function (opts) {
    ensureArcade(function () { openChess(opts || {}); });
  };

  // Room chessboard object.
  function placeBoard() {
    var stage = document.getElementById("stage");
    if (!stage) return;
    var b = document.getElementById("roomChess");
    if (!b) {
      b = document.createElement("button");
      b.type = "button";
      b.id = "roomChess";
      b.className = "room-chess";
      b.setAttribute("aria-label", "Play chess");
      b.innerHTML = '';
      b.addEventListener("click", function () { window.EV_CHESS.openFrom({ from: "room" }); });
      stage.appendChild(b);
    }
    var strip = document.getElementById("roomDeviceStrip");
    var zoomed = false; // chessboard always stays in its room spot
    if (zoomed) {
      if (b.parentNode !== strip) strip.appendChild(b);
      b.classList.add("in-strip");
    } else {
      if (b.parentNode !== stage) stage.appendChild(b);
      b.classList.remove("in-strip");
    }
    if (window.EV_PLACE_REAL) window.EV_PLACE_REAL();
  }
  setInterval(placeBoard, 700);
  window.addEventListener("resize", placeBoard);

  function addThing() {
    var list = document.getElementById("thingsList");
    if (!list || document.getElementById("thingsChess")) return;
    var b = document.createElement("button");
    b.type = "button";
    b.id = "thingsChess";
    b.textContent = "Chess";
    b.addEventListener("click", function () {
      var panel = document.getElementById("thingsPanel");
      if (panel) panel.hidden = true;
      window.EV_CHESS.openFrom({ from: "room" });
    });
    list.insertBefore(b, list.firstChild);
  }
  setInterval(addThing, 900);

  // Invite links: ?chess=1&room=...
  var params = new URLSearchParams(location.search);
  if (params.get("chess") === "1" || params.get("room")) {
    var start = function () {
      window.EV_CHESS.openFrom({ room: params.get("room") || "", host: params.get("host") || "", hash: location.hash || "" });
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
    else start();
  }
})();
