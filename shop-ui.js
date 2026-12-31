/* EdgeVision Cosmetics Shop UI. Reuses EVTipsCore + EVShopCore + EVQr.
   Hidden completely in Kids Mode. Cosmetics only, non-refundable, matching tip terms. */
(function () {
  "use strict";
  var C = window.EVTipsCore;
  var S = window.EVShopCore;
  if (!C || !S) return;

  var STORE = "edgevision.shop.v1";
  var solPrice = 0, solPriceAt = 0;
  var activeCategory = "All";
  var selectedItem = null;
  var currency = "USDC";
  var currentRef = "";
  var pollTimer = null;
  var restoreBusy = false;

  function $(id) { return document.getElementById(id); }
  function kidsOn() {
    try {
      if (window.EV && window.EV.state && window.EV.state().kidsMode) return true;
    } catch (e) {}
    return document.body.classList.contains("kids-mode");
  }
  function toast(t) { if (window.EV && window.EV.toast) window.EV.toast(t); }
  function track(ev, params) {
    try { if (window.EV_ANALYTICS && window.EV_ANALYTICS.track) window.EV_ANALYTICS.track(ev, params || {}); } catch (e) {}
  }

  function load() {
    try {
      var r = JSON.parse(localStorage.getItem(STORE) || "null");
      if (r && typeof r === "object") {
        return {
          owned: r.owned && typeof r.owned === "object" ? r.owned : {},
          equipped: Object.assign({ remoteSkin: "", nameplate: "", loungeTheme: "", slotsTheme: "" }, r.equipped || {}),
          claimed: r.claimed && typeof r.claimed === "object" ? r.claimed : {},
          pending: Array.isArray(r.pending) ? r.pending.slice(-10) : [],
          adultConfirmed: !!r.adultConfirmed
        };
      }
    } catch (e) {}
    return { owned: {}, equipped: { remoteSkin: "", nameplate: "", loungeTheme: "", slotsTheme: "" }, claimed: {}, pending: [], adultConfirmed: false };
  }
  var rec = load();
  function save() { try { localStorage.setItem(STORE, JSON.stringify(rec)); } catch (e) {} }

  function has(itemId) {
    if (kidsOn()) return false;
    return !!(rec.owned && rec.owned[itemId]);
  }
  function hasDecor(decorTargetId) {
    if (kidsOn()) return false;
    for (var i = 0; i < S.SHOP_ITEMS.length; i++) {
      var it = S.SHOP_ITEMS[i];
      if (it.type === "decor" && it.targetId === decorTargetId && rec.owned[it.id]) return true;
    }
    return false;
  }
  function ownedCabinetSkins() {
    if (kidsOn()) return [];
    var out = [];
    for (var i = 0; i < S.SHOP_ITEMS.length; i++) {
      var it = S.SHOP_ITEMS[i];
      if (it.type === "cabinetSkin" && rec.owned[it.id]) {
        out.push({ id: it.targetId, name: it.name, cab: it.cab, trim: it.trim });
      }
    }
    return out;
  }
  function activeRemoteSkin() {
    if (kidsOn()) return "";
    return rec.equipped.remoteSkin || "";
  }
  function activeNameplate() {
    if (kidsOn()) return "";
    return rec.equipped.nameplate || "";
  }

  function applyShopCosmetics() {
    var kids = kidsOn();
    var topBtn = $("btnShop");
    var setBtn = $("btnShopSettings");
    if (topBtn) { topBtn.hidden = kids; topBtn.disabled = kids; }
    if (setBtn) { setBtn.hidden = kids; setBtn.disabled = kids; }
    if (kids) {
      var sh = $("shopSheet");
      if (sh && !sh.hidden) closeShop();
    }

    // Remote skin
    var rSkin = kids ? "" : (rec.equipped.remoteSkin || "");
    ["remote", "phoneRemoteOverlay", "fsRemote"].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.classList.remove("shop-remote-synthwave");
      if (rSkin === "synthwave") el.classList.add("shop-remote-synthwave");
      else if (rSkin === "brass") el.classList.add("sup-remote-brass");
    });

    // Nameplate
    var np = $("arcNameplate");
    if (np) {
      np.classList.remove("shop-nameplate-holo");
      if (!kids && rec.equipped.nameplate === "shop-nameplate-holo") np.classList.add("shop-nameplate-holo");
    }

    // Card Lounge & Slots themes
    document.body.classList.remove("shop-lounge-midnight", "shop-lounge-ruby", "shop-slots-cosmic-gold");
    if (!kids) {
      if (rec.equipped.loungeTheme === "midnight") document.body.classList.add("shop-lounge-midnight");
      else if (rec.equipped.loungeTheme === "ruby") document.body.classList.add("shop-lounge-ruby");
      if (rec.equipped.slotsTheme === "cosmic-gold") document.body.classList.add("shop-slots-cosmic-gold");
    }
  }

  function getSolPrice() {
    if (solPrice > 0 && Date.now() - solPriceAt < 180000) return Promise.resolve(solPrice);
    return fetch("https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd")
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var p = j && j.solana && Number(j.solana.usd);
        if (p > 0) { solPrice = p; solPriceAt = Date.now(); return p; }
        return solPrice || 0;
      }).catch(function () { return solPrice || 0; });
  }

  function adultOk() {
    if (rec.adultConfirmed) return true;
    try {
      var tipRec = JSON.parse(localStorage.getItem("edgevision.supporter.v1") || "null");
      if (tipRec && tipRec.adultConfirmed) { rec.adultConfirmed = true; save(); return true; }
    } catch (e) {}
    return false;
  }

  function buildModal() {
    if ($("shopSheet")) return;
    var sh = document.createElement("div");
    sh.id = "shopSheet";
    sh.className = "sheet";
    sh.hidden = true;
    sh.setAttribute("role", "dialog");
    sh.setAttribute("aria-modal", "true");
    sh.setAttribute("aria-labelledby", "shopTitle");
    sh.innerHTML =
      '<div class="sheet-card shop-card">' +
        '<div class="sheet-head">' +
          '<h2 id="shopTitle">Cosmetics Shop</h2>' +
          '<button id="shopClose" class="btn" type="button">Close</button>' +
        '</div>' +
        '<div class="sheet-body">' +
          '<p class="shop-terms">Cosmetic items only — never chips, tickets, odds, or anything that affects game outcomes. Purchases are non-refundable and have no cash value, matching our supporter tip terms.</p>' +
          '<div id="shopAdultGate" class="shop-gate" hidden>' +
            '<p>Crypto cosmetic purchases are for adults 18+. Confirm you are 18 or older to browse and buy cosmetics with USDC or SOL.</p>' +
            '<button id="shopAdultOk" class="btn primary" type="button">I am 18 or older</button>' +
          '</div>' +
          '<div id="shopMain">' +
            '<div id="shopFilters" class="shop-filters"></div>' +
            '<div id="shopGrid" class="shop-grid"></div>' +
            '<div id="shopPayBox" class="shop-pay" hidden>' +
              '<div class="shop-pay-head">' +
                '<h3 id="shopPayTitle">Checkout</h3>' +
                '<div class="shop-cur-row">' +
                  '<button id="shopCurUsdc" class="btn on" type="button">USDC</button>' +
                  '<button id="shopCurSol" class="btn" type="button">SOL</button>' +
                  '<button id="shopPayCancel" class="btn" type="button">Cancel</button>' +
                '</div>' +
              '</div>' +
              '<div class="shop-pay-body">' +
                '<div id="shopQr" class="shop-qr"></div>' +
                '<div class="shop-pay-info">' +
                  '<p id="shopPaySummary"></p>' +
                  '<div class="shop-pay-btns">' +
                    '<a id="shopPayLink" class="btn primary" href="#" rel="noopener">Open Solana Wallet</a>' +
                    '<button id="shopCopyUrl" class="btn" type="button">Copy Pay Link</button>' +
                    '<button id="shopCopyWallet" class="btn" type="button">Copy Wallet</button>' +
                    '<button id="shopCheckNow" class="btn" type="button">Check Payment</button>' +
                  '</div>' +
                  '<div id="shopPayStatus" class="shop-status"></div>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<details class="shop-restore">' +
              '<summary>Restore a past Shop purchase by wallet signature</summary>' +
              '<div class="shop-restore-body">' +
                '<p style="margin:0;font-size:13px;color:#cbbcd8">Paste the Solana transaction signature from your purchase and sign a free message with the same wallet to restore your item on this browser.</p>' +
                '<input id="shopRestoreSig" type="text" placeholder="Solana transaction signature (base58)" autocomplete="off">' +
                '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
                  '<button id="shopRestoreGo" class="btn" type="button">Verify &amp; Restore with Wallet</button>' +
                '</div>' +
                '<div id="shopRestoreStatus" class="shop-status"></div>' +
              '</div>' +
            '</details>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(sh);

    $("shopClose").addEventListener("click", closeShop);
    sh.addEventListener("click", function (e) { if (e.target === sh) closeShop(); });
    $("shopAdultOk").addEventListener("click", function () {
      rec.adultConfirmed = true;
      save();
      renderShop();
    });
    $("shopCurUsdc").addEventListener("click", function () { currency = "USDC"; renderCheckout(); });
    $("shopCurSol").addEventListener("click", function () { currency = "SOL"; renderCheckout(); });
    $("shopPayCancel").addEventListener("click", function () { stopPoll(); selectedItem = null; $("shopPayBox").hidden = true; });
    $("shopCopyUrl").addEventListener("click", function () {
      var u = $("shopPayLink").getAttribute("href") || "";
      if (navigator.clipboard && u) navigator.clipboard.writeText(u).then(function () { toast("Solana Pay link copied."); }).catch(function () {});
    });
    $("shopCopyWallet").addEventListener("click", function () {
      if (navigator.clipboard) navigator.clipboard.writeText(C.RECIPIENT).then(function () { toast("Wallet address copied."); }).catch(function () {});
    });
    $("shopCheckNow").addEventListener("click", checkPending);
    $("shopRestoreGo").addEventListener("click", runRestore);
  }

  function renderFilters() {
    var box = $("shopFilters");
    if (!box) return;
    var cats = ["All", "Room Decor", "Remote Skin", "Arcade Cabinet", "Nameplate", "Card Lounge", "Starfall Slots", "Bundle"];
    box.innerHTML = "";
    cats.forEach(function (cat) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "btn" + (activeCategory === cat ? " on" : "");
      b.textContent = cat;
      b.addEventListener("click", function () { activeCategory = cat; renderGrid(); renderFilters(); });
      box.appendChild(b);
    });
  }

  function isEquipped(it) {
    if (it.type === "remoteSkin") return rec.equipped.remoteSkin === it.targetId;
    if (it.type === "nameplate") return rec.equipped.nameplate === it.targetId;
    if (it.type === "loungeTheme") return rec.equipped.loungeTheme === it.targetId;
    if (it.type === "slotsTheme") return rec.equipped.slotsTheme === it.targetId;
    return false;
  }

  function toggleEquip(it) {
    if (!rec.owned[it.id]) return;
    if (it.type === "remoteSkin") rec.equipped.remoteSkin = rec.equipped.remoteSkin === it.targetId ? "" : it.targetId;
    else if (it.type === "nameplate") rec.equipped.nameplate = rec.equipped.nameplate === it.targetId ? "" : it.targetId;
    else if (it.type === "loungeTheme") rec.equipped.loungeTheme = rec.equipped.loungeTheme === it.targetId ? "" : it.targetId;
    else if (it.type === "slotsTheme") rec.equipped.slotsTheme = rec.equipped.slotsTheme === it.targetId ? "" : it.targetId;
    save();
    applyShopCosmetics();
    if (window.EV_TIPS && window.EV_TIPS.refresh) window.EV_TIPS.refresh();
    renderGrid();
  }

  function renderGrid() {
    var grid = $("shopGrid");
    if (!grid) return;
    grid.innerHTML = "";
    var list = S.SHOP_ITEMS.filter(function (it) { return activeCategory === "All" || it.category === activeCategory; });
    list.forEach(function (it) {
      var owned = !!rec.owned[it.id];
      var card = document.createElement("div");
      card.className = "shop-item" + (owned ? " owned" : "");
      card.setAttribute("data-item-id", it.id);

      var thumbHtml = it.img
        ? '<img src="' + it.img + '" alt="">'
        : '<div style="width:100%;height:100%;background:' + (it.swatch || "#2a1f3d") + '"></div>';

      card.innerHTML =
        '<div class="shop-item-head">' +
          '<div class="shop-thumb">' + thumbHtml + '</div>' +
          '<div>' +
            '<div class="shop-cat">' + it.category + '</div>' +
            '<div class="shop-name">' + it.name + '</div>' +
            '<div class="shop-price">$' + it.usd + ' USDC / SOL</div>' +
          '</div>' +
        '</div>' +
        '<div class="shop-desc">' + it.desc + '</div>' +
        '<div class="shop-actions"></div>';

      var acts = card.querySelector(".shop-actions");
      if (owned) {
        if (it.type === "decor" || it.type === "cabinetSkin" || it.type === "bundle") {
          var badge = document.createElement("button");
          badge.type = "button";
          badge.className = "btn";
          badge.disabled = true;
          badge.textContent = it.type === "decor" ? "Unlocked in Room Decor" : (it.type === "cabinetSkin" ? "Unlocked in Arcade" : "Owned");
          acts.appendChild(badge);
        } else {
          var eq = document.createElement("button");
          eq.type = "button";
          eq.className = "btn" + (isEquipped(it) ? " primary" : "");
          eq.textContent = isEquipped(it) ? "Equipped (Tap to Remove)" : "Equip";
          eq.addEventListener("click", function () { toggleEquip(it); });
          acts.appendChild(eq);
        }
      } else {
        var buy = document.createElement("button");
        buy.type = "button";
        buy.className = "btn primary";
        buy.textContent = "Buy $" + it.usd;
        buy.addEventListener("click", function () { startCheckout(it); });
        acts.appendChild(buy);
      }
      grid.appendChild(card);
    });
  }

  function startCheckout(item) {
    selectedItem = item;
    currentRef = C.newReference();
    $("shopPayBox").hidden = false;
    $("shopPayStatus").textContent = "Waiting for payment…";
    renderCheckout();
    $("shopPayBox").scrollIntoView({ behavior: "smooth", block: "nearest" });
    startPoll();
  }

  function renderCheckout() {
    if (!selectedItem) return;
    $("shopCurUsdc").classList.toggle("on", currency === "USDC");
    $("shopCurSol").classList.toggle("on", currency === "SOL");
    $("shopPayTitle").textContent = "Buy " + selectedItem.name + " ($" + selectedItem.usd + ")";

    function draw(price) {
      try {
        var url = S.buildShopPayUrl({
          item: selectedItem,
          currency: currency,
          reference: currentRef,
          solPriceUsd: price
        });
        var amtText = currency === "USDC" ? ("$" + selectedItem.usd.toFixed(2) + " USDC") : (C.solAmountFor(selectedItem.usd, price) + " SOL (~$" + selectedItem.usd + ")");
        $("shopPaySummary").textContent = "Send " + amtText + " to " + C.RECIPIENT.slice(0, 6) + "…" + C.RECIPIENT.slice(-6) + " via Solana Pay.";
        $("shopPayLink").setAttribute("href", url);
        var qrBox = $("shopQr");
        qrBox.innerHTML = "";
        if (window.EVQr && window.EVQr.toSvg) {
          qrBox.innerHTML = window.EVQr.toSvg(url, 168);
        } else if (window.EVQr && window.EVQr.draw) {
          var cv = document.createElement("canvas");
          cv.width = 168; cv.height = 168;
          window.EVQr.draw(cv, url);
          qrBox.appendChild(cv);
        } else {
          qrBox.textContent = "Scan with Solana Pay";
        }
      } catch (e) {
        $("shopPayStatus").textContent = currency === "SOL" ? "Fetching live SOL price…" : "Could not build payment link.";
      }
    }

    if (currency === "SOL") {
      getSolPrice().then(function (p) { draw(p); });
    } else {
      draw(0);
    }
  }

  function stopPoll() { if (pollTimer) { clearInterval(pollTimer); pollTimer = null; } }
  function startPoll() {
    stopPoll();
    pollTimer = setInterval(checkPending, 5500);
  }

  async function checkPending() {
    if (!selectedItem || !currentRef) return;
    var st = $("shopPayStatus");
    if (st) st.textContent = "Checking Solana mainnet…";
    try {
      var sig = await C.findByReference(currentRef);
      if (!sig) {
        if (st) st.textContent = "Not seen on-chain yet. Complete the payment in your wallet and wait a few seconds.";
        return;
      }
      var tx = await C.getTransaction(sig);
      var price = currency === "SOL" ? await getSolPrice() : 0;
      var res = S.verifyShopTransaction(tx, { reference: currentRef, itemId: selectedItem.id, solPriceUsd: price });
      if (!res.ok) {
        if (st) st.textContent = "Payment found but could not be verified (" + res.reason + ").";
        return;
      }
      stopPoll();
      var out = S.applyShopPurchase(rec, sig, res);
      rec = out.record;
      save();
      applyShopCosmetics();
      if (window.EV_TIPS && window.EV_TIPS.refresh) window.EV_TIPS.refresh();
      if (out.granted) {
        track("shop_purchase", { item_id: res.itemId, currency: res.currency, usd: res.usd });
      }
      if (st) st.textContent = "Verified! " + selectedItem.name + " unlocked.";
      toast(selectedItem.name + " unlocked!");
      renderGrid();
    } catch (e) {
      if (st) st.textContent = "Could not reach Solana RPC right now. Try Check Payment again in a moment.";
    }
  }

  function findWallet() {
    var w = (window.phantom && window.phantom.solana) || window.solflare || window.backpack || window.solana;
    if (!w || typeof w.signMessage !== "function") return null;
    return w;
  }

  async function runRestore() {
    if (restoreBusy) return;
    var sig = ($("shopRestoreSig").value || "").trim();
    var st = $("shopRestoreStatus");
    if (!C.isSignature(sig)) { st.textContent = "Paste a valid Solana transaction signature first."; return; }
    var wallet = findWallet();
    if (!wallet) { st.textContent = "No Solana browser wallet detected (Phantom, Solflare, or Backpack)."; return; }
    restoreBusy = true;
    $("shopRestoreGo").disabled = true;
    try {
      st.textContent = "Connecting wallet…";
      var conn = await wallet.connect();
      var addr = C.walletAddress ? C.walletAddress(conn && conn.publicKey || wallet.publicKey) : String(wallet.publicKey || "");
      st.textContent = "Checking transaction on Solana…";
      var tx = await C.getTransaction(sig);
      var price = await getSolPrice();
      var challenge = S.prepareShopRestore(tx, sig, addr, { origin: location.origin, solPriceUsd: price });
      st.textContent = "Sign the free restore message in your wallet…";
      var signed = await wallet.signMessage(new TextEncoder().encode(challenge.message), "utf8");
      var proof = await S.verifyShopRestoreSignature(challenge, signed, { origin: location.origin });
      var out = S.applyRestoredShopPurchase(rec, proof);
      rec = out.record;
      save();
      applyShopCosmetics();
      if (window.EV_TIPS && window.EV_TIPS.refresh) window.EV_TIPS.refresh();
      var it = S.itemById(out.itemId);
      st.textContent = "Restored " + (it ? it.name : out.itemId) + "!";
      toast("Shop purchase restored!");
      renderGrid();
    } catch (e) {
      st.textContent = "Could not restore purchase (" + (e && e.restoreReason ? e.restoreReason : "cancelled or invalid") + ").";
    } finally {
      restoreBusy = false;
      $("shopRestoreGo").disabled = false;
    }
  }

  function renderShop() {
    var ok = adultOk();
    $("shopAdultGate").hidden = ok;
    $("shopMain").hidden = !ok;
    if (ok) {
      renderFilters();
      renderGrid();
    }
  }

  function openShop(source) {
    if (kidsOn()) { toast("Shop is hidden in Kids Mode."); return; }
    buildModal();
    renderShop();
    $("shopSheet").hidden = false;
    track("shop_view", { source: source || "topbar" });
  }

  function closeShop() {
    stopPoll();
    var sh = $("shopSheet");
    if (sh) sh.hidden = true;
  }

  function injectButtons() {
    // Topbar button next to Arcade
    var arcBtn = $("btnArcadeTop") || $("btnMovies") || $("btnGuide");
    if (arcBtn && !$("btnShop")) {
      var b = document.createElement("button");
      b.id = "btnShop";
      b.type = "button";
      b.className = "btn btn-shop";
      b.textContent = "Shop";
      b.addEventListener("click", function () { openShop("topbar"); });
      arcBtn.insertAdjacentElement("afterend", b);
    }
    // Settings button next to Support
    var supBtn = $("btnSupport") || $("btnKidsSettings");
    if (supBtn && !$("btnShopSettings")) {
      var sb = document.createElement("button");
      sb.id = "btnShopSettings";
      sb.type = "button";
      sb.className = "btn btn-shop";
      sb.textContent = "Cosmetics Shop";
      sb.addEventListener("click", function () {
        var setSh = $("settingsSheet");
        if (setSh) setSh.hidden = true;
        openShop("settings");
      });
      supBtn.insertAdjacentElement("afterend", sb);
    }
  }

  window.EV_SHOP = {
    open: openShop,
    close: closeShop,
    has: has,
    hasDecor: hasDecor,
    cabinetSkins: ownedCabinetSkins,
    activeRemoteSkin: activeRemoteSkin,
    activeNameplate: activeNameplate,
    items: function () { return S.SHOP_ITEMS.slice(); },
    record: function () { return JSON.parse(JSON.stringify(rec)); },
    refresh: applyShopCosmetics
  };

  function boot() {
    injectButtons();
    applyShopCosmetics();
    if (window.EV && window.EV.onStateChange) window.EV.onStateChange(applyShopCosmetics);
    setInterval(function () { injectButtons(); applyShopCosmetics(); }, 1000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
