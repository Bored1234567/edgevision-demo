/* EdgeVision Cosmetics Shop: core logic (no DOM). Original code.
   Purchases go to the existing approved public Edge5 Solana tip wallet via Solana Pay.
   Cosmetics only — never chips, tickets, odds, or anything affecting winnings. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./tips-core.js"));
  else root.EVShopCore = factory(root.EVTipsCore);
})(typeof self !== "undefined" ? self : this, function (TC) {
  "use strict";

  var SHOP_ITEMS = [
    { id: "decor-gold-star", name: "Gold Star Trophy", category: "Room Decor", type: "decor", targetId: "sup-gold-star", usd: 1,
      img: "assets/decor/supporter-gold-star.webp", desc: "Gold star trophy placed right inside your TV room." },
    { id: "decor-crystal-lamp", name: "Crystal Table Lamp", category: "Room Decor", type: "decor", targetId: "sup-crystal-lamp", usd: 2,
      img: "assets/decor/supporter-crystal-lamp.webp", desc: "Warm crystal accent lamp for any room." },
    { id: "decor-gramophone", name: "Brass Gramophone", category: "Room Decor", type: "decor", targetId: "sup-gramophone", usd: 2,
      img: "assets/decor/supporter-gramophone.webp", desc: "Classic vintage brass gramophone room decoration." },
    { id: "decor-neon-heart", name: "Neon Heart Sign", category: "Room Decor", type: "decor", targetId: "sup-neon-heart", usd: 3,
      img: "assets/decor/supporter-neon-sign.webp", desc: "Glowing pink-and-cyan neon heart wall piece." },
    { id: "remote-brass", name: "Brass Remote Skin", category: "Remote Skin", type: "remoteSkin", targetId: "brass", usd: 2,
      swatch: "linear-gradient(135deg,#c99a3c,#5a3e10)", desc: "Brushed antique brass finish for your TV remote." },
    { id: "remote-synthwave", name: "Synthwave Chrome Remote", category: "Remote Skin", type: "remoteSkin", targetId: "synthwave", usd: 3,
      swatch: "linear-gradient(135deg,#ff4fd8,#25e6ff)", desc: "Electric magenta-and-cyan chrome finish for your remote." },
    { id: "cab-cyber-cyan", name: "Cyber Cyan Cabinet", category: "Arcade Cabinet", type: "cabinetSkin", targetId: "shop-cyber-cyan", usd: 2,
      cab: "#071c28", trim: "#38f6ff", swatch: "linear-gradient(135deg,#071c28,#38f6ff)", desc: "Neon cyan arcade cabinet trim in the Arcade." },
    { id: "cab-crimson-velvet", name: "Crimson Velvet Cabinet", category: "Arcade Cabinet", type: "cabinetSkin", targetId: "shop-crimson-velvet", usd: 3,
      cab: "#260711", trim: "#ff4f7b", swatch: "linear-gradient(135deg,#260711,#ff4f7b)", desc: "Deep crimson cabinet with rose-red marquee glow." },
    { id: "nameplate-holo", name: "Holo Prism Nameplate", category: "Nameplate", type: "nameplate", targetId: "shop-nameplate-holo", usd: 2,
      swatch: "linear-gradient(90deg,#ff6ad5,#ffd66b,#5bf7ff)", desc: "Iridescent holographic nameplate glow on your arcade cabinet." },
    { id: "lounge-midnight", name: "Midnight Velvet Felt & Gold Backs", category: "Card Lounge", type: "loungeTheme", targetId: "midnight", usd: 3,
      swatch: "linear-gradient(135deg,#131d47,#d4af37)", desc: "Royal midnight felt and gold-filigree card backs for Hold'em, Blackjack & Baccarat." },
    { id: "lounge-ruby", name: "Ruby Casino Felt & Crimson Backs", category: "Card Lounge", type: "loungeTheme", targetId: "ruby", usd: 3,
      swatch: "linear-gradient(135deg,#5a0c1e,#ff8fa3)", desc: "Deep ruby velvet felt and crimson diamond card backs for all card tables." },
    { id: "slots-cosmic-gold", name: "Starfall Cosmic Gold Theme", category: "Starfall Slots", type: "slotsTheme", targetId: "cosmic-gold", usd: 2,
      swatch: "linear-gradient(135deg,#1a1204,#ffd55a,#3df2a9)", desc: "Gilded emerald-and-gold cabinet styling for Starfall Slots." },
    { id: "lounge-bundle", name: "Card Lounge Complete Pack", category: "Bundle", type: "bundle",
      grants: ["lounge-midnight", "lounge-ruby", "slots-cosmic-gold"], usd: 5,
      swatch: "linear-gradient(135deg,#131d47,#d4af37,#5a0c1e)", desc: "All 3 Card Lounge & Starfall Slots visual themes in one bundle (save $3)." }
  ];

  function itemById(id) {
    for (var i = 0; i < SHOP_ITEMS.length; i++) if (SHOP_ITEMS[i].id === id) return SHOP_ITEMS[i];
    return null;
  }

  function buildShopPayUrl(opts) {
    if (!TC) throw new Error("EVTipsCore missing");
    var item = typeof opts.item === "string" ? itemById(opts.item) : opts.item;
    if (!item) throw new Error("unknown shop item");
    var cur = opts.currency === "SOL" ? "SOL" : "USDC";
    var amount = cur === "USDC" ? item.usd.toFixed(2) : TC.solAmountFor(item.usd, opts.solPriceUsd);
    if (!amount) throw new Error("SOL price needed");
    var q = new URLSearchParams();
    q.set("amount", String(amount));
    if (cur === "USDC") q.set("spl-token", TC.USDC_MINT);
    if (opts.reference) q.set("reference", opts.reference);
    q.set("label", "EdgeVision Shop");
    q.set("message", "EdgeVision Shop: " + item.name + " ($" + item.usd + ")");
    q.set("memo", "EdgeVision shop " + item.id + " $" + item.usd);
    return "solana:" + TC.RECIPIENT + "?" + q.toString();
  }

  function parseShopMemo(memos) {
    for (var i = 0; i < memos.length; i++) {
      var m = String(memos[i] || "").match(/EdgeVision\s+shop\s+([a-z0-9-]+)\s+\$(\d+(?:\.\d+)?)/i);
      if (m) {
        var it = itemById(m[1]);
        if (it) return { itemId: it.id, usd: Number(m[2]) || it.usd };
      }
    }
    return null;
  }

  function verifyShopTransaction(tx, opts) {
    opts = opts || {};
    if (!TC) return { ok: false, reason: "core-missing" };
    if (!tx || !tx.meta) return { ok: false, reason: "not-found" };
    if (tx.meta.err) return { ok: false, reason: "tx-failed" };
    if (opts.reference && TC.accountKeys(tx).indexOf(opts.reference) === -1) return { ok: false, reason: "wrong-reference" };

    var memos = TC.readMemos ? TC.readMemos(tx) : [];
    var fromMemo = parseShopMemo(memos);
    var item = opts.itemId ? itemById(opts.itemId) : (fromMemo ? itemById(fromMemo.itemId) : null);
    if (!item) return { ok: false, reason: "item-unknown" };
    if (opts.itemId && fromMemo && fromMemo.itemId !== item.id) return { ok: false, reason: "wrong-item" };

    var rec = TC.received(tx);
    var usdc = rec.usdc;
    var sol = rec.sol;
    var minUsd = item.usd * 0.97;
    if (usdc >= minUsd) {
      return { ok: true, currency: "USDC", amount: usdc, paidUsd: usdc, itemId: item.id, usd: item.usd };
    }
    if (sol > 0 && opts.solPriceUsd > 0 && sol * opts.solPriceUsd >= minUsd) {
      return { ok: true, currency: "SOL", amount: sol, paidUsd: sol * opts.solPriceUsd, itemId: item.id, usd: item.usd };
    }
    if (usdc === 0 && sol === 0) return { ok: false, reason: "wrong-recipient" };
    if (sol > 0 && !(opts.solPriceUsd > 0)) return { ok: false, reason: "need-sol-price" };
    return { ok: false, reason: "too-small", paidUsd: usdc || (sol * (opts.solPriceUsd || 0)) };
  }

  function grantItem(record, itemId) {
    var it = itemById(itemId);
    if (!it) return;
    record.owned[it.id] = true;
    if (it.grants && it.grants.length) {
      for (var i = 0; i < it.grants.length; i++) record.owned[it.grants[i]] = true;
    }
  }

  function applyShopPurchase(record, signature, result) {
    var rec = {
      owned: Object.assign({}, record && record.owned || {}),
      equipped: Object.assign({ remoteSkin: "", nameplate: "", loungeTheme: "", slotsTheme: "" }, record && record.equipped || {}),
      claimed: Object.assign({}, record && record.claimed || {}),
      pending: Array.isArray(record && record.pending) ? record.pending.slice(-10) : [],
      adultConfirmed: !!(record && record.adultConfirmed)
    };
    if (!result || !result.ok || !result.itemId) return { record: rec, granted: false, already: false };
    var already = !!rec.claimed[signature];
    grantItem(rec, result.itemId);
    if (!already) {
      rec.claimed[signature] = {
        itemId: result.itemId,
        usd: result.usd,
        currency: result.currency,
        at: new Date().toISOString()
      };
    }
    return { record: rec, granted: !already, already: already, itemId: result.itemId };
  }

  // Wallet-signature restore: exact same Ed25519 challenge-response pattern as tips-core.js
  var RESTORE_TTL = 5 * 60 * 1000;
  var shopChallenges = new WeakMap();
  var shopProofs = new WeakMap();

  function restoreErr(reason) {
    var e = new Error(reason);
    e.restoreReason = reason;
    return e;
  }

  function prepareShopRestore(tx, signature, wallet, opts) {
    opts = opts || {};
    if (!TC || !TC.isSignature(signature)) throw restoreErr("invalid-signature");
    if (!TC.isPubkey(wallet)) throw restoreErr("wrong-wallet");
    var res = verifyShopTransaction(tx, opts);
    if (!res.ok) throw restoreErr(res.reason);
    var sigs = tx && tx.transaction && tx.transaction.signatures;
    if (!sigs || sigs[0] !== signature) throw restoreErr("transaction-mismatch");
    var senders = TC.tipSenders ? Object.keys(TC.tipSenders(tx, res.currency)) : [];
    if (!senders.length) throw restoreErr("sender-unknown");
    if (senders.indexOf(wallet) === -1) throw restoreErr("wrong-wallet");
    var now = Date.now();
    var nonce = TC.newReference();
    var message = [
      "EdgeVision Shop purchase restore",
      "Site: " + String(opts.origin || ""),
      "Item: " + res.itemId,
      "Transaction: " + signature,
      "Wallet: " + wallet,
      "Nonce: " + nonce,
      "Issued: " + new Date(now).toISOString(),
      "Expires: " + new Date(now + RESTORE_TTL).toISOString()
    ].join("\n");
    var challenge = Object.freeze({ message: message, wallet: wallet, signature: signature, itemId: res.itemId });
    shopChallenges.set(challenge, { message: message, wallet: wallet, signature: signature, origin: String(opts.origin || ""), expires: now + RESTORE_TTL, result: res });
    return challenge;
  }

  async function verifyShopRestoreSignature(challenge, signed, opts) {
    opts = opts || {};
    var data = challenge && typeof challenge === "object" ? shopChallenges.get(challenge) : null;
    if (!data) throw restoreErr("proof-required");
    shopChallenges.delete(challenge);
    if (Date.now() > data.expires) throw restoreErr("challenge-expired");
    if (opts.origin != null && String(opts.origin) !== data.origin) throw restoreErr("signature-invalid");
    if (!signed || typeof signed !== "object") throw restoreErr("signature-invalid");
    var message = new TextEncoder().encode(data.message);
    var sig = TC.bytesOf ? TC.bytesOf(signed.signature) : null;
    if (!sig || sig.length !== 64) throw restoreErr("signature-invalid");
    if (signed.publicKey && TC.walletAddress && TC.walletAddress(signed.publicKey) !== data.wallet) throw restoreErr("wrong-wallet");
    if (signed.signedMessage && TC.sameBytes && !TC.sameBytes(TC.bytesOf(signed.signedMessage), message)) throw restoreErr("signature-invalid");
    var ok = await TC.verifyEd25519(Uint8Array.from(TC.b58decode(data.wallet)), message, sig, opts);
    if (!ok) throw restoreErr("signature-invalid");
    if (Date.now() > data.expires) throw restoreErr("challenge-expired");
    var proof = Object.freeze({ signature: data.signature, result: Object.freeze(data.result) });
    shopProofs.set(proof, data);
    return proof;
  }

  function applyRestoredShopPurchase(record, proof) {
    var data = proof && typeof proof === "object" ? shopProofs.get(proof) : null;
    if (!data) throw restoreErr("proof-required");
    shopProofs.delete(proof);
    if (Date.now() > data.expires) throw restoreErr("challenge-expired");
    return applyShopPurchase(record, data.signature, data.result);
  }

  return {
    SHOP_ITEMS: SHOP_ITEMS,
    itemById: itemById,
    buildShopPayUrl: buildShopPayUrl,
    parseShopMemo: parseShopMemo,
    verifyShopTransaction: verifyShopTransaction,
    applyShopPurchase: applyShopPurchase,
    prepareShopRestore: prepareShopRestore,
    verifyShopRestoreSignature: verifyShopRestoreSignature,
    applyRestoredShopPurchase: applyRestoredShopPurchase
  };
});
