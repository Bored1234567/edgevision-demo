/* EdgeVision Arcade — v49 flagship games (part A). Original names, art, levels and music. */
(function () {
  "use strict";
  var G = window.EV_ARCADE_GAMES;
  if (!G || !G.plusKit || G.plusFlagA) return;
  var K = G.plusKit;
  var clamp = K.clamp, TAU = K.TAU;

  // =====================================================================
  // BRAMBLEWOOD RUN — multi-level side-scrolling platform adventure.
  // Pip the lantern-fox crosses 5 lands (meadow, caves, canopy, ruins,
  // bramble keep), stomps critters, finds star shards, hits checkpoints,
  // earns the glide leaf, and faces the Bramble King.
  // =====================================================================
  K.add({
    id: "bramblewood-run", title: "Bramblewood Run", floor: "90s", category: "action", twoPlayer: false,
    icon: "🦊", color: "#ff9f1a", marquee: "linear-gradient(135deg,#ff9f1a,#38f2b0)",
    controls: "dpad-ab", hint: "Run: ◀ ▶ · Jump: A / Space / ▲ (hold for higher) · Glide: hold B in the air (after finding the leaf) · Stomp critters!",
    ticketRate: 0.04,
    create: function (opts) {
      var W = 480, H = 360, T = 24;
      var fx = K.fx(), fl = K.floats(), sh = K.shake(), edge = K.edges(), pz = K.pauseCtl();
      var SONGS = [
        { bpm: 126, vol: 0.75, wave: "square", bass: [48,0,55,0,48,0,55,52, 45,0,52,0,45,0,52,48, 41,0,48,0,41,0,48,45, 43,0,50,0,47,0,50,53], lead: [72,0,76,79,0,76,72,74, 72,0,69,72,0,76,0,0, 69,72,77,0,76,72,69,0, 67,71,74,77,79,77,74,71], drums: "k.h.s.h.k.h.s.hh" },
        { bpm: 110, vol: 0.75, wave: "triangle", bass: [40,0,0,47,0,0,43,0, 38,0,0,45,0,0,41,0, 36,0,0,43,0,0,40,0, 35,0,38,0,41,0,43,0], lead: [64,0,67,0,71,0,67,0, 62,0,65,0,69,0,0,0, 60,0,64,0,67,0,64,0, 59,62,65,67,65,62,59,0], drums: "k...h...s...h..." },
        { bpm: 132, vol: 0.75, wave: "square", bass: [50,0,50,57,0,50,0,53, 48,0,48,55,0,48,0,52, 46,0,46,53,0,46,0,50, 45,0,48,52,53,52,48,45], lead: [74,77,81,0,77,74,77,81, 72,76,79,0,76,72,76,79, 70,74,77,0,74,70,74,77, 69,72,76,77,81,79,77,76], drums: "k.hhs.h.k.hhs.hh" },
        { bpm: 104, vol: 0.8, wave: "sawtooth", bassWave: "triangle", bass: [38,0,38,0,45,0,38,0, 36,0,36,0,43,0,36,0, 34,0,34,0,41,0,34,0, 33,0,36,0,40,0,41,0], lead: [62,0,65,0,69,0,68,0, 60,0,63,0,67,0,0,0, 58,0,62,0,65,0,64,0, 57,60,64,65,64,60,57,0], drums: "k..k..s...k.k.s." },
        { bpm: 120, vol: 0.8, wave: "sawtooth", bass: [40,40,0,40,43,0,40,0, 39,39,0,39,42,0,39,0, 37,37,0,37,40,0,37,0, 36,0,39,0,42,0,43,44], lead: [76,0,75,76,79,0,75,0, 75,0,74,75,78,0,74,0, 73,0,72,73,76,0,72,0, 72,75,78,79,78,75,72,0], drums: "k.h.s.h.k.hhs.hh" }
      ];
      var music = K.music(SONGS[0]);
      var THEMES = [
        { name: "SUNNY MEADOW", sky: ["#5cc8ff", "#bfeeff", "#e8fbff"], far: "#7fb8e6", mid: "#5aa36a", ground: "#7a4a26", top: "#5fc24a", accent: "#fff27a" },
        { name: "GLOWWORM CAVES", sky: ["#0b0820", "#171038", "#221650"], far: "#2a2058", mid: "#342868", ground: "#3a3050", top: "#5a4f80", accent: "#7dfff0" },
        { name: "WHISPER CANOPY", sky: ["#ffb36b", "#ffd9a0", "#fff1cf"], far: "#6aa86a", mid: "#3f7f45", ground: "#6a4424", top: "#4fae3e", accent: "#ffcf56" },
        { name: "SUNKEN RUINS", sky: ["#2a3f6a", "#4a6a9a", "#8fb0d0"], far: "#3d5a80", mid: "#4a6a78", ground: "#4a5568", top: "#6f8a6a", accent: "#bfe8ff" },
        { name: "BRAMBLE KEEP", sky: ["#1a0a2a", "#3a1248", "#6a2050"], far: "#2a1038", mid: "#3a1840", ground: "#2e2030", top: "#5a3a5a", accent: "#ff5c8a" }
      ];

      function makeLevel(n) {
        var rng = K.rng(1000 + n * 97);
        var LW = n === 4 ? 150 : 120 + n * 12;
        var LH = 15;
        var g = [];
        for (var y = 0; y < LH; y++) g.push(new Array(LW).fill("."));
        var groundY = 12;
        var height = new Array(LW).fill(groundY);
        var x = 0;
        for (x = 0; x < 8; x++) height[x] = groundY;
        x = 8;
        var pits = [];
        while (x < LW - 14) {
          var run = 6 + ((rng() * 8) | 0);
          var h = groundY - ((rng() * (n >= 2 ? 3 : 2)) | 0);
          for (var k = 0; k < run && x < LW - 14; k++, x++) height[x] = h;
          if (x < LW - 18 && rng() < 0.5 + n * 0.05) {
            var pw = 2 + ((rng() * (2 + Math.min(1, n))) | 0);
            pits.push([x, pw]);
            for (var pp = 0; pp < pw; pp++, x++) height[x] = 99;
          }
        }
        for (; x < LW; x++) height[x] = groundY;
        for (x = 0; x < LW; x++) {
          if (height[x] === 99) { if (n === 1 || n === 3) g[LH - 1][x] = "~"; continue; }
          for (var y2 = height[x]; y2 < LH; y2++) g[y2][x] = y2 === height[x] ? "#" : "=";
        }
        var ents = [], coins = [], checks = [], shards = [], plats = [], movers = [];
        for (x = 12; x < LW - 12; x += 5 + ((rng() * 5) | 0)) {
          var base = height[x] === 99 ? groundY : height[x];
          var py = base - 3 - ((rng() * 2) | 0);
          var pw2 = 2 + ((rng() * 3) | 0);
          if (py < 2) continue;
          for (var q = 0; q < pw2 && x + q < LW; q++) g[py][x + q] = "-";
          plats.push({ x: x, y: py, w: pw2 });
          if (rng() < 0.8) for (var c = 0; c < pw2; c++) coins.push({ x: (x + c) * T + 12, y: (py - 1) * T + 12, got: false });
          if (rng() < 0.25 && n >= 1) ents.push({ type: "flyer", x: (x + 1) * T, y: (py - 3) * T, t: rng() * 10, base: (py - 3) * T });
        }
        for (x = 10; x < LW - 8; x += 3 + ((rng() * 4) | 0)) {
          if (height[x] === 99) continue;
          if (rng() < 0.5) coins.push({ x: x * T + 12, y: (height[x] - 2) * T + 12, got: false });
          if (rng() < 0.45 && x > 14) ents.push({ type: n >= 3 && rng() < 0.4 ? "spiky" : "walker", x: x * T + 4, y: (height[x] - 1) * T, dir: rng() < 0.5 ? -1 : 1, t: 0 });
          if (n >= 2 && rng() < 0.18 && g[height[x] - 1][x] === ".") g[height[x] - 1][x] = "^";
        }
        pits.forEach(function (pt) {
          if (pt[1] >= 3) movers.push({ x: pt[0] * T, y: (groundY - 1) * T, w: 48, t: rng() * 6, ax: pt[0] * T - 10, bx: (pt[0] + pt[1]) * T - 38 });
        });
        [Math.floor(LW / 3), Math.floor(2 * LW / 3)].forEach(function (cx) {
          while (cx < LW - 2 && height[cx] === 99) cx++;
          checks.push({ x: cx * T + 8, y: (height[cx] - 1) * T, on: false });
        });
        plats.slice().sort(function (a, b) { return a.y - b.y; }).slice(0, 3).forEach(function (pl) { shards.push({ x: (pl.x + pl.w / 2) * T, y: (pl.y - 2) * T, got: false }); });
        while (shards.length < 3) shards.push({ x: (20 + shards.length * 30) * T, y: 5 * T, got: false });
        var leaf = null;
        if (n === 1) { var lp = plats[Math.floor(plats.length / 2)] || { x: 40, y: 7 }; leaf = { x: (lp.x + 1) * T, y: (lp.y - 1.5) * T, got: false }; }
        var goalX = (LW - 4) * T;
        var boss = null;
        if (n === 4) {
          for (var bx = LW - 26; bx < LW; bx++) { height[bx] = groundY; for (var yy = 0; yy < LH; yy++) g[yy][bx] = yy >= groundY ? (yy === groundY ? "#" : "=") : "."; }
          ents = ents.filter(function (e) { return e.x < (LW - 28) * T; });
          boss = { x: (LW - 8) * T, y: (groundY - 3) * T, hp: 6, maxHp: 6, vx: -1, t: 0, hurt: 0, state: "walk", vy: 0, active: false, shootCd: 120 };
        }
        return { g: g, LW: LW, LH: LH, height: height, ents: ents, coins: coins, checks: checks, shards: shards, leaf: leaf, movers: movers, goalX: goalX, boss: boss, groundY: groundY };
      }

      var saved = K.load("bramblewood-run") || {};
      var levelIdx = 0, L = null, theme = THEMES[0];
      var p = { x: 60, y: 100, vx: 0, vy: 0, w: 18, h: 24, onGround: false, face: 1, coyote: 0, jumpBuf: 0, glide: false, anim: 0, inv: 0 };
      var score = 0, coinsGot = 0, shardsGot = 0, lives = 3, over = false, frame = 0, camX = 0;
      var checkpoint = null, state = "intro", stateT = 150, hasLeaf = !!saved.leaf, shots = [], totalShards = 0;
      var levelShards = 0;

      function respawn() {
        var sx = checkpoint ? checkpoint.x : 60;
        var tx = Math.floor(sx / T);
        var gy = L.height[tx] === 99 ? L.groundY : L.height[tx];
        p.x = sx; p.y = gy * T - p.h; p.vx = 0; p.vy = 0; p.inv = 90; p.glide = false;
        camX = clamp(p.x - W * 0.4, 0, L.LW * T - W);
      }
      function loadLevel(n) {
        levelIdx = n; L = makeLevel(n); theme = THEMES[n];
        music = K.music(SONGS[n]);
        checkpoint = null;
        respawn();
        state = "intro"; stateT = 130;
        shots = [];
      }
      loadLevel(0);

      function tile(tx, ty) {
        if (tx < 0 || tx >= L.LW) return "#";
        if (ty < 0 || ty >= L.LH) return ".";
        return L.g[ty][tx];
      }
      function solid(ch) { return ch === "#" || ch === "="; }
      function rectHitsSolid(x, y, w, h) {
        var x0 = Math.floor(x / T), x1 = Math.floor((x + w - 1) / T), y0 = Math.floor(y / T), y1 = Math.floor((y + h - 1) / T);
        for (var ty = y0; ty <= y1; ty++) for (var tx = x0; tx <= x1; tx++) if (solid(tile(tx, ty))) return true;
        return false;
      }
      function hurt(src) {
        if (p.inv > 0) return;
        lives--; p.inv = 100; sh.hit(6, 14); K.snd.hurt();
        fx.burst(p.x + 9, p.y + 12, ["#ff9f1a", "#fff"], 16, 3);
        p.vy = -5; p.vx = (p.x < src ? -3 : 3);
        if (lives <= 0) { over = true; state = "dead"; K.snd.over(); setTimeout(function () { opts.onGameOver(score, "Pip Ran Out of Energy"); }, 900); }
      }
      function nextLevel() {
        score += 500 + lives * 50;
        if (levelIdx >= 4) {
          over = true; state = "won"; score += totalShards * 100; K.snd.win();
          setTimeout(function () { opts.onGameOver(score, "Bramblewood Saved!"); }, 1600);
          return;
        }
        loadLevel(levelIdx + 1); K.snd.win();
      }

      return {
        dbg: function () { return { p: p, L: L, levelIdx: levelIdx, lives: lives, state: state, camX: camX, over: over, score: score, hasLeaf: hasLeaf }; },
        width: W, height: H,
        onPause: function (on) { pz.host(on); },
        onPointer: function (nx, ny, type) { pz.pointer(nx, ny, type, W, H); },
        update: function (inp) {
          if (pz.paused) return;
          frame++; fx.step(0.15); fl.step();
          if (state === "intro") { stateT--; music.tick(); if (stateT <= 0 || inp.a || inp.right) state = "play"; return; }
          if (over) return;
          music.tick();
          if (state === "clear") { stateT--; if (stateT <= 0) nextLevel(); return; }
          var aP = edge(inp, "a"), upP = edge(inp, "up");
          if (aP || upP) p.jumpBuf = 8;
          if (p.jumpBuf > 0) p.jumpBuf--;
          var wantJump = inp.a || inp.up;
          var ax = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
          p.vx += ax * 0.55;
          if (!ax) p.vx *= p.onGround ? 0.75 : 0.92;
          p.vx = clamp(p.vx, -3.6, 3.6);
          if (ax) p.face = ax;
          if (p.coyote > 0) p.coyote--;
          if (p.jumpBuf > 0 && (p.onGround || p.coyote > 0)) {
            p.vy = -9.2; p.onGround = false; p.coyote = 0; p.jumpBuf = 0; K.snd.jump();
            fx.burst(p.x + 9, p.y + p.h, "#ffffff", 5, 1.5, { life: 12 });
          }
          if (!wantJump && p.vy < -3.5) p.vy = -3.5;
          p.glide = hasLeaf && inp.b && !p.onGround && p.vy > 0;
          p.vy += p.glide ? 0.12 : 0.46;
          if (p.glide) p.vy = Math.min(p.vy, 1.4);
          p.vy = Math.min(p.vy, 11);

          var standing = null;
          L.movers.forEach(function (m) {
            var prev = m.x;
            m.t += 0.02; m.x = m.ax + (Math.sin(m.t * 2) * 0.5 + 0.5) * (m.bx - m.ax);
            m.dx = m.x - prev;
            if (p.vy >= 0 && p.x + p.w > m.x && p.x < m.x + m.w && p.y + p.h >= m.y - 2 && p.y + p.h <= m.y + 8) standing = m;
          });
          if (standing) p.x += standing.dx || 0;

          p.x += p.vx;
          if (rectHitsSolid(p.x, p.y, p.w, p.h)) {
            if (p.vx > 0) p.x = Math.floor((p.x + p.w) / T) * T - p.w - 0.01;
            else if (p.vx < 0) p.x = (Math.floor(p.x / T) + 1) * T + 0.01;
            p.vx = 0;
          }
          if (p.x < 0) p.x = 0;
          var wasAir = !p.onGround;
          p.y += p.vy;
          p.onGround = false;
          if (p.vy >= 0) {
            var feet = p.y + p.h;
            var tyy = Math.floor(feet / T);
            for (var tx = Math.floor(p.x / T); tx <= Math.floor((p.x + p.w - 1) / T); tx++) {
              if (tile(tx, tyy) === "-" && feet - p.vy <= tyy * T + 1) { p.y = tyy * T - p.h; p.vy = 0; p.onGround = true; }
            }
            L.movers.forEach(function (m) {
              if (p.x + p.w > m.x && p.x < m.x + m.w && feet >= m.y && feet - p.vy <= m.y + 6) { p.y = m.y - p.h; p.vy = 0; p.onGround = true; }
            });
          }
          if (!p.onGround && rectHitsSolid(p.x, p.y, p.w, p.h)) {
            if (p.vy > 0) { p.y = Math.floor((p.y + p.h) / T) * T - p.h - 0.01; p.onGround = true; }
            else if (p.vy < 0) { p.y = (Math.floor(p.y / T) + 1) * T + 0.01; }
            p.vy = 0;
          }
          if (p.onGround) { p.coyote = 7; if (wasAir) { K.snd.land(); fx.burst(p.x + 9, p.y + p.h, "rgba(255,255,255,0.8)", 4, 1.2, { life: 10 }); } }
          if (Math.abs(p.vx) > 0.5) p.anim += Math.abs(p.vx) * 0.08;

          var cx0 = Math.floor((p.x + 3) / T), cx1 = Math.floor((p.x + p.w - 3) / T);
          for (var hx = cx0; hx <= cx1; hx++) {
            var fy = Math.floor((p.y + p.h - 2) / T);
            if (tile(hx, fy) === "^") hurt(hx * T);
          }
          if (p.y > L.LH * T + 20) {
            lives--; K.snd.hurt(); sh.hit(5, 12);
            if (lives <= 0) { over = true; state = "dead"; K.snd.over(); setTimeout(function () { opts.onGameOver(score, "Pip Ran Out of Energy"); }, 600); return; }
            respawn();
          }
          if (p.inv > 0) p.inv--;

          L.coins.forEach(function (c) {
            if (!c.got && Math.abs(c.x - (p.x + 9)) < 18 && Math.abs(c.y - (p.y + 12)) < 20) { c.got = true; coinsGot++; score += 10; K.snd.coin(); fx.burst(c.x, c.y, "#ffcf56", 6, 2); }
          });
          L.shards.forEach(function (s) {
            if (!s.got && Math.abs(s.x - (p.x + 9)) < 20 && Math.abs(s.y - (p.y + 12)) < 22) { s.got = true; shardsGot++; totalShards++; score += 150; K.snd.power(); fl.add(s.x, s.y - 12, "STAR SHARD +150", "#7dfff0", 14); fx.ring(s.x, s.y, "#7dfff0", 36); }
          });
          if (L.leaf && !L.leaf.got && Math.abs(L.leaf.x - (p.x + 9)) < 20 && Math.abs(L.leaf.y - (p.y + 12)) < 22) {
            L.leaf.got = true; hasLeaf = true; score += 200; K.snd.power(); fl.add(L.leaf.x, L.leaf.y - 14, "GLIDE LEAF! Hold B in air", "#b8ff7a", 14);
          }
          L.checks.forEach(function (c) {
            if (!c.on && Math.abs(c.x - p.x) < 20 && Math.abs(c.y - (p.y + p.h)) < 40) { c.on = true; checkpoint = { x: c.x }; K.snd.levelup(); fl.add(c.x, c.y - 40, "CHECKPOINT", "#fff27a"); }
          });

          for (var i = L.ents.length - 1; i >= 0; i--) {
            var e = L.ents[i];
            if (e.dead) continue;
            if (e.x < camX - 80 || e.x > camX + W + 80) continue;
            e.t += 0.05;
            if (e.type === "flyer") { e.x += Math.sin(e.t * 0.7) * 1.2; e.y = e.base + Math.sin(e.t * 1.6) * 14; }
            else {
              var nx = e.x + e.dir * (e.type === "spiky" ? 0.7 : 0.9);
              var front = e.dir > 0 ? nx + 18 : nx;
              var ftx = Math.floor(front / T), fty = Math.floor((e.y + 20) / T);
              if (solid(tile(ftx, fty)) || tile(ftx, fty) === "^" || (!solid(tile(ftx, fty + 1)) && tile(ftx, fty + 1) !== "-") || tile(ftx, fty + 1) === "~") e.dir *= -1;
              else e.x = nx;
            }
            var ew = 20, eh = e.type === "flyer" ? 16 : 18;
            if (p.x < e.x + ew && p.x + p.w > e.x && p.y < e.y + eh && p.y + p.h > e.y) {
              if (p.vy > 1 && p.y + p.h - e.y < 14 && e.type !== "spiky") {
                e.dead = true; p.vy = -6.5; score += 50; K.snd.hit();
                fx.burst(e.x + 10, e.y + 8, ["#b07aff", "#fff"], 14, 3); fl.add(e.x + 10, e.y - 6, "+50", "#fff27a");
              } else hurt(e.x);
            }
          }

          var B = L.boss;
          if (B) {
            if (!B.active && p.x > (L.LW - 27) * T) { B.active = true; fl.add(p.x + 120, 90, "THE BRAMBLE KING!", "#ff5c8a", 20); K.snd.boom(); }
            if (B.active && B.hp > 0) {
              B.t++;
              if (B.hurt > 0) B.hurt--;
              var speed = 1.1 + (B.maxHp - B.hp) * 0.18;
              B.x += B.vx > 0 ? speed : -speed;
              var leftEdge = (L.LW - 25) * T, rightEdge = (L.LW - 3) * T;
              if (B.x < leftEdge) B.vx = 1;
              if (B.x + 64 > rightEdge) B.vx = -1;
              if (--B.shootCd <= 0) {
                B.shootCd = Math.max(50, 120 - (B.maxHp - B.hp) * 12);
                var dir = p.x < B.x ? -1 : 1;
                shots.push({ x: B.x + 32, y: B.y + 30, vx: dir * 3, vy: -2, kind: "thorn" });
                if (B.hp <= 3) shots.push({ x: B.x + 32, y: B.y + 10, vx: dir * 2.2, vy: -4.5, kind: "thorn" });
                K.tone(200, 0.15, "sawtooth", 0.05, 120);
              }
              if (B.t % 220 === 110) { B.vy = -8; B.state = "jump"; }
              if (B.state === "jump") {
                B.vy += 0.4; B.y += B.vy;
                var floor = (L.groundY - 3) * T;
                if (B.y >= floor) { B.y = floor; B.state = "walk"; sh.hit(4, 10); for (var s2 = -1; s2 <= 1; s2 += 2) shots.push({ x: B.x + 32, y: B.y + 62, vx: s2 * 2.6, vy: 0, kind: "roll" }); }
              }
              if (p.x < B.x + 60 && p.x + p.w > B.x + 4 && p.y < B.y + 70 && p.y + p.h > B.y + 4) {
                if (p.vy > 1 && p.y + p.h - B.y < 22 && B.hurt <= 0) {
                  B.hp--; B.hurt = 50; p.vy = -8; score += 200; K.snd.hit(); sh.hit(5, 12);
                  fx.burst(p.x + 9, B.y, ["#b8ff7a", "#fff"], 18, 3); fl.add(B.x + 32, B.y - 10, "HIT! " + B.hp + " left", "#fff27a");
                  if (B.hp <= 0) { score += 2000; fx.burst(B.x + 32, B.y + 30, ["#b8ff7a", "#ff5c8a", "#fff"], 60, 5); K.snd.boom(); state = "clear"; stateT = 150; fl.add(B.x + 32, B.y - 20, "BRAMBLE KING DEFEATED!", "#fff27a", 18); }
                } else hurt(B.x + 30);
              }
            }
          }
          for (var q = shots.length - 1; q >= 0; q--) {
            var s = shots[q];
            s.x += s.vx;
            if (s.kind === "thorn") { s.vy += 0.12; s.y += s.vy; }
            if (s.x < camX - 20 || s.x > camX + W + 20 || s.y > H + 40) { shots.splice(q, 1); continue; }
            if (s.kind === "thorn" && rectHitsSolid(s.x - 4, s.y - 4, 8, 8)) { fx.burst(s.x, s.y, "#b8ff7a", 5, 2); shots.splice(q, 1); continue; }
            if (p.x < s.x + 6 && p.x + p.w > s.x - 6 && p.y < s.y + 6 && p.y + p.h > s.y - 6) { shots.splice(q, 1); hurt(s.x); }
          }

          if (!L.boss && p.x + p.w > L.goalX && state === "play") {
            state = "clear"; stateT = 140; score += 300; K.snd.win();
            fx.burst(L.goalX + 10, p.y, ["#fff27a", "#38f2b0", "#ff9f1a"], 40, 4, { grav: 0.05 });
          }
          camX += (clamp(p.x - W * 0.4 + p.face * 30, 0, L.LW * T - W) - camX) * 0.12;
          opts.onHud({ score: score, extra: "Lv " + (levelIdx + 1) + "/5 · ●" + coinsGot + " · ★" + shardsGot + "/3 · ♥" + Math.max(0, lives) });
        },
        draw: function (ctx) {
          ctx.save(); sh.apply(ctx);
          var th = theme;
          K.vgrad(ctx, 0, 0, W, H, [[0, th.sky[0]], [0.6, th.sky[1]], [1, th.sky[2]]]);
          if (levelIdx === 0 || levelIdx === 2) { K.glow(ctx, 400, 60, 60, "rgba(255,240,180,0.6)"); K.circle(ctx, 400, 60, 24, "#fff6c8"); }
          else if (levelIdx === 4) { K.circle(ctx, 390, 64, 26, "#f0d8ff"); K.circle(ctx, 400, 58, 22, th.sky[0]); }
          if (levelIdx === 1) { for (var gw = 0; gw < 30; gw++) { var gxw = ((gw * 83 - camX * 0.2) % W + W) % W; ctx.fillStyle = "rgba(125,255,240," + (0.3 + 0.5 * Math.abs(Math.sin(frame * 0.03 + gw))).toFixed(2) + ")"; ctx.fillRect(gxw, (gw * 37) % 200, 2, 2); } }
          else {
            for (var cl = 0; cl < 5; cl++) {
              var cxp = ((cl * 170 - camX * 0.15 + frame * 0.1) % (W + 120) + W + 120) % (W + 120) - 60;
              ctx.fillStyle = levelIdx === 4 ? "rgba(80,30,80,0.6)" : "rgba(255,255,255,0.75)";
              ctx.beginPath(); ctx.ellipse(cxp, 50 + cl * 18, 34, 12, 0, 0, TAU); ctx.ellipse(cxp + 20, 44 + cl * 18, 22, 12, 0, 0, TAU); ctx.fill();
            }
          }
          ctx.fillStyle = th.far;
          ctx.beginPath();
          if (levelIdx === 1) {
            ctx.moveTo(0, 0);
            for (var hx = 0; hx <= W; hx += 8) { var wx = hx + camX * 0.25; ctx.lineTo(hx, 30 + Math.abs(Math.sin(wx * 0.02)) * 70); }
            ctx.lineTo(W, 0);
          } else {
            ctx.moveTo(0, H);
            for (var hx2 = 0; hx2 <= W; hx2 += 8) { var wx2 = hx2 + camX * 0.25; ctx.lineTo(hx2, 210 + Math.sin(wx2 * 0.008) * 40 + Math.sin(wx2 * 0.021) * 18); }
            ctx.lineTo(W, H);
          }
          ctx.closePath(); ctx.fill();
          for (var tx = -1; tx < 9; tx++) {
            var mx = tx * 90 - ((camX * 0.5) % 90);
            var idx = Math.floor((tx * 90 + camX * 0.5) / 90);
            var base = 300;
            if (levelIdx === 3) {
              ctx.fillStyle = th.mid; ctx.fillRect(mx + 10, base - 70 - (idx % 3) * 14, 18, 90); ctx.fillRect(mx + 50, base - 40, 16, 60);
              ctx.fillStyle = "rgba(0,0,0,0.15)"; ctx.fillRect(mx + 10, base - 70 - (idx % 3) * 14, 5, 90);
            } else if (levelIdx === 1) {
              ctx.fillStyle = th.mid; ctx.beginPath(); ctx.moveTo(mx + 20, 0); ctx.lineTo(mx + 32, 50 + (idx % 4) * 16); ctx.lineTo(mx + 44, 0); ctx.fill();
              ctx.beginPath(); ctx.moveTo(mx + 10, H); ctx.lineTo(mx + 26, H - 60 - (idx % 3) * 20); ctx.lineTo(mx + 40, H); ctx.fill();
            } else {
              var th2 = 70 + (idx % 3) * 18;
              ctx.fillStyle = "#5a3a22"; ctx.fillRect(mx + 36, base - th2 + 20, 10, th2);
              K.circle(ctx, mx + 41, base - th2 + 10, 30 + (idx % 2) * 6, th.mid);
              K.circle(ctx, mx + 24, base - th2 + 24, 20, th.mid); K.circle(ctx, mx + 58, base - th2 + 22, 22, th.mid);
              K.circle(ctx, mx + 32, base - th2 + 2, 12, "rgba(255,255,255,0.10)");
            }
          }

          ctx.save();
          ctx.translate(-Math.round(camX), 0);
          var x0 = Math.floor(camX / T), x1 = Math.ceil((camX + W) / T);
          for (var ty = 0; ty < L.LH; ty++) for (var tx2 = x0; tx2 <= x1; tx2++) {
            var ch = tile(tx2, ty), X = tx2 * T, Y = ty * T;
            if (ch === "#") {
              ctx.fillStyle = th.ground; ctx.fillRect(X, Y, T, T);
              ctx.fillStyle = th.top; ctx.fillRect(X, Y, T, 7);
              ctx.fillStyle = "rgba(255,255,255,0.18)"; ctx.fillRect(X, Y, T, 2);
              if (levelIdx === 0 || levelIdx === 2) { ctx.fillStyle = th.top; for (var bld = 0; bld < 3; bld++) ctx.fillRect(X + 3 + bld * 8, Y + 6, 3, 4); }
              ctx.fillStyle = "rgba(0,0,0,0.12)"; if ((tx2 * 7 + ty * 3) % 3 === 0) ctx.fillRect(X + 6, Y + 13, 5, 3);
            } else if (ch === "=") {
              ctx.fillStyle = th.ground; ctx.fillRect(X, Y, T, T);
              ctx.fillStyle = "rgba(0,0,0,0.15)"; if ((tx2 + ty) % 2) ctx.fillRect(X + 4, Y + 6, 8, 5); else ctx.fillRect(X + 12, Y + 14, 7, 4);
            } else if (ch === "-") {
              ctx.fillStyle = "#8a5a30"; K.rr(ctx, X, Y, T, 9, 3); ctx.fill();
              ctx.fillStyle = th.top; K.rr(ctx, X, Y, T, 5, 2); ctx.fill();
            } else if (ch === "^") {
              ctx.fillStyle = "#d8d8e8";
              for (var sp = 0; sp < 3; sp++) { ctx.beginPath(); ctx.moveTo(X + sp * 8, Y + T); ctx.lineTo(X + sp * 8 + 4, Y + 6); ctx.lineTo(X + sp * 8 + 8, Y + T); ctx.fill(); }
              ctx.fillStyle = "#9a9ab0"; ctx.fillRect(X, Y + T - 3, T, 3);
            } else if (ch === "~") {
              ctx.fillStyle = "rgba(60,140,230,0.75)"; ctx.fillRect(X, Y + 4, T, T - 4);
              ctx.fillStyle = "rgba(190,230,255,0.8)"; ctx.fillRect(X, Y + 4 + Math.sin(frame * 0.08 + tx2) * 2, T, 2);
            }
          }
          L.movers.forEach(function (m) {
            ctx.fillStyle = "#6a4424"; K.rr(ctx, m.x, m.y, m.w, 12, 4); ctx.fill();
            ctx.fillStyle = th.top; K.rr(ctx, m.x, m.y, m.w, 5, 2); ctx.fill();
          });
          L.coins.forEach(function (c) {
            if (c.got || c.x < camX - 20 || c.x > camX + W + 20) return;
            var w = Math.abs(Math.cos(frame * 0.08 + c.x)) * 6 + 1;
            ctx.fillStyle = "#c8901a"; ctx.beginPath(); ctx.ellipse(c.x + 1, c.y + 1, w, 7, 0, 0, TAU); ctx.fill();
            ctx.fillStyle = "#ffcf56"; ctx.beginPath(); ctx.ellipse(c.x, c.y, w, 7, 0, 0, TAU); ctx.fill();
            ctx.fillStyle = "#fff3b0"; ctx.fillRect(c.x - 1, c.y - 4, 1.5, 5);
          });
          L.shards.forEach(function (s) {
            if (s.got || s.x < camX - 20 || s.x > camX + W + 20) return;
            var bob = Math.sin(frame * 0.06 + s.x) * 3;
            K.glow(ctx, s.x, s.y + bob, 20, "rgba(125,255,240,0.55)");
            ctx.fillStyle = "#7dfff0"; ctx.beginPath(); ctx.moveTo(s.x, s.y - 10 + bob); ctx.lineTo(s.x + 7, s.y + bob); ctx.lineTo(s.x, s.y + 10 + bob); ctx.lineTo(s.x - 7, s.y + bob); ctx.closePath(); ctx.fill();
            ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(s.x, s.y - 10 + bob); ctx.lineTo(s.x + 3, s.y + bob); ctx.lineTo(s.x, s.y + bob); ctx.fill();
          });
          if (L.leaf && !L.leaf.got) {
            var lb = Math.sin(frame * 0.07) * 3;
            K.glow(ctx, L.leaf.x, L.leaf.y + lb, 22, "rgba(184,255,122,0.55)");
            ctx.fillStyle = "#7ed957"; ctx.beginPath(); ctx.ellipse(L.leaf.x, L.leaf.y + lb, 11, 6, -0.5 + Math.sin(frame * 0.05) * 0.2, 0, TAU); ctx.fill();
            ctx.strokeStyle = "#3f8f2a"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(L.leaf.x - 9, L.leaf.y + 5 + lb); ctx.lineTo(L.leaf.x + 9, L.leaf.y - 5 + lb); ctx.stroke();
          }
          L.checks.forEach(function (c) {
            ctx.fillStyle = "#ddd"; ctx.fillRect(c.x, c.y - 44, 3, 44);
            ctx.fillStyle = c.on ? "#38f2b0" : "#ff5c8a";
            var wv = Math.sin(frame * 0.12) * 2;
            ctx.beginPath(); ctx.moveTo(c.x + 3, c.y - 44); ctx.lineTo(c.x + 24, c.y - 37 + wv); ctx.lineTo(c.x + 3, c.y - 30); ctx.fill();
          });
          if (!L.boss) {
            var gx = L.goalX, gtx = Math.floor(gx / T), gy = (L.height[gtx] === 99 ? L.groundY : L.height[gtx]) * T;
            ctx.fillStyle = "#6a4424"; ctx.fillRect(gx + 8, gy - 60, 5, 60);
            K.glow(ctx, gx + 10, gy - 66, 26 + Math.sin(frame * 0.1) * 4, "rgba(255,220,120,0.7)");
            ctx.fillStyle = "#ffcf56"; K.rr(ctx, gx + 2, gy - 76, 17, 20, 4); ctx.fill();
            ctx.fillStyle = "#fff6c8"; ctx.fillRect(gx + 7, gy - 71, 7, 10);
          }
          L.ents.forEach(function (e) {
            if (e.dead || e.x < camX - 40 || e.x > camX + W + 40) return;
            if (e.type === "flyer") {
              var flap = Math.sin(frame * 0.4) * 6;
              ctx.fillStyle = "#c79bff"; ctx.beginPath(); ctx.ellipse(e.x + 3, e.y + 8 - flap * 0.3, 9, 4, -0.4, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(e.x + 17, e.y + 8 - flap * 0.3, 9, 4, 0.4, 0, TAU); ctx.fill();
              K.circle(ctx, e.x + 10, e.y + 9, 7, "#7a4fd0");
              K.circle(ctx, e.x + 7.5, e.y + 7, 2, "#fff"); K.circle(ctx, e.x + 12.5, e.y + 7, 2, "#fff");
              K.circle(ctx, e.x + 8, e.y + 7.5, 1, "#222"); K.circle(ctx, e.x + 13, e.y + 7.5, 1, "#222");
            } else {
              var wob = Math.sin(e.t * 4) * 1.5;
              ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.beginPath(); ctx.ellipse(e.x + 10, e.y + 19, 10, 3, 0, 0, TAU); ctx.fill();
              var col = e.type === "spiky" ? "#6a8f3a" : "#9b6bd6";
              ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(e.x + 10, e.y + 11 + wob * 0.3, 11, 8, 0, Math.PI, TAU); ctx.rect(e.x - 1, e.y + 11, 22, 7); ctx.fill();
              if (e.type === "spiky") { ctx.fillStyle = "#e8e8d0"; for (var s3 = 0; s3 < 3; s3++) { ctx.beginPath(); ctx.moveTo(e.x + 2 + s3 * 6, e.y + 6); ctx.lineTo(e.x + 5 + s3 * 6, e.y - 3); ctx.lineTo(e.x + 8 + s3 * 6, e.y + 6); ctx.fill(); } }
              else { ctx.fillStyle = "#7a4fd0"; ctx.beginPath(); ctx.ellipse(e.x + 10, e.y + 3, 9, 4, 0, Math.PI, TAU); ctx.fill(); }
              K.circle(ctx, e.x + 6 + e.dir * 2, e.y + 11, 2.2, "#fff"); K.circle(ctx, e.x + 14 + e.dir * 2, e.y + 11, 2.2, "#fff");
              K.circle(ctx, e.x + 6 + e.dir * 3, e.y + 11, 1.1, "#222"); K.circle(ctx, e.x + 14 + e.dir * 3, e.y + 11, 1.1, "#222");
              ctx.fillStyle = "#4a2a70"; ctx.fillRect(e.x + 2, e.y + 17, 5, 2); ctx.fillRect(e.x + 13, e.y + 17, 5, 2);
            }
          });
          var B = L.boss;
          if (B && B.hp > 0) {
            ctx.save(); ctx.translate(B.x, B.y);
            ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.beginPath(); ctx.ellipse(32, 72, 34, 6, 0, 0, TAU); ctx.fill();
            ctx.fillStyle = B.hurt > 0 && (frame >> 2) % 2 ? "#ffffff" : "#3f6b2a";
            ctx.beginPath(); ctx.ellipse(32, 40, 30, 32, 0, 0, TAU); ctx.fill();
            ctx.strokeStyle = "#2a4a1a"; ctx.lineWidth = 3;
            for (var t3 = 0; t3 < 10; t3++) { var a3 = t3 / 10 * TAU + frame * 0.005; ctx.beginPath(); ctx.moveTo(32 + Math.cos(a3) * 26, 40 + Math.sin(a3) * 28); ctx.lineTo(32 + Math.cos(a3) * 40, 40 + Math.sin(a3) * 42); ctx.stroke(); }
            ctx.fillStyle = "#ffcf56"; ctx.beginPath(); ctx.moveTo(14, 14); ctx.lineTo(18, 0); ctx.lineTo(26, 10); ctx.lineTo(32, -4); ctx.lineTo(38, 10); ctx.lineTo(46, 0); ctx.lineTo(50, 14); ctx.closePath(); ctx.fill();
            K.circle(ctx, 22, 36, 6, "#fff27a"); K.circle(ctx, 42, 36, 6, "#fff27a");
            K.circle(ctx, 22 + (p.x < B.x ? -2 : 2), 37, 3, "#b0203a"); K.circle(ctx, 42 + (p.x < B.x ? -2 : 2), 37, 3, "#b0203a");
            ctx.strokeStyle = "#1a2a10"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(20, 54); ctx.quadraticCurveTo(32, 48, 44, 54); ctx.stroke();
            ctx.fillStyle = "#2a4a1a"; ctx.fillRect(12, 66, 16, 7); ctx.fillRect(36, 66, 16, 7);
            ctx.restore();
            if (B.active) {
              ctx.fillStyle = "rgba(0,0,0,0.55)"; K.rr(ctx, camX + W / 2 - 80, 40, 160, 12, 6); ctx.fill();
              ctx.fillStyle = "#b8ff7a"; K.rr(ctx, camX + W / 2 - 80, 40, Math.max(4, 160 * B.hp / B.maxHp), 12, 6); ctx.fill();
              K.text(ctx, "BRAMBLE KING", camX + W / 2, 36, 11, "#fff");
            }
          }
          shots.forEach(function (s) {
            ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(frame * 0.2);
            ctx.fillStyle = "#8fbf4a"; ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(6, 5); ctx.lineTo(-6, 5); ctx.fill();
            ctx.restore();
          });

          if (!(p.inv > 0 && (frame >> 2) % 2 === 0 && lives > 0) || state === "intro") {
            ctx.save(); ctx.translate(p.x + 9, p.y + p.h); ctx.scale(p.face, 1);
            var run = p.onGround && Math.abs(p.vx) > 0.4 ? Math.sin(p.anim * 2) : 0;
            ctx.fillStyle = "#e07a2a"; ctx.beginPath(); ctx.ellipse(-12, -9 + run, 8, 4, -0.4, 0, TAU); ctx.fill();
            ctx.fillStyle = "#fff1d6"; ctx.beginPath(); ctx.ellipse(-17, -11 + run, 3.5, 2.5, -0.4, 0, TAU); ctx.fill();
            ctx.fillStyle = "#b85a1a"; ctx.fillRect(-6, -4 + run * 1.5, 4, 4 - run * 1.5); ctx.fillRect(3, -4 - run * 1.5, 4, 4 + run * 1.5);
            ctx.fillStyle = "#f08a30"; K.rr(ctx, -8, -16, 16, 13, 5); ctx.fill();
            ctx.fillStyle = "#fff1d6"; ctx.beginPath(); ctx.ellipse(1, -9, 4.5, 5, 0, 0, TAU); ctx.fill();
            ctx.fillStyle = "#38c2b0"; ctx.fillRect(-8, -17, 16, 3);
            ctx.fillRect(-11, -16, 4, 7 + Math.sin(frame * 0.2) * 1.5);
            ctx.fillStyle = "#f08a30"; ctx.beginPath(); ctx.arc(2, -22, 8, 0, TAU); ctx.fill();
            ctx.beginPath(); ctx.moveTo(-5, -27); ctx.lineTo(-4, -35); ctx.lineTo(1, -28); ctx.fill();
            ctx.beginPath(); ctx.moveTo(5, -28); ctx.lineTo(9, -35); ctx.lineTo(9, -26); ctx.fill();
            ctx.fillStyle = "#fff1d6"; ctx.beginPath(); ctx.ellipse(6, -19, 5, 3.5, 0, 0, TAU); ctx.fill();
            K.circle(ctx, 10, -20, 1.5, "#2a1a10");
            K.circle(ctx, 4, -23, 1.8, "#2a1a10"); K.circle(ctx, 4.5, -23.6, 0.6, "#fff");
            var lx = 11, ly = -10 + Math.sin(frame * 0.15);
            K.glow(ctx, lx, ly, 16, "rgba(255,210,100,0.55)");
            ctx.fillStyle = "#ffcf56"; K.rr(ctx, lx - 3, ly - 4, 6, 8, 2); ctx.fill();
            ctx.strokeStyle = "#6a4424"; ctx.lineWidth = 1; ctx.strokeRect(lx - 3, ly - 4, 6, 8);
            if (p.glide) {
              ctx.fillStyle = "#7ed957"; ctx.beginPath(); ctx.ellipse(0, -40, 18, 6, Math.sin(frame * 0.2) * 0.1, 0, TAU); ctx.fill();
              ctx.strokeStyle = "#3f8f2a"; ctx.beginPath(); ctx.moveTo(-6, -30); ctx.lineTo(-12, -38); ctx.moveTo(6, -30); ctx.lineTo(12, -38); ctx.stroke();
            }
            ctx.restore();
          }
          fx.draw(ctx); fl.draw(ctx);
          ctx.restore();

          for (var h4 = 0; h4 < 3; h4++) K.text(ctx, "♥", 16 + h4 * 18, 24, 17, h4 < lives ? "#ff5c8a" : "rgba(0,0,0,0.3)", "left");
          K.text(ctx, "● " + coinsGot, 76, 23, 13, "#fff27a", "left");
          K.text(ctx, "★ " + shardsGot + "/3", 120, 23, 13, "#7dfff0", "left");
          var prog = clamp(p.x / (L.LW * T), 0, 1);
          ctx.fillStyle = "rgba(0,0,0,0.35)"; K.rr(ctx, W / 2 - 60, 12, 120, 8, 4); ctx.fill();
          ctx.fillStyle = th.accent; K.rr(ctx, W / 2 - 60, 12, Math.max(4, 120 * prog), 8, 4); ctx.fill();
          K.text(ctx, "LV " + (levelIdx + 1), W / 2, 32, 10, "#fff");

          if (state === "intro") {
            ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.fillRect(0, H / 2 - 44, W, 88);
            K.text(ctx, "LEVEL " + (levelIdx + 1) + " · " + theme.name, W / 2, H / 2 - 4, 24, "#fff27a");
            K.text(ctx, levelIdx === 4 ? "Defeat the Bramble King!" : "Reach the lantern · find 3 star shards", W / 2, H / 2 + 24, 13, "#fff");
          }
          if (state === "clear") {
            ctx.fillStyle = "rgba(0,0,0,0.4)"; ctx.fillRect(0, H / 2 - 36, W, 72);
            K.text(ctx, levelIdx >= 4 ? "BRAMBLEWOOD SAVED!" : "LEVEL CLEAR!", W / 2, H / 2 + 8, 28, "#fff27a");
          }
          K.scan(ctx, W, H);
          ctx.restore();
          pz.draw(ctx, W, H);
        }
      };
    }
  });
  G.plusFlagA = true;
})();
