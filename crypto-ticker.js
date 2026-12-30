/* EdgeVision: live cryptocurrency ticker for the 2020s Collector Lounge. */
(function () {
  "use strict";
  if (window.EV_CRYPTO_TICKER) return;

  var REFRESH_MS = 60000;
  var TIMEOUT_MS = 7000;
  var ROOM = "nft-2020s";

  function num(v) {
    if (typeof v !== "number" && !(typeof v === "string" && v.trim() !== "")) return null;
    var n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  var SOURCES = [
    {
      name: "CoinGecko",
      url: "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=20&page=1&sparkline=false&price_change_percentage=24h",
      parse: function (d) {
        return d.map(function (c) {
          return { id: c.id, symbol: c.symbol, name: c.name, price: num(c.current_price), change: num(c.price_change_percentage_24h), cap: num(c.market_cap) };
        });
      }
    },
    {
      name: "CoinPaprika",
      url: "https://api.coinpaprika.com/v1/tickers?quotes=USD&limit=20",
      parse: function (d) {
        return d.map(function (c) {
          var q = (c.quotes && c.quotes.USD) || {};
          return { id: c.id, symbol: c.symbol, name: c.name, price: num(q.price), change: num(q.percent_change_24h), cap: num(q.market_cap) };
        });
      }
    },
    {
      name: "CoinLore",
      url: "https://api.coinlore.net/api/tickers/?start=0&limit=20",
      parse: function (d) {
        return d.data.map(function (c) {
          return { id: c.id, symbol: c.symbol, name: c.name, price: num(c.price_usd), change: num(c.percent_change_24h), cap: num(c.market_cap_usd) };
        });
      }
    }
  ];
  function normalize(rows) {
    if (!Array.isArray(rows)) throw new Error("Invalid market data");
    var items = rows.map(function (c) {
      if (!c || typeof c.symbol !== "string" || !c.symbol.trim() ||
          c.price === null || c.price < 0 || c.change === null || c.cap === null || c.cap < 0) {
        throw new Error("Incomplete market data");
      }
      c.symbol = c.symbol.trim().toUpperCase();
      return c;
    });
    items.sort(function (a, b) { return b.cap - a.cap; });
    if (items.length < 20) throw new Error("Fewer than 20 cryptocurrencies");
    return items.slice(0, 20);
  }

  function money(p) {
    try {
      if (p > 0 && p < 0.01) {
        var digits = Math.min(20, Math.max(4, 2 - Math.floor(Math.log10(p)) + 1));
        var s = p.toFixed(digits).replace(/0+$/, "");
        return "$" + s;
      }
      var d = p >= 1000 ? 0 : 2;
      if (p > 0 && p < 2) d = 4;
      return p.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: d, maximumFractionDigits: d });
    } catch (e) {
      return "$" + String(p);
    }
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function init() {
    var stage = document.getElementById("stage");
    var img = document.getElementById("roomImg");
    if (!stage || !img) return;

    var style = el("style");
    style.id = "cryptoTickerStyles";
    style.textContent = [
      "#cryptoTickerLayer{position:absolute;inset:0;z-index:3;pointer-events:none;transform-origin:0 0;overflow:hidden;}",
      "#cryptoTicker{position:absolute;display:flex;align-items:stretch;overflow:hidden;box-sizing:border-box;pointer-events:none;user-select:none;-webkit-user-select:none;",
        "background:repeating-linear-gradient(90deg,rgba(255,255,255,.025) 0 1px,transparent 1px 3px),linear-gradient(180deg,#1c1d1e 0%,#090b0d 15%,#07090b 82%,#151617 100%);",
        "border:var(--ct-border,2px) solid #3b3834;border-radius:.16em;color:#f6f1e7;",
        "box-shadow:0 .18em .4em rgba(30,23,17,.48),0 .04em .08em rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.13),inset 0 -1px 0 rgba(0,0,0,.8);",
        "font-family:'Trebuchet MS','Segoe UI',Roboto,Arial,sans-serif;font-variant-numeric:tabular-nums;line-height:1;white-space:nowrap;}",
      "#cryptoTicker[hidden],#cryptoTickerLayer[hidden],body.kids-mode #cryptoTickerLayer{display:none!important;}",
      "#cryptoTicker .ct-brand{flex:none;display:flex;align-items:center;gap:.32em;padding:0 .5em;background:linear-gradient(180deg,#302d29,#1b1a18);border-right:1px solid #514a40;color:#f0c77e;}",
      "#cryptoTicker .ct-led{width:.3em;height:.3em;border-radius:50%;background:#ffcf70;box-shadow:0 0 .3em rgba(255,196,90,.8);}",
      "#cryptoTicker .ct-brand-text{display:flex;flex-direction:column;gap:.18em;text-align:center;}",
      "#cryptoTicker .ct-brand b{font-size:.62em;letter-spacing:.08em;}",
      "#cryptoTicker .ct-brand small{font-size:.43em;letter-spacing:.08em;color:#d3c6b1;}",
      "#cryptoTicker .ct-viewport{position:relative;flex:1;min-width:0;overflow:hidden;height:100%;}",
      "#cryptoTicker .ct-track{display:flex;align-items:center;width:max-content;height:100%;animation:ev-crypto-ticker-scroll var(--ct-duration,90s) linear infinite;will-change:transform;}",
      "#cryptoTicker .ct-group{display:flex;flex:none;align-items:center;height:100%;}",
      "#cryptoTicker .ct-coin{display:inline-flex;flex:none;align-items:center;gap:.38em;padding:0 .65em;box-sizing:border-box;border-right:1px solid rgba(255,255,255,.14);}",
      "#cryptoTicker .ct-symbol{font-weight:800;color:#f3c879;letter-spacing:.02em;text-shadow:0 0 .25em rgba(255,193,95,.3);}",
      "#cryptoTicker .ct-price{font-weight:600;color:#f7f5ef;text-shadow:0 0 .22em rgba(255,255,255,.18);}",
      "#cryptoTicker .ct-change{font-weight:700;}",
      "#cryptoTicker .ct-up{color:#45ed91;text-shadow:0 0 .25em rgba(69,237,145,.3);}",
      "#cryptoTicker .ct-down{color:#ff626b;text-shadow:0 0 .25em rgba(255,98,107,.28);}",
      "#cryptoTicker .ct-flat{color:#c8c8c8;}",
      "#cryptoTicker .ct-status{display:flex;align-items:center;justify-content:center;flex:1;color:#ded6ca;padding:0 .5em;}",
      "#cryptoTicker.ct-compact .ct-brand{padding:0 .3em;}",
      "#cryptoTicker.ct-compact .ct-brand b,#cryptoTicker.ct-compact .ct-led{display:none;}",
      "#cryptoTicker.ct-compact .ct-brand small{font-size:.62em;letter-spacing:0;color:#f0c77e;}",
      "#cryptoTicker.ct-compact .ct-coin{padding:0 .4em;gap:.27em;}",
      "#cryptoTickerLayer[hidden] .ct-track,#cryptoTicker[hidden] .ct-track{animation-play-state:paused;}",
      "@keyframes ev-crypto-ticker-scroll{from{transform:translate3d(0,0,0)}to{transform:translate3d(-50%,0,0)}}"
    ].join("");
    document.head.appendChild(style);

    var layer = el("div");
    layer.id = "cryptoTickerLayer";
    layer.hidden = true;
    var box = el("div");
    box.id = "cryptoTicker";
    box.hidden = true;
    box.setAttribute("role", "region");
    box.setAttribute("aria-label", "Top 20 cryptocurrencies by market cap: US dollar prices and 24-hour change");

    var brand = el("div", "ct-brand");
    brand.setAttribute("aria-hidden", "true");
    brand.appendChild(el("span", "ct-led"));
    var brandText = el("span", "ct-brand-text");
    brandText.appendChild(el("b", "", "TOP 20"));
    brandText.appendChild(el("small", "", "USD · 24H"));
    brand.appendChild(brandText);
    box.appendChild(brand);

    var viewport = el("div", "ct-viewport");
    var track = el("div", "ct-track");
    var groups = [el("div", "ct-group"), el("div", "ct-group")];
    groups[1].setAttribute("aria-hidden", "true");
    groups.forEach(function (g) { track.appendChild(g); });
    viewport.appendChild(track);
    box.appendChild(viewport);
    var status = el("div", "ct-status", "Crypto prices unavailable");
    status.hidden = true;
    box.appendChild(status);

    layer.appendChild(box);
    stage.insertBefore(layer, img.nextSibling);

    var active = false;
    var generation = 0;
    var timer = null;
    var controller = null;
    var cache = null;
    var lastLayout = "";
    var suspended = false;
    var arcade = null;

    function kidsNow() {
      return document.body.classList.contains("kids-mode") || !!(window.EV && window.EV.state().kidsMode);
    }

    function desired() {
      if (suspended || document.hidden || !window.EV) return false;
      var b = document.body.classList;
      if (!b.contains("room-" + ROOM) || b.contains("kids-mode") || b.contains("phone-remote-mode")) return false;
      if (b.contains("bg-clean") || b.contains("bg-green") || b.contains("bg-transparent")) return false;
      if (b.contains("tv-fullscreen") || b.contains("ev-chess-open")) return false;
      var fs = document.fullscreenElement || document.webkitFullscreenElement;
      if (fs && fs !== stage && !fs.contains(stage)) return false;
      if (arcade && !arcade.hidden) return false;
      var st = window.EV.state();
      if (!st || st.kidsMode || st.room !== ROOM) return false;
      var src = img.getAttribute("src") || "";
      return /(?:^|\/)room-2020s-nft\.webp(?:[?#]|$)/.test(src);
    }

    function setAnimation() {
      if (box.hidden || track.hidden || viewport.hidden) return;
      var g = groups[0];
      var width = g.offsetWidth;
      if (!width) return;
      var font = parseFloat(box.style.fontSize) || 16;
      var speed = Math.max(26, font * 3.1);
      var duration = width / speed;
      var prev = parseFloat(track.style.getPropertyValue("--ct-duration"));
      if (prev && Math.abs(prev - duration) / prev < 0.02) return;

      var progress = 0;
      try {
        var anim = track.getAnimations && track.getAnimations()[0];
        if (anim && prev) {
          var t = Number(anim.currentTime) || 0;
          progress = (t / (prev * 1000)) % 1;
        }
        track.style.setProperty("--ct-duration", duration.toFixed(2) + "s");
        if (anim && prev) anim.currentTime = progress * duration * 1000;
      } catch (e) {
        track.style.setProperty("--ct-duration", duration.toFixed(2) + "s");
      }
    }

    function position() {
      if (!active) return;
      var w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return;
      var tr = img.style.transform || "none";
      var key = [w, h, tr].join("|");
      if (key === lastLayout) return;
      lastLayout = key;
      layer.style.transform = tr;
      layer.style.transformOrigin = img.style.transformOrigin || "0 0";

      // Upper wall, between the two invisible corner hotspots and above the artwork.
      var compact = w < 560;
      var x = 216, y = compact ? 45 : 55;
      var bw = 848, bh = compact ? 72 : 59;
      var sx = w / 1280, sy = h / 720;
      box.style.left = (x * sx) + "px";
      box.style.top = (y * sy) + "px";
      box.style.width = (bw * sx) + "px";
      box.style.height = (bh * sy) + "px";
      box.style.fontSize = ((compact ? 43 : 29) * Math.min(sx, sy)) + "px";
      box.style.setProperty("--ct-border", Math.max(1, 3 * Math.min(sx, sy)) + "px");
      box.classList.toggle("ct-compact", compact);
      setAnimation();
    }

    function clearDisplay() {
      box.hidden = true;
      groups.forEach(function (g) { g.textContent = ""; });
      delete box.dataset.source;
      delete box.dataset.updated;
    }

    function render(data) {
      groups.forEach(function (g) {
        while (g.children.length > data.coins.length) g.removeChild(g.lastChild);
        data.coins.forEach(function (c, i) {
          var item = g.children[i];
          if (!item) {
            item = el("span", "ct-coin");
            item.appendChild(el("span", "ct-symbol"));
            item.appendChild(el("span", "ct-price"));
            item.appendChild(el("span", "ct-change"));
            g.appendChild(item);
          }
          var rounded = Number(c.change.toFixed(2));
          var dir = rounded > 0 ? "up" : rounded < 0 ? "down" : "flat";
          var change = (rounded > 0 ? "▲ +" : rounded < 0 ? "▼ " : "") + rounded.toFixed(2) + "%";
          item.dataset.symbol = c.symbol;
          item.children[0].textContent = c.symbol;
          item.children[1].textContent = money(c.price);
          item.children[2].textContent = change;
          item.children[2].className = "ct-change ct-" + dir;
        });
      });
      status.hidden = true;
      viewport.hidden = false;
      box.dataset.source = data.source;
      box.dataset.updated = new Date(data.time).toISOString();
      box.title = "Top 20 cryptocurrencies by market cap · USD and 24-hour change · " + data.source;
      box.hidden = false;
      setAnimation();
    }

    function unavailable() {
      clearDisplay();
      cache = null;
      viewport.hidden = true;
      status.hidden = false;
      box.dataset.source = "unavailable";
      box.title = "Live cryptocurrency prices are currently unavailable";
      box.hidden = false;
    }

    function current(gen) {
      return active && gen === generation;
    }

    function getJSON(url, ctl) {
      return new Promise(function (resolve, reject) {
        var done = false;
        var timeout = setTimeout(function () {
          fail(new Error("Market data timeout"));
          ctl.abort();
        }, TIMEOUT_MS);
        function finish(fn, value) {
          if (done) return;
          done = true;
          clearTimeout(timeout);
          fn(value);
        }
        function fail(e) { finish(reject, e); }
        ctl.signal.addEventListener("abort", function () { fail(new Error("Aborted")); }, { once: true });
        fetch(url, {
          method: "GET",
          mode: "cors",
          credentials: "omit",
          referrerPolicy: "no-referrer",
          cache: "no-store",
          signal: ctl.signal
        }).then(function (r) {
          if (!r.ok) throw new Error("HTTP " + r.status);
          return r.json();
        }).then(function (d) { finish(resolve, d); }, fail);
      });
    }

    function schedule(delay) {
      clearTimeout(timer);
      timer = null;
      if (!active) return;
      timer = setTimeout(function () {
        timer = null;
        sync();
        if (active) refresh();
      }, Math.max(0, delay));
    }

    async function refresh() {
      if (!active || controller) return;
      if (!desired()) { sync(); return; }
      var gen = generation;
      var started = Date.now();
      clearTimeout(timer);
      timer = null;

      for (var i = 0; i < SOURCES.length; i++) {
        var ctl = new AbortController();
        controller = ctl;
        try {
          var json = await getJSON(SOURCES[i].url, ctl);
          var coins = normalize(SOURCES[i].parse(json));
          if (!current(gen)) return;
          if (!desired()) { sync(); return; }
          controller = null;
          cache = { coins: coins, source: SOURCES[i].name, time: Date.now(), started: started };
          render(cache);
          schedule(Math.max(1000, REFRESH_MS - (Date.now() - started)));
          return;
        } catch (e) {
          if (!current(gen)) return;
          if (!desired()) { sync(); return; }
        }
      }
      if (!current(gen)) return;
      controller = null;
      unavailable();
      schedule(Math.max(1000, REFRESH_MS - (Date.now() - started)));
    }

    function stop() {
      active = false;
      generation++;
      clearTimeout(timer);
      timer = null;
      if (controller) {
        var old = controller;
        controller = null;
        old.abort();
      }
      layer.hidden = true;
      clearDisplay();
      lastLayout = "";
    }

    function sync() {
      if (window.EV && kidsNow()) cache = null;
      var want = desired();
      if (want && !active) {
        active = true;
        generation++;
        layer.hidden = false;
        lastLayout = "";
        position();
        var age = cache ? Date.now() - cache.started : Infinity;
        if (cache && age >= 0 && age < REFRESH_MS) {
          render(cache);
          schedule(REFRESH_MS - age);
        } else {
          cache = null;
          refresh();
        }
      } else if (!want && active) {
        stop();
      } else if (want) {
        position();
      }
    }

    var bodyObserver = new MutationObserver(function () {
      attachArcade();
      sync();
    });
    bodyObserver.observe(document.body, { attributes: true, attributeFilter: ["class"], childList: true });
    new MutationObserver(sync).observe(img, { attributes: true, attributeFilter: ["src", "style"] });
    if (window.ResizeObserver) new ResizeObserver(function () { if (active) position(); }).observe(stage);
    window.addEventListener("resize", function () { sync(); });

    var arcadeObserver = new MutationObserver(sync);
    function attachArcade() {
      var found = document.getElementById("arcadeRoot");
      if (found === arcade) return;
      arcadeObserver.disconnect();
      arcade = found;
      if (arcade) arcadeObserver.observe(arcade, { attributes: true, attributeFilter: ["hidden"] });
    }
    attachArcade();

    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("webkitfullscreenchange", sync);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("pagehide", function () { suspended = true; sync(); });
    window.addEventListener("pageshow", function () { suspended = false; sync(); });
    window.addEventListener("offline", function () {
      cache = null;
      if (!active) return;
      generation++;
      if (controller) {
        var old = controller;
        controller = null;
        old.abort();
      }
      unavailable();
      schedule(REFRESH_MS);
    });
    window.addEventListener("online", function () {
      sync();
      if (active && !controller) {
        clearTimeout(timer);
        timer = null;
        refresh();
      }
    });
    window.EV.onStateChange(sync);

    window.EV_CRYPTO_TICKER = {
      status: function () {
        return {
          active: active,
          source: box.dataset.source || null,
          updated: box.dataset.updated || null,
          refreshPending: timer !== null,
          requestPending: controller !== null
        };
      }
    };
    sync();
  }

  function wait() {
    if (window.EV && document.body) init();
    else setTimeout(wait, 60);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wait);
  else wait();
})();
