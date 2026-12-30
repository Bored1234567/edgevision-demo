/* EdgeVision Arcade — Better Games pack (v49)
   Upgraded classics + flagship games. All original names, art, levels and music made for EdgeVision.
   Load AFTER games-pack2.js and BEFORE arcade.js. Re-registers upgraded ids; adds flagship ids. */
(function () {
  "use strict";
  var G = window.EV_ARCADE_GAMES;
  if (!G || G.plus) return;
  var SFX = G.SFX;
  var mulberry32 = G.mulberry32;

  // ======================= shared toolkit =======================
  var K = {};
  K.clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  K.lerp = function (a, b, t) { return a + (b - a) * t; };
  K.dist = function (ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); };
  K.reduced = function () { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };
  K.kids = function () { return document.body.classList.contains("kids-mode"); };
  K.TAU = Math.PI * 2;

  K.rr = function (ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  };
  K.circle = function (ctx, x, y, r, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, K.TAU); ctx.fill(); };
  K.text = function (ctx, str, x, y, size, col, align, font) {
    ctx.font = "bold " + (size || 14) + "px " + (font || "monospace");
    ctx.textAlign = align || "center"; ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillText(str, x + 1.5, y + 1.5);
    ctx.fillStyle = col || "#fff"; ctx.fillText(str, x, y);
  };
  K.vgrad = function (ctx, x, y, w, h, stops) {
    var g = ctx.createLinearGradient(0, y, 0, y + h);
    for (var i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  };
  K.glow = function (ctx, x, y, r, col) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col); g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, K.TAU); ctx.fill();
  };
  K.scan = function (ctx, W, H) {
    ctx.fillStyle = "rgba(0,0,0,0.06)";
    for (var y = 0; y < H; y += 3) ctx.fillRect(0, y, W, 1);
  };
  K.shade = function (hex, f) {
    var n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    r = K.clamp(Math.round(r * f), 0, 255); g = K.clamp(Math.round(g * f), 0, 255); b = K.clamp(Math.round(b * f), 0, 255);
    return "rgb(" + r + "," + g + "," + b + ")";
  };

  // Edge detector: returns true on the frame a key goes down.
  K.edges = function () {
    var prev = {};
    return function (inp, key) { var now = !!inp[key], was = !!prev[key]; prev[key] = now; return now && !was; };
  };

  // Direction reader: keys, dpad taps (pendingDir) and swipes.
  K.dirs = function () {
    var from = null, swipe = null;
    return {
      pointer: function (nx, ny, type) {
        if (type === "down") { from = { x: nx, y: ny }; return null; }
        if (!from) return null;
        var dx = nx - from.x, dy = ny - from.y, out = null;
        if (Math.max(Math.abs(dx), Math.abs(dy)) > 0.05) {
          out = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
          from = { x: nx, y: ny };
        }
        if (type === "up") from = null;
        return out;
      },
      queue: function (d) { if (d) swipe = d; },
      takeSwipe: function () { var d = swipe; swipe = null; return d; },
      held: function (inp) {
        if (inp.left) return "left"; if (inp.right) return "right"; if (inp.up) return "up"; if (inp.down) return "down";
        return null;
      },
      read: function (inp) {
        var d = K.dirs.heldOf ? null : null;
        if (inp.left) d = "left"; else if (inp.right) d = "right"; else if (inp.up) d = "up"; else if (inp.down) d = "down";
        if (inp.pendingDir) { d = inp.pendingDir; inp.pendingDir = null; }
        if (swipe) { d = swipe; swipe = null; }
        return d;
      }
    };
  };

  // Particles
  K.fx = function () {
    var list = [];
    var api = {
      list: list,
      burst: function (x, y, col, n, spd, opt) {
        opt = opt || {};
        if (K.reduced()) n = Math.ceil((n || 10) * 0.4);
        for (var i = 0; i < (n || 10); i++) {
          var a = opt.angle != null ? opt.angle + (Math.random() - 0.5) * (opt.spread || 1) : Math.random() * K.TAU;
          var s = (0.4 + Math.random()) * (spd || 3);
          var life = (opt.life || 24) * (0.6 + Math.random() * 0.6);
          list.push({ x: x, y: y, vx: Math.cos(a) * s + (opt.vx || 0), vy: Math.sin(a) * s + (opt.vy || 0), life: life, max: life, col: Array.isArray(col) ? col[(Math.random() * col.length) | 0] : col, size: opt.size || 3, grav: opt.grav, shape: opt.shape || "sq", drag: opt.drag || 0.98 });
        }
        if (list.length > 420) list.splice(0, list.length - 420);
      },
      ring: function (x, y, col, r) { list.push({ x: x, y: y, ring: true, r: 2, maxR: r || 30, life: 18, max: 18, col: col }); },
      step: function (grav) {
        for (var i = list.length - 1; i >= 0; i--) {
          var p = list[i];
          if (p.ring) { p.r += (p.maxR - p.r) * 0.18; }
          else { p.x += p.vx; p.y += p.vy; p.vy += p.grav != null ? p.grav : (grav || 0); p.vx *= p.drag; p.vy *= p.drag; }
          if (--p.life <= 0) list.splice(i, 1);
        }
      },
      draw: function (ctx) {
        for (var i = 0; i < list.length; i++) {
          var p = list[i], a = K.clamp(p.life / (p.max * 0.7), 0, 1);
          ctx.globalAlpha = a;
          if (p.ring) { ctx.strokeStyle = p.col; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, K.TAU); ctx.stroke(); continue; }
          ctx.fillStyle = p.col;
          var s = p.size * (0.4 + 0.6 * p.life / p.max);
          if (p.shape === "circle") { ctx.beginPath(); ctx.arc(p.x, p.y, s / 2, 0, K.TAU); ctx.fill(); }
          else ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
        }
        ctx.globalAlpha = 1;
      }
    };
    return api;
  };

  // Floating score text
  K.floats = function () {
    var list = [];
    return {
      add: function (x, y, str, col, size) { list.push({ x: x, y: y, str: str, col: col || "#fff27a", life: 55, size: size || 14 }); },
      step: function () { for (var i = list.length - 1; i >= 0; i--) { list[i].y -= 0.55; if (--list[i].life <= 0) list.splice(i, 1); } },
      draw: function (ctx) { list.forEach(function (f) { ctx.globalAlpha = K.clamp(f.life / 25, 0, 1); K.text(ctx, f.str, f.x, f.y, f.size, f.col); }); ctx.globalAlpha = 1; }
    };
  };

  // Screen shake (restrained, disabled for reduced motion)
  K.shake = function () {
    var t = 0, mag = 0;
    return {
      hit: function (m, d) { if (K.reduced()) return; mag = Math.max(mag, m || 4); t = Math.max(t, d || 10); },
      apply: function (ctx) {
        if (t > 0) { t--; var m = mag * (t / (t + 4)); ctx.translate((Math.random() - 0.5) * m * 2, (Math.random() - 0.5) * m * 2); if (t === 0) mag = 0; }
      }
    };
  };

  // ---------- audio: richer effects + step-sequenced music, all gated by the arcade SFX/mute setting ----------
  var noiseBuf = null;
  function ctxOf() { try { return SFX.getCtx ? SFX.getCtx() : null; } catch (e) { return null; } }
  K.sound = function () { return !!SFX.isEnabled(); };
  K.tone = function (freq, dur, type, vol, slideTo, delay, attack) {
    if (!SFX.isEnabled()) return;
    try {
      var c = ctxOf(); if (!c) return;
      var t0 = c.currentTime + (delay || 0);
      var o = c.createOscillator(), g = c.createGain();
      o.type = type || "square";
      o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol || 0.07, t0 + (attack || 0.008));
      g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
      o.connect(g); g.connect(c.destination);
      o.start(t0); o.stop(t0 + dur + 0.02);
    } catch (e) {}
  };
  K.noise = function (dur, vol, freq, delay, type) {
    if (!SFX.isEnabled()) return;
    try {
      var c = ctxOf(); if (!c) return;
      if (!noiseBuf) {
        noiseBuf = c.createBuffer(1, c.sampleRate * 1, c.sampleRate);
        var d = noiseBuf.getChannelData(0);
        for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      var t0 = c.currentTime + (delay || 0);
      var src = c.createBufferSource(); src.buffer = noiseBuf;
      var f = c.createBiquadFilter(); f.type = type || "lowpass"; f.frequency.setValueAtTime(freq || 1200, t0);
      var g = c.createGain();
      g.gain.setValueAtTime(vol || 0.1, t0);
      g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
      src.connect(f); f.connect(g); g.connect(c.destination);
      src.start(t0); src.stop(t0 + dur + 0.02);
    } catch (e) {}
  };
  var SND = K.snd = {
    shoot: function () { K.tone(880, 0.08, "square", 0.05, 240); },
    laser: function () { K.tone(1400, 0.12, "sawtooth", 0.045, 300); },
    hit: function () { K.noise(0.12, 0.12, 1800); K.tone(200, 0.1, "sawtooth", 0.05, 70); },
    boom: function () { K.noise(0.45, 0.22, 700); K.tone(120, 0.4, "triangle", 0.12, 35); },
    coin: function () { K.tone(988, 0.06, "triangle", 0.07); K.tone(1319, 0.12, "triangle", 0.07, 0, 0.06); },
    jump: function () { K.tone(300, 0.12, "square", 0.05, 620); },
    land: function () { K.noise(0.06, 0.06, 500); },
    power: function () { [523, 659, 784, 1046].forEach(function (f, i) { K.tone(f, 0.1, "triangle", 0.07, 0, i * 0.05); }); },
    hurt: function () { K.tone(300, 0.25, "sawtooth", 0.08, 80); K.noise(0.15, 0.1, 900); },
    blip: function () { K.tone(660, 0.05, "square", 0.04); },
    select: function () { K.tone(520, 0.05, "triangle", 0.06, 780); },
    bounce: function () { K.tone(420, 0.05, "triangle", 0.06, 520); },
    step: function () { K.noise(0.04, 0.04, 800); },
    over: function () { [392, 330, 262, 196].forEach(function (f, i) { K.tone(f, 0.22, "sawtooth", 0.06, 0, i * 0.16); }); },
    win: function () { [523, 659, 784, 1046, 784, 1046, 1318].forEach(function (f, i) { K.tone(f, i === 6 ? 0.5 : 0.12, "triangle", 0.08, 0, i * 0.1); }); },
    levelup: function () { [659, 880, 1175].forEach(function (f, i) { K.tone(f, 0.14, "square", 0.05, 0, i * 0.08); }); }
  };

  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  /* Music: song = { bpm, bass:[midi|0...], lead:[...], drums:"k.h.s.h...", wave, bassWave, vol }
     Call tick() once per frame from update. Notes are scheduled ahead on the audio clock,
     so when the game stops updating (exit, game over, host pause) the music stops within ~0.15 s. */
  K.music = function (song) {
    var step = 0, next = 0, lastCall = 0, spb = 60 / (song.bpm || 120) / 2; // 8th notes
    var len = Math.max(song.bass ? song.bass.length : 0, song.lead ? song.lead.length : 0, song.drums ? song.drums.length : 0, 1);
    function play(c, t, i) {
      var master = song.vol || 1;
      if (song.bass) {
        var b = song.bass[i % song.bass.length];
        if (b) voice(c, t, mtof(b), spb * 0.9, song.bassWave || "triangle", 0.07 * master);
      }
      if (song.lead) {
        var l = song.lead[i % song.lead.length];
        if (l) voice(c, t, mtof(l), spb * (song.leadLen || 0.8), song.wave || "square", 0.035 * master);
      }
      if (song.arp) {
        var chord = song.arp[Math.floor(i / (song.arpEvery || 4)) % song.arp.length];
        if (chord && chord.length) voice(c, t, mtof(chord[i % chord.length]), spb * 0.5, "triangle", 0.03 * master);
      }
      if (song.drums) {
        var d = song.drums[i % song.drums.length];
        if (d === "k") { drum(c, t, 150, 40, 0.16, 0.18 * master); }
        else if (d === "s") { nz(c, t, 0.12, 0.09 * master, 1800, "bandpass"); }
        else if (d === "h") { nz(c, t, 0.04, 0.035 * master, 7000, "highpass"); }
      }
    }
    function voice(c, t, f, dur, type, vol) {
      var o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
    }
    function drum(c, t, f0, f1, dur, vol) {
      var o = c.createOscillator(), g = c.createGain();
      o.type = "sine"; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
    }
    function nz(c, t, dur, vol, freq, type) {
      if (!noiseBuf) {
        noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
        var d = noiseBuf.getChannelData(0);
        for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      var s = c.createBufferSource(); s.buffer = noiseBuf;
      var f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq;
      var g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      s.connect(f); f.connect(g); g.connect(c.destination); s.start(t); s.stop(t + dur + 0.02);
    }
    return {
      tick: function () {
        var now = performance.now();
        var gap = now - lastCall; lastCall = now;
        if (!SFX.isEnabled() || document.hidden) { next = 0; return; }
        var c = ctxOf(); if (!c) return;
        if (!next || gap > 250 || next < c.currentTime - 0.3) next = c.currentTime + 0.03;
        var guard = 0;
        while (next < c.currentTime + 0.15 && guard++ < 8) {
          try { play(c, next, step); } catch (e) {}
          next += spb; step = (step + 1) % (len * 4);
        }
      }
    };
  };

  // ---------- saved progress (separate key from arcade state) ----------
  K.load = function (id) {
    try { var r = localStorage.getItem("edgevision_plus_" + id); return r ? JSON.parse(r) : null; } catch (e) { return null; }
  };
  K.save = function (id, obj) { try { localStorage.setItem("edgevision_plus_" + id, JSON.stringify(obj)); } catch (e) {} };

  // ---------- pause helper for hosts without a pause button (room consoles): tap the top-right pause chip ----------
  // The arcade cabinet has its own Pause button; games still draw a small chip that toggles an internal pause.
  K.pauseCtl = function (W) {
    var paused = false, hostPaused = false;
    return {
      get paused() { return paused || hostPaused; },
      host: function (on) { hostPaused = !!on; },
      toggle: function () { paused = !paused; },
      // returns true if the pointer event hit the chip
      pointer: function (nx, ny, type, w, h) {
        if (type !== "down") return false;
        var x = nx * w, y = ny * h;
        var cx = w - 22, cy = 50;
        if (Math.abs(x - cx) < 20 && Math.abs(y - cy) < 18) { paused = !paused; K.snd.blip(); return true; }
        if (paused) { paused = false; return true; }
        return false;
      },
      draw: function (ctx, w, h) {
        var cx = w - 22, cy = 50;
        ctx.save();
        ctx.fillStyle = "rgba(0,0,0,0.45)"; K.rr(ctx, cx - 13, cy - 11, 26, 22, 6); ctx.fill();
        ctx.fillStyle = "#fff";
        if (paused) { ctx.beginPath(); ctx.moveTo(cx - 4, cy - 6); ctx.lineTo(cx + 6, cy); ctx.lineTo(cx - 4, cy + 6); ctx.fill(); }
        else { ctx.fillRect(cx - 5, cy - 6, 3.5, 12); ctx.fillRect(cx + 1.5, cy - 6, 3.5, 12); }
        if (paused && !hostPaused) {
          ctx.fillStyle = "rgba(5,3,12,0.66)"; ctx.fillRect(0, 0, w, h);
          K.text(ctx, "PAUSED", w / 2, h / 2 - 6, 30, "#fff");
          K.text(ctx, "Tap to resume", w / 2, h / 2 + 22, 14, "#ffcf56");
        }
        ctx.restore();
      }
    };
  };

  K.PLUS = [];
  K.add = function (def) { G.register(def); if (K.PLUS.indexOf(def.id) < 0) K.PLUS.push(def.id); };
  K.replace = function (def) { G.register(def); };
  K.G = G; K.SFX = SFX; K.rng = mulberry32;
  G.plusKit = K;
})();
