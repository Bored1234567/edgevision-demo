/* EdgeVision Arcade — v49 flagship games (part B): Emberdeep Delve. Original. */
(function () {
  "use strict";
  var G = window.EV_ARCADE_GAMES;
  if (!G || !G.plusKit || G.plusFlagB) return;
  var K = G.plusKit;
  var clamp = K.clamp, TAU = K.TAU;

  // =====================================================================
  // EMBERDEEP DELVE — top-down dungeon crawler. 5 floors of connected rooms,
  // keys and locked doors, treasure, shrines with upgrades, potions, three
  // enemy types, a mini-boss on floor 3 and the Ember Wyrm on floor 5.
  // =====================================================================
  K.add({
    id: "emberdeep-delve", title: "Emberdeep Delve", floor: "00s", category: "action", twoPlayer: false,
    icon: "🗝️", color: "#ff7f32", marquee: "linear-gradient(135deg,#ff7f32,#a270ff)",
    controls: "dpad-ab", hint: "Move: Arrows/WASD or D-pad · Swing sword: A / Space · Dash: B / X · Find keys, shrines and beat the bosses!",
    ticketRate: 0.035,
    create: function (opts) {
      var W = 480, H = 360, T = 24, COLS = 20, ROWS = 13, OY = 36;
      var rng = K.rng(opts.seed || 7);
      var fx = K.fx(), fl = K.floats(), sh = K.shake(), edge = K.edges(), pz = K.pauseCtl();
      var SONG = { bpm: 112, vol: 0.75, wave: "triangle", bassWave: "sawtooth", bass: [38,0,38,0,45,0,38,0, 36,0,36,0,43,0,36,0, 34,0,34,0,41,0,34,0, 33,0,36,0,40,0,43,0], lead: [62,0,65,69,0,65,62,0, 60,0,63,67,0,63,60,0, 58,0,62,65,0,69,65,62, 57,60,64,65,69,65,64,60], drums: "k...h.s...k.h.s." };
      var BOSS_SONG = { bpm: 140, vol: 0.8, wave: "sawtooth", bassWave: "sawtooth", bass: [33,33,45,33,33,33,45,40, 32,32,44,32,32,32,44,39, 31,31,43,31,31,31,43,38, 30,30,42,30,37,37,40,41], lead: [69,0,68,69,72,0,68,0, 68,0,67,68,71,0,67,0, 67,0,66,67,70,0,66,0, 66,69,72,73,72,69,66,0], drums: "k.h.s.h.k.hhs.h." };
      var music = K.music(SONG);
      var FLOORS = 5;
      var floor = 1, score = 0, over = false, frame = 0, state = "intro", stateT = 140;
      var rooms = {}, cur = null, keys = 0, gems = 0;
      var p = { x: 0, y: 0, hp: 6, maxHp: 6, face: "down", atk: 0, atkCd: 0, dash: 0, dashCd: 0, inv: 0, potions: 1, dmg: 1, speed: 2.3, anim: 0, vx: 0, vy: 0 };
      var upgradeChoices = null, upgSel = 0, banner = "", bossRef = null;

      // ---------- dungeon generation ----------
      function genFloor(f) {
        rooms = {};
        var count = 6 + f;
        var list = [{ x: 0, y: 0 }];
        rooms["0,0"] = { x: 0, y: 0, type: "start" };
        var guard = 0;
        while (list.length < count && guard++ < 500) {
          var b = list[(rng() * list.length) | 0];
          var d = [["n", 0, -1], ["s", 0, 1], ["e", 1, 0], ["w", -1, 0]][(rng() * 4) | 0];
          var nx = b.x + d[1], ny = b.y + d[2];
          if (rooms[nx + "," + ny]) continue;
          rooms[nx + "," + ny] = { x: nx, y: ny, type: "normal" };
          list.push({ x: nx, y: ny });
        }
        // farthest room = exit/boss, farthest from there = key room
        function dist(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }
        var far = list[0]; list.forEach(function (r) { if (dist(r, { x: 0, y: 0 }) > dist(far, { x: 0, y: 0 })) far = r; });
        var keyRoom = list[0], best = -1;
        list.forEach(function (r) { if ((r.x || r.y) && dist(r, far) > best && !(r.x === far.x && r.y === far.y)) { best = dist(r, far); keyRoom = r; } });
        list.forEach(function (r) { var R = rooms[r.x + "," + r.y]; R.type = "normal"; });
        rooms["0,0"].type = "start";
        rooms[far.x + "," + far.y].type = (f === FLOORS) ? "boss" : "exit";
        if (f === 3) rooms[far.x + "," + far.y].type = "miniboss";
        rooms[keyRoom.x + "," + keyRoom.y].type = "key";
        var others = list.filter(function (r) { var t = rooms[r.x + "," + r.y].type; return t === "normal"; });
        if (others.length) { var s = others.splice((rng() * others.length) | 0, 1)[0]; rooms[s.x + "," + s.y].type = "shrine"; }
        if (others.length && rng() < 0.9) { var t2 = others.splice((rng() * others.length) | 0, 1)[0]; rooms[t2.x + "," + t2.y].type = "treasure"; }
        list.forEach(function (r) { buildRoom(rooms[r.x + "," + r.y], f); });
      }
      function buildRoom(R, f) {
        var g = [];
        for (var y = 0; y < ROWS; y++) { g.push([]); for (var x = 0; x < COLS; x++) g[y].push((x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1) ? 1 : 0); }
        R.doors = {};
        [["n", 0, -1], ["s", 0, 1], ["e", 1, 0], ["w", -1, 0]].forEach(function (d) {
          if (!rooms[(R.x + d[1]) + "," + (R.y + d[2])]) return;
          var locked = false;
          R.doors[d[0]] = { locked: locked, open: true };
          if (d[0] === "n") { g[0][9] = 2; g[0][10] = 2; }
          if (d[0] === "s") { g[ROWS - 1][9] = 2; g[ROWS - 1][10] = 2; }
          if (d[0] === "w") { g[6][0] = 2; g[7][0] = 2; }
          if (d[0] === "e") { g[6][COLS - 1] = 2; g[7][COLS - 1] = 2; }
        });
        // obstacles
        if (R.type === "normal" || R.type === "key") {
          var style = (rng() * 4) | 0;
          if (style === 0) { [[5, 4], [14, 4], [5, 9], [14, 9]].forEach(function (c) { g[c[1]][c[0]] = 3; g[c[1]][c[0] + 1] = 3; }); }
          if (style === 1) { for (var yy = 4; yy <= 8; yy++) { g[yy][6] = 1; g[yy][13] = 1; } }
          if (style === 2) { [[9, 3], [10, 3], [9, 9], [10, 9]].forEach(function (c) { g[c[1]][c[0]] = 3; }); [[4, 6], [15, 6]].forEach(function (c) { g[c[1]][c[0]] = 1; }); }
          if (style === 3 && f >= 2) { for (var xx = 7; xx <= 12; xx++) if (xx !== 9 && xx !== 10) { g[6][xx] = 4; } }
        }
        R.g = g;
        R.enemies = []; R.items = []; R.cleared = R.type === "start" || R.type === "shrine" || R.type === "treasure";
        R.visited = false; R.projectiles = [];
        if (R.type === "key") R.items.push({ type: "key", x: 10 * T, y: OY + 6.5 * T });
        if (R.type === "treasure") { R.items.push({ type: "chest", x: 10 * T, y: OY + 6 * T, open: false }); }
        if (R.type === "shrine") R.items.push({ type: "shrine", x: 10 * T, y: OY + 6 * T, used: false });
        if (R.type === "exit" || R.type === "miniboss" || R.type === "boss") {
          // door to next floor is locked; spawns when cleared
          R.items.push({ type: "stairs", x: 10 * T, y: OY + 3.5 * T, locked: true, hidden: true });
        }
        if (R.type === "normal") {
          var n = 2 + Math.min(3, f) + ((rng() * 2) | 0);
          for (var i = 0; i < n; i++) {
            var ex, ey, tries = 0;
            do { ex = 2 + ((rng() * (COLS - 4)) | 0); ey = 2 + ((rng() * (ROWS - 4)) | 0); tries++; } while ((g[ey][ex] !== 0 || (Math.abs(ex - 10) < 3 && Math.abs(ey - 6) < 3)) && tries < 50);
            var kind = rng() < 0.55 ? "slime" : (f >= 2 && rng() < 0.5 ? "bat" : (f >= 3 && rng() < 0.6 ? "caster" : "slime"));
            R.enemies.push(mkEnemy(kind, ex * T + 12, OY + ey * T + 12));
          }
        }
        if (R.type === "key") {
          for (var k2 = 0; k2 < 2 + Math.min(2, f); k2++) R.enemies.push(mkEnemy(k2 % 2 && f >= 2 ? "bat" : "slime", (5 + k2 * 3) * T, OY + (k2 % 2 ? 9 : 3) * T));
        }
        if (R.type === "miniboss") R.enemies.push(mkEnemy("brute", 10 * T, OY + 4 * T));
        if (R.type === "boss") R.enemies.push(mkEnemy("wyrm", 10 * T, OY + 4 * T));
      }
      function mkEnemy(kind, x, y) {
        var hp = { slime: 2, bat: 1, caster: 2, brute: 14, wyrm: 26 }[kind] + (kind === "slime" || kind === "bat" || kind === "caster" ? Math.floor(floor / 3) : 0);
        return { kind: kind, x: x, y: y, hp: hp, maxHp: hp, t: rng() * 100, hurt: 0, cd: 60 + rng() * 60, kx: 0, ky: 0, dir: rng() * TAU, state: "idle", phase: 1 };
      }
      genFloor(1);
      function enter(R, fromDir) {
        cur = R; R.visited = true;
        if (fromDir === "n") { p.x = 10 * T; p.y = OY + (ROWS - 2) * T + 4; }
        else if (fromDir === "s") { p.x = 10 * T; p.y = OY + T + 16; }
        else if (fromDir === "e") { p.x = T + 16; p.y = OY + 7 * T; }
        else if (fromDir === "w") { p.x = (COLS - 1) * T - 16; p.y = OY + 7 * T; }
        else { p.x = 10 * T; p.y = OY + 7 * T; }
        R.projectiles = [];
        music = K.music((R.type === "boss" || R.type === "miniboss") ? BOSS_SONG : SONG);
        if (R.type === "boss" && !R.cleared) { banner = "THE EMBER WYRM"; stateT = 100; }
        if (R.type === "miniboss" && !R.cleared) { banner = "STONE BRUTE"; stateT = 100; }
      }
      enter(rooms["0,0"]);

      function tileAt(x, y) {
        var tx = Math.floor(x / T), ty = Math.floor((y - OY) / T);
        if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return 1;
        return cur.g[ty][tx];
      }
      function blocked(x, y, r) {
        var pts = [[x - r, y - r], [x + r, y - r], [x - r, y + r], [x + r, y + r]];
        for (var i = 0; i < 4; i++) { var t = tileAt(pts[i][0], pts[i][1]); if (t === 1 || t === 3 || t === 5) return true; }
        return false;
      }
      function moveEnt(e, dx, dy, r) {
        if (!blocked(e.x + dx, e.y, r)) e.x += dx;
        if (!blocked(e.x, e.y + dy, r)) e.y += dy;
      }
      function hurtPlayer(dmg, sx, sy) {
        if (p.inv > 0 || p.dash > 0 || over) return;
        p.hp -= dmg; p.inv = 60; sh.hit(5, 12); K.snd.hurt();
        var a = Math.atan2(p.y - sy, p.x - sx);
        p.vx = Math.cos(a) * 5; p.vy = Math.sin(a) * 5;
        fx.burst(p.x, p.y, ["#ff5c8a", "#fff"], 12, 3);
        if (p.hp <= 0) { p.hp = 0; over = true; K.snd.over(); setTimeout(function () { opts.onGameOver(score, "Lost in the Emberdeep · Floor " + floor); }, 900); }
      }
      function killEnemy(e) {
        score += { slime: 20, bat: 25, caster: 40, brute: 400, wyrm: 1500 }[e.kind];
        fx.burst(e.x, e.y, e.kind === "wyrm" ? ["#ff7f32", "#ffcf56", "#fff"] : ["#b07aff", "#fff", "#ff9f1a"], e.kind === "wyrm" ? 60 : 16, 3.5);
        fx.ring(e.x, e.y, "#fff", e.kind === "wyrm" ? 90 : 30);
        K.snd.boom();
        var r = rng();
        if (e.kind === "wyrm" || e.kind === "brute") { cur.items.push({ type: "heart", x: e.x - 16, y: e.y }); cur.items.push({ type: "gem", x: e.x + 16, y: e.y }); }
        else if (r < 0.22) cur.items.push({ type: "heart", x: e.x, y: e.y });
        else if (r < 0.5) cur.items.push({ type: "gem", x: e.x, y: e.y });
        else if (r < 0.56) cur.items.push({ type: "potion", x: e.x, y: e.y });
      }
      function attack() {
        if (p.atkCd > 0) return;
        p.atk = 12; p.atkCd = 20;
        K.noise(0.1, 0.08, 3000, 0, "highpass"); K.tone(600, 0.08, "sawtooth", 0.03, 300);
        var fa = { up: -Math.PI / 2, down: Math.PI / 2, left: Math.PI, right: 0 }[p.face];
        cur.enemies.forEach(function (e) {
          if (e.hp <= 0) return;
          var d = K.dist(p.x, p.y, e.x, e.y);
          var rad = e.kind === "wyrm" ? 34 : e.kind === "brute" ? 26 : 12;
          if (d > 34 + rad) return;
          var a = Math.atan2(e.y - p.y, e.x - p.x);
          var diff = Math.atan2(Math.sin(a - fa), Math.cos(a - fa));
          if (Math.abs(diff) > 1.25 && d > 18) return;
          if (e.hurt > 0) return;
          e.hp -= p.dmg; e.hurt = 14;
          e.kx = Math.cos(a) * 6; e.ky = Math.sin(a) * 6;
          fx.burst(e.x, e.y, ["#fff", "#ffcf56"], 8, 2.5); K.snd.hit();
          if (e.hp <= 0) killEnemy(e);
        });
        // break pots / open chests via sword
        cur.items.forEach(function (it) { if (it.type === "chest" && !it.open && K.dist(p.x, p.y, it.x, it.y) < 40) openChest(it); });
      }
      function openChest(it) {
        it.open = true; K.snd.power();
        var r = rng();
        if (r < 0.4) { p.potions++; fl.add(it.x, it.y - 20, "POTION!", "#ff9ef0"); }
        else { var g = 3 + ((rng() * 4) | 0); gems += g; score += g * 25; fl.add(it.x, it.y - 20, "+" + g + " GEMS", "#7dfff0"); }
        fx.burst(it.x, it.y, ["#ffcf56", "#fff"], 16, 3);
      }
      var UPGRADES = [
        { id: "heart", name: "Ember Heart", desc: "+2 max HP & full heal", apply: function () { p.maxHp += 2; p.hp = p.maxHp; } },
        { id: "blade", name: "Keen Blade", desc: "+1 sword damage", apply: function () { p.dmg += 1; } },
        { id: "boots", name: "Swift Boots", desc: "Move faster", apply: function () { p.speed += 0.45; } },
        { id: "dash", name: "Shadow Dash", desc: "Dash recharges faster", apply: function () { p.dashMax = (p.dashMax || 70) - 20; } },
        { id: "potion", name: "Potion Belt", desc: "+2 potions", apply: function () { p.potions += 2; } }
      ];
      function offerUpgrades() {
        var pool = UPGRADES.slice(), out = [];
        while (out.length < 3 && pool.length) out.push(pool.splice((rng() * pool.length) | 0, 1)[0]);
        upgradeChoices = out; upgSel = 0; state = "upgrade";
      }

      return {
        dbg: function () { return { p: p, rooms: rooms, cur: cur, keys: keys, floor: floor, state: state, over: over, score: score, upgradeChoices: upgradeChoices }; },
        width: W, height: H,
        onPause: function (on) { pz.host(on); },
        onPointer: function (nx, ny, type) {
          if (type === "down" && pz.pointer(nx, ny, type, W, H)) return;
          if (type !== "down") return;
          var x = nx * W, y = ny * H;
          if (state === "upgrade" && upgradeChoices) {
            for (var i = 0; i < 3; i++) { var cx = 30 + i * 145; if (x > cx && x < cx + 130 && y > 110 && y < 260) { upgSel = i; upgradeChoices[i].apply(); upgradeChoices = null; state = "play"; K.snd.power(); } }
            return;
          }
          // tap right side = sword, tap near player = dash
          if (K.dist(x, y, p.x, p.y) < 30) { if (p.dashCd <= 0) { p.dash = 10; p.dashCd = p.dashMax || 70; } }
          else attack();
        },
        update: function (inp) {
          if (pz.paused) return;
          frame++; fx.step(0.08); fl.step();
          if (over) return;
          music.tick();
          if (state === "intro") { stateT--; if (stateT <= 0 || edge(inp, "a") || inp.right || inp.left || inp.down || inp.up) state = "play"; return; }
          if (state === "upgrade") {
            if (edge(inp, "left")) upgSel = (upgSel + 2) % 3;
            if (edge(inp, "right")) upgSel = (upgSel + 1) % 3;
            if (edge(inp, "a") || edge(inp, "b")) { upgradeChoices[upgSel].apply(); upgradeChoices = null; state = "play"; K.snd.power(); }
            return;
          }
          if (state === "descend") {
            stateT--;
            if (stateT <= 0) {
              floor++;
              if (floor > FLOORS) { over = true; score += p.hp * 100; K.snd.win(); opts.onGameOver(score, "The Emberdeep is Free!"); return; }
              keys = 0; genFloor(floor); enter(rooms["0,0"]); state = "intro"; stateT = 120; p.hp = Math.min(p.maxHp, p.hp + 2);
            }
            return;
          }
          if (stateT > 0) stateT--;
          // player
          var ax = (inp.right ? 1 : 0) - (inp.left ? 1 : 0), ay = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
          if (inp.pendingDir) { var pd = inp.pendingDir; inp.pendingDir = null; ax = pd === "left" ? -1 : pd === "right" ? 1 : 0; ay = pd === "up" ? -1 : pd === "down" ? 1 : 0; }
          if (ax && !ay) p.face = ax > 0 ? "right" : "left"; else if (ay && !ax) p.face = ay > 0 ? "down" : "up"; else if (ax && ay) p.face = ax > 0 ? "right" : "left";
          var len = Math.hypot(ax, ay) || 1;
          var sp = p.speed;
          if (edge(inp, "b") && p.dashCd <= 0) { p.dash = 10; p.dashCd = p.dashMax || 70; K.tone(500, 0.1, "sine", 0.05, 1100); }
          if (p.dashCd > 0) p.dashCd--;
          var mvx = ax / len * sp, mvy = ay / len * sp;
          if (p.dash > 0) {
            p.dash--;
            var fa = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[p.face];
            mvx = fa[0] * 6; mvy = fa[1] * 6;
            if (frame % 2 === 0) fx.burst(p.x, p.y + 6, "rgba(180,220,255,0.8)", 2, 0.6, { life: 12 });
          }
          p.vx *= 0.8; p.vy *= 0.8;
          moveEnt(p, mvx + p.vx, mvy + p.vy, 8);
          if (ax || ay) p.anim += 0.2;
          if (edge(inp, "a")) attack();
          if (p.atk > 0) p.atk--;
          if (p.atkCd > 0) p.atkCd--;
          if (p.inv > 0) p.inv--;
          // potion: press down? no spare button. Auto-drink at 1 hp once per potion when hit? Use: potions auto-used when hp hits 0? Simpler: potion used automatically when hp drops to 1.
          if (p.hp === 1 && p.potions > 0 && p.inv > 55) { p.potions--; p.hp = Math.min(p.maxHp, p.hp + 4); fl.add(p.x, p.y - 20, "POTION USED", "#ff9ef0"); K.snd.power(); }

          // doors / room transitions
          var tx = Math.floor(p.x / T), ty = Math.floor((p.y - OY) / T);
          var go = null;
          if (ty <= 0 && (tx === 9 || tx === 10) && cur.doors.n) go = "n";
          if (ty >= ROWS - 1 && (tx === 9 || tx === 10) && cur.doors.s) go = "s";
          if (tx <= 0 && (ty === 6 || ty === 7) && cur.doors.w) go = "w";
          if (tx >= COLS - 1 && (ty === 6 || ty === 7) && cur.doors.e) go = "e";
          if (go) {
            var D = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[go];
            var next = rooms[(cur.x + D[0]) + "," + (cur.y + D[1])];
            var lockedDoor = (next.type === "exit" || next.type === "boss" || next.type === "miniboss") && !next.visited && keys <= 0 && !next.unlocked;
            if (lockedDoor) {
              p.x -= D[0] * 14; p.y -= D[1] * 14;
              if (frame % 30 === 0) fl.add(p.x, p.y - 20, "LOCKED · find the key", "#ffcf56", 12);
              K.tone(160, 0.08, "square", 0.04);
            } else {
              if ((next.type === "exit" || next.type === "boss" || next.type === "miniboss") && !next.unlocked && !next.visited) { keys--; next.unlocked = true; }
              var opp = { n: "s", s: "n", e: "w", w: "e" }[go];
              enter(next, opp); K.snd.step();
            }
          }

          // items
          cur.items.forEach(function (it) {
            var d = K.dist(p.x, p.y, it.x, it.y);
            if (d > 20) return;
            if (it.type === "key") { it.gone = true; keys++; score += 50; K.snd.power(); fl.add(it.x, it.y - 16, "KEY!", "#ffcf56"); }
            if (it.type === "chest" && !it.open && d < 26) openChest(it);
            if (it.type === "gem") { it.gone = true; gems++; score += 25; K.snd.coin(); }
            if (it.type === "heart") { it.gone = true; p.hp = Math.min(p.maxHp, p.hp + 2); K.snd.coin(); fl.add(it.x, it.y - 16, "+2 HP", "#ff5c8a"); }
            if (it.type === "potion") { it.gone = true; p.potions++; K.snd.coin(); fl.add(it.x, it.y - 16, "POTION", "#ff9ef0"); }
            if (it.type === "shrine" && !it.used) { it.used = true; offerUpgrades(); K.snd.levelup(); }
            if (it.type === "stairs" && !it.locked) { state = "descend"; stateT = 80; score += 300; K.snd.win(); }
          });
          cur.items = cur.items.filter(function (it) { return !it.gone; });

          // enemies
          var alive = 0;
          cur.enemies.forEach(function (e) {
            if (e.hp <= 0) return;
            alive++;
            e.t++;
            if (e.hurt > 0) e.hurt--;
            e.kx *= 0.8; e.ky *= 0.8;
            var dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
            var mx = 0, my = 0;
            if (e.kind === "slime") {
              var hop = (e.t % 70);
              if (hop < 30) { mx = dx / d * 1.3; my = dy / d * 1.3; }
            } else if (e.kind === "bat") {
              e.dir += (rng() - 0.5) * 0.3;
              mx = Math.cos(e.dir) * 1.2 + dx / d * 0.9; my = Math.sin(e.dir) * 1.2 + dy / d * 0.9;
            } else if (e.kind === "caster") {
              if (d > 150) { mx = dx / d * 1.0; my = dy / d * 1.0; } else if (d < 90) { mx = -dx / d * 1.0; my = -dy / d * 1.0; }
              if (--e.cd <= 0) { e.cd = 110; cur.projectiles.push({ x: e.x, y: e.y, vx: dx / d * 2.6, vy: dy / d * 2.6, kind: "orb" }); K.tone(700, 0.1, "sine", 0.04, 400); }
            } else if (e.kind === "brute") {
              if (e.state === "charge") {
                mx = Math.cos(e.dir) * 4.2; my = Math.sin(e.dir) * 4.2;
                if (--e.cd <= 0 || blocked(e.x + mx * 3, e.y + my * 3, 18)) { e.state = "idle"; e.cd = 70; sh.hit(5, 10); }
              } else {
                mx = dx / d * 0.8; my = dy / d * 0.8;
                if (--e.cd <= 0) { e.state = "charge"; e.dir = Math.atan2(dy, dx); e.cd = 50; K.tone(120, 0.3, "sawtooth", 0.06, 80); }
              }
            } else if (e.kind === "wyrm") {
              e.phase = e.hp < e.maxHp / 2 ? 2 : 1;
              var spd = e.phase === 2 ? 1.5 : 1.0;
              mx = dx / d * spd; my = dy / d * spd;
              if (d < 50 && e.phase === 2) { mx *= -0.5; my *= -0.5; }
              if (--e.cd <= 0) {
                e.cd = e.phase === 2 ? 70 : 110;
                var base = Math.atan2(dy, dx);
                var n = e.phase === 2 ? 7 : 3;
                for (var k = 0; k < n; k++) { var a = base + (k - (n - 1) / 2) * 0.28; cur.projectiles.push({ x: e.x, y: e.y + 10, vx: Math.cos(a) * 2.8, vy: Math.sin(a) * 2.8, kind: "fire" }); }
                if (e.phase === 2 && rng() < 0.5 && cur.enemies.filter(function (o) { return o.hp > 0; }).length < 5) { cur.enemies.push(mkEnemy("bat", e.x + 40, e.y + 30)); }
                K.tone(180, 0.25, "sawtooth", 0.06, 90);
              }
            }
            moveEnt(e, mx + e.kx, my + e.ky, e.kind === "wyrm" ? 24 : e.kind === "brute" ? 18 : 9);
            var rr = e.kind === "wyrm" ? 30 : e.kind === "brute" ? 22 : 12;
            if (d < rr + 8) hurtPlayer(e.kind === "wyrm" || e.kind === "brute" ? 2 : 1, e.x, e.y);
          });
          cur.enemies = cur.enemies.filter(function (e) { return e.hp > 0; });
          for (var q = cur.projectiles.length - 1; q >= 0; q--) {
            var pr = cur.projectiles[q];
            pr.x += pr.vx; pr.y += pr.vy;
            if (blocked(pr.x, pr.y, 2) || tileAt(pr.x, pr.y) === 1) { fx.burst(pr.x, pr.y, "#ff9f1a", 5, 2); cur.projectiles.splice(q, 1); continue; }
            if (p.atk > 4 && K.dist(pr.x, pr.y, p.x, p.y) < 34) { fx.burst(pr.x, pr.y, "#fff", 6, 2); cur.projectiles.splice(q, 1); score += 5; continue; }
            if (K.dist(pr.x, pr.y, p.x, p.y) < 12) { hurtPlayer(1, pr.x, pr.y); cur.projectiles.splice(q, 1); }
          }
          if (!cur.cleared && cur.enemies.length === 0) {
            cur.cleared = true;
            if (cur.type === "normal" || cur.type === "key") { score += 40; }
            if (cur.type === "exit" || cur.type === "miniboss" || cur.type === "boss") {
              cur.items.forEach(function (it) { if (it.type === "stairs") { it.locked = false; it.hidden = false; } });
              if (cur.type !== "boss") { fl.add(W / 2, 120, "STAIRS OPENED!", "#7dfff0", 16); K.snd.levelup(); }
            }
          }
          if (cur.type === "boss" && cur.cleared && !cur.won) { cur.won = true; }
          var boss = cur.enemies.filter(function (e) { return e.kind === "wyrm" || e.kind === "brute"; })[0] || null;
          bossRef = boss;
          opts.onHud({ score: score, extra: "Floor " + floor + "/" + FLOORS + " · ♥" + p.hp + "/" + p.maxHp + " · 🔑" + keys + " · Gems " + gems });
        },
        draw: function (ctx) {
          ctx.save(); sh.apply(ctx);
          var pal = [
            null,
            { floor: "#5a5078", floor2: "#655a86", wall: "#8a7fb0", wallTop: "#aa9fd0", moss: "#4f8a5a" },
            { floor: "#46606e", floor2: "#4f6c7a", wall: "#6f90a0", wallTop: "#93b4c4", moss: "#3f8a8a" },
            { floor: "#5e4c44", floor2: "#6a564c", wall: "#94786a", wallTop: "#b89884", moss: "#8a6a3a" },
            { floor: "#424a64", floor2: "#4b5470", wall: "#6c789a", wallTop: "#8e9abc", moss: "#3a6a7a" },
            { floor: "#5a3048", floor2: "#663852", wall: "#94485a", wallTop: "#bc6070", moss: "#ff7f32" }
          ][floor];
          ctx.fillStyle = "#0a0712"; ctx.fillRect(0, 0, W, H);
          for (var y = 0; y < ROWS; y++) for (var x = 0; x < COLS; x++) {
            var t = cur.g[y][x], X = x * T, Y = OY + y * T;
            if (t === 1 || t === 5) {
              ctx.fillStyle = pal.wall; ctx.fillRect(X, Y, T, T);
              ctx.fillStyle = pal.wallTop; ctx.fillRect(X, Y, T, 6);
              ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.fillRect(X, Y + T - 4, T, 4);
              ctx.strokeStyle = "rgba(0,0,0,0.25)"; ctx.lineWidth = 1;
              ctx.strokeRect(X + 0.5, Y + 6.5, T - 1, 8); ctx.strokeRect(X + 0.5 + (y % 2 ? 6 : 0), Y + 14.5, T / 2, 6);
              if ((x * 3 + y * 5) % 7 === 0) { ctx.fillStyle = pal.moss; ctx.fillRect(X + 4, Y + 9, 5, 3); }
            } else if (t === 2) {
              // doorway
              var locked = false;
              var side = y === 0 ? "n" : y === ROWS - 1 ? "s" : x === 0 ? "w" : "e";
              var D = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[side];
              var nb = rooms[(cur.x + D[0]) + "," + (cur.y + D[1])];
              if (nb && (nb.type === "exit" || nb.type === "boss" || nb.type === "miniboss") && !nb.visited && !nb.unlocked && keys <= 0) locked = true;
              ctx.fillStyle = "#120c1a"; ctx.fillRect(X, Y, T, T);
              ctx.fillStyle = locked ? "#8a6a2a" : "#3a2a1a";
              if (side === "n" || side === "s") ctx.fillRect(X, Y + 8, T, 8); else ctx.fillRect(X + 8, Y, 8, T);
              if (locked) { ctx.fillStyle = "#ffcf56"; ctx.fillRect(X + T / 2 - 3, Y + T / 2 - 3, 6, 6); }
            } else {
              ctx.fillStyle = (x + y) % 2 ? pal.floor : pal.floor2; ctx.fillRect(X, Y, T, T);
              ctx.strokeStyle = "rgba(0,0,0,0.12)"; ctx.strokeRect(X + 0.5, Y + 0.5, T - 1, T - 1);
              var hsh = (x * 13 + y * 7 + cur.x * 3 + cur.y) % 11;
              if (hsh === 0) { ctx.fillStyle = "rgba(0,0,0,0.18)"; ctx.fillRect(X + 6, Y + 8, 6, 2); }
              if (hsh === 5) { ctx.fillStyle = "rgba(255,255,255,0.05)"; ctx.fillRect(X + 12, Y + 14, 4, 3); }
            }
            if (t === 3) {
              ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.fillRect(X + 3, Y + 5, T - 3, T - 3);
              var pg = ctx.createLinearGradient(X, Y, X, Y + T); pg.addColorStop(0, "#b0a8c8"); pg.addColorStop(1, "#6a6288");
              ctx.fillStyle = pg; K.rr(ctx, X + 3, Y + 2, T - 6, T - 5, 3); ctx.fill();
              ctx.fillStyle = "rgba(255,255,255,0.25)"; ctx.fillRect(X + 6, Y + 4, T - 12, 2);
            }
            if (t === 4) {
              ctx.fillStyle = "rgba(255,110,40,0.25)"; ctx.fillRect(X, Y, T, T);
              for (var s = 0; s < 3; s++) { var fy = Y + T - 4 - ((frame * 0.8 + s * 7 + x * 3) % 14); ctx.fillStyle = s % 2 ? "#ffcf56" : "#ff7f32"; ctx.beginPath(); ctx.moveTo(X + 4 + s * 7, fy + 8); ctx.quadraticCurveTo(X + 7 + s * 7, fy - 2, X + 10 + s * 7, fy + 8); ctx.fill(); }
            }
          }
          // torches on walls
          [[3, 0], [16, 0]].forEach(function (tp, i) {
            var X = tp[0] * T + 12, Y = OY + 14;
            K.glow(ctx, X, Y, 50 + Math.sin(frame * 0.2 + i) * 5, "rgba(255,160,60,0.28)");
            ctx.fillStyle = "#4a3020"; ctx.fillRect(X - 2, Y, 4, 10);
            ctx.fillStyle = (frame >> 2) % 2 ? "#ffcf56" : "#ff9f1a"; ctx.beginPath(); ctx.moveTo(X - 4, Y); ctx.quadraticCurveTo(X, Y - 12 - (frame % 5), X + 4, Y); ctx.fill();
          });

          // items
          cur.items.forEach(function (it) {
            if (it.hidden) return;
            var bob = Math.sin(frame * 0.08) * 2;
            if (it.type === "key") {
              K.glow(ctx, it.x, it.y, 18, "rgba(255,207,86,0.5)");
              ctx.strokeStyle = "#ffcf56"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(it.x - 4, it.y + bob, 4, 0, TAU); ctx.stroke();
              ctx.fillStyle = "#ffcf56"; ctx.fillRect(it.x, it.y - 1.5 + bob, 11, 3); ctx.fillRect(it.x + 7, it.y + bob, 2, 5);
            } else if (it.type === "gem") {
              ctx.fillStyle = "#7dfff0"; ctx.beginPath(); ctx.moveTo(it.x, it.y - 6 + bob); ctx.lineTo(it.x + 5, it.y + bob); ctx.lineTo(it.x, it.y + 6 + bob); ctx.lineTo(it.x - 5, it.y + bob); ctx.fill();
            } else if (it.type === "heart") {
              ctx.fillStyle = "#ff5c8a"; ctx.beginPath(); ctx.moveTo(it.x, it.y + 6 + bob); ctx.bezierCurveTo(it.x - 9, it.y - 1 + bob, it.x - 5, it.y - 8 + bob, it.x, it.y - 3 + bob); ctx.bezierCurveTo(it.x + 5, it.y - 8 + bob, it.x + 9, it.y - 1 + bob, it.x, it.y + 6 + bob); ctx.fill();
            } else if (it.type === "potion") {
              ctx.fillStyle = "#ff9ef0"; K.rr(ctx, it.x - 5, it.y - 4 + bob, 10, 11, 3); ctx.fill(); ctx.fillStyle = "#ddd"; ctx.fillRect(it.x - 2, it.y - 8 + bob, 4, 4);
            } else if (it.type === "chest") {
              ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.fillRect(it.x - 13, it.y + 8, 28, 4);
              ctx.fillStyle = "#8a5a2a"; K.rr(ctx, it.x - 14, it.y - 6, 28, 18, 3); ctx.fill();
              ctx.fillStyle = it.open ? "#3a2410" : "#b07a3a"; K.rr(ctx, it.x - 14, it.y - (it.open ? 16 : 10), 28, 8, 3); ctx.fill();
              ctx.fillStyle = "#ffcf56"; ctx.fillRect(it.x - 3, it.y - 4, 6, 6);
              if (!it.open) K.glow(ctx, it.x, it.y, 24, "rgba(255,207,86,0.18)");
            } else if (it.type === "shrine") {
              K.glow(ctx, it.x, it.y - 6, it.used ? 16 : 40, it.used ? "rgba(150,150,170,0.3)" : "rgba(125,255,240,0.4)");
              ctx.fillStyle = "#6a6288"; K.rr(ctx, it.x - 14, it.y + 2, 28, 10, 3); ctx.fill();
              ctx.fillStyle = "#8a82a8"; K.rr(ctx, it.x - 8, it.y - 22, 16, 26, 4); ctx.fill();
              ctx.fillStyle = it.used ? "#555" : "#7dfff0"; ctx.beginPath(); ctx.moveTo(it.x, it.y - 18); ctx.lineTo(it.x + 5, it.y - 10); ctx.lineTo(it.x, it.y - 2); ctx.lineTo(it.x - 5, it.y - 10); ctx.fill();
            } else if (it.type === "stairs") {
              ctx.fillStyle = "#0a0712"; K.rr(ctx, it.x - 20, it.y - 16, 40, 32, 4); ctx.fill();
              for (var s2 = 0; s2 < 4; s2++) { ctx.fillStyle = "rgb(" + (120 - s2 * 25) + "," + (110 - s2 * 25) + "," + (140 - s2 * 25) + ")"; ctx.fillRect(it.x - 18 + s2 * 3, it.y - 13 + s2 * 7, 36 - s2 * 6, 6); }
              if (!it.locked) K.glow(ctx, it.x, it.y, 30, "rgba(125,255,240,0.25)");
            }
          });

          // enemies
          cur.enemies.forEach(function (e) {
            ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.beginPath(); ctx.ellipse(e.x, e.y + 10, 12, 4, 0, 0, TAU); ctx.fill();
            var flash = e.hurt > 0 && (frame >> 1) % 2;
            if (e.kind === "slime") {
              var sq = Math.sin(e.t * 0.15) * 2;
              ctx.fillStyle = flash ? "#fff" : "#6fd36f"; ctx.beginPath(); ctx.ellipse(e.x, e.y + 2, 12 + sq, 10 - sq, 0, Math.PI, TAU); ctx.rect(e.x - 12 - sq, e.y + 2, 24 + sq * 2, 7); ctx.fill();
              ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.beginPath(); ctx.ellipse(e.x - 4, e.y - 3, 3, 2, 0, 0, TAU); ctx.fill();
              K.circle(ctx, e.x - 4, e.y + 2, 2.2, "#fff"); K.circle(ctx, e.x + 4, e.y + 2, 2.2, "#fff");
              K.circle(ctx, e.x - 4, e.y + 2.5, 1.1, "#1a1a2a"); K.circle(ctx, e.x + 4, e.y + 2.5, 1.1, "#1a1a2a");
            } else if (e.kind === "bat") {
              var fl2 = Math.sin(e.t * 0.4) * 7;
              ctx.fillStyle = flash ? "#fff" : "#7a5aa8";
              ctx.beginPath(); ctx.moveTo(e.x - 4, e.y); ctx.lineTo(e.x - 18, e.y - 6 - fl2); ctx.lineTo(e.x - 12, e.y + 4); ctx.fill();
              ctx.beginPath(); ctx.moveTo(e.x + 4, e.y); ctx.lineTo(e.x + 18, e.y - 6 - fl2); ctx.lineTo(e.x + 12, e.y + 4); ctx.fill();
              K.circle(ctx, e.x, e.y, 7, flash ? "#fff" : "#4a3470");
              K.circle(ctx, e.x - 2.5, e.y - 1, 1.6, "#ff5c8a"); K.circle(ctx, e.x + 2.5, e.y - 1, 1.6, "#ff5c8a");
            } else if (e.kind === "caster") {
              ctx.fillStyle = flash ? "#fff" : "#3a4a8a"; ctx.beginPath(); ctx.moveTo(e.x, e.y - 18); ctx.lineTo(e.x + 11, e.y + 10); ctx.lineTo(e.x - 11, e.y + 10); ctx.closePath(); ctx.fill();
              ctx.fillStyle = "#10102a"; ctx.beginPath(); ctx.arc(e.x, e.y - 6, 5, 0, TAU); ctx.fill();
              K.circle(ctx, e.x - 2, e.y - 6, 1.3, "#7dfff0"); K.circle(ctx, e.x + 2, e.y - 6, 1.3, "#7dfff0");
              K.glow(ctx, e.x + 12, e.y, 10, "rgba(125,255,240,0.6)"); K.circle(ctx, e.x + 12, e.y, 3, "#bfffff");
            } else if (e.kind === "brute") {
              ctx.fillStyle = flash ? "#fff" : "#8a8a9a"; K.rr(ctx, e.x - 20, e.y - 22, 40, 38, 8); ctx.fill();
              ctx.fillStyle = "#6a6a7a"; ctx.fillRect(e.x - 26, e.y - 14, 8, 20); ctx.fillRect(e.x + 18, e.y - 14, 8, 20);
              ctx.fillStyle = "#5a5a6a"; ctx.fillRect(e.x - 14, e.y - 16, 28, 6);
              K.circle(ctx, e.x - 7, e.y - 6, 3.5, e.state === "charge" ? "#ff5c3a" : "#ffcf56"); K.circle(ctx, e.x + 7, e.y - 6, 3.5, e.state === "charge" ? "#ff5c3a" : "#ffcf56");
              ctx.fillStyle = "#3a3a4a"; ctx.fillRect(e.x - 8, e.y + 5, 16, 3);
            } else if (e.kind === "wyrm") {
              var wob = Math.sin(e.t * 0.08) * 3;
              // tail segments
              for (var sg = 4; sg >= 1; sg--) { K.circle(ctx, e.x - sg * 12 * Math.sign(p.x - e.x || 1) * -1 * 0 + Math.sin(e.t * 0.1 + sg) * 6, e.y + 18 + sg * 7, 16 - sg * 2.5, flash ? "#fff" : "#b04a2a"); }
              K.glow(ctx, e.x, e.y, 60, "rgba(255,110,40,0.25)");
              ctx.fillStyle = flash ? "#fff" : "#d85a2a"; ctx.beginPath(); ctx.ellipse(e.x, e.y + wob * 0.3, 32, 26, 0, 0, TAU); ctx.fill();
              ctx.fillStyle = "#ffb060"; ctx.beginPath(); ctx.ellipse(e.x, e.y + 8, 20, 14, 0, 0, TAU); ctx.fill();
              // horns
              ctx.fillStyle = "#f0e0c0"; ctx.beginPath(); ctx.moveTo(e.x - 22, e.y - 16); ctx.lineTo(e.x - 34, e.y - 36); ctx.lineTo(e.x - 14, e.y - 24); ctx.fill();
              ctx.beginPath(); ctx.moveTo(e.x + 22, e.y - 16); ctx.lineTo(e.x + 34, e.y - 36); ctx.lineTo(e.x + 14, e.y - 24); ctx.fill();
              // wings
              ctx.fillStyle = "rgba(120,30,40,0.85)"; var wf = Math.sin(e.t * 0.12) * 8;
              ctx.beginPath(); ctx.moveTo(e.x - 26, e.y - 6); ctx.lineTo(e.x - 60, e.y - 30 - wf); ctx.lineTo(e.x - 50, e.y + 6); ctx.closePath(); ctx.fill();
              ctx.beginPath(); ctx.moveTo(e.x + 26, e.y - 6); ctx.lineTo(e.x + 60, e.y - 30 - wf); ctx.lineTo(e.x + 50, e.y + 6); ctx.closePath(); ctx.fill();
              K.circle(ctx, e.x - 11, e.y - 6, 5, "#fff27a"); K.circle(ctx, e.x + 11, e.y - 6, 5, "#fff27a");
              K.circle(ctx, e.x - 11, e.y - 5, 2.2, "#3a0a0a"); K.circle(ctx, e.x + 11, e.y - 5, 2.2, "#3a0a0a");
              ctx.fillStyle = "#3a0a0a"; ctx.beginPath(); ctx.moveTo(e.x - 10, e.y + 12); ctx.lineTo(e.x + 10, e.y + 12); ctx.lineTo(e.x, e.y + 19); ctx.fill();
            }
            if (e.maxHp > 2 && e.kind !== "wyrm" && e.kind !== "brute") { ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(e.x - 10, e.y - 18, 20, 3); ctx.fillStyle = "#ff5c8a"; ctx.fillRect(e.x - 10, e.y - 18, 20 * e.hp / e.maxHp, 3); }
          });
          cur.projectiles.forEach(function (pr) {
            var col = pr.kind === "fire" ? "#ff9f1a" : "#7dfff0";
            K.glow(ctx, pr.x, pr.y, 12, col + "99"); K.circle(ctx, pr.x, pr.y, 4.5, col); K.circle(ctx, pr.x, pr.y, 2, "#fff");
          });

          // player
          if (!(p.inv > 0 && (frame >> 2) % 2)) {
            ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1.35, 1.35);
            ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.beginPath(); ctx.ellipse(0, 11, 10, 3.5, 0, 0, TAU); ctx.fill();
            var bob = Math.sin(p.anim * 2) * 1.2;
            // cape
            ctx.fillStyle = "#c0392b"; ctx.beginPath(); ctx.moveTo(-7, -6); ctx.lineTo(7, -6); ctx.lineTo(9, 9 + bob); ctx.lineTo(-9, 9 + bob); ctx.fill();
            // body
            ctx.fillStyle = "#3f6fd8"; K.rr(ctx, -7, -6 + bob, 14, 14, 4); ctx.fill();
            ctx.fillStyle = "#ffcf56"; ctx.fillRect(-7, 2 + bob, 14, 2);
            // head + helmet
            K.circle(ctx, 0, -11 + bob, 7, "#f1c9a0");
            ctx.fillStyle = "#b8c0d8"; ctx.beginPath(); ctx.arc(0, -12 + bob, 7.5, Math.PI, TAU); ctx.fill(); ctx.fillRect(-8, -13 + bob, 16, 2);
            ctx.fillStyle = "#ff5c8a"; ctx.fillRect(-1.5, -24 + bob, 3, 6);
            var fx2 = p.face === "left" ? -2 : p.face === "right" ? 2 : 0, fy2 = p.face === "up" ? -2 : 0;
            if (p.face !== "up") { K.circle(ctx, -2.5 + fx2, -10 + bob, 1.3, "#222"); K.circle(ctx, 2.5 + fx2, -10 + bob, 1.3, "#222"); }
            ctx.restore();
            // sword swing
            if (p.atk > 0) {
              var fa = { up: -Math.PI / 2, down: Math.PI / 2, left: Math.PI, right: 0 }[p.face];
              var prog = 1 - p.atk / 12;
              var a = fa - 1.1 + prog * 2.2;
              ctx.save(); ctx.translate(p.x, p.y);
              ctx.strokeStyle = "rgba(255,255,255," + (0.5 * (1 - prog)).toFixed(2) + ")"; ctx.lineWidth = 6;
              ctx.beginPath(); ctx.arc(0, 0, 28, fa - 1.1, a); ctx.stroke();
              ctx.rotate(a);
              ctx.fillStyle = "#e8ecf8"; ctx.beginPath(); ctx.moveTo(8, -2.5); ctx.lineTo(32, -1.5); ctx.lineTo(36, 0); ctx.lineTo(32, 1.5); ctx.lineTo(8, 2.5); ctx.fill();
              ctx.fillStyle = "#ffcf56"; ctx.fillRect(6, -5, 3, 10);
              ctx.fillStyle = "#6a4424"; ctx.fillRect(1, -1.5, 5, 3);
              ctx.restore();
            }
          }

          // darkness vignette + light around player
          var vg = ctx.createRadialGradient(p.x, p.y, 70, p.x, p.y, 260);
          vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, floor >= 4 ? "rgba(0,0,0,0.42)" : "rgba(0,0,0,0.26)");
          ctx.fillStyle = vg; ctx.fillRect(0, OY, W, H - OY);

          fx.draw(ctx); fl.draw(ctx);

          // HUD bar
          ctx.fillStyle = "rgba(6,4,12,0.85)"; ctx.fillRect(0, 0, W, OY);
          for (var h = 0; h < p.maxHp; h++) {
            var hx = 12 + h * 15;
            ctx.fillStyle = h < p.hp ? "#ff4f7a" : "#3a2a40";
            ctx.beginPath(); ctx.moveTo(hx + 5, 25); ctx.bezierCurveTo(hx - 3, 18, hx, 11, hx + 5, 16); ctx.bezierCurveTo(hx + 10, 11, hx + 13, 18, hx + 5, 25); ctx.fill();
          }
          K.text(ctx, "FLOOR " + floor + "/" + FLOORS, 12 + p.maxHp * 15 + 10, 23, 13, "#fff", "left");
          K.text(ctx, "🔑" + keys, 250, 23, 13, "#ffcf56", "left");
          K.text(ctx, "◆ " + gems, 290, 23, 13, "#7dfff0", "left");
          K.text(ctx, "🧪" + p.potions, 345, 23, 13, "#ff9ef0", "left");
          K.text(ctx, String(score), W - 50, 23, 13, "#fff27a", "right");
          // minimap
          var mmx = W - 84, mmy = OY + 8;
          ctx.fillStyle = "rgba(0,0,0,0.45)"; K.rr(ctx, mmx - 30, mmy - 4, 68, 52, 4); ctx.fill();
          Object.keys(rooms).forEach(function (k) {
            var R = rooms[k];
            if (!R.visited) {
              var adj = false;
              [["n", 0, -1], ["s", 0, 1], ["e", 1, 0], ["w", -1, 0]].forEach(function (d) { var o = rooms[(R.x + d[1]) + "," + (R.y + d[2])]; if (o && o.visited) adj = true; });
              if (!adj) return;
            }
            var rx = mmx + (R.x - cur.x) * 11, ry = mmy + 20 + (R.y - cur.y) * 9;
            if (rx < mmx - 28 || rx > mmx + 30 || ry < mmy - 2 || ry > mmy + 44) return;
            ctx.fillStyle = R === cur ? "#fff27a" : !R.visited ? "#3a3450" : (R.type === "boss" || R.type === "exit" || R.type === "miniboss") ? "#ff5c5c" : R.type === "key" ? "#ffcf56" : R.type === "shrine" ? "#7dfff0" : "#8a82a8";
            ctx.fillRect(rx - 4, ry - 3, 9, 7);
          });

          if (bossRef) {
            ctx.fillStyle = "rgba(0,0,0,0.55)"; K.rr(ctx, 90, H - 22, 300, 12, 6); ctx.fill();
            ctx.fillStyle = bossRef.kind === "wyrm" ? "#ff7f32" : "#b0b0c0"; K.rr(ctx, 90, H - 22, Math.max(4, 300 * bossRef.hp / bossRef.maxHp), 12, 6); ctx.fill();
            K.text(ctx, bossRef.kind === "wyrm" ? "EMBER WYRM" : "STONE BRUTE", 240, H - 26, 11, "#fff");
          }
          if (state === "intro") {
            ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillRect(0, H / 2 - 46, W, 92);
            K.text(ctx, "FLOOR " + floor + " OF " + FLOORS, W / 2, H / 2 - 6, 28, "#fff27a");
            K.text(ctx, floor === FLOORS ? "The Ember Wyrm waits behind the locked door" : floor === 3 ? "Find the key · beware the Stone Brute" : "Find the key to unlock the way down", W / 2, H / 2 + 24, 13, "#fff");
          }
          if (stateT > 0 && banner && state === "play") { ctx.globalAlpha = clamp(stateT / 30, 0, 1); K.text(ctx, banner, W / 2, 80, 24, "#ff7f32"); ctx.globalAlpha = 1; }
          if (state === "descend") { ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(0, 0, W, H); K.text(ctx, floor >= FLOORS ? "VICTORY!" : "DESCENDING...", W / 2, H / 2, 28, "#7dfff0"); }
          if (state === "upgrade" && upgradeChoices) {
            ctx.fillStyle = "rgba(0,0,0,0.7)"; ctx.fillRect(0, 0, W, H);
            K.text(ctx, "SHRINE BLESSING", W / 2, 80, 22, "#7dfff0");
            K.text(ctx, "◀ ▶ choose · A take · or tap a card", W / 2, 100, 12, "#ccc");
            upgradeChoices.forEach(function (u, i) {
              var cx = 30 + i * 145;
              ctx.fillStyle = i === upgSel ? "#2a3f6a" : "#1a1a30"; K.rr(ctx, cx, 110, 130, 150, 10); ctx.fill();
              ctx.strokeStyle = i === upgSel ? "#7dfff0" : "#5a5a80"; ctx.lineWidth = 3; K.rr(ctx, cx, 110, 130, 150, 10); ctx.stroke();
              K.glow(ctx, cx + 65, 160, 30, "rgba(125,255,240,0.35)");
              ctx.fillStyle = "#7dfff0"; ctx.beginPath(); ctx.moveTo(cx + 65, 140); ctx.lineTo(cx + 80, 160); ctx.lineTo(cx + 65, 180); ctx.lineTo(cx + 50, 160); ctx.fill();
              K.text(ctx, u.name, cx + 65, 210, 14, "#fff");
              K.text(ctx, u.desc, cx + 65, 234, 11, "#ffcf56");
            });
          }
          K.scan(ctx, W, H);
          ctx.restore();
          pz.draw(ctx, W, H);
        }
      };
    }
  });
  G.plusFlagB = true;
})();

/* EdgeVision Arcade — v49 flagship: Lanternwatch (tower defense). Original. */
(function () {
  "use strict";
  var G = window.EV_ARCADE_GAMES;
  if (!G || !G.plusKit) return;
  var K = G.plusKit;
  var clamp = K.clamp, TAU = K.TAU;

  K.add({
    id: "lanternwatch", title: "Lanternwatch", floor: "90s", category: "puzzles", twoPlayer: false,
    icon: "🏮", color: "#ffb547", marquee: "linear-gradient(135deg,#ffb547,#38f2b0)",
    controls: "dpad-ab", hint: "Pick a tower (1-4 or tap its card) · Move the cursor · A / tap a tile to build · Tap a tower to upgrade or sell · B starts the wave · Keep the lantern lit!",
    ticketRate: 0.03,
    create: function (opts) {
      var W = 480, H = 360, T = 30, COLS = 16, ROWS = 10, OY = 30, BY = OY + ROWS * T; // board 30..330, bar 330..360
      var rng = K.rng(opts.seed || 3);
      var fx = K.fx(), fl = K.floats(), sh = K.shake(), edge = K.edges(), pz = K.pauseCtl();
      var SONG = { bpm: 104, vol: 0.7, wave: "triangle", bassWave: "triangle", bass: [45,0,45,0,52,0,45,0, 41,0,41,0,48,0,41,0, 43,0,43,0,50,0,43,0, 40,0,43,0,47,0,50,0], lead: [0,69,0,72,0,76,72,69, 0,65,0,69,0,72,69,65, 0,67,0,71,0,74,71,67, 0,64,0,67,0,71,74,76], drums: "k...h...s...h..." };
      var music = K.music(SONG);
      var saved = K.load("lanternwatch") || { map: 0 };

      // paths as grid waypoints (col,row); maps may have two paths
      var MAPS = [
        { name: "MEADOW PATH", theme: "meadow", paths: [[[-1, 2], [4, 2], [4, 7], [10, 7], [10, 3], [16, 3]]], waves: 10 },
        { name: "RIVER BEND", theme: "river", paths: [[[-1, 1], [3, 1], [3, 5], [7, 5], [7, 8], [12, 8], [12, 2], [16, 2]]], waves: 12 },
        { name: "EMBER PASS", theme: "ember", paths: [[[-1, 1], [6, 1], [6, 4], [2, 4], [2, 8], [11, 8], [11, 5], [16, 5]], [[-1, 6], [2, 6], [2, 8], [11, 8], [11, 5], [16, 5]]], waves: 14 }
      ];
      var TOWERS = [
        { id: "arrow", name: "Arrow", cost: 50, range: 78, rate: 34, dmg: 1, col: "#c8a060", desc: "Fast single shots" },
        { id: "frost", name: "Frost", cost: 70, range: 66, rate: 70, dmg: 0.6, col: "#7dfff0", desc: "Slows enemies" },
        { id: "cannon", name: "Cannon", cost: 100, range: 90, rate: 95, dmg: 2.2, col: "#8a8a9a", desc: "Splash damage" },
        { id: "spark", name: "Spark", cost: 120, range: 84, rate: 60, dmg: 1.2, col: "#c9a0ff", desc: "Chains to 3 foes" }
      ];
      var ENEMY = {
        grub: { hp: 3, spd: 0.55, gold: 6, r: 9, col: "#7fd36f" },
        runner: { hp: 2, spd: 1.15, gold: 7, r: 8, col: "#ffcf56" },
        shell: { hp: 9, spd: 0.38, gold: 12, r: 11, col: "#b08a6a" },
        flyer: { hp: 4, spd: 0.8, gold: 10, r: 9, col: "#9ad0ff", fly: true },
        boss: { hp: 70, spd: 0.3, gold: 80, r: 18, col: "#c05a8a", boss: true }
      };

      var mapIdx = 0, map = null, pathTiles = {}, paths = [], lantern = { hp: 20, max: 20 };
      var towers = [], enemies = [], shots = [], gold = 0, wave = 0, waveActive = false, spawnQ = [], spawnT = 0;
      var score = 0, over = false, frame = 0, sel = 0, cur = { c: 7, r: 4 }, picked = null, state = "intro", stateT = 150;
      var betweenT = 0, speed = 1, won = false, kills = 0;

      function cellCenter(c, r) { return { x: c * T + T / 2, y: OY + r * T + T / 2 }; }
      function buildPaths() {
        paths = map.paths.map(function (wp) {
          var pts = wp.map(function (p) { return cellCenter(p[0], p[1]); });
          var segs = [], total = 0;
          for (var i = 1; i < pts.length; i++) { var L = K.dist(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y); segs.push(L); total += L; }
          return { pts: pts, segs: segs, total: total };
        });
        pathTiles = {};
        map.paths.forEach(function (wp) {
          for (var i = 1; i < wp.length; i++) {
            var a = wp[i - 1], b = wp[i];
            var dc = Math.sign(b[0] - a[0]), dr = Math.sign(b[1] - a[1]);
            var c = a[0], r = a[1];
            pathTiles[c + "," + r] = 1;
            while (c !== b[0] || r !== b[1]) { c += dc; r += dr; pathTiles[c + "," + r] = 1; }
          }
        });
      }
      function posOn(pi, d) {
        var P = paths[pi], i = 0;
        while (i < P.segs.length - 1 && d > P.segs[i]) { d -= P.segs[i]; i++; }
        var a = P.pts[i], b = P.pts[i + 1], t = P.segs[i] ? clamp(d / P.segs[i], 0, 1) : 0;
        return { x: K.lerp(a.x, b.x, t), y: K.lerp(a.y, b.y, t), ang: Math.atan2(b.y - a.y, b.x - a.x) };
      }
      function loadMap(i) {
        mapIdx = i; map = MAPS[i]; buildPaths();
        towers = []; enemies = []; shots = []; wave = 0; waveActive = false; spawnQ = [];
        gold = 160; lantern.hp = lantern.max = 20; picked = null; state = "intro"; stateT = 140;
        cur = { c: 7, r: 4 };
      }
      loadMap(Math.min(saved.map || 0, MAPS.length - 1) === 0 ? 0 : 0);

      function towerAt(c, r) { for (var i = 0; i < towers.length; i++) if (towers[i].c === c && towers[i].r === r) return towers[i]; return null; }
      function canBuild(c, r) { return c >= 0 && r >= 0 && c < COLS && r < ROWS && !pathTiles[c + "," + r] && !towerAt(c, r); }
      function build(c, r) {
        var ex = towerAt(c, r);
        if (ex) { picked = ex; K.snd.select(); return; }
        picked = null;
        if (!canBuild(c, r)) { K.tone(160, 0.08, "square", 0.04); return; }
        var t = TOWERS[sel];
        if (gold < t.cost) { fl.add(c * T + 15, OY + r * T + 10, "NEED " + t.cost + " GOLD", "#ff9f1a", 12); K.tone(160, 0.08, "square", 0.04); return; }
        gold -= t.cost;
        var p = cellCenter(c, r);
        towers.push({ c: c, r: r, x: p.x, y: p.y, type: t.id, lvl: 1, cd: 0, ang: -Math.PI / 2, spent: t.cost, flash: 0 });
        fx.burst(p.x, p.y, ["#fff", t.col], 12, 2.5); K.snd.land(); K.tone(500, 0.08, "triangle", 0.05, 800);
      }
      function upCost(tw) { return Math.round(TOWERS.filter(function (t) { return t.id === tw.type; })[0].cost * (0.7 + tw.lvl * 0.4)); }

      function startWave() {
        if (waveActive || state !== "play") return;
        wave++;
        spawnQ = [];
        var n = 6 + wave * 2 + mapIdx * 2;
        var bossWave = wave % 5 === 0;
        for (var i = 0; i < n; i++) {
          var kind = "grub";
          var r = rng();
          if (wave >= 2 && r < 0.25) kind = "runner";
          if (wave >= 3 && r >= 0.25 && r < 0.45) kind = "shell";
          if ((wave >= 4 || mapIdx >= 1) && r >= 0.45 && r < 0.6) kind = "flyer";
          spawnQ.push({ kind: kind, path: map.paths.length > 1 && rng() < 0.5 ? 1 : 0, gap: Math.max(18, 50 - wave * 2) });
        }
        if (bossWave) { spawnQ.push({ kind: "boss", path: 0, gap: 60 }); if (mapIdx === 2 && wave >= 10) spawnQ.push({ kind: "boss", path: 1 % map.paths.length, gap: 90 }); }
        spawnT = 30; waveActive = true; betweenT = 0;
        K.snd.levelup();
        fl.add(W / 2, 70, bossWave ? "WAVE " + wave + " · BOSS!" : "WAVE " + wave, bossWave ? "#ff5c8a" : "#fff27a", 20);
      }
      function spawn(s) {
        var e = ENEMY[s.kind];
        var scale = 1 + (wave - 1) * 0.16 + mapIdx * 0.35;
        var hp = e.hp * scale * (s.kind === "boss" ? 1 + wave * 0.05 : 1);
        enemies.push({ kind: s.kind, path: s.path, d: 0, hp: hp, maxHp: hp, spd: e.spd, r: e.r, slow: 0, t: rng() * 10, hit: 0, gold: e.gold });
      }
      function hurt(e, dmg) {
        if (e.hp <= 0) return;
        e.hp -= dmg; e.hit = 6;
        if (e.hp <= 0) {
          var p = posOn(e.path, e.d);
          gold += e.gold; score += e.gold * 5; kills++;
          fx.burst(p.x, p.y, [ENEMY[e.kind].col, "#fff", "#ffcf56"], e.kind === "boss" ? 50 : 12, 3);
          fx.ring(p.x, p.y, "#fff", e.kind === "boss" ? 70 : 22);
          fl.add(p.x, p.y - 12, "+" + e.gold, "#ffcf56", 11);
          if (e.kind === "boss") { K.snd.boom(); sh.hit(6, 14); } else K.snd.hit();
        }
      }
      function endGame(win, msg) {
        over = true;
        if (win) { K.snd.win(); K.save("lanternwatch", { map: 0 }); } else K.snd.over();
        setTimeout(function () { opts.onGameOver(score, msg); }, 1100);
      }

      return {
        dbg: function () { return { towers: towers, enemies: enemies, gold: gold, wave: wave, waveActive: waveActive, mapIdx: mapIdx, state: state, over: over, score: score, lantern: lantern, pathTiles: pathTiles, spawnQ: spawnQ, map: map }; },
        width: W, height: H,
        onPause: function (on) { pz.host(on); },
        onPointer: function (nx, ny, type) {
          if (type === "down" && pz.pointer(nx, ny, type, W, H)) return;
          if (type !== "down") return;
          var x = nx * W, y = ny * H;
          if (state === "intro" || state === "mapdone") { state = state === "mapdone" ? "nextmap" : "play"; if (state === "nextmap") { stateT = 1; } return; }
          if (y >= BY) {
            for (var i = 0; i < 4; i++) if (x >= 4 + i * 62 && x < 4 + i * 62 + 58) { sel = i; picked = null; K.snd.select(); return; }
            if (x >= 256 && x < 330) { speed = speed === 1 ? 2 : 1; K.snd.blip(); return; }
            if (x >= 334) { startWave(); return; }
            return;
          }
          if (y < OY) return;
          if (picked) {
            // upgrade / sell buttons drawn above picked tower
            var bx = clamp(picked.x - 50, 2, W - 102), by = picked.y - 44;
            if (y >= by && y <= by + 22) {
              if (x >= bx && x < bx + 62 && picked.lvl < 3) { var c = upCost(picked); if (gold >= c) { gold -= c; picked.spent += c; picked.lvl++; picked.flash = 20; K.snd.power(); fx.ring(picked.x, picked.y, "#fff27a", 30); } else K.tone(160, 0.08, "square", 0.04); return; }
              if (x >= bx + 64 && x < bx + 100) { gold += Math.round(picked.spent * 0.6); towers.splice(towers.indexOf(picked), 1); picked = null; K.snd.blip(); return; }
            }
          }
          var c2 = Math.floor(x / T), r2 = Math.floor((y - OY) / T);
          cur.c = c2; cur.r = r2;
          build(c2, r2);
        },
        update: function (inp) {
          if (pz.paused) return;
          frame++; fx.step(0.05); fl.step();
          if (over) return;
          music.tick();
          if (state === "intro") { stateT--; if (stateT <= 0 || edge(inp, "a") || edge(inp, "b")) state = "play"; return; }
          if (state === "mapdone") {
            stateT--;
            if (stateT <= 0 || edge(inp, "a")) {
              if (mapIdx >= MAPS.length - 1) { endGame(true, "All Three Lands Saved!"); return; }
              var keep = gold; loadMap(mapIdx + 1); gold = 160 + Math.round(keep * 0.5); state = "play";
              K.save("lanternwatch", { map: mapIdx });
            }
            return;
          }
          // cursor
          if (edge(inp, "left")) cur.c = Math.max(0, cur.c - 1);
          if (edge(inp, "right")) cur.c = Math.min(COLS - 1, cur.c + 1);
          if (edge(inp, "up")) cur.r = Math.max(0, cur.r - 1);
          if (edge(inp, "down")) cur.r = Math.min(ROWS - 1, cur.r + 1);
          if (inp.pendingDir) { var pd = inp.pendingDir; inp.pendingDir = null; if (pd === "left") cur.c = Math.max(0, cur.c - 1); if (pd === "right") cur.c = Math.min(COLS - 1, cur.c + 1); if (pd === "up") cur.r = Math.max(0, cur.r - 1); if (pd === "down") cur.r = Math.min(ROWS - 1, cur.r + 1); }
          if (edge(inp, "a")) {
            if (picked && towerAt(cur.c, cur.r) === picked && picked.lvl < 3) { var c = upCost(picked); if (gold >= c) { gold -= c; picked.spent += c; picked.lvl++; picked.flash = 20; K.snd.power(); } }
            else build(cur.c, cur.r);
          }
          if (edge(inp, "b")) { if (!waveActive) startWave(); else speed = speed === 1 ? 2 : 1; }

          for (var sub = 0; sub < speed; sub++) {
            if (over) break;
            // spawning
            if (waveActive) {
              if (spawnQ.length) { if (--spawnT <= 0) { var s = spawnQ.shift(); spawn(s); spawnT = s.gap; } }
            }
            // enemies
            for (var i = enemies.length - 1; i >= 0; i--) {
              var e = enemies[i];
              if (e.hp <= 0) { enemies.splice(i, 1); continue; }
              e.t += 0.1;
              if (e.hit > 0) e.hit--;
              var sp = e.spd * (e.slow > 0 ? 0.5 : 1);
              if (e.slow > 0) e.slow--;
              e.d += sp;
              if (e.d >= paths[e.path].total) {
                enemies.splice(i, 1);
                lantern.hp -= e.kind === "boss" ? 5 : 1;
                sh.hit(5, 12); K.snd.hurt();
                fx.burst(paths[e.path].pts[paths[e.path].pts.length - 1].x - 10, paths[e.path].pts[paths[e.path].pts.length - 1].y, ["#ffb547", "#ff5c8a"], 14, 3);
                if (lantern.hp <= 0) { lantern.hp = 0; endGame(false, "The Lantern Went Out · " + map.name + " wave " + wave); }
              }
            }
            // towers
            towers.forEach(function (tw) {
              if (tw.flash > 0) tw.flash--;
              if (tw.cd > 0) { tw.cd--; return; }
              var def = TOWERS.filter(function (t) { return t.id === tw.type; })[0];
              var range = def.range + (tw.lvl - 1) * 10;
              var best = null, bestD = -1;
              enemies.forEach(function (e) {
                if (e.hp <= 0) return;
                if (tw.type === "spark" && ENEMY[e.kind].fly && false) return;
                var p = posOn(e.path, e.d);
                if (K.dist(tw.x, tw.y, p.x, p.y) <= range && e.d > bestD) { bestD = e.d; best = e; }
              });
              if (!best) return;
              var bp = posOn(best.path, best.d);
              tw.ang = Math.atan2(bp.y - tw.y, bp.x - tw.x);
              tw.cd = Math.round(def.rate * (tw.lvl === 3 ? 0.7 : tw.lvl === 2 ? 0.85 : 1));
              var dmg = def.dmg * (1 + (tw.lvl - 1) * 0.6);
              shots.push({ x: tw.x, y: tw.y - 8, target: best, tx: bp.x, ty: bp.y, type: tw.type, dmg: dmg, lvl: tw.lvl, life: 60 });
              if (tw.type === "arrow") K.tone(900, 0.04, "triangle", 0.025, 500);
              else if (tw.type === "cannon") { K.noise(0.15, 0.08, 600); }
              else if (tw.type === "frost") K.tone(1500, 0.08, "sine", 0.025, 2200);
              else K.tone(1200, 0.06, "sawtooth", 0.02, 600);
            });
            // shots
            for (var q = shots.length - 1; q >= 0; q--) {
              var s2 = shots[q];
              var tg = s2.target;
              if (tg && tg.hp > 0 && enemies.indexOf(tg) >= 0) { var tp = posOn(tg.path, tg.d); s2.tx = tp.x; s2.ty = tp.y; }
              var dx = s2.tx - s2.x, dy = s2.ty - s2.y, dd = Math.hypot(dx, dy);
              var v = s2.type === "cannon" ? 5 : 8;
              s2.ang = Math.atan2(dy, dx);
              if (dd <= v || --s2.life <= 0) {
                var hx = s2.tx, hy = s2.ty;
                if (s2.type === "cannon") {
                  enemies.forEach(function (e) { var p = posOn(e.path, e.d); if (K.dist(p.x, p.y, hx, hy) < 36 + (s2.lvl - 1) * 6) hurt(e, s2.dmg); });
                  fx.burst(hx, hy, ["#ff9f1a", "#ffcf56", "#555"], 14, 3); fx.ring(hx, hy, "#ffcf56", 36);
                } else if (s2.type === "spark") {
                  var hit = [], from = { x: hx, y: hy };
                  var first = tg && enemies.indexOf(tg) >= 0 ? tg : null;
                  if (first) { hurt(first, s2.dmg); hit.push(first); }
                  for (var ch = 0; ch < 1 + s2.lvl; ch++) {
                    var nxt = null, nd = 70;
                    enemies.forEach(function (e) { if (e.hp <= 0 || hit.indexOf(e) >= 0) return; var p = posOn(e.path, e.d); var d2 = K.dist(p.x, p.y, from.x, from.y); if (d2 < nd) { nd = d2; nxt = e; } });
                    if (!nxt) break;
                    var np = posOn(nxt.path, nxt.d);
                    fx.ring(np.x, np.y, "#c9a0ff", 14);
                    hurt(nxt, s2.dmg * 0.8); hit.push(nxt); from = np;
                  }
                } else {
                  if (tg && enemies.indexOf(tg) >= 0) { hurt(tg, s2.dmg); if (s2.type === "frost") tg.slow = 90 + s2.lvl * 30; }
                  fx.burst(hx, hy, s2.type === "frost" ? ["#7dfff0", "#fff"] : ["#fff", "#c8a060"], 4, 2);
                }
                shots.splice(q, 1);
              } else { s2.x += dx / dd * v; s2.y += dy / dd * v; }
            }
            // wave end
            if (waveActive && !spawnQ.length && !enemies.length) {
              waveActive = false;
              var bonus = 20 + wave * 4;
              gold += bonus; score += 100 * wave + lantern.hp * 10;
              fl.add(W / 2, 110, "WAVE CLEAR +" + bonus + " GOLD", "#7dfff0", 16);
              K.snd.win();
              if (wave >= map.waves) {
                state = "mapdone"; stateT = 200; score += 500 + lantern.hp * 25;
                if (mapIdx >= MAPS.length - 1) { won = true; }
              }
            }
          }
          opts.onHud({ score: score, extra: map.name + " · Wave " + wave + "/" + map.waves + " · Gold " + gold + " · Lantern " + lantern.hp });
        },
        draw: function (ctx) {
          ctx.save(); sh.apply(ctx);
          var th = map.theme;
          // ground
          var base = th === "meadow" ? ["#4f9a45", "#5aa84e"] : th === "river" ? ["#3f8a5a", "#47965f"] : ["#5a3a3a", "#664242"];
          for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) {
            ctx.fillStyle = (c + r) % 2 ? base[0] : base[1];
            ctx.fillRect(c * T, OY + r * T, T, T);
          }
          // decorations on non-path tiles
          for (var r2 = 0; r2 < ROWS; r2++) for (var c2 = 0; c2 < COLS; c2++) {
            if (pathTiles[c2 + "," + r2]) continue;
            var hsh = (c2 * 7 + r2 * 13 + mapIdx * 5) % 9;
            var X = c2 * T, Y = OY + r2 * T;
            if (towerAt(c2, r2)) continue;
            if (hsh === 0) { // flowers / embers
              ctx.fillStyle = th === "ember" ? "#ff9f1a" : "#fff27a"; ctx.fillRect(X + 8, Y + 10, 3, 3); ctx.fillStyle = th === "ember" ? "#ff5c3a" : "#ff9ef0"; ctx.fillRect(X + 18, Y + 18, 3, 3);
            } else if (hsh === 3) {
              ctx.fillStyle = "rgba(255,255,255,0.08)"; ctx.fillRect(X + 5, Y + 20, 8, 2);
            }
          }
          // path
          function strokePaths(width, col) {
            ctx.strokeStyle = col; ctx.lineWidth = width; ctx.lineCap = "round"; ctx.lineJoin = "round";
            paths.forEach(function (P) { ctx.beginPath(); P.pts.forEach(function (p, i) { if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); }); ctx.stroke(); });
          }
          strokePaths(26, "rgba(0,0,0,0.25)");
          strokePaths(22, th === "ember" ? "#8a6a5a" : th === "river" ? "#d8c08a" : "#c9a46a");
          strokePaths(16, th === "ember" ? "#6a4a40" : th === "river" ? "#e8d4a0" : "#dbb87c");
          if (th === "river") {
            // river along top
            ctx.fillStyle = "rgba(60,140,220,0.55)"; ctx.fillRect(0, OY, W, 12);
            ctx.fillStyle = "rgba(255,255,255,0.25)"; for (var wv = 0; wv < 12; wv++) ctx.fillRect((wv * 44 + frame * 0.6) % W, OY + 4 + (wv % 2) * 4, 16, 2);
          }
          // trees / rocks around edges of path ends
          // lantern at end
          var endP = paths[0].pts[paths[0].pts.length - 1];
          var lx = Math.min(W - 16, endP.x - 4), ly = endP.y;
          var lit = lantern.hp / lantern.max;
          K.glow(ctx, lx, ly, 30 + lit * 30 + Math.sin(frame * 0.1) * 3, "rgba(255,190,80," + (0.25 + lit * 0.35).toFixed(2) + ")");
          ctx.fillStyle = "#3a2a1a"; ctx.fillRect(lx - 2, ly + 8, 4, 12);
          ctx.fillStyle = "#8a2a2a"; K.rr(ctx, lx - 10, ly - 14, 20, 24, 6); ctx.fill();
          ctx.fillStyle = lit > 0.3 ? "#ffcf56" : "#a06030"; K.rr(ctx, lx - 7, ly - 10, 14, 16, 4); ctx.fill();
          ctx.fillStyle = "#ffd36a"; ctx.fillRect(lx - 11, ly - 17, 22, 4); ctx.fillRect(lx - 11, ly + 9, 22, 3);

          // towers
          towers.forEach(function (tw) {
            var def = TOWERS.filter(function (t) { return t.id === tw.type; })[0];
            if (picked === tw) { ctx.fillStyle = "rgba(255,255,255,0.08)"; ctx.beginPath(); ctx.arc(tw.x, tw.y, def.range + (tw.lvl - 1) * 10, 0, TAU); ctx.fill(); ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.lineWidth = 1.5; ctx.stroke(); }
            ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.beginPath(); ctx.ellipse(tw.x, tw.y + 10, 13, 5, 0, 0, TAU); ctx.fill();
            // stone base
            ctx.fillStyle = "#6a6a7a"; ctx.beginPath(); ctx.moveTo(tw.x - 12, tw.y + 10); ctx.lineTo(tw.x - 9, tw.y - 2); ctx.lineTo(tw.x + 9, tw.y - 2); ctx.lineTo(tw.x + 12, tw.y + 10); ctx.fill();
            ctx.fillStyle = "#8a8a9a"; ctx.fillRect(tw.x - 10, tw.y - 4, 20, 3);
            ctx.save(); ctx.translate(tw.x, tw.y - 6);
            if (tw.type === "arrow") {
              ctx.fillStyle = "#a8743a"; K.rr(ctx, -7, -8, 14, 12, 3); ctx.fill();
              ctx.rotate(tw.ang); ctx.fillStyle = "#e8d8b0"; ctx.fillRect(0, -1.5, 14, 3); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(14, -3); ctx.lineTo(18, 0); ctx.lineTo(14, 3); ctx.fill();
              ctx.fillStyle = "#5a8a3a"; ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(-2, -11); ctx.lineTo(5, 0); ctx.fill();
            } else if (tw.type === "frost") {
              K.glow(ctx, 0, -4, 18, "rgba(125,255,240,0.45)");
              ctx.fillStyle = "#bfffff"; ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(7, -5); ctx.lineTo(0, 4); ctx.lineTo(-7, -5); ctx.fill();
              ctx.fillStyle = "#7dfff0"; ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(4, -5); ctx.lineTo(0, 0); ctx.lineTo(-4, -5); ctx.fill();
            } else if (tw.type === "cannon") {
              ctx.rotate(tw.ang); ctx.fillStyle = "#3a3a4a"; K.rr(ctx, -4, -5, 22, 10, 3); ctx.fill(); ctx.fillStyle = "#1a1a2a"; ctx.fillRect(15, -4, 3, 8);
              ctx.rotate(-tw.ang); K.circle(ctx, 0, 0, 8, "#5a5a6a"); K.circle(ctx, -2, -2, 3, "#8a8a9a");
            } else {
              K.glow(ctx, 0, -6, 18, "rgba(201,160,255,0.5)");
              ctx.fillStyle = "#7a5aaa"; ctx.fillRect(-2, -6, 4, 10);
              var orb = 5 + Math.sin(frame * 0.15) * 1;
              K.circle(ctx, 0, -9, orb + 1, "#e8d8ff"); K.circle(ctx, 0, -9, orb - 2, "#c9a0ff");
            }
            ctx.restore();
            if (tw.type === "arrow" || tw.type === "frost") {
              // roof already drawn
            }
            for (var l = 0; l < tw.lvl; l++) K.circle(ctx, tw.x - 6 + l * 6, tw.y + 12, 2, "#ffcf56");
            if (tw.flash > 0) { ctx.strokeStyle = "rgba(255,242,122," + (tw.flash / 20).toFixed(2) + ")"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(tw.x, tw.y, 18, 0, TAU); ctx.stroke(); }
          });

          // enemies
          enemies.forEach(function (e) {
            var p = posOn(e.path, e.d);
            var def = ENEMY[e.kind];
            var y = p.y - (def.fly ? 10 + Math.sin(e.t * 3) * 3 : 0);
            ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.beginPath(); ctx.ellipse(p.x, p.y + 7, e.r, 3.5, 0, 0, TAU); ctx.fill();
            var col = e.hit > 0 ? "#fff" : e.slow > 0 ? "#a8f0ff" : def.col;
            if (e.kind === "grub") {
              for (var s = 2; s >= 0; s--) K.circle(ctx, p.x - Math.cos(p.ang) * s * 6, y + 2 - Math.sin(p.ang) * s * 6 + Math.sin(e.t * 4 + s) * 1.5, 7 - s, s === 0 ? col : K.shade(def.col, 0.85));
              K.circle(ctx, p.x + 3, y - 1, 1.6, "#222"); K.circle(ctx, p.x - 1, y - 2, 1.6, "#222");
            } else if (e.kind === "runner") {
              ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(p.x, y, 9, 6, p.ang, 0, TAU); ctx.fill();
              var lg = Math.sin(e.t * 8) * 3;
              ctx.strokeStyle = "#8a6a20"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(p.x - 3, y + 4); ctx.lineTo(p.x - 4 + lg, y + 9); ctx.moveTo(p.x + 3, y + 4); ctx.lineTo(p.x + 4 - lg, y + 9); ctx.stroke();
              K.circle(ctx, p.x + Math.cos(p.ang) * 6, y + Math.sin(p.ang) * 6 - 2, 1.8, "#222");
            } else if (e.kind === "shell") {
              ctx.fillStyle = "#6a8a4a"; ctx.beginPath(); ctx.ellipse(p.x, y + 3, 12, 6, 0, 0, TAU); ctx.fill();
              ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p.x, y + 2, 10, Math.PI, TAU); ctx.fill();
              ctx.strokeStyle = "#6a4a30"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(p.x, y - 8); ctx.lineTo(p.x, y + 2); ctx.moveTo(p.x - 7, y - 4); ctx.lineTo(p.x + 7, y - 4); ctx.stroke();
            } else if (e.kind === "flyer") {
              var wf = Math.sin(e.t * 10) * 6;
              ctx.fillStyle = "rgba(230,245,255,0.85)"; ctx.beginPath(); ctx.ellipse(p.x - 7, y - 3, 8, 3.5, -0.4 + wf * 0.05, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(p.x + 7, y - 3, 8, 3.5, 0.4 - wf * 0.05, 0, TAU); ctx.fill();
              ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(p.x, y, 5, 7, 0, 0, TAU); ctx.fill();
              K.circle(ctx, p.x - 2, y - 3, 1.4, "#222"); K.circle(ctx, p.x + 2, y - 3, 1.4, "#222");
            } else if (e.kind === "boss") {
              K.glow(ctx, p.x, y, 30, "rgba(192,90,138,0.35)");
              ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(p.x, y, 19, 16, 0, 0, TAU); ctx.fill();
              ctx.fillStyle = "#f0e0c0"; ctx.beginPath(); ctx.moveTo(p.x - 12, y - 12); ctx.lineTo(p.x - 18, y - 26); ctx.lineTo(p.x - 5, y - 15); ctx.fill(); ctx.beginPath(); ctx.moveTo(p.x + 12, y - 12); ctx.lineTo(p.x + 18, y - 26); ctx.lineTo(p.x + 5, y - 15); ctx.fill();
              K.circle(ctx, p.x - 6, y - 3, 4, "#fff27a"); K.circle(ctx, p.x + 6, y - 3, 4, "#fff27a");
              K.circle(ctx, p.x - 6, y - 2, 1.8, "#222"); K.circle(ctx, p.x + 6, y - 2, 1.8, "#222");
              ctx.fillStyle = "#3a1a2a"; ctx.fillRect(p.x - 7, y + 6, 14, 3);
            }
            if (e.hp < e.maxHp) { ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillRect(p.x - 10, y - e.r - 9, 20, 3); ctx.fillStyle = "#7dff7d"; ctx.fillRect(p.x - 10, y - e.r - 9, 20 * Math.max(0, e.hp / e.maxHp), 3); }
          });

          // shots
          shots.forEach(function (s) {
            ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.ang || 0);
            if (s.type === "arrow") { ctx.fillStyle = "#f0e0b0"; ctx.fillRect(-6, -1, 12, 2); }
            else if (s.type === "cannon") { K.circle(ctx, 0, 0, 4.5, "#222"); K.circle(ctx, -1, -1, 1.5, "#666"); }
            else if (s.type === "frost") { K.glow(ctx, 0, 0, 8, "rgba(125,255,240,0.7)"); K.circle(ctx, 0, 0, 3, "#dfffff"); }
            else { K.glow(ctx, 0, 0, 9, "rgba(201,160,255,0.8)"); K.circle(ctx, 0, 0, 3, "#fff"); }
            ctx.restore();
          });

          // cursor
          if (state === "play") {
            var ok = canBuild(cur.c, cur.r) || !!towerAt(cur.c, cur.r);
            ctx.strokeStyle = ok ? "rgba(255,255,255,0.85)" : "rgba(255,90,90,0.8)"; ctx.lineWidth = 2;
            ctx.strokeRect(cur.c * T + 2, OY + cur.r * T + 2, T - 4, T - 4);
            if (!towerAt(cur.c, cur.r) && canBuild(cur.c, cur.r)) {
              ctx.strokeStyle = "rgba(255,255,255,0.25)"; ctx.beginPath(); ctx.arc(cur.c * T + 15, OY + cur.r * T + 15, TOWERS[sel].range, 0, TAU); ctx.stroke();
            }
          }
          // picked tower panel
          if (picked && towers.indexOf(picked) >= 0) {
            var bx = clamp(picked.x - 50, 2, W - 102), by = picked.y - 44;
            ctx.fillStyle = "rgba(10,6,20,0.88)"; K.rr(ctx, bx, by, 100, 22, 5); ctx.fill();
            ctx.fillStyle = picked.lvl < 3 ? "#2f7a4a" : "#444"; K.rr(ctx, bx + 2, by + 2, 60, 18, 4); ctx.fill();
            K.text(ctx, picked.lvl < 3 ? "UP " + upCost(picked) + "g" : "MAX", bx + 32, by + 15, 10, "#fff");
            ctx.fillStyle = "#8a3a3a"; K.rr(ctx, bx + 64, by + 2, 34, 18, 4); ctx.fill();
            K.text(ctx, "SELL", bx + 81, by + 15, 10, "#fff");
          } else picked = null;

          fx.draw(ctx); fl.draw(ctx);

          // top HUD
          ctx.fillStyle = "rgba(6,4,12,0.82)"; ctx.fillRect(0, 0, W, OY);
          K.text(ctx, map.name, 10, 20, 12, "#fff", "left");
          K.text(ctx, "WAVE " + wave + "/" + map.waves, 150, 20, 12, "#fff27a", "left");
          K.text(ctx, "● " + gold, 250, 20, 12, "#ffcf56", "left");
          // lantern hp
          K.text(ctx, "🏮", 312, 21, 13, "#fff", "left");
          ctx.fillStyle = "#2a2030"; K.rr(ctx, 332, 10, 90, 10, 5); ctx.fill();
          ctx.fillStyle = lantern.hp > 6 ? "#ffb547" : "#ff5c5c"; K.rr(ctx, 332, 10, Math.max(3, 90 * lantern.hp / lantern.max), 10, 5); ctx.fill();
          K.text(ctx, String(score), 326, 20, 12, "#fff", "right");

          // bottom bar
          ctx.fillStyle = "rgba(6,4,12,0.9)"; ctx.fillRect(0, BY, W, H - BY);
          for (var i = 0; i < 4; i++) {
            var t = TOWERS[i], x0 = 4 + i * 62;
            ctx.fillStyle = i === sel ? "#3a3060" : "#1a1630"; K.rr(ctx, x0, BY + 3, 58, 24, 5); ctx.fill();
            if (i === sel) { ctx.strokeStyle = "#fff27a"; ctx.lineWidth = 2; K.rr(ctx, x0, BY + 3, 58, 24, 5); ctx.stroke(); }
            K.circle(ctx, x0 + 10, BY + 15, 6, t.col);
            K.text(ctx, t.name, x0 + 20, BY + 14, 9, gold >= t.cost ? "#fff" : "#998", "left");
            K.text(ctx, t.cost + "g", x0 + 20, BY + 24, 9, "#ffcf56", "left");
          }
          ctx.fillStyle = "#243050"; K.rr(ctx, 256, BY + 3, 74, 24, 5); ctx.fill();
          K.text(ctx, "SPEED x" + speed, 293, BY + 19, 10, "#bfe8ff");
          ctx.fillStyle = waveActive ? "#3a3050" : "#c8702a"; K.rr(ctx, 334, BY + 3, 142, 24, 5); ctx.fill();
          K.text(ctx, waveActive ? (spawnQ.length + enemies.length) + " LEFT" : (wave + 1 > map.waves ? "DONE" : "START WAVE " + (wave + 1)), 405, BY + 19, 11, "#fff");

          if (state === "intro") {
            ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(0, H / 2 - 50, W, 100);
            K.text(ctx, "MAP " + (mapIdx + 1) + "/3 · " + map.name, W / 2, H / 2 - 10, 24, "#fff27a");
            K.text(ctx, "Build towers beside the path · Survive " + map.waves + " waves", W / 2, H / 2 + 16, 13, "#fff");
            K.text(ctx, "Tap or press A to begin", W / 2, H / 2 + 36, 12, "#ffcf56");
          }
          if (state === "mapdone") {
            ctx.fillStyle = "rgba(0,0,0,0.62)"; ctx.fillRect(0, H / 2 - 50, W, 100);
            K.text(ctx, mapIdx >= MAPS.length - 1 ? "ALL LANDS SAVED!" : map.name + " SAVED!", W / 2, H / 2 - 8, 26, "#7dfff0");
            K.text(ctx, mapIdx >= MAPS.length - 1 ? "The lanterns burn bright" : "Next: " + MAPS[mapIdx + 1].name + " · leftover gold carries over", W / 2, H / 2 + 20, 13, "#fff");
          }
          K.scan(ctx, W, H);
          ctx.restore();
          pz.draw(ctx, W, H);
        }
      };
    }
  });
})();

/* EdgeVision Arcade — v49 flagship: Neon Drift Circuit (pseudo-3D night racer). Original. */
(function () {
  "use strict";
  var G = window.EV_ARCADE_GAMES;
  if (!G || !G.plusKit) return;
  var K = G.plusKit;
  var clamp = K.clamp, TAU = K.TAU;

  K.add({
    id: "neon-drift-circuit", title: "Neon Drift Circuit", floor: "00s", category: "racing", twoPlayer: false,
    icon: "🏎️", color: "#ff3fa4", marquee: "linear-gradient(135deg,#ff3fa4,#2be8ff)",
    controls: "dpad-ab", hint: "Steer: ◀ ▶ · Gas: ▲ / A · Brake: ▼ · Nitro: B / X · Pass rivals, grab nitro orbs, win all 3 night tracks!",
    ticketRate: 0.025,
    create: function (opts) {
      var W = 480, H = 360;
      var rng = K.rng(opts.seed || 11);
      var fx = K.fx(), fl = K.floats(), sh = K.shake(), edge = K.edges(), pz = K.pauseCtl();
      var SEG = 200, ROADW = 1100, DRAW = 160, CAMH = 1000, CAMD = 0.84;
      var TRACKS = [
        { name: "HARBOUR LIGHTS", laps: 3, sky: ["#07061a", "#1a1040", "#3a1a5a"], horizon: "#ff6fb0", ground: ["#0c1a14", "#0f2218"], road: ["#2a2a36", "#30303e"], fog: "#1a1040", theme: "city",
          spec: [[40, 0, 0], [30, 2.5, 0], [30, 0, 20], [40, -3, -20], [50, 0, 0], [30, 3.5, 10], [40, -2, 0], [30, 0, -10], [40, 2, 0], [30, 0, 0]] },
        { name: "CANYON RUN", laps: 3, sky: ["#0a0414", "#2a0e2a", "#6a2a3a"], horizon: "#ff9f5a", ground: ["#2a1410", "#331a14"], road: ["#34303a", "#3a3640"], fog: "#3a1a2a", theme: "canyon",
          spec: [[30, 0, 0], [40, 4, 30], [30, -4, -30], [30, 5, 0], [40, -5, 20], [30, 0, -20], [50, 2, 0], [30, -3, 10], [30, 0, 0]] },
        { name: "ORBITAL BELT", laps: 3, sky: ["#02020a", "#080a24", "#10184a"], horizon: "#7dfff0", ground: ["#0a0a1c", "#0e0e26"], road: ["#22243a", "#282a42"], fog: "#080a24", theme: "space",
          spec: [[30, 0, 0], [30, 3, 40], [30, -3, -40], [20, 6, 0], [30, 0, 30], [30, -6, -30], [40, 4, 0], [20, -2, 0], [30, 0, 0]] }
      ];
      var trackIdx = 0, track = null, segs = [], trackLen = 0;
      var player = { z: 0, x: 0, speed: 0, lap: 1, nitro: 0, offroad: false, spin: 0, bump: 0, steer: 0 };
      var rivals = [], items = [], score = 0, over = false, frame = 0, state = "intro", stateT = 170, countdown = 0;
      var raceTime = 0, lapStart = 0, bestLap = 0, position = 1, totalLaps = 3, finished = false, results = null;
      var music = null;
      var SONGS = [
        { bpm: 132, vol: 0.7, wave: "sawtooth", bassWave: "sawtooth", bass: [40,40,52,40,40,40,52,47, 38,38,50,38,38,38,50,45, 36,36,48,36,36,36,48,43, 35,35,47,35,42,42,45,47], lead: [76,0,79,76,74,0,72,74, 74,0,77,74,72,0,70,72, 72,0,76,72,70,0,69,70, 71,74,77,79,81,79,77,74], drums: "k.h.s.h.k.h.s.hh" },
        { bpm: 140, vol: 0.7, wave: "square", bassWave: "sawtooth", bass: [38,38,50,38,41,38,50,45, 36,36,48,36,39,36,48,43, 34,34,46,34,37,34,46,41, 33,33,45,33,40,40,43,45], lead: [74,77,0,74,81,0,79,77, 72,75,0,72,79,0,77,75, 70,73,0,70,77,0,75,73, 69,72,76,77,81,77,76,72], drums: "k.hh.s.h.k.hh.s.hh" },
        { bpm: 148, vol: 0.7, wave: "sawtooth", bassWave: "square", bass: [36,48,36,48,36,48,39,48, 34,46,34,46,34,46,37,46, 32,44,32,44,32,44,35,44, 31,43,31,43,38,38,41,43], lead: [72,75,79,84,82,79,75,72, 70,74,77,82,80,77,74,70, 68,72,75,80,78,75,72,68, 67,71,74,79,83,79,74,71], drums: "k.hhs.k.h.s.hhk." }
      ];

      function buildTrack(t) {
        segs = [];
        t.spec.forEach(function (s) {
          var n = s[0], curve = s[1], hill = s[2];
          var startY = segs.length ? segs[segs.length - 1].p2y : 0;
          for (var i = 0; i < n; i++) {
            var ease = Math.sin(Math.PI * (i / n) - Math.PI / 2) * 0.5 + 0.5;
            var ease2 = Math.sin(Math.PI * ((i + 1) / n) - Math.PI / 2) * 0.5 + 0.5;
            segs.push({ idx: segs.length, curve: curve * ease, p1y: startY + hill * SEG * ease, p2y: startY + hill * SEG * ease2, sprite: null });
          }
        });
        // ease curve transitions already; close hills to zero
        trackLen = segs.length * SEG;
        // roadside sprites
        for (var i = 4; i < segs.length; i += 3) {
          var side = (i / 3) % 2 === 0 ? -1 : 1;
          segs[i].sprite = { side: side, kind: t.theme, off: 1.4 + rng() * 1.2, h: 0.6 + rng() * 0.8 };
          if (i + 1 < segs.length && rng() < 0.5) segs[i + 1].sprite = { side: -side, kind: t.theme, off: 1.5 + rng() * 1.5, h: 0.5 + rng() * 0.8 };
        }
      }
      function findSeg(z) { return segs[Math.floor(((z % trackLen) + trackLen) % trackLen / SEG) % segs.length]; }
      function loadTrack(i) {
        trackIdx = i; track = TRACKS[i]; buildTrack(track);
        music = K.music(SONGS[i]);
        player = { z: 0, x: 0, speed: 0, lap: 1, nitro: 30, offroad: false, spin: 0, bump: 0, steer: 0 };
        rivals = [];
        var cols = ["#ffcf56", "#7dfff0", "#b07aff", "#7dff7d", "#ff9f1a", "#9ad0ff", "#ffffff"];
        for (var r = 0; r < 7; r++) {
          rivals.push({ z: 1200 + r * 900 + (r % 2) * 300, x: (r % 2 ? 0.45 : -0.45) + (rng() - 0.5) * 0.2, speed: 0, max: 0.78 + rng() * 0.12 + i * 0.02, col: cols[r], lap: 1, name: r });
        }
        items = [];
        for (var k = 0; k < 10; k++) items.push({ z: 3000 + k * Math.floor(trackLen / 10), x: (rng() - 0.5) * 1.4, kind: rng() < 0.6 ? "nitro" : "coin", taken: 0 });
        state = "intro"; stateT = 170; countdown = 0; raceTime = 0; lapStart = 0; bestLap = 0; finished = false;
      }
      loadTrack(0);

      var maxSpeed = SEG * 60 / 3.2 / 60 * 1.0; // units per frame
      maxSpeed = 210;

      function endRace(msg, win) {
        over = true;
        if (win) K.snd.win(); else K.snd.over();
        setTimeout(function () { opts.onGameOver(score, msg); }, 1200);
      }

      return {
        dbg: function () { return { player: player, rivals: rivals, state: state, trackIdx: trackIdx, over: over, score: score, trackLen: trackLen, position: position, raceTime: raceTime }; },
        width: W, height: H,
        onPause: function (on) { pz.host(on); },
        onPointer: function (nx, ny, type) {
          if (type === "down" && pz.pointer(nx, ny, type, W, H)) return;
        },
        update: function (inp) {
          if (pz.paused) return;
          frame++; fx.step(0.05); fl.step();
          if (over) return;
          music.tick();
          if (state === "intro") {
            stateT--;
            if (stateT <= 0 || edge(inp, "a")) { state = "count"; countdown = 180; }
            return;
          }
          if (state === "count") {
            countdown--;
            if (countdown % 60 === 0 && countdown > 0) K.tone(440, 0.15, "square", 0.06);
            if (countdown <= 0) { state = "race"; K.tone(880, 0.4, "square", 0.07); }
            // allow revving
            return;
          }
          if (state === "next") {
            stateT--;
            if (stateT <= 0 || edge(inp, "a")) {
              if (trackIdx >= TRACKS.length - 1) { endRace("Circuit Champion! All 3 tracks won", true); return; }
              loadTrack(trackIdx + 1);
            }
            return;
          }
          raceTime++;
          var dt = 1 / 60;
          var accel = maxSpeed / 130, braking = -maxSpeed / 70, decel = -maxSpeed / 320;
          var seg = findSeg(player.z + 300);
          var speedPct = player.speed / maxSpeed;
          var nitroOn = (inp.b || inp.p2B) && player.nitro > 0 && player.speed > maxSpeed * 0.3;
          if (player.spin > 0) { player.spin--; player.speed *= 0.96; }
          else {
            if (inp.up || inp.a) player.speed += accel * (nitroOn ? 1.6 : 1);
            else if (inp.down) player.speed += braking;
            else player.speed += decel;
            var steer = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
            player.steer += (steer - player.steer) * 0.25;
            player.x += player.steer * dt * 2.4 * speedPct * (nitroOn ? 0.9 : 1);
            player.x -= dt * 2.2 * speedPct * seg.curve * 0.32;
          }
          if (nitroOn) { player.nitro -= 0.7; if (frame % 3 === 0) fx.burst(W / 2 + player.steer * 10, H - 40, ["#2be8ff", "#fff", "#ff3fa4"], 2, 2, { life: 14 }); }
          var top = nitroOn ? maxSpeed * 1.28 : maxSpeed;
          player.speed = clamp(player.speed, 0, top);
          if (!nitroOn && player.speed > maxSpeed) player.speed -= accel * 1.5;
          // offroad
          player.offroad = Math.abs(player.x) > 1;
          if (player.offroad && player.speed > maxSpeed * 0.45) player.speed -= accel * 2.2;
          if (Math.abs(player.x) > 2.2) { player.x = Math.sign(player.x) * 2.2; player.speed *= 0.9; }
          if (player.offroad && frame % 4 === 0 && speedPct > 0.2) fx.burst(W / 2 + (player.x > 0 ? 60 : -60), H - 30, track.theme === "space" ? "#7d8aff" : "#8a7a5a", 2, 1.5, { life: 16 });

          var prevZ = player.z;
          player.z += player.speed;
          if (player.z >= trackLen * player.lap) {
            var lapT = raceTime - lapStart; lapStart = raceTime;
            if (!bestLap || lapT < bestLap) bestLap = lapT;
            player.lap++;
            if (player.lap > track.laps) {
              finished = true;
              var pos = 1;
              rivals.forEach(function (rv) { if ((rv.lap - 1) * trackLen + rv.z > track.laps * trackLen) pos++; });
              position = pos;
              var bonus = [0, 3000, 2000, 1200, 800, 500, 300, 200, 100][pos] || 100;
              score += bonus + Math.max(0, 1200 - Math.floor(raceTime / 6));
              state = "next"; stateT = 260;
              results = { pos: pos };
              if (pos <= 3) K.snd.win(); else { K.snd.over(); }
              if (pos > 4 && trackIdx >= 0) { /* still advances; standings */ }
              return;
            }
            fl.add(W / 2, 90, player.lap === track.laps ? "FINAL LAP!" : "LAP " + player.lap + "/" + track.laps, "#fff27a", 22);
            K.snd.levelup();
          }

          // rivals
          rivals.forEach(function (rv) {
            var target = maxSpeed * rv.max;
            var dz = ((rv.z - player.z) % trackLen + trackLen) % trackLen;
            // rubber band
            if (dz > trackLen / 2) dz -= trackLen;
            if (dz > 6000) target *= 1.08; else if (dz < -3000) target *= 0.94;
            rv.speed += (target - rv.speed) * 0.02;
            var rs = findSeg(rv.z);
            rv.x += (Math.sin(frame * 0.01 + rv.name * 2) * 0.004) - rs.curve * 0.0006 * rv.speed / maxSpeed;
            rv.x = clamp(rv.x, -0.85, 0.85);
            // avoid player
            var rel = rv.z - (player.z % trackLen);
            if (rel > -100 && rel < 400 && Math.abs(rv.x - player.x) < 0.3) rv.x += (rv.x > player.x ? 0.02 : -0.02);
            rv.z += rv.speed;
            if (rv.z >= trackLen) { rv.z -= trackLen; rv.lap++; }
            // collision
            var pz2 = player.z % trackLen;
            var d = Math.abs(rv.z - pz2);
            if (d > trackLen / 2) d = trackLen - d;
            if (d < 220 && Math.abs(rv.x - player.x) < 0.32 && player.speed > rv.speed * 0.5) {
              player.speed = Math.min(player.speed, rv.speed * 0.85);
              player.x += (player.x < rv.x ? -0.08 : 0.08);
              if (player.bump <= 0) { player.bump = 20; sh.hit(4, 8); K.snd.hit(); }
            }
          });
          if (player.bump > 0) player.bump--;
          // items
          items.forEach(function (it) {
            if (it.taken > 0) { it.taken--; return; }
            var pz2 = player.z % trackLen;
            var d = it.z - pz2; if (d < -trackLen / 2) d += trackLen;
            if (d > -150 && d < 150 && Math.abs(it.x - player.x) < 0.3) {
              it.taken = 400;
              if (it.kind === "nitro") { player.nitro = Math.min(100, player.nitro + 35); fl.add(W / 2, H - 110, "NITRO +", "#2be8ff", 14); }
              else { score += 150; fl.add(W / 2, H - 110, "+150", "#ffcf56", 14); }
              K.snd.coin();
            }
          });
          // position
          var pz3 = (player.lap - 1) * trackLen + (player.z % trackLen);
          position = 1;
          rivals.forEach(function (rv) { if ((rv.lap - 1) * trackLen + rv.z > pz3 + (player.lap > 1 || player.z > 0 ? 0 : 0) + 0 && rv.lap >= 1) { var rz = (rv.lap - 1) * trackLen + rv.z; if (rz > pz3) position++; } });
          score += player.speed > 10 ? 1 : 0;
          opts.onHud({ score: score, extra: track.name + " · Lap " + Math.min(player.lap, track.laps) + "/" + track.laps + " · Pos " + position + "/8 · " + Math.round(speedPct * 320) + " km/h" });
        },
        draw: function (ctx) {
          ctx.save(); sh.apply(ctx);
          var horizon = H * 0.42;
          // sky
          K.vgrad(ctx, 0, 0, W, horizon + 2, [[0, track.sky[0]], [0.6, track.sky[1]], [1, track.sky[2]]]);
          // stars
          for (var s = 0; s < 50; s++) { var sx = (s * 97) % W, sy = (s * 53) % (horizon - 30); ctx.fillStyle = "rgba(255,255,255," + (0.3 + ((s * 7) % 5) / 10) + ")"; ctx.fillRect(sx, sy, 1.5, 1.5); }
          var pseg = findSeg(player.z);
          var pperc = (player.z % SEG) / SEG;
          var px = player.x * ROADW;
          // parallax background offset by curve accumulation
          var bgShift = 0;
          for (var q = 0; q < pseg.idx; q++) bgShift += segs[q].curve;
          bgShift = bgShift * 6 + player.x * 10;
          if (track.theme === "city") {
            // moon
            K.glow(ctx, W * 0.2, 58, 44, "rgba(255,230,200,0.25)"); K.circle(ctx, W * 0.2, 58, 15, "#fff1d6");
            for (var layer = 0; layer < 2; layer++) {
              var off = (bgShift * (layer ? 0.6 : 0.3)) % 60;
              for (var b = -2; b < 12; b++) {
                var bx = b * 60 - off, bh = 30 + ((b * 37 + layer * 11) % 50) + layer * 10;
                ctx.fillStyle = layer ? "#120c2a" : "#1c1440";
                ctx.fillRect(bx, horizon - bh, 44, bh + 2);
                ctx.fillStyle = layer ? "rgba(255,210,120,0.7)" : "rgba(120,220,255,0.45)";
                for (var wy = horizon - bh + 6; wy < horizon - 6; wy += 9) for (var wx = bx + 5; wx < bx + 38; wx += 9) if (((wx * 3 + wy * 7 + b) % 5) < 2) ctx.fillRect(wx, wy, 4, 5);
              }
            }
          } else if (track.theme === "canyon") {
            K.glow(ctx, W * 0.3, horizon - 10, 90, "rgba(255,140,80,0.35)"); K.circle(ctx, W * 0.3, horizon - 6, 26, "#ffb070");
            for (var m = 0; m < 2; m++) {
              ctx.fillStyle = m ? "#2a1020" : "#3a1830";
              ctx.beginPath(); ctx.moveTo(0, horizon);
              var off2 = (bgShift * (m ? 0.7 : 0.35));
              for (var mx = 0; mx <= W; mx += 20) { var hh = 20 + Math.abs(Math.sin((mx + off2) * 0.013 + m)) * 50 + Math.abs(Math.sin((mx + off2) * 0.041)) * 15; ctx.lineTo(mx, horizon - hh + m * 8); }
              ctx.lineTo(W, horizon); ctx.fill();
            }
          } else {
            K.glow(ctx, W * 0.2, 58, 70, "rgba(125,255,240,0.18)");
            ctx.fillStyle = "#3a6a9a"; ctx.beginPath(); ctx.arc(W * 0.2, 58, 24, 0, TAU); ctx.fill();
            ctx.fillStyle = "#7fb0d8"; ctx.beginPath(); ctx.arc(W * 0.2 - 7, 51, 6, 0, TAU); ctx.fill();
            ctx.strokeStyle = "rgba(200,230,255,0.5)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(W * 0.2, 60, 42, 10, -0.3, 0, TAU); ctx.stroke();
            // nebula
            K.glow(ctx, W * 0.2 - (bgShift * 0.2) % 100, 70, 90, "rgba(255,63,164,0.18)");
          }
          // ground
          ctx.fillStyle = track.ground[0]; ctx.fillRect(0, horizon, W, H - horizon);

          // road segments
          var baseZ = player.z - pperc * SEG;
          var camY = CAMH + K.lerp(pseg.p1y, pseg.p2y, pperc);
          var x = 0, dx = -(pseg.curve * pperc);
          var maxy = H;
          var drawn = [];
          for (var n = 0; n < DRAW; n++) {
            var sg = segs[(pseg.idx + n) % segs.length];
            var looped = (pseg.idx + n) >= segs.length;
            var z1 = n * SEG - pperc * SEG, z2 = (n + 1) * SEG - pperc * SEG;
            if (z1 < 1) z1 = 1;
            var yOff1 = (looped && sg.idx < pseg.idx ? 0 : 0);
            var p1 = project(x, sg.p1y - camY, z1, px);
            var p2 = project(x + dx, sg.p2y - camY, z2, px);
            x += dx; dx += sg.curve;
            sg._p1 = p1; sg._p2 = p2; sg._clip = maxy;
            if (p2.y >= p1.y || p2.y >= maxy) { drawn.push(null); continue; }
            drawn.push(sg);
            var fog = n / DRAW;
            // ground stripes
            ctx.fillStyle = (Math.floor(sg.idx / 3) % 2) ? track.ground[0] : track.ground[1];
            ctx.fillRect(0, p2.y, W, p1.y - p2.y + 0.5);
            var rumble = Math.floor(sg.idx / 3) % 2 ? "#f4f4f4" : "#ff3f6a";
            quad(ctx, p1.x - p1.w * 1.18, p1.y, p1.x + p1.w * 1.18, p1.y, p2.x + p2.w * 1.18, p2.y, p2.x - p2.w * 1.18, p2.y, rumble);
            quad(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, (Math.floor(sg.idx / 3) % 2) ? track.road[0] : track.road[1]);
            // neon edge lines
            var neon = track.theme === "space" ? "#7dfff0" : track.theme === "canyon" ? "#ff9f5a" : "#ff3fa4";
            quad(ctx, p1.x - p1.w * 1.0, p1.y, p1.x - p1.w * 0.95, p1.y, p2.x - p2.w * 0.95, p2.y, p2.x - p2.w * 1.0, p2.y, neon);
            quad(ctx, p1.x + p1.w * 0.95, p1.y, p1.x + p1.w * 1.0, p1.y, p2.x + p2.w * 1.0, p2.y, p2.x + p2.w * 0.95, p2.y, neon);
            if (Math.floor(sg.idx / 3) % 2 === 0) {
              quad(ctx, p1.x - p1.w * 0.015, p1.y, p1.x + p1.w * 0.015, p1.y, p2.x + p2.w * 0.015, p2.y, p2.x - p2.w * 0.015, p2.y, "#e8e8f0");
            }
            // start line
            if (sg.idx === 1 && p1.y - p2.y < 14 && p1.y < H - 30) (function(){ var q1 = p1, q2 = p2; var my = (p1.y + p2.y) / 2; p1 = { x: p1.x, y: my + 3, w: p1.w }; p2 = { x: p2.x, y: my - 3, w: p2.w }; for (var ck = 0; ck < 10; ck++) { var a0 = -1 + ck * 0.2, a1 = a0 + 0.2; quad(ctx, p1.x + p1.w * a0, p1.y, p1.x + p1.w * a1, p1.y, p2.x + p2.w * a1, p2.y, p2.x + p2.w * a0, p2.y, ck % 2 ? "#ffffff" : "#222222"); } })(); if (false) quad(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, sg.idx % 2 ? "#ffffff" : "#222222");
            if (fog > 0.55) { ctx.fillStyle = track.fog; ctx.globalAlpha = (fog - 0.55) * 1.6; ctx.fillRect(0, p2.y, W, p1.y - p2.y + 0.5); ctx.globalAlpha = 1; }
            maxy = p2.y;
          }
          function project(wx, wy, wz, camX) {
            var cz = Math.max(1, wz);
            var scale = CAMD / cz * 300;
            return { x: W / 2 + scale * (wx - camX) * W / 2 / 1 * 0.001 * 1 * 1 * 1 * 1 * (1) * 1 + 0, y: horizon - scale * wy * (H / 2) / 1 * 0.001 * 1 + 0, w: scale * ROADW * W / 2 * 0.001, scale: scale, _z: wz };
          }
          function quad(ctx, x1, y1, x2, y2, x3, y3, x4, y4, col) {
            ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4); ctx.closePath(); ctx.fill();
          }
          // sprites & cars from far to near
          var pz4 = player.z % trackLen;
          for (var n2 = DRAW - 1; n2 >= 1; n2--) {
            var sg2 = segs[(pseg.idx + n2) % segs.length];
            if (!drawn[n2]) continue;
            var p1b = sg2._p1;
            if (sg2.sprite) {
              var sp = sg2.sprite;
              var sc = p1b.scale * 1.0;
              var sx2 = p1b.x + p1b.scale * ROADW * sp.side * sp.off * W / 2 * 0.001;
              var sy2 = p1b.y;
              var hgt = sc * 900 * sp.h * H / 2 * 0.001 * 1.2;
              if (hgt > 1 && sx2 > -100 && sx2 < W + 100) drawSprite(ctx, sp, sx2, sy2, hgt, sg2._clip);
            }
            // rivals on this segment
            rivals.forEach(function (rv) {
              var rseg = findSeg(rv.z);
              if (rseg.idx !== sg2.idx) return;
              var ahead = rv.z - pz4; if (ahead < -trackLen / 2) ahead += trackLen;
              if (ahead < 0 || ahead > DRAW * SEG) return;
              var perc = (rv.z % SEG) / SEG;
              var cx = K.lerp(sg2._p1.x, sg2._p2.x, perc), cy = K.lerp(sg2._p1.y, sg2._p2.y, perc);
              var scl = K.lerp(sg2._p1.scale, sg2._p2.scale, perc);
              var rx = cx + scl * rv.x * ROADW * W / 2 * 0.001;
              var cw = scl * 420 * W / 2 * 0.001;
              if (cw > 2) drawCar(ctx, rx, cy, cw, rv.col, false, 0, sg2._clip);
            });
            items.forEach(function (it) {
              if (it.taken > 0) return;
              var iseg = findSeg(it.z);
              if (iseg.idx !== sg2.idx) return;
              var ahead2 = it.z - pz4; if (ahead2 < -trackLen / 2) ahead2 += trackLen;
              if (ahead2 < 0) return;
              var perc2 = (it.z % SEG) / SEG;
              var cx2 = K.lerp(sg2._p1.x, sg2._p2.x, perc2), cy2 = K.lerp(sg2._p1.y, sg2._p2.y, perc2);
              var scl2 = K.lerp(sg2._p1.scale, sg2._p2.scale, perc2);
              var ix = cx2 + scl2 * it.x * ROADW * W / 2 * 0.001;
              var iw = scl2 * 200 * W / 2 * 0.001;
              if (iw < 1.5) return;
              var bob = Math.sin(frame * 0.1 + it.z) * iw * 0.2;
              if (it.kind === "nitro") { K.glow(ctx, ix, cy2 - iw + bob, iw * 2, "rgba(43,232,255,0.5)"); ctx.fillStyle = "#2be8ff"; ctx.beginPath(); ctx.moveTo(ix, cy2 - iw * 2 + bob); ctx.lineTo(ix + iw * 0.7, cy2 - iw + bob); ctx.lineTo(ix, cy2 + bob); ctx.lineTo(ix - iw * 0.7, cy2 - iw + bob); ctx.fill(); }
              else { K.glow(ctx, ix, cy2 - iw + bob, iw * 1.6, "rgba(255,207,86,0.5)"); K.circle(ctx, ix, cy2 - iw + bob, iw * 0.7, "#ffcf56"); K.circle(ctx, ix, cy2 - iw + bob, iw * 0.4, "#fff1b0"); }
            });
          }
          function drawSprite(ctx, sp, sx, sy, h, clip) {
            ctx.save();
            if (clip < sy) { ctx.beginPath(); ctx.rect(0, 0, W, clip); ctx.clip(); }
            if (sp.kind === "city") {
              var w = h * 0.12;
              ctx.fillStyle = "#555"; ctx.fillRect(sx - w / 2, sy - h, w, h);
              K.glow(ctx, sx, sy - h, h * 0.35, "rgba(255,220,150,0.55)");
              ctx.fillStyle = "#fff1c0"; ctx.fillRect(sx - w * 1.6, sy - h - w * 0.8, w * 3.2, w * 1.2);
            } else if (sp.kind === "canyon") {
              ctx.fillStyle = "#5a2a24"; ctx.beginPath(); ctx.moveTo(sx - h * 0.5, sy); ctx.lineTo(sx - h * 0.3, sy - h * 0.8); ctx.lineTo(sx + h * 0.1, sy - h); ctx.lineTo(sx + h * 0.45, sy - h * 0.5); ctx.lineTo(sx + h * 0.5, sy); ctx.fill();
              ctx.fillStyle = "#7a3a2a"; ctx.beginPath(); ctx.moveTo(sx - h * 0.3, sy - h * 0.8); ctx.lineTo(sx + h * 0.1, sy - h); ctx.lineTo(sx + h * 0.05, sy - h * 0.6); ctx.fill();
            } else {
              ctx.fillStyle = "#8888aa"; ctx.fillRect(sx - h * 0.03, sy - h * 0.7, h * 0.06, h * 0.7);
              K.glow(ctx, sx, sy - h * 0.75, h * 0.4, "rgba(125,255,240,0.6)");
              ctx.fillStyle = "#1a2a4a"; K.rr(ctx, sx - h * 0.25, sy - h * 0.72, h * 0.5, h * 0.08, 3); ctx.fill();
              K.circle(ctx, sx, sy - h * 0.78, h * 0.07, "#bfffff");
            }
            ctx.restore();
          }
          function drawCar(ctx, cx, cy, cw, col, isPlayer, steer, clip) {
            ctx.save();
            if (clip && clip < cy) { ctx.beginPath(); ctx.rect(0, 0, W, clip); ctx.clip(); }
            var ch = cw * 0.55;
            ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.beginPath(); ctx.ellipse(cx, cy, cw * 0.55, ch * 0.18, 0, 0, TAU); ctx.fill();
            // wheels
            ctx.fillStyle = "#0a0a10"; ctx.fillRect(cx - cw * 0.52, cy - ch * 0.55, cw * 0.14, ch * 0.5); ctx.fillRect(cx + cw * 0.38, cy - ch * 0.55, cw * 0.14, ch * 0.5);
            // body
            var bg = ctx.createLinearGradient(0, cy - ch, 0, cy); bg.addColorStop(0, K.shade(col, 1.25)); bg.addColorStop(1, K.shade(col, 0.7));
            ctx.fillStyle = bg; K.rr(ctx, cx - cw * 0.46, cy - ch * 0.72, cw * 0.92, ch * 0.62, cw * 0.08); ctx.fill();
            // cabin
            ctx.fillStyle = "#10142a"; K.rr(ctx, cx - cw * 0.28 + steer * cw * 0.03, cy - ch * 1.05, cw * 0.56, ch * 0.42, cw * 0.08); ctx.fill();
            ctx.fillStyle = "rgba(160,220,255,0.35)"; ctx.fillRect(cx - cw * 0.22, cy - ch * 0.98, cw * 0.44, ch * 0.1);
            // spoiler
            ctx.fillStyle = K.shade(col, 0.55); ctx.fillRect(cx - cw * 0.42, cy - ch * 0.95, cw * 0.84, ch * 0.08);
            // tail lights
            ctx.fillStyle = "#ff3050"; ctx.fillRect(cx - cw * 0.42, cy - ch * 0.55, cw * 0.2, ch * 0.14); ctx.fillRect(cx + cw * 0.22, cy - ch * 0.55, cw * 0.2, ch * 0.14);
            K.glow(ctx, cx - cw * 0.32, cy - ch * 0.48, cw * 0.25, "rgba(255,48,80,0.45)"); K.glow(ctx, cx + cw * 0.32, cy - ch * 0.48, cw * 0.25, "rgba(255,48,80,0.45)");
            if (isPlayer) { ctx.fillStyle = "#ffffff"; ctx.fillRect(cx - cw * 0.04, cy - ch * 0.7, cw * 0.08, ch * 0.55); }
            ctx.restore();
          }
          // player car
          var bounce = player.speed > 0 ? Math.sin(frame * 0.6) * (player.offroad ? 2.5 : 0.8) * (player.speed / maxSpeed) : 0;
          var pcx = W / 2 + player.steer * 6;
          if (player.spin > 0) pcx += Math.sin(player.spin * 0.8) * 10;
          if (state !== "next" || true) drawCar(ctx, pcx, H - 22 + bounce, 110, "#ff3fa4", true, player.steer, 0);
          if (player.nitro > 0 && (false)) {}
          // speed lines when fast
          if (player.speed > maxSpeed * 0.85 && !K.reduced()) {
            ctx.strokeStyle = "rgba(255,255,255,0.18)"; ctx.lineWidth = 2;
            for (var sl = 0; sl < 8; sl++) { var yy = horizon + ((frame * 9 + sl * 47) % (H - horizon)); var xx = sl < 4 ? 10 + sl * 18 : W - 10 - (sl - 4) * 18; ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + (sl < 4 ? -6 : 6), yy + 26); ctx.stroke(); }
          }
          fx.draw(ctx); fl.draw(ctx);

          // HUD
          ctx.fillStyle = "rgba(6,4,12,0.7)"; K.rr(ctx, 8, 8, 150, 44, 8); ctx.fill();
          K.text(ctx, "LAP " + Math.min(player.lap, track.laps) + "/" + track.laps, 16, 26, 13, "#fff", "left");
          K.text(ctx, "POS " + position + "/8", 16, 45, 13, position <= 3 ? "#7dff7d" : "#ffcf56", "left");
          K.text(ctx, track.name, W / 2, 24, 13, "#fff");
          var secs = raceTime / 60;
          K.text(ctx, fmt(secs), W / 2, 42, 12, "#bfe8ff");
          ctx.fillStyle = "rgba(6,4,12,0.7)"; K.rr(ctx, W - 158, 8, 112, 44, 8); ctx.fill();
          K.text(ctx, Math.round(player.speed / maxSpeed * 320) + " km/h", W - 150, 26, 13, "#fff", "left");
          ctx.fillStyle = "#1a2a40"; K.rr(ctx, W - 150, 34, 96, 8, 4); ctx.fill();
          ctx.fillStyle = "#2be8ff"; K.rr(ctx, W - 150, 34, Math.max(2, 96 * player.nitro / 100), 8, 4); ctx.fill();
          
          function fmt(s) { var m = Math.floor(s / 60), ss = s - m * 60; return m + ":" + (ss < 10 ? "0" : "") + ss.toFixed(1); }

          if (state === "intro") {
            ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillRect(0, H / 2 - 50, W, 100);
            K.text(ctx, "TRACK " + (trackIdx + 1) + "/3", W / 2, H / 2 - 22, 14, "#2be8ff");
            K.text(ctx, track.name, W / 2, H / 2 + 6, 28, "#fff27a");
            K.text(ctx, track.laps + " laps · finish top 4 to earn a podium bonus", W / 2, H / 2 + 32, 12, "#fff");
          }
          if (state === "count") {
            var c = Math.ceil(countdown / 60);
            K.text(ctx, c > 0 ? String(c) : "GO!", W / 2, H / 2, 60, c > 0 ? "#fff27a" : "#7dff7d");
          }
          if (state === "next" && results) {
            ctx.fillStyle = "rgba(0,0,0,0.62)"; ctx.fillRect(0, H / 2 - 60, W, 120);
            K.text(ctx, results.pos === 1 ? "WINNER!" : "FINISHED P" + results.pos, W / 2, H / 2 - 14, 32, results.pos <= 3 ? "#fff27a" : "#ff9f1a");
            K.text(ctx, track.name + " · best lap " + fmt(bestLap / 60), W / 2, H / 2 + 14, 13, "#fff");
            K.text(ctx, trackIdx >= TRACKS.length - 1 ? "Circuit complete!" : "Next: " + TRACKS[trackIdx + 1].name, W / 2, H / 2 + 38, 13, "#2be8ff");
          }
          K.scan(ctx, W, H);
          ctx.restore();
          pz.draw(ctx, W, H);
        }
      };
    }
  });
})();

/* EdgeVision Arcade — v49 flagship: Starlit Deck (deckbuilding card battler). Original. */
(function () {
  "use strict";
  var G = window.EV_ARCADE_GAMES;
  if (!G || !G.plusKit) return;
  var K = G.plusKit;
  var clamp = K.clamp, TAU = K.TAU;

  K.add({
    id: "starlit-deck", title: "Starlit Deck", floor: "00s", category: "puzzles", twoPlayer: false,
    icon: "🃏", color: "#a270ff", marquee: "linear-gradient(135deg,#a270ff,#2be8ff)",
    controls: "dpad-ab", hint: "◀ ▶ choose a card · A play it · ▲ end turn · ▼ view deck · B use potion · Beat 3 acts and the Eclipse Sovereign!",
    ticketRate: 0.03,
    create: function (opts) {
      var W = 480, H = 360;
      var rng = K.rng(opts.seed || 5);
      var fx = K.fx(), fl = K.floats(), sh = K.shake(), edge = K.edges(), pz = K.pauseCtl();
      var music = K.music({ bpm: 96, vol: 0.7, wave: "triangle", bassWave: "triangle", bass: [45,0,0,45,52,0,0,0, 43,0,0,43,50,0,0,0, 41,0,0,41,48,0,0,0, 40,0,43,0,47,0,50,0], lead: [69,0,72,0,76,0,72,0, 67,0,71,0,74,0,71,0, 65,0,69,0,72,0,69,0, 64,0,67,0,71,0,74,76], drums: "k.....s.....k...s." });
      var saved = K.load("starlit-deck") || {};

      var CARDS = {
        strike: { name: "Star Strike", cost: 1, type: "atk", dmg: 6, text: "Deal 6" },
        strike2: { name: "Star Strike+", cost: 1, type: "atk", dmg: 9, text: "Deal 9" },
        guard: { name: "Moon Guard", cost: 1, type: "def", blk: 5, text: "Gain 5 block" },
        guard2: { name: "Moon Guard+", cost: 1, type: "def", blk: 8, text: "Gain 8 block" },
        twin: { name: "Twin Comets", cost: 1, type: "atk", dmg: 3, hits: 2, text: "Deal 3 twice" },
        bash: { name: "Meteor Bash", cost: 2, type: "atk", dmg: 9, vuln: 2, text: "Deal 9 · Vulnerable 2" },
        nova: { name: "Nova Burst", cost: 2, type: "atk", dmg: 7, all: true, text: "Deal 7 to all" },
        barrier: { name: "Aurora Wall", cost: 2, type: "def", blk: 12, text: "Gain 12 block" },
        focus: { name: "Star Focus", cost: 0, type: "skill", draw: 2, text: "Draw 2 cards" },
        mend: { name: "Gentle Light", cost: 1, type: "skill", heal: 5, exhaust: true, text: "Heal 5 · Exhaust" },
        venom: { name: "Comet Dust", cost: 1, type: "atk", dmg: 4, weak: 2, text: "Deal 4 · Weak 2" },
        surge: { name: "Solar Surge", cost: 0, type: "skill", energy: 2, exhaust: true, text: "+2 energy · Exhaust" },
        cleave: { name: "Orbit Cleave", cost: 1, type: "atk", dmg: 5, all: true, text: "Deal 5 to all" },
        riposte: { name: "Riposte", cost: 1, type: "def", blk: 4, dmg: 4, text: "4 block · Deal 4" },
        lance: { name: "Star Lance", cost: 3, type: "atk", dmg: 24, text: "Deal 24" }
      };
      var REWARDS = ["twin", "bash", "nova", "barrier", "focus", "mend", "venom", "surge", "cleave", "riposte", "lance"];
      var FOES = {
        moth: { name: "Dust Moth", hp: 16, art: "moth", acts: [["atk", 5], ["atk", 5], ["blk", 5]] },
        sprite: { name: "Glimmer Sprite", hp: 13, art: "sprite", acts: [["atk", 4], ["buff", 2], ["atk", 7]] },
        beetle: { name: "Shell Beetle", hp: 24, art: "beetle", acts: [["blk", 6], ["atk", 8], ["atk", 6]] },
        wisp: { name: "Night Wisp", hp: 18, art: "wisp", acts: [["weak", 2], ["atk", 6], ["atk", 6]] },
        golem: { name: "Moon Golem", hp: 40, art: "golem", boss: true, acts: [["atk", 10], ["blk", 10], ["atk", 7, 2], ["buff", 3]] },
        knight: { name: "Eclipse Knight", hp: 52, art: "knight", boss: true, acts: [["atk", 12], ["atk", 6, 2], ["blk", 12], ["weak", 2]] },
        sovereign: { name: "Eclipse Sovereign", hp: 80, art: "sovereign", boss: true, acts: [["atk", 9, 2], ["buff", 3], ["atk", 16], ["blk", 14], ["weak", 3]] }
      };
      var ACTS = [
        { name: "ACT I · FIREFLY WOODS", fights: [["moth"], ["sprite", "sprite"], ["moth", "sprite"], ["beetle"], ["golem"]] },
        { name: "ACT II · MOONLIT MARSH", fights: [["beetle", "moth"], ["wisp", "sprite"], ["wisp", "wisp"], ["beetle", "beetle"], ["knight"]] },
        { name: "ACT III · ECLIPSE SPIRE", fights: [["knight"], ["golem", "wisp"], ["beetle", "wisp", "sprite"], ["sovereign"]] }
      ];

      var deck = ["strike", "strike", "strike", "strike", "guard", "guard", "guard", "guard", "bash", "mend"];
      var draw = [], disc = [], hand = [], exhaust = [];
      var p = { hp: 60, maxHp: 60, blk: 0, energy: 3, weak: 0, vuln: 0, potions: 2, str: 0 };
      var foes = [], act = 0, fight = 0, turn = 1, sel = 0, score = 0, over = false, frame = 0;
      var state = "intro", stateT = 150, reward = null, rsel = 0, target = 0, msg = "", enemyTurnT = 0, queue = [], won = false;
      var showDeck = false;

      function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = (rng() * (i + 1)) | 0; var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
      function startFight() {
        var list = ACTS[act].fights[fight];
        foes = list.map(function (id, i) {
          var f = FOES[id];
          var hp = Math.round(f.hp * (1 + act * 0.1));
          return { id: id, name: f.name, hp: hp, maxHp: hp, blk: 0, str: 0, weak: 0, vuln: 0, ai: (rng() * f.acts.length) | 0, art: f.art, boss: f.boss, x: 0, flash: 0, dead: false };
        });
        layoutFoes();
        draw = shuffle(deck.slice()); disc = []; hand = []; exhaust = [];
        p.blk = 0; p.weak = 0; p.vuln = 0; turn = 1;
        startTurn();
        state = "fight";
      }
      function layoutFoes() {
        var alive = foes;
        var n = alive.length;
        alive.forEach(function (f, i) { f.x = n === 1 ? 350 : n === 2 ? 300 + i * 110 : 262 + i * 84; });
      }
      function drawCards(n) {
        for (var i = 0; i < n; i++) {
          if (!draw.length) { if (!disc.length) return; draw = shuffle(disc); disc = []; }
          if (hand.length >= 9) return;
          hand.push(draw.pop());
        }
      }
      function startTurn() {
        p.blk = 0; p.energy = 3;
        hand.forEach(function (c) { disc.push(c); }); hand = [];
        drawCards(5); sel = 0;
        foes.forEach(function (f) { if (!f.dead) f.blk = 0; });
        K.snd.blip();
      }
      function intentOf(f) { var a = FOES[f.id].acts[f.ai % FOES[f.id].acts.length]; return a; }
      function dmgTo(f, d) {
        if (f.dead) return;
        if (p.weak > 0) d = Math.floor(d * 0.75);
        d += p.str;
        if (f.vuln > 0) d = Math.floor(d * 1.5);
        var b = Math.min(f.blk, d); f.blk -= b; d -= b;
        f.hp -= d; f.flash = 10;
        fl.add(f.x, 120, String(d), d > 0 ? "#ff5c8a" : "#9ad0ff", 18);
        if (d > 0) { K.snd.hit(); sh.hit(3, 6); fx.burst(f.x, 150, ["#fff", "#ffcf56"], 10, 3); } else K.tone(300, 0.08, "triangle", 0.05);
        if (f.hp <= 0) {
          f.hp = 0; f.dead = true; score += f.boss ? 600 : 120;
          fx.burst(f.x, 150, ["#c9a0ff", "#fff", "#7dfff0"], 30, 4); fx.ring(f.x, 150, "#fff", 50); K.snd.boom();
        }
      }
      function aliveFoes() { return foes.filter(function (f) { return !f.dead; }); }
      function playCard(i) {
        var id = hand[i], c = CARDS[id];
        if (!c) return;
        if (c.cost > p.energy) { fl.add(110, 250, "NOT ENOUGH ENERGY", "#ff9f1a", 12); K.tone(160, 0.08, "square", 0.04); return; }
        p.energy -= c.cost;
        hand.splice(i, 1);
        if (c.exhaust) exhaust.push(id); else disc.push(id);
        K.tone(700, 0.08, "triangle", 0.05, 1000);
        var hits = c.hits || 1;
        if (c.dmg) {
          for (var h = 0; h < hits; h++) {
            if (c.all) foes.forEach(function (f) { dmgTo(f, c.dmg); });
            else { var t = foes[target]; if (!t || t.dead) t = aliveFoes()[0]; if (t) dmgTo(t, c.dmg); }
          }
        }
        if (c.blk) { p.blk += c.blk; K.tone(400, 0.1, "sine", 0.05, 600); fl.add(100, 130, "+" + c.blk + " BLOCK", "#9ad0ff", 13); }
        if (c.heal) { p.hp = Math.min(p.maxHp, p.hp + c.heal); fl.add(100, 120, "+" + c.heal + " HP", "#7dff7d", 14); K.snd.power(); }
        if (c.draw) drawCards(c.draw);
        if (c.energy) p.energy += c.energy;
        if (c.vuln || c.weak) {
          var apply = function (f) { if (f.dead) return; if (c.vuln) f.vuln += c.vuln; if (c.weak) f.weak += c.weak; };
          if (c.all) foes.forEach(apply); else { var t2 = foes[target]; if (!t2 || t2.dead) t2 = aliveFoes()[0]; if (t2) apply(t2); }
        }
        sel = clamp(sel, 0, Math.max(0, hand.length - 1));
        if (!aliveFoes().length) winFight();
      }
      function winFight() {
        score += 200 + p.hp * 2;
        K.snd.win();
        var last = fight >= ACTS[act].fights.length - 1;
        if (last && act >= ACTS.length - 1) {
          over = true; won = true; score += 2000;
          setTimeout(function () { opts.onGameOver(score, "The Eclipse Sovereign Falls!"); }, 1400);
          return;
        }
        // reward
        var pool = REWARDS.slice(), out = [];
        while (out.length < 3) out.push(pool.splice((rng() * pool.length) | 0, 1)[0]);
        reward = out; rsel = 0; state = "reward";
      }
      function nextFight() {
        fight++;
        if (fight >= ACTS[act].fights.length) { act++; fight = 0; p.hp = Math.min(p.maxHp, p.hp + 15); fl.add(W / 2, 100, "ACT " + (act + 1), "#fff27a"); }
        p.hp = Math.min(p.maxHp, p.hp + 4);
        startFight();
      }
      function endTurn() {
        state = "enemy"; enemyTurnT = 0;
        queue = aliveFoes().slice();
      }
      function enemyAct(f) {
        var a = intentOf(f);
        f.ai++;
        if (a[0] === "atk") {
          var times = a[2] || 1;
          for (var k = 0; k < times; k++) {
            var d = a[1] + f.str;
            if (f.weak > 0) d = Math.floor(d * 0.75);
            if (p.vuln > 0) d = Math.floor(d * 1.5);
            var b = Math.min(p.blk, d); p.blk -= b; d -= b;
            p.hp -= d;
            fl.add(100, 120 - k * 16, d > 0 ? "-" + d : "BLOCKED", d > 0 ? "#ff5c8a" : "#9ad0ff", 16);
            if (d > 0) { K.snd.hurt(); sh.hit(4, 8); fx.burst(100, 150, ["#ff5c8a", "#fff"], 10, 3); }
          }
        } else if (a[0] === "blk") { f.blk += a[1]; fl.add(f.x, 110, "+" + a[1] + " BLOCK", "#9ad0ff", 12); K.tone(400, 0.1, "sine", 0.04, 600); }
        else if (a[0] === "buff") { f.str += a[1]; fl.add(f.x, 110, "+" + a[1] + " STR", "#ff9f1a", 12); K.tone(300, 0.2, "sawtooth", 0.04, 500); }
        else if (a[0] === "weak") { p.weak += a[1]; fl.add(100, 110, "WEAKENED", "#c9a0ff", 12); K.tone(500, 0.2, "sine", 0.04, 250); }
        if (p.hp <= 0) {
          p.hp = 0; over = true; K.snd.over();
          setTimeout(function () { opts.onGameOver(score, "Defeated in " + ACTS[act].name.split(" · ")[0]); }, 1100);
        }
      }
      function finishEnemyTurn() {
        foes.forEach(function (f) { if (f.weak > 0) f.weak--; if (f.vuln > 0) f.vuln--; });
        if (p.weak > 0) p.weak--;
        if (p.vuln > 0) p.vuln--;
        turn++;
        startTurn();
        state = "fight";
      }
      startFight(); state = "intro";

      function cardAt(x, y) {
        if (y < 262) return -1;
        var n = hand.length; if (!n) return -1;
        var cw = Math.min(62, (W - 110) / n), total = cw * n;
        var x0 = 10;
        if (x < x0 || x > x0 + total) return -1;
        return Math.floor((x - x0) / cw);
      }

      return {
        dbg: function () { return { p: p, foes: foes, hand: hand, state: state, act: act, fight: fight, sel: sel, over: over, score: score, deck: deck, reward: reward }; },
        width: W, height: H,
        onPause: function (on) { pz.host(on); },
        onPointer: function (nx, ny, type) {
          if (type === "down" && pz.pointer(nx, ny, type, W, H)) return;
          if (type !== "down") return;
          var x = nx * W, y = ny * H;
          if (showDeck) { showDeck = false; return; }
          if (state === "intro") { state = "fight"; return; }
          if (state === "reward") {
            for (var i = 0; i < 3; i++) { var cx = 40 + i * 140; if (x > cx && x < cx + 120 && y > 100 && y < 270) { rsel = i; deck.push(reward[i]); reward = null; K.snd.power(); nextFight(); return; } }
            if (y > 280) { reward = null; p.hp = Math.min(p.maxHp, p.hp + 6); nextFight(); }
            return;
          }
          if (state !== "fight") return;
          // target foe
          for (var f = 0; f < foes.length; f++) if (!foes[f].dead && Math.abs(x - foes[f].x) < 40 && y > 80 && y < 215) { target = f; K.snd.select(); return; }
          if (x > W - 96 && y > 222 && y < 256) { endTurn(); return; }
          if (x > 10 && x < 70 && y > 222 && y < 256) { usePotion(); return; }
          var ci = cardAt(x, y);
          if (ci >= 0) { if (sel === ci) playCard(ci); else { sel = ci; K.snd.select(); } }
        },
        update: function (inp) {
          if (pz.paused) return;
          frame++; fx.step(0.06); fl.step();
          foes.forEach(function (f) { if (f.flash > 0) f.flash--; });
          if (over) return;
          music.tick();
          if (state === "intro") { stateT--; if (stateT <= 0 || edge(inp, "a")) state = "fight"; opts.onHud({ score: score, extra: "" }); return; }
          if (showDeck) { if (edge(inp, "b") || edge(inp, "a") || edge(inp, "down")) showDeck = false; return; }
          if (state === "reward") {
            if (edge(inp, "left")) rsel = (rsel + 3) % 4;
            if (edge(inp, "right")) rsel = (rsel + 1) % 4;
            if (edge(inp, "a")) { if (rsel < 3) deck.push(reward[rsel]); else p.hp = Math.min(p.maxHp, p.hp + 6); reward = null; K.snd.power(); nextFight(); }
            if (edge(inp, "b")) { reward = null; p.hp = Math.min(p.maxHp, p.hp + 6); nextFight(); }
            hud(); return;
          }
          if (state === "enemy") {
            enemyTurnT++;
            if (enemyTurnT >= 34) {
              enemyTurnT = 0;
              if (queue.length) enemyAct(queue.shift());
              else finishEnemyTurn();
            }
            hud(); return;
          }
          if (edge(inp, "left") && hand.length) { sel = (sel + hand.length - 1) % hand.length; K.snd.select(); }
          if (edge(inp, "right") && hand.length) { sel = (sel + 1) % hand.length; K.snd.select(); }
          if (inp.pendingDir) { var pd = inp.pendingDir; inp.pendingDir = null; if (pd === "left" && hand.length) sel = (sel + hand.length - 1) % hand.length; if (pd === "right" && hand.length) sel = (sel + 1) % hand.length; if (pd === "up") endTurn(); if (pd === "down") showDeck = true; }
          if (edge(inp, "a") && hand.length) playCard(sel);
          if (edge(inp, "up")) endTurn();
          if (edge(inp, "down")) showDeck = true;
          if (edge(inp, "b")) usePotion();
          // cycle target with... no key. target auto first alive
          if (!foes[target] || foes[target].dead) { var af = aliveFoes()[0]; target = foes.indexOf(af); }
          hud();
        },
        draw: function (ctx) {
          ctx.save(); sh.apply(ctx);
          var skies = [["#0c1030", "#1c2458", "#2e3a78"], ["#081c26", "#103444", "#1c4a5a"], ["#16081e", "#2a0e34", "#48164a"]];
          K.vgrad(ctx, 0, 0, W, H, [[0, skies[act][0]], [0.6, skies[act][1]], [1, skies[act][2]]]);
          for (var s = 0; s < 60; s++) { var sx = (s * 83) % W, sy = (s * 47) % 200; ctx.fillStyle = "rgba(255,255,255," + (0.25 + 0.4 * Math.abs(Math.sin(frame * 0.02 + s))) + ")"; ctx.fillRect(sx, sy, 1.5, 1.5); }
          // moon / eclipse
          if (act < 2) { K.glow(ctx, 400, 50, 50, "rgba(220,230,255,0.25)"); K.circle(ctx, 400, 50, 20, "#e8eeff"); ctx.fillStyle = skies[act][0]; ctx.beginPath(); ctx.arc(408, 46, 17, 0, TAU); ctx.fill(); }
          else { K.glow(ctx, 400, 50, 60, "rgba(255,120,200,0.3)"); K.circle(ctx, 400, 50, 22, "#1a0a20"); ctx.strokeStyle = "#ff9ad0"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(400, 50, 23, 0, TAU); ctx.stroke(); }
          // hills / ground
          ctx.fillStyle = act === 0 ? "#0e2a22" : act === 1 ? "#0a2630" : "#220e2a";
          ctx.beginPath(); ctx.moveTo(0, 215); for (var hx = 0; hx <= W; hx += 24) ctx.lineTo(hx, 200 + Math.sin(hx * 0.02 + act) * 10); ctx.lineTo(W, 256); ctx.lineTo(0, 256); ctx.fill();
          ctx.fillStyle = act === 0 ? "#143a2c" : act === 1 ? "#0e3440" : "#30143a"; ctx.fillRect(0, 222, W, 36);
          // platform glows
          ctx.fillStyle = "rgba(255,255,255,0.06)"; ctx.beginPath(); ctx.ellipse(100, 206, 50, 10, 0, 0, TAU); ctx.fill();

          drawHero(ctx, 100, 200);
          foes.forEach(function (f, i) { if (!f.dead) drawFoe(ctx, f, i === target); });

          fx.draw(ctx); fl.draw(ctx);

          // player stats
          bar(ctx, 50, 214, 100, p.hp, p.maxHp, "#ff5c8a");
          K.text(ctx, p.hp + "/" + p.maxHp, 100, 222, 9, "#fff");
          if (p.blk > 0) { K.circle(ctx, 44, 214, 10, "#3a6ad0"); K.text(ctx, String(p.blk), 44, 218, 10, "#fff"); }
          var st = [];
          if (p.weak > 0) st.push("WEAK " + p.weak);
          if (p.vuln > 0) st.push("VULN " + p.vuln);
          if (st.length) K.text(ctx, st.join(" "), 100, 236, 9, "#c9a0ff");

          // bottom panel
          ctx.fillStyle = "rgba(6,4,14,0.88)"; ctx.fillRect(0, 256, W, H - 256);
          // energy orb
          K.glow(ctx, 28, 240, 22, "rgba(255,207,86,0.35)");
          K.circle(ctx, 28, 240, 15, "#2a2040"); ctx.strokeStyle = "#ffcf56"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(28, 240, 15, 0, TAU); ctx.stroke();
          K.text(ctx, p.energy + "/3", 28, 244, 11, "#fff27a");
          // potion button
          ctx.fillStyle = p.potions > 0 ? "#5a2a6a" : "#2a2030"; K.rr(ctx, 10, 224, 0, 0, 1); 
          K.text(ctx, "🧪" + p.potions, 62, 245, 12, "#ff9ef0", "left");
          // end turn
          ctx.fillStyle = state === "fight" ? "#c8702a" : "#3a3050"; K.rr(ctx, W - 96, 224, 88, 28, 6); ctx.fill();
          K.text(ctx, state === "enemy" ? "ENEMY..." : "END TURN", W - 52, 242, 11, "#fff");
          K.text(ctx, "Turn " + turn, W - 52, 218, 10, "#bbb");

          // hand
          var n = hand.length, cw = Math.min(62, (W - 110) / Math.max(1, n));
          hand.forEach(function (id, i) {
            var c = CARDS[id];
            var x = 10 + i * cw, y = 262 - (i === sel && state === "fight" ? 8 : 0);
            drawCard(ctx, c, x, y, cw - 4, 94, i === sel && state === "fight", c.cost > p.energy);
          });
          K.text(ctx, "🂠" + draw.length, W - 120, 246, 11, "#bbb", "left");
          K.text(ctx, "♺" + disc.length, W - 150, 246, 11, "#bbb", "left");

          // top
          K.text(ctx, ACTS[act].name + " · " + (fight + 1) + "/" + ACTS[act].fights.length, 10, 18, 11, "#fff", "left");
          K.text(ctx, String(score), W - 50, 18, 12, "#fff27a", "right");

          if (state === "intro") {
            ctx.fillStyle = "rgba(0,0,0,0.62)"; ctx.fillRect(0, H / 2 - 56, W, 112);
            K.text(ctx, "STARLIT DECK", W / 2, H / 2 - 18, 30, "#c9a0ff");
            K.text(ctx, "Play cards, read enemy intents, build your deck", W / 2, H / 2 + 10, 13, "#fff");
            K.text(ctx, "3 acts · 14 battles · tap or press A to begin", W / 2, H / 2 + 32, 12, "#ffcf56");
          }
          if (state === "reward" && reward) {
            ctx.fillStyle = "rgba(0,0,0,0.75)"; ctx.fillRect(0, 0, W, H);
            K.text(ctx, "VICTORY! Choose a card", W / 2, 70, 22, "#fff27a");
            reward.forEach(function (id, i) {
              var cx = 40 + i * 140;
              drawCard(ctx, CARDS[id], cx + 20, 100, 80, 150, i === rsel, false, true);
            });
            ctx.fillStyle = rsel === 3 ? "#3a3060" : "#1a1630"; K.rr(ctx, 150, 285, 180, 30, 6); ctx.fill();
            if (rsel === 3) { ctx.strokeStyle = "#fff27a"; ctx.lineWidth = 2; K.rr(ctx, 150, 285, 180, 30, 6); ctx.stroke(); }
            K.text(ctx, "SKIP · heal 6", 240, 305, 12, "#fff");
            K.text(ctx, "◀ ▶ choose · A take", W / 2, 340, 11, "#bbb");
          }
          if (showDeck) {
            ctx.fillStyle = "rgba(0,0,0,0.82)"; ctx.fillRect(0, 0, W, H);
            K.text(ctx, "YOUR DECK · " + deck.length + " CARDS", W / 2, 30, 16, "#fff27a");
            var counts = {};
            deck.forEach(function (d) { counts[d] = (counts[d] || 0) + 1; });
            Object.keys(counts).forEach(function (k, i) {
              var col = i % 3, row = Math.floor(i / 3);
              K.text(ctx, counts[k] + "x " + CARDS[k].name + " (" + CARDS[k].cost + ") · " + CARDS[k].text, 30 + col * 150, 64 + row * 24, 10, "#fff", "left");
            });
            K.text(ctx, "Tap or ▼ to close", W / 2, H - 14, 11, "#bbb");
          }
          K.scan(ctx, W, H);
          ctx.restore();
          pz.draw(ctx, W, H);

          function bar(ctx, x, y, w, v, m, col) {
            ctx.fillStyle = "#2a1a2a"; K.rr(ctx, x, y, w, 10, 5); ctx.fill();
            ctx.fillStyle = col; if (v > 0) { K.rr(ctx, x, y, Math.max(4, w * v / m), 10, 5); ctx.fill(); }
          }
          function drawCard(ctx, c, x, y, w, h, selected, poor, big) {
            var col = c.type === "atk" ? "#8a2a4a" : c.type === "def" ? "#2a4a8a" : "#2a6a4a";
            ctx.fillStyle = "rgba(0,0,0,0.4)"; K.rr(ctx, x + 2, y + 3, w, h, 6); ctx.fill();
            var g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, K.shade(col, 1.3)); g.addColorStop(1, K.shade(col, 0.7));
            ctx.fillStyle = g; K.rr(ctx, x, y, w, h, 6); ctx.fill();
            ctx.strokeStyle = selected ? "#fff27a" : "rgba(255,255,255,0.35)"; ctx.lineWidth = selected ? 3 : 1.5; K.rr(ctx, x, y, w, h, 6); ctx.stroke();
            K.circle(ctx, x + 10, y + 10, 8, poor ? "#555" : "#1a1a30");
            K.text(ctx, String(c.cost), x + 10, y + 14, 11, poor ? "#aaa" : "#fff27a");
            var fs = big ? 12 : (w < 50 ? 8 : 9);
            (function () {
              var nm = c.name, parts = [nm];
              if (!big && nm.length > 8 && nm.indexOf(" ") > 0) { var sp = nm.lastIndexOf(" "); parts = [nm.slice(0, sp), nm.slice(sp + 1)]; }
              ctx.save(); ctx.beginPath(); ctx.rect(x + 1, y + 1, w - 2, h - 2); ctx.clip();
              parts.forEach(function (ln, li) { K.text(ctx, ln, x + w / 2 + (big ? 0 : 3), y + (big ? 30 : 22) + li * 9, parts.length > 1 ? 8 : fs, "#fff"); });
              ctx.restore();
            })();
            // art
            var ay = y + (big ? 70 : 48);
            K.glow(ctx, x + w / 2, ay, big ? 26 : 16, "rgba(255,255,255,0.18)");
            if (c.type === "atk") { ctx.fillStyle = "#ffe08a"; ctx.beginPath(); ctx.moveTo(x + w / 2, ay - (big ? 20 : 12)); ctx.lineTo(x + w / 2 + (big ? 8 : 5), ay); ctx.lineTo(x + w / 2, ay + (big ? 20 : 12)); ctx.lineTo(x + w / 2 - (big ? 8 : 5), ay); ctx.fill(); }
            else if (c.type === "def") { ctx.fillStyle = "#9ad0ff"; ctx.beginPath(); ctx.moveTo(x + w / 2 - (big ? 14 : 9), ay - (big ? 14 : 9)); ctx.lineTo(x + w / 2 + (big ? 14 : 9), ay - (big ? 14 : 9)); ctx.lineTo(x + w / 2 + (big ? 12 : 7), ay + (big ? 8 : 5)); ctx.lineTo(x + w / 2, ay + (big ? 18 : 11)); ctx.lineTo(x + w / 2 - (big ? 12 : 7), ay + (big ? 8 : 5)); ctx.fill(); }
            else { ctx.fillStyle = "#9dffb0"; ctx.beginPath(); ctx.arc(x + w / 2, ay, big ? 12 : 8, 0, TAU); ctx.fill(); }
            // text wrap
            var words = c.text.split(" "), line = "", ly = y + h - (big ? 40 : 24);
            ctx.font = "bold " + (big ? 11 : 8) + "px monospace";
            var lines = [];
            words.forEach(function (wd) { if ((line + " " + wd).trim().length > (big ? 14 : Math.floor(w / 5))) { lines.push(line.trim()); line = wd; } else line += " " + wd; });
            lines.push(line.trim());
            lines.forEach(function (ln, li) { K.text(ctx, ln, x + w / 2, ly + li * (big ? 13 : 9), big ? 11 : 8, "#fff"); });
            if (poor) { ctx.fillStyle = "rgba(0,0,0,0.35)"; K.rr(ctx, x, y, w, h, 6); ctx.fill(); }
          }
          function drawHero(ctx, x, y) {
            var bob = Math.sin(frame * 0.06) * 1.5;
            ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.beginPath(); ctx.ellipse(x, y + 4, 26, 7, 0, 0, TAU); ctx.fill();
            // cloak
            ctx.fillStyle = "#3a4aa8"; ctx.beginPath(); ctx.moveTo(x - 14, y - 40 + bob); ctx.lineTo(x + 14, y - 40 + bob); ctx.lineTo(x + 22, y + bob); ctx.lineTo(x - 22, y + bob); ctx.fill();
            ctx.fillStyle = "#5a6ad0"; K.rr(ctx, x - 12, y - 42 + bob, 24, 30, 6); ctx.fill();
            // head
            K.circle(ctx, x, y - 50 + bob, 11, "#f1d0b0");
            ctx.fillStyle = "#2a2a5a"; ctx.beginPath(); ctx.arc(x, y - 52 + bob, 12, Math.PI * 0.9, TAU * 0.98); ctx.fill();
            // pointed hat
            ctx.fillStyle = "#2e3a8a"; ctx.beginPath(); ctx.moveTo(x - 16, y - 56 + bob); ctx.lineTo(x + 4, y - 84 + bob); ctx.lineTo(x + 16, y - 56 + bob); ctx.fill();
            ctx.fillStyle = "#ffcf56"; ctx.fillRect(x - 16, y - 59 + bob, 32, 4);
            K.circle(ctx, x + 4, y - 50 + bob, 1.8, "#222"); K.circle(ctx, x - 4, y - 50 + bob, 1.8, "#222");
            // staff
            ctx.strokeStyle = "#a8743a"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 24, y + bob); ctx.lineTo(x + 28, y - 62 + bob); ctx.stroke();
            K.glow(ctx, x + 28, y - 66 + bob, 14 + Math.sin(frame * 0.1) * 2, "rgba(255,230,140,0.7)");
            K.circle(ctx, x + 28, y - 66 + bob, 5, "#fff1b0");
          }
          function drawFoe(ctx, f, isTarget) {
            var x = f.x, y = 200, bob = Math.sin(frame * 0.07 + x) * 2;
            var flash = f.flash > 0;
            ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.beginPath(); ctx.ellipse(x, y + 4, f.boss ? 40 : 26, 8, 0, 0, TAU); ctx.fill();
            if (isTarget && aliveFoes().length > 1) { ctx.strokeStyle = "#fff27a"; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y + 4, f.boss ? 44 : 30, 10, 0, 0, TAU); ctx.stroke(); }
            var sc = f.boss ? 1.35 : 1;
            ctx.save(); ctx.translate(x, y + bob); ctx.scale(sc, sc);
            if (f.art === "moth") {
              var wf = Math.sin(frame * 0.2) * 0.3;
              ctx.fillStyle = flash ? "#fff" : "#c8a8e8";
              ctx.beginPath(); ctx.ellipse(-14, -34, 16, 10, -0.5 + wf, 0, TAU); ctx.fill();
              ctx.beginPath(); ctx.ellipse(14, -34, 16, 10, 0.5 - wf, 0, TAU); ctx.fill();
              ctx.fillStyle = flash ? "#fff" : "#8a6ab0"; ctx.beginPath(); ctx.ellipse(0, -30, 8, 16, 0, 0, TAU); ctx.fill();
              K.circle(ctx, -3, -40, 2, "#fff27a"); K.circle(ctx, 3, -40, 2, "#fff27a");
            } else if (f.art === "sprite") {
              K.glow(ctx, 0, -34, 26, "rgba(125,255,240,0.4)");
              ctx.fillStyle = "rgba(220,255,250,0.7)"; ctx.beginPath(); ctx.ellipse(-12, -40, 10, 5, -0.6, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(12, -40, 10, 5, 0.6, 0, TAU); ctx.fill();
              K.circle(ctx, 0, -32, 13, flash ? "#fff" : "#7dfff0");
              K.circle(ctx, -4, -34, 2, "#1a3a3a"); K.circle(ctx, 4, -34, 2, "#1a3a3a");
            } else if (f.art === "beetle") {
              ctx.fillStyle = flash ? "#fff" : "#3a5a3a"; ctx.beginPath(); ctx.ellipse(0, -20, 24, 18, 0, 0, TAU); ctx.fill();
              ctx.fillStyle = flash ? "#fff" : "#5a8a4a"; ctx.beginPath(); ctx.ellipse(0, -22, 20, 15, 0, Math.PI, TAU); ctx.fill();
              ctx.strokeStyle = "#2a3a2a"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -37); ctx.lineTo(0, -8); ctx.stroke();
              K.circle(ctx, -6, -30, 2.5, "#ffcf56"); K.circle(ctx, 6, -30, 2.5, "#ffcf56");
              ctx.fillStyle = "#2a3a2a"; ctx.fillRect(-26, -16, 6, 3); ctx.fillRect(20, -16, 6, 3);
            } else if (f.art === "wisp") {
              K.glow(ctx, 0, -34, 30, "rgba(160,120,255,0.45)");
              ctx.fillStyle = flash ? "#fff" : "rgba(190,160,255,0.9)";
              ctx.beginPath(); ctx.moveTo(-14, -26); ctx.quadraticCurveTo(-16, -52, 0, -56); ctx.quadraticCurveTo(16, -52, 14, -26); ctx.quadraticCurveTo(8, -18 + Math.sin(frame * 0.2) * 3, 0, -24); ctx.quadraticCurveTo(-8, -16, -14, -26); ctx.fill();
              K.circle(ctx, -5, -40, 2.5, "#2a1a4a"); K.circle(ctx, 5, -40, 2.5, "#2a1a4a");
            } else if (f.art === "golem") {
              ctx.fillStyle = flash ? "#fff" : "#7a7a9a"; K.rr(ctx, -24, -50, 48, 46, 8); ctx.fill();
              ctx.fillStyle = "#5a5a7a"; ctx.fillRect(-34, -44, 10, 30); ctx.fillRect(24, -44, 10, 30);
              K.circle(ctx, -8, -34, 4, "#7dfff0"); K.circle(ctx, 8, -34, 4, "#7dfff0");
              ctx.fillStyle = "#4a4a6a"; ctx.fillRect(-10, -20, 20, 4);
            } else if (f.art === "knight") {
              ctx.fillStyle = flash ? "#fff" : "#3a3a5a"; ctx.beginPath(); ctx.moveTo(-18, -56); ctx.lineTo(18, -56); ctx.lineTo(24, 0); ctx.lineTo(-24, 0); ctx.fill();
              ctx.fillStyle = "#6a6a8a"; K.rr(ctx, -14, -50, 28, 36, 6); ctx.fill();
              ctx.fillStyle = "#9a9aba"; K.rr(ctx, -11, -74, 22, 22, 6); ctx.fill();
              ctx.fillStyle = "#ff5c8a"; ctx.fillRect(-8, -66, 16, 3);
              ctx.fillStyle = "#c0c0d8"; ctx.fillRect(24, -70, 4, 60);
            } else {
              K.glow(ctx, 0, -40, 50, "rgba(255,90,180,0.3)");
              ctx.fillStyle = flash ? "#fff" : "#2a1030"; ctx.beginPath(); ctx.moveTo(-26, -70); ctx.lineTo(26, -70); ctx.lineTo(34, 0); ctx.lineTo(-34, 0); ctx.fill();
              ctx.fillStyle = "#4a1a50"; K.rr(ctx, -18, -64, 36, 44, 8); ctx.fill();
              K.circle(ctx, 0, -80, 14, "#1a0a20"); ctx.strokeStyle = "#ff9ad0"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -80, 15, 0, TAU); ctx.stroke();
              K.circle(ctx, -5, -80, 2.5, "#ff9ad0"); K.circle(ctx, 5, -80, 2.5, "#ff9ad0");
              ctx.fillStyle = "#ffcf56"; ctx.beginPath(); ctx.moveTo(-14, -92); ctx.lineTo(-8, -104); ctx.lineTo(-2, -93); ctx.lineTo(0, -106); ctx.lineTo(4, -93); ctx.lineTo(10, -104); ctx.lineTo(14, -92); ctx.fill();
            }
            ctx.restore();
            // hp
            var bw = f.boss ? 80 : 56, by = y + 12;
            ctx.fillStyle = "#2a1a2a"; K.rr(ctx, x - bw / 2, by, bw, 8, 4); ctx.fill();
            ctx.fillStyle = "#ff5c8a"; if (f.hp > 0) { K.rr(ctx, x - bw / 2, by, Math.max(3, bw * f.hp / f.maxHp), 8, 4); ctx.fill(); }
            K.text(ctx, f.hp + "/" + f.maxHp, x, by + 7, 8, "#fff");
            if (f.blk > 0) { K.circle(ctx, x - bw / 2 - 8, by + 4, 8, "#3a6ad0"); K.text(ctx, String(f.blk), x - bw / 2 - 8, by + 7, 9, "#fff"); }
            K.text(ctx, f.name, x, 80, 10, "#fff");
            // intent
            var a = intentOf(f);
            var label = a[0] === "atk" ? "ATK " + (a[1] + f.str) + (a[2] ? "x" + a[2] : "") : a[0] === "blk" ? "DEF " + a[1] : a[0] === "buff" ? "↑ STR " + a[1] : "↓ WEAK";
            var ic = a[0] === "atk" ? "#ff8a8a" : a[0] === "blk" ? "#9ad0ff" : "#ffcf56";
            ctx.fillStyle = "rgba(0,0,0,0.55)"; K.rr(ctx, x - 28, 86, 56, 18, 6); ctx.fill();
            K.text(ctx, label, x, 99, 11, ic);
            var sts = [];
            if (f.weak > 0) sts.push("WK" + f.weak);
            if (f.vuln > 0) sts.push("VU" + f.vuln);
            if (f.str > 0) sts.push("STR+" + f.str);
            if (sts.length) K.text(ctx, sts.join(" "), x, y + 32, 9, "#c9a0ff");
          }
        }
      };
      function usePotion() {
        if (state !== "fight") return;
        if (p.potions <= 0) { K.tone(160, 0.08, "square", 0.04); return; }
        p.potions--; p.hp = Math.min(p.maxHp, p.hp + 18); fl.add(100, 120, "+18 HP", "#7dff7d", 16); K.snd.power();
      }
      function hud() {
        opts.onHud({ score: score, extra: "Act " + (act + 1) + "/3 · Battle " + (fight + 1) + "/" + ACTS[act].fights.length + " · HP " + p.hp + "/" + p.maxHp + " · Deck " + deck.length });
      }
    }
  });
})();

/* EdgeVision Arcade — v49 flagship: Twin Sparks (co-op / solo arena shooter). Original. */
(function () {
  "use strict";
  var G = window.EV_ARCADE_GAMES;
  if (!G || !G.plusKit) return;
  var K = G.plusKit;
  var clamp = K.clamp, TAU = K.TAU;

  K.add({
    id: "twin-sparks", title: "Twin Sparks", floor: "90s", category: "action", twoPlayer: true,
    icon: "✨", color: "#38f2b0", marquee: "linear-gradient(135deg,#38f2b0,#ff3fa4)",
    controls: "dpad-a", hint: "Co-op: P1 WASD + F, P2 Arrows + K · Solo: you + a helper spark · Move and you auto-fire at the nearest foe · Revive a downed partner by standing close · Clear 8 waves!",
    ticketRate: 0.03,
    create: function (opts) {
      var W = 480, H = 360;
      var twoP = !!opts.twoPlayer;
      var rng = K.rng(opts.seed || 9);
      var fx = K.fx(), fl = K.floats(), sh = K.shake(), pz = K.pauseCtl();
      var music = K.music({ bpm: 138, vol: 0.7, wave: "square", bassWave: "sawtooth", bass: [41,41,53,41,41,48,53,51, 39,39,51,39,39,46,51,49, 37,37,49,37,37,44,49,47, 36,36,48,36,43,43,46,48], lead: [77,0,80,77,75,0,72,75, 75,0,79,75,73,0,70,73, 73,0,77,73,72,0,68,72, 72,75,79,80,84,80,79,75], drums: "k.h.s.h.k.hh.s.h" });
      var ARENA = { x: 16, y: 40, w: W - 32, h: H - 56 };
      function mkHero(i) { return { i: i, x: W / 2 + (i ? 40 : -40), y: H / 2 + 20, hp: 5, maxHp: 5, down: false, revive: 0, face: -Math.PI / 2, cd: 0, inv: 0, anim: 0, vx: 0, vy: 0, col: i ? "#ff7ad0" : "#38f2b0", shots: 0 }; }
      var heroes = [mkHero(0), mkHero(1)];
      var foes = [], shots = [], eshots = [], drops = [];
      var wave = 0, waveT = 0, spawnQ = [], spawnT = 0, score = 0, over = false, frame = 0, state = "intro", stateT = 160;
      var WAVES = 8, between = 0, combo = 0, comboT = 0;

      function startWave() {
        wave++;
        spawnQ = [];
        var n = 5 + wave * 2;
        for (var i = 0; i < n; i++) {
          var kind = "blob";
          var r = rng();
          if (wave >= 2 && r < 0.3) kind = "darter";
          if (wave >= 3 && r >= 0.3 && r < 0.5) kind = "spitter";
          if (wave >= 5 && r >= 0.5 && r < 0.65) kind = "tank";
          spawnQ.push(kind);
        }
        if (wave === 4 || wave === WAVES) spawnQ.push("boss");
        spawnT = 20;
        state = "wave"; waveT = 100;
        fl.add(W / 2, 110, wave === WAVES ? "FINAL WAVE · THE GLOOM TITAN" : wave === 4 ? "WAVE 4 · MINI BOSS" : "WAVE " + wave, "#fff27a", 20);
        K.snd.levelup();
      }
      function spawnFoe(kind) {
        var side = (rng() * 4) | 0;
        var x = side === 0 ? ARENA.x + 10 : side === 1 ? ARENA.x + ARENA.w - 10 : ARENA.x + rng() * ARENA.w;
        var y = side === 2 ? ARENA.y + 10 : side === 3 ? ARENA.y + ARENA.h - 10 : ARENA.y + rng() * ARENA.h;
        if (kind === "boss") { x = W / 2; y = ARENA.y + 40; }
        var hp = { blob: 3, darter: 2, spitter: 3, tank: 9, boss: wave === WAVES ? 120 : 60 }[kind] + Math.floor(wave / 3);
        foes.push({ kind: kind, x: x, y: y, hp: hp, maxHp: hp, t: rng() * 10, hit: 0, cd: 60 + rng() * 60, spawn: 30, vx: 0, vy: 0 });
        fx.ring(x, y, "#c9a0ff", 24);
      }
      function nearestFoe(h) {
        var best = null, bd = 1e9;
        foes.forEach(function (f) { if (f.spawn > 0) return; var d = K.dist(h.x, h.y, f.x, f.y); if (d < bd) { bd = d; best = f; } });
        return best;
      }
      function hurtHero(h, d, sx, sy) {
        if (h.inv > 0 || h.down || over) return;
        h.hp -= d; h.inv = 50; sh.hit(4, 8); K.snd.hurt();
        var a = Math.atan2(h.y - sy, h.x - sx); h.vx = Math.cos(a) * 4; h.vy = Math.sin(a) * 4;
        fx.burst(h.x, h.y, [h.col, "#fff"], 10, 3);
        combo = 0;
        if (h.hp <= 0) {
          h.hp = 0; h.down = true; h.revive = 0;
          fl.add(h.x, h.y - 20, "DOWN!", "#ff5c8a", 14);
          if (heroes.every(function (o) { return o.down; })) {
            over = true; K.snd.over();
            setTimeout(function () { opts.onGameOver(score, "Both Sparks Faded · Wave " + wave); }, 1000);
          }
        }
      }
      function killFoe(f) {
        combo++; comboT = 150;
        var pts = { blob: 20, darter: 30, spitter: 40, tank: 80, boss: 1000 }[f.kind] * (1 + Math.floor(combo / 5));
        score += pts;
        fl.add(f.x, f.y - 14, "+" + pts, "#fff27a", 12);
        fx.burst(f.x, f.y, ["#c9a0ff", "#fff", "#ffcf56"], f.kind === "boss" ? 60 : 14, 3.5);
        fx.ring(f.x, f.y, "#fff", f.kind === "boss" ? 80 : 24);
        if (f.kind === "boss") { K.snd.boom(); sh.hit(7, 16); } else K.snd.hit();
        if (rng() < (f.kind === "boss" ? 1 : 0.14)) drops.push({ x: f.x, y: f.y, kind: rng() < 0.6 ? "heart" : "rapid", t: 600 });
        if (f.kind === "boss" && wave === WAVES) {
          over = true; score += 1500; K.snd.win();
          setTimeout(function () { opts.onGameOver(score, "The Gloom Titan Falls! Twin Sparks Win!"); }, 1300);
        }
      }

      return {
        dbg: function () { return { heroes: heroes, foes: foes, wave: wave, state: state, over: over, score: score, drops: drops }; },
        width: W, height: H,
        onPause: function (on) { pz.host(on); },
        onPointer: function (nx, ny, type) {
          if (type === "down" && pz.pointer(nx, ny, type, W, H)) return;
          if (type === "down" && state === "intro") state = "play";
        },
        update: function (inp) {
          if (pz.paused) return;
          frame++; fx.step(0.06); fl.step();
          if (over) { opts.onHud({ score: score, extra: "Wave " + wave + "/" + WAVES }); return; }
          music.tick();
          if (state === "intro") { stateT--; if (stateT <= 0 || inp.a || inp.p2A) { state = "play"; startWave(); } hud(); return; }
          if (comboT > 0) comboT--; else combo = 0;

          heroes.forEach(function (h) {
            if (h.inv > 0) h.inv--;
            var ax = 0, ay = 0;
            if (h.i === 0) { ax = (inp.right ? 1 : 0) - (inp.left ? 1 : 0); ay = (inp.down ? 1 : 0) - (inp.up ? 1 : 0); }
            else if (twoP) { ax = (inp.p2Right ? 1 : 0) - (inp.p2Left ? 1 : 0); ay = (inp.p2Down ? 1 : 0) - (inp.p2Up ? 1 : 0); }
            else {
              // helper AI: follow partner, keep distance from foes, revive
              var lead = heroes[0];
              var tx = lead.x + 36, ty = lead.y + 20;
              if (lead.down) { tx = lead.x; ty = lead.y; }
              else {
                var nf = nearestFoe(h);
                if (nf && K.dist(h.x, h.y, nf.x, nf.y) < 60) { tx = h.x + (h.x - nf.x); ty = h.y + (h.y - nf.y); }
              }
              var dx = tx - h.x, dy = ty - h.y, d = Math.hypot(dx, dy);
              if (d > 14) { ax = dx / d; ay = dy / d; }
            }
            if (h.down) {
              // revived by partner standing close
              var o = heroes[1 - h.i];
              if (!o.down && K.dist(h.x, h.y, o.x, o.y) < 30) {
                h.revive += 1;
                if (h.revive >= 90) { h.down = false; h.hp = 3; h.inv = 90; K.snd.power(); fx.ring(h.x, h.y, h.col, 40); fl.add(h.x, h.y - 20, "REVIVED!", h.col, 14); }
              } else h.revive = Math.max(0, h.revive - 0.5);
              return;
            }
            var len = Math.hypot(ax, ay) || 1;
            var sp = 2.6;
            h.vx *= 0.8; h.vy *= 0.8;
            h.x = clamp(h.x + ax / len * sp + h.vx, ARENA.x + 12, ARENA.x + ARENA.w - 12);
            h.y = clamp(h.y + ay / len * sp + h.vy, ARENA.y + 12, ARENA.y + ARENA.h - 12);
            if (ax || ay) { h.anim += 0.25; h.moveAng = Math.atan2(ay, ax); }
            // auto fire
            if (h.cd > 0) h.cd--;
            var f = nearestFoe(h);
            if (f && h.cd <= 0 && K.dist(h.x, h.y, f.x, f.y) < 230) {
              h.face = Math.atan2(f.y - h.y, f.x - h.x);
              h.cd = h.rapid > 0 ? 7 : 13;
              shots.push({ x: h.x, y: h.y, vx: Math.cos(h.face) * 6.5, vy: Math.sin(h.face) * 6.5, col: h.col, life: 50 });
              K.tone(760 + h.i * 160, 0.04, "triangle", 0.025, 420);
            } else if (!f && (ax || ay)) h.face = h.moveAng;
            if (h.rapid > 0) h.rapid--;
          });

          // spawning
          if (state === "wave") { stateT = 0; }
          if (spawnQ.length) { if (--spawnT <= 0) { spawnFoe(spawnQ.shift()); spawnT = Math.max(16, 44 - wave * 3); } }

          // foes
          foes.forEach(function (f) {
            if (f.spawn > 0) { f.spawn--; return; }
            f.t += 0.08; if (f.hit > 0) f.hit--;
            var tgt = null, bd = 1e9;
            heroes.forEach(function (h) { if (h.down) return; var d = K.dist(h.x, h.y, f.x, f.y); if (d < bd) { bd = d; tgt = h; } });
            if (!tgt) return;
            var a = Math.atan2(tgt.y - f.y, tgt.x - f.x);
            var spd = { blob: 0.75, darter: 1.7, spitter: 0.6, tank: 0.45, boss: 0.5 }[f.kind] * (1 + wave * 0.03);
            if (f.kind === "spitter" && bd < 130) spd = -0.4;
            if (f.kind === "darter") a += Math.sin(f.t * 3) * 0.6;
            f.x += Math.cos(a) * spd; f.y += Math.sin(a) * spd;
            f.x = clamp(f.x, ARENA.x + 8, ARENA.x + ARENA.w - 8); f.y = clamp(f.y, ARENA.y + 8, ARENA.y + ARENA.h - 8);
            if (f.kind === "spitter" || f.kind === "boss") {
              if (--f.cd <= 0) {
                f.cd = f.kind === "boss" ? Math.max(40, 80 - wave * 3) : 110;
                var n = f.kind === "boss" ? 10 : 1;
                for (var k = 0; k < n; k++) { var aa = f.kind === "boss" ? k / n * TAU + f.t : a; eshots.push({ x: f.x, y: f.y, vx: Math.cos(aa) * 2.6, vy: Math.sin(aa) * 2.6, life: 200 }); }
                if (f.kind === "boss" && foes.length < 14 && rng() < 0.6) spawnFoe("blob");
                K.tone(300, 0.1, "sawtooth", 0.03, 160);
              }
            }
            var rr = { blob: 12, darter: 10, spitter: 12, tank: 17, boss: 32 }[f.kind];
            heroes.forEach(function (h) { if (K.dist(h.x, h.y, f.x, f.y) < rr + 10) hurtHero(h, f.kind === "boss" || f.kind === "tank" ? 2 : 1, f.x, f.y); });
          });
          // separate foes a bit
          for (var i = 0; i < foes.length; i++) for (var j = i + 1; j < foes.length; j++) {
            var A = foes[i], B = foes[j], dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy);
            if (d > 0 && d < 22) { var push = (22 - d) / 2; A.x -= dx / d * push; A.y -= dy / d * push; B.x += dx / d * push; B.y += dy / d * push; }
          }
          // shots
          for (var q = shots.length - 1; q >= 0; q--) {
            var s = shots[q]; s.x += s.vx; s.y += s.vy;
            if (--s.life <= 0 || s.x < ARENA.x || s.x > ARENA.x + ARENA.w || s.y < ARENA.y || s.y > ARENA.y + ARENA.h) { shots.splice(q, 1); continue; }
            for (var e = 0; e < foes.length; e++) {
              var f2 = foes[e];
              if (f2.spawn > 0) continue;
              var rr2 = { blob: 12, darter: 10, spitter: 12, tank: 17, boss: 32 }[f2.kind];
              if (K.dist(s.x, s.y, f2.x, f2.y) < rr2 + 3) {
                f2.hp -= 1; f2.hit = 5; fx.burst(s.x, s.y, "#fff", 3, 2);
                shots.splice(q, 1);
                if (f2.hp <= 0) { killFoe(f2); foes.splice(e, 1); }
                break;
              }
            }
          }
          for (var q2 = eshots.length - 1; q2 >= 0; q2--) {
            var s2 = eshots[q2]; s2.x += s2.vx; s2.y += s2.vy;
            if (--s2.life <= 0 || s2.x < ARENA.x || s2.x > ARENA.x + ARENA.w || s2.y < ARENA.y || s2.y > ARENA.y + ARENA.h) { eshots.splice(q2, 1); continue; }
            var hitH = false;
            heroes.forEach(function (h) { if (!hitH && K.dist(s2.x, s2.y, h.x, h.y) < 12) { hurtHero(h, 1, s2.x, s2.y); hitH = true; } });
            if (hitH) eshots.splice(q2, 1);
          }
          drops.forEach(function (d) {
            d.t--;
            heroes.forEach(function (h) {
              if (d.t > 0 && !h.down && K.dist(h.x, h.y, d.x, d.y) < 18) {
                d.t = 0;
                if (d.kind === "heart") { h.hp = Math.min(h.maxHp, h.hp + 2); fl.add(h.x, h.y - 18, "+2 HP", "#ff5c8a", 12); }
                else { heroes.forEach(function (o) { o.rapid = 360; }); fl.add(h.x, h.y - 18, "RAPID FIRE!", "#fff27a", 12); }
                K.snd.coin();
              }
            });
          });
          drops = drops.filter(function (d) { return d.t > 0; });

          if (!over && !spawnQ.length && !foes.length && state === "wave") {
            if (wave >= WAVES) { /* boss killed ends game */ }
            else {
              state = "between"; between = 110; score += 150 + wave * 25;
              heroes.forEach(function (h) { if (h.down) { h.down = false; h.hp = 3; } else h.hp = Math.min(h.maxHp, h.hp + 1); });
              K.snd.win();
            }
          }
          if (state === "between") { between--; if (between <= 0) startWave(); }
          hud();
        },
        draw: function (ctx) {
          ctx.save(); sh.apply(ctx);
          K.vgrad(ctx, 0, 0, W, H, [[0, "#0a0820"], [1, "#16103a"]]);
          // arena floor tiles
          ctx.save();
          K.rr(ctx, ARENA.x, ARENA.y, ARENA.w, ARENA.h, 12); ctx.clip();
          for (var y = ARENA.y; y < ARENA.y + ARENA.h; y += 32) for (var x = ARENA.x; x < ARENA.x + ARENA.w; x += 32) {
            ctx.fillStyle = ((x + y) / 32) % 2 ? "#1e1a44" : "#231e4e";
            ctx.fillRect(x, y, 32, 32);
          }
          // glowing rune circle center
          ctx.strokeStyle = "rgba(125,255,240,0.18)"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(W / 2, H / 2 + 10, 70, 0, TAU); ctx.stroke();
          ctx.beginPath(); ctx.arc(W / 2, H / 2 + 10, 50, frame * 0.005, frame * 0.005 + Math.PI * 1.5); ctx.stroke();
          for (var k = 0; k < 6; k++) { var a = k / 6 * TAU + frame * 0.003; K.circle(ctx, W / 2 + Math.cos(a) * 70, H / 2 + 10 + Math.sin(a) * 70, 3, "rgba(255,207,86,0.35)"); }
          ctx.restore();
          // border
          ctx.strokeStyle = "#38f2b0"; ctx.lineWidth = 3; ctx.shadowColor = "#38f2b0"; ctx.shadowBlur = 10;
          K.rr(ctx, ARENA.x, ARENA.y, ARENA.w, ARENA.h, 12); ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.strokeStyle = "rgba(255,122,208,0.6)"; ctx.lineWidth = 1; K.rr(ctx, ARENA.x + 5, ARENA.y + 5, ARENA.w - 10, ARENA.h - 10, 9); ctx.stroke();

          drops.forEach(function (d) {
            if (d.t < 120 && (frame >> 2) % 2) return;
            var bob = Math.sin(frame * 0.1) * 2;
            if (d.kind === "heart") { K.glow(ctx, d.x, d.y, 14, "rgba(255,92,138,0.5)"); ctx.fillStyle = "#ff5c8a"; ctx.beginPath(); ctx.moveTo(d.x, d.y + 6 + bob); ctx.bezierCurveTo(d.x - 9, d.y - 1 + bob, d.x - 5, d.y - 8 + bob, d.x, d.y - 3 + bob); ctx.bezierCurveTo(d.x + 5, d.y - 8 + bob, d.x + 9, d.y - 1 + bob, d.x, d.y + 6 + bob); ctx.fill(); }
            else { K.glow(ctx, d.x, d.y, 14, "rgba(255,242,122,0.5)"); ctx.fillStyle = "#fff27a"; ctx.beginPath(); ctx.moveTo(d.x + 2, d.y - 8 + bob); ctx.lineTo(d.x - 5, d.y + 1 + bob); ctx.lineTo(d.x, d.y + 1 + bob); ctx.lineTo(d.x - 2, d.y + 8 + bob); ctx.lineTo(d.x + 5, d.y - 1 + bob); ctx.lineTo(d.x, d.y - 1 + bob); ctx.fill(); }
          });

          foes.forEach(function (f) {
            if (f.spawn > 0) { ctx.strokeStyle = "rgba(201,160,255," + (f.spawn / 30).toFixed(2) + ")"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(f.x, f.y, 6 + f.spawn * 0.6, 0, TAU); ctx.stroke(); return; }
            var flash = f.hit > 0;
            ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.beginPath(); ctx.ellipse(f.x, f.y + 10, 12, 4, 0, 0, TAU); ctx.fill();
            var wob = Math.sin(f.t * 4) * 1.5;
            if (f.kind === "blob") {
              ctx.fillStyle = flash ? "#fff" : "#9a6ad8"; ctx.beginPath(); ctx.ellipse(f.x, f.y + 2, 12 + wob, 10 - wob, 0, 0, TAU); ctx.fill();
              K.circle(ctx, f.x - 4, f.y, 2.4, "#fff"); K.circle(ctx, f.x + 4, f.y, 2.4, "#fff"); K.circle(ctx, f.x - 4, f.y + 0.5, 1.2, "#222"); K.circle(ctx, f.x + 4, f.y + 0.5, 1.2, "#222");
            } else if (f.kind === "darter") {
              ctx.fillStyle = flash ? "#fff" : "#ff9f1a"; ctx.beginPath(); ctx.moveTo(f.x + 11, f.y); ctx.lineTo(f.x - 8, f.y - 8); ctx.lineTo(f.x - 4, f.y); ctx.lineTo(f.x - 8, f.y + 8); ctx.closePath(); ctx.fill();
              K.circle(ctx, f.x + 2, f.y, 2, "#222");
            } else if (f.kind === "spitter") {
              ctx.fillStyle = flash ? "#fff" : "#5ac8a0"; K.circle(ctx, f.x, f.y, 12, flash ? "#fff" : "#5ac8a0");
              ctx.fillStyle = "#2a6a50"; ctx.beginPath(); ctx.arc(f.x, f.y + 2, 5, 0, Math.PI); ctx.fill();
              K.circle(ctx, f.x - 4, f.y - 4, 2.5, "#fff"); K.circle(ctx, f.x + 4, f.y - 4, 2.5, "#fff");
            } else if (f.kind === "tank") {
              ctx.fillStyle = flash ? "#fff" : "#6a6a8a"; K.rr(ctx, f.x - 16, f.y - 14, 32, 28, 6); ctx.fill();
              ctx.fillStyle = "#4a4a6a"; ctx.fillRect(f.x - 16, f.y - 4, 32, 3);
              K.circle(ctx, f.x - 6, f.y - 6, 3, "#ff5c8a"); K.circle(ctx, f.x + 6, f.y - 6, 3, "#ff5c8a");
            } else {
              K.glow(ctx, f.x, f.y, 50, "rgba(120,60,200,0.35)");
              ctx.fillStyle = flash ? "#fff" : "#3a2050"; ctx.beginPath(); ctx.ellipse(f.x, f.y, 32, 28, 0, 0, TAU); ctx.fill();
              ctx.fillStyle = flash ? "#fff" : "#5a3080";
              for (var sp = 0; sp < 8; sp++) { var aa = sp / 8 * TAU + f.t * 0.3; ctx.beginPath(); ctx.moveTo(f.x + Math.cos(aa - 0.2) * 28, f.y + Math.sin(aa - 0.2) * 25); ctx.lineTo(f.x + Math.cos(aa) * 42, f.y + Math.sin(aa) * 38); ctx.lineTo(f.x + Math.cos(aa + 0.2) * 28, f.y + Math.sin(aa + 0.2) * 25); ctx.fill(); }
              K.circle(ctx, f.x - 10, f.y - 4, 6, "#fff27a"); K.circle(ctx, f.x + 10, f.y - 4, 6, "#fff27a");
              K.circle(ctx, f.x - 10, f.y - 3, 2.5, "#222"); K.circle(ctx, f.x + 10, f.y - 3, 2.5, "#222");
              ctx.fillStyle = "#1a0a2a"; ctx.beginPath(); ctx.arc(f.x, f.y + 10, 9, 0, Math.PI); ctx.fill();
            }
            if (f.hp < f.maxHp && f.kind !== "boss") { ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(f.x - 10, f.y - 20, 20, 3); ctx.fillStyle = "#ff5c8a"; ctx.fillRect(f.x - 10, f.y - 20, 20 * f.hp / f.maxHp, 3); }
          });
          shots.forEach(function (s) { K.glow(ctx, s.x, s.y, 8, s.col); K.circle(ctx, s.x, s.y, 3, "#fff"); });
          eshots.forEach(function (s) { K.glow(ctx, s.x, s.y, 8, "rgba(255,90,160,0.7)"); K.circle(ctx, s.x, s.y, 4, "#ff5aa0"); });

          heroes.forEach(function (h) {
            ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.beginPath(); ctx.ellipse(h.x, h.y + 12, 11, 4, 0, 0, TAU); ctx.fill();
            if (h.down) {
              ctx.globalAlpha = 0.7; K.circle(ctx, h.x, h.y + 4, 10, K.shade(h.col, 0.5)); ctx.globalAlpha = 1;
              ctx.strokeStyle = h.col; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(h.x, h.y, 18, -Math.PI / 2, -Math.PI / 2 + TAU * h.revive / 90); ctx.stroke();
              K.text(ctx, "DOWN", h.x, h.y - 22, 9, "#ff5c8a");
              return;
            }
            if (h.inv > 0 && (frame >> 2) % 2) return;
            var bob = Math.sin(h.anim * 2) * 1.5;
            K.glow(ctx, h.x, h.y, 22, h.col + "66");
            // flame tail
            ctx.fillStyle = h.col; ctx.beginPath(); ctx.moveTo(h.x - 6, h.y + 6); ctx.quadraticCurveTo(h.x, h.y + 18 + Math.sin(frame * 0.3) * 3, h.x + 6, h.y + 6); ctx.fill();
            K.circle(ctx, h.x, h.y + bob, 11, h.col);
            K.circle(ctx, h.x - 3, h.y - 3 + bob, 4, "rgba(255,255,255,0.45)");
            var ex = Math.cos(h.face) * 2, ey = Math.sin(h.face) * 2;
            K.circle(ctx, h.x - 3.5 + ex, h.y - 1 + ey + bob, 2.4, "#fff"); K.circle(ctx, h.x + 3.5 + ex, h.y - 1 + ey + bob, 2.4, "#fff");
            K.circle(ctx, h.x - 3.5 + ex * 1.6, h.y - 1 + ey * 1.6 + bob, 1.2, "#1a1a2a"); K.circle(ctx, h.x + 3.5 + ex * 1.6, h.y - 1 + ey * 1.6 + bob, 1.2, "#1a1a2a");
            K.text(ctx, h.i ? (twoP ? "P2" : "AI") : "P1", h.x, h.y - 16, 8, h.col);
          });

          fx.draw(ctx); fl.draw(ctx);
          // HUD
          heroes.forEach(function (h) {
            var x0 = h.i ? W - 130 : 12;
            K.text(ctx, h.i ? (twoP ? "P2" : "HELPER") : "P1", x0, 26, 11, h.col, "left");
            for (var i = 0; i < h.maxHp; i++) {
              var hx = x0 + 44 + i * 13;
              ctx.fillStyle = i < h.hp && !h.down ? h.col : "#2a2440";
              ctx.beginPath(); ctx.moveTo(hx + 4, 27); ctx.bezierCurveTo(hx - 3, 21, hx, 15, hx + 4, 19); ctx.bezierCurveTo(hx + 8, 15, hx + 11, 21, hx + 4, 27); ctx.fill();
            }
          });
          K.text(ctx, "WAVE " + wave + "/" + WAVES, W / 2, 26, 13, "#fff");
          if (combo >= 3) K.text(ctx, "COMBO x" + combo, W / 2, H - 6, 11, "#fff27a");
          var boss = foes.filter(function (f) { return f.kind === "boss"; })[0];
          if (boss) { ctx.fillStyle = "rgba(0,0,0,0.55)"; K.rr(ctx, 120, H - 14, 240, 8, 4); ctx.fill(); ctx.fillStyle = "#c07aff"; K.rr(ctx, 120, H - 14, Math.max(3, 240 * boss.hp / boss.maxHp), 8, 4); ctx.fill(); }

          if (state === "intro") {
            ctx.fillStyle = "rgba(0,0,0,0.62)"; ctx.fillRect(0, H / 2 - 56, W, 112);
            K.text(ctx, "TWIN SPARKS", W / 2, H / 2 - 18, 30, "#38f2b0");
            K.text(ctx, twoP ? "Co-op: stand by a downed partner to revive them" : "Solo: a helper spark fights beside you", W / 2, H / 2 + 10, 13, "#fff");
            K.text(ctx, "Survive " + WAVES + " waves · move to start", W / 2, H / 2 + 32, 12, "#ffcf56");
          }
          if (state === "between") { K.text(ctx, "WAVE " + wave + " CLEAR!", W / 2, H / 2, 26, "#7dfff0"); }
          K.scan(ctx, W, H);
          ctx.restore();
          pz.draw(ctx, W, H);
        }
      };
      function hud() {
        opts.onHud({ score: score, extra: (twoP ? "Co-op" : "Solo") + " · Wave " + wave + "/" + WAVES + (combo >= 3 ? " · Combo " + combo : "") });
      }
    }
  });
})();

// Cabinet attract screens for the new flagship games
(function () {
  var ART = window.EV_ARCADE_ART;
  if (!ART || !ART.drawPreview) return;
  function sky(ctx, W, H, c1, c2) { var g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, c1); g.addColorStop(1, c2); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  function stars(ctx, W, H, t, n) { for (var i = 0; i < n; i++) { var x = (i * 97) % W, y = (i * 53) % (H * 0.6); ctx.fillStyle = "rgba(255,255,255," + (0.35 + 0.5 * Math.abs(Math.sin(t * 2 + i))) + ")"; ctx.fillRect(x, y, 2, 2); } }
  function fox(ctx, x, y, s, t) {
    ctx.save(); ctx.translate(x, y + Math.sin(t * 6) * 2); ctx.scale(s, s);
    ctx.fillStyle = "#f08a2e"; ctx.beginPath(); ctx.moveTo(-16, 4); ctx.quadraticCurveTo(-30, -6, -24, -16); ctx.quadraticCurveTo(-18, -4, -10, 0); ctx.fill();
    ctx.fillStyle = "#fff1d6"; ctx.beginPath(); ctx.moveTo(-26, -12); ctx.lineTo(-24, -16); ctx.lineTo(-21, -11); ctx.fill();
    ctx.fillStyle = "#f08a2e"; ctx.beginPath(); ctx.ellipse(0, 2, 15, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-9, 8, 5, 8); ctx.fillRect(5, 8, 5, 8);
    ctx.beginPath(); ctx.arc(13, -6, 9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(7, -12); ctx.lineTo(8, -23); ctx.lineTo(14, -13); ctx.fill();
    ctx.beginPath(); ctx.moveTo(15, -13); ctx.lineTo(21, -22); ctx.lineTo(21, -11); ctx.fill();
    ctx.fillStyle = "#fff1d6"; ctx.beginPath(); ctx.ellipse(19, -3, 5, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#1a1020"; ctx.beginPath(); ctx.arc(23, -3, 1.6, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(14, -8, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  var P = {
    "bramblewood-run": function (ctx, t, W, H) {
      sky(ctx, W, H, "#6cc4ff", "#d8f3ff");
      ctx.fillStyle = "#fff"; [[80, 60], [330, 45]].forEach(function (c) { ctx.beginPath(); ctx.arc(c[0], c[1], 18, 0, Math.PI * 2); ctx.arc(c[0] + 20, c[1] + 4, 14, 0, Math.PI * 2); ctx.arc(c[0] - 18, c[1] + 5, 12, 0, Math.PI * 2); ctx.fill(); });
      ctx.fillStyle = "#3f8f5a"; ctx.beginPath(); ctx.moveTo(0, 250); ctx.quadraticCurveTo(120, 170, 250, 240); ctx.quadraticCurveTo(370, 190, 480, 250); ctx.lineTo(480, 360); ctx.lineTo(0, 360); ctx.fill();
      for (var i = 0; i < 5; i++) { var tx = 30 + i * 110 + 20; ctx.fillStyle = "#6b4226"; ctx.fillRect(tx - 5, 200, 10, 60); ctx.fillStyle = "#2f7a45"; ctx.beginPath(); ctx.arc(tx, 195, 26, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = "#7a4a2a"; ctx.fillRect(0, 270, W, 90); ctx.fillStyle = "#5cc45a"; ctx.fillRect(0, 262, W, 14);
      for (var k = 0; k < 3; k++) { var px = 300 + k * 50, py = 215 + Math.sin(t * 3 + k) * 4; ctx.fillStyle = "#ffd84a"; ctx.beginPath(); for (var j = 0; j < 10; j++) { var a = -Math.PI / 2 + j * Math.PI / 5, r = j % 2 ? 4 : 9; ctx.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r); } ctx.closePath(); ctx.fill(); }
      fox(ctx, 150 + Math.sin(t) * 30, 240, 2.2, t);
      ctx.fillStyle = "#ffe27a"; ctx.beginPath(); ctx.arc(150 + Math.sin(t) * 30 + 40, 225, 6 + Math.sin(t * 8), 0, Math.PI * 2); ctx.fill();
    },
    "emberdeep-delve": function (ctx, t, W, H) {
      sky(ctx, W, H, "#2a1c3a", "#120a1c");
      ctx.strokeStyle = "rgba(255,255,255,0.06)"; ctx.lineWidth = 2;
      for (var y = 40; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      for (var x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      ctx.fillStyle = "#4a3a5e"; [[0, 0, 480, 30], [0, 330, 480, 30], [0, 0, 30, 360], [450, 0, 30, 360], [200, 120, 40, 40], [300, 230, 40, 40]].forEach(function (r) { ctx.fillRect(r[0], r[1], r[2], r[3]); });
      [[60, 70], [420, 290]].forEach(function (p) { var fl = 1 + Math.sin(t * 9 + p[0]) * 0.15; var g = ctx.createRadialGradient(p[0], p[1], 4, p[0], p[1], 120 * fl); g.addColorStop(0, "rgba(255,170,60,0.55)"); g.addColorStop(1, "rgba(255,120,30,0)"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.fillStyle = "#ffb347"; ctx.beginPath(); ctx.ellipse(p[0], p[1], 5, 9 * fl, 0, 0, Math.PI * 2); ctx.fill(); });
      // hero
      ctx.fillStyle = "#3b6fd8"; ctx.fillRect(215, 180, 34, 40); ctx.fillStyle = "#f2c9a0"; ctx.beginPath(); ctx.arc(232, 170, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#8a5a2a"; ctx.fillRect(218, 156, 28, 8);
      ctx.save(); ctx.translate(252, 190); ctx.rotate(-0.6 + Math.sin(t * 4) * 0.5); ctx.fillStyle = "#dfe8ff"; ctx.fillRect(-3, -46, 6, 46); ctx.fillStyle = "#c9a24a"; ctx.fillRect(-10, -4, 20, 5); ctx.restore();
      // chest
      ctx.fillStyle = "#9a5a24"; ctx.fillRect(350, 150, 50, 36); ctx.fillStyle = "#c98a3a"; ctx.fillRect(350, 140 - Math.abs(Math.sin(t * 1.5)) * 8, 50, 14); ctx.fillStyle = "#ffd84a"; ctx.fillRect(371, 158, 8, 10);
      ctx.fillStyle = "#ffd84a"; ctx.font = "bold 22px sans-serif"; ctx.textAlign = "center"; ctx.fillText("EMBERDEEP", W / 2, 300);
    },
    "lanternwatch": function (ctx, t, W, H) {
      sky(ctx, W, H, "#5aa84e", "#3f8a45");
      ctx.strokeStyle = "#d8b27a"; ctx.lineWidth = 34; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(-10, 90); ctx.lineTo(150, 90); ctx.lineTo(150, 250); ctx.lineTo(340, 250); ctx.lineTo(340, 120); ctx.lineTo(490, 120); ctx.stroke();
      [[90, 170, "#ffb347"], [230, 180, "#7dfff0"], [250, 310, "#c07aff"], [410, 200, "#ff6a6a"]].forEach(function (tw, i) {
        ctx.fillStyle = "#5a4a6a"; ctx.fillRect(tw[0] - 16, tw[1] - 6, 32, 22); ctx.fillStyle = tw[2]; ctx.beginPath(); ctx.arc(tw[0], tw[1] - 12, 13, 0, Math.PI * 2); ctx.fill();
        var ph = (t * 1.5 + i * 0.3) % 1; ctx.strokeStyle = tw[2]; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(tw[0], tw[1] - 12); ctx.lineTo(tw[0] + (i % 2 ? 40 : -30) * ph, tw[1] - 12 - 50 * ph); ctx.stroke();
      });
      for (var e = 0; e < 4; e++) { var ex = ((t * 50 + e * 45) % 170); ctx.fillStyle = "#6b3fa0"; ctx.beginPath(); ctx.arc(ex - 10, 90, 11, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#fff"; ctx.fillRect(ex - 15, 87, 3, 3); ctx.fillRect(ex - 8, 87, 3, 3); }
      ctx.fillStyle = "#ffcf56"; ctx.fillRect(440, 96, 26, 40); ctx.fillStyle = "#ff7a2a"; ctx.beginPath(); ctx.arc(453, 116, 7 + Math.sin(t * 7), 0, Math.PI * 2); ctx.fill();
    },
    "neon-drift-circuit": function (ctx, t, W, H) {
      sky(ctx, W, H, "#07021a", "#3a1260"); stars(ctx, W, H, t, 40);
      ctx.fillStyle = "#ffd6f5"; ctx.beginPath(); ctx.arc(110, 70, 26, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#1a0a30"; for (var b = 0; b < 16; b++) { var bh = 30 + ((b * 37) % 60); ctx.fillRect(b * 31, 180 - bh, 26, bh); ctx.fillStyle = "#ff4fd8"; for (var wy = 180 - bh + 6; wy < 172; wy += 12) ctx.fillRect(b * 31 + 6, wy, 4, 5); ctx.fillStyle = "#1a0a30"; }
      ctx.fillStyle = "#1c1c28"; ctx.beginPath(); ctx.moveTo(200, 180); ctx.lineTo(280, 180); ctx.lineTo(470, 360); ctx.lineTo(10, 360); ctx.fill();
      for (var s = 0; s < 8; s++) { var z = ((s / 8) + (t * 0.6) % (1 / 8)); var yy = 180 + z * z * 180; ctx.fillStyle = "#ffe27a"; ctx.fillRect(238 + (z * 0) , yy, 4 + z * 6, 4 + z * 18); }
      ctx.strokeStyle = "#2be8ff"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(200, 180); ctx.lineTo(10, 360); ctx.moveTo(280, 180); ctx.lineTo(470, 360); ctx.stroke();
      var cx = 240 + Math.sin(t * 1.3) * 40;
      ctx.fillStyle = "#ff3f6a"; ctx.beginPath(); ctx.moveTo(cx - 50, 330); ctx.lineTo(cx - 34, 290); ctx.lineTo(cx + 34, 290); ctx.lineTo(cx + 50, 330); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#1a1030"; ctx.fillRect(cx - 26, 296, 52, 16);
      ctx.fillStyle = "#ff2a2a"; ctx.fillRect(cx - 44, 318, 14, 6); ctx.fillRect(cx + 30, 318, 14, 6);
      ctx.fillStyle = "#111"; ctx.fillRect(cx - 58, 326, 14, 18); ctx.fillRect(cx + 44, 326, 14, 18);
    },
    "starlit-deck": function (ctx, t, W, H) {
      sky(ctx, W, H, "#0b1030", "#2a1a55"); stars(ctx, W, H, t, 50);
      ctx.fillStyle = "#f4f0d0"; ctx.beginPath(); ctx.arc(400, 60, 24, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#0b1030"; ctx.beginPath(); ctx.arc(410, 54, 20, 0, Math.PI * 2); ctx.fill();
      var cols = ["#3b6fd8", "#c03a5a", "#3aa06a", "#d89a2a"], names = ["STRIKE", "GUARD", "SPARK", "HEAL"];
      for (var i = 0; i < 4; i++) {
        ctx.save(); ctx.translate(110 + i * 86, 220 + Math.sin(t * 2 + i) * 8); ctx.rotate((i - 1.5) * 0.12);
        ctx.fillStyle = "#f7f2ff"; ctx.fillRect(-36, -54, 72, 108); ctx.fillStyle = cols[i]; ctx.fillRect(-30, -48, 60, 60);
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(0, -18, 16, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = cols[i]; ctx.font = "bold 18px sans-serif"; ctx.textAlign = "center"; ctx.fillText(String(i + 2), 0, -12);
        ctx.fillStyle = "#2a2040"; ctx.font = "bold 12px sans-serif"; ctx.fillText(names[i], 0, 36);
        ctx.restore();
      }
      ctx.fillStyle = "#c9a0ff"; ctx.beginPath(); ctx.ellipse(240, 70, 34, 16, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(210, 62 + Math.sin(t * 6) * 4, 20, 10, -0.4, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(270, 62 - Math.sin(t * 6) * 4, 20, 10, 0.4, 0, Math.PI * 2); ctx.fill();
    },
    "twin-sparks": function (ctx, t, W, H) {
      sky(ctx, W, H, "#071a22", "#0e3340");
      ctx.strokeStyle = "rgba(80,220,255,0.12)"; ctx.lineWidth = 1;
      for (var g = 0; g < W; g += 30) { ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, H); ctx.stroke(); }
      for (var g2 = 0; g2 < H; g2 += 30) { ctx.beginPath(); ctx.moveTo(0, g2); ctx.lineTo(W, g2); ctx.stroke(); }
      [[170, "#38f2b0", 0], [310, "#ff7ad9", 2]].forEach(function (h) {
        var x = h[0] + Math.sin(t * 1.5 + h[2]) * 14, y = 210 + Math.cos(t * 1.7 + h[2]) * 10;
        var gl = ctx.createRadialGradient(x, y, 4, x, y, 60); gl.addColorStop(0, h[1]); gl.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = gl; ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.arc(x, y, 60, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
        ctx.fillStyle = h[1]; ctx.beginPath(); ctx.arc(x, y, 20, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#fff27a"; ctx.lineWidth = 4; for (var k = 0; k < 3; k++) { var ph = ((t * 1.2 + k * 0.33) % 1); ctx.beginPath(); ctx.moveTo(x + (h[2] ? -30 : 30) * ph * 3, y - 60 * ph * 2); ctx.lineTo(x + (h[2] ? -30 : 30) * ph * 3 + (h[2] ? -10 : 10), y - 60 * ph * 2 - 10); ctx.stroke(); }
      });
      for (var f = 0; f < 5; f++) { var fx0 = 40 + f * 100, fy0 = 60 + Math.sin(t * 2 + f) * 10; ctx.fillStyle = "#a050ff"; ctx.beginPath(); ctx.moveTo(fx0, fy0 - 16); ctx.lineTo(fx0 + 14, fy0); ctx.lineTo(fx0, fy0 + 16); ctx.lineTo(fx0 - 14, fy0); ctx.fill(); }
    }
  };
  var orig = ART.drawPreview;
  ART.drawPreview = function (ctx, id, t, W, H) {
    if (P[id]) {
      W = W || 480; H = H || 360;
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      P[id](ctx, t, W, H);
      if (ART.scanlines) ART.scanlines(ctx, W, H, 0.1);
      ctx.restore();
      return;
    }
    return orig.apply(this, arguments);
  };
})();
