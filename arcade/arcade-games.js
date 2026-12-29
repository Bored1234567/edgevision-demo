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
          ctx.fillStyle = "#060412";
          ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = "#bfe8ff";
          stars.forEach(function (s) { ctx.fillRect(s.x, s.y, s.s, s.s); });

          // Drops
          drops.forEach(function (d) {
            ctx.fillStyle = d.kind === "spread" ? "#ffb547" : "#2be8ff";
            ctx.beginPath(); ctx.arc(d.x, d.y, 8, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#090412"; ctx.font = "bold 10px monospace"; ctx.textAlign = "center";
            ctx.fillText(d.kind === "spread" ? "S" : "O", d.x, d.y + 3);
          });

          // Enemies
          enemies.forEach(function (e) {
            ctx.fillStyle = e.color;
            ctx.beginPath();
            ctx.moveTo(e.x, e.y + e.r);
            ctx.lineTo(e.x - e.r, e.y - e.r * 0.5);
            ctx.lineTo(e.x, e.y - e.r);
            ctx.lineTo(e.x + e.r, e.y - e.r * 0.5);
            ctx.closePath();
            ctx.fill();
            if (e.boss) {
              ctx.fillStyle = "#2b163b";
              ctx.fillRect(e.x - 28, e.y - e.r - 10, 56, 5);
              ctx.fillStyle = "#ff3fa4";
              ctx.fillRect(e.x - 28, e.y - e.r - 10, 56 * (e.hp / e.maxHp), 5);
            }
          });

          // Bullets
          ctx.fillStyle = "#5ef5ff";
          bullets.forEach(function (b) { ctx.fillRect(b.x - 2, b.y - 6, 4, 12); });
          ctx.fillStyle = "#ff5c8a";
          eBullets.forEach(function (b) { ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, Math.PI * 2); ctx.fill(); });

          // Ship
          if (ship.inv % 6 < 4) {
            ctx.fillStyle = "#2be8ff";
            ctx.beginPath();
            ctx.moveTo(ship.x, ship.y - 14);
            ctx.lineTo(ship.x - 14, ship.y + 12);
            ctx.lineTo(ship.x, ship.y + 6);
            ctx.lineTo(ship.x + 14, ship.y + 12);
            ctx.closePath();
            ctx.fill();
            if (ship.shield > 0) {
              ctx.strokeStyle = "#5ef5ff";
              ctx.lineWidth = 2;
              ctx.beginPath(); ctx.arc(ship.x, ship.y, 20, 0, Math.PI * 2); ctx.stroke();
            }
          }

          parts.forEach(function (p) {
            ctx.fillStyle = p.col;
            ctx.globalAlpha = p.life / 22;
            ctx.fillRect(p.x, p.y, 3, 3);
          });
          ctx.globalAlpha = 1;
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
      var score = 0, wave = 1, over = false;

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
          ctx.fillStyle = "#080512";
          ctx.fillRect(0, 0, W, H);
          ctx.strokeStyle = "#ffb547"; ctx.lineWidth = 2;
          rocks.forEach(function (r) {
            ctx.beginPath();
            r.pts.forEach(function (pt, idx) {
              var px = r.x + Math.cos(pt.a + r.rot) * pt.d;
              var py = r.y + Math.sin(pt.a + r.rot) * pt.d;
              if (idx === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            });
            ctx.closePath(); ctx.stroke();
          });
          ctx.fillStyle = "#ff4fa8";
          bullets.forEach(function (b) { ctx.beginPath(); ctx.arc(b.x, b.y, 3, 0, Math.PI * 2); ctx.fill(); });
          if (ship.inv % 6 < 4) {
            ctx.save(); ctx.translate(ship.x, ship.y); ctx.rotate(ship.a);
            ctx.strokeStyle = "#2be8ff"; ctx.lineWidth = 2.2;
            ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-10, -9); ctx.lineTo(-6, 0); ctx.lineTo(-10, 9); ctx.closePath(); ctx.stroke();
            ctx.restore();
          }
          ctx.fillStyle = "#ffd166";
          parts.forEach(function (p) { ctx.fillRect(p.x, p.y, 3, 3); });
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
        var nx = x + dx * 12, ny = y + dy * 12;
        var c = Math.floor(nx / TILE), r = Math.floor(ny / TILE);
        return !isWall(c, r);
      }

      return {
        width: W, height: H,
        update: function (inp) {
          if (over) return;
          tick++;
          if (inp.left) { player.wantDx = -1; player.wantDy = 0; }
          else if (inp.right) { player.wantDx = 1; player.wantDy = 0; }
          else if (inp.up) { player.wantDx = 0; player.wantDy = -1; }
          else if (inp.down) { player.wantDx = 0; player.wantDy = 1; }

          var sp = 2.0;
          var cx = Math.floor(player.x / TILE) * TILE + 12;
          var cy = Math.floor(player.y / TILE) * TILE + 12;
          if (Math.abs(player.x - cx) <= 2.2 && Math.abs(player.y - cy) <= 2.2) {
            if (canStep(cx, cy, player.wantDx, player.wantDy)) {
              player.x = cx; player.y = cy;
              player.dx = player.wantDx; player.dy = player.wantDy;
            }
            if (!canStep(cx, cy, player.dx, player.dy)) {
              player.dx = 0; player.dy = 0;
            }
          }
          player.x += player.dx * sp; player.y += player.dy * sp;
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
                if (player.hp <= 0) { over = true; SFX.over(); opts.onGameOver(score); }
              }
            }
          });
          opts.onHud({ score: score, extra: "Lv " + level + " · ♥" + player.hp });
        },
        draw: function (ctx) {
          ctx.fillStyle = "#060410"; ctx.fillRect(0, 0, W, H);
          for (var r = 0; r < ROWS; r++) {
            for (var c = 0; c < COLS; c++) {
              var ch = grid[r][c], x = OX + c * TILE, y = OY + r * TILE;
              if (ch === "#") {
                ctx.fillStyle = "#1a1438"; ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
                ctx.strokeStyle = "#3a4cff"; ctx.strokeRect(x + 2, y + 2, TILE - 4, TILE - 4);
              } else if (ch === ".") {
                ctx.fillStyle = "#7cf7d4"; ctx.fillRect(x + 10, y + 10, 4, 4);
              } else if (ch === "o") {
                ctx.fillStyle = tick % 20 < 10 ? "#ffcf56" : "#fff";
                ctx.beginPath(); ctx.arc(x + 12, y + 12, 6, 0, Math.PI * 2); ctx.fill();
              }
            }
          }
          // Player (original neon diamond bot)
          ctx.fillStyle = "#38f2b0";
          ctx.beginPath();
          ctx.moveTo(player.x, player.y - 9); ctx.lineTo(player.x + 9, player.y);
          ctx.lineTo(player.x, player.y + 9); ctx.lineTo(player.x - 9, player.y);
          ctx.closePath(); ctx.fill();
          // Drones
          drones.forEach(function (d) {
            ctx.fillStyle = player.power > 0 ? "#38b6ff" : d.col;
            ctx.fillRect(d.x - 8, d.y - 8, 16, 16);
            ctx.fillStyle = "#fff";
            ctx.fillRect(d.x - 5, d.y - 3, 3, 3); ctx.fillRect(d.x + 2, d.y - 3, 3, 3);
          });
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
          ctx.fillStyle = "#090516"; ctx.fillRect(0, 0, W, H);
          bricks.forEach(function (br) {
            ctx.fillStyle = br.col; ctx.fillRect(br.x, br.y, br.w, br.h);
            if (br.hp > 1) { ctx.strokeStyle = "#fff"; ctx.strokeRect(br.x + 1, br.y + 1, br.w - 2, br.h - 2); }
          });
          drops.forEach(function (d) {
            ctx.fillStyle = d.kind === "wide" ? "#38f2b0" : "#ffb547";
            ctx.fillRect(d.x - 10, d.y - 6, 20, 12);
          });
          ctx.fillStyle = "#2be8ff";
          ctx.fillRect(pad.x - pad.w / 2, H - 30, pad.w, pad.h);
          ctx.fillStyle = "#fff";
          balls.forEach(function (b) { ctx.beginPath(); ctx.arc(b.x, b.y, 6, 0, Math.PI * 2); ctx.fill(); });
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
          var g = ctx.createLinearGradient(0, 0, 0, H);
          g.addColorStop(0, "#1c0e35"); g.addColorStop(0.75, "#3a1444"); g.addColorStop(1, "#160a1e");
          ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = "#291836"; ctx.fillRect(0, FLOOR, W, H - FLOOR);
          ctx.strokeStyle = "#ff3fa4"; ctx.beginPath(); ctx.moveTo(0, FLOOR); ctx.lineTo(W, FLOOR); ctx.stroke();

          // Health bars
          ctx.fillStyle = "#2a1938"; ctx.fillRect(20, 18, 180, 14); ctx.fillRect(W - 200, 18, 180, 14);
          ctx.fillStyle = "#2be8ff"; ctx.fillRect(20, 18, 180 * (p1.hp / 100), 14);
          ctx.fillStyle = "#ff3fa4"; ctx.fillRect(W - 200 + 180 * (1 - p2.hp / 100), 18, 180 * (p2.hp / 100), 14);
          // Energy bars
          ctx.fillStyle = "#ffb547";
          ctx.fillRect(20, 36, 120 * (p1.energy / 100), 5);
          ctx.fillRect(W - 140, 36, 120 * (p2.energy / 100), 5);

          [p1, p2].forEach(function (f) {
            ctx.save(); ctx.translate(f.x, f.y);
            ctx.fillStyle = f.hurt > 0 ? "#fff" : f.col;
            ctx.fillRect(-14, -56, 28, 36); // torso
            ctx.beginPath(); ctx.arc(0, -68, 12, 0, Math.PI * 2); ctx.fill(); // head
            ctx.fillRect(-12, -20, 9, 20); ctx.fillRect(3, -20, 9, 20); // legs
            if (f.atk > 0) {
              ctx.fillStyle = "#ffcf56";
              ctx.fillRect(f.face > 0 ? 12 : -36, -48, 24, 10);
            }
            ctx.restore();
          });

          blasts.forEach(function (b) {
            ctx.fillStyle = b.col; ctx.beginPath(); ctx.arc(b.x, b.y, 10, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(b.x, b.y, 5, 0, Math.PI * 2); ctx.fill();
          });
          ctx.fillStyle = "#ffcf56";
          sparks.forEach(function (s) { ctx.fillRect(s.x, s.y, 4, 4); });
        }
      };
    }
  });

  // ==================== 6. OUTRUN HIGHWAY (90s Racing, 1P & 2P!) ====================
  registerGame({
    id: "highway-rush",
    title: "Outrun Highway",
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
          ctx.fillStyle = "#160a2a"; ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = "#262038"; ctx.fillRect(92, 0, W - 184, H);
          ctx.fillStyle = "#ff3fa4"; ctx.fillRect(86, 0, 6, H); ctx.fillRect(W - 92, 0, 6, H);
          ctx.fillStyle = "#ffd166";
          for (var y = -40 + roadScroll; y < H; y += 40) {
            ctx.fillRect(166, y, 4, 22); ctx.fillRect(240, y, 4, 22); ctx.fillRect(314, y, 4, 22);
          }
          boosts.forEach(function (b) {
            ctx.fillStyle = "#38f2b0"; ctx.beginPath(); ctx.arc(b.x, b.y, 10, 0, Math.PI * 2); ctx.fill();
          });
          cars.forEach(function (c) {
            ctx.fillStyle = c.col; ctx.fillRect(c.x - 14, c.y - 22, 28, 44);
            ctx.fillStyle = "#110a1c"; ctx.fillRect(c.x - 10, c.y - 10, 20, 14);
          });
          (twoP ? [p1, p2] : [p1]).forEach(function (pl) {
            if (pl.inv % 6 < 4) {
              ctx.fillStyle = pl.col; ctx.fillRect(pl.x - 14, pl.y - 22, 28, 44);
              ctx.fillStyle = "#fff"; ctx.fillRect(pl.x - 9, pl.y - 18, 5, 6); ctx.fillRect(pl.x + 4, pl.y - 18, 5, 6);
            }
          });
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
          var g = ctx.createLinearGradient(0, 0, 0, H);
          g.addColorStop(0, "#101a40"); g.addColorStop(1, "#2a1242");
          ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
          ctx.save(); ctx.translate(-camX, 0);
          plats.forEach(function (p) {
            ctx.fillStyle = "#2b214d"; ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.fillStyle = "#38f2b0"; ctx.fillRect(p.x, p.y, p.w, 5);
          });
          coins.forEach(function (c) {
            if (c.got) return;
            ctx.fillStyle = "#ffcf56"; ctx.beginPath(); ctx.arc(c.x, c.y, 7, 0, Math.PI * 2); ctx.fill();
          });
          bots.forEach(function (b) {
            if (b.dead) return;
            ctx.fillStyle = "#ff4757"; ctx.fillRect(b.x - 11, b.y - 11, 22, 22);
            ctx.fillStyle = "#fff"; ctx.fillRect(b.x - 6, b.y - 5, 4, 4); ctx.fillRect(b.x + 2, b.y - 5, 4, 4);
          });
          ctx.fillStyle = "#2be8ff"; ctx.fillRect(pl.x - 10, pl.y - 14, 20, 28);
          ctx.fillStyle = "#fff"; ctx.fillRect(pl.x - 4, pl.y - 9, 4, 4); ctx.fillRect(pl.x + 3, pl.y - 9, 4, 4);
          ctx.restore();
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
          ctx.fillStyle = "#0b0618"; ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = "#160f2b"; ctx.fillRect(OX, OY, COLS * SZ, ROWS * SZ);
          ctx.strokeStyle = "#a270ff"; ctx.lineWidth = 2; ctx.strokeRect(OX - 1, OY - 1, COLS * SZ + 2, ROWS * SZ + 2);
          for (var r = 0; r < ROWS; r++) {
            for (var c = 0; c < COLS; c++) {
              var v = board[r][c];
              if (v) {
                ctx.fillStyle = COLORS[v];
                ctx.fillRect(OX + c * SZ + 2, OY + r * SZ + 2, SZ - 4, SZ - 4);
              }
            }
          }
          for (var k = 0; k < 3; k++) {
            ctx.fillStyle = COLORS[cur.gems[k]];
            ctx.fillRect(OX + cur.x * SZ + 2, OY + (cur.y + k) * SZ + 2, SZ - 4, SZ - 4);
            ctx.strokeStyle = "#fff";
            ctx.strokeRect(OX + cur.x * SZ + 2, OY + (cur.y + k) * SZ + 2, SZ - 4, SZ - 4);
          }
          // Next preview
          ctx.fillStyle = "#cbbbe6"; ctx.font = "bold 12px monospace"; ctx.fillText("NEXT", OX + COLS * SZ + 24, OY + 16);
          for (var n = 0; n < 3; n++) {
            ctx.fillStyle = COLORS[next.gems[n]];
            ctx.fillRect(OX + COLS * SZ + 28, OY + 26 + n * 24, 20, 20);
          }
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
