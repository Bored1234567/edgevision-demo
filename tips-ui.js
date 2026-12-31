/* EdgeVision supporter tip jar: panel, verification flow, and reward hooks. Original code.
   Entry point: "Support EdgeVision" in Settings. Hidden and inactive in Kids Mode. */
(function () {
  "use strict";
  var C = window.EVTipsCore;
  if (!C) return;
  var KEY = "edgevision.supporter.v1";
  var ARCADE_KEY = "edgevision_arcade_v1";
  var ARCADE_DB = "edgevision_arcade_db";
  var rec = load();
  var solPrice = 0, solPriceAt = 0;
  var pollTimer = null, watching = false;
  var selectedUsd = 5, currency = "USDC", currentRef = null, currentUrl = "";
  var testHooks = window.EV_TIPS_TEST || {};
  var fetchFn = testHooks.fetch || function () { return fetch.apply(window, arguments); };

  function $(id) { return document.getElementById(id); }
  function load() {
    try { return C.sanitizeRecord(JSON.parse(localStorage.getItem(KEY) || "null")); } catch (e) { return C.emptyRecord(); }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(rec)); } catch (e) {} }
  function kidsOn() {
    if (document.body.classList.contains("kids-mode")) return true;
    try { return !!(window.EV && window.EV.state && window.EV.state().kidsMode); } catch (e) { return false; }
  }
  function level() { return kidsOn() ? 0 : rec.level; }
  function toast(t) { if (window.EV && window.EV.toast) window.EV.toast(t); }

  // ---------- public hooks used by the patched app, features and arcade ----------
  window.EV_TIPS = {
    level: level,
    rawLevel: function () { return rec.level; },
    kidsOn: kidsOn,
    roomAllowed: function (roomId) {
      var r = C.ROOMS.filter(function (x) { return x.id === roomId; })[0];
      if (!r) return true;
      return !kidsOn() && rec.level >= r.tier;
    },
    isSupporterRoom: function (roomId) { return C.ROOMS.some(function (x) { return x.id === roomId; }); },
    decor: function () { return C.DECOR; },
    decorUnlocked: function (id) {
      var d = C.DECOR.filter(function (x) { return x.id === id; })[0];
      return !!d && !kidsOn() && (rec.level >= d.tier || !!(window.EV_SHOP && window.EV_SHOP.hasDecor(id)));
    },
    cabinetSkins: function () { if (kidsOn()) return []; var base = C.unlocked(C.CABINET_SKINS, rec.level); var extra = (window.EV_SHOP && window.EV_SHOP.cabinetSkins) ? window.EV_SHOP.cabinetSkins() : []; return base.concat(extra); },
    nameplateClass: function () { if (kidsOn()) return ""; var sp = window.EV_SHOP && window.EV_SHOP.activeNameplate ? window.EV_SHOP.activeNameplate() : ""; if (sp) return sp; return rec.level >= 3 ? "sup-nameplate-rose" : ""; },
    profileTitle: function () { return (!kidsOn() && rec.level >= 4) ? "EdgeVision Supporter" : ""; },
    badge: function () { return !kidsOn() && rec.level >= 1; },
    record: function () { return JSON.parse(JSON.stringify(rec)); },
    open: openPanel,
    refresh: applyPerks
  };

  // ---------- SOL price (only needed for SOL tiers and SOL restores) ----------
  function getSolPrice() {
    if (solPrice && Date.now() - solPriceAt < 120000) return Promise.resolve(solPrice);
    if (testHooks.solPrice) { solPrice = testHooks.solPrice; solPriceAt = Date.now(); return Promise.resolve(solPrice); }
    return fetch("https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd", { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (j) { if (j.solana && j.solana.usd) { solPrice = j.solana.usd; solPriceAt = Date.now(); } return solPrice; })
      .catch(function () { return solPrice; });
  }

  // ---------- panel ----------
  function buildPanel() {
    if ($("supportSheet")) return;
    var el = document.createElement("div");
    el.className = "sheet";
    el.id = "supportSheet";
    el.hidden = true;
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-labelledby", "supportTitle");
    el.innerHTML =
      '<div class="sheet-card wide sup-card">' +
        '<div class="sheet-head"><h2 id="supportTitle">Support EdgeVision</h2><button class="x" type="button" data-close="supportSheet" aria-label="Close">&times;</button></div>' +
        '<div id="supAge" class="sup-age">' +
          '<p>Tips are optional and go to Edge5 on Solana. Every channel, movie and game stays free. Supporter rewards are fixed thank-you perks with no cash value: they can\'t be sold, traded, or redeemed for money or crypto.</p>' +
          '<label class="sup-check"><input type="checkbox" id="supAdult"> I confirm I am 18 or older.</label>' +
          '<div class="form-actions"><button class="btn primary" type="button" id="supAgeGo" disabled>Continue</button></div>' +
        '</div>' +
        '<div id="supMain" hidden>' +
          '<div id="supStatus" class="sup-status" aria-live="polite"></div>' +
          '<div class="sup-grid">' +
            '<div class="sup-left">' +
              '<div class="sup-seg" role="group" aria-label="Currency">' +
                '<button type="button" data-cur="USDC" aria-pressed="true">USDC</button>' +
                '<button type="button" data-cur="SOL" aria-pressed="false">SOL</button>' +
              '</div>' +
              '<div class="sup-tiers" id="supTiers" role="group" aria-label="Tip amount"></div>' +
              '<div class="sup-qr" id="supQr" aria-label="Solana Pay QR code"></div>' +
              '<p class="sup-small">Scan with a Solana Pay wallet, or</p>' +
              '<div class="form-actions sup-actions"><a class="btn primary" id="supOpen" href="#">Open in wallet</a><button class="btn" type="button" id="supCopy">Copy link</button></div>' +
              '<div class="form-actions"><button class="btn" type="button" id="supCheck">I\'ve sent it, check now</button><button class="btn" type="button" id="supNewRef">New code</button></div>' +
              '<p class="sup-note" id="supNote" aria-live="polite"></p>' +
              '<p class="sup-small">EdgeVision never asks for a private key or seed phrase. Approve the tip only inside your own wallet.</p>' +
            '</div>' +
            '<div class="sup-right">' +
              '<h3>Supporter rewards</h3>' +
              '<div id="supTierList" class="sup-tier-list"></div>' +
              '<p class="sup-small">Each tier includes everything in the tiers below it. Rewards are fixed and listed here in full. Tickets and rewards have no cash value and can\'t be redeemed for money or crypto.</p>' +
              '<div id="supPerks" class="sup-perks"></div>' +
              '<details class="sup-restore"><summary>Restore supporter rewards</summary>' +
                '<p class="sup-small">On a new device or browser, paste the transaction signature of your tip, then sign a message with the wallet that sent it. Signing is free and doesn\'t send crypto.</p>' +
                '<div class="sup-restore-row"><input type="text" id="supRestoreSig" placeholder="Transaction signature" autocomplete="off" spellcheck="false"><button class="btn" type="button" id="supRestoreGo">Restore</button></div>' +
                '<div id="supRestoreWallets" class="sup-restore-wallets"></div>' +
                '<p class="sup-note" id="supRestoreNote" aria-live="polite"></p>' +
              '</details>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(el);

    $("supAdult").addEventListener("change", function () { $("supAgeGo").disabled = !this.checked; });
    $("supAgeGo").addEventListener("click", function () {
      if (!$("supAdult").checked) return;
      rec.adultConfirmed = true; save();
      showMain();
    });
    el.querySelectorAll(".sup-seg button").forEach(function (b) {
      b.addEventListener("click", function () { currency = b.dataset.cur; newRequest(); });
    });
    $("supCheck").addEventListener("click", function () { checkPending(true); });
    $("supNewRef").addEventListener("click", function () { newRequest(true); });
    $("supCopy").addEventListener("click", function () {
      var btn = $("supCopy");
      var url = currentUrl;
      function label(text) { btn.textContent = text; setTimeout(function () { btn.textContent = "Copy link"; }, 1500); }
      function fallback() {
        var ok = false;
        try {
          var ta = document.createElement("textarea");
          ta.value = url; ta.setAttribute("readonly", "");
          ta.style.position = "fixed"; ta.style.opacity = "0"; ta.style.pointerEvents = "none";
          document.body.appendChild(ta);
          ta.select();
          ok = document.execCommand("copy");
          ta.remove();
          btn.focus();
        } catch (e) { ok = false; }
        label(ok ? "Copied" : "Couldn't copy");
      }
      if (!url) return;
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(function () { label("Copied"); }, fallback);
      else fallback();
    });
    $("supRestoreGo").addEventListener("click", function () { restoreFromSignature(); });
    $("supRestoreSig").addEventListener("keydown", function (e) { if (e.key === "Enter") restoreFromSignature(); });
    el.querySelector(".sup-restore").addEventListener("toggle", renderRestoreWallets);
    renderRestoreWallets();
  }

  function renderTierButtons() {
    var wrap = $("supTiers");
    wrap.innerHTML = "";
    C.TIERS.forEach(function (t) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "sup-tier-btn";
      b.dataset.usd = String(t.usd);
      b.setAttribute("aria-pressed", t.usd === selectedUsd ? "true" : "false");
      var sub = currency === "USDC" ? t.usd.toFixed(2) + " USDC" : (solPrice ? "≈ " + C.solAmountFor(t.usd, solPrice) + " SOL" : "price loading");
      b.innerHTML = "<b>$" + t.usd + "</b><small>" + t.name + "</small><small>" + sub + "</small>";
      b.addEventListener("click", function () { selectedUsd = t.usd; newRequest(); });
      wrap.appendChild(b);
    });
    document.querySelectorAll("#supportSheet .sup-seg button").forEach(function (b) {
      b.setAttribute("aria-pressed", b.dataset.cur === currency ? "true" : "false");
    });
  }

  function renderTierList() {
    var wrap = $("supTierList");
    wrap.innerHTML = "";
    C.TIERS.forEach(function (t) {
      var d = document.createElement("div");
      d.className = "sup-tier" + (rec.level >= t.level ? " got" : "");
      var items = t.rewards.map(function (r) { return "<li>" + r.replace(/</g, "&lt;") + "</li>"; }).join("");
      var tickets = t.level > 1 ? "<li>" + t.tickets.toLocaleString() + " bonus arcade tickets in total</li>" : "";
      d.innerHTML = '<div class="sup-tier-head"><b>$' + t.usd + " · " + t.name + "</b>" + (rec.level >= t.level ? '<span class="sup-got">Unlocked</span>' : "") + "</div>" +
        (t.level > 1 ? '<div class="sup-incl">Includes everything below</div>' : "") + "<ul>" + items + tickets + "</ul>";
      wrap.appendChild(d);
    });
  }

  function renderStatus() {
    var s = $("supStatus");
    if (rec.level >= 1) {
      var t = C.tierByLevel(rec.level);
      s.innerHTML = '<span class="sup-badge" aria-hidden="true">★</span> <b>' + t.name + "</b> · thank you for supporting EdgeVision!";
      s.hidden = false;
    } else { s.hidden = true; }
  }

  function renderPerks() {
    var wrap = $("supPerks");
    wrap.innerHTML = "";
    if (rec.level < 2) return;
    var h = document.createElement("h3");
    h.textContent = "Your remote skin";
    wrap.appendChild(h);
    var row = document.createElement("div");
    row.className = "sup-skins";
    [{ id: "", name: "Classic", tier: 0 }].concat(C.REMOTE_SKINS).forEach(function (sk) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "btn sup-skin sup-skin-" + (sk.id || "classic") + (rec.remoteSkin === sk.id ? " primary" : "");
      var locked = rec.level < sk.tier;
      b.disabled = locked;
      b.textContent = sk.name + (locked ? " ($" + C.tierByLevel(sk.tier).usd + ")" : "");
      b.addEventListener("click", function () { rec.remoteSkin = sk.id; save(); applyPerks(); renderPerks(); });
      row.appendChild(b);
    });
    wrap.appendChild(row);
    if (rec.level >= 3) {
      var p = document.createElement("p");
      p.className = "sup-small";
      p.innerHTML = 'Supporter rooms are in <b>Rooms</b> under "Supporters". Exclusive decorations are in the <b>Room Decor Shop</b>.' +
        (rec.level >= 3 ? " Supporter cabinet skins are in the arcade Prize Shop." : "");
      wrap.appendChild(p);
    }
  }

  var qrLibPromise = null;
  function loadQrLib() {
    if (typeof qrcode === "function") return Promise.resolve();
    if (!qrLibPromise) qrLibPromise = new Promise(function (resolve) {
      var s = document.createElement("script");
      s.src = "chess/vendor/qrcode.min.js?v=55";
      s.onload = resolve; s.onerror = resolve;
      document.head.appendChild(s);
    });
    return qrLibPromise;
  }
  function drawQr(text) {
    if (typeof qrcode !== "function") { loadQrLib().then(function () { if (currentUrl === text) drawQr(text); }); }
    var box = $("supQr");
    box.innerHTML = "";
    if (typeof qrcode !== "function") { box.textContent = "QR unavailable, use the wallet link"; return; }
    try { var q = qrcode(0, "M"); q.addData(text); q.make(); box.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); }
    catch (e) { box.textContent = "QR unavailable, use the wallet link"; }
  }

  function newRequest(force) {
    var tier = C.tierByUsd(selectedUsd);
    var existing = !force && rec.pending.filter(function (p) { return p.usd === selectedUsd && p.currency === currency && !p.done; }).pop();
    var ready = currency === "USDC" ? Promise.resolve() : getSolPrice();
    ready.then(function () {
      renderTierButtons();
      if (currency === "SOL" && !(solPrice > 0) && !existing) {
        $("supNote").textContent = "The SOL price isn't available right now. Choose USDC for a fixed amount.";
        $("supQr").innerHTML = ""; $("supOpen").removeAttribute("href");
        return;
      }
      var p = existing;
      if (!p) {
        p = { reference: C.newReference(), usd: tier.usd, currency: currency, solAmount: currency === "SOL" ? C.solAmountFor(tier.usd, solPrice) : null, at: Date.now() };
        rec.pending.push(p);
        rec.pending = rec.pending.slice(-20);
        save();
      }
      currentRef = p.reference;
      currentUrl = C.buildPayUrl({ usd: p.usd, currency: p.currency, solAmount: p.solAmount, reference: p.reference });
      drawQr(currentUrl);
      $("supOpen").href = currentUrl;
      $("supNote").textContent = "Waiting for a " + (p.currency === "USDC" ? p.usd.toFixed(2) + " USDC" : p.solAmount + " SOL") + " tip for the $" + p.usd + " " + tier.name + " tier.";
      startWatching();
    });
  }

  function showMain() {
    $("supAge").hidden = true;
    $("supMain").hidden = false;
    renderStatus(); renderTierList(); renderPerks();
    newRequest();
  }

  function openPanel() {
    if (kidsOn()) return;
    buildPanel();
    if (window.EV && window.EV.closeSheet) window.EV.closeSheet("settingsSheet");
    $("supportSheet").hidden = false;
    if (rec.adultConfirmed) showMain();
    else { $("supAge").hidden = false; $("supMain").hidden = true; }
  }
  function closePanel() {
    var s = $("supportSheet");
    if (s) s.hidden = true;
    stopWatching();
  }

  // ---------- verification ----------
  function reasonText(reason) {
    return {
      "not-found": "That transaction isn't on Solana yet. Wait a moment and try again.",
      "failed": "That transaction failed on Solana, so no tip arrived.",
      "reference-missing": "That transaction doesn't match this tip code.",
      "no-payment-to-recipient": "That transaction doesn't show a SOL or USDC tip to EdgeVision.",
      "below-minimum": "That tip is below the $5 Supporter tier.",
      "price-unavailable": "The SOL price isn't available right now, so this SOL tip can't be checked yet. Try again in a minute."
    }[reason] || "Couldn't verify that tip.";
  }

  function grant(sig, result, noteEl) {
    return finishGrant(C.applyTip(rec, sig, result), noteEl);
  }
  function finishGrant(out, noteEl) {
    rec = out.record;
    rec.pending.forEach(function (p) { if (p.reference === currentRef) p.done = true; });
    save();
    creditTickets().then(function () { applyPerks(); });
    var t = C.tierByLevel(rec.level);
    var msg = out.already ? "This tip was already counted. Your rewards are unchanged."
      : out.granted ? "Tip verified! " + t.name + " rewards unlocked. Thank you!"
      : "Tip verified. Thank you! Your " + t.name + " rewards stay unlocked.";
    if (noteEl) noteEl.textContent = msg;
    toast(msg);
    if ($("supMain") && !$("supMain").hidden) { renderStatus(); renderTierList(); renderPerks(); }
    return out;
  }

  function checkPending(manual) {
    if (kidsOn()) return Promise.resolve();
    var todo = rec.pending.filter(function (p) { return !p.done; });
    if (!todo.length) { if (manual) $("supNote").textContent = "Pick a tier to make a tip code first."; return Promise.resolve(); }
    if (manual) $("supNote").textContent = "Checking Solana…";
    var priceP = todo.some(function (p) { return p.currency === "SOL"; }) ? getSolPrice() : Promise.resolve(0);
    return priceP.then(function () {
      return todo.reduce(function (chain, p) {
        return chain.then(function (found) {
          if (found) return found;
          return C.findByReference(p.reference, fetchFn).then(function (sigs) {
            return sigs.reduce(function (c2, sig) {
              return c2.then(function (ok) {
                if (ok) return ok;
                if (rec.claimed[sig]) return false;
                return C.getTransaction(sig, fetchFn).then(function (tx) {
                  var res = C.verifyTransaction(tx, { reference: p.reference, pending: p, solPrice: solPrice });
                  if (res.ok) { grant(sig, res, $("supNote")); return true; }
                  if (manual && res.reason !== "not-found") $("supNote").textContent = reasonText(res.reason);
                  return false;
                });
              });
            }, Promise.resolve(false));
          }).catch(function () { if (manual) $("supNote").textContent = "Couldn't reach Solana right now. Try again in a moment."; return false; });
        });
      }, Promise.resolve(false));
    }).then(function (found) {
      if (!found && manual && /^Checking/.test($("supNote").textContent)) $("supNote").textContent = "No tip found yet for this code. It can take a few seconds after you approve it in your wallet.";
    });
  }

  function startWatching() {
    if (watching) return;
    watching = true;
    pollTimer = setInterval(function () {
      var s = $("supportSheet");
      if (!s || s.hidden || kidsOn()) { stopWatching(); return; }
      checkPending(false);
    }, testHooks.pollMs || 8000);
  }
  function stopWatching() { watching = false; if (pollTimer) clearInterval(pollTimer); pollTimer = null; }

  // ---------- restore with a Solana wallet ----------
  var standardWallets = [];
  function registerStandardWallets() {
    for (var i = 0; i < arguments.length; i++) if (standardWallets.indexOf(arguments[i]) < 0) standardWallets.push(arguments[i]);
    return function () {};
  }
  try {
    var standardApi = { register: registerStandardWallets };
    window.addEventListener("wallet-standard:register-wallet", function (e) {
      try { if (typeof e.detail === "function") e.detail(standardApi); } catch (x) {}
    });
    window.dispatchEvent(new CustomEvent("wallet-standard:app-ready", { detail: standardApi }));
  } catch (e) {}

  function legacyWallet(name, provider) {
    return {
      name: name, provider: provider,
      connect: async function () {
        var res = await provider.connect();
        return C.walletAddress(provider.publicKey || (res && res.publicKey));
      },
      current: function () { return C.walletAddress(provider.publicKey); },
      sign: async function (bytes) { return await provider.signMessage(bytes, "utf8"); }
    };
  }
  function detectWallets() {
    var list = [];
    function addLegacy(name, p) {
      if (!p || typeof p.connect !== "function" || typeof p.signMessage !== "function") return;
      if (list.some(function (w) { return w.provider === p || w.name === name; })) return;
      list.push(legacyWallet(name, p));
    }
    try { addLegacy("Phantom", (window.phantom && window.phantom.solana) || (window.solana && window.solana.isPhantom ? window.solana : null)); } catch (e) {}
    try { addLegacy("Solflare", window.solflare || (window.solana && window.solana.isSolflare ? window.solana : null)); } catch (e) {}
    standardWallets.forEach(function (w) {
      try {
        var f = w.features || {};
        if (!f["standard:connect"] || !f["solana:signMessage"]) return;
        if (w.chains && !w.chains.some(function (c) { return String(c).indexOf("solana:") === 0; })) return;
        if (list.some(function (x) { return x.name === w.name; })) return;
        var account = null;
        list.push({
          name: String(w.name || "Solana wallet"),
          connect: async function () {
            var res = await f["standard:connect"].connect();
            account = (res && res.accounts && res.accounts[0]) || (w.accounts && w.accounts[0]) || null;
            return account ? String(account.address) : "";
          },
          current: function () {
            if (!account) return "";
            var accounts = w.accounts || [];
            return accounts.some(function (a) { return a.address === account.address; }) ? String(account.address) : "";
          },
          sign: async function (bytes) {
            var res = await f["solana:signMessage"].signMessage({ account: account, message: bytes });
            var out = res && res[0];
            if (!out) return null;
            var pub = account.publicKey ? C.b58encode(account.publicKey) : account.address;
            return { signature: out.signature, signedMessage: out.signedMessage, publicKey: pub };
          }
        });
      } catch (e) {}
    });
    try {
      var generic = window.solana;
      if (!list.length && generic) addLegacy("Solana wallet", generic);
    } catch (e) {}
    return list;
  }

  var restoreBusy = false;
  function renderRestoreWallets() {
    var wrap = $("supRestoreWallets");
    if (!wrap) return;
    var list = detectWallets();
    wrap.innerHTML = "";
    if (list.length) {
      list.forEach(function (w) {
        var b = document.createElement("button");
        b.type = "button"; b.className = "btn"; b.disabled = restoreBusy;
        b.textContent = "Restore with " + w.name;
        b.addEventListener("click", function () { restoreFromSignature(w.name); });
        wrap.appendChild(b);
      });
    } else {
      var p = document.createElement("p");
      p.className = "sup-small";
      p.textContent = "Open this page in a browser with Phantom or Solflare to restore rewards.";
      wrap.appendChild(p);
      [["Phantom", "https://phantom.app/ul/browse/"], ["Solflare", "https://solflare.com/ul/v1/browse/"]].forEach(function (item) {
        var a = document.createElement("a");
        a.className = "btn"; a.rel = "noopener";
        a.href = item[1] + encodeURIComponent(location.href) + "?ref=" + encodeURIComponent(location.origin);
        a.textContent = "Open in " + item[0];
        wrap.appendChild(a);
      });
    }
    var main = $("supRestoreGo");
    if (main) main.hidden = list.length > 0;
  }

  var fallbackPromise = null;
  function loadFallbackVerifier() {
    if (!fallbackPromise) fallbackPromise = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = "tips-vendor/tips-nacl.min.js?v=55";
      s.onload = function () { if (window.EVTipsNacl) resolve(window.EVTipsNacl); else { fallbackPromise = null; reject(new Error("fallback")); } };
      s.onerror = function () { fallbackPromise = null; s.remove(); reject(new Error("fallback")); };
      document.head.appendChild(s);
    });
    return fallbackPromise;
  }

  var RESTORE_ERRORS = {
    "transaction-mismatch": "Solana returned a different transaction. Nothing was restored.",
    "sender-unknown": "Couldn't identify the wallet that sent this tip. Nothing was restored.",
    "wrong-wallet": "That isn't the wallet that sent this tip. Connect the sending wallet and try again.",
    "signature-invalid": "The wallet signature couldn't be verified. Nothing was restored.",
    "proof-required": "Sign the restore message with the wallet that sent this tip.",
    "challenge-expired": "That restore request expired. Try again.",
    "crypto-unavailable": "This browser couldn't verify the wallet signature. Open EdgeVision over HTTPS in an up-to-date browser."
  };

  async function restoreFromSignature(walletName) {
    if (kidsOn() || restoreBusy) return;
    var note = $("supRestoreNote");
    var raw = ($("supRestoreSig").value || "").trim();
    var m = /([1-9A-HJ-NP-Za-km-z]{80,90})/.exec(raw);
    var sig = m ? m[1] : raw;
    if (!C.isSignature(sig)) { note.textContent = "That doesn't look like a Solana transaction signature."; return; }
    var wallets = detectWallets();
    var wallet = typeof walletName === "string" ? wallets.filter(function (w) { return w.name === walletName; })[0] : wallets[0];
    renderRestoreWallets();
    if (!wallet) {
      note.textContent = "Connect Phantom or Solflare to restore rewards. A transaction signature alone isn't enough.";
      return;
    }
    if (wallets.length > 1 && typeof walletName !== "string") {
      note.textContent = "Choose the wallet that sent this tip.";
      return;
    }
    restoreBusy = true;
    renderRestoreWallets();
    $("supRestoreGo").disabled = true;
    var stage = "rpc";
    function cancelled() {
      var sheet = $("supportSheet");
      return kidsOn() || !rec.adultConfirmed || !sheet || sheet.hidden;
    }
    try {
      note.textContent = "Checking Solana…";
      var r = await Promise.all([C.getTransaction(sig, fetchFn), getSolPrice()]);
      if (cancelled()) return;
      var tx = r[0];
      var keys = tx ? C.accountKeys(tx) : [];
      var pending = rec.pending.filter(function (p) { return keys.indexOf(p.reference) >= 0; })[0] || null;
      var opts = { pending: pending, solPrice: r[1], origin: location.origin };
      var res = C.verifyTransaction(tx, opts);
      if (!res.ok) { note.textContent = reasonText(res.reason); return; }

      stage = "wallet";
      note.textContent = "Connect " + wallet.name + "…";
      var address = await wallet.connect();
      if (cancelled()) return;
      var challenge = C.prepareRestore(tx, sig, address, opts);
      note.textContent = "Sign the restore message in " + wallet.name + ". This doesn't send crypto.";
      var signed = await wallet.sign(new TextEncoder().encode(challenge.message));
      if (cancelled()) return;
      stage = "verify";
      if (wallet.current() !== address) throw { restoreReason: "wrong-wallet" };
      var proof = await C.verifyRestoreSignature(challenge, signed, { origin: location.origin, fallback: loadFallbackVerifier });
      if (cancelled()) return;
      if (wallet.current() !== address) throw { restoreReason: "wrong-wallet" };
      var out = C.applyRestoredTip(rec, proof);
      finishGrant(out, note);
    } catch (e) {
      if (e && e.restoreReason) note.textContent = RESTORE_ERRORS[e.restoreReason] || reasonText(e.restoreReason);
      else if (stage === "rpc") note.textContent = "Couldn't reach Solana right now. Try again in a moment.";
      else if (stage === "wallet") note.textContent = "Wallet connection or signing was cancelled or failed. Nothing was restored.";
      else note.textContent = "The wallet signature couldn't be verified. Nothing was restored.";
    } finally {
      restoreBusy = false;
      $("supRestoreGo").disabled = false;
      renderRestoreWallets();
    }
  }

  // ---------- bonus tickets ----------
  // ---------- bonus tickets ----------
  function idbArcade(update) {
    return new Promise(function (resolve) {
      try {
        if (!window.indexedDB) return resolve();
        var req = indexedDB.open(ARCADE_DB, 1);
        req.onupgradeneeded = function () { try { req.result.createObjectStore("kv"); } catch (e) {} };
        req.onerror = function () { resolve(); };
        req.onsuccess = function () {
          var db = req.result;
          try {
            var tx = db.transaction("kv", "readwrite");
            var st = tx.objectStore("kv");
            var g = st.get(ARCADE_KEY);
            g.onsuccess = function () { var v = update(g.result); if (v) st.put(v, ARCADE_KEY); };
            tx.oncomplete = function () { resolve(); };
            tx.onerror = function () { resolve(); };
          } catch (e) { resolve(); }
        };
      } catch (e) { resolve(); }
    });
  }
  function creditTickets() {
    var target = C.ticketsForLevel(rec.level);
    var delta = target - (rec.ticketsCredited || 0);
    if (delta <= 0) return Promise.resolve(0);
    function add(s) {
      s = (s && typeof s === "object") ? s : { tickets: 50, lifetimeTickets: 50 };
      if (typeof s.tickets !== "number") s.tickets = 50;
      s.tickets += delta;
      s.lifetimeTickets = (typeof s.lifetimeTickets === "number" ? s.lifetimeTickets : s.tickets - delta) + delta;
      return s;
    }
    var A = window.EV_ARCADE;
    var p;
    if (A && A.shared && A.saveShared) {
      p = Promise.resolve(A.ensureState ? A.ensureState() : null).then(function () {
        var s = A.shared();
        if (s) { add(s); A.saveShared(); }
      });
    } else {
      p = idbArcade(function (v) {
        var ls = null;
        try { ls = JSON.parse(localStorage.getItem(ARCADE_KEY) || "null"); } catch (e) {}
        var base = v && typeof v === "object" ? v : ls;
        if (v && ls && (ls.lifetimeTickets || 0) > (v.lifetimeTickets || 0)) base = ls;
        var s = add(base);
        try { localStorage.setItem(ARCADE_KEY, JSON.stringify(s)); } catch (e) {}
        return s;
      });
    }
    return p.then(function () { rec.ticketsCredited = target; save(); return delta; });
  }

  // ---------- perks ----------
  function applyPerks() {
    var kids = kidsOn();
    var btn = $("btnSupport");
    if (btn) {
      btn.hidden = kids;
      btn.disabled = kids;
      btn.textContent = rec.level >= 1 && !kids ? "Support EdgeVision ★ " + C.tierByLevel(rec.level).name : "Support EdgeVision";
    }
    if (kids) closePanel();
    // remote skins
    var skin = (!kids && rec.remoteSkin && C.REMOTE_SKINS.some(function (s) { return s.id === rec.remoteSkin && rec.level >= s.tier; })) ? rec.remoteSkin : "";
    ["remote", "phoneRemoteOverlay"].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      C.REMOTE_SKINS.forEach(function (s) { if (s.id !== skin && el.classList.contains("sup-remote-" + s.id)) el.classList.remove("sup-remote-" + s.id); });
      if (skin && !el.classList.contains("sup-remote-" + skin)) el.classList.add("sup-remote-" + skin);
    });
    // supporter rooms: if the current room is locked, go back to the default room
    try {
      var st = window.EV && window.EV.state ? window.EV.state() : null;
      if (st && window.EV_TIPS.isSupporterRoom(st.room) && !window.EV_TIPS.roomAllowed(st.room)) {
        if (window.EV.setRoom) window.EV.setRoom("store");
      }
    } catch (e) {}
    // arcade cosmetics
    var np = $("arcNameplate");
    if (np) {
      np.classList.toggle("sup-nameplate-rose", !kids && rec.level >= 3);
      if (!kids && rec.level >= 3 && np.hidden) { np.textContent = "EdgeVision Supporter"; np.hidden = false; np.dataset.supShown = "1"; }
      else if ((kids || rec.level < 3) && np.dataset.supShown) { np.hidden = true; delete np.dataset.supShown; }
    }
    var ft = $("arcFloorTitle");
    var title = $("supArcadeTitle");
    if (ft && !kids && rec.level >= 4) {
      if (!title) { title = document.createElement("div"); title.id = "supArcadeTitle"; title.className = "sup-arcade-title"; ft.parentNode.appendChild(title); }
      title.textContent = "★ EdgeVision Supporter";
    } else if (title) title.remove();
    var wantBadge = !kids && rec.level >= 1;
    if (document.body.classList.contains("sup-badge-on") !== wantBadge) document.body.classList.toggle("sup-badge-on", wantBadge);
  }

  // ---------- settings entry ----------
  function addSettingsButton() {
    if ($("btnSupport")) return;
    var anchor = $("btnKidsSettings");
    if (!anchor || !anchor.parentNode) return;
    var b = document.createElement("button");
    b.type = "button";
    b.className = "btn sup-settings-btn";
    b.id = "btnSupport";
    b.textContent = "Support EdgeVision";
    b.addEventListener("click", openPanel);
    anchor.parentNode.insertBefore(b, anchor.nextSibling);
  }

  function boot() {
    addSettingsButton();
    buildPanel();
    applyPerks();
    creditTickets();
    if (window.EV && window.EV.onStateChange) window.EV.onStateChange(function () { setTimeout(applyPerks, 0); });
    // Arcade builds its DOM lazily; watch for it.
    // Resume checking tips that were started but not yet confirmed.
    if (!kidsOn() && rec.pending.some(function (p) { return !p.done; })) setTimeout(function () { checkPending(false); }, 3000);
    window.addEventListener("storage", function (e) { if (e.key === KEY) { rec = load(); applyPerks(); } });
    // Poll instead of MutationObservers: re-apply perks when Kids Mode flips or the arcade builds its DOM.
    setInterval(applyPerks, 1000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(boot, 0); });
  else setTimeout(boot, 0);
})();
