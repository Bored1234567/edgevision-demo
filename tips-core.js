/* EdgeVision supporter tip jar: core logic (no DOM). Original code.
   Tips go to the approved public Edge5 Solana tip recipient already published on lab.edge5.io.
   This code never asks for, reads, or stores private keys or seed phrases. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.EVTipsCore = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var RECIPIENT = "BYMKPc35KoWbw6xLaFgg83vniMuPH4Se5FkzHhNoCUqe"; // approved Edge5 tip wallet (public address, same as lab.edge5.io tip jar)
  var USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
  var RPC_URLS = ["https://api.mainnet-beta.solana.com", "https://solana-rpc.publicnode.com"];
  var B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

  // Fixed tiers. Higher tiers include everything in the tiers below. Nothing here is random.
  var TIERS = [
    { level: 1, usd: 5, name: "Supporter", tickets: 100,
      rewards: ["Supporter badge", "100 bonus arcade tickets"] },
    { level: 2, usd: 10, name: "Patron", tickets: 300,
      rewards: ["4 exclusive decorations: Gold Star Trophy, White Orchid, Crystal Table Lamp, Velvet Rope Stanchion", "Brass remote skin"] },
    { level: 3, usd: 20, name: "VIP", tickets: 750,
      rewards: ["3 supporters-only rooms: Supporter Lounge, Rooftop Penthouse, Neon VIP Arcade Lounge", "2 more exclusive decorations: Brass Gramophone, Marble Chess Knight", "VIP Neon arcade cabinet skin", "Rose Gold cabinet nameplate color"] },
    { level: 4, usd: 50, name: "Founding Supporter", tickets: 2000,
      rewards: ["2 more exclusive decorations: Neon Heart, Crystal Decanter Set (8 in all)", "Emerald Lounge and Neon VIP remote skins", "Founding Gold arcade cabinet skin", "\"EdgeVision Supporter\" title on your arcade profile"] }
  ];

  var DECOR = [
    { id: "sup-gold-star", name: "Gold Star Trophy", img: "assets/decor/supporter-gold-star.webp", tier: 2, slot: 6 },
    { id: "sup-orchid", name: "White Orchid", img: "assets/decor/supporter-orchid.webp", tier: 2, slot: 7 },
    { id: "sup-crystal-lamp", name: "Crystal Table Lamp", img: "assets/decor/supporter-crystal-lamp.webp", tier: 2, slot: 8 },
    { id: "sup-stanchion", name: "Velvet Rope Stanchion", img: "assets/decor/supporter-stanchion.webp", tier: 2, slot: 9 },
    { id: "sup-gramophone", name: "Brass Gramophone", img: "assets/decor/supporter-gramophone.webp", tier: 3, slot: 10 },
    { id: "sup-marble-knight", name: "Marble Chess Knight", img: "assets/decor/supporter-marble-knight.webp", tier: 3, slot: 11 },
    { id: "sup-neon-heart", name: "Neon Heart", img: "assets/decor/supporter-neon-sign.webp", tier: 4, slot: 12 },
    { id: "sup-decanter", name: "Crystal Decanter Set", img: "assets/decor/supporter-decanter.webp", tier: 4, slot: 13 }
  ];
  var ROOMS = [
    { id: "supporter-lounge", name: "Supporter Lounge", tier: 3 },
    { id: "rooftop-penthouse", name: "Rooftop Penthouse", tier: 3 },
    { id: "vip-arcade-lounge", name: "Neon VIP Arcade Lounge", tier: 3 }
  ];
  var REMOTE_SKINS = [
    { id: "brass", name: "Brass", tier: 2 },
    { id: "emerald", name: "Emerald Lounge", tier: 4 },
    { id: "neon", name: "Neon VIP", tier: 4 }
  ];
  var CABINET_SKINS = [
    { id: "sup-vip-neon", name: "VIP Neon", tier: 3, cab: "#1a0626", trim: "#ff3fd0" },
    { id: "sup-founding-gold", name: "Founding Gold", tier: 4, cab: "#241a06", trim: "#ffd76a" }
  ];

  function b58encode(bytes) {
    var digits = [0], i, j, carry;
    for (i = 0; i < bytes.length; i++) {
      carry = bytes[i];
      for (j = 0; j < digits.length; j++) { carry += digits[j] << 8; digits[j] = carry % 58; carry = (carry / 58) | 0; }
      while (carry > 0) { digits.push(carry % 58); carry = (carry / 58) | 0; }
    }
    var out = "";
    for (i = 0; i < bytes.length && bytes[i] === 0; i++) out += "1";
    for (j = digits.length - 1; j >= 0; j--) out += B58[digits[j]];
    return out;
  }
  function b58decode(str) {
    if (typeof str !== "string" || !str.length) return null;
    var bytes = [0], i, j, carry;
    for (i = 0; i < str.length; i++) {
      var v = B58.indexOf(str[i]);
      if (v < 0) return null;
      carry = v;
      for (j = 0; j < bytes.length; j++) { carry += bytes[j] * 58; bytes[j] = carry & 255; carry >>= 8; }
      while (carry > 0) { bytes.push(carry & 255); carry >>= 8; }
    }
    for (i = 0; i < str.length && str[i] === "1"; i++) bytes.push(0);
    return bytes.reverse();
  }
  function isPubkey(s) { var b = b58decode(s); return !!b && b.length === 32; }
  function isSignature(s) { var b = b58decode(String(s || "").trim()); return !!b && b.length === 64; }

  // A reference is a random public label only. No keypair is created, so there is no private key.
  function newReference(rand) {
    var b = new Uint8Array(32);
    if (rand) { var r = rand(32); for (var i = 0; i < 32; i++) b[i] = r[i]; }
    else if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(b);
    else for (var k = 0; k < 32; k++) b[k] = Math.floor(Math.random() * 256);
    return b58encode(b);
  }

  function tierByUsd(usd) { return TIERS.filter(function (t) { return t.usd === usd; })[0] || null; }
  function tierByLevel(l) { return TIERS.filter(function (t) { return t.level === l; })[0] || null; }
  function tierForPaidUsd(paid) {
    var lvl = 0;
    TIERS.forEach(function (t) { if (paid + 1e-9 >= t.usd * 0.97) lvl = Math.max(lvl, t.level); });
    return lvl;
  }

  function solAmountFor(usd, solPrice) {
    if (!(solPrice > 0)) return null;
    return (Math.ceil((usd / solPrice) * 10000) / 10000).toFixed(4);
  }

  function buildPayUrl(opts) {
    var tier = tierByUsd(opts.usd);
    if (!tier) throw new Error("Unknown tier");
    var amount = opts.currency === "USDC" ? tier.usd.toFixed(2) : String(opts.solAmount);
    var q = ["amount=" + amount];
    if (opts.currency === "USDC") q.push("spl-token=" + USDC_MINT);
    q.push("reference=" + opts.reference);
    q.push("label=" + encodeURIComponent("EdgeVision"));
    q.push("message=" + encodeURIComponent("Thanks for supporting EdgeVision"));
    q.push("memo=" + encodeURIComponent("EdgeVision supporter $" + tier.usd));
    return "solana:" + RECIPIENT + "?" + q.join("&");
  }

  function keyStr(k) { return typeof k === "string" ? k : (k && (k.pubkey || k.toString())) || ""; }
  function accountKeys(tx) {
    var msg = tx && tx.transaction && tx.transaction.message;
    var keys = ((msg && msg.accountKeys) || []).map(keyStr);
    var la = tx && tx.meta && tx.meta.loadedAddresses;
    if (la) keys = keys.concat((la.writable || []).map(keyStr), (la.readonly || []).map(keyStr));
    return keys;
  }
  function readMemos(tx) {
    var out = [];
    var msg = tx && tx.transaction && tx.transaction.message;
    var groups = [(msg && msg.instructions) || []];
    ((tx && tx.meta && tx.meta.innerInstructions) || []).forEach(function (g) { groups.push(g.instructions || []); });
    groups.forEach(function (list) {
      list.forEach(function (ix) {
        var prog = ix.program || "";
        var pid = ix.programId || "";
        if (prog === "spl-memo" || /^Memo/.test(pid)) {
          if (typeof ix.parsed === "string") out.push(ix.parsed);
        }
      });
    });
    return out;
  }
  function memoTierUsd(memos) {
    for (var i = 0; i < memos.length; i++) {
      var m = /EdgeVision supporter \$(\d+)/.exec(memos[i]);
      if (m && tierByUsd(Number(m[1]))) return Number(m[1]);
    }
    return null;
  }

  function received(tx) {
    var keys = accountKeys(tx);
    var meta = tx.meta || {};
    var sol = 0;
    keys.forEach(function (k, i) {
      if (k === RECIPIENT && meta.preBalances && meta.postBalances) {
        sol += (Number(meta.postBalances[i]) - Number(meta.preBalances[i])) / 1e9;
      }
    });
    function tok(list) {
      var sum = 0;
      (list || []).forEach(function (b) {
        if (b && b.owner === RECIPIENT && b.mint === USDC_MINT) {
          var ui = b.uiTokenAmount || {};
          sum += ui.amount != null ? Number(ui.amount) / Math.pow(10, ui.decimals || 6) : Number(ui.uiAmount || 0);
        }
      });
      return sum;
    }
    var usdc = tok(meta.postTokenBalances) - tok(meta.preTokenBalances);
    return { sol: sol, usdc: usdc };
  }

  /* Verify a fetched transaction.
     opts: { reference?: string, pending?: {usd, currency, solAmount}, solPrice?: number }
     returns { ok, level, usd, currency, amount, reason } */
  function verifyTransaction(tx, opts) {
    opts = opts || {};
    if (!tx) return { ok: false, reason: "not-found" };
    if (!tx.meta || tx.meta.err) return { ok: false, reason: "failed" };
    var keys = accountKeys(tx);
    if (opts.reference && keys.indexOf(opts.reference) < 0) return { ok: false, reason: "reference-missing" };
    var got = received(tx);
    var memoUsd = memoTierUsd(readMemos(tx));
    var currency, amount, paidUsd = 0, level = 0;
    if (got.usdc > 0.000001) {
      currency = "USDC"; amount = got.usdc; paidUsd = got.usdc;
      level = tierForPaidUsd(paidUsd);
    } else if (got.sol > 0) {
      currency = "SOL"; amount = got.sol;
      var p = opts.pending;
      if (p && p.currency === "SOL" && Number(p.solAmount) > 0 && tierByUsd(p.usd)) {
        if (got.sol + 1e-9 >= Number(p.solAmount) * 0.97) { level = tierByUsd(p.usd).level; paidUsd = p.usd; }
      } else if (memoUsd) {
        var t = tierByUsd(memoUsd);
        if (!(opts.solPrice > 0)) return { ok: false, reason: "price-unavailable", currency: currency, amount: amount };
        paidUsd = got.sol * opts.solPrice;
        level = paidUsd + 1e-9 >= t.usd * 0.8 ? t.level : tierForPaidUsd(paidUsd);
      } else if (opts.solPrice > 0) {
        paidUsd = got.sol * opts.solPrice;
        level = tierForPaidUsd(paidUsd);
      } else {
        return { ok: false, reason: "price-unavailable", currency: currency, amount: amount };
      }
    } else {
      return { ok: false, reason: "no-payment-to-recipient" };
    }
    if (level < 1) return { ok: false, reason: "below-minimum", currency: currency, amount: amount, paidUsd: paidUsd };
    return { ok: true, level: level, usd: tierByLevel(level).usd, currency: currency, amount: amount, paidUsd: paidUsd, memoUsd: memoUsd };
  }

  function rpc(method, params, fetchFn, urls) {
    fetchFn = fetchFn || (typeof fetch !== "undefined" ? fetch : null);
    urls = urls || RPC_URLS;
    var i = 0;
    function attempt() {
      if (i >= urls.length) return Promise.reject(new Error("rpc-unavailable"));
      var url = urls[i++];
      return Promise.resolve().then(function () {
        return fetchFn(url, { method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: method, params: params }) });
      })
        .then(function (r) { if (!r.ok) throw new Error("rpc-http-" + r.status); return r.json(); })
        .then(function (j) { if (j.error) throw new Error("rpc-error"); return j.result; })
        .catch(function () { return attempt(); });
    }
    return attempt();
  }
  var TX_OPTS = { encoding: "jsonParsed", commitment: "confirmed", maxSupportedTransactionVersion: 0 };

  function getTransaction(sig, fetchFn, urls) {
    return rpc("getTransaction", [sig, TX_OPTS], fetchFn, urls);
  }
  function findByReference(reference, fetchFn, urls) {
    return rpc("getSignaturesForAddress", [reference, { limit: 10, commitment: "confirmed" }], fetchFn, urls)
      .then(function (list) { return (list || []).filter(function (s) { return !s.err; }).map(function (s) { return s.signature; }); });
  }

  function emptyRecord() {
    return { v: 1, level: 0, adultConfirmed: false, claimed: {}, pending: [], ticketsCredited: 0, remoteSkin: "" };
  }
  function sanitizeRecord(o) {
    var r = emptyRecord();
    if (!o || typeof o !== "object") return r;
    r.level = Math.max(0, Math.min(4, Number(o.level) || 0));
    r.adultConfirmed = !!o.adultConfirmed;
    if (o.claimed && typeof o.claimed === "object") Object.keys(o.claimed).forEach(function (k) { if (isSignature(k)) r.claimed[k] = o.claimed[k]; });
    r.pending = Array.isArray(o.pending) ? o.pending.filter(function (p) { return p && isPubkey(p.reference); }).slice(-20) : [];
    r.ticketsCredited = Math.max(0, Number(o.ticketsCredited) || 0);
    r.remoteSkin = typeof o.remoteSkin === "string" ? o.remoteSkin : "";
    return r;
  }
  function applyTip(record, signature, result) {
    var r = sanitizeRecord(record);
    if (!result || !result.ok) return { record: r, granted: false, already: false, level: r.level };
    if (r.claimed[signature]) return { record: r, granted: false, already: true, level: r.level };
    r.claimed[signature] = { level: result.level, currency: result.currency, amount: result.amount, at: Date.now() };
    var before = r.level;
    r.level = Math.max(r.level, result.level);
    return { record: r, granted: r.level > before, already: false, level: r.level };
  }
  function ticketsForLevel(level) { var t = tierByLevel(level); return t ? t.tickets : 0; }
  function unlocked(list, level) { return list.filter(function (x) { return level >= x.tier; }); }

  // ---------- restore: ownership proof from the wallet that sent the tip ----------
  var restoreChallenges = new WeakMap();
  var restoreProofs = new WeakMap();
  var RESTORE_TTL = 5 * 60 * 1000;

  function restoreError(reason) { var e = new Error(reason); e.restoreReason = reason; return e; }

  function tipTransfers(tx, currency) {
    var out = [];
    if (!tx || !tx.meta || tx.meta.err) return out;
    var msg = (tx.transaction && tx.transaction.message) || {};
    var keys = accountKeys(tx);
    var groups = [(msg.instructions || [])];
    (tx.meta.innerInstructions || []).forEach(function (g) { groups.push((g && g.instructions) || []); });

    // Token accounts are identified by their owner in the transaction metadata.
    function tokenAccount(address) {
      var found = null, conflict = false;
      [tx.meta.preTokenBalances || [], tx.meta.postTokenBalances || []].forEach(function (list) {
        list.forEach(function (b) {
          if (!b || keys[b.accountIndex] !== address) return;
          if (found && (found.owner !== b.owner || found.mint !== b.mint)) conflict = true;
          found = b;
        });
      });
      return conflict ? null : found;
    }
    function add(sender, amount) {
      if (typeof sender === "string" && isPubkey(sender) && sender !== RECIPIENT && isFinite(amount) && amount > 0)
        out.push({ sender: sender, amount: amount });
    }
    groups.forEach(function (list) {
      list.forEach(function (ix) {
        if (!ix || !ix.parsed || typeof ix.parsed !== "object" || !ix.parsed.info) return;
        var p = ix.parsed, info = p.info;
        var system = ix.programId ? ix.programId === "11111111111111111111111111111111" : ix.program === "system";
        var token = ix.programId ? (ix.programId === "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA") : ix.program === "spl-token";
        if (currency === "SOL" && system && info.destination === RECIPIENT) {
          if (p.type === "transfer") add(info.source, Number(info.lamports) / 1e9);
          else if (p.type === "transferWithSeed") add(info.sourceBase, Number(info.lamports) / 1e9);
        } else if (currency === "USDC" && token && (p.type === "transfer" || p.type === "transferChecked")) {
          var src = tokenAccount(info.source), dst = tokenAccount(info.destination);
          if (!src || !dst || src.mint !== USDC_MINT || dst.mint !== USDC_MINT || dst.owner !== RECIPIENT) return;
          if (p.type === "transferChecked" && info.mint !== USDC_MINT) return;
          var raw = p.type === "transferChecked" ? (info.tokenAmount && info.tokenAmount.amount) : info.amount;
          add(src.owner, Number(raw) / 1e6);
        }
      });
    });
    return out;
  }

  function tipSenders(tx, currency) {
    var totals = Object.create(null);
    tipTransfers(tx, currency).forEach(function (t) { totals[t.sender] = (totals[t.sender] || 0) + t.amount; });
    return totals;
  }

  function prepareRestore(tx, signature, wallet, opts) {
    opts = opts || {};
    var res = verifyTransaction(tx, opts);
    if (!res.ok) throw restoreError(res.reason);
    var sigs = tx.transaction && tx.transaction.signatures;
    if (!isSignature(signature) || !sigs || sigs[0] !== signature) throw restoreError("transaction-mismatch");
    var senders = tipSenders(tx, res.currency);
    var names = Object.keys(senders);
    if (!names.length) throw restoreError("sender-unknown");
    if (!isPubkey(wallet) || names.indexOf(wallet) < 0) throw restoreError("wrong-wallet");

    // A wallet can restore only the rewards covered by its own contribution.
    var own = senders[wallet];
    if (own + 1e-9 < res.amount) {
      var ownUsd = res.paidUsd * own / res.amount;
      var ownLevel = tierForPaidUsd(ownUsd);
      if (res.currency === "SOL" && res.memoUsd && !(opts.pending && opts.pending.currency === "SOL" && Number(opts.pending.solAmount) > 0 && tierByUsd(opts.pending.usd))) {
        var t = tierByUsd(res.memoUsd);
        if (ownUsd + 1e-9 >= t.usd * 0.8) ownLevel = t.level;
      }
      ownLevel = Math.min(ownLevel, res.level);
      if (ownLevel < 1) throw restoreError("below-minimum");
      res = { ok: true, level: ownLevel, usd: tierByLevel(ownLevel).usd, currency: res.currency, amount: own, paidUsd: ownUsd, memoUsd: res.memoUsd };
    }
    if (typeof crypto === "undefined" || !crypto.getRandomValues) throw restoreError("crypto-unavailable");
    var nonceBytes = new Uint8Array(32);
    crypto.getRandomValues(nonceBytes);
    var nonce = Array.prototype.map.call(nonceBytes, function (b) { return (b < 16 ? "0" : "") + b.toString(16); }).join("");
    var now = Date.now();
    var message = [
      "EdgeVision: restore supporter rewards",
      "",
      "This message only proves that you own the wallet that sent this tip.",
      "Signing it does not send crypto or approve a transaction.",
      "",
      "Site: " + String(opts.origin || ""),
      "Tip transaction: " + signature,
      "Wallet: " + wallet,
      "Nonce: " + nonce,
      "Issued: " + new Date(now).toISOString(),
      "Expires: " + new Date(now + RESTORE_TTL).toISOString()
    ].join("\n");
    var challenge = Object.freeze({ message: message, wallet: wallet, signature: signature });
    restoreChallenges.set(challenge, { message: message, wallet: wallet, signature: signature, origin: String(opts.origin || ""), expires: now + RESTORE_TTL, result: res });
    return challenge;
  }

  function bytesOf(x) {
    try {
      if (!x) return null;
      if (typeof x === "string") { var d = b58decode(x); return d ? Uint8Array.from(d) : null; }
      if (x instanceof Uint8Array) return new Uint8Array(x);
      if (ArrayBuffer.isView(x)) return new Uint8Array(x.buffer, x.byteOffset, x.byteLength).slice();
      if (x instanceof ArrayBuffer) return new Uint8Array(x.slice(0));
      if (Array.isArray(x) || typeof x === "object") {
        var a = typeof x.toBytes === "function" ? x.toBytes() : (typeof x.length === "number" ? Array.from(x) : null);
        if (!a && typeof x === "object" && Object.keys(x).length && Object.keys(x).every(function (k) { return /^\d+$/.test(k); }))
          a = Object.keys(x).sort(function (m, n) { return Number(m) - Number(n); }).map(function (k) { return x[k]; });
        if (a && Array.from(a).every(function (v) { return Number.isInteger(v) && v >= 0 && v <= 255; })) return Uint8Array.from(a);
      }
    } catch (e) {}
    return null;
  }
  function sameBytes(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }
  function walletAddress(x) {
    if (!x) return "";
    try {
      if (typeof x === "string") return x;
      if (typeof x.toBase58 === "function") return x.toBase58();
      if (ArrayBuffer.isView(x) || Array.isArray(x)) return b58encode(x);
      var s = x.toString();
      return s === "[object Object]" ? "" : s;
    } catch (e) { return ""; }
  }

  // opts.fallback: async function returning a tweetnacl-compatible object, for browsers without WebCrypto Ed25519.
  // opts.forceFallback is used only by tests.
  async function verifyEd25519(pub, message, signature, opts) {
    opts = opts || {};
    var subtle = typeof crypto !== "undefined" && crypto.subtle;
    var key = null;
    if (subtle && !opts.forceFallback) {
      try { key = await subtle.importKey("raw", pub, { name: "Ed25519" }, false, ["verify"]); } catch (e) { key = null; }
    }
    if (key) {
      try { return !!(await subtle.verify({ name: "Ed25519" }, key, signature, message)); }
      catch (e) { return false; }
    }
    if (opts.fallback) {
      try {
        var lib = await opts.fallback();
        return !!(lib && lib.sign.detached.verify(message, signature, pub));
      } catch (e) { throw restoreError("crypto-unavailable"); }
    }
    throw restoreError("crypto-unavailable");
  }

  async function verifyRestoreSignature(challenge, signed, opts) {
    opts = opts || {};
    var data = challenge && typeof challenge === "object" ? restoreChallenges.get(challenge) : null;
    if (!data) throw restoreError("proof-required");
    restoreChallenges.delete(challenge); // one attempt per challenge
    if (Date.now() > data.expires) throw restoreError("challenge-expired");
    if (opts.origin != null && String(opts.origin) !== data.origin) throw restoreError("signature-invalid");
    if (!signed || typeof signed !== "object") throw restoreError("signature-invalid");
    var message = new TextEncoder().encode(data.message);
    var signature = bytesOf(signed.signature);
    if (!signature || signature.length !== 64) throw restoreError("signature-invalid");
    if (signed.publicKey && walletAddress(signed.publicKey) !== data.wallet) throw restoreError("wrong-wallet");
    if (signed.signedMessage && !sameBytes(bytesOf(signed.signedMessage), message)) throw restoreError("signature-invalid");
    var ok = await verifyEd25519(Uint8Array.from(b58decode(data.wallet)), message, signature, opts);
    if (!ok) throw restoreError("signature-invalid");
    if (Date.now() > data.expires) throw restoreError("challenge-expired");
    var proof = Object.freeze({ signature: data.signature, result: Object.freeze(data.result) });
    restoreProofs.set(proof, data);
    return proof;
  }

  function applyRestoredTip(record, proof) {
    var data = proof && typeof proof === "object" ? restoreProofs.get(proof) : null;
    if (!data) throw restoreError("proof-required");
    restoreProofs.delete(proof);
    if (Date.now() > data.expires) throw restoreError("challenge-expired");
    return applyTip(record, data.signature, data.result);
  }

  return {
    RECIPIENT: RECIPIENT, USDC_MINT: USDC_MINT, RPC_URLS: RPC_URLS, TIERS: TIERS, DECOR: DECOR, ROOMS: ROOMS,
    REMOTE_SKINS: REMOTE_SKINS, CABINET_SKINS: CABINET_SKINS,
    b58encode: b58encode, b58decode: b58decode, isPubkey: isPubkey, isSignature: isSignature, newReference: newReference,
    tierByUsd: tierByUsd, tierByLevel: tierByLevel, tierForPaidUsd: tierForPaidUsd, solAmountFor: solAmountFor,
    buildPayUrl: buildPayUrl, verifyTransaction: verifyTransaction, received: received, accountKeys: accountKeys,
    rpc: rpc, getTransaction: getTransaction, findByReference: findByReference,
    readMemos: readMemos, tipSenders: tipSenders, verifyEd25519: verifyEd25519, bytesOf: bytesOf, sameBytes: sameBytes, walletAddress: walletAddress,
    tipSenders: tipSenders, prepareRestore: prepareRestore, verifyRestoreSignature: verifyRestoreSignature, applyRestoredTip: applyRestoredTip, walletAddress: walletAddress, bytesOf: bytesOf,
    emptyRecord: emptyRecord, sanitizeRecord: sanitizeRecord, applyTip: applyTip, ticketsForLevel: ticketsForLevel, unlocked: unlocked
  };
});
