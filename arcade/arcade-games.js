/* EdgeVision Arcade — Engine Utilities & Games Part 1 (80s & 90s Floors)
   All games are original MIT-licensed works created for EdgeVision. */
(function () {
  "use strict";

  function mulberry32(seed) {
    var a = (seed >>> 0) || 1337;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hashSeed(str) {
    var h = 2166136261 >>> 0;
    var s = String(str || "edgevision");
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  var sfxEnabled = false;
  var audioCtx = null;
  function getAudioCtx() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      try { audioCtx.resume(); } catch (e) {}
    }
    return audioCtx;
  }

  function playTone(freq, dur, type, vol, slideTo) {
    if (!sfxEnabled) return;
    try {
      var ctx = getAudioCtx();
      if (!ctx) return;
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      osc.type = type || "square";
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), ctx.currentTime + dur);
      g.gain.setValueAtTime(vol || 0.08, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    } catch (e) {}
  }

  var SFX = {
    setEnabled: function (on) { sfxEnabled = !!on; if (on) getAudioCtx(); },
    isEnabled: function () { return sfxEnabled; },
    getCtx: getAudioCtx,
    shoot: function () { playTone(760, 0.07, "square", 0.06, 220); },
    hit: function () { playTone(180, 0.11, "sawtooth", 0.08, 60); },
    coin: function () { playTone(660, 0.06, "triangle", 0.08, 990); },
    jump: function () { playTone(280, 0.1, "square", 0.06, 560); },
    power: function () { playTone(440, 0.16, "triangle", 0.09, 880); },
    over: function () { playTone(320, 0.35, "sawtooth", 0.09, 95); },
    beat: function (f) { playTone(f || 520, 0.08, "triangle", 0.09, (f || 520) * 1.15); },
    win: function () {
      playTone(523, 0.1, "triangle", 0.09);
      setTimeout(function () { playTone(659, 0.1, "triangle", 0.09); }, 95);
      setTimeout(function () { playTone(784, 0.18, "triangle", 0.1); }, 190);
    }
  };

  var REGISTRY = {};

  function registerGame(def) {
    REGISTRY[def.id] = def;
  }

  // ==================== 1. STAR VIPER (80s Space Shooter) ====================
  registerGame({
    id: "star-viper",
    title: "Star Viper",
    floor: "80s",
    category: "action",
    twoPlayer: false,
    icon: "🚀",
    color: "#2be8ff",
    marquee: "linear-gradient(135deg,#00c3ff,#6b21ff)",
    controls: "dpad-a",
    hint: "Move: Arrows/WASD · Fire: Space/A · Grab orbs for spread shot & shield",
    ticketRate: 0.06,
    create: function (opts) {
      var W = 480, H = 360;
      var rng = mulberry32(opts.seed);
      var ship = { x: W / 2, y: H - 42, w: 26, h: 22, hp: 3, shield: 0, spread: 0, cd: 0, inv: 0 };
      var bullets = [], eBullets = [], enemies = [], stars = [], parts = [], drops = [];
      var score = 0, wave = 1, waveTimer = 0, over = false, frame = 0;
      for (var i = 0; i < 65; i++) stars.push({ x: rng() * W, y: rng() * H, s: 0.6 + rng() * 2.2 });

      function spawnWave() {
        var count = Math.min(18, 6 + wave * 2);
        for (var i = 0; i < count; i++) {
          var col = i % 6, row = Math.floor(i / 6);
          var isBoss = (wave % 3 === 0 && i === 0);
          enemies.push({
            x: isBoss ? W / 2 : 70 + col * 68,
            y: isBoss ? 55 : 44 + row * 38,
            vx: (isBoss ? 1.5 : 1 + wave * 0.14) * (rng() < 0.5 ? 1 : -1),
            hp: isBoss ? 10 + wave * 2 : (row === 0 ? 2 : 1),
            maxHp: isBoss ? 10 + wave * 2 : (row === 0 ? 2 : 1),
            r: isBoss ? 24 : 13,
            boss: isBoss,
            cd: 30 + Math.floor(rng() * 90),
            color: isBoss ? "#ff3fa4" : (row === 0 ? "#ffb547" : "#38f2b0")
          });
        }
      }
      spawnWave();

      function boom(x, y, col, n) {
        for (var i = 0; i < (n || 10); i++) {
          var a = rng() * Math.PI * 2, sp = 1 + rng() * 3.2;
          parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 22, col: col });
        }
      }

      return {
        width: W, height: H,
        update: function (inp) {
          if (over) return;
          frame++;
          var sp = 4.4;
          if (inp.left) ship.x -= sp;
          if (inp.right) ship.x += sp;
          if (inp.up) ship.y -= sp * 0.7;
          if (inp.down) ship.y += sp * 0.7;
          ship.x = Math.max(20, Math.min(W - 20, ship.x));
          ship.y = Math.max(H * 0.5, Math.min(H - 22, ship.y));
          if (ship.cd > 0) ship.cd--;
          if (ship.inv > 0) ship.inv--;
          if (ship.spread > 0) ship.spread--;

          if ((inp.a || inp.b || frame % 14 === 0) && ship.cd <= 0) {
            ship.cd = 10;
            SFX.shoot();
            bullets.push({ x: ship.x, y: ship.y - 14, vx: 0, vy: -7.5 });
            if (ship.spread > 0) {
              bullets.push({ x: ship.x - 8, y: ship.y - 10, vx: -1.7, vy: -7.2 });
              bullets.push({ x: ship.x + 8, y: ship.y - 10, vx: 1.7, vy: -7.2 });
            }
          }

          stars.forEach(function (st) { st.y += st.s; if (st.y > H) { st.y = 0; st.x = rng() * W; } });
          bullets.forEach(function (b) { b.x += b.vx; b.y += b.vy; });
          bullets = bullets.filter(function (b) { return b.y > -10 && b.x > -10 && b.x < W + 10; });

          eBullets.forEach(function (b) { b.x += b.vx; b.y += b.vy; });
          eBullets = eBullets.filter(function (b) { return b.y < H + 12 && b.x > -12 && b.x < W + 12; });

          enemies.forEach(function (e) {
            e.x += e.vx;
            if (e.x < e.r + 12 || e.x > W - e.r - 12) { e.vx *= -1; if (!e.boss) e.y += 10; }
            e.cd--;
            if (e.cd <= 0) {
              e.cd = Math.max(26, (e.boss ? 34 : 95) - wave * 4) + Math.floor(rng() * 45);
              var ang = Math.atan2(ship.y - e.y, ship.x - e.x);
              var spd = 2.6 + Math.min(2.2, wave * 0.16);
              eBullets.push({ x: e.x, y: e.y + e.r, vx: Math.cos(ang) * spd * 0.65, vy: Math.max(2.1, Math.sin(ang) * spd) });
            }
          });

          // Bullet hits
          for (var i = bullets.length - 1; i >= 0; i--) {
            var b = bullets[i];
            for (var j = enemies.length - 1; j >= 0; j--) {
              var e = enemies[j];
              if (Math.hypot(b.x - e.x, b.y - e.y) < e.r + 5) {
                bullets.splice(i, 1);
                e.hp--;
                boom(b.x, b.y, e.color, 4);
                if (e.hp <= 0) {
                  score += e.boss ? 500 : 100;
                  SFX.hit();
                  boom(e.x, e.y, e.color, e.boss ? 22 : 12);
                  if (rng() < 0.22 || e.boss) {
                    drops.push({ x: e.x, y: e.y, kind: rng() < 0.55 ? "spread" : "shield" });
                  }
                  enemies.splice(j, 1);
                }
                break;
              }
            }
          }

          // Drops
          for (var d = drops.length - 1; d >= 0; d--) {
            var dr = drops[d];
            dr.y += 2;
            if (Math.hypot(dr.x - ship.x, dr.y - ship.y) < 22) {
              SFX.power();
              if (dr.kind === "spread") ship.spread = 420;
              else ship.shield = 1;
              score += 50;
              drops.splice(d, 1);
            } else if (dr.y > H + 12) drops.splice(d, 1);
          }

          // Player hit
          if (ship.inv <= 0) {
            for (var k = eBullets.length - 1; k >= 0; k--) {
              if (Math.hypot(eBullets[k].x - ship.x, eBullets[k].y - ship.y) < 15) {
                eBullets.splice(k, 1);
                if (ship.shield > 0) { ship.shield = 0; ship.inv = 50; SFX.hit(); }
                else {
                  ship.hp--;
                  ship.inv = 70;
                  SFX.hit();
                  boom(ship.x, ship.y, "#ff3fa4", 16);
                  if (ship.hp <= 0) { over = true; SFX.over(); opts.onGameOver(score); return; }
                }
              }
            }
            for (var m = 0; m < enemies.length; m++) {
              if (enemies[m].y + enemies[m].r > ship.y - 10 && Math.abs(enemies[m].x - ship.x) < enemies[m].r + 12) {
                over = true; SFX.over(); opts.onGameOver(score); return;
              }
            }
          }

          parts.forEach(function (p) { p.x += p.vx; p.y += p.vy; p.life--; });
          parts = parts.filter(function (p) { return p.life > 0; });

          if (enemies.length === 0) {
            waveTimer++;
            if (waveTimer > 45) { wave++; waveTimer = 0; score += 150; spawnWave(); }
          }
          opts.onHud({ score: score, extra: "Wave " + wave + " · ♥" + ship.hp });
        },
        draw: function (ctx) {
          var A = window.EV_ARCADE_ART, S = A.S;
          // Deep space with nebula clouds and a ringed planet
          A.vgrad(ctx, 0, 0, W, H, [[0, "#04020c"], [0.55, "#0b0622"], [1, "#160a30"]]);
          ctx.save();
          ctx.globalAlpha = 0.55;
          A.glow(ctx, 110, 90, 130, "rgba(120,40,200,0.55)");
          A.glow(ctx, 380, 230, 150, "rgba(20,120,200,0.45)");
          A.glow(ctx, 250, 330, 120, "rgba(200,40,140,0.30)");
          ctx.restore();
          // ringed planet
          ctx.save(); ctx.translate(404, 70);
          A.glow(ctx, 0, 0, 46, "rgba(255,150,90,0.35)");
          ctx.fillStyle = "#c9663a"; ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#e8905a"; ctx.beginPath(); ctx.arc(-6, -6, 12, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#a34c2c"; ctx.fillRect(-18, 2, 36, 3); ctx.fillRect(-14, 10, 28, 2);
          ctx.strokeStyle = "rgba(255,214,150,0.8)"; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.ellipse(0, 0, 36, 9, -0.35, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
          stars.forEach(function (st, idx) {
            var tw = ((frame + idx * 7) % 60) < 30;
            ctx.fillStyle = idx % 5 === 0 ? "#ffe6a8" : (idx % 3 === 0 ? "#9fd8ff" : "#ffffff");
            var sz = st.s > 1.8 ? 2 : 1;
            ctx.globalAlpha = tw ? 0.95 : 0.55;
            ctx.fillRect(Math.round(st.x), Math.round(st.y), sz, sz);
            if (st.s > 2.4) { ctx.fillRect(Math.round(st.x) - 1, Math.round(st.y), 4, 1); ctx.fillRect(Math.round(st.x), Math.round(st.y) - 1, 1, 4); }
          });
          ctx.globalAlpha = 1;

          // Drops: spinning power capsules
          drops.forEach(function (d) {
            var spread = d.kind === "spread";
            A.glow(ctx, d.x, d.y, 16, spread ? "rgba(255,181,71,0.6)" : "rgba(43,232,255,0.6)");
            ctx.fillStyle = "#0b0820"; ctx.fillRect(d.x - 8, d.y - 8, 16, 16);
            ctx.fillStyle = spread ? "#ffb547" : "#2be8ff"; ctx.fillRect(d.x - 7, d.y - 7, 14, 14);
            ctx.fillStyle = spread ? "#ffe2a0" : "#c8fbff"; ctx.fillRect(d.x - 6, d.y - 6, 5, 2);
            ctx.fillStyle = "#090412"; ctx.font = "bold 10px monospace"; ctx.textAlign = "center";
            ctx.fillText(spread ? "S" : "O", d.x, d.y + 4);
          });

          // Enemies
          enemies.forEach(function (e) {
            var bob = Math.sin((frame + e.x) * 0.08) * 1.5;
            ctx.save(); ctx.translate(Math.round(e.x), Math.round(e.y + bob));
            if (e.boss) {
              A.glow(ctx, 0, 0, 40, "rgba(255,63,164,0.45)");
              A.spr(ctx, S.boss, -24, -15, 3, { k: "#1a0820", m: "#c4267f", q: "#ff6fc0", w: "#fff36b" });
              ctx.fillStyle = "#2b163b"; ctx.fillRect(-28, -e.r - 12, 56, 5);
              ctx.fillStyle = "#ff3fa4"; ctx.fillRect(-28, -e.r - 12, 56 * (e.hp / e.maxHp), 5);
              ctx.strokeStyle = "#fff"; ctx.lineWidth = 1; ctx.strokeRect(-28.5, -e.r - 12.5, 57, 6);
            } else {
              var pal = e.hp > 1 || e.color === "#ffb547" ? { k: "#1c0f08", m: "#d9821a", q: "#ffc65a", w: "#ffffff" } : { k: "#06180f", m: "#1f9a68", q: "#5cf0b0", w: "#ffffff" };
              if (e.color === "#ffb547") A.spr(ctx, S.alienA, -12, -9, 2, pal);
              else A.spr(ctx, S.alienB, -12, -8, 2, pal);
              if (e.maxHp > 1 && e.hp < e.maxHp) { ctx.fillStyle = "#fff"; ctx.fillRect(-4, -12, 8, 2); }
            }
            ctx.restore();
          });

          // Bullets
          bullets.forEach(function (b) {
            ctx.fillStyle = "rgba(94,245,255,0.35)"; ctx.fillRect(b.x - 3, b.y - 8, 6, 16);
            ctx.fillStyle = "#e8ffff"; ctx.fillRect(b.x - 1, b.y - 7, 2, 13);
          });
          eBullets.forEach(function (b) {
            A.glow(ctx, b.x, b.y, 9, "rgba(255,92,138,0.7)");
            ctx.fillStyle = "#ff5c8a"; ctx.fillRect(b.x - 3, b.y - 3, 6, 6);
            ctx.fillStyle = "#ffd6e4"; ctx.fillRect(b.x - 1, b.y - 1, 2, 2);
          });

          // Ship
          if (ship.inv % 6 < 4) {
            ctx.save(); ctx.translate(Math.round(ship.x), Math.round(ship.y));
            // engine flame
            var fl = 4 + (frame % 3) * 3;
            ctx.fillStyle = "#ff9f1a"; ctx.fillRect(-4, 12, 3, fl); ctx.fillRect(2, 12, 3, fl);
            ctx.fillStyle = "#fff3b0"; ctx.fillRect(-3, 12, 1, fl - 2); ctx.fillRect(3, 12, 1, fl - 2);
            A.glow(ctx, 0, 0, 26, "rgba(43,232,255,0.25)");
            A.spr(ctx, S.viper, -14, -14, 2, { k: "#04121c", w: "#e8ffff", c: "#22b8e6", r: "#ff3f6e", f: "#ffb547" });
            if (ship.shield > 0) {
              ctx.strokeStyle = "rgba(94,245,255," + (0.55 + 0.35 * Math.sin(frame * 0.2)) + ")";
              ctx.lineWidth = 2;
              ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.stroke();
              ctx.strokeStyle = "rgba(94,245,255,0.25)"; ctx.lineWidth = 5;
              ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.stroke();
            }
            ctx.restore();
          }

          parts.forEach(function (p) {
            ctx.fillStyle = p.col;
            ctx.globalAlpha = p.life / 22;
            var sz = p.life > 12 ? 4 : 2;
            ctx.fillRect(p.x, p.y, sz, sz);
            if (p.life > 16) { ctx.fillStyle = "#fff"; ctx.fillRect(p.x + 1, p.y + 1, 2, 2); }
          });
          ctx.globalAlpha = 1;
          A.scanlines(ctx, W, H, 0.08);
        }
      };
    }
  });

  // ==================== 2. METEOR DRIFT (80s Asteroid Shooter) ====================
  registerGame({
    id: "meteor-drift",
    title: "Meteor Drift",
    floor: "80s",
    category: "action",
    twoPlayer: false,
    icon: "☄️",
    color: "#ff9e3d",
    marquee: "linear-gradient(135deg,#ff6a00,#ff007a)",
    controls: "dpad-ab",
    hint: "Turn: Left/Right · Thrust: Up · Fire: Space/A · Dash: B",
    ticketRate: 0.06,
    create: function (opts) {
      var W = 480, H = 360;
      var rng = mulberry32(opts.seed);
      var ship = { x: W / 2, y: H / 2, vx: 0, vy: 0, a: -Math.PI / 2, hp: 3, inv: 80, cd: 0, dashCd: 0 };
      var rocks = [], bullets = [], parts = [];
      var score = 0, wave = 1, over = false, frame = 0;

      function addRock(x, y, r) {
        var ang = rng() * Math.PI * 2, sp = (0.9 + rng() * 1.4) * (r < 18 ? 1.5 : 1);
        var pts = [];
        for (var i = 0; i < 9; i++) {
          var pa = (i / 9) * Math.PI * 2;
          pts.push({ a: pa, d: r * (0.76 + rng() * 0.34) });
        }
        rocks.push({ x: x, y: y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, r: r, rot: 0, vr: (rng() - 0.5) * 0.05, pts: pts });
      }
      function spawnWave() {
        var n = Math.min(9, 3 + wave);
        for (var i = 0; i < n; i++) {
          var x = rng() < 0.5 ? rng() * 90 : W - rng() * 90;
          var y = rng() * H;
          addRock(x, y, 28);
        }
      }
      spawnWave();

      function wrap(o) {
        if (o.x < -20) o.x = W + 20; if (o.x > W + 20) o.x = -20;
        if (o.y < -20) o.y = H + 20; if (o.y > H + 20) o.y = -20;
      }

      return {
        width: W, height: H,
        update: function (inp) {
          frame++; ship.thrust = inp.up ? 6 : Math.max(0, (ship.thrust || 0) - 1);
          if (over) return;
          if (inp.left) ship.a -= 0.085;
          if (inp.right) ship.a += 0.085;
          if (inp.up) { ship.vx += Math.cos(ship.a) * 0.22; ship.vy += Math.sin(ship.a) * 0.22; }
          if (inp.b && ship.dashCd <= 0) {
            ship.vx += Math.cos(ship.a) * 4.5; ship.vy += Math.sin(ship.a) * 4.5;
            ship.dashCd = 90; ship.inv = Math.max(ship.inv, 18); SFX.power();
          }
          ship.vx *= 0.985; ship.vy *= 0.985;
          ship.x += ship.vx; ship.y += ship.vy; wrap(ship);
          if (ship.cd > 0) ship.cd--;
          if (ship.inv > 0) ship.inv--;
          if (ship.dashCd > 0) ship.dashCd--;

          if (inp.a && ship.cd <= 0) {
            ship.cd = 11; SFX.shoot();
            bullets.push({ x: ship.x + Math.cos(ship.a) * 14, y: ship.y + Math.sin(ship.a) * 14, vx: Math.cos(ship.a) * 7.2, vy: Math.sin(ship.a) * 7.2, life: 45 });
          }

          bullets.forEach(function (b) { b.x += b.vx; b.y += b.vy; wrap(b); b.life--; });
          bullets = bullets.filter(function (b) { return b.life > 0; });

          rocks.forEach(function (r) { r.x += r.vx; r.y += r.vy; r.rot += r.vr; wrap(r); });

          for (var i = bullets.length - 1; i >= 0; i--) {
            var b = bullets[i];
            for (var j = rocks.length - 1; j >= 0; j--) {
              var r = rocks[j];
              if (Math.hypot(b.x - r.x, b.y - r.y) < r.r + 3) {
                bullets.splice(i, 1);
                rocks.splice(j, 1);
                SFX.hit();
                score += r.r > 20 ? 50 : (r.r > 12 ? 100 : 150);
                for (var p = 0; p < 8; p++) {
                  var pa = rng() * Math.PI * 2;
                  parts.push({ x: r.x, y: r.y, vx: Math.cos(pa) * 2.5, vy: Math.sin(pa) * 2.5, life: 20 });
                }
                if (r.r > 14) { addRock(r.x, r.y, r.r * 0.56); addRock(r.x, r.y, r.r * 0.56); }
                break;
              }
            }
          }

          if (ship.inv <= 0) {
            for (var k = 0; k < rocks.length; k++) {
              if (Math.hypot(rocks[k].x - ship.x, rocks[k].y - ship.y) < rocks[k].r + 9) {
                ship.hp--; ship.inv = 90; ship.x = W / 2; ship.y = H / 2; ship.vx = 0; ship.vy = 0;
                SFX.hit();
                if (ship.hp <= 0) { over = true; SFX.over(); opts.onGameOver(score); return; }
                break;
              }
            }
          }

          parts.forEach(function (p) { p.x += p.vx; p.y += p.vy; p.life--; });
          parts = parts.filter(function (p) { return p.life > 0; });
          if (rocks.length === 0) { wave++; score += 200; spawnWave(); }
          opts.onHud({ score: score, extra: "Wave " + wave + " · ♥" + ship.hp });
        },
        draw: function (ctx) {
          var A = window.EV_ARCADE_ART, S = A.S;
          A.vgrad(ctx, 0, 0, W, H, [[0, "#03020a"], [1, "#0d0720"]]);
          // distant galaxy band
          ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(-0.5);
          ctx.globalAlpha = 0.35; A.glow(ctx, 0, 0, 200, "rgba(90,70,200,0.5)"); ctx.restore();
          for (var i = 0; i < 70; i++) {
            var sx = Math.floor(A.hash(i) * W), sy = Math.floor(A.hash(i + 99) * H);
            ctx.fillStyle = i % 6 === 0 ? "#ffd9a0" : "#cfe6ff";
            ctx.globalAlpha = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(performance.now() * 0.003 + i));
            ctx.fillRect(sx, sy, i % 9 === 0 ? 2 : 1, i % 9 === 0 ? 2 : 1);
          }
          ctx.globalAlpha = 1;
          // ringed moon in corner
          ctx.fillStyle = "#3b3558"; ctx.beginPath(); ctx.arc(40, 320, 26, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#524a78"; ctx.beginPath(); ctx.arc(32, 312, 6, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#2c2844"; ctx.beginPath(); ctx.arc(50, 328, 4, 0, Math.PI * 2); ctx.fill();

          rocks.forEach(function (r, ri) {
            ctx.beginPath();
            r.pts.forEach(function (pt, idx) {
              var px = r.x + Math.cos(pt.a + r.rot) * pt.d;
              var py = r.y + Math.sin(pt.a + r.rot) * pt.d;
              if (idx === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            });
            ctx.closePath();
            ctx.fillStyle = ri % 2 ? "#4a3a36" : "#3e3438"; ctx.fill();
            ctx.strokeStyle = "#c9a27a"; ctx.lineWidth = 2; ctx.stroke();
            // craters
            for (var c = 0; c < 3; c++) {
              var ca = r.rot * 1.3 + c * 2.1 + ri, cd = r.pts[0].d * (0.25 + 0.18 * c);
              var cx = r.x + Math.cos(ca) * cd, cy = r.y + Math.sin(ca) * cd;
              var cr = Math.max(2, r.pts[0].d * 0.16);
              ctx.fillStyle = "#2a2226"; ctx.beginPath(); ctx.arc(cx, cy, cr, 0, Math.PI * 2); ctx.fill();
              ctx.fillStyle = "#6b564c"; ctx.fillRect(cx - cr, cy - cr * 0.6, cr, 1);
            }
          });
          bullets.forEach(function (b) {
            A.glow(ctx, b.x, b.y, 8, "rgba(255,79,168,0.7)");
            ctx.fillStyle = "#ff4fa8"; ctx.fillRect(b.x - 2, b.y - 2, 5, 5);
            ctx.fillStyle = "#fff"; ctx.fillRect(b.x - 1, b.y - 1, 2, 2);
          });
          if (ship.inv % 6 < 4) {
            ctx.save(); ctx.translate(Math.round(ship.x), Math.round(ship.y)); ctx.rotate(ship.a + Math.PI / 2);
            if (ship.thrust > 0) {
              var fl = 6 + (frame % 3) * 3;
              ctx.fillStyle = "#ff9f1a"; ctx.fillRect(-3, 8, 6, fl);
              ctx.fillStyle = "#fff3b0"; ctx.fillRect(-1, 8, 2, fl - 3);
            }
            if (ship.dashCd > 40) A.glow(ctx, 0, 0, 26, "rgba(43,232,255,0.5)");
            A.spr(ctx, S.driftShip, -16, -12, 2, { k: "#04121c", w: "#e8ffff", c: "#22b8e6", f: "#ffb547" });
            ctx.restore();
          }
          parts.forEach(function (p) {
            ctx.fillStyle = "#ffd166"; ctx.fillRect(p.x, p.y, 3, 3);
            ctx.fillStyle = "#fff4cc"; ctx.fillRect(p.x + 1, p.y + 1, 1, 1);
          });
          A.scanlines(ctx, W, H, 0.08);
        }
      };
    }
  });

  // ==================== 3. NEON CHOMP (80s Original Synth Maze Chase) ====================
  registerGame({
    id: "neon-chomp",
    title: "Neon Chomp",
    floor: "80s",
    category: "puzzles",
    twoPlayer: false,
    icon: "💠",
    color: "#38f2b0",
    marquee: "linear-gradient(135deg,#00e699,#008cff)",
    controls: "dpad",
    hint: "Arrows/WASD or D-Pad · Collect data nodes, grab Power Orbs to zap drones!",
    ticketRate: 0.06,
    create: function (opts) {
      var W = 480, H = 360;
      var rng = mulberry32(opts.seed);
      var MAP_RAW = [
        "####################",
        "#o.......##.......o#",
        "#.###.##.##.##.###.#",
        "#..................#",
        "#.###.#.####.#.###.#",
        "#.....#..##..#.....#",
        "#####.## ## ##.#####",
        "    #.#      #.#    ",
        "#####.# #--# #.#####",
        "#.......#  #.......#",
        "#.###.#.####.#.###.#",
        "#o..#..........#..o#",
        "###.#.##.##.##.#.###",
        "#........##........#",
        "####################"
      ];
      var ROWS = MAP_RAW.length, COLS = MAP_RAW[0].length;
      var TILE = 24, OX = 0, OY = 0;
      var grid = [], totalDots = 0;
      function buildGrid() {
        grid = []; totalDots = 0;
        for (var r = 0; r < ROWS; r++) {
          var row = MAP_RAW[r].split("");
          for (var c = 0; c < COLS; c++) if (row[c] === "." || row[c] === "o") totalDots++;
          grid.push(row);
        }
      }
      buildGrid();

      var player = { x: 10 * TILE + 12, y: 11 * TILE + 12, dx: 1, dy: 0, wantDx: 1, wantDy: 0, hp: 3, power: 0 };
      var drones = [
        { x: 9 * TILE + 12, y: 7 * TILE + 12, dx: 1, dy: 0, col: "#ff3fa4" },
        { x: 10 * TILE + 12, y: 7 * TILE + 12, dx: -1, dy: 0, col: "#ffb547" },
        { x: 9 * TILE + 12, y: 9 * TILE + 12, dx: 0, dy: -1, col: "#9d6bff" },
        { x: 10 * TILE + 12, y: 9 * TILE + 12, dx: 0, dy: -1, col: "#ff5c5c" }
      ];
      var score = 0, level = 1, over = false, tick = 0;

      function isWall(c, r) {
        if (r < 0 || r >= ROWS) return true;
        if (c < 0 || c >= COLS) return false;
        return grid[r][c] === "#" || grid[r][c] === "-";
      }
      function canStep(x, y, dx, dy) {
        // x, y are tile centers; check the neighboring tile in the requested direction.
        var c = Math.floor(x / TILE) + dx, r = Math.floor(y / TILE) + dy;
        if (c < 0 || c >= COLS) return r >= 0 && r < ROWS && !isWall(Math.floor(x / TILE), r) && dy === 0;
        return !isWall(c, r);
      }

      var swipeFrom = null, swipeDir = null;
      return {
        width: W, height: H,
        onPointer: function (nx, ny, type) {
          if (type === "down") { swipeFrom = { x: nx, y: ny }; return; }
          if (!swipeFrom) return;
          var dx = nx - swipeFrom.x, dy = ny - swipeFrom.y;
          if (Math.max(Math.abs(dx), Math.abs(dy)) > 0.045) {
            swipeDir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
            swipeFrom = { x: nx, y: ny };
          }
          if (type === "up") swipeFrom = null;
        },
        update: function (inp) {
          if (over) return;
          tick++;
          if (swipeDir) { inp = Object.assign({}, inp, { pendingDir: swipeDir }); swipeDir = null; }
          // Queue the latest requested direction (tap, hold, key or swipe) until the next opening.
          var req = null;
          if (inp.left) req = [-1, 0];
          else if (inp.right) req = [1, 0];
          else if (inp.up) req = [0, -1];
          else if (inp.down) req = [0, 1];
          var pend = inp.pendingDir;
          if (pend) {
            if (pend === "left") req = [-1, 0];
            else if (pend === "right") req = [1, 0];
            else if (pend === "up") req = [0, -1];
            else if (pend === "down") req = [0, 1];
            inp.pendingDir = null;
          }
          if (req) { player.wantDx = req[0]; player.wantDy = req[1]; player.wantAge = 0; }
          else player.wantAge = (player.wantAge || 0) + 1;

          var sp = 2.0;
          function cxOf(x) { return Math.floor(x / TILE) * TILE + 12; }
          function cyOf(y) { return Math.floor(y / TILE) * TILE + 12; }
          function atCenter() { return Math.abs(player.x - cxOf(player.x)) < 0.01 && Math.abs(player.y - cyOf(player.y)) < 0.01; }
          function open(dx, dy) { return canStep(cxOf(player.x), cyOf(player.y), dx, dy); }
          var stopped = player.dx === 0 && player.dy === 0;
          // Reverse direction immediately, even between tile centers.
          if (!stopped && player.wantDx === -player.dx && player.wantDy === -player.dy) {
            player.dx = player.wantDx; player.dy = player.wantDy;
          }
          if (stopped && atCenter() && open(player.wantDx, player.wantDy)) {
            player.dx = player.wantDx; player.dy = player.wantDy;
          }
          if (!stopped || player.dx || player.dy) {
            var horiz = player.dx !== 0;
            var before = horiz ? player.x : player.y;
            var nx = player.x + player.dx * sp, ny = player.y + player.dy * sp;
            // Tile centers crossed during this step (including wrap-around tunnel).
            var centers = [];
            if (horiz) {
              for (var c = -1; c <= COLS; c++) centers.push(c * TILE + 12);
            } else {
              for (var rr = 0; rr < ROWS; rr++) centers.push(rr * TILE + 12);
            }
            var hit = null;
            centers.forEach(function (cc) {
              var after = horiz ? nx : ny;
              if (player.dx > 0 || player.dy > 0) { if (before < cc - 0.001 && after >= cc - 0.001) hit = hit === null ? cc : Math.min(hit, cc); }
              else { if (before > cc + 0.001 && after <= cc + 0.001) hit = hit === null ? cc : Math.max(hit, cc); }
            });
            if (hit !== null) {
              if (horiz) { player.x = hit; player.y = cyOf(player.y); }
              else { player.y = hit; player.x = cxOf(player.x); }
              if (player.x < 0) player.x += W;
              if (player.x >= W) player.x -= W;
              var wantTurn = (player.wantDx !== player.dx || player.wantDy !== player.dy);
              if (wantTurn && (player.wantDx !== 0 || player.wantDy !== 0) && open(player.wantDx, player.wantDy)) {
                player.dx = player.wantDx; player.dy = player.wantDy;
              }
              if (!open(player.dx, player.dy)) {
                // Blocked: take the queued turn if it opens, otherwise stop at the center.
                if (open(player.wantDx, player.wantDy) && (player.wantDx !== 0 || player.wantDy !== 0)) {
                  player.dx = player.wantDx; player.dy = player.wantDy;
                } else {
                  player.dx = 0; player.dy = 0;
                }
              }
            } else {
              player.x = nx; player.y = ny;
            }
          }
          if (player.x < 0) player.x = W - 2; if (player.x >= W) player.x = 2;

          var pc = Math.floor(player.x / TILE), pr = Math.floor(player.y / TILE);
          if (grid[pr] && (grid[pr][pc] === "." || grid[pr][pc] === "o")) {
            var big = grid[pr][pc] === "o";
            grid[pr][pc] = " ";
            totalDots--;
            score += big ? 50 : 10;
            if (big) { player.power = 360; SFX.power(); } else SFX.coin();
            if (totalDots <= 0) { level++; score += 300; buildGrid(); SFX.win(); }
          }
          if (player.power > 0) player.power--;

          var dsp = 1.5 + Math.min(0.8, (level - 1) * 0.15);
          drones.forEach(function (d) {
            var dcx = Math.floor(d.x / TILE) * TILE + 12;
            var dcy = Math.floor(d.y / TILE) * TILE + 12;
            if (Math.abs(d.x - dcx) <= 2 && Math.abs(d.y - dcy) <= 2) {
              var dirs = [{ dx: 1, dy: 0 }, { dx: -1, dy: 0 }, { dx: 0, dy: 1 }, { dx: 0, dy: -1 }].filter(function (v) {
                if (v.dx === -d.dx && v.dy === -d.dy) return false;
                return !isWall(Math.floor(dcx / TILE) + v.dx, Math.floor(dcy / TILE) + v.dy);
              });
              if (dirs.length) {
                var pick;
                if (rng() < 0.55) {
                  dirs.sort(function (a, b) {
                    var da = Math.hypot((dcx + a.dx * TILE) - player.x, (dcy + a.dy * TILE) - player.y);
                    var db = Math.hypot((dcx + b.dx * TILE) - player.x, (dcy + b.dy * TILE) - player.y);
                    return player.power > 0 ? db - da : da - db;
                  });
                  pick = dirs[0];
                } else pick = dirs[Math.floor(rng() * dirs.length)];
                d.dx = pick.dx; d.dy = pick.dy;
              } else { d.dx *= -1; d.dy *= -1; }
            }
            d.x += d.dx * (player.power > 0 ? dsp * 0.75 : dsp);
            d.y += d.dy * (player.power > 0 ? dsp * 0.75 : dsp);
            if (d.x < 0) d.x = W - 2; if (d.x >= W) d.x = 2;

            if (Math.hypot(d.x - player.x, d.y - player.y) < 15) {
              if (player.power > 0) {
                score += 200; SFX.hit();
                d.x = 9.5 * TILE; d.y = 7 * TILE + 12;
              } else {
                player.hp--; SFX.hit();
                player.x = 10 * TILE + 12; player.y = 11 * TILE + 12;
                player.dx = 1; player.dy = 0; player.wantDx = 1; player.wantDy = 0;
                if (player.hp <= 0) { over = true; SFX.over(); opts.onGameOver(score); }
              }
            }
          });
          opts.onHud({ score: score, extra: "Lv " + level + " · ♥" + player.hp });
        },
        draw: function (ctx) {
          var A = window.EV_ARCADE_ART, S = A.S;
          ctx.fillStyle = "#04030c"; ctx.fillRect(0, 0, W, H);
          // Maze floor tiles with faint circuit dots
          for (var r = 0; r < ROWS; r++) {
            for (var c = 0; c < COLS; c++) {
              var ch = grid[r][c], x = OX + c * TILE, y = OY + r * TILE;
              if (ch === "#") {
                // Beveled neon wall block: connects visually with neighbors
                var nU = r > 0 && MAP_RAW[r - 1].charAt(c) === "#";
                var nD = r < ROWS - 1 && MAP_RAW[r + 1].charAt(c) === "#";
                var nL = c > 0 && MAP_RAW[r].charAt(c - 1) === "#";
                var nR = c < COLS - 1 && MAP_RAW[r].charAt(c + 1) === "#";
                ctx.fillStyle = "#141a52"; ctx.fillRect(x, y, TILE, TILE);
                ctx.fillStyle = "#222c7a"; ctx.fillRect(x + 3, y + 3, TILE - 6, TILE - 6);
                ctx.fillStyle = "#2f3d9c"; ctx.fillRect(x + 5, y + 5, TILE - 10, 2);
                ctx.fillStyle = "#4d63ff";
                if (!nU) ctx.fillRect(x, y, TILE, 2);
                if (!nD) ctx.fillRect(x, y + TILE - 2, TILE, 2);
                if (!nL) ctx.fillRect(x, y, 2, TILE);
                if (!nR) ctx.fillRect(x + TILE - 2, y, 2, TILE);
                ctx.fillStyle = "#7f8dff";
                if (!nU) ctx.fillRect(x + 2, y + 2, TILE - 4, 1);
                if (!nL) ctx.fillRect(x + 2, y + 2, 1, TILE - 4);
                // circuit node
                if ((r * 7 + c * 3) % 4 === 0) { ctx.fillStyle = "#38f2b0"; ctx.fillRect(x + 10, y + 11, 4, 2); ctx.fillRect(x + 11, y + 10, 2, 4); }
              } else {
                if ((r + c) % 2 === 0) { ctx.fillStyle = "#07061a"; ctx.fillRect(x, y, TILE, TILE); }
                if (ch === ".") {
                  ctx.fillStyle = "#1d6b5a"; ctx.fillRect(x + 9, y + 9, 6, 6);
                  ctx.fillStyle = "#7cf7d4"; ctx.fillRect(x + 10, y + 10, 4, 4);
                  ctx.fillStyle = "#eafff8"; ctx.fillRect(x + 10, y + 10, 2, 2);
                } else if (ch === "o") {
                  var pulse = 5 + ((tick % 20) < 10 ? 2 : 0);
                  A.glow(ctx, x + 12, y + 12, 16, "rgba(255,207,86,0.55)");
                  A.spr(ctx, S.star, x + 12 - 5, y + 12 - 4, 1, { k: "#5a3a00", y: tick % 20 < 10 ? "#ffcf56" : "#fff4c2" });
                }
              }
            }
          }
          // Player chomp-bot, rotates to face direction
          var open = (tick % 12) < 6;
          var ang = player.dx === 1 ? 0 : player.dx === -1 ? Math.PI : player.dy === -1 ? -Math.PI / 2 : player.dy === 1 ? Math.PI / 2 : 0;
          ctx.save(); ctx.translate(Math.round(player.x), Math.round(player.y)); ctx.rotate(ang);
          A.glow(ctx, 0, 0, 18, player.power > 0 ? "rgba(255,255,255,0.35)" : "rgba(255,216,74,0.35)");
          A.spr(ctx, open ? S.chompOpen : S.chompShut, -14, -14, 2, { k: "#3a2a00", y: "#ffd84a" });
          ctx.restore();
          // Drones
          drones.forEach(function (d, di) {
            var scared = player.power > 0;
            var blink = scared && player.power < 90 && (tick % 12) < 6;
            ctx.save(); ctx.translate(Math.round(d.x), Math.round(d.y));
            var pal = scared ? { k: "#050a24", b: blink ? "#e8ecff" : "#2f55e0", w: "#ffffff" } : { k: "#12060c", m: d.col, w: "#ffffff" };
            var bob = (tick >> 2) % 2;
            if (scared) A.spr(ctx, S.droneScared, -12, -11 + bob, 2, pal);
            else A.spr(ctx, S.drone, -12, -11 + bob, 2, pal);
            if (!scared && d.dx) { ctx.fillStyle = "#1a1020"; ctx.fillRect(d.dx * 3 - 5, -3 + bob, 3, 3); ctx.fillRect(d.dx * 3 + 2, -3 + bob, 3, 3); }
            ctx.restore();
          });
          A.scanlines(ctx, W, H, 0.07);
        }
      };
    }
  });

  // ==================== 4. BRICK BREAKER '84 (80s Action/Puzzle) ====================
  registerGame({
    id: "brick-breaker",
    title: "Brick Breaker '84",
    floor: "80s",
    category: "puzzles",
    twoPlayer: false,
    icon: "🧱",
    color: "#ff3fa4",
    marquee: "linear-gradient(135deg,#ff3fa4,#ffb547)",
    controls: "lr-a",
    hint: "Move Paddle: Left/Right or drag screen · Launch: Space/A",
    ticketRate: 0.05,
    create: function (opts) {
      var W = 480, H = 360;
      var rng = mulberry32(opts.seed);
      var pad = { x: W / 2, w: 82, h: 12 };
      var balls = [{ x: W / 2, y: H - 48, vx: 3.1, vy: -3.6, stuck: true }];
      var bricks = [], drops = [];
      var score = 0, lives = 3, level = 1, over = false;
      var cols = ["#ff3fa4", "#ffb547", "#38f2b0", "#2be8ff", "#a270ff"];

      function buildBricks() {
        bricks = [];
        for (var r = 0; r < 5; r++) {
          for (var c = 0; c < 9; c++) {
            if (level > 1 && rng() < 0.14) continue;
            bricks.push({ x: 24 + c * 48, y: 42 + r * 22, w: 44, h: 16, hp: r === 0 ? 2 : 1, col: cols[r % cols.length] });
          }
        }
      }
      buildBricks();

      return {
        width: W, height: H,
        onPointer: function (nx, ny, type) {
          if (type === "move" || type === "down") pad.x = Math.max(pad.w / 2, Math.min(W - pad.w / 2, nx * W));
          if (type === "down") balls.forEach(function (b) { b.stuck = false; });
        },
        update: function (inp) {
          if (over) return;
          if (inp.left) pad.x -= 6.2;
          if (inp.right) pad.x += 6.2;
          pad.x = Math.max(pad.w / 2, Math.min(W - pad.w / 2, pad.x));
          if (inp.a) balls.forEach(function (b) { b.stuck = false; });

          for (var i = balls.length - 1; i >= 0; i--) {
            var b = balls[i];
            if (b.stuck) { b.x = pad.x; b.y = H - 44; continue; }
            b.x += b.vx; b.y += b.vy;
            if (b.x < 7 || b.x > W - 7) { b.vx *= -1; SFX.coin(); }
            if (b.y < 7) { b.vy *= -1; SFX.coin(); }
            if (b.vy > 0 && b.y >= H - 36 && b.y <= H - 20 && Math.abs(b.x - pad.x) < pad.w / 2 + 6) {
              var off = (b.x - pad.x) / (pad.w / 2);
              b.vx = off * 5.2; b.vy = -Math.max(3.4, Math.abs(b.vy));
              SFX.jump();
            }
            for (var j = bricks.length - 1; j >= 0; j--) {
              var br = bricks[j];
              if (b.x + 6 > br.x && b.x - 6 < br.x + br.w && b.y + 6 > br.y && b.y - 6 < br.y + br.h) {
                b.vy *= -1; br.hp--; SFX.hit();
                if (br.hp <= 0) {
                  score += 40;
                  if (rng() < 0.18) drops.push({ x: br.x + br.w / 2, y: br.y, kind: rng() < 0.5 ? "wide" : "multi" });
                  bricks.splice(j, 1);
                }
                break;
              }
            }
            if (b.y > H + 12) balls.splice(i, 1);
          }

          if (balls.length === 0) {
            lives--; SFX.hit(); pad.w = 82;
            if (lives <= 0) { over = true; SFX.over(); opts.onGameOver(score); return; }
            balls.push({ x: pad.x, y: H - 44, vx: 3.1, vy: -3.6, stuck: true });
          }

          for (var d = drops.length - 1; d >= 0; d--) {
            var dr = drops[d]; dr.y += 2.3;
            if (dr.y >= H - 36 && Math.abs(dr.x - pad.x) < pad.w / 2 + 10) {
              SFX.power();
              if (dr.kind === "wide") pad.w = Math.min(130, pad.w + 26);
              else balls.push({ x: pad.x, y: H - 48, vx: -3.2, vy: -3.8, stuck: false });
              drops.splice(d, 1);
            } else if (dr.y > H + 10) drops.splice(d, 1);
          }

          if (bricks.length === 0) {
            level++; score += 250; buildBricks(); SFX.win();
            balls = [{ x: pad.x, y: H - 44, vx: 3.4, vy: -3.9, stuck: true }];
          }
          opts.onHud({ score: score, extra: "Lv " + level + " · ♥" + lives });
        },
        draw: function (ctx) {
          var A = window.EV_ARCADE_ART;
          // Retro grid backdrop with horizon glow
          A.vgrad(ctx, 0, 0, W, H, [[0, "#12062a"], [0.6, "#1d0a3a"], [1, "#07030f"]]);
          ctx.strokeStyle = "rgba(255,63,164,0.16)"; ctx.lineWidth = 1;
          for (var gx = 0; gx <= W; gx += 24) { ctx.beginPath(); ctx.moveTo(gx + 0.5, 0); ctx.lineTo(gx + 0.5, H); ctx.stroke(); }
          for (var gy = 0; gy <= H; gy += 24) { ctx.beginPath(); ctx.moveTo(0, gy + 0.5); ctx.lineTo(W, gy + 0.5); ctx.stroke(); }
          A.glow(ctx, W / 2, H, 260, "rgba(43,232,255,0.18)");
          // side neon rails
          ctx.fillStyle = "#ff3fa4"; ctx.fillRect(0, 0, 3, H); ctx.fillRect(W - 3, 0, 3, H);

          bricks.forEach(function (br) {
            ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.fillRect(br.x + 2, br.y + 3, br.w, br.h);
            ctx.fillStyle = br.col; ctx.fillRect(br.x, br.y, br.w, br.h);
            ctx.fillStyle = "rgba(255,255,255,0.45)"; ctx.fillRect(br.x + 1, br.y + 1, br.w - 2, 2);
            ctx.fillStyle = "rgba(255,255,255,0.22)"; ctx.fillRect(br.x + 1, br.y + 1, 2, br.h - 2);
            ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.fillRect(br.x + 1, br.y + br.h - 3, br.w - 2, 2);
            ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.fillRect(br.x + br.w - 3, br.y + 1, 2, br.h - 2);
            // brick mortar notch
            ctx.fillStyle = "rgba(0,0,0,0.18)"; ctx.fillRect(br.x + br.w / 2, br.y + 3, 1, br.h - 6);
            if (br.hp > 1) {
              ctx.fillStyle = "#ffffff"; ctx.fillRect(br.x + 4, br.y + br.h / 2 - 1, br.w - 8, 2);
              ctx.strokeStyle = "rgba(255,255,255,0.8)"; ctx.lineWidth = 1; ctx.strokeRect(br.x + 1.5, br.y + 1.5, br.w - 3, br.h - 3);
            }
          });
          drops.forEach(function (d) {
            var wide = d.kind === "wide";
            ctx.fillStyle = "#0b0820"; ctx.fillRect(d.x - 12, d.y - 7, 24, 14);
            ctx.fillStyle = wide ? "#38f2b0" : "#ffb547"; ctx.fillRect(d.x - 11, d.y - 6, 22, 12);
            ctx.fillStyle = "rgba(255,255,255,0.5)"; ctx.fillRect(d.x - 10, d.y - 5, 20, 2);
            ctx.fillStyle = "#081018"; ctx.font = "bold 9px monospace"; ctx.textAlign = "center";
            ctx.fillText(wide ? "WIDE" : "x2", d.x, d.y + 3);
          });
          // Paddle: metallic with end caps
          var px = pad.x - pad.w / 2, py = H - 30;
          ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(px + 2, py + 3, pad.w, pad.h);
          ctx.fillStyle = "#1490c8"; ctx.fillRect(px, py, pad.w, pad.h);
          ctx.fillStyle = "#7fe9ff"; ctx.fillRect(px + 2, py + 1, pad.w - 4, 3);
          ctx.fillStyle = "#0b5a86"; ctx.fillRect(px + 2, py + pad.h - 3, pad.w - 4, 2);
          ctx.fillStyle = "#ff3fa4"; ctx.fillRect(px, py, 6, pad.h); ctx.fillRect(px + pad.w - 6, py, 6, pad.h);
          ctx.fillStyle = "#ffd1ec"; ctx.fillRect(px + 1, py + 1, 4, 2); ctx.fillRect(px + pad.w - 5, py + 1, 4, 2);
          balls.forEach(function (b) {
            A.glow(ctx, b.x, b.y, 14, "rgba(255,255,255,0.45)");
            ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(b.x, b.y, 6, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#bfe8ff"; ctx.beginPath(); ctx.arc(b.x + 1.5, b.y + 1.5, 3.5, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#ffffff"; ctx.fillRect(b.x - 3, b.y - 3, 2, 2);
          });
          A.scanlines(ctx, W, H, 0.08);
        }
      };
    }
  });

  // ==================== 5. TURBO BRAWL (90s Street Fighting, 1P & 2P!) ====================
  registerGame({
    id: "turbo-brawl",
    title: "Turbo Brawl",
    floor: "90s",
    category: "action",
    twoPlayer: true,
    icon: "🥊",
    color: "#ff4757",
    marquee: "linear-gradient(135deg,#ff3838,#ff9f1a)",
    controls: "fight",
    hint: "1P: A/D Move, W Jump, F Punch, G Blast · 2P: Arrows + K/L",
    ticketRate: 0.08,
    create: function (opts) {
      var W = 480, H = 360, FLOOR = 305;
      var rng = mulberry32(opts.seed);
      var twoP = !!opts.twoPlayer;
      var score = 0, round = 1, p1Wins = 0, p2Wins = 0, over = false, roundDelay = 0;
      var blasts = [], sparks = [];

      function mkFighter(x, face, col, name) {
        return { x: x, y: FLOOR, vx: 0, vy: 0, face: face, col: col, name: name, hp: 100, atk: 0, cd: 0, energy: 40, hurt: 0 };
      }
      var p1 = mkFighter(120, 1, "#2be8ff", "P1");
      var p2 = mkFighter(360, -1, "#ff3fa4", twoP ? "P2" : "CPU");

      function resetRound() {
        p1.x = 120; p1.y = FLOOR; p1.hp = 100; p1.vx = 0; p1.vy = 0; p1.energy = 50;
        p2.x = 360; p2.y = FLOOR; p2.hp = 100; p2.vx = 0; p2.vy = 0; p2.energy = 50;
        blasts = [];
      }

      function hitCheck(att, def, dmg, range) {
        if (Math.abs(att.x - def.x) < range && Math.abs(att.y - def.y) < 55) {
          def.hp = Math.max(0, def.hp - dmg);
          def.hurt = 14;
          def.vx = att.face * 5.5;
          att.energy = Math.min(100, att.energy + 16);
          if (att === p1) score += dmg * 10;
          SFX.hit();
          for (var i = 0; i < 8; i++) sparks.push({ x: def.x, y: def.y - 38, vx: (rng() - 0.5) * 6, vy: (rng() - 0.5) * 6, life: 16 });
        }
      }

      function stepFighter(f, opp, moveL, moveR, jump, punch, blast) {
        f.face = opp.x >= f.x ? 1 : -1;
        if (f.hurt > 0) f.hurt--;
        if (f.atk > 0) f.atk--;
        if (f.cd > 0) f.cd--;
        if (f.hurt <= 0) {
          if (moveL) f.vx = -3.8;
          else if (moveR) f.vx = 3.8;
          else f.vx *= 0.7;
          if (jump && f.y >= FLOOR) { f.vy = -10.5; SFX.jump(); }
          if (punch && f.cd <= 0) { f.atk = 12; f.cd = 20; hitCheck(f, opp, 11, 56); }
          if (blast && f.energy >= 40 && f.cd <= 0) {
            f.energy -= 40; f.cd = 28; SFX.shoot();
            blasts.push({ x: f.x + f.face * 24, y: f.y - 36, vx: f.face * 6.8, owner: f, col: f.col });
          }
        }
        f.vy += 0.55;
        f.x = Math.max(36, Math.min(W - 36, f.x + f.vx));
        f.y = Math.min(FLOOR, f.y + f.vy);
        if (f.y >= FLOOR) f.vy = 0;
        f.energy = Math.min(100, f.energy + 0.12);
      }

      return {
        width: W, height: H,
        update: function (inp) {
          if (over) return;
          if (roundDelay > 0) { roundDelay--; if (roundDelay === 0) resetRound(); return; }
          stepFighter(p1, p2, inp.left, inp.right, inp.up, inp.a, inp.b);

          if (twoP) {
            stepFighter(p2, p1, inp.p2Left, inp.p2Right, inp.p2Up, inp.p2A, inp.p2B);
          } else {
            var dist = p1.x - p2.x;
            var aiL = dist < -48, aiR = dist > 48;
            var aiJ = rng() < 0.012, aiP = Math.abs(dist) < 58 && rng() < 0.09, aiB = p2.energy >= 50 && Math.abs(dist) > 130 && rng() < 0.03;
            stepFighter(p2, p1, aiL, aiR, aiJ, aiP, aiB);
          }

          // Body collision: fighters can't walk through each other or stack on top of each other.
          var gap = p2.x - p1.x;
          if (Math.abs(gap) < 58 && Math.abs(p1.y - p2.y) < 60) {
            var dir = gap >= 0 ? 1 : -1;
            var left = dir > 0 ? p1 : p2, right = dir > 0 ? p2 : p1;
            var push = (58 - Math.abs(gap)) / 2;
            left.x -= push; right.x += push;
            if (left.x < 36) { left.x = 36; right.x = 94; }
            if (right.x > W - 36) { right.x = W - 36; left.x = W - 94; }
          }

          for (var i = blasts.length - 1; i >= 0; i--) {
            var b = blasts[i]; b.x += b.vx;
            var tgt = b.owner === p1 ? p2 : p1;
            if (Math.abs(b.x - tgt.x) < 22 && Math.abs(b.y - (tgt.y - 34)) < 36) {
              hitCheck(b.owner, tgt, 16, 999);
              blasts.splice(i, 1);
            } else if (b.x < -20 || b.x > W + 20) blasts.splice(i, 1);
          }

          sparks.forEach(function (s) { s.x += s.vx; s.y += s.vy; s.life--; });
          sparks = sparks.filter(function (s) { return s.life > 0; });

          if (p1.hp <= 0 || p2.hp <= 0) {
            if (p2.hp <= 0) { p1Wins++; score += 350; SFX.win(); }
            else { p2Wins++; SFX.over(); }
            round++;
            if (p1Wins >= 2 || p2Wins >= 2) {
              over = true;
              opts.onGameOver(score, twoP ? (p1Wins >= 2 ? "Player 1 Wins!" : "Player 2 Wins!") : (p1Wins >= 2 ? "Champion!" : "KO'd!"));
              return;
            }
            roundDelay = 55;
          }
          opts.onHud({ score: score, extra: "Rd " + round + " · " + p1Wins + "-" + p2Wins });
        },
        draw: function (ctx) {
          var A = window.EV_ARCADE_ART, S = A.S;
          var t = performance.now() / 1000;
          // Night sky
          A.vgrad(ctx, 0, 0, W, 200, [[0, "#0a0626"], [0.6, "#2a0f4a"], [1, "#5a1d5e"]]);
          // moon
          A.glow(ctx, 392, 58, 50, "rgba(255,230,180,0.35)");
          ctx.fillStyle = "#ffe9b8"; ctx.beginPath(); ctx.arc(392, 58, 20, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#e8cf9a"; ctx.fillRect(384, 52, 5, 4); ctx.fillRect(398, 64, 6, 4); ctx.fillRect(390, 68, 3, 3);
          // stars
          for (var i = 0; i < 26; i++) { ctx.fillStyle = "rgba(255,255,255,0.7)"; ctx.fillRect(Math.floor(A.hash(i) * W), Math.floor(A.hash(i + 40) * 90), 1, 1); }
          // far skyline
          for (var b = 0; b < 16; b++) {
            var bw = 22 + Math.floor(A.hash(b + 3) * 22), bh = 40 + Math.floor(A.hash(b + 9) * 70);
            var bx = b * 31 - 6;
            ctx.fillStyle = "#1d1040"; ctx.fillRect(bx, 200 - bh, bw, bh);
            for (var wy = 200 - bh + 6; wy < 196; wy += 9) {
              for (var wx = bx + 4; wx < bx + bw - 4; wx += 7) {
                if (A.hash(wx * 3 + wy) > 0.45) { ctx.fillStyle = A.hash(wx + wy * 2) > 0.5 ? "#ffcf6b" : "#6bd8ff"; ctx.fillRect(wx, wy, 3, 4); }
              }
            }
          }
          // near buildings with neon signs
          ctx.fillStyle = "#120a28"; ctx.fillRect(0, 150, 70, 110); ctx.fillRect(410, 140, 70, 120);
          ctx.fillStyle = "#1a1036"; ctx.fillRect(74, 176, 60, 84); ctx.fillRect(346, 170, 60, 90);
          for (var q = 0; q < 5; q++) { ctx.fillStyle = "#ffb85a"; ctx.fillRect(8 + (q % 2) * 30, 160 + Math.floor(q / 2) * 22, 14, 10); ctx.fillRect(424 + (q % 2) * 30, 152 + Math.floor(q / 2) * 22, 14, 10); }
          // neon signs
          var flick = Math.sin(t * 9) > -0.85;
          ctx.fillStyle = flick ? "#ff3fa4" : "#6e1c4c"; ctx.fillRect(10, 118, 50, 24);
          ctx.fillStyle = "#1a0820"; ctx.font = "bold 11px monospace"; ctx.textAlign = "center"; ctx.fillStyle = "#fff"; ctx.fillText("BRAWL", 35, 134);
          ctx.fillStyle = "#2be8ff"; ctx.fillRect(420, 104, 50, 26);
          ctx.fillStyle = "#04202a"; ctx.fillText("TURBO", 445, 121);
          ctx.fillStyle = "#ffcf56"; ctx.fillRect(84, 150, 40, 18); ctx.fillStyle = "#2a1a00"; ctx.fillText("KO!", 104, 163);
          // string lights
          ctx.strokeStyle = "rgba(255,255,255,0.25)"; ctx.beginPath(); ctx.moveTo(0, 92); ctx.quadraticCurveTo(W / 2, 118, W, 90); ctx.stroke();
          for (var li = 0; li < 14; li++) {
            var lx = 12 + li * 35, ly = 92 + Math.sin((lx / W) * Math.PI) * 22 - (lx / W) * 2;
            ctx.fillStyle = ["#ff3fa4", "#ffcf56", "#38f2b0", "#2be8ff"][li % 4];
            ctx.fillRect(lx, ly, 4, 6);
          }
          // crowd behind barrier
          ctx.fillStyle = "#0c0718"; ctx.fillRect(0, 214, W, 46);
          for (var cI = 0; cI < 30; cI++) {
            var cxp = cI * 16 + 4, bob = Math.round(Math.sin(t * 4 + cI) * 2);
            var cc = ["#3a2456", "#4a2a5e", "#2e2a5a", "#52305a"][cI % 4];
            ctx.fillStyle = cc;
            ctx.fillRect(cxp, 232 + bob, 12, 28);
            ctx.beginPath(); ctx.arc(cxp + 6, 228 + bob, 6, 0, Math.PI * 2); ctx.fill();
            if (cI % 5 === 2) { ctx.fillRect(cxp + 1, 214 + bob, 3, 14); ctx.fillRect(cxp + 9, 216 + bob, 3, 12); }
          }
          // barrier rail
          ctx.fillStyle = "#6a5a8a"; ctx.fillRect(0, 252, W, 4);
          ctx.fillStyle = "#3a3058"; for (var rp = 0; rp < W; rp += 40) ctx.fillRect(rp, 252, 3, 12);
          // arena floor with perspective tiles
          A.vgrad(ctx, 0, 260, W, H - 260, [[0, "#3a2050"], [1, "#1a0e2a"]]);
          ctx.strokeStyle = "rgba(255,120,220,0.22)"; ctx.lineWidth = 1;
          for (var fx = -240; fx <= W + 240; fx += 40) { ctx.beginPath(); ctx.moveTo(W / 2 + (fx - W / 2) * 0.55, 260); ctx.lineTo(fx, H); ctx.stroke(); }
          for (var fy = 260, step = 6; fy < H; step *= 1.5) { fy += step; ctx.beginPath(); ctx.moveTo(0, fy); ctx.lineTo(W, fy); ctx.stroke(); }
          ctx.fillStyle = "#ff3fa4"; ctx.fillRect(0, 260, W, 2);
          // center emblem
          ctx.strokeStyle = "rgba(255,207,86,0.35)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(W / 2, 330, 70, 14, 0, 0, Math.PI * 2); ctx.stroke();

          // HUD bars, framed
          function bar(x, y, w, h, frac, col, rightAlign) {
            ctx.fillStyle = "#0a0614"; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
            ctx.fillStyle = "#2a1938"; ctx.fillRect(x, y, w, h);
            ctx.fillStyle = col;
            if (rightAlign) ctx.fillRect(x + w * (1 - frac), y, w * frac, h); else ctx.fillRect(x, y, w * frac, h);
            ctx.fillStyle = "rgba(255,255,255,0.35)";
            if (rightAlign) ctx.fillRect(x + w * (1 - frac), y, w * frac, 2); else ctx.fillRect(x, y, w * frac, 2);
            ctx.strokeStyle = "#d8c8ff"; ctx.lineWidth = 1; ctx.strokeRect(x - 1.5, y - 1.5, w + 3, h + 3);
          }
          bar(24, 16, 176, 14, p1.hp / 100, p1.hp > 30 ? "#ffd23f" : "#ff4757", false);
          bar(W - 200, 16, 176, 14, p2.hp / 100, p2.hp > 30 ? "#ffd23f" : "#ff4757", true);
          bar(24, 36, 110, 6, p1.energy / 100, "#2be8ff", false);
          bar(W - 134, 36, 110, 6, p2.energy / 100, "#2be8ff", true);
          // portraits
          ctx.fillStyle = "#0a0614"; ctx.fillRect(2, 12, 20, 30); ctx.fillRect(W - 22, 12, 20, 30);
          ctx.fillStyle = "#2be8ff"; ctx.fillRect(4, 14, 16, 26); ctx.fillStyle = "#ff3fa4"; ctx.fillRect(W - 20, 14, 16, 26);
          ctx.fillStyle = "#f1b98a"; ctx.fillRect(7, 20, 10, 10); ctx.fillRect(W - 17, 20, 10, 10);
          ctx.fillStyle = "#1b4fd8"; ctx.fillRect(5, 15, 14, 5); ctx.fillStyle = "#c81e3a"; ctx.fillRect(W - 19, 15, 14, 5);
          ctx.fillStyle = "#fff"; ctx.font = "bold 10px monospace"; ctx.textAlign = "left"; ctx.fillText("P1", 26, 12);
          ctx.textAlign = "right"; ctx.fillText(twoP ? "P2" : "CPU", W - 26, 12);
          // round pips
          for (var pw = 0; pw < 2; pw++) {
            ctx.fillStyle = pw < p1Wins ? "#ffd23f" : "#3a2c50"; ctx.beginPath(); ctx.arc(W / 2 - 16 - pw * 12, 22, 4, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = pw < p2Wins ? "#ffd23f" : "#3a2c50"; ctx.beginPath(); ctx.arc(W / 2 + 16 + pw * 12, 22, 4, 0, Math.PI * 2); ctx.fill();
          }
          ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.font = "bold 11px monospace"; ctx.fillText("VS", W / 2, 26);

          [p1, p2].forEach(function (f, fi) {
            var airborne = f.y < FLOOR - 1;
            var pose = f.hurt > 0 ? S.fighter.hurt : (airborne ? S.fighter.jump : (f.atk > 0 ? S.fighter.punch : S.fighter.idle));
            var pal = fi === 0
              ? { k: "#0a0814", h: "#2a1a10", s: "#f1b98a", e: "#1a1020", t: "#2364e0", w: "#e8f4ff", b: "#ffd23f", g: "#d8302a", p: "#e8e8f0" }
              : { k: "#0a0814", h: "#d8d0c0", s: "#c98a62", e: "#1a1020", t: "#d8264a", w: "#ffd23f", b: "#ffd23f", g: "#20202a", p: "#2a2a3a" };
            var sc = 4;
            var bobY = (!airborne && f.atk <= 0 && Math.abs(f.vx) < 0.5) ? Math.round(Math.sin(t * 6 + fi) * 1) : 0;
            // shadow
            ctx.fillStyle = "rgba(0,0,0,0.4)"; ctx.beginPath(); ctx.ellipse(f.x, FLOOR + 3, 26, 6, 0, 0, Math.PI * 2); ctx.fill();
            ctx.save(); ctx.translate(Math.round(f.x), Math.round(f.y) + bobY);
            if (f.hurt > 0 && f.hurt % 4 < 2) ctx.globalAlpha = 0.6;
            if (f.hurt > 0) { pal = Object.assign({}, pal, { t: "#ffffff", s: "#ffffff", p: "#ffffff", h: "#ffffff" }); }
            A.spr(ctx, pose, -8 * sc, -24 * sc, sc, pal, f.face < 0);
            // punch impact flash
            if (f.atk > 6) {
              var hx = f.face * 30;
              ctx.fillStyle = "#fff6c0"; ctx.fillRect(hx - 3, -50, 6, 6);
              ctx.fillStyle = "#ffb020";
              ctx.fillRect(hx + f.face * 5 - 2, -56, 4, 4); ctx.fillRect(hx + f.face * 5 - 2, -40, 4, 4); ctx.fillRect(hx + f.face * 9 - 2, -48, 4, 4);
            }
            ctx.restore();
          });

          blasts.forEach(function (b) {
            A.glow(ctx, b.x, b.y, 26, b.col === "#2be8ff" ? "rgba(43,232,255,0.7)" : "rgba(255,63,164,0.7)");
            var dir = Math.sign(b.vx) || 1;
            ctx.fillStyle = b.col;
            ctx.beginPath(); ctx.ellipse(b.x, b.y, 14, 9, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = b.col; ctx.globalAlpha = 0.5;
            ctx.beginPath(); ctx.ellipse(b.x - dir * 14, b.y, 10, 5, 0, 0, Math.PI * 2); ctx.fill();
            ctx.globalAlpha = 1;
            ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.ellipse(b.x + dir * 3, b.y, 7, 4, 0, 0, Math.PI * 2); ctx.fill();
          });
          sparks.forEach(function (s) {
            ctx.fillStyle = "#ffcf56"; ctx.fillRect(s.x, s.y, 4, 4);
            ctx.fillStyle = "#fff"; ctx.fillRect(s.x + 1, s.y + 1, 2, 2);
          });
          if (roundDelay > 0) {
            ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.fillRect(0, 120, W, 50);
            ctx.fillStyle = "#ffd23f"; ctx.font = "bold 30px monospace"; ctx.textAlign = "center";
            ctx.fillText(p2.hp <= 0 ? "K.O.!" : "ROUND " + round, W / 2, 155);
          }
          A.scanlines(ctx, W, H, 0.07);
        }
      };
    }
  });

  // ==================== 6. HIGHWAY RUSH (90s Racing, 1P & 2P!) ====================
  registerGame({
    id: "highway-rush",
    title: "Highway Rush",
    floor: "90s",
    category: "racing",
    twoPlayer: true,
    icon: "🏎️",
    color: "#ff5ef2",
    marquee: "linear-gradient(135deg,#ff2e93,#6200ea)",
    controls: "lr-a",
    hint: "1P: A/D Steer, W/Space Turbo · 2P: Arrows + L Turbo · Dodge traffic & grab nitro!",
    ticketRate: 0.05,
    create: function (opts) {
      var W = 480, H = 360;
      var rng = mulberry32(opts.seed);
      var twoP = !!opts.twoPlayer;
      var score = 0, speed = 4.2, roadScroll = 0, over = false, timer = 45 * 60;
      var cars = [], boosts = [];
      var p1 = { x: twoP ? 185 : W / 2, y: H - 58, col: "#2be8ff", hp: 3, inv: 0, dist: 0 };
      var p2 = twoP ? { x: 295, y: H - 58, col: "#ffcf56", hp: 3, inv: 0, dist: 0 } : null;

      return {
        width: W, height: H,
        update: function (inp) {
          if (over) return;
          timer--;
          if (timer <= 0) {
            over = true; SFX.win();
            var msg = twoP ? (p1.dist >= p2.dist ? "P1 Finished First!" : "P2 Finished First!") : "Checkpoint Cleared!";
            opts.onGameOver(Math.floor(score), msg);
            return;
          }
          var boost1 = inp.a || inp.up ? 1.5 : 0;
          speed = Math.min(8.8, 4.2 + (45 * 60 - timer) * 0.0014) + boost1;
          roadScroll = (roadScroll + speed * 2) % 40;
          score += speed * 0.35;

          if (inp.left) p1.x -= 4.8; if (inp.right) p1.x += 4.8;
          p1.x = Math.max(108, Math.min(W - 108, p1.x));
          p1.dist += speed;
          if (p1.inv > 0) p1.inv--;

          if (twoP && p2) {
            if (inp.p2Left) p2.x -= 4.8; if (inp.p2Right) p2.x += 4.8;
            p2.x = Math.max(108, Math.min(W - 108, p2.x));
            p2.dist += speed + (inp.p2A || inp.p2Up ? 1.5 : 0);
            if (p2.inv > 0) p2.inv--;
          }

          if (rng() < 0.042) {
            var lane = 128 + Math.floor(rng() * 4) * 74;
            cars.push({ x: lane, y: -44, sp: 2.2 + rng() * 2, col: ["#ff4757", "#a270ff", "#ff9f1a", "#38f2b0"][Math.floor(rng() * 4)] });
          }
          if (rng() < 0.015) boosts.push({ x: 128 + Math.floor(rng() * 4) * 74, y: -20 });

          cars.forEach(function (c) { c.y += speed - c.sp * 0.35; });
          cars = cars.filter(function (c) { return c.y < H + 50; });
          boosts.forEach(function (b) { b.y += speed; });
          boosts = boosts.filter(function (b) { return b.y < H + 20; });

          var players = twoP ? [p1, p2] : [p1];
          players.forEach(function (pl) {
            for (var i = boosts.length - 1; i >= 0; i--) {
              if (Math.abs(boosts[i].x - pl.x) < 22 && Math.abs(boosts[i].y - pl.y) < 28) {
                score += 120; pl.dist += 180; SFX.coin(); boosts.splice(i, 1);
              }
            }
            if (pl.inv <= 0) {
              for (var j = 0; j < cars.length; j++) {
                if (Math.abs(cars[j].x - pl.x) < 24 && Math.abs(cars[j].y - pl.y) < 36) {
                  pl.hp--; pl.inv = 65; pl.dist = Math.max(0, pl.dist - 120); SFX.hit();
                  if (!twoP && pl.hp <= 0) { over = true; SFX.over(); opts.onGameOver(Math.floor(score)); return; }
                }
              }
            }
          });
          opts.onHud({ score: Math.floor(score), extra: Math.ceil(timer / 60) + "s · ♥" + p1.hp });
        },
        draw: function (ctx) {
          var A = window.EV_ARCADE_ART, S = A.S;
          var scroll = roadScroll * 3;
          // roadside grass with mowed stripes
          for (var gy = -48 + (scroll % 48); gy < H; gy += 48) {
            var band = Math.floor((gy - scroll) / 48) % 2;
            ctx.fillStyle = band ? "#1f7a3a" : "#238a42";
            ctx.fillRect(0, gy, 86, 48); ctx.fillRect(W - 86, gy, 86, 48);
          }
          ctx.fillStyle = "#1f7a3a"; ctx.fillRect(0, 0, 0, 0);
          // roadside scenery: palms, billboards, lamps
          for (var o = -1; o < 5; o++) {
            var oy = o * 120 + (scroll % 120);
            var side = (o + Math.floor(scroll / 120)) % 2 === 0;
            // palm left
            drawPalm(ctx, 40, oy + 30);
            drawPalm(ctx, W - 40, oy + 90);
            // billboard / lamp
            ctx.fillStyle = "#5a5a6a"; ctx.fillRect(66, oy + 80, 3, 26);
            ctx.fillStyle = "#ffe9a0"; ctx.fillRect(62, oy + 76, 11, 5);
          }
          function drawPalm(c, x, y) {
            if (y < -40 || y > H + 40) return;
            c.fillStyle = "rgba(0,0,0,0.25)"; c.beginPath(); c.ellipse(x + 6, y + 8, 18, 7, 0, 0, Math.PI * 2); c.fill();
            c.fillStyle = "#7a4a22"; c.fillRect(x - 2, y - 18, 5, 26);
            c.fillStyle = "#9a6232"; c.fillRect(x - 2, y - 18, 2, 26);
            c.fillStyle = "#1f8a3c";
            c.fillRect(x - 20, y - 22, 18, 4); c.fillRect(x + 4, y - 22, 18, 4);
            c.fillRect(x - 16, y - 30, 12, 4); c.fillRect(x + 6, y - 30, 12, 4);
            c.fillRect(x - 6, y - 34, 4, 12); c.fillRect(x + 3, y - 34, 4, 12);
            c.fillStyle = "#36b356";
            c.fillRect(x - 18, y - 23, 14, 1); c.fillRect(x + 6, y - 23, 14, 1);
            c.fillStyle = "#6b3a12"; c.fillRect(x - 3, y - 19, 3, 3); c.fillRect(x + 1, y - 18, 3, 3);
          }
          // shoulder
          ctx.fillStyle = "#8a8a96"; ctx.fillRect(86, 0, 6, H); ctx.fillRect(W - 92, 0, 6, H);
          // asphalt
          ctx.fillStyle = "#34343f"; ctx.fillRect(92, 0, W - 184, H);
          for (var n = 0; n < 60; n++) { ctx.fillStyle = "rgba(255,255,255,0.04)"; ctx.fillRect(96 + Math.floor(A.hash(n) * 280), Math.floor((A.hash(n + 50) * H + scroll) % H), 3, 2); }
          // rumble strips
          for (var ry = -20 + (roadScroll % 20); ry < H; ry += 20) {
            var red = Math.floor((ry - roadScroll) / 20) % 2 === 0;
            ctx.fillStyle = red ? "#e8304a" : "#f4f4f4";
            ctx.fillRect(92, ry, 7, 20); ctx.fillRect(W - 99, ry, 7, 20);
          }
          // lane dashes
          ctx.fillStyle = "#f4f4f4";
          for (var y = -40 + roadScroll; y < H; y += 40) {
            ctx.fillRect(166, y, 4, 22); ctx.fillRect(240, y, 4, 22); ctx.fillRect(314, y, 4, 22);
          }
          function drawCar(c, x, y, col, player) {
            c.save(); c.translate(Math.round(x), Math.round(y));
            c.fillStyle = "rgba(0,0,0,0.35)"; c.fillRect(-16, -22, 36, 50);
            // wheels
            c.fillStyle = "#0a0a10"; c.fillRect(-19, -20, 5, 12); c.fillRect(14, -20, 5, 12); c.fillRect(-19, 10, 5, 12); c.fillRect(14, 10, 5, 12);
            // body
            c.fillStyle = "#0c0c14"; c.fillRect(-15, -26, 30, 52);
            c.fillStyle = col; c.fillRect(-13, -24, 26, 48);
            c.fillStyle = "rgba(255,255,255,0.35)"; c.fillRect(-11, -23, 3, 46);
            c.fillStyle = "rgba(0,0,0,0.25)"; c.fillRect(9, -23, 3, 46);
            // hood lines
            c.fillStyle = "rgba(0,0,0,0.25)"; c.fillRect(-6, -22, 1, 12); c.fillRect(5, -22, 1, 12);
            // windshield & rear window
            c.fillStyle = "#0b1a2a"; c.fillRect(-10, -10, 20, 9);
            c.fillStyle = "#5fb8e8"; c.fillRect(-9, -9, 18, 6);
            c.fillStyle = "#bfeaff"; c.fillRect(-8, -9, 6, 2);
            c.fillStyle = "#0b1a2a"; c.fillRect(-9, 9, 18, 7);
            c.fillStyle = "#3f86b0"; c.fillRect(-8, 10, 16, 4);
            // roof
            c.fillStyle = col; c.fillRect(-9, -1, 18, 10);
            c.fillStyle = "rgba(255,255,255,0.25)"; c.fillRect(-8, 0, 16, 2);
            // headlights / tail lights
            c.fillStyle = "#fff6b0"; c.fillRect(-12, -25, 6, 3); c.fillRect(6, -25, 6, 3);
            c.fillStyle = "#ff2a3a"; c.fillRect(-12, 22, 6, 3); c.fillRect(6, 22, 6, 3);
            if (player) { // spoiler
              c.fillStyle = "#101018"; c.fillRect(-14, 18, 28, 3);
            }
            c.restore();
          }
          boosts.forEach(function (b) {
            A.glow(ctx, b.x, b.y, 18, "rgba(56,242,176,0.7)");
            ctx.fillStyle = "#0d3a2a"; ctx.fillRect(b.x - 9, b.y - 9, 18, 18);
            ctx.fillStyle = "#38f2b0"; ctx.fillRect(b.x - 8, b.y - 8, 16, 16);
            ctx.fillStyle = "#eafff6";
            ctx.fillRect(b.x - 1, b.y - 6, 3, 5); ctx.fillRect(b.x - 3, b.y - 2, 7, 2); ctx.fillRect(b.x - 1, b.y, 3, 6);
          });
          cars.forEach(function (c) { drawCar(ctx, c.x, c.y, c.col, false); });
          (twoP ? [p1, p2] : [p1]).forEach(function (pl) {
            if (pl.inv % 6 < 4) {
              drawCar(ctx, pl.x, pl.y, pl.col, true);
              // exhaust flames when boosting
              ctx.fillStyle = "#ff9f1a"; ctx.fillRect(pl.x - 8, pl.y + 26, 4, 5 + (roadScroll % 5)); ctx.fillRect(pl.x + 4, pl.y + 26, 4, 5 + (roadScroll % 5));
            }
          });
          A.scanlines(ctx, W, H, 0.06);
        }
      };
    }
  });

  // ==================== 7. PIXEL HOPPER (90s Side-Scrolling Platformer) ====================
  registerGame({
    id: "pixel-hopper",
    title: "Pixel Hopper",
    floor: "90s",
    category: "action",
    twoPlayer: false,
    icon: "🏃",
    color: "#38f2b0",
    marquee: "linear-gradient(135deg,#00d27a,#00b4d8)",
    controls: "lr-a",
    hint: "Run: Left/Right · Jump: Up/Space/A · Stomp bots & collect coins!",
    ticketRate: 0.06,
    create: function (opts) {
      var W = 480, H = 360;
      var rng = mulberry32(opts.seed);
      var camX = 0, score = 0, over = false;
      var pl = { x: 90, y: 200, vx: 0, vy: 0, onGround: false };
      var plats = [{ x: 0, y: 300, w: 360, h: 60 }];
      var coins = [], bots = [];
      var genX = 360;

      function extendWorld() {
        while (genX < camX + W + 400) {
          var gap = 45 + rng() * 68;
          var pw = 110 + rng() * 140;
          var py = 180 + rng() * 115;
          plats.push({ x: genX + gap, y: py, w: pw, h: 24 });
          for (var i = 0; i < 3; i++) coins.push({ x: genX + gap + 24 + i * 28, y: py - 26, got: false });
          if (rng() < 0.65) bots.push({ x: genX + gap + pw * 0.5, y: py - 16, minX: genX + gap + 12, maxX: genX + gap + pw - 12, vx: 1.4, dead: false });
          genX += gap + pw;
        }
      }
      extendWorld();

      return {
        width: W, height: H,
        update: function (inp) {
          if (over) return;
          if (inp.left) pl.vx = -3.8;
          else if (inp.right) pl.vx = 4.2;
          else pl.vx *= 0.78;
          if ((inp.up || inp.a) && pl.onGround) { pl.vy = -10.4; pl.onGround = false; SFX.jump(); }
          pl.vy += 0.52;
          pl.x += pl.vx;
          pl.y += pl.vy;
          pl.onGround = false;

          plats.forEach(function (p) {
            if (pl.x + 10 > p.x && pl.x - 10 < p.x + p.w && pl.vy >= 0 && pl.y + 14 >= p.y && pl.y + 14 - pl.vy <= p.y + 10) {
              pl.y = p.y - 14; pl.vy = 0; pl.onGround = true;
            }
          });

          if (pl.x > camX + 190) { score += (pl.x - (camX + 190)) * 0.15; camX = pl.x - 190; }
          if (pl.x < camX + 16) pl.x = camX + 16;
          extendWorld();

          coins.forEach(function (c) {
            if (!c.got && Math.hypot(c.x - pl.x, c.y - pl.y) < 20) { c.got = true; score += 40; SFX.coin(); }
          });
          bots.forEach(function (b) {
            if (b.dead) return;
            b.x += b.vx;
            if (b.x < b.minX || b.x > b.maxX) b.vx *= -1;
            if (Math.hypot(b.x - pl.x, b.y - pl.y) < 20) {
              if (pl.vy > 0 && pl.y < b.y) { b.dead = true; pl.vy = -7.5; score += 100; SFX.hit(); }
              else { over = true; SFX.over(); opts.onGameOver(Math.floor(score)); }
            }
          });

          if (pl.y > H + 40) { over = true; SFX.over(); opts.onGameOver(Math.floor(score)); return; }
          opts.onHud({ score: Math.floor(score), extra: Math.floor(pl.x / 10) + "m" });
        },
        draw: function (ctx) {
          var A = window.EV_ARCADE_ART, S = A.S;
          var t = performance.now() / 1000;
          // Sunset sky
          A.vgrad(ctx, 0, 0, W, H, [[0, "#2a1a6a"], [0.45, "#8a3a8a"], [0.75, "#f08a5a"], [1, "#ffd08a"]]);
          // sun
          A.glow(ctx, 360, 120, 90, "rgba(255,220,140,0.55)");
          ctx.fillStyle = "#fff1b8"; ctx.beginPath(); ctx.arc(360, 120, 34, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "rgba(240,138,90,0.55)"; for (var sb = 0; sb < 4; sb++) ctx.fillRect(326, 124 + sb * 8, 68, 2);
          // clouds (slow parallax)
          function cloud(x, y) {
            ctx.fillStyle = "rgba(255,230,240,0.85)";
            ctx.fillRect(x, y + 6, 44, 8); ctx.fillRect(x + 8, y, 16, 8); ctx.fillRect(x + 22, y + 2, 14, 6);
            ctx.fillStyle = "rgba(255,180,200,0.6)"; ctx.fillRect(x, y + 12, 44, 2);
          }
          for (var ci = 0; ci < 4; ci++) {
            var cxp = ((ci * 150 - camX * 0.1 + t * 4) % (W + 80) + (W + 80)) % (W + 80) - 40;
            cloud(cxp, 30 + (ci % 3) * 26);
          }
          // far mountains
          ctx.fillStyle = "#5a3a8a";
          for (var m = -1; m < 6; m++) {
            var mx = m * 120 - ((camX * 0.2) % 120);
            ctx.beginPath(); ctx.moveTo(mx, 270); ctx.lineTo(mx + 60, 150 + (m % 2) * 20); ctx.lineTo(mx + 120, 270); ctx.closePath(); ctx.fill();
            ctx.fillStyle = "#f4e6ff"; ctx.beginPath(); ctx.moveTo(mx + 48, 174 + (m % 2) * 16); ctx.lineTo(mx + 60, 150 + (m % 2) * 20); ctx.lineTo(mx + 72, 174 + (m % 2) * 16); ctx.closePath(); ctx.fill();
            ctx.fillStyle = "#5a3a8a";
          }
          // near hills
          ctx.fillStyle = "#3a6a5a";
          for (var hI = -1; hI < 7; hI++) {
            var hx = hI * 90 - ((camX * 0.4) % 90);
            ctx.beginPath(); ctx.arc(hx + 45, 320, 60, Math.PI, 0); ctx.fill();
          }
          // distant trees on hills
          for (var tr = -1; tr < 12; tr++) {
            var tx = tr * 48 - ((camX * 0.4) % 48);
            ctx.fillStyle = "#1f4a3a"; ctx.fillRect(tx, 262, 14, 18); ctx.fillRect(tx + 3, 254, 8, 10); ctx.fillRect(tx + 5, 280, 4, 8);
          }

          ctx.save(); ctx.translate(-Math.round(camX), 0);
          plats.forEach(function (p) {
            var ground = p.h > 40;
            var bottom = ground ? H : p.y + p.h;
            // dirt body
            ctx.fillStyle = "#6a3e22"; ctx.fillRect(p.x, p.y + 6, p.w, bottom - p.y - 6);
            ctx.fillStyle = "#7e4c2a";
            for (var dx = p.x; dx < p.x + p.w; dx += 16) {
              for (var dy = p.y + 12; dy < bottom; dy += 14) {
                ctx.fillRect(dx + ((dy / 14) % 2) * 8, dy, 10, 2);
                ctx.fillStyle = "#55301a"; ctx.fillRect(dx + 3, dy + 6, 3, 3); ctx.fillStyle = "#7e4c2a";
              }
            }
            // grass top with blades
            ctx.fillStyle = "#2f9a3a"; ctx.fillRect(p.x, p.y, p.w, 7);
            ctx.fillStyle = "#5ad05a"; ctx.fillRect(p.x, p.y, p.w, 3);
            ctx.fillStyle = "#5ad05a";
            for (var bl = p.x + 2; bl < p.x + p.w - 2; bl += 9) { ctx.fillRect(bl, p.y - 3, 2, 3); ctx.fillRect(bl + 4, p.y - 2, 2, 2); }
            // edges
            ctx.fillStyle = "#2f9a3a"; ctx.fillRect(p.x, p.y, 3, 10); ctx.fillRect(p.x + p.w - 3, p.y, 3, 10);
            if (!ground) { ctx.fillStyle = "#4a2a16"; ctx.fillRect(p.x, bottom - 3, p.w, 3); }
          });
          coins.forEach(function (c) {
            if (c.got) return;
            var wob = Math.abs(Math.sin(t * 4 + c.x * 0.05));
            var cw = Math.max(2, Math.round(8 * wob));
            A.glow(ctx, c.x, c.y, 12, "rgba(255,207,86,0.45)");
            ctx.fillStyle = "#8a5a00"; ctx.fillRect(c.x - cw - 1, c.y - 8, cw * 2 + 2, 16);
            ctx.fillStyle = "#ffcf3a"; ctx.fillRect(c.x - cw, c.y - 7, cw * 2, 14);
            if (cw > 3) { ctx.fillStyle = "#fff4b0"; ctx.fillRect(c.x - cw + 1, c.y - 5, 2, 6); }
          });
          bots.forEach(function (b) {
            if (b.dead) return;
            ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.beginPath(); ctx.ellipse(b.x, b.y + 12, 13, 3, 0, 0, Math.PI * 2); ctx.fill();
            var step = Math.floor(t * 8 + b.x) % 2;
            A.spr(ctx, S.walkerBot, b.x - 12, b.y - 10 + step, 2, { k: "#1a0610", r: "#e0303a", w: "#fff6a0" }, b.vx < 0);
          });
          // player
          var moving = Math.abs(pl.vx) > 0.6;
          var pose = !pl.onGround ? S.hopper.jump : (moving ? (Math.floor(t * 10) % 2 ? S.hopper.run : S.hopper.idle) : S.hopper.idle);
          ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.beginPath(); ctx.ellipse(pl.x, pl.y + 15, 12, 3, 0, 0, Math.PI * 2); ctx.fill();
          A.spr(ctx, pose, pl.x - 12, pl.y - 16, 2, S.hopperPal, pl.vx < -0.3);
          ctx.restore();
          A.scanlines(ctx, W, H, 0.06);
        }
      };
    }
  });

  // ==================== 8. BLOCK DROP '94 (90s Gem Columns Puzzle) ====================
  registerGame({
    id: "block-drop",
    title: "Block Drop '94",
    floor: "90s",
    category: "puzzles",
    twoPlayer: false,
    icon: "💎",
    color: "#a270ff",
    marquee: "linear-gradient(135deg,#8e2de2,#4a00e0)",
    controls: "dpad-a",
    hint: "Left/Right: Move · Up/Space/A: Cycle Gems · Down: Fast Drop · Match 3+ in a line!",
    ticketRate: 0.06,
    create: function (opts) {
      var W = 480, H = 360;
      var rng = mulberry32(opts.seed);
      var COLS = 6, ROWS = 13, SZ = 24, OX = 168, OY = 24;
      var COLORS = ["", "#ff3fa4", "#2be8ff", "#38f2b0", "#ffcf56", "#a270ff"];
      var board = [];
      for (var r = 0; r < ROWS; r++) board.push(new Array(COLS).fill(0));
      var score = 0, over = false, dropTick = 0, moveCd = 0, rotCd = 0, chain = 1;

      function mkPiece() {
        return { x: 2, y: 0, gems: [1 + Math.floor(rng() * 5), 1 + Math.floor(rng() * 5), 1 + Math.floor(rng() * 5)] };
      }
      var cur = mkPiece();
      var next = mkPiece();

      function resolveMatches() {
        var mark = [];
        for (var r = 0; r < ROWS; r++) mark.push(new Array(COLS).fill(false));
        var dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
        var found = 0;
        for (var r2 = 0; r2 < ROWS; r2++) {
          for (var c = 0; c < COLS; c++) {
            var v = board[r2][c];
            if (!v) continue;
            dirs.forEach(function (d) {
              var len = 1;
              while (r2 + d[1] * len >= 0 && r2 + d[1] * len < ROWS && c + d[0] * len >= 0 && c + d[0] * len < COLS && board[r2 + d[1] * len][c + d[0] * len] === v) len++;
              if (len >= 3) {
                for (var k = 0; k < len; k++) {
                  if (!mark[r2 + d[1] * k][c + d[0] * k]) { mark[r2 + d[1] * k][c + d[0] * k] = true; found++; }
                }
              }
            });
          }
        }
        if (found > 0) {
          for (var r3 = 0; r3 < ROWS; r3++) for (var c3 = 0; c3 < COLS; c3++) if (mark[r3][c3]) board[r3][c3] = 0;
          // Gravity
          for (var c4 = 0; c4 < COLS; c4++) {
            var write = ROWS - 1;
            for (var r4 = ROWS - 1; r4 >= 0; r4--) {
              if (board[r4][c4]) { board[write][c4] = board[r4][c4]; if (write !== r4) board[r4][c4] = 0; write--; }
            }
          }
          score += found * 35 * chain;
          chain++;
          SFX.power();
          resolveMatches();
        }
      }

      return {
        width: W, height: H,
        update: function (inp) {
          if (over) return;
          if (moveCd > 0) moveCd--;
          if (rotCd > 0) rotCd--;
          if (inp.left && moveCd <= 0 && cur.x > 0 && !board[Math.min(ROWS - 1, cur.y + 2)][cur.x - 1]) { cur.x--; moveCd = 8; }
          if (inp.right && moveCd <= 0 && cur.x < COLS - 1 && !board[Math.min(ROWS - 1, cur.y + 2)][cur.x + 1]) { cur.x++; moveCd = 8; }
          if ((inp.up || inp.a) && rotCd <= 0) { cur.gems.unshift(cur.gems.pop()); rotCd = 11; SFX.coin(); }

          dropTick += inp.down ? 6 : 1;
          var speed = Math.max(12, 34 - Math.floor(score / 400) * 2);
          if (dropTick >= speed) {
            dropTick = 0;
            if (cur.y + 3 < ROWS && !board[cur.y + 3][cur.x]) {
              cur.y++;
            } else {
              for (var k = 0; k < 3; k++) {
                if (cur.y + k >= 0 && cur.y + k < ROWS) board[cur.y + k][cur.x] = cur.gems[k];
              }
              chain = 1;
              resolveMatches();
              cur = next;
              next = mkPiece();
              if (board[2][cur.x]) { over = true; SFX.over(); opts.onGameOver(score); return; }
            }
          }
          opts.onHud({ score: score, extra: "Match 3+" });
        },
        draw: function (ctx) {
          var A = window.EV_ARCADE_ART, S = A.S;
          var t = performance.now() / 1000;
          A.vgrad(ctx, 0, 0, W, H, [[0, "#160a36"], [1, "#07041a"]]);
          // decorative columns and stars
          for (var i = 0; i < 40; i++) { ctx.fillStyle = "rgba(255,255,255,0.5)"; ctx.fillRect(Math.floor(A.hash(i) * W), Math.floor(A.hash(i + 70) * H), 1, 1); }
          ctx.fillStyle = "#22124a"; ctx.fillRect(0, 0, 26, H); ctx.fillRect(W - 26, 0, 26, H);
          ctx.fillStyle = "#34206a"; ctx.fillRect(4, 0, 4, H); ctx.fillRect(W - 8, 0, 4, H);
          for (var yy = 10; yy < H; yy += 30) { ctx.fillStyle = "#a270ff"; ctx.fillRect(10, yy, 6, 6); ctx.fillRect(W - 16, yy, 6, 6); }

          // well
          ctx.fillStyle = "#0c0720"; ctx.fillRect(OX, OY, COLS * SZ, ROWS * SZ);
          ctx.strokeStyle = "rgba(162,112,255,0.12)"; ctx.lineWidth = 1;
          for (var gc = 1; gc < COLS; gc++) { ctx.beginPath(); ctx.moveTo(OX + gc * SZ + 0.5, OY); ctx.lineTo(OX + gc * SZ + 0.5, OY + ROWS * SZ); ctx.stroke(); }
          for (var gr = 1; gr < ROWS; gr++) { ctx.beginPath(); ctx.moveTo(OX, OY + gr * SZ + 0.5); ctx.lineTo(OX + COLS * SZ, OY + gr * SZ + 0.5); ctx.stroke(); }
          ctx.fillStyle = "#a270ff"; ctx.fillRect(OX - 4, OY - 4, COLS * SZ + 8, 3); ctx.fillRect(OX - 4, OY + ROWS * SZ + 1, COLS * SZ + 8, 3);
          ctx.fillRect(OX - 4, OY - 4, 3, ROWS * SZ + 8); ctx.fillRect(OX + COLS * SZ + 1, OY - 4, 3, ROWS * SZ + 8);

          function gem(x, y, col, hi) {
            var s = SZ - 4;
            ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.fillRect(x + 2, y + 2, s, s);
            ctx.fillStyle = col; ctx.fillRect(x, y, s, s);
            ctx.fillStyle = "rgba(255,255,255,0.55)"; ctx.fillRect(x + 1, y + 1, s - 2, 3); ctx.fillRect(x + 1, y + 1, 3, s - 2);
            ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.fillRect(x + 1, y + s - 4, s - 2, 3); ctx.fillRect(x + s - 4, y + 1, 3, s - 2);
            ctx.fillStyle = "rgba(255,255,255,0.35)";
            ctx.beginPath(); ctx.moveTo(x + s / 2, y + 5); ctx.lineTo(x + s - 5, y + s / 2); ctx.lineTo(x + s / 2, y + s - 5); ctx.lineTo(x + 5, y + s / 2); ctx.closePath(); ctx.fill();
            ctx.fillStyle = "#ffffff"; ctx.fillRect(x + 4, y + 4, 3, 3);
            if (hi) { ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2; ctx.strokeRect(x - 1, y - 1, s + 2, s + 2); }
          }
          for (var r = 0; r < ROWS; r++) {
            for (var c = 0; c < COLS; c++) {
              var v = board[r][c];
              if (v) gem(OX + c * SZ + 2, OY + r * SZ + 2, COLORS[v], false);
            }
          }
          for (var k = 0; k < 3; k++) {
            gem(OX + cur.x * SZ + 2, OY + (cur.y + k) * SZ + 2, COLORS[cur.gems[k]], true);
          }
          // Next preview panel
          var nx = OX + COLS * SZ + 22;
          ctx.fillStyle = "#120a2a"; ctx.fillRect(nx, OY, 70, 110);
          ctx.strokeStyle = "#a270ff"; ctx.lineWidth = 2; ctx.strokeRect(nx, OY, 70, 110);
          ctx.fillStyle = "#e6d8ff"; ctx.font = "bold 12px monospace"; ctx.textAlign = "center"; ctx.fillText("NEXT", nx + 35, OY + 16);
          for (var n = 0; n < 3; n++) {
            gem(nx + 24, OY + 26 + n * 26, COLORS[next.gems[n]], false);
          }
          ctx.fillStyle = "#cbbbe6"; ctx.font = "bold 11px monospace";
          ctx.fillText("SCORE", nx + 35, OY + 140);
          ctx.fillStyle = "#ffcf56"; ctx.font = "bold 16px monospace"; ctx.fillText(String(score), nx + 35, OY + 160);
          ctx.textAlign = "left";
        }
      };
    }
  });

  window.EV_ARCADE_GAMES = {
    registry: REGISTRY,
    register: registerGame,
    mulberry32: mulberry32,
    hashSeed: hashSeed,
    SFX: SFX
  };
})();
