/* EdgeVision service worker: enables "Add to Home screen" / install on Android.
   Network first, falling back to the last cached copy of the app shell when offline.
   YouTube requests are never intercepted. */
var CACHE = "edgevision-shell-v59";
var SHELL = ["./analytics.js", "./privacy.html", "./", "./index.html", "./styles.css", "./app.js", "./features.js", "./fullscreen-remote.js", "./crypto-ticker.js", "./tips-core.js", "./tips-ui.js", "./tips.css", "./shop-core.js", "./shop-ui.js", "./shop.css", "./chess/vendor/peerjs.min.js", "./chess/vendor/qrcode.min.js", "./assets/decor/lava-lamp.webp", "./assets/decor/plant.webp", "./assets/decor/trophy.webp", "./assets/decor/vinyl-crate.webp", "./assets/decor/plasma-ball.webp", "./assets/decor/flip-clock.webp", "./channels.js", "./ads.js", "./ads/ads.json", "./manifest.webmanifest",
  "./assets/room-video-store.webp", "./assets/room-basement.webp",
  "./assets/room-1980s-living.webp", "./assets/room-2010s-living.webp",
  "./assets/room-1960s-mid-century-console.webp", "./assets/room-1970s-wood-paneled-shag.webp",
  "./assets/room-1970s-wood-paneled-console-2.webp", "./assets/room-1980s-pink-entertainment-center.webp",
  "./assets/room-1990s-wood-entertainment-center-1.webp", "./assets/room-1990s-wood-entertainment-center-2.webp",
  "./assets/room-2000s-flat-screen-media-console.webp", "./assets/room-2010s-modern-flat-screen.webp",
  "./assets/room-2020s-minimalist-oled.webp", "./assets/room-2050s-near-future-wall-display.webp",
  "./assets/room-2070s-immersive-wall-screen.webp",
  "./assets/icon-192.png", "./assets/icon-512.png", "./assets/icon-maskable-512.png", "./assets/apple-touch-icon.png",
  "./assets/arcade-1980s.webp", "./assets/arcade-1990s.webp", "./assets/arcade-2000s.webp",
  "./arcade/arcade.css", "./arcade/arcade-art.js", "./arcade/arcade-games.js", "./arcade/arcade-more-games.js", "./arcade/games-pack2.js", "./arcade/games-plus.js", "./arcade/games-plus-up.js", "./arcade/games-plus-flag.js", "./arcade/games-plus-flag2.js", "./arcade/one-game.js", "./arcade/pinball-host.js", "./arcade/shooter-host.js", "./arcade/one-game.css", "./arcade/arcade.js", "./arcade/room-console.js", "./arcade/credits.json", "./arcade/chess-host.js", "./arcade/chess-host.css", "./arcade/card-games.css", "./arcade/card-engine.js", "./arcade/card-games.js", "./arcade/table-games.css", "./arcade/table-engine.js", "./arcade/table-games.js", "./arcade/slot-games.css", "./arcade/slot-games.js",
  "./assets/objects/chess-00s.webp", "./assets/objects/chess-10s.webp", "./assets/objects/chess-20s.webp", "./assets/objects/chess-50s.webp", "./assets/objects/chess-60s.webp", "./assets/objects/chess-70f.webp", "./assets/objects/chess-70s.webp", "./assets/objects/chess-80s.webp", "./assets/objects/chess-90s.webp", "./assets/objects/console-00s.webp", "./assets/objects/console-10s.webp", "./assets/objects/console-20s.webp", "./assets/objects/console-50s.webp", "./assets/objects/console-60s.webp", "./assets/objects/console-70f.webp", "./assets/objects/console-70s.webp", "./assets/objects/console-80s.webp", "./assets/objects/console-90s.webp", "./assets/objects/radio-00s.webp", "./assets/objects/radio-10s.webp", "./assets/objects/radio-20s.webp", "./assets/objects/radio-50s.webp", "./assets/objects/radio-60s.webp", "./assets/objects/radio-70f.webp", "./assets/objects/radio-70s.webp", "./assets/objects/radio-80s.webp", "./assets/objects/radio-90s.webp", "./assets/objects/rooms/basement-chess.webp", "./assets/objects/rooms/basement-console.webp", "./assets/objects/rooms/basement-radio.webp", "./assets/objects/rooms/living00s-chess.webp", "./assets/objects/rooms/living00s-console.webp", "./assets/objects/rooms/living00s-radio.webp", "./assets/objects/rooms/living10flat-chess.webp", "./assets/objects/rooms/living10flat-console.webp", "./assets/objects/rooms/living10flat-radio.webp", "./assets/objects/rooms/living10s-chess.webp", "./assets/objects/rooms/living10s-console.webp", "./assets/objects/rooms/living10s-radio.webp", "./assets/objects/rooms/living20s-chess.webp", "./assets/objects/rooms/living20s-console.webp", "./assets/objects/rooms/living20s-radio.webp", "./assets/objects/rooms/living50s-chess.webp", "./assets/objects/rooms/living50s-console.webp", "./assets/objects/rooms/living50s-radio.webp", "./assets/objects/rooms/living60s-chess.webp", "./assets/objects/rooms/living60s-console.webp", "./assets/objects/rooms/living60s-radio.webp", "./assets/objects/rooms/living70a-chess.webp", "./assets/objects/rooms/living70a-console.webp", "./assets/objects/rooms/living70a-radio.webp", "./assets/objects/rooms/living70b-chess.webp", "./assets/objects/rooms/living70b-console.webp", "./assets/objects/rooms/living70b-radio.webp", "./assets/objects/rooms/living70f-chess.webp", "./assets/objects/rooms/living70f-console.webp", "./assets/objects/rooms/living70f-radio.webp", "./assets/objects/rooms/living80pink-chess.webp", "./assets/objects/rooms/living80pink-console.webp", "./assets/objects/rooms/living80pink-radio.webp", "./assets/objects/rooms/living80s-chess.webp", "./assets/objects/rooms/living80s-console.webp", "./assets/objects/rooms/living80s-radio.webp", "./assets/objects/rooms/living90a-chess.webp", "./assets/objects/rooms/living90a-console.webp", "./assets/objects/rooms/living90a-radio.webp", "./assets/objects/rooms/living90b-chess.webp", "./assets/objects/rooms/living90b-console.webp", "./assets/objects/rooms/living90b-radio.webp", "./assets/objects/rooms/store-chess.webp", "./assets/objects/rooms/store-console.webp", "./assets/objects/rooms/store-radio.webp", "./assets/room-oval-office.webp", "./assets/objects/rooms/oval-office-chess.webp", "./assets/objects/rooms/oval-office-console.webp", "./assets/objects/rooms/oval-office-radio.webp", "./assets/room-detective-office.webp", "./assets/objects/rooms/detective-office-chess.webp", "./assets/objects/rooms/detective-office-console.webp", "./assets/objects/rooms/detective-office-radio.webp", "./assets/room-area51-hangar.webp", "./assets/objects/rooms/area51-hangar-chess.webp", "./assets/objects/rooms/area51-hangar-console.webp", "./assets/objects/rooms/area51-hangar-radio.webp", "./assets/room-haunted-house.webp", "./assets/objects/rooms/haunted-house-chess.webp", "./assets/objects/rooms/haunted-house-console.webp", "./assets/objects/rooms/haunted-house-radio.webp", "./assets/room-reptile-room.webp", "./assets/objects/rooms/reptile-room-chess.webp", "./assets/objects/rooms/reptile-room-console.webp", "./assets/objects/rooms/reptile-room-radio.webp", "./assets/room-sports-bar.webp", "./assets/objects/rooms/sports-bar-chess.webp", "./assets/objects/rooms/sports-bar-console.webp", "./assets/objects/rooms/sports-bar-radio.webp", "./assets/room-movie-theater.webp", "./assets/objects/rooms/movie-theater-chess.webp", "./assets/objects/rooms/movie-theater-console.webp", "./assets/objects/rooms/movie-theater-radio.webp", "./assets/room-cozy-cabin.webp", "./assets/objects/rooms/cozy-cabin-chess.webp", "./assets/objects/rooms/cozy-cabin-console.webp", "./assets/objects/rooms/cozy-cabin-radio.webp", "./assets/room-treehouse.webp", "./assets/objects/rooms/treehouse-chess.webp", "./assets/objects/rooms/treehouse-console.webp", "./assets/objects/rooms/treehouse-radio.webp", "./assets/room-space-station.webp", "./assets/objects/rooms/space-station-chess.webp", "./assets/objects/rooms/space-station-console.webp", "./assets/objects/rooms/space-station-radio.webp", "./assets/room-concert-backstage.webp", "./assets/objects/rooms/concert-backstage-chess.webp", "./assets/objects/rooms/concert-backstage-console.webp", "./assets/objects/rooms/concert-backstage-radio.webp", "./assets/room-safari-lodge.webp", "./assets/objects/rooms/safari-lodge-chess.webp", "./assets/objects/rooms/safari-lodge-console.webp", "./assets/objects/rooms/safari-lodge-radio.webp", "./assets/room-2020s-nft.webp", "./assets/objects/rooms/nft-2020s-chess.webp", "./assets/objects/rooms/nft-2020s-console.webp", "./assets/objects/rooms/nft-2020s-radio.webp", "./assets/room-1950s-living.webp", "./assets/objects/rooms/living-1950s-chess.webp", "./assets/objects/rooms/living-1950s-console.webp", "./assets/objects/rooms/living-1950s-radio.webp", "./assets/room-cyberpunk.webp", "./assets/objects/rooms/cyberpunk-chess.webp", "./assets/objects/rooms/cyberpunk-console.webp", "./assets/objects/rooms/cyberpunk-radio.webp"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL.map(function (u) { return new Request(u, { cache: "reload" }); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;

  // Analytics requests must always go directly to the network.
  var analyticsHost = /(^|\.)(googletagmanager\.com|google-analytics\.com|analytics\.google\.com|clarity\.ms|doubleclick\.net)$/i;
  if (analyticsHost.test(url.hostname)) return;
  // Exclude an optional same-origin country lookup from offline caches.
  if (url.pathname === "/geo") return;
  // Never serve the main app as the privacy policy when offline.
  if (e.request.mode === "navigate" && url.pathname.endsWith("/privacy.html")) {
    e.respondWith(fetch(e.request, { cache: "no-cache", credentials: "same-origin" })
      .catch(function () {
        return caches.match("./privacy.html").then(function (hit) { return hit || Response.error(); });
      }));
    return;
  }
  var path = url.pathname;
  // Video files and range requests go straight to the network; caching partial (206) responses breaks playback and seeking.
  // Ready-made games, including Freedoom's large data, load only when opened and are not stored by the service worker.
  if (path.indexOf("/arcade/external/") >= 0 || path.indexOf("/arcade/pinball/vendor/") >= 0) return;
  if (/\.mp4$/i.test(path) || e.request.headers.has("range")) return;
  var revalidate = e.request.mode === "navigate" || path.endsWith("/") || /\.(html|js|css|json|webmanifest)$/i.test(path) ||
    (e.request.headers.get("accept") || "").indexOf("text/html") >= 0;
  var net;
  if (e.request.mode === "navigate") net = fetch(e.request.url, { cache: "no-cache", credentials: "same-origin" });
  else if (revalidate) net = fetch(e.request, { cache: "no-cache" });
  else net = fetch(e.request);
  e.respondWith(net.then(function (res) {
    if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, copy); }); }
    return res;
  }).catch(function () {
    return caches.match(e.request, { ignoreSearch: true }).then(function (hit) {
      return hit || (e.request.mode === "navigate" ? caches.match("./index.html") : Response.error());
    });
  }));
});
