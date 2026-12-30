/* EdgeVision Arcade — Games Pack 2 (15 new original games)
   All games are original works created for EdgeVision; original names and canvas-drawn art.
   Load AFTER arcade-more-games.js and BEFORE arcade.js. Registers into window.EV_ARCADE_GAMES. */
(function () {
  "use strict";
  var G = window.EV_ARCADE_GAMES;
  if (!G || G.pack2) return;
  var registerGame = G.register;
  var mulberry32 = G.mulberry32;
  var SFX = G.SFX;
  var ART = window.EV_ARCADE_ART || null;

  // ---------- shared helpers ----------
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function scan(ctx, W, H) { if (ART && ART.scanlines) ART.scanlines(ctx, W, H, 0.07); }
  function glow(ctx, x, y, r, col) { if (ART && ART.glow) ART.glow(ctx, x, y, r, col); }
  function vgrad(ctx, W, H, c1, c2, c3) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, c1); if (c3) g.addColorStop(0.55, c2); g.addColorStop(1, c3 || c2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  function text(ctx, str, x, y, size, col, align) {
    ctx.font = "bold " + (size || 14) + "px monospace";
    ctx.textAlign = align || "center"; ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillText(str, x + 1.5, y + 1.5);
    ctx.fillStyle = col || "#fff"; ctx.fillText(str, x, y);
  }
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function circle(ctx, x, y, r, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  // Edge detection for buttons: returns true once per press.
  function edges() {
    var prev = {};
    return function (inp, key) {
      var now = !!inp[key], was = !!prev[key];
      prev[key] = now;
      return now && !was;
    };
  }
  // Direction requests from keys, d-pad taps (pendingDir) and screen swipes.
  function dirReader() {
    var swipeFrom = null, swipeDir = null;
    return {
      pointer: function (nx, ny, type) {
        if (type === "down") { swipeFrom = { x: nx, y: ny }; return null; }
        if (!swipeFrom) return null;
        var dx = nx - swipeFrom.x, dy = ny - swipeFrom.y, out = null;
        if (Math.max(Math.abs(dx), Math.abs(dy)) > 0.05) {
          out = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
          swipeFrom = { x: nx, y: ny };
        }
        if (type === "up") swipeFrom = null;
        return out;
      },
      queueSwipe: function (d) { if (d) swipeDir = d; },
      read: function (inp) {
        var d = null;
        if (inp.left) d = "left"; else if (inp.right) d = "right"; else if (inp.up) d = "up"; else if (inp.down) d = "down";
        if (inp.pendingDir) { d = inp.pendingDir; inp.pendingDir = null; }
        if (swipeDir) { d = swipeDir; swipeDir = null; }
        return d;
      }
    };
  }
  function particles() {
    var list = [];
    return {
      burst: function (x, y, col, n, spd) {
        for (var i = 0; i < (n || 10); i++) {
          var a = Math.random() * Math.PI * 2, s = (0.4 + Math.random()) * (spd || 3);
          list.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 18 + Math.random() * 12, max: 30, col: col });
        }
      },
      step: function (grav) {
        for (var i = list.length - 1; i >= 0; i--) {
          var p = list[i]; p.x += p.vx; p.y += p.vy; p.vy += grav || 0; p.life--;
          if (p.life <= 0) list.splice(i, 1);
        }
      },
      draw: function (ctx) {
        list.forEach(function (p) {
          ctx.globalAlpha = clamp(p.life / 20, 0, 1);
          ctx.fillStyle = p.col; var s = p.life > 14 ? 4 : 2;
          ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
        });
        ctx.globalAlpha = 1;
      }
    };
  }
  function floater() {
    var list = [];
    return {
      add: function (x, y, str, col) { list.push({ x: x, y: y, str: str, col: col || "#fff27a", life: 50 }); },
      step: function () { for (var i = list.length - 1; i >= 0; i--) { list[i].y -= 0.6; if (--list[i].life <= 0) list.splice(i, 1); } },
      draw: function (ctx) { list.forEach(function (f) { ctx.globalAlpha = clamp(f.life / 25, 0, 1); text(ctx, f.str, f.x, f.y, 14, f.col); }); ctx.globalAlpha = 1; }
    };
  }

  var PACK = [];
  function add(def) { registerGame(def); PACK.push(def.id); }

  // ==================== 1. COIL COURIER (snake) ====================
  add({
    id: "coil-courier", title: "Coil Courier", floor: "80s", category: "action", twoPlayer: false,
    icon: "🐍", color: "#38f2b0", marquee: "linear-gradient(135deg,#38f2b0,#0b6b8a)",
    controls: "dpad", hint: "Steer: Arrows/WASD or swipe · Eat parcels, dodge walls and your own tail",
    ticketRate: 0.05,
    create: function (opts) {
      var W = 480, H = 360, COLS = 24, ROWS = 16, T = 20, OX = 0, OY = 40;
      var rng = mulberry32(opts.seed), dirs = dirReader(), fx = particles(), fl = floater(), edge = edges();
      var snake, dir, nextDir, food, score = 0, over = false, tick = 0, stepEvery = 8, eaten = 0, level = 1, bonus = null, bonusClock = 0, grow = 0, started = false;
      function occupied(x, y) { for (var i = 0; i < snake.length; i++) if (snake[i].x === x && snake[i].y === y) return true; return false; }
      function placeFood() {
        var tries = 0, x, y;
        do { x = Math.floor(rng() * COLS); y = Math.floor(rng() * ROWS); tries++; } while (occupied(x, y) && tries < 500);
        food = { x: x, y: y, gold: rng() < 0.15 };
      }
      function reset() {
        snake = [{ x: 8, y: 8 }, { x: 7, y: 8 }, { x: 6, y: 8 }, { x: 5, y: 8 }];
        dir = "right"; nextDir = "right"; started = false; placeFood();
      }
      reset();
      var OPP = { left: "right", right: "left", up: "down", down: "up" };
      var VEC = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
      function die() { over = true; SFX.over(); fx.burst(OX + snake[0].x * T + 10, OY + snake[0].y * T + 10, "#ff5c8a", 24, 4); opts.onGameOver(score); }
      return {
        width: W, height: H,
        onPointer: function (nx, ny, type) { dirs.queueSwipe(dirs.pointer(nx, ny, type)); },
        update: function (inp) {
          fx.step(0); fl.step();
          if (over) return;
          var d = dirs.read(inp);
          if (d && d !== OPP[dir]) { nextDir = d; started = true; }
          if (!started) { opts.onHud({ score: score, extra: "Press a direction to start" }); return; }
          tick++;
          if (tick % stepEvery !== 0) { opts.onHud({ score: score, extra: "Len " + snake.length + " · Lv " + level }); return; }
          dir = nextDir;
          var v = VEC[dir], h = { x: snake[0].x + v[0], y: snake[0].y + v[1] };
          if (h.x < 0 || h.y < 0 || h.x >= COLS || h.y >= ROWS) return die();
          var tailIsLeaving = grow === 0;
          for (var i = 0; i < snake.length - (tailIsLeaving ? 1 : 0); i++) if (snake[i].x === h.x && snake[i].y === h.y) return die();
          snake.unshift(h);
          if (h.x === food.x && h.y === food.y) {
            var pts = food.gold ? 50 : 10;
            score += pts; grow += food.gold ? 2 : 1; eaten++;
            SFX.coin(); fx.burst(OX + h.x * T + 10, OY + h.y * T + 10, food.gold ? "#ffcf56" : "#ff7f32", 12);
            fl.add(OX + h.x * T + 10, OY + h.y * T, "+" + pts);
            placeFood();
            if (eaten % 5 === 0) { level++; stepEvery = Math.max(4, stepEvery - 1); bonus = { x: Math.floor(rng() * COLS), y: Math.floor(rng() * ROWS), t: 60 }; bonusClock = 60 * 8; }
          }
          if (bonus && h.x === bonus.x && h.y === bonus.y) { score += 100; SFX.power(); fl.add(OX + h.x * T + 10, OY + h.y * T, "+100"); fx.burst(OX + h.x * T + 10, OY + h.y * T + 10, "#2be8ff", 18); bonus = null; }
          if (grow > 0) grow--; else snake.pop();
          if (bonus) { bonusClock--; if (bonusClock <= 0) bonus = null; }
          opts.onHud({ score: score, extra: "Len " + snake.length + " · Lv " + level });
        },
        draw: function (ctx) {
          vgrad(ctx, W, H, "#071a1a", "#04100f");
          for (var y = 0; y < ROWS; y++) for (var x = 0; x < COLS; x++) {
            ctx.fillStyle = (x + y) % 2 ? "#0a2422" : "#0c2a27";
            ctx.fillRect(OX + x * T, OY + y * T, T, T);
          }
          ctx.strokeStyle = "#38f2b0"; ctx.lineWidth = 3; ctx.strokeRect(OX + 1, OY + 1, COLS * T - 2, ROWS * T - 2);
          // food: parcel
          var fx0 = OX + food.x * T, fy0 = OY + food.y * T;
          ctx.fillStyle = food.gold ? "#ffcf56" : "#d98a45"; ctx.fillRect(fx0 + 3, fy0 + 4, 14, 13);
          ctx.fillStyle = food.gold ? "#fff3b0" : "#f2b070"; ctx.fillRect(fx0 + 3, fy0 + 4, 14, 3);
          ctx.fillStyle = "#fff6d8"; ctx.fillRect(fx0 + 9, fy0 + 4, 2, 13);
          if (bonus) {
            var pulse = 1 + 0.15 * Math.sin(tick * 0.3);
            glow(ctx, OX + bonus.x * T + 10, OY + bonus.y * T + 10, 16, "rgba(43,232,255,0.6)");
            circle(ctx, OX + bonus.x * T + 10, OY + bonus.y * T + 10, 7 * pulse, "#2be8ff");
            circle(ctx, OX + bonus.x * T + 8, OY + bonus.y * T + 8, 2.5, "#fff");
          }
          for (var i = snake.length - 1; i >= 0; i--) {
            var s = snake[i], sx = OX + s.x * T, sy = OY + s.y * T;
            var shade = i === 0 ? "#b8ffe2" : (i % 2 ? "#38f2b0" : "#22c994");
            ctx.fillStyle = shade; rr(ctx, sx + 2, sy + 2, T - 4, T - 4, 5); ctx.fill();
            if (i === 0) {
              var v = VEC[dir];
              var ex = sx + 10 + v[0] * 4, ey = sy + 10 + v[1] * 4;
              var px = v[0] ? 0 : 4, py = v[1] ? 0 : 4;
              circle(ctx, ex - px, ey - py, 2.4, "#06201a"); circle(ctx, ex + px, ey + py, 2.4, "#06201a");
            }
          }
          fx.draw(ctx); fl.draw(ctx);
          text(ctx, "COIL COURIER", 12, 26, 16, "#38f2b0", "left");
          text(ctx, "SCORE " + score, W - 12, 26, 16, "#ffcf56", "right");
          if (!started && !over) { ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.fillRect(90, 180, 300, 40); text(ctx, "PRESS A DIRECTION TO START", W / 2, 206, 15, "#b8ffe2"); }
          scan(ctx, W, H);
        }
      };
    }
  });

  // ==================== 2. RIBBIT RUN (lane crossing) ====================
  add({
    id: "ribbit-run", title: "Ribbit Run", floor: "80s", category: "action", twoPlayer: false,
    icon: "🐸", color: "#9be34a", marquee: "linear-gradient(135deg,#9be34a,#1f7a3a)",
    controls: "dpad", hint: "Hop: Arrows/WASD or swipe · Cross the road and ride the lily pads home",
    ticketRate: 0.05,
    create: function (opts) {
      var W = 480, H = 360, T = 40, ROWS = 9;
      // rows from top: 0 homes, 1 river, 2 river, 3 river, 4 middle bank, 5 road, 6 road, 7 road, 8 start
      var rng = mulberry32(opts.seed), dirs = dirReader(), fx = particles(), fl = floater();
      var lanes = [], homes = [false, false, false, false, false], p, score = 0, lives = 3, level = 1, over = false, timer = 0, frame = 0, bestRow = 8, hopT = 0, deadT = 0, homeCount = 0;
      function buildLanes() {
        var sp = 1 + (level - 1) * 0.18;
        lanes = [];
        lanes[1] = { type: "river", dir: 1, spd: 0.9 * sp, items: [], w: 78, gap: 70, kind: "pad" };
        lanes[2] = { type: "river", dir: -1, spd: 1.3 * sp, items: [], w: 110, gap: 80, kind: "log" };
        lanes[3] = { type: "river", dir: 1, spd: 1.05 * sp, items: [], w: 64, gap: 62, kind: "pad" };
        lanes[5] = { type: "road", dir: -1, spd: 1.6 * sp, items: [], w: 44, gap: 120, kind: "car", col: "#ff5c8a" };
        lanes[6] = { type: "road", dir: 1, spd: 1.2 * sp, items: [], w: 60, gap: 110, kind: "truck", col: "#ffcf56" };
        lanes[7] = { type: "road", dir: -1, spd: 2.0 * sp, items: [], w: 40, gap: 130, kind: "car", col: "#2be8ff" };
        for (var r = 1; r <= 7; r++) {
          var L = lanes[r]; if (!L) continue;
          var x = rng() * 100;
          while (x < W + 200) { L.items.push({ x: x, w: L.w }); x += L.w + L.gap * (0.8 + rng() * 0.5); }
          L.span = x;
        }
      }
      function resetPlayer() { p = { x: W / 2, row: 8 }; bestRow = 8; timer = 60 * 30; }
      buildLanes(); resetPlayer();
      function loseLife(why) {
        if (deadT > 0) return;
        lives--; SFX.hit(); fx.burst(p.x, p.row * T + 20, why === "water" ? "#7fd4ff" : "#ff5c8a", 20, 4);
        if (lives <= 0) { over = true; SFX.over(); opts.onGameOver(score); return; }
        deadT = 40;
      }
      return {
        width: W, height: H,
        onPointer: function (nx, ny, type) { dirs.queueSwipe(dirs.pointer(nx, ny, type)); },
        update: function (inp) {
          frame++; fx.step(0); fl.step();
          if (over) return;
          lanes.forEach(function (L) {
            if (!L) return;
            L.items.forEach(function (it) {
              it.x += L.dir * L.spd;
              if (L.dir > 0 && it.x > L.span - 100) it.x -= L.span;
              if (L.dir < 0 && it.x + it.w < -100) it.x += L.span;
            });
          });
          if (deadT > 0) { deadT--; if (deadT === 0) resetPlayer(); return; }
          var d = dirs.read(inp);
          if (d) {
            var nr = p.row, nx2 = p.x;
            if (d === "up") nr--; else if (d === "down") nr++; else if (d === "left") nx2 -= T; else nx2 += T;
            if (nr >= 0 && nr <= 8) {
              p.row = nr; p.x = clamp(nx2, 16, W - 16); hopT = 8; SFX.jump();
              if (p.row < bestRow) { bestRow = p.row; score += 10; }
            }
          }
          // riding / hazards
          var L = lanes[p.row];
          if (L && L.type === "river") {
            var on = null;
            L.items.forEach(function (it) { if (p.x > it.x - 4 && p.x < it.x + it.w + 4) on = it; });
            if (!on) return loseLife("water");
            p.x += L.dir * L.spd;
            if (p.x < 6 || p.x > W - 6) return loseLife("water");
          } else if (L && L.type === "road") {
            for (var i = 0; i < L.items.length; i++) { var c = L.items[i]; if (p.x + 12 > c.x && p.x - 12 < c.x + c.w) return loseLife("road"); }
          }
          if (p.row === 0) {
            var slot = Math.floor(p.x / (W / 5));
            var cx = slot * (W / 5) + W / 10;
            if (Math.abs(p.x - cx) < 26 && !homes[slot]) {
              homes[slot] = true; homeCount++; score += 50 + Math.floor(timer / 6); SFX.power();
              fl.add(cx, 30, "+" + (50 + Math.floor(timer / 6)));
              if (homes.every(function (h) { return h; })) {
                score += 500; level++; SFX.win(); fl.add(W / 2, 180, "ALL HOME! +500");
                homes = [false, false, false, false, false]; buildLanes();
              }
              resetPlayer();
            } else return loseLife("bank");
          }
          timer--;
          if (timer <= 0) loseLife("time");
          opts.onHud({ score: score, extra: "Lv " + level + " · ♥" + lives + " · " + Math.ceil(timer / 60) + "s" });
        },
        draw: function (ctx) {
          // home bank
          ctx.fillStyle = "#1d4d2b"; ctx.fillRect(0, 0, W, T);
          for (var s = 0; s < 5; s++) {
            var hx = s * (W / 5);
            ctx.fillStyle = "#0d3a55"; ctx.fillRect(hx + 8, 4, W / 5 - 16, T - 8);
            if (homes[s]) drawFrog(ctx, hx + W / 10, T / 2, 0, "#6fcf3a");
          }
          // river
          vgradRows(ctx, T, T * 4, "#0b4f7a", "#083a5c");
          for (var wI = 0; wI < 14; wI++) { ctx.fillStyle = "rgba(160,220,255,0.18)"; ctx.fillRect((wI * 47 + frame * 0.6) % W, T + 10 + (wI * 31) % (T * 3 - 16), 18, 2); }
          ctx.fillStyle = "#2f6b34"; ctx.fillRect(0, T * 4, W, T);
          ctx.fillStyle = "#2a2a33"; ctx.fillRect(0, T * 5, W, T * 3);
          for (var rr2 = 6; rr2 <= 7; rr2++) for (var lx = 0; lx < W; lx += 40) { ctx.fillStyle = "#d8d8c0"; ctx.fillRect(lx, rr2 * T - 2, 22, 3); }
          ctx.fillStyle = "#3a6b3a"; ctx.fillRect(0, T * 8, W, T);
          for (var r = 1; r <= 7; r++) {
            var L = lanes[r]; if (!L) continue;
            L.items.forEach(function (it) {
              var y = r * T;
              if (L.kind === "log") {
                ctx.fillStyle = "#7a4a22"; rr(ctx, it.x, y + 8, it.w, T - 16, 8); ctx.fill();
                ctx.fillStyle = "#9a6332"; ctx.fillRect(it.x + 6, y + 12, it.w - 12, 3);
                ctx.fillStyle = "#5a3416"; ctx.fillRect(it.x + 2, y + 10, 4, T - 20);
              } else if (L.kind === "pad") {
                for (var k = 0; k < Math.round(it.w / 32); k++) {
                  var px = it.x + 16 + k * 32;
                  circle(ctx, px, y + 20, 15, "#3fae4a"); circle(ctx, px, y + 20, 10, "#58c95c");
                  ctx.fillStyle = "#0b4f7a"; ctx.beginPath(); ctx.moveTo(px, y + 20); ctx.lineTo(px + 15, y + 14); ctx.lineTo(px + 15, y + 26); ctx.fill();
                }
              } else {
                ctx.fillStyle = L.col; rr(ctx, it.x, y + 7, it.w, T - 14, 6); ctx.fill();
                ctx.fillStyle = "rgba(255,255,255,0.55)"; ctx.fillRect(it.x + (L.dir > 0 ? it.w - 16 : 6), y + 11, 10, 7);
                ctx.fillStyle = "#111"; ctx.fillRect(it.x + 6, y + 4, 8, 4); ctx.fillRect(it.x + it.w - 14, y + 4, 8, 4);
                ctx.fillRect(it.x + 6, y + T - 8, 8, 4); ctx.fillRect(it.x + it.w - 14, y + T - 8, 8, 4);
              }
            });
          }
          if (deadT === 0 || deadT % 6 < 3) drawFrog(ctx, p.x, p.row * T + 20 - (hopT > 0 ? 4 : 0), 0, "#9be34a");
          if (hopT > 0) hopT--;
          fx.draw(ctx); fl.draw(ctx);
          // timer bar
          ctx.fillStyle = "rgba(0,0,0,0.4)"; ctx.fillRect(0, H - 5, W, 5);
          ctx.fillStyle = timer < 400 ? "#ff5c8a" : "#9be34a"; ctx.fillRect(0, H - 5, W * clamp(timer / 1800, 0, 1), 5);
          scan(ctx, W, H);
        }
      };
      function vgradRows(c, y, h, a, b) { var g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, y, W, h); }
      function drawFrog(c, x, y, a, col) {
        c.save(); c.translate(x, y);
        c.fillStyle = "#2f7a22"; c.fillRect(-14, -4, 6, 12); c.fillRect(8, -4, 6, 12);
        circle(c, 0, 1, 12, col);
        circle(c, -6, -9, 4.5, col); circle(c, 6, -9, 4.5, col);
        circle(c, -6, -9, 2.2, "#fff"); circle(c, 6, -9, 2.2, "#fff");
        circle(c, -6, -9, 1.1, "#111"); circle(c, 6, -9, 1.1, "#111");
        c.restore();
      }
    }
  });

  // ==================== 3. ORBIT POP (bubble shooter) ====================
  add({
    id: "orbit-pop", title: "Orbit Pop", floor: "90s", category: "puzzles", twoPlayer: false,
    icon: "🫧", color: "#ff7fd1", marquee: "linear-gradient(135deg,#ff7fd1,#5b2bff)",
    controls: "lr-a", hint: "Aim: ◀ ▶ · Shoot: Space/A · Or tap where you want to shoot · Match 3+",
    ticketRate: 0.05,
    create: function (opts) {
      var W = 480, H = 360, R = 14, COLS = 12, ROWS = 12, OX = 72, TOP = 26;
      var COLORS = ["#ff4f7b", "#2be8ff", "#ffcf56", "#38f2b0", "#b07cff", "#ff8a3d"];
      var rng = mulberry32(opts.seed), fx = particles(), fl = floater(), edge = edges();
      var grid = [], angle = -Math.PI / 2, shot = null, cur = 0, next = 0, score = 0, over = false, level = 1, missShots = 0, frame = 0, dropRow = 0;
      var SX = OX + COLS * R * 2 / 2, SY = H - 26;
      function cx(r, c) { return OX + R + c * R * 2 + ((r + dropRow) % 2 ? R : 0); }
      function cy(r) { return TOP + R + r * (R * 1.74); }
      function colsIn(r) { return ((r + dropRow) % 2) ? COLS - 1 : COLS; }
      function neighbors(r, c) {
        var odd = (r + dropRow) % 2;
        var list = [[r, c - 1], [r, c + 1]];
        if (odd) list.push([r - 1, c], [r - 1, c + 1], [r + 1, c], [r + 1, c + 1]);
        else list.push([r - 1, c - 1], [r - 1, c], [r + 1, c - 1], [r + 1, c]);
        return list.filter(function (p) { return p[0] >= 0 && p[0] < ROWS && p[1] >= 0 && p[1] < colsIn(p[0]); });
      }
      function colorsInPlay() {
        var set = {};
        grid.forEach(function (row) { row.forEach(function (v) { if (v >= 0) set[v] = 1; }); });
        var ks = Object.keys(set).map(Number);
        return ks.length ? ks : [0, 1, 2];
      }
      function pickColor() { var ks = colorsInPlay(); return ks[Math.floor(rng() * ks.length)]; }
      function fillLevel() {
        grid = [];
        var rows = Math.min(7, 4 + level);
        for (var r = 0; r < ROWS; r++) {
          grid.push([]);
          for (var c = 0; c < COLS; c++) grid[r].push(r < rows && c < colsIn(r) ? Math.floor(rng() * Math.min(6, 3 + level)) : -1);
        }
        cur = pickColor(); next = pickColor(); missShots = 0;
      }
      fillLevel();
      function cluster(r, c, same) {
        var seen = {}, out = [], st = [[r, c]];
        seen[r + "," + c] = 1;
        while (st.length) {
          var p = st.pop(); out.push(p);
          neighbors(p[0], p[1]).forEach(function (n) {
            var k = n[0] + "," + n[1];
            if (seen[k] || grid[n[0]][n[1]] < 0) return;
            if (same && grid[n[0]][n[1]] !== grid[r][c]) return;
            seen[k] = 1; st.push(n);
          });
        }
        return out;
      }
      function popAt(r, c) {
        var grp = cluster(r, c, true);
        if (grp.length >= 3) {
          grp.forEach(function (p) { fx.burst(cx(p[0], p[1]), cy(p[0]), COLORS[grid[p[0]][p[1]]], 8); grid[p[0]][p[1]] = -1; });
          var pts = grp.length * 20 + (grp.length - 3) * 10;
          score += pts; SFX.coin(); fl.add(cx(r, c), cy(r), "+" + pts);
          // drop floating
          var attached = {};
          for (var cc = 0; cc < colsIn(0); cc++) if (grid[0][cc] >= 0) cluster(0, cc, false).forEach(function (p) { attached[p[0] + "," + p[1]] = 1; });
          var dropped = 0;
          for (var rr2 = 0; rr2 < ROWS; rr2++) for (var c2 = 0; c2 < COLS; c2++) {
            if (grid[rr2][c2] >= 0 && !attached[rr2 + "," + c2]) { fx.burst(cx(rr2, c2), cy(rr2), COLORS[grid[rr2][c2]], 6); grid[rr2][c2] = -1; dropped++; }
          }
          if (dropped) { score += dropped * 40; fl.add(cx(r, c), cy(r) + 18, "DROP +" + dropped * 40, "#2be8ff"); }
          return true;
        }
        return false;
      }
      function remaining() { var n = 0; grid.forEach(function (row) { row.forEach(function (v) { if (v >= 0) n++; }); }); return n; }
      function lowest() { var m = 0; for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) if (grid[r][c] >= 0) m = Math.max(m, cy(r) + R); return m; }
      function snap(x, y) {
        var best = null, bd = 1e9;
        for (var r = 0; r < ROWS; r++) for (var c = 0; c < colsIn(r); c++) {
          if (grid[r][c] >= 0) continue;
          var d = Math.hypot(cx(r, c) - x, cy(r) - y);
          if (d < bd) { bd = d; best = [r, c]; }
        }
        return best;
      }
      function fire() {
        if (shot || over) return;
        shot = { x: SX, y: SY - 18, vx: Math.cos(angle) * 9, vy: Math.sin(angle) * 9, col: cur };
        SFX.shoot();
      }
      var tapAim = null;
      return {
        width: W, height: H,
        onPointer: function (nx, ny, type) {
          if (type !== "down") return;
          var x = nx * W, y = ny * H;
          if (y > SY - 4) return;
          angle = clamp(Math.atan2(y - (SY - 18), x - SX), -Math.PI + 0.25, -0.25);
          fire();
        },
        update: function (inp) {
          frame++; fx.step(0.05); fl.step();
          if (over) return;
          if (!shot) {
            if (inp.left) angle -= 0.035;
            if (inp.right) angle += 0.035;
            angle = clamp(angle, -Math.PI + 0.25, -0.25);
            if (edge(inp, "a") || edge(inp, "b") || edge(inp, "up")) fire();
          } else {
            for (var s = 0; s < 3 && shot; s++) {
              shot.x += shot.vx / 3; shot.y += shot.vy / 3;
              if (shot.x < OX + R) { shot.x = OX + R; shot.vx = Math.abs(shot.vx); }
              if (shot.x > OX + COLS * R * 2 - R) { shot.x = OX + COLS * R * 2 - R; shot.vx = -Math.abs(shot.vx); }
              var hit = shot.y <= TOP + R;
              if (!hit) {
                for (var r = 0; r < ROWS && !hit; r++) for (var c = 0; c < colsIn(r); c++) {
                  if (grid[r][c] >= 0 && Math.hypot(cx(r, c) - shot.x, cy(r) - shot.y) < R * 1.85) { hit = true; break; }
                }
              }
              if (hit) {
                var cell = snap(shot.x, shot.y);
                var col = shot.col; shot = null;
                if (cell) {
                  grid[cell[0]][cell[1]] = col;
                  if (!popAt(cell[0], cell[1])) { missShots++; SFX.hit(); }
                  if (remaining() === 0) {
                    score += 300 + level * 100; level++; SFX.win(); fl.add(W / 2, 180, "CLEARED!");
                    fillLevel();
                  } else {
                    if (missShots >= 6) {
                      missShots = 0; dropRow++;
                      for (var k = 0; k < ROWS; k++) for (var q = 0; q < COLS; q++) if (q >= colsIn(k)) grid[k][q] = -1;
                      fl.add(W / 2, 60, "CEILING DROPS!", "#ff5c8a");
                    }
                    cur = next; next = pickColor();
                    if (lowest() >= SY - 44) { over = true; SFX.over(); opts.onGameOver(score); return; }
                  }
                }
              }
            }
          }
          opts.onHud({ score: score, extra: "Lv " + level + " · Left " + remaining() });
        },
        draw: function (ctx) {
          vgrad(ctx, W, H, "#1a0b33", "#0a0418");
          ctx.fillStyle = "#120826"; ctx.fillRect(OX - 4, 0, COLS * R * 2 + 8, H);
          ctx.strokeStyle = "#ff7fd1"; ctx.lineWidth = 3; ctx.strokeRect(OX - 4, 0, COLS * R * 2 + 8, H);
          ctx.fillStyle = "#3a1d66"; ctx.fillRect(OX - 2, 0, COLS * R * 2 + 4, TOP - 4);
          for (var r = 0; r < ROWS; r++) for (var c = 0; c < colsIn(r); c++) if (grid[r][c] >= 0) bubble(ctx, cx(r, c), cy(r), COLORS[grid[r][c]]);
          // danger line
          ctx.strokeStyle = "rgba(255,92,138,0.5)"; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.moveTo(OX, SY - 44); ctx.lineTo(OX + COLS * R * 2, SY - 44); ctx.stroke(); ctx.setLineDash([]);
          // aim guide with wall bounce
          if (!shot) {
            var gx = SX, gy = SY - 18, vx = Math.cos(angle), vy = Math.sin(angle);
            for (var i = 0; i < 70; i++) {
              gx += vx * 6; gy += vy * 6;
              if (gx < OX + R) { gx = OX + R; vx = Math.abs(vx); }
              if (gx > OX + COLS * R * 2 - R) { gx = OX + COLS * R * 2 - R; vx = -Math.abs(vx); }
              if (gy < TOP) break;
              if (i % 3 === 0) circle(ctx, gx, gy, 2.2, "rgba(255,255,255,0.55)");
            }
          }
          // launcher
          ctx.save(); ctx.translate(SX, SY); ctx.rotate(angle + Math.PI / 2);
          ctx.fillStyle = "#ffcf56"; rr(ctx, -6, -34, 12, 34, 4); ctx.fill();
          ctx.restore();
          circle(ctx, SX, SY, 20, "#2a1650"); ctx.strokeStyle = "#ff7fd1"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(SX, SY, 20, 0, Math.PI * 2); ctx.stroke();
          if (!shot) bubble(ctx, SX, SY - 18, COLORS[cur]);
          else bubble(ctx, shot.x, shot.y, COLORS[shot.col]);
          bubble(ctx, SX + 44, SY + 2, COLORS[next]);
          text(ctx, "NEXT", SX + 44, SY - 16, 10, "#cbbbe6");
          text(ctx, "SCORE", 36, 40, 11, "#cbbbe6"); text(ctx, String(score), 36, 60, 16, "#ffcf56");
          text(ctx, "LEVEL", W - 36, 40, 11, "#cbbbe6"); text(ctx, String(level), W - 36, 60, 16, "#ff7fd1");
          text(ctx, "DROP IN", 36, 100, 10, "#cbbbe6"); text(ctx, String(6 - missShots), 36, 118, 14, "#fff");
          fx.draw(ctx); fl.draw(ctx);
          scan(ctx, W, H);
        }
      };
      function bubble(c, x, y, col) {
        circle(c, x, y + 1, R - 1, "rgba(0,0,0,0.35)");
        circle(c, x, y, R - 1.5, col);
        c.globalAlpha = 0.35; circle(c, x, y, R - 5, "#ffffff"); c.globalAlpha = 1;
        circle(c, x, y, R - 6.5, col);
        circle(c, x - 4, y - 5, 3, "rgba(255,255,255,0.85)");
      }
    }
  });

  // ==================== 4. ECHO ORBS (memory sequence) ====================
  add({
    id: "echo-orbs", title: "Echo Orbs", floor: "80s", category: "puzzles", twoPlayer: false,
    icon: "🔮", color: "#b07cff", marquee: "linear-gradient(135deg,#b07cff,#2be8ff)",
    controls: "dpad", hint: "Watch the orbs flash, then repeat with ◀ ▲ ▶ ▼ (or tap the orbs)",
    ticketRate: 0.06,
    create: function (opts) {
      var W = 480, H = 360;
      var rng = mulberry32(opts.seed), fx = particles(), fl = floater();
      var COLS = ["#38f2b0", "#ff5c8a", "#ffcf56", "#2be8ff"]; // left up right down
      var DIRS = ["left", "up", "right", "down"];
      var POS = [[130, 180], [240, 90], [350, 180], [240, 270]];
      var TONES = [392, 523, 587, 659];
      var seq = [], phase = "show", showIdx = 0, showT = 0, inputIdx = 0, lit = -1, litT = 0, score = 0, over = false, lives = 3, round = 0, pauseT = 40, prev = {}, speed = 34, flashWrong = 0;
      function newRound() { seq.push(Math.floor(rng() * 4)); round++; phase = "show"; showIdx = 0; showT = 0; inputIdx = 0; pauseT = 40; speed = Math.max(16, 36 - round); }
      newRound();
      function light(i) { lit = i; litT = Math.max(10, speed - 8); SFX.beat(TONES[i]); }
      function press(i) {
        if (phase !== "input" || over) return;
        light(i);
        if (seq[inputIdx] === i) {
          inputIdx++;
          score += 10;
          if (inputIdx >= seq.length) {
            score += 20 * seq.length; SFX.power();
            fl.add(W / 2, 190, "ROUND " + round + " CLEAR +" + 20 * seq.length);
            fx.burst(W / 2, 180, COLS[i], 16);
            phase = "pause"; pauseT = 50;
          }
        } else {
          lives--; flashWrong = 20; SFX.hit();
          if (lives <= 0) { over = true; SFX.over(); opts.onGameOver(score); return; }
          fl.add(W / 2, 190, "OOPS! WATCH AGAIN", "#ff5c8a");
          phase = "show"; showIdx = 0; showT = 0; inputIdx = 0; pauseT = 50;
        }
      }
      return {
        width: W, height: H,
        onPointer: function (nx, ny, type) {
          if (type !== "down") return;
          var x = nx * W, y = ny * H, best = -1, bd = 70;
          POS.forEach(function (p, i) { var d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = i; } });
          if (best >= 0) press(best);
        },
        update: function (inp) {
          fx.step(0); fl.step();
          if (litT > 0 && --litT === 0) lit = -1;
          if (flashWrong > 0) flashWrong--;
          if (over) return;
          if (pauseT > 0) { pauseT--; }
          else if (phase === "pause") { newRound(); }
          else if (phase === "show") {
            showT++;
            if (showT === 1) light(seq[showIdx]);
            if (showT >= speed) { showT = 0; showIdx++; if (showIdx >= seq.length) { phase = "input"; lit = -1; } }
          }
          for (var k = 0; k < 4; k++) {
            var key = DIRS[k], now = !!inp[key];
            if (now && !prev[key]) press(k);
            prev[key] = now;
          }
          if (inp.pendingDir) { var pi = DIRS.indexOf(inp.pendingDir); inp.pendingDir = null; }
          opts.onHud({ score: score, extra: "Round " + round + " · ♥" + lives + (phase === "input" ? " · YOUR TURN" : " · WATCH") });
        },
        draw: function (ctx) {
          vgrad(ctx, W, H, "#160a2e", "#07030f");
          if (flashWrong > 0) { ctx.fillStyle = "rgba(255,60,100," + flashWrong / 40 + ")"; ctx.fillRect(0, 0, W, H); }
          // center hub
          circle(ctx, 240, 180, 44, "#1d1040"); ctx.strokeStyle = "#b07cff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(240, 180, 44, 0, Math.PI * 2); ctx.stroke();
          text(ctx, String(seq.length), 240, 188, 26, "#fff");
          text(ctx, "LENGTH", 240, 204, 9, "#cbbbe6");
          var arrows = ["◀", "▲", "▶", "▼"];
          POS.forEach(function (p, i) {
            var on = lit === i;
            if (on) glow(ctx, p[0], p[1], 70, COLS[i]);
            circle(ctx, p[0], p[1] + 4, 46, "rgba(0,0,0,0.45)");
            circle(ctx, p[0], p[1], 46, on ? "#ffffff" : COLS[i]);
            ctx.globalAlpha = on ? 0.0 : 0.45; circle(ctx, p[0], p[1], 40, "#000"); ctx.globalAlpha = 1;
            if (!on) { ctx.globalAlpha = 0.55; circle(ctx, p[0], p[1], 38, COLS[i]); ctx.globalAlpha = 1; }
            text(ctx, arrows[i], p[0], p[1] + 9, 26, on ? COLS[i] : "#ffffff");
          });
          text(ctx, phase === "input" ? "YOUR TURN" : (phase === "show" && pauseT === 0 ? "WATCH" : "GET READY"), 240, 26, 16, phase === "input" ? "#38f2b0" : "#ffcf56");
          for (var l = 0; l < lives; l++) text(ctx, "♥", 20 + l * 18, 26, 16, "#ff5c8a", "left");
          text(ctx, "SCORE " + score, W - 12, 26, 14, "#ffcf56", "right");
          // progress dots
          if (phase === "input") for (var d = 0; d < seq.length; d++) circle(ctx, W / 2 - (seq.length - 1) * 7 + d * 14, 340, 4, d < inputIdx ? "#38f2b0" : "#3a2a60");
          fx.draw(ctx); fl.draw(ctx);
          scan(ctx, W, H);
        }
      };
    }
  });

  // ==================== 5. CRITTER BONK (whack) ====================
  add({
    id: "critter-bonk", title: "Critter Bonk", floor: "90s", category: "action", twoPlayer: false,
    icon: "🔨", color: "#ff9f1a", marquee: "linear-gradient(135deg,#ff9f1a,#ff3f6e)",
    controls: "dpad-a", hint: "Tap critters to bonk them · Or move the hammer with the D-pad and press A · Don't bonk the sleepy kittens",
    ticketRate: 0.05,
    create: function (opts) {
      var W = 480, H = 360;
      var rng = mulberry32(opts.seed), fx = particles(), fl = floater(), edge = edges();
      var holes = [], score = 0, time = 60 * 45, over = false, combo = 0, cursor = 4, frame = 0, bonkT = 0, bonkHole = -1, level = 1, hits = 0;
      for (var i = 0; i < 9; i++) holes.push({ x: 100 + (i % 3) * 140, y: 100 + Math.floor(i / 3) * 90, state: "idle", t: 0, kind: "critter", up: 0 });
      var spawnCd = 40;
      function bonk(i) {
        var h = holes[i];
        bonkT = 10; bonkHole = i;
        if (h.state === "up" || h.state === "rise") {
          if (h.kind === "kitten") { score = Math.max(0, score - 50); combo = 0; SFX.hit(); fl.add(h.x, h.y - 30, "-50", "#ff5c8a"); h.state = "hide"; h.t = 0; }
          else {
            combo++; hits++;
            var pts = (h.kind === "gold" ? 150 : 50) + Math.min(combo, 10) * 5;
            score += pts; SFX.coin(); fl.add(h.x, h.y - 30, "+" + pts, h.kind === "gold" ? "#ffcf56" : "#fff27a");
            fx.burst(h.x, h.y - 20, h.kind === "gold" ? "#ffcf56" : "#c98a4a", 12);
            h.state = "bonked"; h.t = 0;
            if (hits % 12 === 0) level++;
          }
        } else { combo = 0; SFX.shoot(); }
      }
      return {
        width: W, height: H,
        onPointer: function (nx, ny, type) {
          if (type !== "down" || over) return;
          var x = nx * W, y = ny * H, best = -1, bd = 62;
          holes.forEach(function (h, i) { var d = Math.hypot(h.x - x, h.y - 10 - y); if (d < bd) { bd = d; best = i; } });
          if (best >= 0) { cursor = best; bonk(best); }
        },
        update: function (inp) {
          frame++; fx.step(0.1); fl.step();
          if (bonkT > 0) bonkT--;
          if (over) return;
          time--;
          if (time <= 0) { over = true; SFX.win(); opts.onGameOver(score, "Time's Up!"); return; }
          if (edge(inp, "left")) cursor = cursor % 3 === 0 ? cursor : cursor - 1;
          if (edge(inp, "right")) cursor = cursor % 3 === 2 ? cursor : cursor + 1;
          if (edge(inp, "up")) cursor = cursor >= 3 ? cursor - 3 : cursor;
          if (edge(inp, "down")) cursor = cursor < 6 ? cursor + 3 : cursor;
          if (edge(inp, "a") || edge(inp, "b")) bonk(cursor);
          spawnCd--;
          var active = holes.filter(function (h) { return h.state !== "idle"; }).length;
          if (spawnCd <= 0 && active < 2 + Math.floor(level / 2)) {
            var idle = []; holes.forEach(function (h, i) { if (h.state === "idle") idle.push(i); });
            if (idle.length) {
              var h = holes[idle[Math.floor(rng() * idle.length)]];
              h.state = "rise"; h.t = 0;
              var r = rng(); h.kind = r < 0.12 ? "gold" : (r < 0.3 ? "kitten" : "critter");
            }
            spawnCd = Math.max(14, 42 - level * 4) + Math.floor(rng() * 16);
          }
          holes.forEach(function (h) {
            h.t++;
            var stay = Math.max(34, 80 - level * 6);
            if (h.state === "rise") { h.up = Math.min(1, h.up + 0.15); if (h.up >= 1) { h.state = "up"; h.t = 0; } }
            else if (h.state === "up") { if (h.t > stay) { h.state = "hide"; h.t = 0; } }
            else if (h.state === "hide") { h.up = Math.max(0, h.up - 0.12); if (h.up <= 0) h.state = "idle"; }
            else if (h.state === "bonked") { if (h.t > 16) { h.state = "hide"; h.t = 0; } }
          });
          opts.onHud({ score: score, extra: Math.ceil(time / 60) + "s · Combo x" + combo });
        },
        draw: function (ctx) {
          vgrad(ctx, W, H, "#3b6b2a", "#1f3d18");
          for (var g = 0; g < 60; g++) { ctx.fillStyle = "rgba(255,255,255,0.05)"; ctx.fillRect((g * 83) % W, 40 + (g * 47) % (H - 40), 3, 6); }
          // fence
          ctx.fillStyle = "#8a5a32"; ctx.fillRect(0, 22, W, 8); ctx.fillRect(0, 40, W, 6);
          for (var f = 0; f < W; f += 36) ctx.fillRect(f, 12, 10, 40);
          holes.forEach(function (h, i) {
            ctx.save();
            ctx.fillStyle = "#1a0f08"; ctx.beginPath(); ctx.ellipse(h.x, h.y + 14, 44, 14, 0, 0, Math.PI * 2); ctx.fill();
            if (h.up > 0) {
              ctx.beginPath(); ctx.rect(h.x - 46, h.y - 70, 92, 84); ctx.clip();
              var yy = h.y + 16 - h.up * 44;
              if (h.kind === "kitten") {
                ctx.fillStyle = "#e8e2d8"; rr(ctx, h.x - 20, yy - 22, 40, 44, 14); ctx.fill();
                ctx.beginPath(); ctx.moveTo(h.x - 18, yy - 16); ctx.lineTo(h.x - 14, yy - 34); ctx.lineTo(h.x - 4, yy - 20); ctx.fill();
                ctx.beginPath(); ctx.moveTo(h.x + 18, yy - 16); ctx.lineTo(h.x + 14, yy - 34); ctx.lineTo(h.x + 4, yy - 20); ctx.fill();
                ctx.strokeStyle = "#333"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(h.x - 12, yy - 6); ctx.lineTo(h.x - 4, yy - 6); ctx.moveTo(h.x + 4, yy - 6); ctx.lineTo(h.x + 12, yy - 6); ctx.stroke();
                circle(ctx, h.x, yy + 2, 2.5, "#ff9fbf");
              } else {
                var gold = h.kind === "gold";
                ctx.fillStyle = gold ? "#ffcf56" : "#a8683a"; rr(ctx, h.x - 22, yy - 24, 44, 48, 16); ctx.fill();
                circle(ctx, h.x - 16, yy - 22, 8, gold ? "#e0a830" : "#8a5028"); circle(ctx, h.x + 16, yy - 22, 8, gold ? "#e0a830" : "#8a5028");
                ctx.fillStyle = gold ? "#fff1b8" : "#e8c39a"; ctx.beginPath(); ctx.ellipse(h.x, yy + 2, 13, 10, 0, 0, Math.PI * 2); ctx.fill();
                if (h.state === "bonked") {
                  ctx.strokeStyle = "#222"; ctx.lineWidth = 2;
                  [[-9], [9]].forEach(function (o) { ctx.beginPath(); ctx.moveTo(h.x + o[0] - 4, yy - 12); ctx.lineTo(h.x + o[0] + 4, yy - 4); ctx.moveTo(h.x + o[0] + 4, yy - 12); ctx.lineTo(h.x + o[0] - 4, yy - 4); ctx.stroke(); });
                } else {
                  circle(ctx, h.x - 9, yy - 8, 4, "#fff"); circle(ctx, h.x + 9, yy - 8, 4, "#fff");
                  circle(ctx, h.x - 9, yy - 8, 2, "#111"); circle(ctx, h.x + 9, yy - 8, 2, "#111");
                }
                circle(ctx, h.x, yy, 3.5, "#3a2010");
                if (gold && frame % 20 < 10) text(ctx, "✦", h.x + 24, yy - 22, 14, "#fff6c0");
              }
            }
            ctx.restore();
            ctx.fillStyle = "#2a160a"; ctx.beginPath(); ctx.ellipse(h.x, h.y + 18, 46, 12, 0, 0, Math.PI); ctx.fill();
            ctx.strokeStyle = "#5a3416"; ctx.lineWidth = 3; ctx.stroke();
            if (i === cursor) { ctx.strokeStyle = "rgba(255,242,122,0.9)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(h.x, h.y + 6, 54, 30, 0, 0, Math.PI * 2); ctx.stroke(); }
          });
          if (bonkT > 0 && bonkHole >= 0) {
            var bh = holes[bonkHole];
            ctx.save(); ctx.translate(bh.x + 26, bh.y - 40); ctx.rotate(-0.6 + (10 - bonkT) * 0.08);
            ctx.fillStyle = "#c9a06a"; ctx.fillRect(-3, 0, 6, 34);
            ctx.fillStyle = "#d0d6e0"; rr(ctx, -18, -14, 36, 18, 4); ctx.fill();
            ctx.restore();
          }
          // HUD strip
          ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.fillRect(0, 0, W, 0);
          text(ctx, "TIME " + Math.ceil(time / 60), 12, 20, 15, time < 600 ? "#ff5c8a" : "#fff", "left");
          text(ctx, "SCORE " + score, W - 12, 20, 15, "#ffcf56", "right");
          fx.draw(ctx); fl.draw(ctx);
          scan(ctx, W, H);
        }
      };
    }
  });

  // ==================== 6. SKY STACK (timing stacker) ====================
  add({
    id: "sky-stack", title: "Sky Stack", floor: "90s", category: "puzzles", twoPlayer: false,
    icon: "🏗️", color: "#ffcf56", marquee: "linear-gradient(135deg,#ffcf56,#ff7f32)",
    controls: "lr-a", hint: "Drop: Space/A or tap the screen · Stack blocks dead-center for PERFECT bonuses",
    ticketRate: 0.05,
    create: function (opts) {
      var W = 480, H = 360;
      var rng = mulberry32(opts.seed), fx = particles(), fl = floater(), edge = edges();
      var blocks = [{ x: 170, w: 140 }], cur = null, falling = [], score = 0, over = false, cam = 0, camTarget = 0, frame = 0, perfects = 0, hue = 200;
      var BH = 22, BASE_Y = 320;
      function spawn() {
        var top = blocks[blocks.length - 1];
        var fromLeft = blocks.length % 2 === 0;
        cur = { x: fromLeft ? -top.w : W, w: top.w, dir: fromLeft ? 1 : -1, spd: Math.min(7, 2.4 + blocks.length * 0.12) };
      }
      spawn();
      function drop() {
        if (!cur || over) return;
        var top = blocks[blocks.length - 1];
        var left = Math.max(cur.x, top.x), right = Math.min(cur.x + cur.w, top.x + top.w);
        var overlap = right - left;
        var y = BASE_Y - blocks.length * BH;
        if (overlap <= 0) {
          falling.push({ x: cur.x, y: y, w: cur.w, vy: 0, col: colorFor(blocks.length) });
          cur = null; over = true; SFX.over();
          setTimeout(function () { opts.onGameOver(score); }, 700);
          return;
        }
        if (Math.abs(cur.x - top.x) <= 4) {
          overlap = top.w; left = top.x; perfects++;
          score += 25; fl.add(W / 2, y - 10, "PERFECT +" + 25, "#38f2b0"); SFX.power();
          if (perfects % 3 === 0) overlap = Math.min(140, overlap + 12), left -= 6;
        } else {
          perfects = 0;
          if (cur.x < left) falling.push({ x: cur.x, y: y, w: left - cur.x, vy: 0, col: colorFor(blocks.length) });
          if (cur.x + cur.w > right) falling.push({ x: right, y: y, w: cur.x + cur.w - right, vy: 0, col: colorFor(blocks.length) });
          SFX.hit();
        }
        blocks.push({ x: left, w: overlap });
        score += 10;
        fx.burst(left + overlap / 2, y, "#fff", 6, 2);
        if (blocks.length > 9) camTarget = (blocks.length - 9) * BH;
        cur = null; spawn();
      }
      function colorFor(i) { return "hsl(" + ((hue + i * 14) % 360) + ",80%,60%)"; }
      return {
        width: W, height: H,
        onPointer: function (nx, ny, type) { if (type === "down") drop(); },
        update: function (inp) {
          frame++; fx.step(0.05); fl.step();
          cam += (camTarget - cam) * 0.12;
          falling.forEach(function (f) { f.vy += 0.5; f.y += f.vy; f.x += (f.vx || 0); });
          falling = falling.filter(function (f) { return f.y < H + 200 - cam + 400; });
          if (over) return;
          if (cur) {
            cur.x += cur.dir * cur.spd;
            if (cur.x < -cur.w - 10) cur.dir = 1;
            if (cur.x > W + 10) cur.dir = -1;
          }
          if (edge(inp, "a") || edge(inp, "b") || edge(inp, "down")) drop();
          opts.onHud({ score: score, extra: "Height " + (blocks.length - 1) });
        },
        draw: function (ctx) {
          var g = ctx.createLinearGradient(0, 0, 0, H);
          g.addColorStop(0, "#1b2a6b"); g.addColorStop(0.6, "#7a4fa8"); g.addColorStop(1, "#f2a36b");
          ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
          circle(ctx, 390, 70, 30, "#fff1b8");
          for (var c = 0; c < 5; c++) { ctx.fillStyle = "rgba(255,255,255,0.55)"; var cxp = ((c * 130 + frame * 0.3) % (W + 80)) - 40; ctx.beginPath(); ctx.ellipse(cxp, 50 + c * 28, 34, 10, 0, 0, Math.PI * 2); ctx.fill(); }
          ctx.save(); ctx.translate(0, cam);
          // skyline silhouette
          ctx.fillStyle = "rgba(30,20,60,0.45)";
          for (var b = 0; b < 12; b++) { var bh = 40 + ((b * 37) % 70); ctx.fillRect(b * 42, BASE_Y + BH - bh + 60, 34, bh + 400); }
          blocks.forEach(function (bl, i) {
            var y = BASE_Y - i * BH;
            ctx.fillStyle = i === 0 ? "#4a4a5a" : colorFor(i);
            ctx.fillRect(bl.x, y, bl.w, BH - 2);
            ctx.fillStyle = "rgba(255,255,255,0.28)"; ctx.fillRect(bl.x, y, bl.w, 4);
            ctx.fillStyle = "rgba(0,0,0,0.22)"; ctx.fillRect(bl.x, y + BH - 6, bl.w, 4);
            if (i > 0) { ctx.fillStyle = "rgba(120,200,255,0.7)"; for (var wx = bl.x + 6; wx < bl.x + bl.w - 8; wx += 16) ctx.fillRect(wx, y + 8, 8, 7); }
          });
          if (cur) {
            var cy2 = BASE_Y - blocks.length * BH;
            ctx.fillStyle = colorFor(blocks.length); ctx.fillRect(cur.x, cy2, cur.w, BH - 2);
            ctx.fillStyle = "rgba(255,255,255,0.3)"; ctx.fillRect(cur.x, cy2, cur.w, 4);
          }
          falling.forEach(function (f) { ctx.fillStyle = f.col; ctx.fillRect(f.x, f.y, f.w, BH - 2); });
          ctx.restore();
          fx.draw(ctx); fl.draw(ctx);
          text(ctx, "HEIGHT " + (blocks.length - 1), 12, 26, 15, "#fff", "left");
          text(ctx, "SCORE " + score, W - 12, 26, 15, "#fff27a", "right");
          scan(ctx, W, H);
        }
      };
    }
  });

  // ==================== 7. PUTT POCKET (mini golf) ====================
  add({
    id: "putt-pocket", title: "Putt Pocket", floor: "prize", category: "sports", twoPlayer: false,
    icon: "⛳", color: "#38f2b0", marquee: "linear-gradient(135deg,#38f2b0,#ffcf56)",
    controls: "lr-a", hint: "Aim: ◀ ▶ · Hold Space/A to charge, release to putt · Or drag back from the ball and let go",
    ticketRate: 0.08,
    create: function (opts) {
      var W = 480, H = 360;
      var rng = mulberry32(opts.seed), fx = particles(), fl = floater();
      // holes: start, cup, walls [x,y,w,h], sand [x,y,w,h], par
      var HOLES = [
        { s: [70, 180], c: [400, 180], walls: [], sand: [], par: 2 },
        { s: [70, 290], c: [400, 80], walls: [[230, 120, 20, 240]], sand: [], par: 3 },
        { s: [60, 70], c: [420, 290], walls: [[160, 0, 18, 230], [320, 130, 18, 230]], sand: [[220, 250, 70, 50]], par: 3 },
        { s: [240, 310], c: [240, 70], walls: [[120, 170, 100, 18], [260, 170, 100, 18]], sand: [[200, 200, 80, 40]], par: 3 },
        { s: [60, 180], c: [420, 180], walls: [[150, 60, 18, 150], [310, 150, 18, 150]], sand: [[220, 60, 60, 60], [220, 250, 60, 60]], par: 4 },
        { s: [60, 300], c: [420, 60], walls: [[120, 200, 240, 16], [120, 200, 16, 70], [360, 90, 16, 126], [230, 90, 146, 16]], sand: [], par: 4 },
        { s: [70, 60], c: [410, 300], walls: [[180, 0, 16, 150], [180, 220, 16, 140], [300, 80, 16, 200]], sand: [[80, 200, 70, 60]], par: 4 },
        { s: [240, 60], c: [240, 300], walls: [[60, 130, 150, 16], [270, 130, 150, 16], [140, 220, 200, 16]], sand: [[210, 160, 60, 44]], par: 4 },
        { s: [50, 180], c: [430, 180], walls: [[140, 100, 16, 160], [240, 0, 16, 140], [240, 220, 16, 140], [340, 100, 16, 160]], sand: [[180, 150, 40, 60]], par: 5 }
      ];
      var B = { l: 24, t: 40, r: 456, b: 340 };
      var hole = 0, ball, aim = 0, power = 0, charging = false, moving = false, strokes = 0, total = 0, score = 0, over = false, frame = 0, holeDoneT = 0, drag = null, results = [], msg = "", aPrev = false, sinkT = 0;
      function loadHole() {
        var h = HOLES[hole];
        ball = { x: h.s[0], y: h.s[1], vx: 0, vy: 0 };
        aim = Math.atan2(h.c[1] - ball.y, h.c[0] - ball.x);
        strokes = 0; moving = false; power = 0; charging = false; holeDoneT = 0; sinkT = 0;
      }
      loadHole();
      function inRect(x, y, r) { return x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3]; }
      function putt() {
        if (power < 0.05) { charging = false; power = 0; return; }
        var sp = 2 + power * 11;
        ball.vx = Math.cos(aim) * sp; ball.vy = Math.sin(aim) * sp;
        moving = true; strokes++; charging = false; power = 0; SFX.shoot();
      }
      function finishHole() {
        var h = HOLES[hole];
        var diff = strokes - h.par;
        var pts = Math.max(20, 200 - Math.max(0, diff) * 40 + (diff < 0 ? -diff * 60 : 0)) + (strokes === 1 ? 150 : 0);
        score += pts; results.push(strokes);
        msg = strokes === 1 ? "HOLE IN ONE! +" + pts : (diff < 0 ? "UNDER PAR! +" + pts : (diff === 0 ? "PAR +" + pts : "+" + pts));
        SFX.win(); fl.add(h.c[0], h.c[1] - 16, msg);
        holeDoneT = 90;
      }
      return {
        width: W, height: H,
        onPointer: function (nx, ny, type) {
          if (over || moving || holeDoneT > 0) return;
          var x = nx * W, y = ny * H;
          if (type === "down") { drag = { x: x, y: y }; }
          else if (type === "move" && drag) {
            var dx = drag.x - x, dy = drag.y - y, d = Math.hypot(dx, dy);
            if (d > 6) { aim = Math.atan2(dy, dx); power = clamp(d / 130, 0, 1); charging = true; }
          } else if (type === "up" && drag) {
            if (charging) putt();
            drag = null;
          }
        },
        update: function (inp) {
          frame++; fx.step(0); fl.step();
          if (over) return;
          var h = HOLES[hole];
          if (holeDoneT > 0) {
            holeDoneT--;
            if (holeDoneT === 0) {
              hole++;
              if (hole >= HOLES.length) { over = true; opts.onGameOver(score, "Course Complete!"); return; }
              loadHole();
            }
            return;
          }
          if (!moving) {
            if (!drag) {
              if (inp.left) aim -= 0.035;
              if (inp.right) aim += 0.035;
              if (inp.a) { charging = true; power = clamp(power + 0.018, 0, 1); }
              if (!inp.a && aPrev && charging) putt();
            }
            aPrev = !!inp.a;
          } else {
            var sand = h.sand.some(function (s) { return inRect(ball.x, ball.y, s); });
            var fr = sand ? 0.93 : 0.982;
            var steps = 3;
            for (var st = 0; st < steps; st++) {
              ball.x += ball.vx / steps; ball.y += ball.vy / steps;
              if (ball.x < B.l + 6) { ball.x = B.l + 6; ball.vx = -ball.vx * 0.75; SFX.beat(200); }
              if (ball.x > B.r - 6) { ball.x = B.r - 6; ball.vx = -ball.vx * 0.75; SFX.beat(200); }
              if (ball.y < B.t + 6) { ball.y = B.t + 6; ball.vy = -ball.vy * 0.75; SFX.beat(200); }
              if (ball.y > B.b - 6) { ball.y = B.b - 6; ball.vy = -ball.vy * 0.75; SFX.beat(200); }
              h.walls.forEach(function (w) {
                var nx = clamp(ball.x, w[0], w[0] + w[2]), ny = clamp(ball.y, w[1], w[1] + w[3]);
                var dx = ball.x - nx, dy = ball.y - ny, d = Math.hypot(dx, dy);
                if (d < 6) {
                  if (d === 0) { dy = -1; d = 0.01; }
                  var px = dx / d, py = dy / d;
                  ball.x = nx + px * 6; ball.y = ny + py * 6;
                  var dot = ball.vx * px + ball.vy * py;
                  if (dot < 0) { ball.vx -= 1.75 * dot * px; ball.vy -= 1.75 * dot * py; SFX.beat(240); }
                }
              });
              var dc = Math.hypot(ball.x - h.c[0], ball.y - h.c[1]);
              var spd = Math.hypot(ball.vx, ball.vy);
              if (dc < 9 && spd < 7) {
                ball.x = h.c[0]; ball.y = h.c[1]; ball.vx = 0; ball.vy = 0; moving = false; SFX.coin();
                finishHole(); break;
              } else if (dc < 11) { ball.vx += (h.c[0] - ball.x) * 0.02; ball.vy += (h.c[1] - ball.y) * 0.02; }
            }
            ball.vx *= fr; ball.vy *= fr;
            if (moving && Math.hypot(ball.vx, ball.vy) < 0.12) {
              ball.vx = 0; ball.vy = 0; moving = false;
              if (strokes >= h.par + 4) { // pick up: max strokes
                score += 10; results.push(strokes); fl.add(ball.x, ball.y - 14, "PICKED UP +10", "#ff9f1a");
                holeDoneT = 70;
              }
            }
          }
          opts.onHud({ score: score, extra: "Hole " + (hole + 1) + "/9 · Par " + h.par + " · Strokes " + strokes });
        },
        draw: function (ctx) {
          var h = HOLES[hole];
          ctx.fillStyle = "#5a3a1e"; ctx.fillRect(0, 0, W, H);
          // green with stripes
          for (var y = B.t; y < B.b; y += 20) { ctx.fillStyle = ((y / 20) | 0) % 2 ? "#3f9e46" : "#47ab4e"; ctx.fillRect(B.l, y, B.r - B.l, 20); }
          ctx.strokeStyle = "#8a5a32"; ctx.lineWidth = 8; ctx.strokeRect(B.l - 2, B.t - 2, B.r - B.l + 4, B.b - B.t + 4);
          h.sand.forEach(function (s) { ctx.fillStyle = "#e6d39a"; rr(ctx, s[0], s[1], s[2], s[3], 12); ctx.fill(); ctx.fillStyle = "rgba(160,130,70,0.35)"; for (var k = 0; k < 8; k++) ctx.fillRect(s[0] + 6 + (k * 13) % (s[2] - 10), s[1] + 6 + (k * 7) % (s[3] - 10), 3, 2); });
          h.walls.forEach(function (w) { ctx.fillStyle = "#7a4a22"; ctx.fillRect(w[0], w[1], w[2], w[3]); ctx.fillStyle = "#a86a36"; ctx.fillRect(w[0] + 2, w[1] + 2, Math.max(1, w[2] - 4), 3); });
          // cup & flag
          circle(ctx, h.c[0], h.c[1], 9, "#0b0b0b"); circle(ctx, h.c[0], h.c[1], 7, "#1c1c1c");
          ctx.strokeStyle = "#eee"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(h.c[0], h.c[1]); ctx.lineTo(h.c[0], h.c[1] - 40); ctx.stroke();
          ctx.fillStyle = "#ff3f6e"; ctx.beginPath(); ctx.moveTo(h.c[0], h.c[1] - 40); ctx.lineTo(h.c[0] + 22, h.c[1] - 33); ctx.lineTo(h.c[0], h.c[1] - 26); ctx.fill();
          if (holeDoneT === 0 || holeDoneT % 8 < 6) {
            circle(ctx, ball.x + 2, ball.y + 3, 6, "rgba(0,0,0,0.3)");
            circle(ctx, ball.x, ball.y, 6, "#ffffff"); circle(ctx, ball.x - 2, ball.y - 2, 2, "#dfefff");
          }
          if (!moving && holeDoneT === 0) {
            var len = 30 + power * 70;
            ctx.strokeStyle = "rgba(255,255,255,0.8)"; ctx.setLineDash([5, 5]); ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(ball.x, ball.y); ctx.lineTo(ball.x + Math.cos(aim) * len, ball.y + Math.sin(aim) * len); ctx.stroke(); ctx.setLineDash([]);
            var ex = ball.x + Math.cos(aim) * len, ey = ball.y + Math.sin(aim) * len;
            ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(ex + Math.cos(aim) * 8, ey + Math.sin(aim) * 8); ctx.lineTo(ex + Math.cos(aim + 2.5) * 6, ey + Math.sin(aim + 2.5) * 6); ctx.lineTo(ex + Math.cos(aim - 2.5) * 6, ey + Math.sin(aim - 2.5) * 6); ctx.fill();
            // power meter
            ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(W / 2 - 70, H - 16, 140, 10);
            ctx.fillStyle = power > 0.8 ? "#ff5c8a" : "#ffcf56"; ctx.fillRect(W / 2 - 70, H - 16, 140 * power, 10);
          }
          // top bar
          ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.fillRect(0, 0, W, 32);
          text(ctx, "HOLE " + (hole + 1) + "/9  PAR " + h.par, 12, 22, 14, "#fff", "left");
          text(ctx, "STROKES " + strokes, W / 2, 22, 14, "#b8ffe2");
          text(ctx, "SCORE " + score, W - 12, 22, 14, "#ffcf56", "right");
          fx.draw(ctx); fl.draw(ctx);
          scan(ctx, W, H);
        }
      };
    }
  });

  // ==================== 8. COMET SLICER (swipe slicer) ====================
  add({
    id: "comet-slicer", title: "Comet Slicer", floor: "00s", category: "action", twoPlayer: false,
    icon: "☄️", color: "#ff7f32", marquee: "linear-gradient(135deg,#ff7f32,#ff3fa4)",
    controls: "dpad-a", hint: "Swipe across comets to slice them · Or move the blade with the D-pad while holding A · Avoid dark mines · Miss 3 comets and it's over",
    ticketRate: 0.05,
    create: function (opts) {
      var W = 480, H = 360;
      var rng = mulberry32(opts.seed), fx = particles(), fl = floater();
      var items = [], halves = [], trail = [], score = 0, lives = 3, over = false, frame = 0, spawnCd = 50, combo = 0, comboT = 0, level = 1, sliced = 0;
      var blade = { x: 240, y: 200, px: 240, py: 200 };
      var pointers = {}, lastPtr = null;
      function spawnWave() {
        var n = 1 + Math.floor(rng() * Math.min(4, 1 + level));
        for (var i = 0; i < n; i++) {
          var x = 60 + rng() * (W - 120);
          var mine = rng() < Math.min(0.28, 0.1 + level * 0.03);
          var gold = !mine && rng() < 0.1;
          items.push({ x: x, y: H + 20, vx: (W / 2 - x) / 90 + (rng() - 0.5) * 1.5, vy: -(8.6 + rng() * 1.8 + level * 0.15), r: gold ? 15 : 19, mine: mine, gold: gold, rot: rng() * 6, counted: false });
        }
      }
      function segDist(px, py, ax, ay, bx, by) {
        var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
        var t = l2 ? clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0;
        return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
      }
      function sliceSeg(ax, ay, bx, by) {
        if (Math.hypot(bx - ax, by - ay) < 3) return;
        trail.push({ ax: ax, ay: ay, bx: bx, by: by, life: 12 });
        var cut = 0;
        for (var i = items.length - 1; i >= 0; i--) {
          var it = items[i];
          if (segDist(it.x, it.y, ax, ay, bx, by) < it.r + 4) {
            items.splice(i, 1);
            if (it.mine) {
              lives--; combo = 0; SFX.hit(); fx.burst(it.x, it.y, "#ff5c8a", 26, 5); fl.add(it.x, it.y, "MINE!", "#ff5c8a");
              if (lives <= 0) { over = true; SFX.over(); opts.onGameOver(score); return; }
            } else {
              cut++; sliced++;
              var ang = Math.atan2(by - ay, bx - ax);
              halves.push({ x: it.x, y: it.y, vx: it.vx - Math.sin(ang) * 1.5, vy: it.vy * 0.3, rot: it.rot, vr: -0.1, col: it.gold ? "#ffcf56" : "#7fd4ff", side: -1, r: it.r });
              halves.push({ x: it.x, y: it.y, vx: it.vx + Math.sin(ang) * 1.5, vy: it.vy * 0.3, rot: it.rot, vr: 0.1, col: it.gold ? "#ffcf56" : "#7fd4ff", side: 1, r: it.r });
              fx.burst(it.x, it.y, it.gold ? "#ffcf56" : "#bfefff", 12);
              SFX.shoot();
            }
          }
        }
        if (cut) {
          combo += cut; comboT = 40;
          var pts = cut * 10 * (cut > 1 ? cut : 1) * (combo >= 6 ? 2 : 1);
          score += pts; fl.add((ax + bx) / 2, (ay + by) / 2 - 10, (cut > 1 ? cut + "x COMBO " : "") + "+" + pts);
          if (sliced >= level * 12) level++;
        }
      }
      return {
        width: W, height: H,
        onPointer: function (nx, ny, type, id) {
          var x = nx * W, y = ny * H;
          id = id === undefined ? 0 : id;
          if (type === "down") { pointers[id] = { x: x, y: y }; return; }
          if (type === "move" && pointers[id]) { if (!over) sliceSeg(pointers[id].x, pointers[id].y, x, y); pointers[id] = { x: x, y: y }; return; }
          if (type === "up") delete pointers[id];
        },
        update: function (inp) {
          frame++; fx.step(0.12); fl.step();
          trail.forEach(function (t) { t.life--; }); trail = trail.filter(function (t) { return t.life > 0; });
          halves.forEach(function (h) { h.x += h.vx; h.y += h.vy; h.vy += 0.22; h.rot += h.vr; });
          halves = halves.filter(function (h) { return h.y < H + 40; });
          if (over) return;
          // keyboard / dpad blade
          blade.px = blade.x; blade.py = blade.y;
          var sp = 7;
          if (inp.left) blade.x -= sp; if (inp.right) blade.x += sp; if (inp.up) blade.y -= sp; if (inp.down) blade.y += sp;
          blade.x = clamp(blade.x, 8, W - 8); blade.y = clamp(blade.y, 8, H - 8);
          if (inp.a || inp.b) sliceSeg(blade.px, blade.py, blade.x, blade.y);
          spawnCd--;
          if (spawnCd <= 0) { spawnWave(); spawnCd = Math.max(45, 100 - level * 6); }
          for (var i = items.length - 1; i >= 0; i--) {
            var it = items[i];
            it.x += it.vx; it.y += it.vy; it.vy += 0.13; it.rot += 0.04;
            if (it.y > H + 30 && it.vy > 0) {
              items.splice(i, 1);
              if (!it.mine) {
                lives--; combo = 0; SFX.hit(); fl.add(clamp(it.x, 30, W - 30), H - 20, "MISSED", "#ff5c8a");
                if (lives <= 0) { over = true; SFX.over(); opts.onGameOver(score); return; }
              }
            }
          }
          if (comboT > 0) comboT--; else combo = 0;
          opts.onHud({ score: score, extra: "♥" + lives + " · Lv " + level });
        },
        draw: function (ctx) {
          vgrad(ctx, W, H, "#05021a", "#140a33", "#24104a");
          for (var s = 0; s < 50; s++) { ctx.fillStyle = "rgba(220,230,255," + (0.3 + 0.5 * ((s + (frame >> 3)) % 3) / 3) + ")"; ctx.fillRect((s * 97) % W, (s * 53) % H, 2, 2); }
          halves.forEach(function (h) {
            ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(h.rot);
            ctx.fillStyle = h.col; ctx.beginPath(); ctx.arc(0, 0, h.r, h.side < 0 ? Math.PI : 0, h.side < 0 ? Math.PI * 2 : Math.PI); ctx.closePath(); ctx.fill();
            ctx.fillStyle = "rgba(255,255,255,0.5)"; ctx.fillRect(-h.r, -1, h.r * 2, 2);
            ctx.restore();
          });
          items.forEach(function (it) {
            ctx.save(); ctx.translate(it.x, it.y);
            if (it.mine) {
              ctx.rotate(it.rot);
              ctx.strokeStyle = "#555"; ctx.lineWidth = 3;
              for (var k = 0; k < 8; k++) { ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -it.r - 6); ctx.stroke(); }
              circle(ctx, 0, 0, it.r - 2, "#1c1c24"); circle(ctx, 0, 0, it.r - 6, "#2c2c38");
              circle(ctx, -5, -5, 3, "#666");
              if (frame % 30 < 15) circle(ctx, 6, -6, 2.5, "#ff3f6e");
            } else {
              // tail
              var tl = Math.hypot(it.vx, it.vy) || 1;
              var tx = -it.vx / tl, ty = -it.vy / tl;
              var grd = ctx.createLinearGradient(0, 0, tx * 50, ty * 50);
              grd.addColorStop(0, it.gold ? "rgba(255,207,86,0.8)" : "rgba(127,212,255,0.75)"); grd.addColorStop(1, "rgba(127,212,255,0)");
              ctx.strokeStyle = grd; ctx.lineWidth = it.r * 0.9; ctx.lineCap = "round";
              ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(tx * 50, ty * 50); ctx.stroke();
              glow(ctx, 0, 0, it.r * 2, it.gold ? "rgba(255,207,86,0.5)" : "rgba(127,212,255,0.45)");
              circle(ctx, 0, 0, it.r, it.gold ? "#ffcf56" : "#9fe4ff");
              circle(ctx, -3, -3, it.r * 0.35, "#ffffff");
              ctx.fillStyle = it.gold ? "#e0a830" : "#5fb8e6"; circle(ctx, 5, 4, 3, it.gold ? "#e0a830" : "#5fb8e6");
            }
            ctx.restore();
          });
          trail.forEach(function (t) {
            ctx.strokeStyle = "rgba(255,255,255," + (t.life / 12) + ")"; ctx.lineWidth = 2 + t.life / 3; ctx.lineCap = "round";
            ctx.beginPath(); ctx.moveTo(t.ax, t.ay); ctx.lineTo(t.bx, t.by); ctx.stroke();
          });
          // blade cursor
          ctx.strokeStyle = "rgba(255,242,122,0.9)"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(blade.x - 9, blade.y); ctx.lineTo(blade.x + 9, blade.y); ctx.moveTo(blade.x, blade.y - 9); ctx.lineTo(blade.x, blade.y + 9); ctx.stroke();
          fx.draw(ctx); fl.draw(ctx);
          for (var l = 0; l < 3; l++) text(ctx, "♥", 18 + l * 20, 26, 18, l < lives ? "#ff5c8a" : "#3a2a40", "left");
          text(ctx, "SCORE " + score, W - 12, 26, 15, "#ffcf56", "right");
          scan(ctx, W, H);
        }
      };
    }
  });

  // ==================== 9. CRATE CREW (sokoban) ====================
  add({
    id: "crate-crew", title: "Crate Crew", floor: "90s", category: "puzzles", twoPlayer: false,
    icon: "📦", color: "#d48844", marquee: "linear-gradient(135deg,#d48844,#ffcf56)",
    controls: "dpad-ab", hint: "Move: Arrows/WASD or swipe · Push every crate onto a dock · B (X) undo · A restarts the room",
    ticketRate: 0.06,
    create: function (opts) {
      var W = 480, H = 360, T = 32;
      var fx = particles(), fl = floater(), dirs = dirReader(), edge = edges();
      var LEVELS = [
        ["#######", "#     #", "# $ . #", "#  @  #", "#     #", "#######"],
        ["########", "#  .   #", "#  $   #", "#  $ . #", "# @    #", "#      #", "########"],
        ["########", "#      #", "# .$$. #", "#  @   #", "#      #", "########"],
        ["#########", "#   #   #", "# $ # $ #", "# .   . #", "#   @   #", "#       #", "#########"],
        ["########", "#.    .#", "#  $$  #", "#  @   #", "# $    #", "#  .   #", "########"],
        ["##########", "#        #", "# .#$$#. #", "#  #  #  #", "#   @@   #", "#        #", "##########"],
        ["#########", "#  . .  #", "#  $ $  #", "## # # ##", "#   $   #", "# . @   #", "#       #", "#########"],
        ["##########", "#.  #   .#", "# $ #  $ #", "#   $    #", "#  @  #  #", "#.    #  #", "##########"]
      ];
      var lvl = 0, walls, goals, crates, px, py, hist, moves, pushes, score = 0, over = false, frame = 0, clearT = 0, face = "down", totalMoves = 0, cols = 0, rows = 0;
      function load(i) {
        var L = LEVELS[i]; rows = L.length; cols = L[0].length;
        walls = {}; goals = []; crates = []; hist = []; moves = 0; pushes = 0;
        for (var y = 0; y < rows; y++) for (var x = 0; x < L[y].length; x++) {
          var ch = L[y][x];
          if (ch === "#") walls[x + "," + y] = 1;
          if (ch === "." ) goals.push({ x: x, y: y });
          if (ch === "$") crates.push({ x: x, y: y });
          if (ch === "@") { px = x; py = y; }
        }
        // level 6 has "@@" typo guard: handled below
        clearT = 0;
      }
      // fix level with double @: replace second @ with space by scanning — handled by parser ignoring extra
      load(0);
      function isWall(x, y) { return !!walls[x + "," + y] || x < 0 || y < 0 || x >= cols || y >= rows; }
      function crateAt(x, y) { for (var i = 0; i < crates.length; i++) if (crates[i].x === x && crates[i].y === y) return crates[i]; return null; }
      function onGoal(x, y) { return goals.some(function (g) { return g.x === x && g.y === y; }); }
      function snapshot() { hist.push({ px: px, py: py, crates: crates.map(function (c) { return { x: c.x, y: c.y }; }), moves: moves, pushes: pushes }); if (hist.length > 200) hist.shift(); }
      function undo() { var s = hist.pop(); if (!s) return; px = s.px; py = s.py; crates = s.crates; moves = s.moves; pushes = s.pushes; SFX.beat(300); }
      var VEC = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
      function tryMove(d) {
        var v = VEC[d]; face = d;
        var nx = px + v[0], ny = py + v[1];
        if (isWall(nx, ny)) return;
        var c = crateAt(nx, ny);
        if (c) {
          var cx2 = nx + v[0], cy2 = ny + v[1];
          if (isWall(cx2, cy2) || crateAt(cx2, cy2)) return;
          snapshot();
          c.x = cx2; c.y = cy2; pushes++;
          if (onGoal(cx2, cy2)) { SFX.coin(); fx.burst(ox() + cx2 * T + 16, oy() + cy2 * T + 16, "#38f2b0", 10); } else SFX.beat(180);
        } else snapshot();
        px = nx; py = ny; moves++;
      }
      function ox() { return Math.round((W - cols * T) / 2); }
      function oy() { return Math.round((H - rows * T) / 2) + 12; }
      function solved() { return crates.every(function (c) { return onGoal(c.x, c.y); }); }
      return {
        width: W, height: H,
        onPointer: function (nx, ny, type) { dirs.queueSwipe(dirs.pointer(nx, ny, type)); },
        update: function (inp) {
          frame++; fx.step(0); fl.step();
          if (over) return;
          if (clearT > 0) {
            clearT--;
            if (clearT === 0) {
              lvl++;
              if (lvl >= LEVELS.length) { over = true; SFX.win(); opts.onGameOver(score, "Warehouse Cleared!"); return; }
              load(lvl);
            }
            return;
          }
          var d = dirs.read(inp);
          if (d) tryMove(d);
          if (edge(inp, "b")) undo();
          if (edge(inp, "a")) { load(lvl); SFX.beat(240); }
          if (solved()) {
            var bonus = Math.max(50, 400 - moves * 4);
            score += 200 + bonus; totalMoves += moves;
            fl.add(W / 2, 80, "ROOM CLEAR +" + (200 + bonus), "#38f2b0");
            SFX.win(); clearT = 80;
          }
          opts.onHud({ score: score, extra: "Room " + (lvl + 1) + "/" + LEVELS.length + " · Moves " + moves });
        },
        draw: function (ctx) {
          vgrad(ctx, W, H, "#2a1c12", "#140c08");
          var OX = ox(), OY = oy();
          for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++) {
            var X = OX + x * T, Y = OY + y * T;
            if (isWall(x, y)) {
              ctx.fillStyle = "#6b4a8a"; ctx.fillRect(X, Y, T, T);
              ctx.fillStyle = "#8a66ad"; ctx.fillRect(X + 2, Y + 2, T - 4, 4);
              ctx.fillStyle = "#4a3066"; ctx.fillRect(X + 2, Y + T - 5, T - 4, 3);
              ctx.fillStyle = "#3a2452"; ctx.fillRect(X, Y + T / 2, T, 2);
            } else {
              ctx.fillStyle = (x + y) % 2 ? "#3a2c22" : "#42322a"; ctx.fillRect(X, Y, T, T);
            }
          }
          goals.forEach(function (g) {
            var X = OX + g.x * T, Y = OY + g.y * T;
            ctx.strokeStyle = "#38f2b0"; ctx.lineWidth = 2; ctx.setLineDash([4, 3]); ctx.strokeRect(X + 5, Y + 5, T - 10, T - 10); ctx.setLineDash([]);
            ctx.fillStyle = "rgba(56,242,176,0.18)"; ctx.fillRect(X + 6, Y + 6, T - 12, T - 12);
          });
          crates.forEach(function (c) {
            var X = OX + c.x * T, Y = OY + c.y * T, ok = onGoal(c.x, c.y);
            ctx.fillStyle = ok ? "#3fbf8a" : "#c98a4a"; rr(ctx, X + 4, Y + 4, T - 8, T - 8, 3); ctx.fill();
            ctx.strokeStyle = ok ? "#1f7a55" : "#7a4a22"; ctx.lineWidth = 2; ctx.strokeRect(X + 5, Y + 5, T - 10, T - 10);
            ctx.beginPath(); ctx.moveTo(X + 6, Y + 6); ctx.lineTo(X + T - 6, Y + T - 6); ctx.moveTo(X + T - 6, Y + 6); ctx.lineTo(X + 6, Y + T - 6); ctx.stroke();
          });
          // worker
          var WX = OX + px * T + 16, WY = OY + py * T + 16;
          ctx.fillStyle = "#2b4c9a"; rr(ctx, WX - 8, WY - 4, 16, 16, 4); ctx.fill();
          circle(ctx, WX, WY - 8, 7, "#f1c9a0");
          ctx.fillStyle = "#ffcf56"; ctx.beginPath(); ctx.arc(WX, WY - 10, 8, Math.PI, 0); ctx.fill(); ctx.fillRect(WX - 10, WY - 11, 20, 2);
          var fv = VEC[face];
          circle(ctx, WX + fv[0] * 3 - (fv[1] ? 2.5 : 0), WY - 8 + fv[1] * 2 - (fv[0] ? 0 : 0), 1.3, "#222");
          circle(ctx, WX + fv[0] * 3 + (fv[1] ? 2.5 : 0), WY - 8 + fv[1] * 2, 1.3, "#222");
          ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(0, 0, W, 28);
          text(ctx, "ROOM " + (lvl + 1) + "/" + LEVELS.length, 12, 19, 14, "#fff", "left");
          text(ctx, "MOVES " + moves, W / 2, 19, 14, "#b8ffe2");
          text(ctx, "SCORE " + score, W - 12, 19, 14, "#ffcf56", "right");
          if (clearT > 0) { ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.fillRect(0, H / 2 - 26, W, 52); text(ctx, "ROOM CLEAR!", W / 2, H / 2 + 8, 26, "#38f2b0"); }
          fx.draw(ctx); fl.draw(ctx);
          scan(ctx, W, H);
        }
      };
    }
  });

  // ==================== 10. LUNAR LANDER: MOON DOCK ====================
  add({
    id: "moon-dock", title: "Moon Dock", floor: "00s", category: "action", twoPlayer: false,
    icon: "🌕", color: "#cfd8ff", marquee: "linear-gradient(135deg,#cfd8ff,#4a5bd6)",
    controls: "dpad-a", hint: "Rotate: ◀ ▶ · Thrust: ▲ or Space/A · Land softly on a lit pad before fuel runs out",
    ticketRate: 0.06,
    create: function (opts) {
      var W = 480, H = 360;
      var rng = mulberry32(opts.seed), fx = particles(), fl = floater();
      var terrain = [], pads = [], ship, fuel, score = 0, lives = 3, level = 1, over = false, frame = 0, state = "fly", stateT = 0, stars = [];
      for (var i = 0; i < 60; i++) stars.push({ x: rng() * W, y: rng() * 260, s: rng() });
      function genTerrain() {
        terrain = []; pads = [];
        var nPads = 3;
        var padW = Math.max(34, 70 - level * 6);
        var slots = [1, 3, 5];
        var y = 250 + rng() * 40;
        var padRanges = slots.map(function (s) { var x0 = s * 80 + 10 + rng() * 20; return [x0, x0 + padW]; });
        var pts = [];
        var x = 0;
        while (x <= W) {
          var inPad = null;
          padRanges.forEach(function (p, pi) { if (x >= p[0] - 1 && x <= p[1] + 1) inPad = pi; });
          pts.push({ x: x, pad: inPad });
          x += 16;
        }
        var h = 270;
        pts.forEach(function (p) {
          if (p.pad !== null) { p.y = 250 + p.pad * 22 + (level % 2) * 8; }
          else { h = clamp(h + (rng() - 0.5) * 70, 200, 340); p.y = h; }
        });
        // flatten pads
        padRanges.forEach(function (pr, pi) {
          var py = null;
          pts.forEach(function (p) { if (p.pad === pi && py === null) py = p.y; });
          pts.forEach(function (p) { if (p.pad === pi) p.y = py; });
          pads.push({ x0: pr[0], x1: pr[1], y: py, mult: 2 + pi, used: false });
        });
        terrain = pts;
      }
      function groundAt(x) {
        for (var i = 0; i < terrain.length - 1; i++) {
          var a = terrain[i], b = terrain[i + 1];
          if (x >= a.x && x <= b.x) { var t = (x - a.x) / (b.x - a.x); return a.y + (b.y - a.y) * t; }
        }
        return 340;
      }
      function resetShip() { ship = { x: 40 + rng() * 60, y: 50, vx: 1.2 + rng() * 0.6, vy: 0, ang: 0, thrust: false }; fuel = Math.max(380, 700 - level * 40); state = "fly"; }
      genTerrain(); resetShip();
      function crash() {
        lives--; SFX.hit(); fx.burst(ship.x, ship.y, "#ff9f1a", 30, 5);
        if (lives <= 0) { over = true; SFX.over(); opts.onGameOver(score); return; }
        state = "pause"; stateT = 60; fl.add(ship.x, ship.y - 20, "CRASHED", "#ff5c8a");
      }
      return {
        width: W, height: H,
        update: function (inp) {
          frame++; fx.step(0.02); fl.step();
          if (over) return;
          if (state === "pause") { stateT--; if (stateT <= 0) resetShip(); return; }
          if (state === "landed") {
            stateT--;
            if (stateT <= 0) {
              if (pads.every(function (p) { return p.used; })) { level++; score += 200; genTerrain(); fl.add(W / 2, 120, "NEW SECTOR +200", "#2be8ff"); }
              resetShip();
            }
            return;
          }
          if (inp.left) ship.ang -= 0.045;
          if (inp.right) ship.ang += 0.045;
          ship.ang = clamp(ship.ang, -1.4, 1.4);
          ship.thrust = (inp.up || inp.a || inp.b) && fuel > 0;
          if (ship.thrust) {
            fuel--;
            ship.vx += Math.sin(ship.ang) * 0.075;
            ship.vy -= Math.cos(ship.ang) * 0.075;
            if (frame % 2 === 0) fx.burst(ship.x - Math.sin(ship.ang) * 12, ship.y + Math.cos(ship.ang) * 12, rng() < 0.5 ? "#ffcf56" : "#ff7f32", 1, 1.5);
          }
          ship.vy += 0.028;
          ship.x += ship.vx; ship.y += ship.vy;
          if (ship.x < 8) { ship.x = 8; ship.vx = Math.abs(ship.vx) * 0.5; }
          if (ship.x > W - 8) { ship.x = W - 8; ship.vx = -Math.abs(ship.vx) * 0.5; }
          if (ship.y < 8) { ship.y = 8; ship.vy = Math.abs(ship.vy) * 0.3; }
          var gy = groundAt(ship.x);
          if (ship.y + 11 >= gy) {
            var pad = null;
            pads.forEach(function (p) { if (ship.x - 8 >= p.x0 - 2 && ship.x + 8 <= p.x1 + 2) pad = p; });
            var soft = Math.abs(ship.vy) < 1.25 && Math.abs(ship.vx) < 0.8 && Math.abs(ship.ang) < 0.22;
            if (pad && soft) {
              var pts = Math.round(100 * pad.mult + fuel * 0.2) + (pad.used ? -100 : 0);
              pts = Math.max(50, pts);
              score += pts; pad.used = true; SFX.win();
              ship.y = gy - 11; ship.vx = 0; ship.vy = 0; ship.ang = 0;
              state = "landed"; stateT = 80;
              fl.add(ship.x, ship.y - 26, "LANDED x" + pad.mult + " +" + pts, "#38f2b0");
            } else {
              if (pad) fl.add(ship.x, ship.y - 30, Math.abs(ship.ang) >= 0.22 ? "TOO TILTED" : "TOO FAST", "#ffcf56");
              crash();
            }
          }
          if (fuel <= 0 && state === "fly" && ship.y > 330) { /* falls */ }
          opts.onHud({ score: score, extra: "Fuel " + Math.max(0, Math.floor(fuel / 7)) + " · ♥" + lives + " · Sector " + level });
        },
        draw: function (ctx) {
          vgrad(ctx, W, H, "#02030c", "#0b0d24");
          stars.forEach(function (s) { ctx.fillStyle = "rgba(255,255,255," + (0.3 + s.s * 0.7) + ")"; ctx.fillRect(s.x, s.y, s.s > 0.8 ? 2 : 1, s.s > 0.8 ? 2 : 1); });
          circle(ctx, 410, 60, 22, "#dfe6ff"); circle(ctx, 402, 54, 5, "#c3cbe8"); circle(ctx, 418, 68, 3, "#c3cbe8");
          // terrain
          ctx.beginPath(); ctx.moveTo(0, H);
          terrain.forEach(function (p) { ctx.lineTo(p.x, p.y); });
          ctx.lineTo(W, H); ctx.closePath();
          ctx.fillStyle = "#5d6070"; ctx.fill();
          ctx.strokeStyle = "#a9adc0"; ctx.lineWidth = 2; ctx.beginPath();
          terrain.forEach(function (p, i) { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); }); ctx.stroke();
          pads.forEach(function (p) {
            ctx.fillStyle = p.used ? "#555a70" : "#38f2b0"; ctx.fillRect(p.x0, p.y - 3, p.x1 - p.x0, 4);
            if (!p.used && frame % 40 < 20) { ctx.fillStyle = "#ffcf56"; ctx.fillRect(p.x0 - 2, p.y - 8, 3, 5); ctx.fillRect(p.x1 - 1, p.y - 8, 3, 5); }
            text(ctx, "x" + p.mult, (p.x0 + p.x1) / 2, p.y + 16, 12, p.used ? "#888" : "#b8ffe2");
          });
          if (state !== "pause" || stateT % 8 < 4) {
            ctx.save(); ctx.translate(ship.x, ship.y); ctx.rotate(ship.ang);
            if (ship.thrust && state === "fly") { ctx.fillStyle = "#ff9f1a"; ctx.beginPath(); ctx.moveTo(-4, 10); ctx.lineTo(0, 18 + (frame % 3) * 3); ctx.lineTo(4, 10); ctx.fill(); }
            ctx.fillStyle = "#e8ecff"; ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(9, 4); ctx.lineTo(6, 9); ctx.lineTo(-6, 9); ctx.lineTo(-9, 4); ctx.closePath(); ctx.fill();
            ctx.fillStyle = "#4a5bd6"; ctx.fillRect(-4, -4, 8, 6);
            ctx.strokeStyle = "#aab"; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(-6, 8); ctx.lineTo(-12, 14); ctx.moveTo(6, 8); ctx.lineTo(12, 14); ctx.stroke();
            ctx.restore();
          }
          // instruments
          ctx.fillStyle = "rgba(0,0,0,0.45)"; rr(ctx, 8, 8, 150, 58, 6); ctx.fill();
          var vyOk = Math.abs(ship.vy) < 1.25, vxOk = Math.abs(ship.vx) < 0.8;
          text(ctx, "V.SPD " + ship.vy.toFixed(2), 16, 26, 12, vyOk ? "#38f2b0" : "#ff9f1a", "left");
          text(ctx, "H.SPD " + ship.vx.toFixed(2), 16, 42, 12, vxOk ? "#38f2b0" : "#ff9f1a", "left");
          text(ctx, "FUEL", 16, 58, 12, "#cfd8ff", "left");
          ctx.fillStyle = "#222"; ctx.fillRect(52, 50, 96, 8);
          ctx.fillStyle = fuel < 120 ? "#ff5c8a" : "#2be8ff"; ctx.fillRect(52, 50, 96 * clamp(fuel / 700, 0, 1), 8);
          text(ctx, "SCORE " + score, W - 12, 24, 14, "#ffcf56", "right");
          for (var l = 0; l < lives; l++) text(ctx, "♥", W - 16 - l * 18, 44, 14, "#ff5c8a", "right");
          fx.draw(ctx); fl.draw(ctx);
          scan(ctx, W, H);
        }
      };
    }
  });


  // ==================== 11. CACTUS STANDOFF (two-cowboy duel, 1P vs CPU or 2P) ====================
  add({
    id: "cactus-standoff", title: "Cactus Standoff", floor: "80s", category: "action", twoPlayer: true,
    icon: "🌵", color: "#e0a050", marquee: "linear-gradient(135deg,#e0a050,#a33a2a)",
    controls: "dpad-a", hint: "1P vs CPU: Move ▲ ▼ · Shoot Space/A · 2P: P1 W/S + F, P2 ↑ ↓ + K · Bullets bounce off the top and bottom · First to 7",
    ticketRate: 0.07,
    create: function (opts) {
      var W = 480, H = 360, TOP = 118, BOT = 346;
      var twoP = !!opts.twoPlayer;
      var rng = mulberry32(opts.seed), fx = particles(), fl = floater();
      var WIN = 7;
      var p1 = { x: 44, y: 190, vy: 0, cd: 0, score: 0, face: 1, flash: 0, walk: 0, col: "#3f7fd6", hat: "#2a4f8f" };
      var p2 = { x: W - 44, y: 190, vy: 0, cd: 0, score: 0, face: -1, flash: 0, walk: 0, col: "#d64a3f", hat: "#8f2a24" };
      var bullets = [], score = 0, over = false, frame = 0, roundT = 0, msg = "DRAW!", msgT = 90, aiT = 0, aiTarget = 190, overT = 0;
      var cactus = { x: W / 2, y: 180, vy: 0.7, w: 30, h: 84 };
      var tumble = { x: rng() * W, y: 336, r: 9 };
      var inp1 = {}, inp2 = {};
      function p2tilt() { if (twoP) return (inp2.p2Up ? -1 : 0) + (inp2.p2Down ? 1 : 0); return 0; }
      function resetRound() {
        p1.y = 120 + rng() * 140; p2.y = 120 + rng() * 140;
        bullets = []; roundT = 0; msg = "DRAW!"; msgT = 70;
      }
      function shoot(p) {
        if (p.cd > 0 || msgT > 0) return;
        p.cd = 26;
        // Moving while firing angles the shot, so bank shots off the top and bottom are possible.
        var tilt = p === p1 ? ((inp1.up ? -1 : 0) + (inp1.down ? 1 : 0)) : p2tilt();
        bullets.push({ x: p.x + p.face * 18, y: p.y - 6, vx: p.face * 5.2, vy: tilt * 1.9, owner: p, bounces: 0 });
        SFX.shoot();
      }
      function finish(winnerMsg) {
        over = true; SFX.win();
        opts.onGameOver(score, winnerMsg);
      }
      function hit(target, shooter) {
        target.flash = 30;
        shooter.score++;
        fx.burst(target.x, target.y - 6, "#fff1b8", 18, 3.5);
        SFX.hit();
        if (shooter === p1) { score += 100; fl.add(target.x, target.y - 30, "+100"); }
        else if (twoP) fl.add(target.x, target.y - 30, "P2 SCORES", "#ff9f9f");
        if (shooter.score >= WIN) {
          if (twoP) { score = p1.score * 100 + p2.score * 10; finish(shooter === p1 ? "Player 1 Wins!" : "Player 2 Wins!"); }
          else if (shooter === p1) { score += 500; finish("You Win the Standoff!"); }
          else finish("The Outlaw Wins...");
          return;
        }
        msg = shooter === p1 ? (twoP ? "P1 SCORES!" : "HIT!") : (twoP ? "P2 SCORES!" : "YOU GOT HIT!");
        msgT = 60; bullets = [];
        p1.y = 120 + rng() * 140; p2.y = 120 + rng() * 140;
      }
      return {
        width: W, height: H,
        update: function (inp) {
          frame++; fx.step(0.05); fl.step();
          if (over) return;
          inp1 = inp; inp2 = inp;
          if (msgT > 0) { msgT--; }
          roundT++;
          // cactus drifts
          cactus.y += cactus.vy;
          if (cactus.y < TOP + 60 || cactus.y > BOT - 60) cactus.vy *= -1;
          tumble.x += 0.8; tumble.y = 336 + Math.sin(tumble.x / 12) * 3; if (tumble.x > W + 20) tumble.x = -20;
          var sp = 3.1;
          // P1
          var m1 = (inp.up ? -1 : 0) + (inp.down ? 1 : 0);
          p1.y = clamp(p1.y + m1 * sp, TOP + 22, BOT - 16); if (m1) p1.walk += 0.3;
          if (inp.a || inp.b) shoot(p1);
          // P2 / CPU
          if (twoP) {
            var m2 = (inp.p2Up ? -1 : 0) + (inp.p2Down ? 1 : 0);
            p2.y = clamp(p2.y + m2 * sp, TOP + 22, BOT - 16); if (m2) p2.walk += 0.3;
            if (inp.p2A || inp.p2B) shoot(p2);
          } else {
            aiT--;
            if (aiT <= 0) {
              aiT = Math.max(10, 26 - p1.score * 2);
              // dodge incoming bullets
              var threat = null;
              bullets.forEach(function (b) { if (b.owner === p1 && b.vx > 0 && (!threat || b.x > threat.x)) threat = b; });
              if (threat && threat.x > W * 0.45 && Math.abs(threat.y - (p2.y - 6)) < 26 && rng() < 0.8) {
                aiTarget = p2.y + (threat.y > p2.y - 6 ? -46 : 46);
              } else {
                // line up with player unless cactus blocks
                var blocked = Math.abs(p1.y - cactus.y) < cactus.h / 2 + 6;
                aiTarget = blocked ? p1.y + (rng() < 0.5 ? -70 : 70) : p1.y + (rng() - 0.5) * 14;
              }
              aiTarget = clamp(aiTarget, TOP + 22, BOT - 16);
            }
            var dy = aiTarget - p2.y;
            if (Math.abs(dy) > 2) { p2.y += Math.sign(dy) * Math.min(Math.abs(dy), 2.3 + p1.score * 0.12); p2.walk += 0.3; }
            var aligned = Math.abs((p2.y - 6) - (p1.y - 6)) < 9;
            var cactusBlocks = cactus.x > p1.x && cactus.x < p2.x && Math.abs((p1.y - 6) - cactus.y) < cactus.h / 2 + 4;
            if (aligned && !cactusBlocks && rng() < 0.08 + p1.score * 0.01) shoot(p2);
          }
          if (p1.cd > 0) p1.cd--; if (p2.cd > 0) p2.cd--;
          if (p1.flash > 0) p1.flash--; if (p2.flash > 0) p2.flash--;
          for (var i = bullets.length - 1; i >= 0; i--) {
            var b = bullets[i];
            b.x += b.vx; b.y += b.vy;
            if (b.y < TOP + 3) { b.y = TOP + 3; b.vy = Math.abs(b.vy || 1.6); b.bounces++; SFX.beat(300); }
            if (b.y > BOT - 3) { b.y = BOT - 3; b.vy = -Math.abs(b.vy || 1.6); b.bounces++; SFX.beat(300); }
            // give bullets a slight vertical drift after bounce so bank shots work
            if (Math.abs(b.x - cactus.x) < cactus.w / 2 + 2 && Math.abs(b.y - cactus.y) < cactus.h / 2) {
              fx.burst(b.x, b.y, "#6fbf5a", 6); SFX.beat(160); bullets.splice(i, 1); continue;
            }
            var tgt = b.owner === p1 ? p2 : p1;
            if (Math.abs(b.x - tgt.x) < 12 && Math.abs(b.y - (tgt.y - 8)) < 20) {
              bullets.splice(i, 1); hit(tgt, b.owner); break; // hit() clears the bullet list
            }
            if (b.x < -10 || b.x > W + 10 || b.bounces > 6) bullets.splice(i, 1);
          }
          opts.onHud({ score: score, extra: (twoP ? "P1 " + p1.score + " · P2 " + p2.score : "You " + p1.score + " · CPU " + p2.score) + " · First to " + WIN });
        },
        draw: function (ctx) {
          // sky
          var g = ctx.createLinearGradient(0, 0, 0, H);
          g.addColorStop(0, "#f7b267"); g.addColorStop(0.45, "#f4845f"); g.addColorStop(0.62, "#c9576b");
          ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
          circle(ctx, 360, 58, 26, "#fff0b0");
          // mesas
          ctx.fillStyle = "#8e3b4a";
          ctx.beginPath(); ctx.moveTo(0, 112); ctx.lineTo(60, 78); ctx.lineTo(130, 78); ctx.lineTo(170, 112); ctx.lineTo(300, 112); ctx.lineTo(340, 84); ctx.lineTo(410, 84); ctx.lineTo(450, 112); ctx.lineTo(W, 112); ctx.lineTo(W, 124); ctx.lineTo(0, 124); ctx.fill();
          ctx.fillStyle = "#d99a55"; ctx.fillRect(0, 112, W, H - 112);
          ctx.fillStyle = "#c98a48"; for (var s = 0; s < 30; s++) ctx.fillRect((s * 71) % W, 130 + (s * 37) % 200, 6, 2);
          // fence
          ctx.fillStyle = "#7a4a26"; ctx.fillRect(0, 120, W, 3);
          for (var f = 0; f < W; f += 48) ctx.fillRect(f, 112, 4, 18);
          // tumbleweed
          ctx.strokeStyle = "#8a6a3a"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(tumble.x, tumble.y, tumble.r, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(tumble.x - tumble.r, tumble.y); ctx.lineTo(tumble.x + tumble.r, tumble.y); ctx.moveTo(tumble.x, tumble.y - tumble.r); ctx.lineTo(tumble.x, tumble.y + tumble.r); ctx.stroke();
          drawCactus(ctx, cactus);
          drawCowboy(ctx, p1, false);
          drawCowboy(ctx, p2, !twoP);
          bullets.forEach(function (b) {
            ctx.fillStyle = "rgba(255,240,180,0.35)"; ctx.fillRect(b.x - b.vx * 1.6 - 3, b.y - 1.5, 6, 3);
            ctx.fillStyle = "#fff7d0"; ctx.fillRect(b.x - 3, b.y - 2, 6, 4);
          });
          fx.draw(ctx); fl.draw(ctx);
          // top score board
          ctx.fillStyle = "rgba(40,18,10,0.7)"; ctx.fillRect(0, 0, W, TOP - 4);
          text(ctx, (twoP ? "P1 " : "YOU ") + p1.score, 14, 21, 16, "#9fc4ff", "left");
          text(ctx, p2.score + (twoP ? " P2" : " CPU"), W - 14, 21, 16, "#ff9f9f", "right");
          text(ctx, "FIRST TO " + WIN, W / 2, 21, 12, "#ffe2a8");
          if (msgT > 0) {
            ctx.fillStyle = "rgba(40,18,10," + Math.min(0.6, msgT / 40) + ")"; ctx.fillRect(0, 150, W, 56);
            text(ctx, msg, W / 2, 188, 30, "#fff1b8");
          }
          scan(ctx, W, H);
        }
      };
      function drawCactus(c, k) {
        c.fillStyle = "rgba(0,0,0,0.18)"; c.beginPath(); c.ellipse(k.x + 6, k.y + k.h / 2 + 2, 26, 6, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = "#2f8f45";
        rr(c, k.x - 9, k.y - k.h / 2, 18, k.h, 9); c.fill();
        rr(c, k.x - 24, k.y - 16, 10, 26, 5); c.fill(); c.fillRect(k.x - 20, k.y + 4, 14, 8);
        rr(c, k.x + 14, k.y - 28, 10, 30, 5); c.fill(); c.fillRect(k.x + 6, k.y - 4, 14, 8);
        c.fillStyle = "#4fbf5f"; c.fillRect(k.x - 5, k.y - k.h / 2 + 6, 3, k.h - 14);
        c.fillStyle = "#e8f5c8"; for (var i = 0; i < 7; i++) c.fillRect(k.x + 3, k.y - 34 + i * 11, 2, 2);
        c.fillStyle = "#ff6fa8"; c.fillRect(k.x - 4, k.y - k.h / 2 - 4, 8, 6);
      }
      function drawCowboy(c, p, cpu) {
        c.save(); c.translate(Math.round(p.x), Math.round(p.y)); c.scale(p.face, 1);
        if (p.flash > 0 && p.flash % 6 < 3) c.globalAlpha = 0.4;
        var step = Math.sin(p.walk) * 3;
        c.fillStyle = "rgba(0,0,0,0.2)"; c.beginPath(); c.ellipse(0, 15, 14, 4, 0, 0, Math.PI * 2); c.fill();
        // legs
        c.fillStyle = "#3b2a4a"; c.fillRect(-7, 2, 5, 12 + step); c.fillRect(2, 2, 5, 12 - step);
        c.fillStyle = "#4a2c16"; c.fillRect(-8, 12 + step, 7, 3); c.fillRect(1, 12 - step, 7, 3);
        // body / vest
        c.fillStyle = p.col; c.fillRect(-8, -14, 16, 17);
        c.fillStyle = "#5a3a22"; c.fillRect(-8, -14, 4, 17); c.fillRect(4, -14, 4, 17);
        c.fillStyle = "#3a2414"; c.fillRect(-8, 0, 16, 3); c.fillStyle = "#ffcf56"; c.fillRect(-2, 0, 4, 3);
        // arm + revolver
        c.fillStyle = p.col; c.fillRect(4, -10, 12, 4);
        c.fillStyle = "#cfd3da"; c.fillRect(14, -11, 9, 3); c.fillRect(14, -8, 3, 5);
        // head
        c.fillStyle = "#f1c9a0"; c.fillRect(-6, -25, 12, 11);
        c.fillStyle = "#222"; c.fillRect(2, -22, 2, 2);
        // hat
        c.fillStyle = p.hat; c.fillRect(-12, -28, 24, 3); rr(c, -7, -36, 14, 9, 3); c.fill();
        c.fillStyle = "#1e1a1a"; c.fillRect(-7, -30, 14, 2);
        if (cpu) { c.fillStyle = "#222"; c.fillRect(-6, -19, 12, 4); } // bandit mask
        if (p.flash > 20) { c.fillStyle = "#fff27a"; c.beginPath(); for (var k = 0; k < 8; k++) { var a = k * Math.PI / 4; c.lineTo(Math.cos(a) * (k % 2 ? 6 : 14) - 0, -40 + Math.sin(a) * (k % 2 ? 6 : 14)); } c.fill(); }
        c.restore();
      }
    }
  });

  // ==================== 12. SKYLINE DASH (modern endless runner) ====================
  add({
    id: "skyline-dash", title: "Skyline Dash", floor: "00s", category: "action", twoPlayer: false,
    icon: "🏃", color: "#ff5fa2", marquee: "linear-gradient(135deg,#ff5fa2,#6a5cff)",
    controls: "dpad-ab", hint: "Jump: ▲ / Space / A (press again mid-air for a double jump) · Slide: ▼ / X · Or swipe up/down, tap to jump",
    ticketRate: 0.05,
    create: function (opts) {
      var W = 480, H = 360, GY = 292;
      var rng = mulberry32(opts.seed), fx = particles(), fl = floater(), dirs = dirReader(), edge = edges();
      var p = { x: 90, y: GY, vy: 0, jumps: 0, slide: 0, run: 0 };
      var obs = [], coins = [], score = 0, dist = 0, speed = 4.2, over = false, frame = 0, spawnX = W + 60, coinCount = 0, shield = 0, mult = 1;
      var buildings = [];
      for (var i = 0; i < 14; i++) buildings.push({ x: i * 40, w: 30 + rng() * 10, h: 60 + rng() * 110, lit: rng() });
      var swipeTap = null;
      function jump() {
        if (p.slide > 0) p.slide = 0;
        if (p.jumps < 2) { p.vy = p.jumps === 0 ? -10.2 : -8.8; p.jumps++; SFX.jump(); fx.burst(p.x, p.y, "#ffffff", 5, 2); }
      }
      return {
        width: W, height: H,
        onPointer: function (nx, ny, type) {
          if (type === "down") { swipeTap = { x: nx, y: ny, moved: false }; return; }
          if (!swipeTap) return;
          var dx = nx - swipeTap.x, dy = ny - swipeTap.y;
          if (!swipeTap.moved && Math.max(Math.abs(dx), Math.abs(dy)) > 0.05) {
            swipeTap.moved = true;
            if (Math.abs(dy) > Math.abs(dx)) { if (dy < 0) jump(); else p.slide = 34; }
            else jump();
          }
          if (type === "up") { if (!swipeTap.moved) jump(); swipeTap = null; }
        },
        update: function (inp) {
          frame++; fx.step(0.1); fl.step();
          if (over) return;
          if (edge(inp, "up") || edge(inp, "a")) jump();
          if (inp.down && p.y >= GY - 0.5) p.slide = Math.max(p.slide, 6);
          if (edge(inp, "b")) { if (p.y < GY - 0.5) p.vy = 9; else p.slide = 34; }
          speed = Math.min(9.5, 4.2 + dist / 1400);
          dist += speed / 6;
          score = Math.floor(dist) + coinCount * 25;
          // physics
          p.vy += 0.55; p.y += p.vy;
          if (p.y >= GY) { p.y = GY; p.vy = 0; p.jumps = 0; }
          if (p.slide > 0) p.slide--;
          p.run += speed * 0.06;
          buildings.forEach(function (b) { b.x -= speed * 0.25; if (b.x + b.w < 0) { b.x += 14 * 40; b.h = 60 + rng() * 110; } });
          spawnX -= speed;
          if (spawnX <= W) {
            var r = rng();
            if (r < 0.38) obs.push({ type: "crate", x: W + 30, w: 26, h: 28 + Math.floor(rng() * 2) * 18 });
            else if (r < 0.62) obs.push({ type: "drone", x: W + 30, w: 40, h: 18, y: GY - 44 });
            else if (r < 0.76) obs.push({ type: "gap", x: W + 30, w: 50 + rng() * 30 });
            else {
              var cy = GY - 30 - rng() * 70;
              for (var c = 0; c < 4; c++) coins.push({ x: W + 30 + c * 26, y: cy - Math.sin(c / 3 * Math.PI) * 18 });
            }
            if (rng() < 0.08) coins.push({ x: W + 60, y: GY - 120, shield: true });
            spawnX = 150 + rng() * 150 + speed * 12;
          }
          obs.forEach(function (o) { o.x -= speed; });
          coins.forEach(function (c) { c.x -= speed; });
          obs = obs.filter(function (o) { return o.x + 80 > 0; });
          coins = coins.filter(function (c) { return c.x > -20 && !c.got; });
          var sliding = p.slide > 0 && p.y >= GY - 0.5;
          var ph = sliding ? 22 : 44, pw = sliding ? 40 : 22;
          var pTop = p.y - ph;
          // gaps
          var overGap = false;
          obs.forEach(function (o) {
            if (o.type === "gap" && p.x + 6 > o.x && p.x - 6 < o.x + o.w) overGap = true;
          });
          if (overGap && p.y >= GY - 0.5 && p.vy >= 0) { p.vy = 1; p.y += 1; }
          if (p.y > H + 40) { over = true; SFX.over(); opts.onGameOver(score); return; }
          for (var i = 0; i < obs.length; i++) {
            var o = obs[i];
            if (o.type === "gap" || o.hit) continue;
            var oy = o.type === "drone" ? o.y : GY - o.h, oh = o.type === "drone" ? o.h : o.h;
            if (p.x + pw / 2 - 4 > o.x && p.x - pw / 2 + 4 < o.x + o.w && p.y - 2 > oy && pTop + 3 < oy + oh) {
              if (shield > 0) { shield = 0; o.hit = true; SFX.power(); fx.burst(o.x, oy, "#2be8ff", 16); fl.add(p.x, pTop - 10, "SHIELD!", "#2be8ff"); }
              else { over = true; SFX.over(); fx.burst(p.x, p.y - 20, "#ff5fa2", 24, 4); opts.onGameOver(score); return; }
            }
          }
          coins.forEach(function (c) {
            if (Math.hypot(c.x - p.x, c.y - (p.y - 22)) < 22) {
              c.got = true;
              if (c.shield) { shield = 1; SFX.power(); fl.add(c.x, c.y, "SHIELD", "#2be8ff"); }
              else { coinCount++; SFX.coin(); fx.burst(c.x, c.y, "#ffcf56", 5, 2); }
            }
          });
          if (frame % 3 === 0 && p.y >= GY - 0.5 && !overGap) fx.burst(p.x - 12, p.y - 2, "rgba(255,255,255,0.5)", 1, 1);
          opts.onHud({ score: score, extra: Math.floor(dist) + "m · ◆" + coinCount + (shield ? " · 🛡" : "") });
        },
        draw: function (ctx) {
          var g = ctx.createLinearGradient(0, 0, 0, H);
          g.addColorStop(0, "#1a1140"); g.addColorStop(0.55, "#6a2c70"); g.addColorStop(1, "#ff7a59");
          ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
          circle(ctx, 380, 90, 40, "rgba(255,200,140,0.9)");
          // skyline parallax
          buildings.forEach(function (b) {
            ctx.fillStyle = "#2a1b4d"; ctx.fillRect(b.x, GY - 20 - b.h, b.w, b.h + 20);
            ctx.fillStyle = "rgba(255,220,140,0.7)";
            for (var wy = GY - 14 - b.h; wy < GY - 30; wy += 14) for (var wx = b.x + 5; wx < b.x + b.w - 6; wx += 9) if (((wx * 7 + wy * 3 + b.lit * 100) | 0) % 3) ctx.fillRect(wx, wy, 4, 6);
          });
          // ground
          var gg = ctx.createLinearGradient(0, GY, 0, H);
          gg.addColorStop(0, "#2b2150"); gg.addColorStop(1, "#120c28");
          ctx.fillStyle = gg; ctx.fillRect(0, GY, W, H - GY);
          // gaps cut out
          obs.forEach(function (o) { if (o.type === "gap") { ctx.fillStyle = "#0a0618"; ctx.fillRect(o.x, GY, o.w, H - GY); ctx.fillStyle = "#ff5fa2"; ctx.fillRect(o.x - 3, GY, 3, 8); ctx.fillRect(o.x + o.w, GY, 3, 8); } });
          ctx.fillStyle = "#ff5fa2"; ctx.fillRect(0, GY, W, 3);
          obs.forEach(function (o) { if (o.type === "gap") { ctx.fillStyle = "#0a0618"; ctx.fillRect(o.x, GY, o.w, 3); } });
          ctx.fillStyle = "rgba(255,255,255,0.12)";
          for (var lx = -((frame * speed) % 40); lx < W; lx += 40) ctx.fillRect(lx, GY + 22, 20, 3);
          obs.forEach(function (o) {
            if (o.hit || o.type === "gap") return;
            if (o.type === "crate") {
              var cg = ctx.createLinearGradient(o.x, 0, o.x + o.w, 0);
              cg.addColorStop(0, "#ff9f43"); cg.addColorStop(1, "#e8590c");
              ctx.fillStyle = cg; rr(ctx, o.x, GY - o.h, o.w, o.h, 4); ctx.fill();
              ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(o.x + 4, GY - o.h + 4); ctx.lineTo(o.x + o.w - 4, GY - 4); ctx.stroke();
            } else {
              glow(ctx, o.x + o.w / 2, o.y + 8, 26, "rgba(255,80,120,0.5)");
              ctx.fillStyle = "#3a3f66"; rr(ctx, o.x, o.y, o.w, o.h, 8); ctx.fill();
              ctx.fillStyle = "#ff4f7b"; circle(ctx, o.x + o.w / 2, o.y + 9, 4, "#ff4f7b");
              ctx.fillStyle = "rgba(200,230,255,0.6)"; ctx.fillRect(o.x - 8, o.y + 2, 8, 2); ctx.fillRect(o.x + o.w, o.y + 2, 8, 2);
            }
          });
          coins.forEach(function (c) {
            if (c.shield) { glow(ctx, c.x, c.y, 18, "rgba(43,232,255,0.7)"); circle(ctx, c.x, c.y, 9, "#2be8ff"); text(ctx, "S", c.x, c.y + 4, 11, "#04202a"); return; }
            var sq = Math.abs(Math.cos(frame * 0.08 + c.x * 0.01));
            ctx.fillStyle = "#ffcf56"; ctx.beginPath(); ctx.ellipse(c.x, c.y, 8 * sq + 1, 8, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#fff1b8"; ctx.beginPath(); ctx.ellipse(c.x, c.y, 4 * sq + 0.5, 4, 0, 0, Math.PI * 2); ctx.fill();
          });
          // runner
          var sliding = p.slide > 0 && p.y >= GY - 0.5;
          ctx.save(); ctx.translate(p.x, p.y);
          if (shield) { ctx.strokeStyle = "rgba(43,232,255,0.8)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -22, 32, 0, Math.PI * 2); ctx.stroke(); }
          if (sliding) {
            ctx.fillStyle = "#ff5fa2"; rr(ctx, -20, -20, 40, 18, 8); ctx.fill();
            circle(ctx, 16, -24, 9, "#ffd8b0");
            ctx.fillStyle = "#2a1b4d"; ctx.fillRect(8, -34, 16, 5);
          } else {
            var sw = Math.sin(p.run) * 8;
            var air = p.y < GY - 0.5;
            ctx.strokeStyle = "#2a1b4d"; ctx.lineWidth = 5; ctx.lineCap = "round";
            ctx.beginPath(); ctx.moveTo(-2, -18); ctx.lineTo(air ? -8 : -4 + sw, 0); ctx.moveTo(2, -18); ctx.lineTo(air ? 8 : 4 - sw, 0); ctx.stroke();
            var bg = ctx.createLinearGradient(0, -40, 0, -16);
            bg.addColorStop(0, "#ff8ac0"); bg.addColorStop(1, "#ff3f8e");
            ctx.fillStyle = bg; rr(ctx, -9, -38, 18, 22, 6); ctx.fill();
            ctx.strokeStyle = "#ffd8b0"; ctx.lineWidth = 4;
            ctx.beginPath(); ctx.moveTo(-7, -34); ctx.lineTo(-12, -24 + sw / 2); ctx.moveTo(7, -34); ctx.lineTo(13, -26 - sw / 2); ctx.stroke();
            circle(ctx, 1, -45, 9, "#ffd8b0");
            ctx.fillStyle = "#2be8ff"; ctx.fillRect(-8, -50, 18, 4);
            ctx.fillStyle = "#2a1b4d"; ctx.fillRect(-10, -48, 5, 8);
          }
          ctx.restore();
          fx.draw(ctx); fl.draw(ctx);
          text(ctx, Math.floor(dist) + " m", 14, 28, 16, "#fff", "left");
          text(ctx, "◆ " + coinCount, W / 2, 28, 16, "#ffcf56");
          text(ctx, "SCORE " + score, W - 14, 28, 16, "#fff", "right");
        }
      };
    }
  });

  // ==================== 13. LANTERN SURVIVORS (modern arena survivor roguelite) ====================
  add({
    id: "lantern-survivors", title: "Lantern Survivors", floor: "00s", category: "action", twoPlayer: false,
    icon: "🏮", color: "#ffb547", marquee: "linear-gradient(135deg,#ffb547,#ff3f6e)",
    controls: "dpad", hint: "Move: Arrows/WASD or drag on the screen · Your lantern attacks on its own · Collect embers and pick upgrades · Survive 3 minutes",
    ticketRate: 0.04,
    create: function (opts) {
      var W = 480, H = 360;
      var rng = mulberry32(opts.seed), fx = particles(), fl = floater();
      var p = { x: 0, y: 0, hp: 100, maxHp: 100, spd: 2.6, inv: 0, face: 1 };
      var st = { dmg: 12, rate: 42, shots: 1, pierce: 0, orbit: 0, magnet: 60, area: 1 };
      var enemies = [], shots = [], gems = [], score = 0, kills = 0, time = 0, limit = 60 * 180, over = false, frame = 0;
      var xp = 0, lvl = 1, need = 8, cd = 0, choosing = null, choiceSel = 0, spawnCd = 0, orbitA = 0, joy = null, won = false;
      var UP = [
        { id: "dmg", name: "Bright Flame", desc: "+6 damage", apply: function () { st.dmg += 6; } },
        { id: "rate", name: "Quick Wick", desc: "Fire faster", apply: function () { st.rate = Math.max(12, Math.round(st.rate * 0.82)); } },
        { id: "shots", name: "Split Beam", desc: "+1 bolt", apply: function () { st.shots++; } },
        { id: "pierce", name: "Piercing Light", desc: "Bolts pierce +1", apply: function () { st.pierce++; } },
        { id: "orbit", name: "Orbiting Spark", desc: "+1 circling spark", apply: function () { st.orbit++; } },
        { id: "spd", name: "Swift Boots", desc: "Move faster", apply: function () { p.spd += 0.4; } },
        { id: "magnet", name: "Ember Lure", desc: "Bigger pickup range", apply: function () { st.magnet += 30; } },
        { id: "heal", name: "Warm Tea", desc: "Heal 35 HP", apply: function () { p.hp = Math.min(p.maxHp, p.hp + 35); } },
        { id: "maxhp", name: "Iron Lantern", desc: "+25 max HP & heal", apply: function () { p.maxHp += 25; p.hp = Math.min(p.maxHp, p.hp + 25); } }
      ];
      function offerChoices() {
        var pool = UP.slice(), out = [];
        while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
        choosing = out; choiceSel = 0; SFX.power();
      }
      function pick(i) { if (!choosing) return; choosing[i].apply(); choosing = null; SFX.coin(); }
      function cardRect(i) { return [40 + i * 136, 120, 128, 130]; }
      function spawnEnemy() {
        var a = rng() * Math.PI * 2, d = 330;
        var t = time / 60;
        var kind = rng();
        var e = { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, r: 11, hp: 14 + t * 0.25, spd: 0.9 + rng() * 0.4 + t * 0.004, kind: "moth", hit: 0, orb: 0 };
        if (t > 30 && kind < 0.25) { e.kind = "bat"; e.spd += 0.9; e.hp *= 0.6; e.r = 9; }
        if (t > 60 && kind > 0.85) { e.kind = "brute"; e.hp *= 4; e.r = 19; e.spd *= 0.6; }
        e.maxHp = e.hp;
        enemies.push(e);
      }
      var prev = {};
      function edgeK(inp, k) { var n = !!inp[k], w = !!prev[k]; prev[k] = n; return n && !w; }
      return {
        width: W, height: H,
        onPointer: function (nx, ny, type) {
          var x = nx * W, y = ny * H;
          if (choosing) {
            if (type === "down") for (var i = 0; i < 3; i++) { var r = cardRect(i); if (x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3]) pick(i); }
            return;
          }
          if (type === "down") joy = { x: x, y: y, cx: x, cy: y };
          else if (type === "move" && joy) { joy.cx = x; joy.cy = y; }
          else if (type === "up") joy = null;
        },
        update: function (inp) {
          frame++; fx.step(0); fl.step();
          if (over) return;
          if (choosing) {
            if (edgeK(inp, "left")) choiceSel = (choiceSel + 2) % 3;
            if (edgeK(inp, "right")) choiceSel = (choiceSel + 1) % 3;
            if (edgeK(inp, "a") || edgeK(inp, "b") || edgeK(inp, "up")) pick(choiceSel);
            edgeK(inp, "down");
            return;
          }
          edgeK(inp, "left"); edgeK(inp, "right"); edgeK(inp, "up"); edgeK(inp, "down"); edgeK(inp, "a"); edgeK(inp, "b");
          time++;
          if (time >= limit) { over = true; score += 1000 + Math.floor(p.hp) * 5; SFX.win(); opts.onGameOver(score, "Survived the Night!"); return; }
          var mx = (inp.right ? 1 : 0) - (inp.left ? 1 : 0), my = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
          if (joy) { var jx = joy.cx - joy.x, jy = joy.cy - joy.y, jl = Math.hypot(jx, jy); if (jl > 6) { mx = jx / jl; my = jy / jl; } }
          var ml = Math.hypot(mx, my); if (ml > 1) { mx /= ml; my /= ml; }
          p.x += mx * p.spd; p.y += my * p.spd; if (mx) p.face = mx > 0 ? 1 : -1;
          if (p.inv > 0) p.inv--;
          // spawns
          spawnCd--;
          var rate = Math.max(6, 40 - time / 60 * 0.2);
          if (spawnCd <= 0 && enemies.length < 140) { spawnCd = rate; spawnEnemy(); if (time > 60 * 90 && rng() < 0.4) spawnEnemy(); }
          // auto fire at nearest
          cd--;
          if (cd <= 0 && enemies.length) {
            var near = null, nd = 1e9;
            enemies.forEach(function (e) { var d = Math.hypot(e.x - p.x, e.y - p.y); if (d < nd) { nd = d; near = e; } });
            if (near && nd < 320) {
              cd = st.rate;
              var base = Math.atan2(near.y - p.y, near.x - p.x);
              for (var s = 0; s < st.shots; s++) {
                var a = base + (s - (st.shots - 1) / 2) * 0.22;
                shots.push({ x: p.x, y: p.y - 6, vx: Math.cos(a) * 6.5, vy: Math.sin(a) * 6.5, life: 70, pierce: st.pierce, hitList: [] });
              }
              SFX.shoot();
            }
          }
          for (var i = shots.length - 1; i >= 0; i--) {
            var b = shots[i]; b.x += b.vx; b.y += b.vy;
            if (--b.life <= 0) { shots.splice(i, 1); continue; }
            for (var j = enemies.length - 1; j >= 0; j--) {
              var e = enemies[j];
              if (b.hitList.indexOf(e) >= 0) continue;
              if (Math.hypot(b.x - e.x, b.y - e.y) < e.r + 5) {
                e.hp -= st.dmg; e.hit = 6; b.hitList.push(e);
                if (e.hp <= 0) kill(j);
                if (b.pierce <= 0) { shots.splice(i, 1); break; }
                b.pierce--;
              }
            }
          }
          orbitA += 0.06;
          for (var k = enemies.length - 1; k >= 0; k--) {
            var en = enemies[k];
            var dx = p.x - en.x, dy = p.y - en.y, d = Math.hypot(dx, dy) || 1;
            en.x += dx / d * en.spd; en.y += dy / d * en.spd;
            if (en.hit > 0) en.hit--;
            if (en.orb > 0) en.orb--;
            for (var o = 0; o < st.orbit; o++) {
              var oa = orbitA + o * Math.PI * 2 / st.orbit, ox = p.x + Math.cos(oa) * 46, oy = p.y + Math.sin(oa) * 46;
              if (en.orb <= 0 && Math.hypot(ox - en.x, oy - en.y) < e_r(en) + 7) { en.hp -= 8; en.hit = 5; en.orb = 14; if (en.hp <= 0) { kill(k); break; } }
            }
            if (enemies[k] !== en) continue;
            if (d < en.r + 12 && p.inv <= 0) {
              p.hp -= en.kind === "brute" ? 18 : 9; p.inv = 40; SFX.hit();
              p.x += dx / d * 10; p.y += dy / d * 10;
              if (p.hp <= 0) { p.hp = 0; over = true; SFX.over(); opts.onGameOver(score); return; }
            }
          }
          for (var g = gems.length - 1; g >= 0; g--) {
            var gm = gems[g], gd = Math.hypot(gm.x - p.x, gm.y - p.y);
            if (gd < st.magnet) { gm.x += (p.x - gm.x) * 0.12; gm.y += (p.y - gm.y) * 0.12; }
            if (gd < 14) {
              gems.splice(g, 1); xp += gm.v; score += gm.v * 2;
              if (gm.heal) p.hp = Math.min(p.maxHp, p.hp + 12);
              if (xp >= need) { xp -= need; lvl++; need = Math.round(need * 1.35 + 2); offerChoices(); }
            }
          }
          opts.onHud({ score: score, extra: fmt(limit - time) + " · Lv " + lvl + " · ♥" + Math.ceil(p.hp) });
        },
        draw: function (ctx) {
          var camx = p.x - W / 2, camy = p.y - H / 2;
          var g = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 320);
          g.addColorStop(0, "#1d2a4a"); g.addColorStop(1, "#070a18");
          ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
          // ground tiles & grass
          var ts = 48, sx = -((camx % ts) + ts) % ts, sy = -((camy % ts) + ts) % ts;
          for (var x = sx; x < W; x += ts) for (var y = sy; y < H; y += ts) {
            var wx = Math.round((x + camx) / ts), wy = Math.round((y + camy) / ts);
            ctx.fillStyle = (wx + wy) % 2 ? "rgba(255,255,255,0.018)" : "rgba(0,0,0,0.06)"; ctx.fillRect(x, y, ts, ts);
            var hsh = Math.abs(Math.sin(wx * 12.9 + wy * 78.2));
            if (hsh > 0.7) { ctx.fillStyle = "rgba(90,160,110,0.35)"; ctx.fillRect(x + hsh * 30, y + hsh * 20, 2, 6); }
          }
          // lantern light
          var lg = ctx.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, 150);
          lg.addColorStop(0, "rgba(255,190,90,0.22)"); lg.addColorStop(1, "rgba(255,190,90,0)");
          ctx.fillStyle = lg; ctx.fillRect(0, 0, W, H);
          gems.forEach(function (gm) {
            var x = gm.x - camx, y = gm.y - camy;
            if (x < -10 || y < -10 || x > W + 10 || y > H + 10) return;
            if (gm.heal) { ctx.fillStyle = "#ff5c8a"; ctx.fillRect(x - 5, y - 2, 10, 4); ctx.fillRect(x - 2, y - 5, 4, 10); return; }
            glow(ctx, x, y, 10, "rgba(80,220,255,0.6)");
            ctx.fillStyle = "#5fe0ff"; ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x + 5, y); ctx.lineTo(x, y + 6); ctx.lineTo(x - 5, y); ctx.fill();
          });
          shots.forEach(function (b) {
            var x = b.x - camx, y = b.y - camy;
            glow(ctx, x, y, 10, "rgba(255,210,120,0.7)");
            ctx.strokeStyle = "#ffe2a0"; ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - b.vx * 1.4, y - b.vy * 1.4); ctx.stroke();
          });
          enemies.forEach(function (en) {
            var x = en.x - camx, y = en.y - camy;
            if (x < -30 || y < -30 || x > W + 30 || y > H + 30) return;
            var flap = Math.sin(frame * 0.3 + en.x) * 4;
            if (en.kind === "brute") {
              ctx.fillStyle = en.hit ? "#fff" : "#6b4a8a"; circle(ctx, x, y, en.r, en.hit ? "#fff" : "#6b4a8a");
              ctx.fillStyle = "#3b2750"; circle(ctx, x, y + 4, en.r - 6, "#3b2750");
            } else if (en.kind === "bat") {
              ctx.fillStyle = en.hit ? "#fff" : "#8a5cff";
              ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 16, y - 6 - flap); ctx.lineTo(x - 6, y + 4); ctx.lineTo(x + 6, y + 4); ctx.lineTo(x + 16, y - 6 - flap); ctx.fill();
              circle(ctx, x, y, 6, en.hit ? "#fff" : "#5a3ab0");
            } else {
              ctx.fillStyle = en.hit ? "#fff" : "rgba(180,200,230,0.8)";
              ctx.beginPath(); ctx.ellipse(x - 7, y - 2, 8, 5 + flap / 2, -0.5, 0, Math.PI * 2); ctx.fill();
              ctx.beginPath(); ctx.ellipse(x + 7, y - 2, 8, 5 + flap / 2, 0.5, 0, Math.PI * 2); ctx.fill();
              circle(ctx, x, y, 6, en.hit ? "#fff" : "#c9b28a");
            }
            circle(ctx, x - 2.5, y - 1, 1.6, "#ff3f6e"); circle(ctx, x + 2.5, y - 1, 1.6, "#ff3f6e");
          });
          for (var o = 0; o < st.orbit; o++) {
            var oa = orbitA + o * Math.PI * 2 / st.orbit;
            glow(ctx, W / 2 + Math.cos(oa) * 46, H / 2 + Math.sin(oa) * 46, 14, "rgba(255,200,90,0.8)");
            circle(ctx, W / 2 + Math.cos(oa) * 46, H / 2 + Math.sin(oa) * 46, 6, "#ffd27a");
          }
          // player: wanderer with lantern
          ctx.save(); ctx.translate(W / 2, H / 2);
          if (!(p.inv > 0 && p.inv % 6 < 3)) {
            ctx.scale(p.face, 1);
            ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.beginPath(); ctx.ellipse(0, 14, 12, 4, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#2f6f8f"; ctx.beginPath(); ctx.moveTo(-10, 14); ctx.lineTo(-7, -10); ctx.lineTo(7, -10); ctx.lineTo(10, 14); ctx.fill();
            circle(ctx, 0, -15, 7, "#f1c9a0");
            ctx.fillStyle = "#3a2a1a"; ctx.beginPath(); ctx.arc(0, -17, 8, Math.PI, 0); ctx.fill();
            ctx.strokeStyle = "#aaa"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(9, -6); ctx.lineTo(16, -2); ctx.stroke();
            glow(ctx, 17, 4, 18, "rgba(255,190,80,0.9)");
            ctx.fillStyle = "#ffb547"; rr(ctx, 13, -1, 9, 12, 3); ctx.fill();
            ctx.fillStyle = "#fff1b8"; ctx.fillRect(16, 2, 3, 6);
          }
          ctx.restore();
          fx.draw(ctx); fl.draw(ctx);
          if (joy) { ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(joy.x, joy.y, 26, 0, Math.PI * 2); ctx.stroke(); circle(ctx, joy.cx, joy.cy, 10, "rgba(255,255,255,0.35)"); }
          // HUD
          ctx.fillStyle = "rgba(0,0,0,0.45)"; rr(ctx, 10, 10, 170, 14, 6); ctx.fill();
          ctx.fillStyle = p.hp < 30 ? "#ff5c8a" : "#ff4f6d"; rr(ctx, 12, 12, 166 * clamp(p.hp / p.maxHp, 0, 1), 10, 5); ctx.fill();
          ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.fillRect(0, H - 8, W, 8);
          ctx.fillStyle = "#5fe0ff"; ctx.fillRect(0, H - 8, W * clamp(xp / need, 0, 1), 8);
          text(ctx, fmt(limit - time), W / 2, 28, 20, "#fff");
          text(ctx, "Lv " + lvl, 186, 22, 12, "#bfefff", "left");
          text(ctx, "SCORE " + score, W - 12, 24, 14, "#ffcf56", "right");
          if (choosing) {
            ctx.fillStyle = "rgba(4,6,16,0.72)"; ctx.fillRect(0, 0, W, H);
            text(ctx, "LEVEL UP!  Choose an upgrade", W / 2, 96, 20, "#ffcf56");
            choosing.forEach(function (u, i) {
              var r = cardRect(i);
              var cg = ctx.createLinearGradient(0, r[1], 0, r[1] + r[3]);
              cg.addColorStop(0, i === choiceSel ? "#3a4f8a" : "#1d2746"); cg.addColorStop(1, "#10162c");
              ctx.fillStyle = cg; rr(ctx, r[0], r[1], r[2], r[3], 12); ctx.fill();
              ctx.strokeStyle = i === choiceSel ? "#ffcf56" : "#3d4d7a"; ctx.lineWidth = 3; ctx.stroke();
              circle(ctx, r[0] + r[2] / 2, r[1] + 40, 20, "#ffb547");
              text(ctx, "✦", r[0] + r[2] / 2, r[1] + 47, 20, "#fff6d8");
              text(ctx, u.name, r[0] + r[2] / 2, r[1] + 86, 13, "#fff");
              text(ctx, u.desc, r[0] + r[2] / 2, r[1] + 108, 11, "#bfefff");
            });
            text(ctx, "Tap a card · or ◀ ▶ and A", W / 2, 280, 12, "#cfd8ff");
          }
        }
      };
      function e_r(en) { return en.r; }
      function kill(j) {
        var en = enemies[j];
        kills++; score += en.kind === "brute" ? 30 : 10;
        fx.burst(en.x - (p.x - W / 2), en.y - (p.y - H / 2), "#bfefff", 8, 2);
        gems.push({ x: en.x, y: en.y, v: en.kind === "brute" ? 5 : 1, heal: rng() < 0.04 });
        enemies.splice(j, 1);
      }
      function fmt(f) { var s = Math.max(0, Math.ceil(f / 60)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
    }
  });

  // ==================== 14. RICOCHET LAB (modern physics puzzle) ====================
  add({
    id: "ricochet-lab", title: "Ricochet Lab", floor: "00s", category: "puzzles", twoPlayer: false,
    icon: "🧲", color: "#2be8ff", marquee: "linear-gradient(135deg,#2be8ff,#38f2b0)",
    controls: "dpad-a", hint: "Aim: drag from the launcher (or ◀ ▶) · Power: drag farther (or hold ▲) · Launch: release / Space / A · Light every crystal with 3 orbs per lab",
    ticketRate: 0.06,
    create: function (opts) {
      var W = 480, H = 360;
      var rng = mulberry32(opts.seed), fx = particles(), fl = floater();
      // labs: launcher, crystals, walls [x1,y1,x2,y2], bumpers [x,y,r], bombs
      var LABS = [
        { l: [60, 300], cr: [[400, 90]], w: [[250, 140, 250, 300]], bu: [], bo: [] },
        { l: [60, 80], cr: [[420, 300], [240, 300]], w: [[150, 40, 150, 220]], bu: [[300, 170, 18]], bo: [] },
        { l: [240, 320], cr: [[70, 80], [410, 80]], w: [[160, 180, 320, 180]], bu: [[240, 110, 20]], bo: [] },
        { l: [50, 180], cr: [[430, 70], [430, 300], [250, 180]], w: [[330, 120, 330, 250]], bu: [[180, 90, 16], [180, 280, 16]], bo: [] },
        { l: [60, 320], cr: [[420, 60], [420, 200]], w: [[200, 60, 200, 200], [320, 180, 320, 340]], bu: [[260, 280, 18]], bo: [[350, 120]] },
        { l: [430, 320], cr: [[60, 60], [200, 60], [60, 250]], w: [[130, 120, 300, 120], [300, 120, 300, 260]], bu: [[370, 170, 18]], bo: [[120, 180]] },
        { l: [240, 60], cr: [[60, 320], [420, 320], [240, 200]], w: [[140, 250, 200, 250], [280, 250, 340, 250]], bu: [[150, 150, 16], [330, 150, 16]], bo: [[240, 300]] },
        { l: [50, 60], cr: [[430, 320], [300, 60], [150, 320]], w: [[100, 120, 100, 260], [230, 140, 380, 140], [380, 140, 380, 250]], bu: [[300, 240, 20]], bo: [[170, 200]] }
      ];
      var B = { l: 16, t: 40, r: 464, b: 348 };
      var lab = 0, orbs = 3, score = 0, over = false, frame = 0, ball = null, aim = null, angle = -0.6, power = 0.6, charging = false, crystals = [], trail = [], clearT = 0, prev = {}, msg = "";
      function edgeK(k, inp) { var n = !!inp[k], w = !!prev[k]; prev[k] = n; return n && !w; }
      function load() {
        var L = LABS[lab];
        crystals = L.cr.map(function (c) { return { x: c[0], y: c[1], lit: false, ph: rng() * 6 }; });
        orbs = 3; ball = null; trail = []; clearT = 0;
        angle = Math.atan2(crystals[0].y - L.l[1], crystals[0].x - L.l[0]);
      }
      load();
      function launch() {
        var L = LABS[lab];
        if (ball || orbs <= 0 || clearT > 0) return;
        var sp = 4 + power * 9;
        ball = { x: L.l[0], y: L.l[1], vx: Math.cos(angle) * sp, vy: Math.sin(angle) * sp, life: 0 };
        orbs--; charging = false; SFX.shoot(); trail = [];
      }
      function segHit(px, py, x1, y1, x2, y2) {
        var dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
        var t = l2 ? clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1) : 0;
        return { x: x1 + t * dx, y: y1 + t * dy };
      }
      return {
        width: W, height: H,
        onPointer: function (nx, ny, type) {
          if (ball || clearT > 0 || over) return;
          var L = LABS[lab], x = nx * W, y = ny * H;
          if (type === "down") aim = { x: x, y: y };
          else if (type === "move" && aim) {
            var dx = L.l[0] - x, dy = L.l[1] - y, d = Math.hypot(x - aim.x, y - aim.y);
            // slingshot: drag back from anywhere; direction is opposite of drag
            var ddx = aim.x - x, ddy = aim.y - y, dd = Math.hypot(ddx, ddy);
            if (dd > 8) { angle = Math.atan2(ddy, ddx); power = clamp(dd / 150, 0.1, 1); }
          } else if (type === "up" && aim) {
            var moved = Math.hypot(x - aim.x, y - aim.y) > 8;
            if (moved) launch();
            else { angle = Math.atan2(y - L.l[1], x - L.l[0]); }
            aim = null;
          }
        },
        update: function (inp) {
          frame++; fx.step(0.02); fl.step();
          if (over) return;
          var L = LABS[lab];
          if (clearT > 0) {
            clearT--;
            if (clearT === 0) {
              lab++;
              if (lab >= LABS.length) { over = true; SFX.win(); opts.onGameOver(score, "All Labs Cleared!"); return; }
              load();
            }
            edgeK("a", inp);
            return;
          }
          if (!ball) {
            if (inp.left) angle -= 0.03;
            if (inp.right) angle += 0.03;
            if (inp.up) { power = clamp(power + 0.015, 0.1, 1); }
            if (inp.down) { power = clamp(power - 0.015, 0.1, 1); }
            if (edgeK("a", inp) || edgeK("b", inp)) launch();
          } else {
            edgeK("a", inp); edgeK("b", inp);
            var steps = 4, R = 7;
            for (var s = 0; s < steps && ball; s++) {
              ball.x += ball.vx / steps; ball.y += ball.vy / steps; ball.life++;
              if (ball.x < B.l + R) { ball.x = B.l + R; ball.vx = Math.abs(ball.vx) * 0.92; SFX.beat(220); }
              if (ball.x > B.r - R) { ball.x = B.r - R; ball.vx = -Math.abs(ball.vx) * 0.92; SFX.beat(220); }
              if (ball.y < B.t + R) { ball.y = B.t + R; ball.vy = Math.abs(ball.vy) * 0.92; SFX.beat(220); }
              if (ball.y > B.b - R) { ball.y = B.b - R; ball.vy = -Math.abs(ball.vy) * 0.92; SFX.beat(220); }
              L.w.forEach(function (w) {
                var c = segHit(ball.x, ball.y, w[0], w[1], w[2], w[3]);
                var dx = ball.x - c.x, dy = ball.y - c.y, d = Math.hypot(dx, dy);
                if (d < R + 4) {
                  if (d < 0.01) { dx = 0; dy = -1; d = 1; }
                  var nx2 = dx / d, ny2 = dy / d;
                  ball.x = c.x + nx2 * (R + 4); ball.y = c.y + ny2 * (R + 4);
                  var dot = ball.vx * nx2 + ball.vy * ny2;
                  if (dot < 0) { ball.vx -= 1.9 * dot * nx2; ball.vy -= 1.9 * dot * ny2; ball.vx *= 0.95; ball.vy *= 0.95; SFX.beat(260); }
                }
              });
              L.bu.forEach(function (b) {
                var dx = ball.x - b[0], dy = ball.y - b[1], d = Math.hypot(dx, dy);
                if (d < b[2] + R) {
                  var nx2 = dx / (d || 1), ny2 = dy / (d || 1);
                  ball.x = b[0] + nx2 * (b[2] + R); ball.y = b[1] + ny2 * (b[2] + R);
                  var sp = Math.max(6, Math.hypot(ball.vx, ball.vy) * 1.05);
                  ball.vx = nx2 * sp; ball.vy = ny2 * sp; SFX.power(); fx.burst(ball.x, ball.y, "#ff7fd1", 8);
                }
              });
              crystals.forEach(function (c) {
                if (!c.lit && Math.hypot(ball.x - c.x, ball.y - c.y) < 18) {
                  c.lit = true; score += 150; SFX.coin(); fx.burst(c.x, c.y, "#38f2b0", 18); fl.add(c.x, c.y - 18, "+150", "#38f2b0");
                }
              });
              for (var bi = 0; bi < L.bo.length; bi++) {
                var bo = L.bo[bi];
                if (Math.hypot(ball.x - bo[0], ball.y - bo[1]) < 20) {
                  fx.burst(bo[0], bo[1], "#ff5c8a", 26, 4); SFX.hit(); fl.add(bo[0], bo[1] - 18, "ORB LOST", "#ff5c8a");
                  ball = null; break;
                }
              }
            }
            if (ball) {
              trail.push({ x: ball.x, y: ball.y }); if (trail.length > 18) trail.shift();
              var sp2 = Math.hypot(ball.vx, ball.vy);
              ball.vx *= 0.9985; ball.vy *= 0.9985;
              if (ball.life > 60 * 9 || (ball.life > 60 && sp2 < 0.6)) ball = null;
            }
            if (!ball) {
              trail = [];
              if (crystals.every(function (c) { return c.lit; })) {
                var bonus = 200 + orbs * 100;
                score += bonus; SFX.win(); fl.add(W / 2, 180, "LAB CLEAR +" + bonus, "#38f2b0"); clearT = 80;
              } else if (orbs <= 0) {
                over = true; SFX.over(); opts.onGameOver(score, "Out of Orbs");
              }
            }
          }
          opts.onHud({ score: score, extra: "Lab " + (lab + 1) + "/" + LABS.length + " · Orbs " + orbs });
        },
        draw: function (ctx) {
          var L = LABS[lab];
          var g = ctx.createLinearGradient(0, 0, W, H);
          g.addColorStop(0, "#0b1f33"); g.addColorStop(1, "#06101c");
          ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
          ctx.strokeStyle = "rgba(43,232,255,0.07)"; ctx.lineWidth = 1;
          for (var x = 16; x < W; x += 28) { ctx.beginPath(); ctx.moveTo(x, 40); ctx.lineTo(x, H); ctx.stroke(); }
          for (var y = 40; y < H; y += 28) { ctx.beginPath(); ctx.moveTo(16, y); ctx.lineTo(W - 16, y); ctx.stroke(); }
          ctx.strokeStyle = "rgba(43,232,255,0.5)"; ctx.lineWidth = 3; rr(ctx, B.l - 4, B.t - 4, B.r - B.l + 8, B.b - B.t + 8, 10); ctx.stroke();
          L.w.forEach(function (w) {
            ctx.strokeStyle = "rgba(120,200,255,0.25)"; ctx.lineWidth = 12; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(w[0], w[1]); ctx.lineTo(w[2], w[3]); ctx.stroke();
            ctx.strokeStyle = "#9fd8ff"; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(w[0], w[1]); ctx.lineTo(w[2], w[3]); ctx.stroke();
          });
          L.bu.forEach(function (b) {
            glow(ctx, b[0], b[1], b[2] * 2, "rgba(255,127,209,0.5)");
            var bg = ctx.createRadialGradient(b[0] - 4, b[1] - 4, 2, b[0], b[1], b[2]);
            bg.addColorStop(0, "#ffd0ee"); bg.addColorStop(1, "#d6409a");
            circle(ctx, b[0], b[1], b[2], "#d6409a"); ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(b[0], b[1], b[2], 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(b[0], b[1], b[2] - 5, 0, Math.PI * 2); ctx.stroke();
          });
          L.bo.forEach(function (b) {
            var pulse = 1 + Math.sin(frame * 0.12) * 0.08;
            glow(ctx, b[0], b[1], 26, "rgba(255,70,110,0.5)");
            circle(ctx, b[0], b[1], 13 * pulse, "#2a0d18");
            ctx.strokeStyle = "#ff4f6d"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(b[0], b[1], 13 * pulse, 0, Math.PI * 2); ctx.stroke();
            text(ctx, "✕", b[0], b[1] + 5, 14, "#ff4f6d");
          });
          crystals.forEach(function (c) {
            var bob = Math.sin(frame * 0.05 + c.ph) * 3;
            if (!c.lit) glow(ctx, c.x, c.y + bob, 24, "rgba(56,242,176,0.55)");
            ctx.save(); ctx.translate(c.x, c.y + bob); ctx.rotate(Math.PI / 4);
            var cg = ctx.createLinearGradient(-10, -10, 10, 10);
            if (c.lit) { cg.addColorStop(0, "#eafff6"); cg.addColorStop(1, "#38f2b0"); } else { cg.addColorStop(0, "#2c6b5a"); cg.addColorStop(1, "#173d34"); }
            ctx.fillStyle = cg; ctx.fillRect(-10, -10, 20, 20);
            ctx.strokeStyle = c.lit ? "#ffffff" : "#38f2b0"; ctx.lineWidth = 2; ctx.strokeRect(-10, -10, 20, 20);
            ctx.restore();
          });
          // launcher
          ctx.save(); ctx.translate(L.l[0], L.l[1]);
          circle(ctx, 0, 0, 18, "#13293f"); ctx.strokeStyle = "#2be8ff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.stroke();
          if (!ball) {
            ctx.rotate(angle);
            ctx.fillStyle = "#2be8ff"; rr(ctx, 6, -5, 22, 10, 4); ctx.fill();
          }
          ctx.restore();
          if (!ball && clearT === 0) {
            var len = 40 + power * 110;
            for (var i = 1; i < 12; i++) {
              var t = i / 12;
              circle(ctx, L.l[0] + Math.cos(angle) * len * t, L.l[1] + Math.sin(angle) * len * t, 3 * (1 - t) + 1, "rgba(255,255,255," + (0.8 - t * 0.5) + ")");
            }
            // power ring
            ctx.strokeStyle = power > 0.8 ? "#ffcf56" : "#38f2b0"; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(L.l[0], L.l[1], 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * power); ctx.stroke();
          }
          trail.forEach(function (t, i) { circle(ctx, t.x, t.y, 2 + i / 6, "rgba(180,240,255," + (i / trail.length * 0.6) + ")"); });
          if (ball) {
            glow(ctx, ball.x, ball.y, 18, "rgba(255,255,255,0.7)");
            var og = ctx.createRadialGradient(ball.x - 2, ball.y - 2, 1, ball.x, ball.y, 7);
            og.addColorStop(0, "#ffffff"); og.addColorStop(1, "#7fd4ff");
            ctx.fillStyle = og; ctx.beginPath(); ctx.arc(ball.x, ball.y, 7, 0, Math.PI * 2); ctx.fill();
          }
          for (var o = 0; o < orbs; o++) { circle(ctx, W - 22 - o * 18, 22, 6, "#bfefff"); }
          ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.fillRect(0, 0, W, 34);
          text(ctx, "LAB " + (lab + 1) + "/" + LABS.length, 14, 23, 14, "#bfefff", "left");
          text(ctx, "SCORE " + score, W / 2, 23, 14, "#ffcf56");
          if (clearT > 0) text(ctx, "LAB CLEAR!", W / 2, 190, 28, "#38f2b0");
          fx.draw(ctx); fl.draw(ctx);
        }
      };
    }
  });

  // ==================== 15. GROOVE CIRCUIT (modern rhythm) ====================
  add({
    id: "groove-circuit", title: "Groove Circuit", floor: "00s", category: "action", twoPlayer: false,
    icon: "🎧", color: "#b07cff", marquee: "linear-gradient(135deg,#b07cff,#ff5fa2)",
    controls: "rhythm", hint: "Hit notes on the line: D F J K (or ◀ ▼ ▲ ▶ / the four pads) · Keep the groove meter up",
    ticketRate: 0.05,
    create: function (opts) {
      var W = 480, H = 360, HIT_Y = 300;
      var rng = mulberry32(opts.seed), fx = particles(), fl = floater();
      var COLS = ["#ff5fa2", "#2be8ff", "#38f2b0", "#ffcf56"];
      var KEYS = ["r0", "r1", "r2", "r3"];
      var ALT = ["left", "down", "up", "right"];
      var LW = 70, LX = (W - LW * 4) / 2;
      var notes = [], score = 0, combo = 0, maxCombo = 0, health = 60, over = false, frame = 0, beat = 0, nextBeat = 60, bpm = 110, songLen = 60 * 100, judge = "", judgeT = 0, judgeCol = "#fff", laneFlash = [0, 0, 0, 0], prev = {}, hits = 0, misses = 0, pulses = [];
      var travel = 110; // frames from top to hit line
      function laneX(i) { return LX + i * LW + LW / 2; }
      function spawnBeat() {
        var count = rng() < 0.25 ? 2 : 1;
        var used = {};
        for (var i = 0; i < count; i++) {
          var l = Math.floor(rng() * 4);
          if (used[l]) continue;
          used[l] = 1;
          var hold = rng() < 0.15 ? 30 + Math.floor(rng() * 30) : 0;
          notes.push({ lane: l, t: travel, hold: hold, holding: false, done: false, heldOk: 0 });
        }
        pulses.push({ life: 14 });
      }
      function judgeHit(lane) {
        var best = null, bd = 1e9;
        notes.forEach(function (n) {
          if (n.lane !== lane || n.done || n.holding) return;
          var d = Math.abs(n.t);
          if (d < bd) { bd = d; best = n; }
        });
        laneFlash[lane] = 8;
        if (!best || bd > 16) { combo = 0; health -= 3; judge = ""; return; }
        var pts, label, col;
        if (bd <= 5) { pts = 100; label = "PERFECT"; col = "#ffcf56"; }
        else if (bd <= 10) { pts = 60; label = "GREAT"; col = "#38f2b0"; }
        else { pts = 30; label = "GOOD"; col = "#2be8ff"; }
        combo++; maxCombo = Math.max(maxCombo, combo); hits++;
        score += pts + Math.min(combo, 50) * 2;
        health = Math.min(100, health + 2);
        judge = label; judgeCol = col; judgeT = 24;
        SFX.beat(440 + lane * 110);
        fx.burst(laneX(lane), HIT_Y, COLS[lane], 10, 3);
        if (best.hold) { best.holding = true; best.hitT = best.t; }
        else best.done = true;
      }
      function release(lane) {
        notes.forEach(function (n) {
          if (n.lane === lane && n.holding) { n.holding = false; n.done = true; }
        });
      }
      function laneDown(inp, i) { return !!(inp[KEYS[i]] || inp[ALT[i]]); }
      var touchLane = {};
      return {
        width: W, height: H,
        onPointer: function (nx, ny, type, id) {
          var x = nx * W;
          id = id === undefined ? 0 : id;
          if (type === "down") {
            var l = Math.floor((x - LX) / LW);
            if (l >= 0 && l < 4) { touchLane[id] = l; if (!over) judgeHit(l); }
          } else if (type === "up" && touchLane[id] !== undefined) { release(touchLane[id]); delete touchLane[id]; }
        },
        update: function (inp) {
          frame++; fx.step(0.05); fl.step();
          laneFlash = laneFlash.map(function (v) { return Math.max(0, v - 1); });
          pulses.forEach(function (p) { p.life--; }); pulses = pulses.filter(function (p) { return p.life > 0; });
          if (judgeT > 0) judgeT--;
          if (over) return;
          if (frame >= songLen) {
            over = true; score += Math.floor(health) * 10; SFX.win(); opts.onGameOver(score, "Track Complete!"); return;
          }
          var interval = Math.round(3600 / bpm);
          if (frame >= nextBeat) {
            beat++;
            nextBeat += beat % 8 === 0 && beat > 16 ? interval / 2 : interval;
            if (beat % 8 === 0) bpm = Math.min(160, bpm + 4);
            spawnBeat();
          }
          for (var i = 0; i < 4; i++) {
            var d = laneDown(inp, i);
            if (d && !prev[i]) judgeHit(i);
            if (!d && prev[i]) release(i);
            prev[i] = d;
            if (d) laneFlash[i] = Math.max(laneFlash[i], 3);
          }
          for (var n = notes.length - 1; n >= 0; n--) {
            var no = notes[n];
            no.t--;
            if (no.holding) {
              no.heldOk++;
              if (no.heldOk % 6 === 0) score += 5;
              if (no.heldOk >= no.hold) { no.holding = false; no.done = true; score += 40; }
            }
            if (!no.done && !no.holding && no.t < -16) {
              no.done = true; misses++; combo = 0; health -= 7;
              if (health <= 0) { health = 0; over = true; SFX.over(); opts.onGameOver(score, "Lost the Groove"); return; }
            }
            if (no.done && no.t < -30) notes.splice(n, 1);
          }
          opts.onHud({ score: score, extra: "Combo " + combo + " · " + Math.ceil((songLen - frame) / 60) + "s" });
        },
        draw: function (ctx) {
          var g = ctx.createLinearGradient(0, 0, 0, H);
          g.addColorStop(0, "#120826"); g.addColorStop(1, "#1f0b3a");
          ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
          // equalizer bars on sides
          for (var s = 0; s < 2; s++) for (var b = 0; b < 9; b++) {
            var hgt = 20 + Math.abs(Math.sin(frame * 0.08 + b * 0.7 + s)) * 90;
            var x = s === 0 ? 8 + b * 6 : W - 14 - b * 6;
            ctx.fillStyle = "hsla(" + (280 + b * 12) + ",80%,60%,0.45)"; ctx.fillRect(x, H - 20 - hgt, 4, hgt);
          }
          for (var i = 0; i < 4; i++) {
            var x0 = LX + i * LW;
            ctx.fillStyle = laneFlash[i] ? "rgba(255,255,255,0.10)" : "rgba(255,255,255,0.035)";
            ctx.fillRect(x0 + 2, 36, LW - 4, H - 36);
            ctx.strokeStyle = "rgba(255,255,255,0.08)"; ctx.strokeRect(x0 + 2, 36, LW - 4, H - 36);
          }
          // hit line
          var pl = pulses.length ? pulses[0].life / 14 : 0;
          ctx.fillStyle = "rgba(255,255,255," + (0.55 + pl * 0.4) + ")"; ctx.fillRect(LX, HIT_Y - 2, LW * 4, 4 + pl * 2);
          for (var k = 0; k < 4; k++) {
            ctx.strokeStyle = COLS[k]; ctx.lineWidth = 2;
            rr(ctx, laneX(k) - 24, HIT_Y - 12, 48, 24, 8); ctx.stroke();
          }
          notes.forEach(function (n) {
            if (n.done) return;
            var y = HIT_Y - (n.t / travel) * (HIT_Y - 40);
            var x = laneX(n.lane);
            if (n.hold) {
              var yh = y - (n.hold / travel) * (HIT_Y - 40);
              ctx.fillStyle = COLS[n.lane] + "88"; rr(ctx, x - 10, yh, 20, y - yh, 8); ctx.fill();
            }
            glow(ctx, x, y, 22, COLS[n.lane]);
            var ng = ctx.createLinearGradient(0, y - 10, 0, y + 10);
            ng.addColorStop(0, "#ffffff"); ng.addColorStop(0.25, COLS[n.lane]); ng.addColorStop(1, COLS[n.lane]);
            ctx.fillStyle = ng; rr(ctx, x - 26, y - 9, 52, 18, 9); ctx.fill();
          });
          var labels = ["D", "F", "J", "K"];
          for (var q = 0; q < 4; q++) text(ctx, labels[q], laneX(q), 344, 13, COLS[q]);
          if (judgeT > 0) { ctx.globalAlpha = judgeT / 24; text(ctx, judge, W / 2, 200, 26, judgeCol); if (combo > 1) text(ctx, combo + " COMBO", W / 2, 226, 14, "#fff"); ctx.globalAlpha = 1; }
          // health
          ctx.fillStyle = "rgba(0,0,0,0.4)"; rr(ctx, LX, 346, LW * 4, 0, 1); ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,0.12)"; ctx.fillRect(LX, 14, LW * 4, 8);
          var hg = ctx.createLinearGradient(LX, 0, LX + LW * 4, 0);
          hg.addColorStop(0, "#ff5fa2"); hg.addColorStop(1, "#b07cff");
          ctx.fillStyle = hg; ctx.fillRect(LX, 14, LW * 4 * clamp(health / 100, 0, 1), 8);
          text(ctx, "SCORE " + score, 10, 22, 13, "#ffcf56", "left");
          text(ctx, "COMBO " + combo, W - 10, 22, 13, "#bfefff", "right");
          fx.draw(ctx); fl.draw(ctx);
        }
      };
    }
  });

  // ---------- cabinet attract previews for the new games ----------
  var PREVIEW = {
    "cactus-standoff": function (ctx, t, W, H) {
      vgrad(ctx, W, H, "#f7b267", "#d99a55");
      ctx.fillStyle = "#2f8f45"; ctx.fillRect(W / 2 - 14, 130, 28, 120);
      ctx.fillStyle = "#3f7fd6"; ctx.fillRect(60, 140 + Math.sin(t * 2) * 50, 30, 60);
      ctx.fillStyle = "#d64a3f"; ctx.fillRect(W - 90, 140 - Math.sin(t * 2) * 50, 30, 60);
      ctx.fillStyle = "#fff7d0"; ctx.fillRect(120 + ((t * 200) % 260), 170 + Math.sin(t * 2) * 50, 14, 5);
    },
    "skyline-dash": function (ctx, t, W, H) {
      vgrad(ctx, W, H, "#1a1140", "#ff7a59");
      ctx.fillStyle = "#ff5fa2"; ctx.fillRect(0, 292, W, 4);
      circle(ctx, 120, 260 - Math.abs(Math.sin(t * 3)) * 70, 22, "#ff8ac0");
      ctx.fillStyle = "#ff9f43"; ctx.fillRect(W - ((t * 160) % (W + 60)), 250, 36, 42);
    },
    "lantern-survivors": function (ctx, t, W, H) {
      vgrad(ctx, W, H, "#1d2a4a", "#070a18");
      glow(ctx, W / 2, H / 2, 120, "rgba(255,190,90,0.4)");
      circle(ctx, W / 2, H / 2, 18, "#2f6f8f");
      for (var i = 0; i < 10; i++) { var a = i * 0.63 + t * 0.3, d = 170 - ((t * 30 + i * 20) % 120); circle(ctx, W / 2 + Math.cos(a) * d, H / 2 + Math.sin(a) * d, 10, "#8a5cff"); }
    },
    "ricochet-lab": function (ctx, t, W, H) {
      vgrad(ctx, W, H, "#0b1f33", "#06101c");
      ctx.strokeStyle = "#9fd8ff"; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(250, 80); ctx.lineTo(250, 280); ctx.stroke();
      circle(ctx, 400, 90, 16, "#38f2b0");
      var ph = (t * 0.8) % 1; circle(ctx, 60 + ph * 300, 300 - Math.abs(Math.sin(ph * 6)) * 180, 10, "#fff");
    },
    "groove-circuit": function (ctx, t, W, H) {
      vgrad(ctx, W, H, "#120826", "#1f0b3a");
      var C = ["#ff5fa2", "#2be8ff", "#38f2b0", "#ffcf56"];
      for (var i = 0; i < 4; i++) { ctx.fillStyle = "rgba(255,255,255,0.05)"; ctx.fillRect(100 + i * 70, 0, 66, H); for (var k = 0; k < 3; k++) { ctx.fillStyle = C[i]; var y = ((t * 120 + k * 120 + i * 40) % (H + 20)) - 10; rr(ctx, 108 + i * 70, y, 50, 16, 8); ctx.fill(); } }
      ctx.fillStyle = "#fff"; ctx.fillRect(100, 300, 280, 4);
    },
    "coil-courier": function (ctx, t, W, H) {
      vgrad(ctx, W, H, "#071a1a", "#04100f");
      ctx.strokeStyle = "#38f2b0"; ctx.lineWidth = 6; ctx.strokeRect(20, 20, W - 40, H - 40);
      var n = 12, hx = 120 + ((t * 60) % 220);
      for (var i = 0; i < n; i++) { ctx.fillStyle = i ? "#38f2b0" : "#b8ffe2"; ctx.fillRect(hx - i * 22, 170 + Math.sin((hx - i * 22) / 40) * 40, 18, 18); }
      ctx.fillStyle = "#d98a45"; ctx.fillRect(400, 120, 26, 24);
    },
    "ribbit-run": function (ctx, t, W, H) {
      ctx.fillStyle = "#0b4f7a"; ctx.fillRect(0, 0, W, H / 2); ctx.fillStyle = "#2a2a33"; ctx.fillRect(0, H / 2, W, H / 2);
      for (var i = 0; i < 3; i++) { ctx.fillStyle = "#7a4a22"; ctx.fillRect(((t * 50 + i * 170) % (W + 100)) - 50, 50 + i * 40, 110, 26); }
      for (var j = 0; j < 3; j++) { ctx.fillStyle = ["#ff5c8a", "#ffcf56", "#2be8ff"][j]; ctx.fillRect(W - (((t * 70 + j * 160) % (W + 80)) - 40), H / 2 + 20 + j * 36, 60, 26); }
      circle(ctx, W / 2, H / 2 + Math.sin(t * 4) * 30, 20, "#9be34a");
    },
    "orbit-pop": function (ctx, t, W, H) {
      vgrad(ctx, W, H, "#1a0b33", "#0a0418");
      var cols = ["#ff4f7b", "#2be8ff", "#ffcf56", "#38f2b0", "#b07cff"];
      for (var r = 0; r < 4; r++) for (var c = 0; c < 9; c++) circle(ctx, 60 + c * 44 + (r % 2) * 22, 40 + r * 38, 19, cols[(r * 3 + c) % 5]);
      circle(ctx, W / 2, H - 40, 20, cols[Math.floor(t) % 5]);
      ctx.strokeStyle = "#fff"; ctx.setLineDash([6, 8]); ctx.beginPath(); ctx.moveTo(W / 2, H - 50); ctx.lineTo(W / 2 + Math.sin(t) * 120, 190); ctx.stroke(); ctx.setLineDash([]);
    },
    "echo-orbs": function (ctx, t, W, H) {
      vgrad(ctx, W, H, "#160a2e", "#07030f");
      var P = [[130, 180], [240, 80], [350, 180], [240, 280]], C = ["#38f2b0", "#ff5c8a", "#ffcf56", "#2be8ff"];
      var lit = Math.floor(t * 2) % 4;
      P.forEach(function (p, i) { if (i === lit) glow(ctx, p[0], p[1], 80, C[i]); circle(ctx, p[0], p[1], 50, i === lit ? "#fff" : C[i]); });
    },
    "critter-bonk": function (ctx, t, W, H) {
      vgrad(ctx, W, H, "#3b6b2a", "#1f3d18");
      for (var i = 0; i < 6; i++) {
        var x = 100 + (i % 3) * 140, y = 130 + Math.floor(i / 3) * 120;
        ctx.fillStyle = "#1a0f08"; ctx.beginPath(); ctx.ellipse(x, y + 20, 50, 16, 0, 0, Math.PI * 2); ctx.fill();
        if ((Math.floor(t * 1.5) + i) % 3 === 0) { rr(ctx, x - 26, y - 40, 52, 60, 18); ctx.fillStyle = "#a8683a"; ctx.fill(); circle(ctx, x - 10, y - 20, 5, "#fff"); circle(ctx, x + 10, y - 20, 5, "#fff"); }
      }
    },
    "sky-stack": function (ctx, t, W, H) {
      vgrad(ctx, W, H, "#1b2a6b", "#f2a36b");
      for (var i = 0; i < 7; i++) { ctx.fillStyle = "hsl(" + (200 + i * 14) + ",80%,60%)"; var w = 180 - i * 12; ctx.fillRect(W / 2 - w / 2, H - 30 - i * 30, w, 27); }
      ctx.fillStyle = "hsl(300,80%,60%)"; ctx.fillRect(W / 2 - 50 + Math.sin(t * 2) * 150, H - 30 - 7 * 30, 108, 27);
    },
    "putt-pocket": function (ctx, t, W, H) {
      ctx.fillStyle = "#3f9e46"; ctx.fillRect(0, 0, W, H);
      circle(ctx, 380, 120, 16, "#111"); ctx.strokeStyle = "#eee"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(380, 120); ctx.lineTo(380, 40); ctx.stroke();
      ctx.fillStyle = "#ff3f6e"; ctx.beginPath(); ctx.moveTo(380, 40); ctx.lineTo(420, 52); ctx.lineTo(380, 64); ctx.fill();
      var bx = 90 + ((t * 40) % 300); circle(ctx, bx, 250 - (bx - 90) * 0.4, 12, "#fff");
    },
    "comet-slicer": function (ctx, t, W, H) {
      vgrad(ctx, W, H, "#05021a", "#24104a");
      for (var i = 0; i < 3; i++) { var y = H - ((t * 80 + i * 120) % (H + 60)); var x = 90 + i * 140; ctx.strokeStyle = "rgba(127,212,255,0.6)"; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 20, y + 60); ctx.stroke(); circle(ctx, x, y, 20, "#9fe4ff"); }
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(60, 260); ctx.lineTo(420, 120); ctx.stroke();
    },
    "crate-crew": function (ctx, t, W, H) {
      vgrad(ctx, W, H, "#2a1c12", "#140c08");
      for (var y = 0; y < 5; y++) for (var x = 0; x < 7; x++) { ctx.fillStyle = (x === 0 || y === 0 || x === 6 || y === 4) ? "#6b4a8a" : ((x + y) % 2 ? "#3a2c22" : "#42322a"); ctx.fillRect(30 + x * 60, 30 + y * 60, 58, 58); }
      var cx = 150 + ((Math.sin(t) + 1) / 2) * 120;
      ctx.fillStyle = "#c98a4a"; ctx.fillRect(cx, 150, 50, 50);
      ctx.strokeStyle = "#38f2b0"; ctx.setLineDash([6, 4]); ctx.strokeRect(340, 150, 50, 50); ctx.setLineDash([]);
      circle(ctx, cx - 40, 175, 20, "#2b4c9a");
    },
    "moon-dock": function (ctx, t, W, H) {
      vgrad(ctx, W, H, "#02030c", "#0b0d24");
      ctx.fillStyle = "#5d6070"; ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, 280); ctx.lineTo(160, 250); ctx.lineTo(200, 300); ctx.lineTo(300, 300); ctx.lineTo(360, 230); ctx.lineTo(W, 270); ctx.lineTo(W, H); ctx.fill();
      ctx.fillStyle = "#38f2b0"; ctx.fillRect(200, 297, 100, 5);
      var sy = 60 + ((t * 30) % 200);
      ctx.save(); ctx.translate(250, sy); ctx.fillStyle = "#e8ecff"; ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(13, 10); ctx.lineTo(-13, 10); ctx.fill(); ctx.fillStyle = "#ff9f1a"; ctx.fillRect(-4, 10, 8, 12); ctx.restore();
    }
  };
  if (ART && ART.drawPreview) {
    var origPreview = ART.drawPreview;
    ART.drawPreview = function (ctx, id, t, W, H) {
      if (PREVIEW[id]) {
        W = W || 480; H = H || 360;
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
        PREVIEW[id](ctx, t, W, H);
        if (ART.scanlines) ART.scanlines(ctx, W, H, 0.1);
        ctx.restore();
        return;
      }
      return origPreview.apply(this, arguments);
    };
  }

  G.pack2 = PACK.slice();
})();
