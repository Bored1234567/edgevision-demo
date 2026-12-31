/* EdgeVision visitor analytics. Copy to the site root beside index.html. */
(function () {
  "use strict";

  var CONFIG = {
    gaMeasurementId: "G-SC3LGRNL8D",       // GA4 measurement ID, for example "G-XXXXXXXXXX"
    clarityProjectId: "100x3gi3kjk",      // Microsoft Clarity project ID
    allowedHosts: ["edge5.io", "www.edge5.io"],
    localDebugParam: "ev_analytics_debug", // Localhost only: ?ev_analytics_debug=1
    countryEndpoint: "",       // Optional same-origin endpoint returning {"country":"US"}
    minWatchSeconds: 5,
    maxSearchLength: 60
  };

  if (window.EV_ANALYTICS) return;

  var KEY = "edgevision.analytics.choice.v1";
  var GA = String(CONFIG.gaMeasurementId || "").trim();
  var CL = String(CONFIG.clarityProjectId || "").trim();
  var CONSENT_COUNTRIES = (
    "AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE " +
    "IS LI NO GB CH " +
    // EU, EEA and UK territories
    "AX GF GP MQ RE YT MF BL PM NC PF WF TF GI JE GG IM GS IO SH FK PN BM KY VG AI TC MS GS"
  ).split(" ").filter(function (v, i, a) { return a.indexOf(v) === i; });
  var TERRITORY_ZONES = [
    "Atlantic/Azores", "Atlantic/Madeira", "Atlantic/Canary", "Atlantic/Reykjavik",
    "Atlantic/Faeroe", "Atlantic/Faroe", "Atlantic/St_Helena", "Atlantic/Stanley",
    "Atlantic/South_Georgia", "Arctic/Longyearbyen", "Africa/Ceuta",
    "America/Cayenne", "America/Guadeloupe", "America/Martinique", "America/Marigot",
    "America/St_Barthelemy", "America/Miquelon", "Indian/Reunion", "Indian/Mayotte",
    "Indian/Chagos", "Pacific/Noumea", "Pacific/Tahiti", "Pacific/Marquesas",
    "Pacific/Gambier", "Pacific/Wallis", "America/Bermuda", "Atlantic/Bermuda",
    "America/Cayman", "America/Tortola", "America/Anguilla", "America/Montserrat",
    "America/Grand_Turk", "America/Virgin"
  ];

  var EVENTS = {
    page_view: [],
    channel_view: ["channel_id", "channel_name", "channel_type", "watch_seconds"],
    room_select: ["room_id", "decade"],
    decade_select: ["decade"],
    guide_search: ["search_term", "search_source"],
    favorite_add: ["channel_id", "channel_name", "channel_type"],
    favorite_remove: ["channel_id", "channel_name", "channel_type"],
    movie_play: ["movie_id", "movie_title", "movie_genre", "resumed"],
    arcade_game_start: ["game_id", "game_source", "players"],
    arcade_game_end: ["game_id", "game_source", "players", "end_reason", "score"],
    chess_start: ["chess_mode"],
    watch_together: ["action"],
    phone_remote_pair: ["action"],
    picture_in_picture: ["action", "display_mode"],
    decoration_purchase: ["item_id", "item_source", "ticket_cost"],
    fullscreen_change: ["action", "display_mode"],
    shop_view: ["source"],
    shop_purchase: ["item_id", "currency", "usd"],
    share_click: ["share_type", "channel_id"]
  };

  var host = location.hostname.toLowerCase();
  var local = host === "localhost" || host === "127.0.0.1" || host === "[::1]";
  var debug = false;
  try { debug = local && new URLSearchParams(location.search).get(CONFIG.localDebugParam) === "1"; } catch (e) {}
  var topLevel = true;
  try { topLevel = window.top === window; } catch (e) { topLevel = false; }
  var hostAllowed = topLevel && (CONFIG.allowedHosts.indexOf(host) !== -1 || debug);

  var provider = null;
  var active = false;
  var gaLoaded = false, clLoaded = false, gaConsentRevoked = false;
  var gtag = null;
  var choice = "";
  var memoryOnly = false;
  var memoryUnsaved = false;
  var region = null;
  var regionPending = false;
  var pageViewSent = false;
  var lastTick = now();
  var view = null;
  var syncing = false;
  var banner = null;
  var searchTimer = null;
  var searchPending = null;
  var lastSearch = {};
  var games = {};
  var clarityGuardTimers = [];

  function now() {
    return window.performance && typeof performance.now === "function" ? performance.now() : Date.now();
  }
  function safe(fn) {
    return function () {
      try { return fn.apply(this, arguments); }
      catch (e) { return false; }
    };
  }
  function gpc() { return navigator.globalPrivacyControl === true || window.globalPrivacyControl === true; }

  function readChoice() {
    if (memoryUnsaved) return choice;
    var value = null;
    try {
      value = localStorage.getItem(KEY);
    } catch (e) {
      value = null;
    }
    if (value !== "granted" && value !== "denied") {
      try {
        var m = document.cookie.match(/(?:^|;\s*)ev_analytics_choice=(granted|denied)(?:;|$)/);
        if (m) value = m[1];
      } catch (e) {}
    }
    if (value === "granted" || value === "denied") return value;
    return memoryOnly ? choice : "";
  }

  function writeChoice(value) {
    choice = value;
    var saved = false;
    try { localStorage.setItem(KEY, value); saved = localStorage.getItem(KEY) === value; } catch (e) {}
    try {
      document.cookie = "ev_analytics_choice=" + value + "; Max-Age=31536000; Path=/; SameSite=Lax" +
        (location.protocol === "https:" ? "; Secure" : "");
    } catch (e) {}
    memoryOnly = !saved;
    var cookieSaved = false;
    try { cookieSaved = document.cookie.indexOf("ev_analytics_choice=" + value) !== -1; } catch (e) {}
    if (!saved && !cookieSaved) memoryUnsaved = true;
  }

  function timeZone() {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; }
    catch (e) { return ""; }
  }
  function zoneRequiresConsent(tz) {
    if (!tz) return true;
    if (/^Europe\//i.test(tz)) return true;
    if (TERRITORY_ZONES.indexOf(tz) !== -1) return true;
    if (/^(UTC|UCT|GMT|GMT0|GMT[+-]0|Greenwich|Universal|Zulu|CET|CEST|EET|WET|MET|Factory|Etc\/.*|GB|GB-Eire|Eire|Portugal|Poland|W-SU)$/i.test(tz)) return true;
    // Unrecognized generic zones are treated conservatively.
    if (!/^(Africa|America|Antarctica|Arctic|Asia|Atlantic|Australia|Indian|Pacific|US|Canada|Mexico|Brazil|Japan|NZ|Australia)\/[^/]+(?:\/[^/]+)?$/.test(tz) &&
        !/^(US|Canada)$/.test(tz)) return true;
    return false;
  }
  function classify(country) {
    var c = String(country || "").trim().toUpperCase();
    if (c === "UK") c = "GB";
    var tz = timeZone();
    var tzConsent = zoneRequiresConsent(tz);
    if (/^[A-Z]{2}$/.test(c) && c !== "XX" && c !== "T1" && c !== "ZZ") {
      return {
        country: c,
        source: "country",
        // If the reliable country and the time zone disagree, stay conservative.
        requiresConsent: CONSENT_COUNTRIES.indexOf(c) !== -1 || tzConsent
      };
    }
    return { country: "", source: "timezone", requiresConsent: tzConsent };
  }
  function resolveRegion() {
    if (region || regionPending) return;
    var meta = document.querySelector('meta[name="edgevision-country"]');
    var country = meta && meta.getAttribute("content");
    if (country) { region = classify(country); return; }
    if (!CONFIG.countryEndpoint) { region = classify(""); return; }
    var url;
    try { url = new URL(CONFIG.countryEndpoint, location.href); } catch (e) { region = classify(""); return; }
    if (url.origin !== location.origin) { region = classify(""); return; }
    regionPending = true;
    var done = false;
    var controller = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () {
      if (controller) controller.abort();
      finish("");
    }, 2500);
    function finish(c) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      regionPending = false;
      region = classify(c);
      sync();
    }
    try {
      fetch(url.href, { credentials: "omit", cache: "no-store", redirect: "error", signal: controller ? controller.signal : undefined })
        .then(function (r) { if (!r.ok) throw new Error("country"); return r.json(); })
        .then(function (d) { finish(d && d.country); })
        .catch(function () { finish(""); });
    } catch (e) { finish(""); }
  }

  function channels() { return window.EDGEVISION_CHANNELS || []; }
  function builtin(id) {
    if (typeof id !== "string") return null;
    var aliases = window.EDGEVISION_CHANNEL_ALIASES || {};
    var rid = Object.prototype.hasOwnProperty.call(aliases, id) ? aliases[id] : id;
    var list = channels();
    for (var i = 0; i < list.length; i++) if (list[i].id === rid) return list[i];
    return null;
  }
  function childLabel(s) {
    return /\b(kids?|kid['’]?s|children|children['’]?s|childrens|cartoons?|toons?|preschool|toddlers?)\b/i.test(String(s || ""));
  }
  function isKidsChannel(ch) {
    if (!ch) return false;
    if (typeof ch === "string") ch = builtin(ch) || ch;
    if (typeof ch !== "object") return false;
    var base = ch.custom ? null : builtin(ch.id);
    var list = base && base !== ch ? [ch, base] : [ch];
    return list.some(function (c) {
      var category = [c.type, c.cat, c.category].map(function (x) { return String(x || "").toLowerCase(); });
      if (category.some(function (x) { return /^(kids?|kid|kids\s*&\s*cartoons|cartoons?|children|child|toons?|preschool|animation)$/.test(x); })) return true;
      if (childLabel(c.name)) return true;
      if (!c.custom && /\bfor (kids|children)\b/i.test(String(c.desc || ""))) return true;
      if (!c.custom && c.id === "b35" && /snoopy/i.test(String(c.name || ""))) return true;
      return false;
    });
  }
  function isKidsMovie(m) {
    if (!m) return false;
    if (typeof m !== "object") {
      var movies = window.EDGEVISION_MOVIES || [];
      for (var i = 0; i < movies.length; i++) if (movies[i].id === m) { m = movies[i]; break; }
      if (typeof m !== "object") return false;
    }
    return /^(kids?|children|cartoons?)$/i.test(String(m.genre || "")) || childLabel(m.title) || m.kids === true;
  }
  function context() {
    if (!provider) return null;
    try {
      var c = provider();
      return c || null;
    } catch (e) { return null; }
  }
  function childContext(c) {
    if (!c) return true;
    if (c.kidsMode || c.remote || (document.body && document.body.classList.contains("kids-mode"))) return true;
    if (c.movie) return isKidsMovie(c.movie);
    if (!c.channel) return true;
    return isKidsChannel(c.channel);
  }

  function normalized(s) {
    var v = String(s == null ? "" : s);
    try { v = v.normalize("NFKC"); } catch (e) {}
    return v.replace(/[\u200B-\u200D\u2060\uFEFF]/g, "");
  }
  function hasPersonalData(value) {
    var s = normalized(value);
    if (/[@＠﹫]/.test(s)) return true;
    if (/\S+\s*(?:\[at\]|\(at\)|\{at\}|\sat\s)\s*\S+\s*(?:\[dot\]|\(dot\)|\sdot\s|\.)\s*\S+/i.test(s)) return true;
    if (/(?:https?:\/\/|www\.)/i.test(s)) return true;
    // Sequences of digits separated by common phone punctuation.
    var unicodeDigits = s.replace(/\p{Nd}/gu, function (d) { return /[0-9]/.test(d) ? d : "0"; });
    var groups = unicodeDigits.match(/\+?\d(?:[\d\s().\/_\-–—]*\d)?/g) || [];
    for (var i = 0; i < groups.length; i++) {
      var g = groups[i];
      var digits = g.replace(/\D/g, "");
      // A range of two years, such as 2014-2019, is a normal guide search.
      if (/^(?:19|20)\d{2}\s*[-–—]\s*(?:19|20)\d{2}$/.test(g)) continue;
      if (digits.length >= 7) return true;
    }
    return false;
  }
  function cleanSearch(value) {
    if (typeof value !== "string") return null;
    var s = normalized(value).replace(/[\u0000-\u001F\u007F]/g, " ").trim();
    if (!s || hasPersonalData(s)) return null;
    s = s.replace(/\s+/g, " ");
    return Array.from(s).slice(0, CONFIG.maxSearchLength).join("").trim() || null;
  }

  function channelParams(ch) {
    if (!ch) return null;
    if (typeof ch === "string") ch = builtin(ch) || { id: ch, custom: true };
    if (isKidsChannel(ch)) return null;
    var base = !ch.custom && builtin(ch.id);
    if (!base) return { channel_type: "mine" };
    return { channel_id: base.id, channel_name: String(base.name || ""), channel_type: String(base.type || "more") };
  }
  function roomParams(r, decade) {
    return { room_id: r && !r.custom ? String(r.id) : "custom", decade: String(decade || (r && r.decade) || "") };
  }
  function movieParams(m, resumed) {
    if (!m || isKidsMovie(m)) return null;
    return { movie_id: String(m.id || ""), movie_title: String(m.title || ""), movie_genre: String(m.genre || ""), resumed: !!resumed };
  }

  // Solana addresses and signatures are long base58 strings; payment links use the solana: scheme.
  var BASE58_RUN = /[1-9A-HJ-NP-Za-km-z]{32,}/;
  var PAY_SCHEME = /(?:^|[^a-z])(solana|phantom|solflare|wc):/i;
  function sensitiveValue(v) {
    if (typeof v !== "string") return false;
    var s = normalized(v);
    try { s = decodeURIComponent(s); } catch (e) {}
    return BASE58_RUN.test(s) || PAY_SCHEME.test(s) || /solana%3a/i.test(String(v));
  }
  function scrubParams(obj) {
    if (!obj || typeof obj !== "object") return obj;
    Object.keys(obj).forEach(function (k) {
      if (sensitiveValue(k) || sensitiveValue(obj[k])) delete obj[k];
    });
    return obj;
  }
  function cleanPage() {
    return location.origin + location.pathname;
  }
  function cleanReferrer() {
    try {
      if (!document.referrer) return "";
      var u = new URL(document.referrer);
      return /^https?:$/.test(u.protocol) ? u.origin + "/" : "";
    } catch (e) { return ""; }
  }
  function privateUrl() {
    // Clarity records the browser URL itself. Do not let it record arbitrary URL data,
    // including sharing links and Watch Together or phone remote codes.
    try {
      if (location.hash && location.hash !== "#") return true;
      // A harmless ?v= cache buster (shared links use it) does not make the URL private.
      return Array.from(new URLSearchParams(location.search).keys()).some(function (k) {
        return k !== CONFIG.localDebugParam && k !== "v";
      });
    } catch (e) { return true; }
  }

  function consentState(analytics) {
    return {
      analytics_storage: analytics ? "granted" : "denied",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied"
    };
  }
  function withRegion(obj, regions) {
    var o = Object.assign({}, obj);
    o.region = regions.slice();
    return o;
  }
  function loadScript(src, onload) {
    var s = document.createElement("script");
    s.async = true;
    s.src = src;
    s.referrerPolicy = "origin";
    s.setAttribute("data-ev-analytics", "1");
    if (onload) s.addEventListener("load", safe(onload));
    document.head.appendChild(s);
  }
  function clarityCall() {
    try {
      if (typeof window.clarity === "function") return window.clarity.apply(window, arguments);
    } catch (e) {}
  }
  function clarityConsent(granted) {
    clarityCall("consentv2", { ad_Storage: "denied", analytics_Storage: granted ? "granted" : "denied" });
  }

  var MASK_SELECTORS = [
    "#kidsPinSheet", "#mineSheet", "#shareSheet", "#watchSheet", "#remoteSheet",
    "#phoneRemoteOverlay", "#decorSheet", "#streamerSheet", "#settingsSheet",
    "#roomsSheet", "#guideSheet", "#favSheet", "#incomingSheet", "#evChessOverlay",
    // Supporter tip panel: QR code, wallet link and restore signature field.
    "#supportSheet", "#supQr", "#supOpen", "#supRestoreSig", "#fsRemote", ".room-card", "#guideSearch", "#nowCh", "#nowCall", "#nowName", "#nowTitle", "#toast", "input", "textarea"
  ];
  var maskObserver = null;
  function maskPrivateContent() {
    try {
      if (!maskObserver && window.MutationObserver) {
        maskObserver = new MutationObserver(function (records) {
          function apply(el) {
            if (!el || el.nodeType !== 1) return;
            if (el.matches(selector)) {
              el.removeAttribute("data-clarity-unmask");
              el.setAttribute("data-clarity-mask", "true");
            }
            Array.prototype.forEach.call(el.querySelectorAll(selector), function (child) {
              child.removeAttribute("data-clarity-unmask");
              child.setAttribute("data-clarity-mask", "true");
            });
          }
          var selector = MASK_SELECTORS.join(",");
          records.forEach(function (r) { Array.prototype.forEach.call(r.addedNodes, apply); });
        });
        maskObserver.observe(document.documentElement, { childList: true, subtree: true });
      }
      maskExisting();
    } catch (e) {}
  }
  function maskExisting() {
    try {
      Array.prototype.forEach.call(document.querySelectorAll(MASK_SELECTORS.join(",")), function (el) {
        el.removeAttribute("data-clarity-unmask");
        el.setAttribute("data-clarity-mask", "true");
      });
    } catch (e) {}
  }

  function deleteCookies(kind) {
    try {
      document.cookie.split(";").forEach(function (part) {
        var name = part.split("=")[0].trim();
        var match = (!kind || kind === "ga") && /^(_ga$|_ga_|_gid$|_gat)/.test(name);
        if ((!kind || kind === "clarity") && /^(_clck$|_clsk$|CLID$|ANONCHK$|MR$|MUID$|SM$)/.test(name)) match = true;
        if (!match) return;
        var domains = [""];
        var pieces = host.split(".");
        for (var i = 0; i < pieces.length - 1; i++) domains.push(pieces.slice(i).join("."));
        domains.forEach(function (d) {
          var base = name + "=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/; SameSite=Lax";
          document.cookie = base + (d ? "; Domain=" + d : "");
        });
      });
    } catch (e) {}
  }

  function startGA() {
    window["ga-disable-" + GA] = false;
    if (gaLoaded) {
      if (gaConsentRevoked) {
        // Restore the original defaults without overriding Google's IP-based regional defaults
        // unless the visitor explicitly granted consent.
        if (choice === "granted" || !region.requiresConsent) gtag("consent", "update", consentState(true));
        gaConsentRevoked = false;
      }
      return;
    }
    window.dataLayer = window.dataLayer || [];
    gtag = function () { window.dataLayer.push(arguments); };
    if (!window.gtag) window.gtag = gtag;
    // Google applies these regional defaults using the visitor's IP address.
    gtag("consent", "default", withRegion(consentState(false), CONSENT_COUNTRIES));
    gtag("consent", "default", withRegion(consentState(true), ["US"]));
    gtag("consent", "default", consentState(!region.requiresConsent));
    if (choice === "granted") gtag("consent", "update", consentState(true));
    gtag("set", "ads_data_redaction", true);
    gtag("set", "url_passthrough", false);
    gtag("set", {
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      page_location: cleanPage(),
      page_referrer: cleanReferrer(),
      page_title: "EdgeVision"
    });
    gtag("js", new Date());
    // The Google tag sends one initial page_view itself when configured.
    // Use that one and don't also send a manual page_view to GA4.
    gtag("config", GA, {
      send_page_view: true,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      ads_data_redaction: true,
      page_location: cleanPage(),
      page_referrer: cleanReferrer(),
      page_title: "EdgeVision"
    });
    gaLoaded = true;
    loadScript("https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(GA));
  }

  // When Clarity denies consent, some versions restart a cookieless session.
  // Cancel only the restart timer that Clarity schedules synchronously during shutdown.
  function withoutClarityRestart(fn) {
    var original = window.setTimeout;
    window.setTimeout = function (callback, delay) {
      var args = Array.prototype.slice.call(arguments, 2);
      return original.call(window, function () {
        if (!active || !clarityAllowed()) {
          stopClarityNow();
          return;
        }
        if (typeof callback === "function") callback.apply(window, args);
      }, delay);
    };
    try { fn(); }
    finally { window.setTimeout = original; }
  }
  function stopClarityNow() {
    if (!clLoaded || typeof window.clarity !== "function") return;
    // Discard queued events that have not reached Clarity.
    if (Array.isArray(window.clarity.q)) window.clarity.q.length = 0;
    clarityCall("stop");
  }
  function clarityAllowed() {
    return !!(CL && active && !privateUrl());
  }
  var clActive = false;
  function startClarity() {
    if (!CL || privateUrl() || clActive) return;
    maskPrivateContent();
    clarityGuardTimers.forEach(clearTimeout);
    clarityGuardTimers = [];
    clActive = true;
    if (clLoaded) {
      clarityCall("start");
      clarityConsent(true);
      return;
    }
    window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
    clarityConsent(true);
    clLoaded = true;
    loadScript("https://www.clarity.ms/tag/" + encodeURIComponent(CL), function () {
      if (!active || !clarityAllowed()) enforceClarityStop();
    });
  }
  function enforceClarityStop() {
    if (active && clActive) return;
    stopClarityNow();
    if (choice === "denied" || gpc()) deleteCookies("clarity");
  }
  function stopClarity(withdraw) {
    if (!clLoaded) return;
    var was = clActive;
    clActive = false;
    if (!was) { enforceClarityStop(); return; }
    withoutClarityRestart(function () {
      if (window.clarity && Array.isArray(window.clarity.q)) window.clarity.q.length = 0;
      clarityConsent(false);
      clarityCall("stop");
    });
    if (withdraw) deleteCookies("clarity");
    clarityGuardTimers.forEach(clearTimeout);
    clarityGuardTimers = [100, 300, 600, 1200, 2500].map(function (ms) {
      return setTimeout(safe(enforceClarityStop), ms);
    });
  }

  // Final guard against requests made by a tracker after it was disabled,
  // including a tracker whose script finishes loading later.
  var networkGuardInstalled = false;
  function requestUrl(input) {
    try {
      var raw = typeof input === "string" ? input : (input && (input.url || input.href)) || String(input);
      return new URL(raw, location.href);
    } catch (e) { return null; }
  }
  function blockedRequest(input) {
    var u = requestUrl(input);
    if (!u || u.origin === location.origin) return false;
    var h = u.hostname.toLowerCase();
    function suffix(d) { return h === d || h.endsWith("." + d); }
    if (suffix("clarity.ms") || suffix("clarity.microsoft.com")) return !active || !clarityAllowed();
    if (suffix("google-analytics.com") || suffix("analytics.google.com")) return !active;
    if (suffix("googletagmanager.com") && gaLoaded) return !active;
    if (suffix("doubleclick.net") && (gaLoaded || clLoaded) && /\/(pagead|ccm|gampad)\//.test(u.pathname)) {
      // EdgeVision analytics does not use advertising measurement.
      return !active;
    }
    return false;
  }
  function installNetworkGuard() {
    if (networkGuardInstalled) return;
    networkGuardInstalled = true;
    try {
      if (navigator.sendBeacon) {
        var beacon = navigator.sendBeacon;
        navigator.sendBeacon = function (url, data) {
          if (blockedRequest(url)) return false;
          if (analyticsRequest(url) && sensitivePayload(url, data)) return true;
          return beacon.apply(this, arguments);
        };
      }
    } catch (e) {}
    try {
      if (window.fetch) {
        var originalFetch = window.fetch;
        window.fetch = function (input, init) {
          if (blockedRequest(input)) return Promise.resolve(new Response(null, { status: 204 }));
          if (analyticsRequest(input) && sensitivePayload(input, init && init.body)) return Promise.resolve(new Response(null, { status: 204 }));
          return originalFetch.apply(this, arguments);
        };
      }
    } catch (e) {}
    try {
      var xhr = window.XMLHttpRequest && window.XMLHttpRequest.prototype;
      if (xhr) {
        var open = xhr.open, send = xhr.send;
        var urls = new WeakMap();
        xhr.open = function (method, url) {
          urls.set(this, url);
          return open.apply(this, arguments);
        };
        xhr.send = function () {
          if (urls.has(this) && analyticsRequest(urls.get(this)) && sensitivePayload(urls.get(this), arguments[0])) {
            return;
          }
          if (urls.has(this) && blockedRequest(urls.get(this))) {
            try { this.abort(); } catch (e) {}
            return;
          }
          return send.apply(this, arguments);
        };
      }
    } catch (e) {}
  }

  function requestUrlString(input) {
    try {
      if (!input) return "";
      if (typeof input === "string") return input;
      if (typeof URL !== "undefined" && input instanceof URL) return input.href;
      return String(input.url || input);
    } catch (e) { return ""; }
  }
  function analyticsRequest(input) {
    try { return /(^|\/\/|\.)(google-analytics\.com|analytics\.google\.com|googletagmanager\.com|clarity\.ms)\//i.test(requestUrlString(input)); }
    catch (e) { return false; }
  }
  // Drop any analytics request whose URL or body carries a wallet address, signature or payment link.
  function sensitivePayload(input, body) {
    try {
      if (sensitiveValue(requestUrlString(input))) return true;
      if (typeof body === "string") return sensitiveValue(body);
      if (body && typeof URLSearchParams !== "undefined" && body instanceof URLSearchParams) return sensitiveValue(body.toString());
      if (body && typeof Blob !== "undefined" && body instanceof Blob && typeof body.text === "function") {
        // Blob bodies are checked asynchronously elsewhere; GA sends strings.
        return false;
      }
    } catch (e) {}
    return false;
  }

  // Keep the Solana Pay wallet link's href out of automatic link-click tracking.
  // The href is removed before the click is dispatched and restored right after, then the wallet is opened.
  function guardWalletLink(e) {
    try {
      var t = e.target;
      var a = t && t.closest ? t.closest("#supOpen") : null;
      if (!a) return;
      if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return;
      var href = a.getAttribute("href");
      if ((!href || href === "#") && a.__evPayHref) href = a.__evPayHref;
      if (!href || href === "#") return;
      a.__evPayHref = href;
      a.removeAttribute("href");
      var navigate = (e.type === "click" || e.type === "keydown") && href.indexOf("solana:") === 0;
      if (navigate) e.preventDefault();
      clearTimeout(a.__evPayTimer);
      a.__evPayTimer = setTimeout(function () {
        if (!a.getAttribute("href")) a.setAttribute("href", href);
        a.__evPayHref = null;
        if (navigate) window.location.href = href;
      }, 0);
    } catch (err) {}
  }
  ["pointerdown", "mousedown", "touchstart", "click", "auxclick", "keydown", "contextmenu"].forEach(function (type) {
    window.addEventListener(type, guardWalletLink, true);
  });

  function sanitizeEvent(name, params) {
    if (!Object.prototype.hasOwnProperty.call(EVENTS, name)) return null;
    var p = params && typeof params === "object" ? params : {};
    var out = {};
    if (name === "channel_view" || name === "favorite_add" || name === "favorite_remove") {
      if (p.channel_id != null) {
        var b = builtin(String(p.channel_id));
        if (!b) {
          // Never forward user-created channel identifiers or names.
          if (p.channel_type !== "mine") return null;
          if (childLabel(p.channel_name)) return null;
        } else {
          if (isKidsChannel(b)) return null;
          out.channel_id = b.id;
          out.channel_name = String(b.name || "");
          out.channel_type = String(b.type || "more");
        }
      }
      var type = String(p.channel_type || "");
      if (/^(kids?|cartoons?|children|toons?)$/i.test(type)) return null;
      if (childLabel(p.channel_name) && !out.channel_id) return null;
      if (!out.channel_id) out.channel_type = "mine";
      if (p.channel_id == null && p.channel_type !== "mine") return null;
    }
    if (name === "guide_search") {
      if (childLabel(p.search_term)) return null;
      var q = cleanSearch(p.search_term);
      if (!q) return null;
      out.search_term = q;
    }
    if (name === "movie_play") {
      var movies = window.EDGEVISION_MOVIES || [];
      var m = movies.filter(function (x) { return x.id === p.movie_id; })[0];
      if (!m || isKidsMovie(m) || isKidsMovie({ title: p.movie_title, genre: p.movie_genre })) return null;
    }
    EVENTS[name].forEach(function (k) {
      if (Object.prototype.hasOwnProperty.call(out, k)) return;
      if ((name === "channel_view" || name === "favorite_add" || name === "favorite_remove") &&
          (k === "channel_id" || k === "channel_name" || k === "channel_type")) return;
      if (!Object.prototype.hasOwnProperty.call(p, k)) return;
      var v = p[k];
      if (typeof v === "number") {
        if (isFinite(v)) out[k] = Math.max(0, Math.round(v * 10) / 10);
      } else if (typeof v === "boolean") {
        out[k] = v;
      } else if (typeof v === "string") {
        v = normalized(v).trim();
        // Built-in IDs and titles are public catalog data. Other text is screened for contact data.
        var catalog = bCatalog(k);
        if (!catalog && hasPersonalData(v)) return;
        out[k] = Array.from(v).slice(0, 100).join("");
      }
    });
    if (name === "movie_play") {
      var movie = (window.EDGEVISION_MOVIES || []).filter(function (x) { return x.id === p.movie_id; })[0];
      out.movie_id = String(movie.id);
      out.movie_title = Array.from(String(movie.title || "")).slice(0, 100).join("");
      out.movie_genre = String(movie.genre || "");
    }
    if (name === "room_select" && out.room_id && out.room_id !== "custom") {
      var known = (window.EDGEVISION_ROOMS || []).some(function (r) { return r.id === out.room_id && !r.custom; });
      if (!known) out.room_id = "custom";
    }
    if (name === "channel_view") {
      if (typeof out.watch_seconds !== "number" || out.watch_seconds < CONFIG.minWatchSeconds) return null;
    }
    return out;
  }
  function bCatalog(k) {
    return k === "movie_id" || k === "movie_title" || k === "channel_id" || k === "channel_name";
  }

  function emit(name, clean) {
    var sent = false;
    if (name === "page_view" && GA && gaLoaded && !window["ga-disable-" + GA]) {
      sent = true; // GA4's initial page_view comes from gtag("config", ...).
    } else if (GA && gaLoaded && !window["ga-disable-" + GA]) {
      var p = scrubParams(Object.assign({}, clean, {
        send_to: GA,
        page_location: cleanPage(),
        page_referrer: cleanReferrer(),
        page_title: "EdgeVision"
      }));
      try { gtag("event", name, p); sent = true; } catch (e) {}
    }
    if (CL && clActive) {
      clarityCall("event", name);
      sent = true;
    }
    return sent;
  }

  function allowed() {
    choice = readChoice();
    return !!(hostAllowed && (GA || CL) && provider && region &&
      choice !== "denied" && !gpc() &&
      (!region.requiresConsent || choice === "granted") &&
      !childContext(context()));
  }

  function track(name, params) {
    try {
      syncCore();
      if (!active || !allowed()) return false;
      var clean = sanitizeEvent(name, params);
      if (!clean) return false;
      return emit(name, clean);
    } catch (e) { return false; }
  }

  function accumulate() {
    var t = now();
    var dt = t - lastTick;
    lastTick = t;
    if (view && view.counting && dt > 0) {
      // Ignore unusually long gaps caused by sleep or suspended tabs.
      if (dt <= 2000) view.ms += dt;
    }
  }
  function flushView(transitionToChild) {
    var v = view;
    view = null;
    if (!v || !active) return;
    if (v.ms < CONFIG.minWatchSeconds * 1000) return;
    if (transitionToChild) {
      // Only the completed, previous adult viewing segment is sent.
      choice = readChoice();
      if (choice === "denied" || gpc()) return;
      var p = Object.assign({}, v.params, { watch_seconds: Math.floor(v.ms / 1000) });
      var clean = sanitizeEvent("channel_view", p);
      if (clean) emit("channel_view", clean);
      return;
    }
    trackView(v);
  }
  function trackView(v) {
    if (!allowed()) return;
    var clean = sanitizeEvent("channel_view", Object.assign({}, v.params, { watch_seconds: Math.floor(v.ms / 1000) }));
    if (clean) emit("channel_view", clean);
  }

  function disable(reason) {
    var wasActive = active;
    active = false;
    view = null;
    games = {};
    clearSearch();
    if (GA) {
      window["ga-disable-" + GA] = true;
      if (gaLoaded && (reason === "optout" || reason === "gpc")) {
        try { gtag("consent", "update", consentState(false)); gaConsentRevoked = true; } catch (e) {}
      }
    }
    stopClarity(reason === "optout" || reason === "gpc");
    if (reason === "optout" || reason === "gpc") deleteCookies();
    return wasActive;
  }

  function baseReason() {
    if (!hostAllowed) return "host";
    if (!GA && !CL) return "unconfigured";
    if (gpc()) return "gpc";
    if (readChoice() === "denied") return "optout";
    return "";
  }

  function syncCore() {
    if (syncing) return;
    syncing = true;
    try {
      accumulate();
      choice = readChoice();
      var c = context();
      var reason = baseReason();
      if (!reason && !c) reason = "waiting";
      if (!reason && childContext(c)) reason = c && (c.remote) ? "remote" : "kids";
      if (!reason) {
        resolveRegion();
        if (!region) reason = "region";
        else if (region.requiresConsent && choice !== "granted") reason = "consent";
      }

      if (reason) {
        if (active) {
          if (reason === "kids" || reason === "remote") flushView(true);
          disable(reason);
        } else if (reason === "gpc") {
          if (GA) window["ga-disable-" + GA] = true;
        }
      } else {
        if (!active) {
          installNetworkGuard();
          active = true;
          try { if (GA) startGA(); } catch (e) {}
          try { if (CL) startClarity(); } catch (e) {}
          if (!pageViewSent) {
            pageViewSent = emit("page_view", {});
          }
        } else {
          if (CL && clActive && privateUrl()) stopClarity(false);
          else if (CL && !clActive && !privateUrl()) startClarity();
        }

        var ch = c.channel;
        if (c.movie || !ch) {
          if (view) flushView(false);
        } else {
          var id = String(ch.id);
          if (view && view.id !== id) flushView(false);
          if (!view) {
            var cp = channelParams(ch);
            if (cp) view = { id: id, params: cp, ms: 0, counting: false };
          }
          if (view) view.counting = !!(c.playing && document.visibilityState === "visible");
        }
      }
      lastReason = reason;
      renderUI();
    } finally {
      syncing = false;
    }
  }
  var lastReason = "waiting";
  function sync() { try { syncCore(); } catch (e) { try { disable("error"); } catch (_) {} } }

  // Call before changing content or rendering, when the next state is already known.
  // It is unnecessary if the caller changes state and calls sync() before rendering.
  function suspend(target) {
    try {
      accumulate();
      var kids = target === true ||
        (target && typeof target === "object" && (target.kidsMode || isKidsChannel(target.channel) || isKidsMovie(target.movie)));
      if (kids && active) {
        flushView(true);
        disable("kids");
        lastReason = "kids";
        renderUI();
      }
    } catch (e) {}
  }

  function search(value, source) {
    return track("guide_search", { search_term: value, search_source: source === "phone_remote" ? "phone_remote" : "guide" });
  }
  function clearSearch() {
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = null;
    searchPending = null;
    lastSearch = {};
  }
  function queueSearch(value, source) {
    try {
      syncCore();
      if (!active) { clearSearch(); return; }
      source = source === "phone_remote" ? "phone_remote" : "guide";
      if (searchTimer) clearTimeout(searchTimer);
      searchTimer = null;
      var q = cleanSearch(value);
      searchPending = q ? { q: q, source: source } : null;
      if (!q) { delete lastSearch[source]; return; }
      searchTimer = setTimeout(safe(commitSearch), 1000);
    } catch (e) {}
  }
  function commitSearch() {
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = null;
    var p = searchPending;
    searchPending = null;
    if (!p) return;
    if (lastSearch[p.source] === p.q) return;
    if (search(p.q, p.source)) lastSearch[p.source] = p.q;
  }

  function gameStart(source, id, twoPlayer) {
    safe(function () {
      syncCore();
      if (games[source]) gameEnd(source, "restart");
      syncCore();
      if (!active) { delete games[source]; return; }
      games[source] = { game_id: String(id || ""), game_source: source, players: twoPlayer ? 2 : 1 };
      track("arcade_game_start", games[source]);
    })();
  }
  function gameEnd(source, reason, score) {
    safe(function () {
      var g = games[source];
      delete games[source];
      if (!g) return;
      var p = Object.assign({}, g, { end_reason: reason || "completed" });
      if (typeof score === "number" && isFinite(score)) p.score = score;
      track("arcade_game_end", p);
    })();
  }

  function setOptOut(optOut) {
    try {
      if (optOut) {
        writeChoice("denied");
        disable("optout");
      } else if (!gpc()) {
        writeChoice("granted");
      }
      sync();
      return api.status();
    } catch (e) { return false; }
  }

  function status() {
    return {
      active: active,
      reason: lastReason,
      googleAnalytics: !!(active && GA && gaLoaded),
      clarity: !!(active && clActive),
      requiresConsent: !!(region && region.requiresConsent),
      choice: readChoice(),
      globalPrivacyControl: gpc()
    };
  }

  function addStyles() {
    if (document.getElementById("ev-analytics-style")) return;
    var s = document.createElement("style");
    s.id = "ev-analytics-style";
    s.textContent =
      "#ev-consent{position:fixed;z-index:2147483000;left:12px;right:12px;bottom:12px;max-width:520px;margin:0 auto;" +
      "box-sizing:border-box;padding:12px 14px;background:#1b1525;color:#fff;border:1px solid #ffb747;border-radius:10px;" +
      "box-shadow:0 6px 24px rgba(0,0,0,.45);font:14px/1.4 system-ui,sans-serif}" +
      "#ev-consent p{margin:0 0 10px}#ev-consent a,#ev-analytics-settings a{color:#ffcf85;text-decoration:underline}" +
      "#ev-consent .ev-actions{display:flex;gap:8px;flex-wrap:wrap}" +
      "#ev-consent button{font:inherit;cursor:pointer;padding:7px 14px;border-radius:6px;border:1px solid #cbbddc;background:#302640;color:#fff}" +
      "#ev-analytics-settings{margin:14px 0;padding:12px;border:1px solid rgba(255,255,255,.2);border-radius:8px}" +
      "#ev-analytics-settings label{display:flex;align-items:center;gap:8px;cursor:pointer}" +
      "#ev-analytics-settings p{margin:8px 0 0;font-size:13px}";
    (document.head || document.documentElement).appendChild(s);
  }
  function privacyLink() {
    var a = document.createElement("a");
    a.href = "/privacy.html";
    a.textContent = "Privacy policy";
    a.target = "_blank";
    a.rel = "noopener";
    return a;
  }
  function renderUI() {
    if (!document.body) return;
    var settings = document.getElementById("ev-analytics-settings");
    if (!settings) {
      var sheet = document.querySelector("#settingsSheet .sheet-card");
      if (sheet) {
        settings = buildSettings();
        var anchor = document.getElementById("settingsSaveInfo");
        if (anchor && anchor.parentNode === sheet) sheet.insertBefore(settings, anchor.nextSibling);
        else sheet.appendChild(settings);
      }
    }
    if (settings) updateSettings(settings);

    var show = !!(hostAllowed && (GA || CL) && provider && region && region.requiresConsent &&
      !readChoice() && !gpc() && !childContext(context()));
    if (!show) {
      if (banner) { banner.remove(); banner = null; }
      return;
    }
    addStyles();
    if (!banner) {
      banner = document.createElement("section");
      banner.id = "ev-consent";
      banner.setAttribute("aria-label", "Analytics consent");
      var p = document.createElement("p");
      p.appendChild(document.createTextNode(CL ? "EdgeVision can use Google Analytics and Microsoft Clarity to understand how the site is used. Both are optional. " : "EdgeVision can use Google Analytics to understand how the site is used. It is optional. "));
      p.appendChild(privacyLink());
      banner.appendChild(p);
      var actions = document.createElement("div");
      actions.className = "ev-actions";
      [["Allow analytics", false], ["Decline", true]].forEach(function (item) {
        var b = document.createElement("button");
        b.type = "button";
        b.textContent = item[0];
        b.addEventListener("click", function () { setOptOut(item[1]); });
        actions.appendChild(b);
      });
      banner.appendChild(actions);
      banner.addEventListener("keydown", function (e) { e.stopPropagation(); });
    }
    var parent = document.fullscreenElement || document.webkitFullscreenElement || document.body;
    if (parent && /^(VIDEO|IFRAME)$/.test(parent.tagName)) parent = document.body;
    if (banner.parentNode !== parent) parent.appendChild(banner);
  }
  function buildSettings() {
    addStyles();
    var box = document.createElement("div");
    box.id = "ev-analytics-settings";
    var label = document.createElement("label");
    var input = document.createElement("input");
    input.type = "checkbox";
    input.id = "ev-analytics-optout";
    input.setAttribute("role", "switch");
    label.appendChild(input);
    label.appendChild(document.createTextNode("Opt out of visitor analytics"));
    box.appendChild(label);
    var note = document.createElement("p");
    note.id = "ev-analytics-note";
    box.appendChild(note);
    var links = document.createElement("p");
    links.appendChild(privacyLink());
    box.appendChild(links);
    input.addEventListener("change", function () { setOptOut(input.checked); updateSettings(box); });
    box.addEventListener("keydown", function (e) { e.stopPropagation(); });
    return box;
  }
  function updateSettings(box) {
    var input = box.querySelector("#ev-analytics-optout");
    var note = box.querySelector("#ev-analytics-note");
    var c = readChoice();
    var off = gpc() || c === "denied" || !!(region && region.requiresConsent && c !== "granted");
    input.checked = off;
    input.setAttribute("aria-checked", off ? "true" : "false");
    input.disabled = gpc();
    var text;
    if (gpc()) text = "Analytics are off because your browser sends Global Privacy Control.";
    else if (!GA && !CL) text = "Visitor analytics are not currently enabled on this site.";
    else if (c === "denied") text = "Analytics are off in this browser.";
    else if (region && region.requiresConsent && c !== "granted") text = "Analytics are off until you allow them. Uncheck this box to allow analytics.";
    else if (lastReason === "kids") text = "Analytics are off in Kids Mode and while children's content is selected.";
    else if (lastReason === "remote") text = "Analytics are off on the phone remote.";
    else text = CL ? "Turn this on to stop Google Analytics and Microsoft Clarity immediately. Your choice is saved in this browser." : "Turn this on to stop Google Analytics immediately. Your choice is saved in this browser.";
    if (note.textContent !== text) note.textContent = text;
  }

  var fullscreenLast = "";
  function fullscreen(mode) {
    safe(function () {
      mode = mode || "";
      if (mode === fullscreenLast) return;
      var previous = fullscreenLast;
      fullscreenLast = mode;
      track("fullscreen_change", { action: mode ? "enter" : "exit", display_mode: mode || previous });
      renderUI();
    })();
  }

  function endVisibleSegment(final) {
    accumulate();
    if (view) {
      view.counting = false;
      if (active && (final || view.ms >= CONFIG.minWatchSeconds * 1000)) {
        var current = view;
        trackView(current);
        if (final) view = null;
        else current.ms = 0;
      }
    }
  }

  function init(contextProvider) {
    try {
      if (typeof contextProvider !== "function") return false;
      provider = contextProvider;
      lastTick = now();
      sync();
      return true;
    } catch (e) { return false; }
  }

  var api = {
    init: init,
    sync: sync,
    suspend: suspend,
    track: track,
    channelParams: safe(channelParams),
    roomParams: safe(roomParams),
    movieParams: safe(movieParams),
    isKidsChannel: isKidsChannel,
    search: safe(queueSearch),
    flushSearch: safe(commitSearch),
    gameStart: gameStart,
    gameEnd: gameEnd,
    fullscreen: fullscreen,
    setOptOut: setOptOut,
    status: status,
    // Lets privacy.html mention Clarity only when a Clarity project ID is configured.
    clarityEnabled: function () { return !!CL; }
  };
  window.EV_ANALYTICS = api;

  // Mark GA disabled before any application startup. Nothing is loaded until init().
  if (GA) window["ga-disable-" + GA] = true;

  function domReady() {
    try {
      renderUI();
      if (hostAllowed && (GA || CL)) {
        var input = document.getElementById("guideSearch");
        if (input) input.addEventListener("input", function () { queueSearch(input.value, "guide"); });
      }
    } catch (e) {}
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", domReady);
  else domReady();

  if (hostAllowed && (GA || CL)) {
    setInterval(function () {
      sync();
      if (!active && clLoaded) safe(enforceClarityStop)();
    }, 500);
    document.addEventListener("visibilitychange", safe(function () {
      if (document.visibilityState === "hidden") endVisibleSegment(false);
      else lastTick = now();
      sync();
    }));
    window.addEventListener("pagehide", safe(function () {
      commitSearch();
      endVisibleSegment(true);
    }));
    window.addEventListener("pageshow", safe(function (e) {
      if (e.persisted) { lastTick = now(); sync(); }
    }));
    window.addEventListener("storage", safe(function (e) {
      if (e.key === KEY || e.key === null) sync();
    }));
    window.addEventListener("hashchange", safe(sync));
    document.addEventListener("enterpictureinpicture", safe(function () {
      track("picture_in_picture", { action: "enter", display_mode: "video" });
    }), true);
    document.addEventListener("leavepictureinpicture", safe(function () {
      track("picture_in_picture", { action: "exit", display_mode: "video" });
    }), true);
  }
})();
