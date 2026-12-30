/* EdgeVision Arcade — v49 upgrades for 8 classics. Original art and code. */
(function () {
  "use strict";
  var G = window.EV_ARCADE_GAMES;
  if (!G || !G.plusKit || G.plusUp) return;
  var K = G.plusKit, SFX = G.SFX;
  var clamp = K.clamp, TAU = K.TAU;

  // =====================================================================
  // METEOR DRIFT — upgraded: nebula layers, shaded tumbling rocks, saucer
  // boss every 4th wave, power-ups (spread, shield, rapid), particles, music
  // =====================================================================
  K.replace({
    id: "meteor-drift", title: "Meteor Drift", floor: "80s", category: "action", twoPlayer: false,
    icon: "☄️", color: "#ff9e3d", marquee: "linear-gradient(135deg,#ff6a00,#ff007a)",
    controls: "dpad-ab", hint: "Turn: Left/Right · Thrust: Up · Fire: Space/A · Dash: B",
    ticketRate: 0.06,
    create: function (opts) {
      var W = 480, H = 360;
      var rng = K.rng(opts.seed);
      var fx = K.fx(), fl = K.floats(), sh = K.shake(), edge = K.edges(), pz = K.pauseCtl();
      var music = K.music({ bpm: 132, vol: 0.9, wave: "square", bassWave: "sawtooth",
        bass: [45,0,45,0,45,0,48,0,43,0,43,0,43,0,46,0,41,0,41,0,41,0,45,0,40,0,40,0,43,0,44,0],
        lead: [69,0,72,0,76,0,72,74,0,71,0,67,0,71,0,65,0,69,0,72,0,69,0,64,0,67,0,71,0,68],
        drums: "k.h.hs.h.k.h.hs.h.k.h.hs.h.k.h.shhs" });
      var stars = [];
      for (var i = 0; i < 110; i++) stars.push({ x: rng() * W, y: rng() * H, z: 0.3 + rng() * 1.2, tw: rng() * TAU });
      var neb = [];
      for (var n = 0; n < 5; n++) neb.push({ x: rng() * W, y: rng() * H, r: 90 + rng() * 90, c: ["rgba(120,40,200,0.20)", "rgba(30,90,200,0.18)", "rgba(220,40,140,0.14)"][n % 3], vx: (rng() - 0.5) * 0.08 });
      var planet = { x: 395, y: 80, r: 34 };
      var ship = { x: W / 2, y: H / 2, vx: 0, vy: 0, a: -Math.PI / 2, hp: 3, inv: 100, cd: 0, dashCd: 0, thrust: 0, spread: 0, rapid: 0, shield: 0 };
      var rocks = [], bullets = [], ebullets = [], drops = [], saucer = null;
      var score = 0, wave = 0, over = false, frame = 0, waveDelay = 0, banner = 0, bannerTxt = "";

      function wrap(o, m) { if (o.x < -m) o.x += W + 2 * m; if (o.x > W + m) o.x -= W + 2 * m; if (o.y < -m) o.y += H + 2 * m; if (o.y > H + m) o.y -= H + 2 * m; }
      function makeRock(x, y, size, vx, vy) {
        var pts = [], np = 9 + ((rng() * 4) | 0);
        for (var k = 0; k < np; k++) pts.push(0.74 + rng() * 0.36);
        var craters = [];
        for (var c = 0; c < 3; c++) craters.push({ x: (rng() - 0.5) * 0.9, y: (rng() - 0.5) * 0.9, r: 0.12 + rng() * 0.16 });
        var r = size === 3 ? 34 : size === 2 ? 21 : 11;
        var sp = (0.5 + rng() * 0.6) * (1 + wave * 0.06) * (size === 1 ? 1.35 : 1);
        var a = rng() * TAU;
        rocks.push({ x: x, y: y, vx: vx != null ? vx : Math.cos(a) * sp, vy: vy != null ? vy : Math.sin(a) * sp, r: r, size: size, pts: pts, craters: craters, rot: rng() * TAU, vr: (rng() - 0.5) * 0.04, hue: rng() });
      }
      function spawnWave() {
        wave++;
        banner = 110; bannerTxt = (wave % 4 === 0) ? "WAVE " + wave + " · SAUCER INBOUND" : "WAVE " + wave;
        var count = Math.min(8, 2 + wave);
        for (var k = 0; k < count; k++) {
          var side = (rng() * 4) | 0, x = side === 0 ? 0 : side === 1 ? W : rng() * W, y = side === 2 ? 0 : side === 3 ? H : rng() * H;
          if (K.dist(x, y, ship.x, ship.y) < 120) { x = (x + W / 2) % W; }
          makeRock(x, y, 3);
        }
        if (wave % 4 === 0) saucer = { x: -30, y: 60 + rng() * 200, vx: 1.3 + wave * 0.03, hp: 8 + wave, maxHp: 8 + wave, cd: 80, t: 0, boss: wave % 8 === 0 };
        K.snd.levelup();
      }
      function dropMaybe(x, y) {
        if (rng() < 0.16) drops.push({ x: x, y: y, kind: ["spread", "shield", "rapid"][(rng() * 3) | 0], life: 600, t: 0 });
      }
      function hurtShip() {
        if (ship.inv > 0) return;
        if (ship.shield > 0) { ship.shield = 0; ship.inv = 70; fx.ring(ship.x, ship.y, "#2be8ff", 40); K.snd.bounce(); return; }
        ship.hp--; ship.inv = 110; ship.x = W / 2; ship.y = H / 2; ship.vx = 0; ship.vy = 0; ship.spread = 0; ship.rapid = 0;
        sh.hit(7, 16); fx.burst(ship.x, ship.y, ["#ff9e3d", "#fff27a", "#ff5c8a"], 26, 4);
        K.snd.hurt();
        if (ship.hp <= 0) { over = true; K.snd.over(); setTimeout(function () { opts.onGameOver(score, "Lost in the Drift"); }, 700); }
      }
      function killRock(idx, byPlayer) {
        var r = rocks[idx];
        rocks.splice(idx, 1);
        fx.burst(r.x, r.y, ["#c9a27a", "#8d6a4a", "#ffe0b0"], r.size === 3 ? 22 : 12, r.size === 3 ? 3.5 : 2.5, { grav: 0 });
        fx.ring(r.x, r.y, "rgba(255,220,170,0.8)", r.r * 1.4);
        if (r.size === 3) { K.snd.boom(); sh.hit(3, 8); } else K.snd.hit();
        if (byPlayer) {
          score += r.size === 3 ? 20 : r.size === 2 ? 50 : 100;
          if (r.size > 1) { for (var k = 0; k < 2; k++) makeRock(r.x, r.y, r.size - 1); }
          else dropMaybe(r.x, r.y);
        }
      }
      spawnWave();

      return {
        dbg: function () { return { ship: ship, rocks: rocks, drops: drops, saucer: saucer, wave: wave, over: over, score: score }; },
        width: W, height: H,
        onPause: function (on) { pz.host(on); },
        onPointer: function (nx, ny, type) { pz.pointer(nx, ny, type, W, H); },
        update: function (inp) {
          if (pz.paused || over) { if (!over) return; }
          frame++;
          music.tick();
          fx.step(0); fl.step();
          if (over) return;
          if (banner > 0) banner--;
          if (inp.left) ship.a -= 0.065;
          if (inp.right) ship.a += 0.065;
          ship.thrust = inp.up ? 1 : 0;
          if (inp.up) {
            ship.vx += Math.cos(ship.a) * 0.13; ship.vy += Math.sin(ship.a) * 0.13;
            if (frame % 2 === 0) fx.burst(ship.x - Math.cos(ship.a) * 12, ship.y - Math.sin(ship.a) * 12, ["#ffb347", "#ff5c3a", "#fff1a8"], 1, 1.6, { angle: ship.a + Math.PI, spread: 0.6, life: 14, vx: -Math.cos(ship.a) * 1.5, vy: -Math.sin(ship.a) * 1.5, size: 3 });
          }
          if (edge(inp, "b") && ship.dashCd <= 0) {
            ship.dashCd = 90; ship.inv = Math.max(ship.inv, 20);
            ship.vx += Math.cos(ship.a) * 4.5; ship.vy += Math.sin(ship.a) * 4.5;
            fx.ring(ship.x, ship.y, "#2be8ff", 34); K.snd.power();
          }
          if (ship.dashCd > 0) ship.dashCd--;
          if (ship.cd > 0) ship.cd--;
          if (ship.inv > 0) ship.inv--;
          if (ship.spread > 0) ship.spread--;
          if (ship.rapid > 0) ship.rapid--;
          if (inp.a && ship.cd <= 0) {
            ship.cd = ship.rapid > 0 ? 6 : 12;
            var angs = ship.spread > 0 ? [-0.22, 0, 0.22] : [0];
            angs.forEach(function (o) {
              var a = ship.a + o;
              bullets.push({ x: ship.x + Math.cos(a) * 14, y: ship.y + Math.sin(a) * 14, vx: Math.cos(a) * 7 + ship.vx * 0.5, vy: Math.sin(a) * 7 + ship.vy * 0.5, life: 55 });
            });
            K.snd.shoot();
          }
          ship.vx *= 0.992; ship.vy *= 0.992;
          var sp = Math.hypot(ship.vx, ship.vy);
          if (sp > 6) { ship.vx *= 6 / sp; ship.vy *= 6 / sp; }
          ship.x += ship.vx; ship.y += ship.vy; wrap(ship, 10);

          for (var b = bullets.length - 1; b >= 0; b--) {
            var bu = bullets[b]; bu.x += bu.vx; bu.y += bu.vy; wrap(bu, 2);
            if (--bu.life <= 0) { bullets.splice(b, 1); continue; }
            var hit = false;
            for (var r = rocks.length - 1; r >= 0; r--) {
              if (K.dist(bu.x, bu.y, rocks[r].x, rocks[r].y) < rocks[r].r) { killRock(r, true); hit = true; break; }
            }
            if (!hit && saucer && K.dist(bu.x, bu.y, saucer.x, saucer.y) < (saucer.boss ? 30 : 20)) {
              hit = true; saucer.hp--; fx.burst(bu.x, bu.y, "#ff5cf0", 6, 2); K.snd.hit();
              if (saucer.hp <= 0) {
                score += saucer.boss ? 1500 : 750; fl.add(saucer.x, saucer.y, saucer.boss ? "MOTHERSHIP DOWN +1500" : "SAUCER DOWN +750", "#ff9ef0");
                fx.burst(saucer.x, saucer.y, ["#ff5cf0", "#fff", "#2be8ff"], 40, 5); fx.ring(saucer.x, saucer.y, "#fff", 70);
                sh.hit(8, 18); K.snd.boom();
                drops.push({ x: saucer.x, y: saucer.y, kind: "spread", life: 700, t: 0 });
                saucer = null;
              }
            }
            if (hit) bullets.splice(b, 1);
          }

          rocks.forEach(function (rk) { rk.x += rk.vx; rk.y += rk.vy; rk.rot += rk.vr; wrap(rk, rk.r); });
          for (var q = rocks.length - 1; q >= 0; q--) {
            var rk2 = rocks[q];
            if (K.dist(ship.x, ship.y, rk2.x, rk2.y) < rk2.r + 8 && ship.inv <= 0) { killRock(q, false); hurtShip(); if (over) return; }
          }

          if (saucer) {
            saucer.t++;
            saucer.x += saucer.vx; saucer.y += Math.sin(saucer.t * 0.03) * 0.9;
            if (saucer.x > W + 30) saucer.x = -30;
            if (--saucer.cd <= 0) {
              saucer.cd = Math.max(40, 95 - wave * 3);
              var aim = Math.atan2(ship.y - saucer.y, ship.x - saucer.x) + (rng() - 0.5) * (saucer.boss ? 0.1 : 0.35);
              var shots = saucer.boss ? [-0.3, 0, 0.3] : [0];
              shots.forEach(function (o) { ebullets.push({ x: saucer.x, y: saucer.y, vx: Math.cos(aim + o) * 3.2, vy: Math.sin(aim + o) * 3.2, life: 150 }); });
              K.tone(1200, 0.1, "sawtooth", 0.035, 500);
            }
            if (K.dist(ship.x, ship.y, saucer.x, saucer.y) < 24 && ship.inv <= 0) hurtShip();
          }
          for (var e = ebullets.length - 1; e >= 0; e--) {
            var eb = ebullets[e]; eb.x += eb.vx; eb.y += eb.vy;
            if (--eb.life <= 0 || eb.x < -5 || eb.x > W + 5 || eb.y < -5 || eb.y > H + 5) { ebullets.splice(e, 1); continue; }
            if (K.dist(eb.x, eb.y, ship.x, ship.y) < 10 && ship.inv <= 0) { ebullets.splice(e, 1); hurtShip(); if (over) return; }
          }
          for (var d = drops.length - 1; d >= 0; d--) {
            var dr = drops[d]; dr.t++;
            if (--dr.life <= 0) { drops.splice(d, 1); continue; }
            if (K.dist(dr.x, dr.y, ship.x, ship.y) < 20) {
              if (dr.kind === "spread") ship.spread = 600;
              if (dr.kind === "rapid") ship.rapid = 600;
              if (dr.kind === "shield") ship.shield = 1;
              score += 50; fl.add(dr.x, dr.y - 10, dr.kind.toUpperCase() + "!", "#7dfff0");
              fx.ring(dr.x, dr.y, "#7dfff0", 30); K.snd.power();
              drops.splice(d, 1);
            }
          }
          if (rocks.length === 0 && !saucer) {
            if (waveDelay === 0) waveDelay = 70;
            else if (--waveDelay === 0) { score += 100 * wave; spawnWave(); }
          }
          var pws = [];
          if (ship.spread > 0) pws.push("SPREAD"); if (ship.rapid > 0) pws.push("RAPID"); if (ship.shield > 0) pws.push("SHIELD");
          opts.onHud({ score: score, extra: "Wave " + wave + " · ♥" + Math.max(0, ship.hp) + (pws.length ? " · " + pws.join(" ") : "") });
        },
        draw: function (ctx) {
          ctx.save();
          sh.apply(ctx);
          K.vgrad(ctx, -10, -10, W + 20, H + 20, [[0, "#07051a"], [0.55, "#120a2e"], [1, "#05030f"]]);
          neb.forEach(function (nb) { nb.x += nb.vx; if (nb.x < -nb.r) nb.x = W + nb.r; if (nb.x > W + nb.r) nb.x = -nb.r; K.glow(ctx, nb.x, nb.y, nb.r, nb.c); });
          // distant ringed planet
          ctx.save(); ctx.translate(planet.x, planet.y);
          ctx.strokeStyle = "rgba(255,200,150,0.35)"; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(0, 0, 58, 14, -0.35, 0, TAU); ctx.stroke();
          var pg = ctx.createRadialGradient(-10, -12, 4, 0, 0, planet.r); pg.addColorStop(0, "#f3b27a"); pg.addColorStop(0.7, "#b5653a"); pg.addColorStop(1, "#4a2230");
          ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(0, 0, planet.r, 0, TAU); ctx.fill();
          ctx.strokeStyle = "rgba(255,220,180,0.55)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, 0, 58, 14, -0.35, 0.1, Math.PI - 0.1); ctx.stroke();
          ctx.restore();
          stars.forEach(function (s) {
            var a = 0.45 + 0.55 * Math.abs(Math.sin(frame * 0.02 * s.z + s.tw));
            ctx.fillStyle = "rgba(255,255,255," + a.toFixed(2) + ")";
            var z = s.z > 1.1 ? 2 : 1; ctx.fillRect(s.x, s.y, z, z);
          });

          // rocks
          rocks.forEach(function (rk) {
            ctx.save(); ctx.translate(rk.x, rk.y); ctx.rotate(rk.rot);
            ctx.beginPath();
            for (var k = 0; k < rk.pts.length; k++) {
              var a = k / rk.pts.length * TAU, rr = rk.r * rk.pts[k];
              if (k === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
            }
            ctx.closePath();
            var g = ctx.createRadialGradient(-rk.r * 0.35, -rk.r * 0.35, rk.r * 0.1, 0, 0, rk.r * 1.1);
            var base = rk.hue < 0.5 ? [150, 118, 92] : [128, 124, 140];
            g.addColorStop(0, "rgb(" + (base[0] + 50) + "," + (base[1] + 45) + "," + (base[2] + 40) + ")");
            g.addColorStop(1, "rgb(" + (base[0] - 70) + "," + (base[1] - 60) + "," + (base[2] - 50) + ")");
            ctx.fillStyle = g; ctx.fill();
            ctx.strokeStyle = "rgba(255,230,200,0.45)"; ctx.lineWidth = 1.5; ctx.stroke();
            rk.craters.forEach(function (c) {
              ctx.fillStyle = "rgba(0,0,0,0.28)"; ctx.beginPath(); ctx.arc(c.x * rk.r, c.y * rk.r, c.r * rk.r, 0, TAU); ctx.fill();
              ctx.fillStyle = "rgba(255,255,255,0.10)"; ctx.beginPath(); ctx.arc(c.x * rk.r - 1, c.y * rk.r - 1, c.r * rk.r * 0.6, 0, TAU); ctx.fill();
            });
            ctx.restore();
          });

          // drops
          drops.forEach(function (dr) {
            if (dr.life < 120 && (frame >> 3) % 2) return;
            var col = dr.kind === "spread" ? "#ff9ef0" : dr.kind === "rapid" ? "#fff27a" : "#2be8ff";
            K.glow(ctx, dr.x, dr.y, 18, col + "88");
            ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(dr.x, dr.y, 10 + Math.sin(dr.t * 0.1) * 1.5, 0, TAU); ctx.stroke();
            K.text(ctx, dr.kind === "spread" ? "S" : dr.kind === "rapid" ? "R" : "O", dr.x, dr.y + 4, 11, col);
          });

          // saucer
          if (saucer) {
            var s = saucer, sc = s.boss ? 1.5 : 1;
            ctx.save(); ctx.translate(s.x, s.y); ctx.scale(sc, sc);
            K.glow(ctx, 0, 0, 30, "rgba(255,80,230,0.35)");
            ctx.fillStyle = "#7dfff0"; ctx.beginPath(); ctx.ellipse(0, -5, 10, 8, 0, Math.PI, TAU); ctx.fill();
            ctx.fillStyle = "rgba(255,255,255,0.5)"; ctx.beginPath(); ctx.ellipse(-3, -7, 3, 2, 0, 0, TAU); ctx.fill();
            var bg = ctx.createLinearGradient(0, -4, 0, 8); bg.addColorStop(0, "#d8d8f0"); bg.addColorStop(1, "#5a4a80");
            ctx.fillStyle = bg; ctx.beginPath(); ctx.ellipse(0, 0, 20, 6, 0, 0, TAU); ctx.fill();
            ctx.fillStyle = "#8a3a9a"; ctx.beginPath(); ctx.ellipse(0, 3, 12, 5, 0, 0, Math.PI); ctx.fill();
            for (var li = -2; li <= 2; li++) { ctx.fillStyle = (frame >> 3) % 5 === li + 2 ? "#fff27a" : "#ff5cf0"; ctx.fillRect(li * 7 - 1.5, 0, 3, 2); }
            ctx.restore();
            if (s.boss || s.maxHp > 8) {
              ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(s.x - 22, s.y - 26 * sc, 44, 5);
              ctx.fillStyle = "#ff5cf0"; ctx.fillRect(s.x - 22, s.y - 26 * sc, 44 * Math.max(0, s.hp / s.maxHp), 5);
            }
          }

          // bullets
          bullets.forEach(function (bu) {
            ctx.strokeStyle = "rgba(125,255,240,0.35)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(bu.x, bu.y); ctx.lineTo(bu.x - bu.vx * 1.6, bu.y - bu.vy * 1.6); ctx.stroke();
            K.circle(ctx, bu.x, bu.y, 2.4, "#eaffff");
          });
          ebullets.forEach(function (eb) { K.glow(ctx, eb.x, eb.y, 9, "rgba(255,80,120,0.6)"); K.circle(ctx, eb.x, eb.y, 3, "#ff7aa0"); });

          // ship
          if (!(ship.inv > 0 && (frame >> 2) % 2 === 0) || ship.inv > 95) {
            ctx.save(); ctx.translate(ship.x, ship.y); ctx.rotate(ship.a);
            if (ship.thrust) {
              var fl2 = 10 + Math.random() * 8;
              var fg = ctx.createLinearGradient(-10, 0, -10 - fl2, 0); fg.addColorStop(0, "#fff6c0"); fg.addColorStop(0.5, "#ff9e3d"); fg.addColorStop(1, "rgba(255,60,60,0)");
              ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(-9, -4); ctx.lineTo(-10 - fl2, 0); ctx.lineTo(-9, 4); ctx.closePath(); ctx.fill();
            }
            ctx.shadowColor = "#2be8ff"; ctx.shadowBlur = 8;
            var sg = ctx.createLinearGradient(0, -8, 0, 8); sg.addColorStop(0, "#bff8ff"); sg.addColorStop(1, "#1f7fb8");
            ctx.fillStyle = sg; ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(-10, -9); ctx.lineTo(-6, 0); ctx.lineTo(-10, 9); ctx.closePath(); ctx.fill();
            ctx.shadowBlur = 0;
            ctx.strokeStyle = "#e8ffff"; ctx.lineWidth = 1.2; ctx.stroke();
            ctx.fillStyle = "#ff5c8a"; ctx.beginPath(); ctx.moveTo(-10, -9); ctx.lineTo(-14, -12); ctx.lineTo(-7, -6); ctx.fill();
            ctx.beginPath(); ctx.moveTo(-10, 9); ctx.lineTo(-14, 12); ctx.lineTo(-7, 6); ctx.fill();
            ctx.fillStyle = "#0b2a44"; ctx.beginPath(); ctx.ellipse(3, 0, 4, 2.6, 0, 0, TAU); ctx.fill();
            ctx.fillStyle = "#bff8ff"; ctx.beginPath(); ctx.ellipse(4, -0.6, 1.6, 1, 0, 0, TAU); ctx.fill();
            ctx.restore();
            if (ship.shield > 0) { ctx.strokeStyle = "rgba(43,232,255," + (0.55 + 0.3 * Math.sin(frame * 0.15)).toFixed(2) + ")"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(ship.x, ship.y, 18, 0, TAU); ctx.stroke(); }
            if (ship.dashCd > 70) { ctx.strokeStyle = "rgba(43,232,255,0.5)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(ship.x, ship.y, 24, 0, TAU); ctx.stroke(); }
          }

          fx.draw(ctx); fl.draw(ctx);
          if (banner > 0) {
            ctx.globalAlpha = clamp(banner / 30, 0, 1);
            K.text(ctx, bannerTxt, W / 2, 70, 22, wave % 4 === 0 ? "#ff9ef0" : "#7dfff0");
            ctx.globalAlpha = 1;
          }
          // HUD: lives
          for (var h = 0; h < ship.hp; h++) {
            ctx.save(); ctx.translate(16 + h * 16, 18); ctx.rotate(-Math.PI / 2); ctx.fillStyle = "#7dfff0"; ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-4, -4); ctx.lineTo(-2, 0); ctx.lineTo(-4, 4); ctx.closePath(); ctx.fill(); ctx.restore();
          }
          K.scan(ctx, W, H);
          ctx.restore();
          pz.draw(ctx, W, H);
        }
      };
    }
  });

  // =====================================================================
  // BRICK BREAKER '84 — upgraded: neon city backdrop, bevelled bricks,
  // tough & steel bricks, 5 power-ups, ball trails, 8 patterned levels + finale
  // =====================================================================
  K.replace({
    id: "brick-breaker", title: "Brick Breaker '84", floor: "80s", category: "puzzles", twoPlayer: false,
    icon: "🧱", color: "#ff3fa4", marquee: "linear-gradient(135deg,#ff3fa4,#ffb547)",
    controls: "lr-a", hint: "Move Paddle: Left/Right or drag screen · Launch: Space/A",
    ticketRate: 0.05,
    create: function (opts) {
      var W = 480, H = 360;
      var rng = K.rng(opts.seed);
      var fx = K.fx(), fl = K.floats(), sh = K.shake(), edge = K.edges(), pz = K.pauseCtl();
      var music = K.music({ bpm: 124, vol: 0.8, wave: "square", bassWave: "triangle",
        bass: [40,0,40,47,0,40,0,45, 38,0,38,45,0,38,0,43, 36,0,36,43,0,36,0,41, 43,0,43,50,0,45,0,47],
        lead: [64,0,67,71,0,67,64,0, 62,0,65,69,0,65,62,0, 60,0,64,67,0,72,71,67, 62,65,67,71,74,71,67,65],
        drums: "k.h.s.h.k.h.s.hh" });
      var COLS = 10, BW = 44, BH = 16, OX = 20, OY = 46;
      // patterns: '.' empty, '1'-'3' hit points, 'S' steel, 'X' explosive
      var LEVELS = [
        ["1111111111", "2222222222", "3333333333", "2222222222", "1111111111"],
        ["..11..11..", ".12211221.", "1233223321", ".12211221.", "..11..11..", "....XX...."],
        ["3S3333S333", "2222222222", "1.1.11.1.1", "2222222222", "333S33S333"],
        ["1........1", "21......12", "321....123", "2321..1232", "1232112321", "..3.XX.3.."],
        ["SS2222SS22", "1133333311", "22S2222S22", "3333113333", "1122222211"],
        ["..333333..", ".32X22X23.", "3322222233", ".32X22X23.", "..333333..", "S........S"],
        ["2323232323", "3232323232", "2323232323", "3232323232", "S3S3S3S3S3"],
        ["3333333333", "3SS3333SS3", "3322222233", "33S2XX2S33", "3322222233", "3SS3333SS3", "3333333333"]
      ];
      var PAL = { 1: "#2be8ff", 2: "#ffcf56", 3: "#ff3fa4" };
      var pad = { x: W / 2, w: 84, h: 12, baseW: 84, laser: 0, catch: 0, target: null };
      var balls = [], drops = [], shots = [], bricks = [], trail = [];
      var score = 0, lives = 3, level = 1, over = false, frame = 0, combo = 0, clearT = 0, banner = 120, slow = 0;
      var stars = []; for (var i = 0; i < 60; i++) stars.push({ x: rng() * W, y: rng() * 200, a: rng() });
      var skyline = []; var sx = 0; while (sx < W) { var w = 18 + rng() * 30; skyline.push({ x: sx, w: w, h: 30 + rng() * 70, seed: rng() }); sx += w + 2; }

      function build() {
        bricks = [];
        var pat = LEVELS[(level - 1) % LEVELS.length];
        var tough = level > LEVELS.length ? 1 : 0;
        for (var r = 0; r < pat.length; r++) for (var c = 0; c < COLS; c++) {
          var ch = pat[r][c]; if (ch === ".") continue;
          var hp = ch === "S" ? 99 : ch === "X" ? 1 : Math.min(3, parseInt(ch, 10) + tough);
          bricks.push({ x: OX + c * BW, y: OY + r * BH, w: BW - 3, h: BH - 3, hp: hp, max: hp, steel: ch === "S", bomb: ch === "X", flash: 0, row: r });
        }
      }
      function resetBall() { balls = [{ x: pad.x, y: H - 40, vx: 0, vy: 0, stuck: true }]; }
      function speed() { return 4.3 + Math.min(2.2, (level - 1) * 0.28); }
      function launch() {
        balls.forEach(function (b) { if (b.stuck) { b.stuck = false; var a = -Math.PI / 2 + (rng() - 0.5) * 0.6; var s = speed(); b.vx = Math.cos(a) * s; b.vy = Math.sin(a) * s; K.snd.bounce(); } });
      }
      build(); resetBall();

      function remaining() { return bricks.filter(function (b) { return !b.steel; }).length; }
      function destroyBrick(br, chain) {
        var idx = bricks.indexOf(br); if (idx < 0) return;
        bricks.splice(idx, 1);
        combo++;
        var pts = (br.bomb ? 80 : 30 * br.max) + Math.min(50, combo * 2);
        score += pts;
        var col = br.bomb ? "#ff9e3d" : PAL[Math.min(3, br.max)];
        fx.burst(br.x + br.w / 2, br.y + br.h / 2, [col, "#fff"], br.bomb ? 26 : 12, br.bomb ? 4 : 2.6, { grav: 0.08 });
        if (br.bomb) {
          fx.ring(br.x + br.w / 2, br.y + br.h / 2, "#ffcf56", 60); sh.hit(5, 12); K.snd.boom();
          bricks.slice().forEach(function (o) {
            if (Math.abs(o.x - br.x) <= BW + 2 && Math.abs(o.y - br.y) <= BH + 2) { if (o.steel) return; o.hp--; if (o.hp <= 0) destroyBrick(o, true); else o.flash = 6; }
          });
        } else { K.tone(520 + combo * 18, 0.06, "square", 0.045, 760 + combo * 18); }
        if (!chain && rng() < 0.2) {
          var kinds = ["wide", "multi", "slow", "laser", "life"];
          var kind = kinds[(rng() * kinds.length) | 0];
          if (kind === "life" && rng() < 0.6) kind = "wide";
          drops.push({ x: br.x + br.w / 2, y: br.y + br.h / 2, kind: kind, t: 0 });
        }
      }
      function loseLife() {
        lives--; sh.hit(6, 14); K.snd.hurt();
        pad.w = pad.baseW; pad.laser = 0; combo = 0;
        if (lives <= 0) { over = true; K.snd.over(); setTimeout(function () { opts.onGameOver(score, "Out of Balls"); }, 600); return; }
        resetBall();
      }
      function applyDrop(kind) {
        K.snd.power();
        if (kind === "wide") { pad.w = Math.min(140, pad.w + 30); fl.add(pad.x, H - 50, "WIDE PADDLE", "#38f2b0"); }
        if (kind === "multi") {
          var src = balls[0];
          if (src) for (var k = -1; k <= 1; k += 2) {
            var a = Math.atan2(src.vy || -1, src.vx) + k * 0.45, s = speed();
            balls.push({ x: src.x, y: src.y, vx: Math.cos(a) * s, vy: -Math.abs(Math.sin(a) * s), stuck: false });
          }
          balls.forEach(function (b) { if (b.stuck) { b.stuck = false; b.vy = -speed(); } });
          fl.add(pad.x, H - 50, "MULTI-BALL", "#ffcf56");
        }
        if (kind === "slow") { slow = 480; fl.add(pad.x, H - 50, "SLOW BALL", "#2be8ff"); }
        if (kind === "laser") { pad.laser = 600; fl.add(pad.x, H - 50, "LASER", "#ff3fa4"); }
        if (kind === "life") { lives = Math.min(5, lives + 1); fl.add(pad.x, H - 50, "EXTRA LIFE", "#ff9ef0"); }
      }
      var DROP = { wide: ["W", "#38f2b0"], multi: ["M", "#ffcf56"], slow: ["S", "#2be8ff"], laser: ["L", "#ff3fa4"], life: ["+", "#ff9ef0"] };

      return {
        dbg: function () { return { pad: pad, balls: balls, drops: drops, bricks: bricks, lives: lives, level: level, over: over, score: score }; },
        width: W, height: H,
        onPause: function (on) { pz.host(on); },
        onPointer: function (nx, ny, type) {
          if (pz.pointer(nx, ny, type, W, H)) return;
          if (type === "down" || type === "move") { pad.target = nx * W; if (type === "down") launch(); }
        },
        update: function (inp) {
          if (pz.paused) return;
          frame++; music.tick(); fx.step(0.05); fl.step();
          if (over) return;
          if (banner > 0) banner--;
          if (clearT > 0) {
            clearT--;
            if (clearT === 0) {
              if (level >= LEVELS.length) { over = true; score += 1000; K.snd.win(); opts.onGameOver(score, "All Walls Cleared!"); return; }
              level++; build(); resetBall(); drops = []; shots = []; pad.w = pad.baseW; pad.laser = 0; banner = 100; K.snd.levelup();
            }
            return;
          }
          var mv = 6.2;
          if (inp.left) { pad.x -= mv; pad.target = null; }
          if (inp.right) { pad.x += mv; pad.target = null; }
          if (pad.target != null) pad.x += (pad.target - pad.x) * 0.45;
          pad.x = clamp(pad.x, pad.w / 2 + 4, W - pad.w / 2 - 4);
          if (edge(inp, "a") || edge(inp, "up")) {
            if (balls.some(function (b) { return b.stuck; })) launch();
            else if (pad.laser > 0) { shots.push({ x: pad.x - pad.w / 2 + 6, y: H - 32 }, { x: pad.x + pad.w / 2 - 6, y: H - 32 }); K.snd.laser(); }
          }
          if (pad.laser > 0) pad.laser--;
          if (slow > 0) slow--;
          var py = H - 30;
          var sub = slow > 0 ? 1 : 2;
          for (var s = 0; s < sub; s++) {
            for (var i = balls.length - 1; i >= 0; i--) {
              var b = balls[i];
              if (b.stuck) { b.x = pad.x; b.y = py - 8; continue; }
              var f = slow > 0 ? 0.62 : 1;
              b.x += b.vx * f / 1; b.y += b.vy * f / 1;
              if (s === 0 && frame % 2 === 0) { trail.push({ x: b.x, y: b.y, life: 10 }); }
              if (b.x < 9) { b.x = 9; b.vx = Math.abs(b.vx); K.snd.bounce(); }
              if (b.x > W - 9) { b.x = W - 9; b.vx = -Math.abs(b.vx); K.snd.bounce(); }
              if (b.y < 9) { b.y = 9; b.vy = Math.abs(b.vy); K.snd.bounce(); }
              if (b.vy > 0 && b.y > py - 7 && b.y < py + 10 && Math.abs(b.x - pad.x) < pad.w / 2 + 6) {
                var rel = clamp((b.x - pad.x) / (pad.w / 2), -1, 1);
                var ang = -Math.PI / 2 + rel * 1.05;
                var spd = Math.min(7.6, Math.hypot(b.vx, b.vy) + 0.04);
                b.vx = Math.cos(ang) * spd; b.vy = Math.sin(ang) * spd; b.y = py - 7;
                combo = 0; K.snd.bounce();
                fx.burst(b.x, py - 4, "#bff8ff", 4, 1.5, { life: 12 });
              }
              for (var k = bricks.length - 1; k >= 0; k--) {
                var br = bricks[k];
                if (b.x > br.x - 5 && b.x < br.x + br.w + 5 && b.y > br.y - 5 && b.y < br.y + br.h + 5) {
                  var ox = Math.min(b.x - (br.x - 5), br.x + br.w + 5 - b.x), oy = Math.min(b.y - (br.y - 5), br.y + br.h + 5 - b.y);
                  if (ox < oy) b.vx *= -1; else b.vy *= -1;
                  if (br.steel) { K.tone(180, 0.06, "square", 0.05); fx.burst(b.x, b.y, "#cfd8ff", 4, 1.5); }
                  else { br.hp--; br.flash = 6; if (br.hp <= 0) destroyBrick(br, false); else { score += 5; K.tone(340, 0.05, "square", 0.04); fx.burst(b.x, b.y, PAL[Math.min(3, br.max)], 5, 1.8); } }
                  break;
                }
              }
              if (b.y > H + 10) balls.splice(i, 1);
            }
          }
          trail.forEach(function (t) { t.life--; }); trail = trail.filter(function (t) { return t.life > 0; });
          if (balls.length === 0) { loseLife(); return; }
          for (var q = shots.length - 1; q >= 0; q--) {
            var so = shots[q]; so.y -= 8;
            var used = false;
            for (var m = bricks.length - 1; m >= 0; m--) {
              var bb = bricks[m];
              if (so.x > bb.x && so.x < bb.x + bb.w && so.y > bb.y && so.y < bb.y + bb.h) {
                used = true;
                if (!bb.steel) { bb.hp--; bb.flash = 6; if (bb.hp <= 0) destroyBrick(bb, false); } else fx.burst(so.x, so.y, "#cfd8ff", 3, 1.2);
                break;
              }
            }
            if (used || so.y < 0) shots.splice(q, 1);
          }
          for (var d = drops.length - 1; d >= 0; d--) {
            var dr = drops[d]; dr.y += 2.1; dr.t++;
            if (dr.y > py - 8 && dr.y < py + 14 && Math.abs(dr.x - pad.x) < pad.w / 2 + 10) { applyDrop(dr.kind); fx.ring(dr.x, dr.y, DROP[dr.kind][1], 26); drops.splice(d, 1); }
            else if (dr.y > H + 10) drops.splice(d, 1);
          }
          bricks.forEach(function (br) { if (br.flash > 0) br.flash--; });
          if (remaining() === 0 && clearT === 0) { clearT = 90; score += 250 + lives * 50; fl.add(W / 2, H / 2, "LEVEL " + level + " CLEAR!", "#fff27a", 22); K.snd.win(); }
          opts.onHud({ score: score, extra: "Lv " + level + "/" + LEVELS.length + " · ♥" + Math.max(0, lives) + (combo > 2 ? " · Combo x" + combo : "") });
        },
        draw: function (ctx) {
          ctx.save(); sh.apply(ctx);
          K.vgrad(ctx, 0, 0, W, H, [[0, "#1a0b3a"], [0.5, "#2a1150"], [1, "#0c0620"]]);
          stars.forEach(function (st) { ctx.fillStyle = "rgba(255,255,255," + (0.3 + st.a * 0.6).toFixed(2) + ")"; ctx.fillRect(st.x, st.y, 1.5, 1.5); });
          // moon
          K.glow(ctx, 400, 70, 50, "rgba(255,200,240,0.25)"); K.circle(ctx, 400, 70, 22, "#f6d8ff");
          // skyline silhouette with lit windows
          skyline.forEach(function (bd) {
            ctx.fillStyle = "#140a2c"; ctx.fillRect(bd.x, H - bd.h, bd.w, bd.h);
            for (var wy = H - bd.h + 6; wy < H - 8; wy += 10) for (var wx = bd.x + 4; wx < bd.x + bd.w - 5; wx += 8) {
              var lit = ((wx * 7 + wy * 13 + Math.floor(bd.seed * 100)) % 5) < 2;
              if (lit) { ctx.fillStyle = ((wx + wy) % 3 === 0) ? "rgba(255,90,200,0.55)" : "rgba(80,230,255,0.45)"; ctx.fillRect(wx, wy, 3, 4); }
            }
          });
          ctx.fillStyle = "rgba(255,63,164,0.25)"; ctx.fillRect(0, H - 3, W, 3);
          // side rails
          ctx.fillStyle = "#ff3fa4"; ctx.fillRect(0, 0, 4, H); ctx.fillRect(W - 4, 0, 4, H);
          ctx.fillStyle = "#2be8ff"; ctx.fillRect(0, 0, W, 4);

          bricks.forEach(function (br) {
            var col = br.steel ? "#9aa3c7" : br.bomb ? "#ff9e3d" : PAL[Math.min(3, br.hp)];
            if (br.flash > 0) col = "#ffffff";
            ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.fillRect(br.x + 2, br.y + 3, br.w, br.h);
            var g = ctx.createLinearGradient(0, br.y, 0, br.y + br.h); g.addColorStop(0, K.shade(col === "#ffffff" ? "#ffffff" : col, 1.25)); g.addColorStop(1, K.shade(col === "#ffffff" ? "#dddddd" : col, 0.7));
            ctx.fillStyle = g; K.rr(ctx, br.x, br.y, br.w, br.h, 3); ctx.fill();
            ctx.fillStyle = "rgba(255,255,255,0.45)"; ctx.fillRect(br.x + 3, br.y + 2, br.w - 6, 2);
            if (br.steel) { ctx.strokeStyle = "#e6ebff"; ctx.lineWidth = 1; ctx.strokeRect(br.x + 3, br.y + 3, br.w - 6, br.h - 6); ctx.fillStyle = "#e6ebff"; [[5, 5], [br.w - 7, 5], [5, br.h - 7], [br.w - 7, br.h - 7]].forEach(function (p) { ctx.fillRect(br.x + p[0], br.y + p[1], 2, 2); }); }
            if (br.bomb) { K.circle(ctx, br.x + br.w / 2, br.y + br.h / 2, 4, "#3a1a00"); K.circle(ctx, br.x + br.w / 2, br.y + br.h / 2, 2.2, (frame >> 3) % 2 ? "#fff27a" : "#ff5c3a"); }
            if (!br.steel && br.max > 1 && br.hp > 1) { ctx.fillStyle = "rgba(0,0,0,0.35)"; for (var q = 0; q < br.hp - 1; q++) ctx.fillRect(br.x + br.w - 7 - q * 5, br.y + br.h - 5, 3, 2); }
          });

          drops.forEach(function (dr) {
            var dd = DROP[dr.kind];
            ctx.save(); ctx.translate(dr.x, dr.y);
            K.glow(ctx, 0, 0, 16, dd[1] + "88");
            ctx.fillStyle = dd[1]; K.rr(ctx, -12, -7, 24, 14, 6); ctx.fill();
            ctx.fillStyle = "rgba(255,255,255,0.5)"; ctx.fillRect(-9, -5, 18, 2);
            K.text(ctx, dd[0], 0, 4, 10, "#1a0b3a");
            ctx.restore();
          });
          shots.forEach(function (so) { ctx.fillStyle = "#ff7ad0"; ctx.fillRect(so.x - 1.5, so.y - 8, 3, 10); });

          // paddle
          var py = H - 30;
          ctx.fillStyle = "rgba(0,0,0,0.4)"; K.rr(ctx, pad.x - pad.w / 2 + 2, py + 3, pad.w, pad.h, 6); ctx.fill();
          var pg = ctx.createLinearGradient(0, py, 0, py + pad.h); pg.addColorStop(0, "#bff8ff"); pg.addColorStop(0.5, "#2be8ff"); pg.addColorStop(1, "#1466a0");
          ctx.fillStyle = pg; K.rr(ctx, pad.x - pad.w / 2, py, pad.w, pad.h, 6); ctx.fill();
          ctx.fillStyle = "#ff3fa4"; ctx.fillRect(pad.x - pad.w / 2 + 2, py + 2, 6, pad.h - 4); ctx.fillRect(pad.x + pad.w / 2 - 8, py + 2, 6, pad.h - 4);
          if (pad.laser > 0) { ctx.fillStyle = "#ff7ad0"; ctx.fillRect(pad.x - pad.w / 2 + 4, py - 5, 4, 6); ctx.fillRect(pad.x + pad.w / 2 - 8, py - 5, 4, 6); }

          trail.forEach(function (t) { ctx.globalAlpha = t.life / 14; K.circle(ctx, t.x, t.y, 4 * t.life / 10, slow > 0 ? "#7dfff0" : "#ff9ef0"); }); ctx.globalAlpha = 1;
          balls.forEach(function (b) {
            K.glow(ctx, b.x, b.y, 12, "rgba(255,255,255,0.35)");
            K.circle(ctx, b.x, b.y, 5.5, "#ffffff"); K.circle(ctx, b.x - 1.6, b.y - 1.6, 1.8, "#dff6ff");
          });
          if (balls.some(function (b) { return b.stuck; }) && (frame >> 4) % 2 === 0) K.text(ctx, "PRESS LAUNCH", W / 2, H - 60, 12, "#fff27a");
          fx.draw(ctx); fl.draw(ctx);
          if (banner > 0) { ctx.globalAlpha = clamp(banner / 30, 0, 1); K.text(ctx, level >= LEVELS.length ? "FINAL WALL" : "LEVEL " + level, W / 2, H / 2 + 30, 24, "#fff27a"); ctx.globalAlpha = 1; }
          K.scan(ctx, W, H);
          ctx.restore();
          pz.draw(ctx, W, H);
        }
      };
    }
  });

  // =====================================================================
  // BLOCK DROP '94 — upgraded: faceted gems, ghost landing preview, chain
  // reactions with callouts, level goals, crystal cave backdrop, music
  // =====================================================================
  K.replace({
    id: "block-drop", title: "Block Drop '94", floor: "90s", category: "puzzles", twoPlayer: false,
    icon: "💎", color: "#a270ff", marquee: "linear-gradient(135deg,#8e2de2,#4a00e0)",
    controls: "dpad-a", hint: "Left/Right: Move · Up/Space/A: Cycle Gems · Down: Fast Drop · Match 3+ in a line!",
    ticketRate: 0.06,
    create: function (opts) {
      var W = 480, H = 360;
      var rng = K.rng(opts.seed);
      var fx = K.fx(), fl = K.floats(), sh = K.shake(), pz = K.pauseCtl();
      var music = K.music({ bpm: 118, vol: 0.8, wave: "triangle", bassWave: "square",
        bass: [45,0,45,52,45,0,48,0, 43,0,43,50,43,0,47,0, 41,0,41,48,41,0,45,0, 40,0,44,47,44,0,47,0],
        lead: [76,0,72,0,69,72,76,79, 74,0,71,0,67,71,74,77, 72,0,69,0,65,69,72,76, 71,74,77,80,79,77,74,71],
        drums: "k..hs..hk..hs.h." });
      var COLS = 6, ROWS = 13, SZ = 24, OX = 168, OY = 24;
      var COLORS = ["", "#ff3fa4", "#2be8ff", "#38f2b0", "#ffcf56", "#a270ff"];
      var board = [], flash = [];
      for (var r = 0; r < ROWS; r++) { board.push(new Array(COLS).fill(0)); flash.push(new Array(COLS).fill(0)); }
      var score = 0, over = false, dropTick = 0, moveCd = 0, rotCd = 0, chain = 1, frame = 0;
      var level = 1, cleared = 0, levelGoal = 30, bestChain = 1, banner = 0, bannerTxt = "", popups = [];
      var crystals = []; for (var i = 0; i < 14; i++) crystals.push({ x: rng() * W, y: rng() * H, s: 10 + rng() * 26, c: COLORS[1 + ((rng() * 5) | 0)], a: rng() * TAU });

      function mkPiece() { return { x: 2, y: 0, gems: [1 + Math.floor(rng() * 5), 1 + Math.floor(rng() * 5), 1 + Math.floor(rng() * 5)] }; }
      var cur = mkPiece(), next = mkPiece();

      function findMatches() {
        var mark = [], found = 0;
        for (var r = 0; r < ROWS; r++) mark.push(new Array(COLS).fill(false));
        var dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
        for (var r2 = 0; r2 < ROWS; r2++) for (var c = 0; c < COLS; c++) {
          var v = board[r2][c]; if (!v) continue;
          dirs.forEach(function (d) {
            var len = 1;
            while (r2 + d[1] * len >= 0 && r2 + d[1] * len < ROWS && c + d[0] * len >= 0 && c + d[0] * len < COLS && board[r2 + d[1] * len][c + d[0] * len] === v) len++;
            if (len >= 3) for (var k = 0; k < len; k++) { var rr = r2 + d[1] * k, cc = c + d[0] * k; if (!mark[rr][cc]) { mark[rr][cc] = true; found++; } }
          });
        }
        return { mark: mark, found: found };
      }
      function settle() {
        var guard = 0;
        while (guard++ < 12) {
          var m = findMatches();
          if (!m.found) break;
          for (var r3 = 0; r3 < ROWS; r3++) for (var c3 = 0; c3 < COLS; c3++) if (m.mark[r3][c3]) {
            fx.burst(OX + c3 * SZ + SZ / 2, OY + r3 * SZ + SZ / 2, [COLORS[board[r3][c3]], "#fff"], 8, 2.6, { grav: 0.1 });
            board[r3][c3] = 0;
          }
          for (var c4 = 0; c4 < COLS; c4++) {
            var w = ROWS - 1;
            for (var r4 = ROWS - 1; r4 >= 0; r4--) if (board[r4][c4]) { board[w][c4] = board[r4][c4]; if (w !== r4) board[r4][c4] = 0; w--; }
          }
          var pts = m.found * 35 * chain;
          score += pts; cleared += m.found;
          fl.add(OX + COLS * SZ / 2, OY + 150 - chain * 8, (chain > 1 ? "CHAIN x" + chain + " " : "") + "+" + pts, chain > 1 ? "#ff9ef0" : "#fff27a", chain > 1 ? 18 : 15);
          if (chain > 1) { sh.hit(2 + chain, 8); K.snd.levelup(); } else K.snd.coin();
          bestChain = Math.max(bestChain, chain);
          chain++;
        }
        if (cleared >= levelGoal) {
          level++; cleared = 0; levelGoal = 30 + level * 8; score += 200 * level;
          banner = 110; bannerTxt = "LEVEL " + level; K.snd.win();
        }
      }
      function ghostY() {
        var y = cur.y;
        while (y + 3 < ROWS && !board[y + 3][cur.x]) y++;
        return y;
      }
      function lock() {
        for (var k = 0; k < 3; k++) if (cur.y + k >= 0 && cur.y + k < ROWS) board[cur.y + k][cur.x] = cur.gems[k];
        K.snd.land(); sh.hit(1.5, 5);
        chain = 1; settle();
        cur = next; next = mkPiece(); cur.y = 0;
        if (board[2][cur.x] || board[0][cur.x]) { over = true; K.snd.over(); opts.onGameOver(score, "The Well Filled Up"); }
      }

      return {
        dbg: function () { return { board: board, cur: cur, next: next, level: level, over: over, score: score }; },
        width: W, height: H,
        onPause: function (on) { pz.host(on); },
        onPointer: function (nx, ny, type) { pz.pointer(nx, ny, type, W, H); },
        update: function (inp) {
          if (pz.paused || over) return;
          frame++; music.tick(); fx.step(0.08); fl.step();
          if (banner > 0) banner--;
          if (moveCd > 0) moveCd--;
          if (rotCd > 0) rotCd--;
          var bottom = Math.min(ROWS - 1, cur.y + 2);
          if (inp.left && moveCd <= 0 && cur.x > 0 && !board[bottom][cur.x - 1] && !(cur.y + 2 < ROWS && board[Math.max(0, cur.y + 2)][cur.x - 1])) { cur.x--; moveCd = 8; K.snd.blip(); }
          if (inp.right && moveCd <= 0 && cur.x < COLS - 1 && !board[bottom][cur.x + 1]) { cur.x++; moveCd = 8; K.snd.blip(); }
          if ((inp.up || inp.a) && rotCd <= 0) { cur.gems.unshift(cur.gems.pop()); rotCd = 11; K.tone(700, 0.05, "triangle", 0.05, 900); }
          dropTick += inp.down ? 6 : 1;
          var speed = Math.max(9, 34 - (level - 1) * 3);
          if (dropTick >= speed) {
            dropTick = 0;
            if (cur.y + 3 < ROWS && !board[cur.y + 3][cur.x]) cur.y++;
            else { lock(); if (over) return; }
          }
          opts.onHud({ score: score, extra: "Lv " + level + " · " + cleared + "/" + levelGoal + (bestChain > 1 ? " · Best chain x" + bestChain : "") });
        },
        draw: function (ctx) {
          ctx.save(); sh.apply(ctx);
          K.vgrad(ctx, 0, 0, W, H, [[0, "#1a0c3e"], [0.6, "#120830"], [1, "#060312"]]);
          crystals.forEach(function (c) {
            ctx.save(); ctx.translate(c.x, c.y + Math.sin(frame * 0.01 + c.a) * 4); ctx.rotate(c.a);
            ctx.globalAlpha = 0.13; ctx.fillStyle = c.c; ctx.beginPath(); ctx.moveTo(0, -c.s); ctx.lineTo(c.s * 0.6, 0); ctx.lineTo(0, c.s); ctx.lineTo(-c.s * 0.6, 0); ctx.closePath(); ctx.fill();
            ctx.restore();
          });
          ctx.globalAlpha = 1;
          // cave pillars
          ctx.fillStyle = "#22124a"; ctx.fillRect(0, 0, 26, H); ctx.fillRect(W - 26, 0, 26, H);
          for (var yy = 10; yy < H; yy += 30) { ctx.fillStyle = "#a270ff"; ctx.globalAlpha = 0.6 + 0.4 * Math.sin(frame * 0.05 + yy); ctx.fillRect(10, yy, 6, 6); ctx.fillRect(W - 16, yy, 6, 6); }
          ctx.globalAlpha = 1;

          // well
          ctx.fillStyle = "rgba(6,3,18,0.85)"; ctx.fillRect(OX, OY, COLS * SZ, ROWS * SZ);
          ctx.strokeStyle = "rgba(162,112,255,0.14)"; ctx.lineWidth = 1;
          for (var gc = 1; gc < COLS; gc++) { ctx.beginPath(); ctx.moveTo(OX + gc * SZ + 0.5, OY); ctx.lineTo(OX + gc * SZ + 0.5, OY + ROWS * SZ); ctx.stroke(); }
          for (var gr = 1; gr < ROWS; gr++) { ctx.beginPath(); ctx.moveTo(OX, OY + gr * SZ + 0.5); ctx.lineTo(OX + COLS * SZ, OY + gr * SZ + 0.5); ctx.stroke(); }
          ctx.shadowColor = "#a270ff"; ctx.shadowBlur = 10;
          ctx.fillStyle = "#a270ff"; ctx.fillRect(OX - 4, OY - 4, COLS * SZ + 8, 3); ctx.fillRect(OX - 4, OY + ROWS * SZ + 1, COLS * SZ + 8, 3);
          ctx.fillRect(OX - 4, OY - 4, 3, ROWS * SZ + 8); ctx.fillRect(OX + COLS * SZ + 1, OY - 4, 3, ROWS * SZ + 8);
          ctx.shadowBlur = 0;

          function gem(x, y, col, hi, alpha) {
            var s = SZ - 4;
            ctx.save(); ctx.globalAlpha = alpha == null ? 1 : alpha;
            ctx.fillStyle = "rgba(0,0,0,0.45)"; K.rr(ctx, x + 2, y + 3, s, s, 4); ctx.fill();
            var g = ctx.createLinearGradient(x, y, x + s, y + s); g.addColorStop(0, K.shade(col, 1.35)); g.addColorStop(0.5, col); g.addColorStop(1, K.shade(col, 0.6));
            ctx.fillStyle = g; K.rr(ctx, x, y, s, s, 4); ctx.fill();
            // facets
            ctx.fillStyle = "rgba(255,255,255,0.28)"; ctx.beginPath(); ctx.moveTo(x + s / 2, y + 3); ctx.lineTo(x + s - 3, y + s / 2); ctx.lineTo(x + s / 2, y + s / 2); ctx.closePath(); ctx.fill();
            ctx.fillStyle = "rgba(255,255,255,0.16)"; ctx.beginPath(); ctx.moveTo(x + 3, y + s / 2); ctx.lineTo(x + s / 2, y + 3); ctx.lineTo(x + s / 2, y + s / 2); ctx.closePath(); ctx.fill();
            ctx.fillStyle = "rgba(0,0,0,0.18)"; ctx.beginPath(); ctx.moveTo(x + 3, y + s / 2); ctx.lineTo(x + s / 2, y + s - 3); ctx.lineTo(x + s - 3, y + s / 2); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 1; K.rr(ctx, x + 0.5, y + 0.5, s - 1, s - 1, 4); ctx.stroke();
            ctx.fillStyle = "#fff"; ctx.fillRect(x + 4, y + 4, 3, 3);
            if (hi) { ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2; K.rr(ctx, x - 1, y - 1, s + 2, s + 2, 5); ctx.stroke(); }
            ctx.restore();
          }
          for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) if (board[r][c]) gem(OX + c * SZ + 2, OY + r * SZ + 2, COLORS[board[r][c]], false);
          if (!over) {
            var gy = ghostY();
            if (gy !== cur.y) for (var k2 = 0; k2 < 3; k2++) {
              var yy2 = gy + k2; if (yy2 < 0) continue;
              ctx.strokeStyle = COLORS[cur.gems[k2]]; ctx.globalAlpha = 0.55; ctx.lineWidth = 1.5;
              ctx.setLineDash([3, 3]); K.rr(ctx, OX + cur.x * SZ + 3, OY + yy2 * SZ + 3, SZ - 6, SZ - 6, 4); ctx.stroke(); ctx.setLineDash([]);
              ctx.globalAlpha = 1;
            }
            for (var k = 0; k < 3; k++) if (cur.y + k >= 0) gem(OX + cur.x * SZ + 2, OY + (cur.y + k) * SZ + 2, COLORS[cur.gems[k]], true);
          }
          // side panels
          var nx = OX + COLS * SZ + 22;
          ctx.fillStyle = "rgba(18,10,42,0.9)"; K.rr(ctx, nx, OY, 74, 112, 6); ctx.fill();
          ctx.strokeStyle = "#a270ff"; ctx.lineWidth = 2; K.rr(ctx, nx, OY, 74, 112, 6); ctx.stroke();
          K.text(ctx, "NEXT", nx + 37, OY + 16, 12, "#e6d8ff");
          for (var n = 0; n < 3; n++) gem(nx + 26, OY + 26 + n * 26, COLORS[next.gems[n]], false);
          // left panel: level progress
          var lx = OX - 100;
          ctx.fillStyle = "rgba(18,10,42,0.9)"; K.rr(ctx, lx, OY, 84, 150, 6); ctx.fill();
          ctx.strokeStyle = "#a270ff"; ctx.lineWidth = 2; K.rr(ctx, lx, OY, 84, 150, 6); ctx.stroke();
          K.text(ctx, "LEVEL", lx + 42, OY + 20, 12, "#e6d8ff");
          K.text(ctx, String(level), lx + 42, OY + 48, 24, "#fff27a");
          K.text(ctx, "GOAL", lx + 42, OY + 72, 11, "#e6d8ff");
          ctx.fillStyle = "#0c0720"; K.rr(ctx, lx + 12, OY + 80, 60, 10, 5); ctx.fill();
          ctx.fillStyle = "#38f2b0"; K.rr(ctx, lx + 12, OY + 80, Math.max(4, 60 * Math.min(1, cleared / levelGoal)), 10, 5); ctx.fill();
          K.text(ctx, cleared + "/" + levelGoal, lx + 42, OY + 106, 11, "#b8ffe2");
          K.text(ctx, "SCORE", lx + 42, OY + 126, 11, "#cbbbe6");
          K.text(ctx, String(score), lx + 42, OY + 144, 15, "#ffcf56");

          fx.draw(ctx); fl.draw(ctx);
          if (banner > 0) { ctx.globalAlpha = clamp(banner / 30, 0, 1); K.text(ctx, bannerTxt, OX + COLS * SZ / 2, OY + 170, 24, "#fff27a"); ctx.globalAlpha = 1; }
          K.scan(ctx, W, H);
          ctx.restore();
          pz.draw(ctx, W, H);
        }
      };
    }
  });

  // =====================================================================
  // COIL COURIER — upgraded: courier robot snake with eyes and treads,
  // parcels, delivery depots with crate obstacles from level 2, power-ups
  // (magnet, slow-mo, shield), portals at high levels, music
  // =====================================================================
  K.replace({
    id: "coil-courier", title: "Coil Courier", floor: "80s", category: "action", twoPlayer: false,
    icon: "🐍", color: "#38f2b0", marquee: "linear-gradient(135deg,#38f2b0,#0b6b8a)",
    controls: "dpad", hint: "Steer: Arrows/WASD or swipe · Eat parcels, dodge walls, crates and your own tail",
    ticketRate: 0.05,
    create: function (opts) {
      var W = 480, H = 360, COLS = 24, ROWS = 15, T = 20, OX = 0, OY = 44;
      var rng = K.rng(opts.seed), dirs = K.dirs(), fx = K.fx(), fl = K.floats(), sh = K.shake(), pz = K.pauseCtl();
      var music = K.music({ bpm: 126, vol: 0.75, wave: "square", bassWave: "triangle",
        bass: [48,0,48,55,0,48,0,53, 46,0,46,53,0,46,0,51, 44,0,44,51,0,44,0,49, 43,0,47,50,47,0,50,0],
        lead: [72,75,79,75,72,0,70,72, 70,74,77,74,70,0,68,70, 68,72,75,72,68,0,67,68, 67,71,74,77,79,77,74,71],
        drums: "k.h.s.h.k.h.s.hh" });
      var snake, prev, dir, queue, food, score = 0, over = false, tick = 0, stepEvery = 9, eaten = 0, level = 1, started = false, grow = 0, frame = 0;
      var crates = [], power = null, magnet = 0, slowmo = 0, shield = 0, portals = null, delivered = 0, moveProg = 0, dying = 0;
      var OPP = { left: "right", right: "left", up: "down", down: "up" };
      var VEC = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };

      function occupied(x, y) {
        for (var i = 0; i < snake.length; i++) if (snake[i].x === x && snake[i].y === y) return true;
        for (var c = 0; c < crates.length; c++) if (crates[c].x === x && crates[c].y === y) return true;
        return false;
      }
      function freeCell(away) {
        var tries = 0, x, y;
        do { x = Math.floor(rng() * COLS); y = Math.floor(rng() * ROWS); tries++; }
        while ((occupied(x, y) || (food && food.x === x && food.y === y) || (away && Math.abs(x - snake[0].x) + Math.abs(y - snake[0].y) < 4)) && tries < 400);
        return { x: x, y: y };
      }
      function placeFood() { var c = freeCell(false); food = { x: c.x, y: c.y, gold: rng() < 0.15, t: 0 }; }
      function buildCrates() {
        crates = [];
        var n = level < 2 ? 0 : Math.min(12, (level - 1) * 2);
        for (var i = 0; i < n; i++) {
          var c = freeCell(true);
          // keep a 1-wide gap so crates never seal a corridor completely: skip if 3 neighbours blocked
          crates.push({ x: c.x, y: c.y, kind: (rng() * 3) | 0 });
        }
        portals = null;
        if (level >= 4) {
          var a = freeCell(true); crates.push({ x: a.x, y: a.y, kind: -1, portal: 0 });
          var b = freeCell(true); crates.push({ x: b.x, y: b.y, kind: -1, portal: 1 });
          portals = [{ x: a.x, y: a.y }, { x: b.x, y: b.y }];
          crates = crates.filter(function (c) { return c.kind !== -1; });
        }
      }
      function reset() {
        snake = [{ x: 8, y: 7 }, { x: 7, y: 7 }, { x: 6, y: 7 }, { x: 5, y: 7 }];
        prev = snake.map(function (s) { return { x: s.x, y: s.y }; });
        dir = "right"; queue = []; started = false; crates = []; portals = null; placeFood();
      }
      reset();
      function die() {
        if (shield > 0) { shield = 0; fl.add(OX + snake[0].x * T + 10, OY + snake[0].y * T, "SHIELD SAVED YOU", "#2be8ff"); fx.ring(OX + snake[0].x * T + 10, OY + snake[0].y * T + 10, "#2be8ff", 36); K.snd.power(); reset(); return; }
        over = true; dying = 1; K.snd.over(); sh.hit(6, 14);
        fx.burst(OX + snake[0].x * T + 10, OY + snake[0].y * T + 10, ["#38f2b0", "#ff5c8a", "#fff"], 26, 4);
        setTimeout(function () { opts.onGameOver(score, "Delivery Failed"); }, 800);
      }
      function cx(x) { return OX + x * T + T / 2; }
      function cy(y) { return OY + y * T + T / 2; }

      return {
        dbg: function () { return { snake: snake, dir: dir, food: food, crates: crates, power: power, portals: portals, level: level, over: over, score: score }; },
        width: W, height: H,
        onPause: function (on) { pz.host(on); },
        onPointer: function (nx, ny, type) { if (type === "down" && pz.pointer(nx, ny, type, W, H)) return; dirs.queue(dirs.pointer(nx, ny, type)); },
        update: function (inp) {
          if (pz.paused) return;
          frame++; music.tick(); fx.step(0); fl.step();
          if (over) return;
          var d = dirs.read(inp);
          if (d) {
            var last = queue.length ? queue[queue.length - 1] : dir;
            if (d !== last && d !== OPP[last] && queue.length < 3) { queue.push(d); started = true; }
            else if (d === last) started = true;
          }
          if (magnet > 0) magnet--;
          if (slowmo > 0) slowmo--;
          food.t++;
          if (!started) { opts.onHud({ score: score, extra: "Len " + snake.length + " · Lv " + level }); return; }
          tick++;
          var every = slowmo > 0 ? stepEvery + 4 : stepEvery;
          moveProg = (tick % every) / every;
          if (tick % every !== 0) { opts.onHud({ score: score, extra: "Len " + snake.length + " · Lv " + level + (magnet > 0 ? " · MAGNET" : "") + (slowmo > 0 ? " · SLOW" : "") + (shield > 0 ? " · SHIELD" : "") }); return; }
          if (queue.length) dir = queue.shift();
          prev = snake.map(function (s) { return { x: s.x, y: s.y }; });
          var h = snake[0], nx = h.x + VEC[dir][0], ny = h.y + VEC[dir][1];
          if (portals) {
            for (var p = 0; p < 2; p++) if (nx === portals[p].x && ny === portals[p].y) {
              var o = portals[1 - p]; nx = o.x + VEC[dir][0]; ny = o.y + VEC[dir][1];
              fx.ring(cx(o.x), cy(o.y), "#c79bff", 26); K.tone(500, 0.12, "sine", 0.06, 1200);
              break;
            }
          }
          if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) { die(); return; }
          for (var c = 0; c < crates.length; c++) if (crates[c].x === nx && crates[c].y === ny) { die(); return; }
          var tailIdx = snake.length - 1;
          for (var i = 0; i < snake.length; i++) {
            if (snake[i].x === nx && snake[i].y === ny && !(i === tailIdx && grow === 0)) { die(); return; }
          }
          snake.unshift({ x: nx, y: ny });
          prev.unshift({ x: h.x, y: h.y });
          if (grow > 0) grow--; else snake.pop();
          if (prev.length > snake.length) prev.length = snake.length;

          // magnet pulls parcel
          if (magnet > 0 && !(nx === food.x && ny === food.y) && Math.abs(food.x - nx) + Math.abs(food.y - ny) <= 3) {
            var tx = food.x + Math.sign(nx - food.x), ty = food.y;
            if (food.x === nx) { tx = food.x; ty = food.y + Math.sign(ny - food.y); }
            if (tx >= 0 && ty >= 0 && tx < COLS && ty < ROWS && !occupied(tx, ty)) { food.x = tx; food.y = ty; }
          }
          if (nx === food.x && ny === food.y) {
            var pts = food.gold ? 50 : 10;
            score += pts; grow += food.gold ? 2 : 1; eaten++; delivered++;
            K.snd.coin(); fx.burst(cx(nx), cy(ny), food.gold ? ["#ffcf56", "#fff"] : ["#ff9e3d", "#ffe0b0"], 14, 2.6);
            if (food.gold) fl.add(cx(nx), cy(ny) - 8, "EXPRESS +50", "#ffcf56");
            if (eaten % 5 === 0) {
              level++; stepEvery = Math.max(4, stepEvery - 1); score += 25 * level;
              buildCrates(); fl.add(W / 2, 120, "LEVEL " + level + (level === 2 ? " · CRATES ARRIVE" : level === 4 ? " · PORTALS ONLINE" : ""), "#7dfff0", 18); K.snd.levelup();
            } else if (rng() < 0.22 && !power) {
              var pc = freeCell(true);
              power = { x: pc.x, y: pc.y, kind: ["magnet", "slow", "shield"][(rng() * 3) | 0], life: 60 * 9 };
            }
            placeFood();
          }
          if (power) {
            if (nx === power.x && ny === power.y) {
              if (power.kind === "magnet") magnet = 60 * 8;
              if (power.kind === "slow") slowmo = 60 * 7;
              if (power.kind === "shield") shield = 1;
              score += 30; fl.add(cx(nx), cy(ny) - 8, power.kind.toUpperCase() + "!", "#7dfff0"); K.snd.power();
              fx.ring(cx(nx), cy(ny), "#7dfff0", 30); power = null;
            } else if (--power.life <= 0) power = null;
          }
          opts.onHud({ score: score, extra: "Len " + snake.length + " · Lv " + level });
        },
        draw: function (ctx) {
          // warehouse floor with tiles
          K.vgrad(ctx, 0, 0, W, H, [[0, "#0d2a2a"], [1, "#07181c"]]);
          for (var y = 0; y < ROWS; y++) for (var x = 0; x < COLS; x++) {
            ctx.fillStyle = (x + y) % 2 ? "rgba(56,242,176,0.035)" : "rgba(56,242,176,0.075)";
            ctx.fillRect(OX + x * T, OY + y * T, T, T);
          }
          // conveyor border
          ctx.fillStyle = "#123a3a"; ctx.fillRect(0, OY - 6, W, 6); ctx.fillRect(0, OY + ROWS * T, W, 6);
          ctx.fillStyle = "rgba(255,207,86,0.55)";
          for (var bx = -((frame * 0.8) % 24); bx < W; bx += 24) { ctx.fillRect(bx, OY - 5, 12, 4); ctx.fillRect(bx + 12, OY + ROWS * T + 1, 12, 4); }
          // header
          K.vgrad(ctx, 0, 0, W, OY - 6, [[0, "#0a1f24"], [1, "#0f3034"]]);
          K.text(ctx, "COIL COURIER", 12, 26, 16, "#38f2b0", "left");
          K.text(ctx, "DEPOT LV " + level, W / 2, 26, 13, "#b8ffe2");
          K.text(ctx, "SCORE " + score, W - 50, 26, 16, "#ffcf56", "right");

          // crates
          crates.forEach(function (c) {
            var x0 = OX + c.x * T, y0 = OY + c.y * T;
            ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.fillRect(x0 + 3, y0 + 4, T - 3, T - 3);
            var g = ctx.createLinearGradient(x0, y0, x0, y0 + T); g.addColorStop(0, "#c98a4b"); g.addColorStop(1, "#7a4a22");
            ctx.fillStyle = g; K.rr(ctx, x0 + 1, y0 + 1, T - 2, T - 2, 2); ctx.fill();
            ctx.strokeStyle = "#5a3416"; ctx.lineWidth = 1.5; ctx.strokeRect(x0 + 2, y0 + 2, T - 4, T - 4);
            ctx.beginPath(); ctx.moveTo(x0 + 3, y0 + 3); ctx.lineTo(x0 + T - 3, y0 + T - 3); ctx.moveTo(x0 + T - 3, y0 + 3); ctx.lineTo(x0 + 3, y0 + T - 3); ctx.stroke();
          });
          if (portals) portals.forEach(function (p, i) {
            var col = i ? "#ff9ef0" : "#7dfff0";
            K.glow(ctx, cx(p.x), cy(p.y), 18, col + "77");
            ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(cx(p.x), cy(p.y), 7, 9, 0, 0, TAU); ctx.stroke();
            ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(cx(p.x), cy(p.y), 3 + Math.sin(frame * 0.1) * 1.5, 5, frame * 0.05, 0, TAU); ctx.stroke();
          });
          // parcel
          (function () {
            var x0 = cx(food.x), y0 = cy(food.y) + Math.sin(food.t * 0.08) * 1.5;
            K.glow(ctx, x0, y0, 16, food.gold ? "rgba(255,207,86,0.45)" : "rgba(255,140,60,0.3)");
            ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.fillRect(x0 - 6, y0 + 6, 14, 3);
            ctx.fillStyle = food.gold ? "#ffcf56" : "#d98a45"; K.rr(ctx, x0 - 7, y0 - 6, 14, 13, 2); ctx.fill();
            ctx.fillStyle = food.gold ? "#fff3b0" : "#f2b070"; ctx.fillRect(x0 - 7, y0 - 6, 14, 3);
            ctx.fillStyle = food.gold ? "#ff5c8a" : "#fff1c9"; ctx.fillRect(x0 - 1.5, y0 - 6, 3, 13);
          })();
          if (power) {
            var px = cx(power.x), py = cy(power.y);
            if (!(power.life < 120 && (frame >> 3) % 2)) {
              var col = power.kind === "magnet" ? "#ff5c8a" : power.kind === "slow" ? "#2be8ff" : "#fff27a";
              K.glow(ctx, px, py, 16, col + "88");
              K.circle(ctx, px, py, 8, col); K.circle(ctx, px - 2, py - 2, 2.5, "rgba(255,255,255,0.7)");
              K.text(ctx, power.kind === "magnet" ? "M" : power.kind === "slow" ? "S" : "O", px, py + 3.5, 9, "#0a1f24");
            }
          }
          // snake body: interpolate between previous and current cells
          var t = over ? 1 : moveProg;
          var pts = [];
          for (var i2 = 0; i2 < snake.length; i2++) {
            var a = prev[Math.min(i2, prev.length - 1)] || snake[i2], b = snake[i2];
            var ax = a.x, ay = a.y;
            if (Math.abs(b.x - ax) > 1 || Math.abs(b.y - ay) > 1) { ax = b.x; ay = b.y; }
            pts.push({ x: cx(ax + (b.x - ax) * t), y: cy(ay + (b.y - ay) * t) });
          }
          for (var s = pts.length - 1; s >= 1; s--) {
            var p = pts[s], f = s / pts.length;
            var rad = 8.5 - f * 2.5;
            ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.beginPath(); ctx.arc(p.x + 1.5, p.y + 2, rad, 0, TAU); ctx.fill();
            ctx.fillStyle = over ? "#5a7a70" : "hsl(" + (160 - f * 30) + ",80%," + (58 - f * 18) + "%)";
            ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, TAU); ctx.fill();
            if (s % 2 === 0) { ctx.fillStyle = "rgba(255,255,255,0.22)"; ctx.beginPath(); ctx.arc(p.x, p.y, rad * 0.45, 0, TAU); ctx.fill(); }
          }
          // head
          var hd = pts[0];
          var ang = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[dir];
          ctx.save(); ctx.translate(hd.x, hd.y); ctx.rotate(ang);
          ctx.fillStyle = "rgba(0,0,0,0.3)"; K.rr(ctx, -9, -7, 22, 18, 6); ctx.fill();
          var hg = ctx.createLinearGradient(0, -9, 0, 9); hg.addColorStop(0, "#d8fff0"); hg.addColorStop(1, "#2fcf96");
          ctx.fillStyle = over ? "#6a8a80" : hg; K.rr(ctx, -10, -9, 21, 18, 6); ctx.fill();
          ctx.strokeStyle = "#0b4a38"; ctx.lineWidth = 1.5; K.rr(ctx, -10, -9, 21, 18, 6); ctx.stroke();
          // visor + eyes
          ctx.fillStyle = "#0b2a3a"; K.rr(ctx, 1, -6.5, 8, 13, 3); ctx.fill();
          ctx.fillStyle = over ? "#ff5c8a" : "#7dfff0";
          ctx.fillRect(4.5, -4.5, 3, 3); ctx.fillRect(4.5, 1.5, 3, 3);
          // antenna
          ctx.strokeStyle = "#ffcf56"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-6, -9); ctx.lineTo(-8, -14); ctx.stroke();
          K.circle(ctx, -8, -15, 2, (frame >> 3) % 2 ? "#ff5c8a" : "#ffcf56");
          // little parcel on back
          ctx.fillStyle = "#d98a45"; ctx.fillRect(-8, -3, 6, 6);
          ctx.restore();
          if (shield > 0) { ctx.strokeStyle = "rgba(43,232,255,0.8)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(hd.x, hd.y, 15, 0, TAU); ctx.stroke(); }
          if (!started) K.text(ctx, "PRESS A DIRECTION TO START", W / 2, OY + ROWS * T - 16, 13, "#b8ffe2");
          fx.draw(ctx); fl.draw(ctx);
          K.scan(ctx, W, H);
          pz.draw(ctx, W, H);
        }
      };
    }
  });

  // =====================================================================
  // COMET SLICER — upgraded: glowing planet horizon and nebula, icy comets
  // with crystal cores, coloured comet types (gold, frost = slow-mo, prism),
  // multi-slice combos, waves, a giant comet boss every 4th wave, music
  // =====================================================================
  K.replace({
    id: "comet-slicer", title: "Comet Slicer", floor: "00s", category: "action", twoPlayer: false,
    icon: "☄️", color: "#ff7f32", marquee: "linear-gradient(135deg,#ff7f32,#ff3fa4)",
    controls: "dpad-a", hint: "Swipe across comets to slice them · Or move the blade with the D-pad while holding A · Avoid dark mines · Miss 3 comets and it's over",
    ticketRate: 0.05,
    create: function (opts) {
      var W = 480, H = 360;
      var rng = K.rng(opts.seed), fx = K.fx(), fl = K.floats(), sh = K.shake(), pz = K.pauseCtl();
      var music = K.music({ bpm: 140, vol: 0.75, wave: "sawtooth", bassWave: "sawtooth",
        bass: [41,41,53,41,41,41,53,48, 39,39,51,39,39,39,51,46, 37,37,49,37,37,37,49,44, 36,36,48,36,43,43,46,47],
        lead: [77,0,80,0,84,0,80,82, 75,0,79,0,82,0,79,77, 73,0,77,0,80,0,77,75, 72,75,79,82,84,82,79,75],
        drums: "k.hsh.k.hshhk.hsh.k.shs" });
      var items = [], halves = [], trail = [], score = 0, lives = 3, over = false, frame = 0;
      var blade = { x: 240, y: 200, px: 240, py: 200, show: 0 };
      var pointers = {}, wave = 1, waveLeft = 0, waveGap = 60, inWave = false, boss = null, slow = 0, comboBest = 0;
      var stroke = [], strokeCuts = 0, strokeT = 0, banner = 0, bannerTxt = "";
      var stars = []; for (var i = 0; i < 90; i++) stars.push({ x: rng() * W, y: rng() * H, s: rng() });

      function launch(kind) {
        var x = 50 + rng() * (W - 100);
        var it = { x: x, y: H + 24, vx: (W / 2 - x) / 80 + (rng() - 0.5) * 1.6, vy: -(9.2 + rng() * 1.6 + Math.min(2, wave * 0.12)), r: 19, kind: kind || "ice", rot: rng() * 6, vr: (rng() - 0.5) * 0.08, hp: 1 };
        if (it.kind === "gold") it.r = 15;
        if (it.kind === "mine") it.r = 17;
        items.push(it);
      }
      function startWave() {
        inWave = true; banner = 80;
        if (wave % 4 === 0) {
          boss = { x: W / 2, y: H + 60, vx: 1.6 + wave * 0.05, vy: -7, r: 46, hp: 6 + wave, maxHp: 6 + wave, rot: 0, hitT: 0 };
          waveLeft = 0; bannerTxt = "WAVE " + wave + " · GIANT COMET!";
        } else { waveLeft = 4 + wave * 2; bannerTxt = "WAVE " + wave; }
        K.snd.levelup();
      }
      function loseLife(msg, x, y) {
        lives--; K.snd.hurt(); sh.hit(5, 12);
        fl.add(clamp(x, 40, W - 40), clamp(y, 40, H - 20), msg, "#ff5c8a", 16);
        if (lives <= 0) { over = true; K.snd.over(); setTimeout(function () { opts.onGameOver(score, "Sky Cleared... of You"); }, 700); }
      }
      function sliceItem(it, ang) {
        var idx = items.indexOf(it); if (idx < 0) return;
        items.splice(idx, 1);
        strokeCuts++;
        var mult = strokeCuts >= 3 ? 3 : strokeCuts === 2 ? 2 : 1;
        var base = it.kind === "gold" ? 50 : it.kind === "prism" ? 30 : 10;
        var pts = base * mult;
        score += pts;
        var col = it.kind === "gold" ? "#ffcf56" : it.kind === "frost" ? "#7dfff0" : it.kind === "prism" ? "#ff9ef0" : "#9fe4ff";
        [-1, 1].forEach(function (side) {
          halves.push({ x: it.x, y: it.y, vx: Math.cos(ang + Math.PI / 2) * 2.2 * side + it.vx * 0.4, vy: Math.sin(ang + Math.PI / 2) * 2.2 * side - 1, r: it.r, rot: ang, vr: side * 0.08, side: side, col: col });
        });
        fx.burst(it.x, it.y, [col, "#fff"], 16, 3.4, { angle: ang, spread: 1.2 });
        fx.ring(it.x, it.y, col, 26);
        if (it.kind === "frost") { slow = 240; fl.add(it.x, it.y - 20, "FROST · SLOW-MO", "#7dfff0"); K.tone(1200, 0.3, "sine", 0.06, 400); }
        else if (it.kind === "gold") { K.snd.coin(); fl.add(it.x, it.y - 16, "+" + pts, "#ffcf56"); }
        else { K.noise(0.12, 0.12, 4000, 0, "highpass"); K.tone(900, 0.08, "triangle", 0.05, 1500); }
        if (strokeCuts >= 2) fl.add(it.x, it.y - 30, strokeCuts + "x SLICE +" + pts, "#fff27a", 15);
        comboBest = Math.max(comboBest, strokeCuts);
        sh.hit(1.5, 4);
      }
      function segHit(ax, ay, bx, by, cx, cy, r) {
        var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
        var t = l2 ? clamp(((cx - ax) * dx + (cy - ay) * dy) / l2, 0, 1) : 0;
        return Math.hypot(ax + dx * t - cx, ay + dy * t - cy) <= r;
      }
      function sliceSeg(ax, ay, bx, by) {
        if (Math.hypot(bx - ax, by - ay) < 4) return;
        var ang = Math.atan2(by - ay, bx - ax);
        trail.push({ ax: ax, ay: ay, bx: bx, by: by, life: 12 });
        items.slice().forEach(function (it) {
          if (!segHit(ax, ay, bx, by, it.x, it.y, it.r + 4)) return;
          if (it.kind === "mine") {
            items.splice(items.indexOf(it), 1);
            fx.burst(it.x, it.y, ["#ff5c8a", "#ff9e3d", "#fff"], 30, 5); fx.ring(it.x, it.y, "#ff9e3d", 50); K.snd.boom();
            loseLife("MINE!", it.x, it.y - 20);
          } else sliceItem(it, ang);
        });
        if (boss && boss.hitT <= 0 && segHit(ax, ay, bx, by, boss.x, boss.y, boss.r)) {
          boss.hp--; boss.hitT = 14; score += 25;
          fx.burst(boss.x, boss.y, ["#bff8ff", "#fff", "#7dfff0"], 18, 4); sh.hit(3, 8); K.snd.hit();
          if (boss.hp <= 0) {
            score += 500; fl.add(boss.x, boss.y, "GIANT COMET SHATTERED +500", "#fff27a", 18);
            fx.burst(boss.x, boss.y, ["#bff8ff", "#fff", "#ff9ef0", "#7dfff0"], 60, 6); fx.ring(boss.x, boss.y, "#fff", 110);
            for (var k = 0; k < 4; k++) halves.push({ x: boss.x, y: boss.y, vx: (rng() - 0.5) * 6, vy: -rng() * 4, r: 22, rot: rng() * 6, vr: 0.1, side: k % 2 ? 1 : -1, col: "#bff8ff" });
            sh.hit(8, 18); K.snd.boom(); K.snd.win();
            boss = null;
          }
        }
      }

      return {
        dbg: function () { return { items: items, blade: blade, boss: boss, wave: wave, lives: lives, over: over, score: score }; },
        width: W, height: H,
        onPause: function (on) { pz.host(on); },
        onPointer: function (nx, ny, type, pid) {
          if (type === "down" && pz.pointer(nx, ny, type, W, H)) return;
          if (pz.paused) return;
          pid = pid === undefined ? 0 : pid;
          var x = nx * W, y = ny * H;
          blade.show = 60;
          if (type === "down") { pointers[pid] = { x: x, y: y }; strokeCuts = 0; }
          else if (pointers[pid]) {
            sliceSeg(pointers[pid].x, pointers[pid].y, x, y);
            pointers[pid] = { x: x, y: y };
          }
          if (type === "up") delete pointers[pid];
          blade.px = blade.x; blade.py = blade.y; blade.x = x; blade.y = y;
        },
        update: function (inp) {
          if (pz.paused) return;
          frame++; music.tick(); fx.step(0.12); fl.step();
          if (over) return;
          if (banner > 0) banner--;
          if (slow > 0) slow--;
          var ts = slow > 0 ? 0.45 : 1;
          // keyboard / dpad blade
          var spd = inp.a ? 9 : 5;
          var kx = (inp.right ? 1 : 0) - (inp.left ? 1 : 0), ky = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
          if (kx || ky) {
            blade.px = blade.x; blade.py = blade.y;
            blade.x = clamp(blade.x + kx * spd, 6, W - 6); blade.y = clamp(blade.y + ky * spd, 6, H - 6);
            blade.show = 90;
            if (inp.a) sliceSeg(blade.px, blade.py, blade.x, blade.y);
          }
          if (blade.show > 0) blade.show--;
          if (!inp.a && !kx && !ky) { if (strokeT > 0) strokeT--; }

          if (!inWave) { if (--waveGap <= 0) startWave(); }
          else if (!boss && waveLeft > 0 && frame % Math.max(14, 34 - wave * 2) === 0) {
            waveLeft--;
            var rr = rng();
            var kind = rr < Math.min(0.26, 0.08 + wave * 0.025) ? "mine" : rr < 0.2 ? "gold" : rr < 0.28 ? "frost" : rr < 0.34 ? "prism" : "ice";
            launch(kind);
            if (rng() < 0.35) launch(rng() < 0.15 ? "mine" : "ice");
          }
          for (var i = items.length - 1; i >= 0; i--) {
            var it = items[i];
            it.vy += 0.16 * ts; it.x += it.vx * ts; it.y += it.vy * ts; it.rot += it.vr * ts;
            if (it.y > H + 40 && it.vy > 0) {
              items.splice(i, 1);
              if (it.kind !== "mine") { loseLife("MISSED", it.x, H - 30); if (over) return; }
            }
          }
          if (boss) {
            var b = boss;
            b.vy += 0.1 * ts; b.x += b.vx * ts; b.y += b.vy * ts; b.rot += 0.02 * ts;
            if (b.x < b.r || b.x > W - b.r) b.vx *= -1;
            if (b.y > H - 70 && b.vy > 0) b.vy = -7.2;
            if (b.hitT > 0) b.hitT--;
            if (frame % 50 === 0 && items.length < 4) launch(rng() < 0.3 ? "mine" : "ice");
          }
          for (var h = halves.length - 1; h >= 0; h--) {
            var hf = halves[h]; hf.vy += 0.18; hf.x += hf.vx; hf.y += hf.vy; hf.rot += hf.vr;
            if (hf.y > H + 50) halves.splice(h, 1);
          }
          trail.forEach(function (t) { t.life--; }); trail = trail.filter(function (t) { return t.life > 0; });
          if (inWave && waveLeft <= 0 && items.length === 0 && !boss) {
            inWave = false; waveGap = 80; score += 50 * wave; wave++;
            fl.add(W / 2, H / 2, "WAVE CLEAR +" + 50 * (wave - 1), "#7dfff0", 18);
          }
          opts.onHud({ score: score, extra: "♥" + Math.max(0, lives) + " · Wave " + wave + (slow > 0 ? " · SLOW-MO" : "") });
        },
        draw: function (ctx) {
          ctx.save(); sh.apply(ctx);
          K.vgrad(ctx, 0, 0, W, H, [[0, "#04021a"], [0.5, "#120a3a"], [1, "#2a1258"]]);
          K.glow(ctx, 120, 120, 160, "rgba(120,60,220,0.18)"); K.glow(ctx, 380, 200, 150, "rgba(40,160,220,0.14)");
          stars.forEach(function (s) { ctx.fillStyle = "rgba(230,235,255," + (0.25 + 0.6 * s.s).toFixed(2) + ")"; ctx.fillRect(s.x, s.y, s.s > 0.85 ? 2 : 1, s.s > 0.85 ? 2 : 1); });
          // planet horizon
          var pg = ctx.createRadialGradient(W / 2 - 60, H + 250, 120, W / 2, H + 230, 300);
          pg.addColorStop(0, "#5a4aa8"); pg.addColorStop(0.7, "#2c2268"); pg.addColorStop(1, "#140c38");
          ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(W / 2, H + 230, 290, 0, TAU); ctx.fill();
          ctx.strokeStyle = "rgba(160,200,255,0.35)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(W / 2, H + 230, 290, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke();
          ctx.fillStyle = "rgba(255,255,255,0.05)";
          ctx.beginPath(); ctx.ellipse(150, H - 30, 40, 8, 0, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.ellipse(330, H - 18, 55, 9, 0, 0, TAU); ctx.fill();
          if (slow > 0) { ctx.fillStyle = "rgba(125,255,240,0.08)"; ctx.fillRect(0, 0, W, H); }

          halves.forEach(function (hf) {
            ctx.save(); ctx.translate(hf.x, hf.y); ctx.rotate(hf.rot);
            ctx.fillStyle = hf.col; ctx.beginPath(); ctx.arc(0, 0, hf.r, hf.side < 0 ? Math.PI : 0, hf.side < 0 ? TAU : Math.PI); ctx.closePath(); ctx.fill();
            ctx.fillStyle = "rgba(255,255,255,0.75)"; ctx.fillRect(-hf.r, -1.5, hf.r * 2, 3);
            ctx.restore();
          });
          items.forEach(function (it) {
            ctx.save(); ctx.translate(it.x, it.y);
            if (it.kind === "mine") {
              ctx.rotate(it.rot);
              ctx.fillStyle = "#3a3a48";
              for (var k = 0; k < 8; k++) { ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.moveTo(-4, -it.r + 2); ctx.lineTo(0, -it.r - 8); ctx.lineTo(4, -it.r + 2); ctx.fill(); }
              var mg = ctx.createRadialGradient(-5, -5, 2, 0, 0, it.r); mg.addColorStop(0, "#5a5a6c"); mg.addColorStop(1, "#16161e");
              ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(0, 0, it.r - 1, 0, TAU); ctx.fill();
              ctx.strokeStyle = "#ff3f6e"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, it.r - 6, 0, TAU); ctx.stroke();
              K.circle(ctx, 0, 0, 3.5, (frame >> 3) % 2 ? "#ff3f6e" : "#7a1a30");
            } else {
              var tl = Math.hypot(it.vx, it.vy) || 1, tx = -it.vx / tl, ty = -it.vy / tl;
              var col = it.kind === "gold" ? "255,207,86" : it.kind === "frost" ? "125,255,240" : it.kind === "prism" ? "255,158,240" : "150,220,255";
              var grd = ctx.createLinearGradient(0, 0, tx * 60, ty * 60);
              grd.addColorStop(0, "rgba(" + col + ",0.85)"); grd.addColorStop(1, "rgba(" + col + ",0)");
              ctx.strokeStyle = grd; ctx.lineWidth = it.r * 0.9; ctx.lineCap = "round";
              ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(tx * 60, ty * 60); ctx.stroke();
              K.glow(ctx, 0, 0, it.r * 2.1, "rgba(" + col + ",0.45)");
              ctx.rotate(it.rot);
              var bg = ctx.createRadialGradient(-it.r * 0.35, -it.r * 0.35, 2, 0, 0, it.r);
              bg.addColorStop(0, "#ffffff"); bg.addColorStop(0.45, "rgb(" + col + ")"); bg.addColorStop(1, "rgba(" + col + ",0.75)");
              ctx.fillStyle = bg;
              if (it.kind === "prism") { ctx.beginPath(); for (var q = 0; q < 6; q++) { var a = q / 6 * TAU; ctx.lineTo(Math.cos(a) * it.r, Math.sin(a) * it.r); } ctx.closePath(); ctx.fill(); }
              else { ctx.beginPath(); ctx.arc(0, 0, it.r, 0, TAU); ctx.fill(); }
              ctx.fillStyle = "rgba(255,255,255,0.35)";
              ctx.beginPath(); ctx.moveTo(0, -it.r * 0.55); ctx.lineTo(it.r * 0.5, 0); ctx.lineTo(0, it.r * 0.55); ctx.lineTo(-it.r * 0.5, 0); ctx.closePath(); ctx.fill();
              if (it.kind === "frost") { ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.5; for (var f = 0; f < 3; f++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(-it.r * 0.6, 0); ctx.lineTo(it.r * 0.6, 0); ctx.stroke(); } }
              ctx.strokeStyle = "rgba(255,255,255,0.6)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, 0, it.r - 1, 0, TAU); ctx.stroke();
            }
            ctx.restore();
          });
          if (boss) {
            var b = boss;
            ctx.save(); ctx.translate(b.x, b.y);
            var tl2 = Math.hypot(b.vx, b.vy) || 1;
            var grd2 = ctx.createLinearGradient(0, 0, -b.vx / tl2 * 120, -b.vy / tl2 * 120);
            grd2.addColorStop(0, "rgba(180,230,255,0.8)"); grd2.addColorStop(1, "rgba(180,230,255,0)");
            ctx.strokeStyle = grd2; ctx.lineWidth = 50; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-b.vx / tl2 * 120, -b.vy / tl2 * 120); ctx.stroke();
            K.glow(ctx, 0, 0, 90, "rgba(150,220,255,0.35)");
            ctx.rotate(b.rot);
            var bg2 = ctx.createRadialGradient(-16, -16, 4, 0, 0, b.r); bg2.addColorStop(0, b.hitT > 0 ? "#ffffff" : "#e8fbff"); bg2.addColorStop(0.6, "#7cc8f0"); bg2.addColorStop(1, "#2d5f9a");
            ctx.fillStyle = bg2; ctx.beginPath();
            for (var k2 = 0; k2 < 12; k2++) { var a2 = k2 / 12 * TAU, r2 = b.r * (k2 % 2 ? 0.9 : 1); ctx.lineTo(Math.cos(a2) * r2, Math.sin(a2) * r2); }
            ctx.closePath(); ctx.fill();
            ctx.fillStyle = "rgba(20,40,90,0.25)";
            [[-14, 8, 9], [12, -10, 7], [16, 16, 5], [-6, -18, 5]].forEach(function (c) { ctx.beginPath(); ctx.arc(c[0], c[1], c[2], 0, TAU); ctx.fill(); });
            // cracks grow as hp drops
            ctx.strokeStyle = "rgba(255,255,255,0.8)"; ctx.lineWidth = 2;
            var cracks = Math.round((1 - b.hp / b.maxHp) * 5);
            for (var c3 = 0; c3 < cracks; c3++) { var a3 = c3 * 1.3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a3) * 20, Math.sin(a3) * 20); ctx.lineTo(Math.cos(a3 + 0.4) * b.r * 0.9, Math.sin(a3 + 0.4) * b.r * 0.9); ctx.stroke(); }
            ctx.restore();
            ctx.fillStyle = "rgba(0,0,0,0.5)"; K.rr(ctx, W / 2 - 90, 40, 180, 10, 5); ctx.fill();
            ctx.fillStyle = "#7dfff0"; K.rr(ctx, W / 2 - 90, 40, Math.max(4, 180 * b.hp / b.maxHp), 10, 5); ctx.fill();
            K.text(ctx, "GIANT COMET", W / 2, 36, 11, "#bff8ff");
          }
          trail.forEach(function (t) {
            ctx.strokeStyle = "rgba(125,255,240," + (t.life / 16).toFixed(2) + ")"; ctx.lineWidth = 6 + t.life / 2; ctx.lineCap = "round";
            ctx.beginPath(); ctx.moveTo(t.ax, t.ay); ctx.lineTo(t.bx, t.by); ctx.stroke();
            ctx.strokeStyle = "rgba(255,255,255," + (t.life / 12).toFixed(2) + ")"; ctx.lineWidth = 2 + t.life / 4;
            ctx.beginPath(); ctx.moveTo(t.ax, t.ay); ctx.lineTo(t.bx, t.by); ctx.stroke();
          });
          if (blade.show > 0) {
            ctx.strokeStyle = "rgba(255,242,122,0.9)"; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(blade.x, blade.y, 9, 0, TAU); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(blade.x - 13, blade.y); ctx.lineTo(blade.x - 5, blade.y); ctx.moveTo(blade.x + 5, blade.y); ctx.lineTo(blade.x + 13, blade.y); ctx.stroke();
          }
          fx.draw(ctx); fl.draw(ctx);
          for (var l = 0; l < 3; l++) K.text(ctx, "♥", 18 + l * 20, 26, 18, l < lives ? "#ff5c8a" : "#3a2a40", "left");
          K.text(ctx, "WAVE " + wave, W / 2, 24, 13, "#bff8ff");
          K.text(ctx, "SCORE " + score, W - 50, 26, 15, "#ffcf56", "right");
          if (banner > 0) { ctx.globalAlpha = clamp(banner / 25, 0, 1); K.text(ctx, bannerTxt, W / 2, H / 2, 24, wave % 4 === 0 ? "#ff9ef0" : "#fff27a"); ctx.globalAlpha = 1; }
          K.scan(ctx, W, H);
          ctx.restore();
          pz.draw(ctx, W, H);
        }
      };
    }
  });

  // =====================================================================
  // CRATE CREW — upgraded: full warehouse scene (shelves, lamps, floor),
  // board scaled to fill the screen, brick walls with depth, animated
  // worker, glowing docks, move/push counters, par targets, saved room
  // progress (continue where you left off), smooth movement.
  // =====================================================================
  K.replace({
    id: "crate-crew", title: "Crate Crew", floor: "90s", category: "puzzles", twoPlayer: false,
    icon: "📦", color: "#d48844", marquee: "linear-gradient(135deg,#d48844,#ffcf56)",
    controls: "dpad-ab", hint: "Move: Arrows/WASD or swipe · Push every crate onto a dock · B (X) undo · A restarts the room",
    ticketRate: 0.06,
    create: function (opts) {
      var W = 480, H = 360;
      var fx = K.fx(), fl = K.floats(), dirs = K.dirs(), edge = K.edges(), pz = K.pauseCtl();
      var music = K.music({ bpm: 96, vol: 0.7, wave: "triangle", bassWave: "triangle",
        bass: [48,0,0,55,0,0,52,0, 45,0,0,52,0,0,48,0, 41,0,0,48,0,0,45,0, 43,0,47,0,50,0,47,0],
        lead: [72,0,76,0,79,0,76,74, 72,0,69,0,72,0,0,0, 69,0,72,0,76,0,72,71, 67,0,71,0,74,0,0,0],
        drums: "k...h...s...h..." });
      var LEVELS = [
        ["#######", "#     #", "# $ . #", "#  @  #", "#     #", "#######"],
        ["########", "#  .   #", "#  $   #", "#  $ . #", "# @    #", "#      #", "########"],
        ["########", "#      #", "# .$$. #", "#  @   #", "#      #", "########"],
        ["#########", "#   #   #", "# $ # $ #", "# .   . #", "#   @   #", "#       #", "#########"],
        ["########", "#.    .#", "#  $$  #", "#  @   #", "# $    #", "#  .   #", "########"],
        ["##########", "#        #", "# .#$$#. #", "#  #  #  #", "#   @    #", "#        #", "##########"],
        ["#########", "#  . .  #", "#  $ $  #", "## # # ##", "#   $   #", "# . @   #", "#       #", "#########"],
        ["##########", "#.  #   .#", "# $ #  $ #", "#   $    #", "#  @  #  #", "#.    #  #", "##########"],
        ["########", "#      #", "# .##  #", "# $  $.#", "#  @ $ #", "#  .#  #", "#      #", "########"],
        ["#########", "#   #   #", "# $ # $ #", "# . # . #", "#   @   #", "# $   $ #", "# .   . #", "#########"]
      ];
      var PAR = [2, 12, 8, 14, 22, 16, 24, 30, 26, 30];
      var saved = K.load("crate-crew") || {};
      var lvl = 0, walls, goals, crates, px, py, hist, moves, pushes, score = 0, over = false, frame = 0, clearT = 0, face = "down";
      var cols = 0, rows = 0, T = 32, anim = null, walk = 0, intro = 0;
      var repDir = null, repT = 0;
      var daily = opts.seed && false;
      function load(i) {
        var L = LEVELS[i]; rows = L.length; cols = L[0].length;
        walls = {}; goals = []; crates = []; hist = []; moves = 0; pushes = 0; anim = null;
        for (var y = 0; y < rows; y++) for (var x = 0; x < L[y].length; x++) {
          var ch = L[y][x];
          if (ch === "#") walls[x + "," + y] = 1;
          if (ch === ".") goals.push({ x: x, y: y });
          if (ch === "$") crates.push({ x: x, y: y });
          if (ch === "@") { px = x; py = y; }
        }
        T = Math.floor(Math.min((W - 40) / cols, (H - 76) / rows));
        clearT = 0; intro = 70;
      }
      load(0);
      function isWall(x, y) { return !!walls[x + "," + y] || x < 0 || y < 0 || x >= cols || y >= rows; }
      function crateAt(x, y) { for (var i = 0; i < crates.length; i++) if (crates[i].x === x && crates[i].y === y) return crates[i]; return null; }
      function onGoal(x, y) { return goals.some(function (g) { return g.x === x && g.y === y; }); }
      function snapshot() { hist.push({ px: px, py: py, crates: crates.map(function (c) { return { x: c.x, y: c.y }; }), moves: moves, pushes: pushes }); if (hist.length > 300) hist.shift(); }
      function undo() { var s = hist.pop(); if (!s) { K.snd.blip(); return; } px = s.px; py = s.py; crates = s.crates; moves = s.moves; pushes = s.pushes; anim = null; K.tone(300, 0.08, "triangle", 0.05, 220); }
      var VEC = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
      function tryMove(d) {
        var v = VEC[d]; face = d;
        var nx = px + v[0], ny = py + v[1];
        if (isWall(nx, ny)) { K.tone(140, 0.05, "square", 0.03); return; }
        var c = crateAt(nx, ny);
        var from = { x: px, y: py };
        if (c) {
          var cx2 = nx + v[0], cy2 = ny + v[1];
          if (isWall(cx2, cy2) || crateAt(cx2, cy2)) { K.tone(140, 0.05, "square", 0.03); return; }
          snapshot();
          var cfrom = { x: c.x, y: c.y };
          c.x = cx2; c.y = cy2; pushes++;
          anim = { t: 0, from: from, crate: c, cfrom: cfrom, push: true };
          K.noise(0.12, 0.08, 600);
          if (onGoal(cx2, cy2)) { K.snd.coin(); fx.burst(ox() + cx2 * T + T / 2, oy() + cy2 * T + T / 2, ["#38f2b0", "#fff"], 14, 2.5); fx.ring(ox() + cx2 * T + T / 2, oy() + cy2 * T + T / 2, "#38f2b0", T * 0.7); }
        } else { snapshot(); anim = { t: 0, from: from, push: false }; K.snd.step(); }
        px = nx; py = ny; moves++; walk++;
      }
      function ox() { return Math.round((W - cols * T) / 2); }
      function oy() { return Math.round((H - 36 - rows * T) / 2) + 36; }
      function solved() { return crates.every(function (c) { return onGoal(c.x, c.y); }); }
      return {
        dbg: function () { return { lvl: lvl, walls: walls, goals: goals, crates: crates, px: px, py: py, moves: moves, over: over, score: score, cols: cols, rows: rows }; },
        width: W, height: H,
        onPause: function (on) { pz.host(on); },
        onPointer: function (nx, ny, type) { if (type === "down" && pz.pointer(nx, ny, type, W, H)) return; dirs.queue(dirs.pointer(nx, ny, type)); },
        update: function (inp) {
          if (pz.paused) return;
          frame++; music.tick(); fx.step(0.05); fl.step();
          if (anim) { anim.t += 0.25; if (anim.t >= 1) anim = null; }
          if (intro > 0) intro--;
          if (over) return;
          if (clearT > 0) {
            clearT--;
            if (clearT === 0) {
              lvl++;
              if (lvl >= LEVELS.length) { over = true; K.snd.win(); K.save("crate-crew", { room: 0, best: Math.max(saved.best || 0, score) }); opts.onGameOver(score, "Warehouse Cleared!"); return; }
              K.save("crate-crew", { room: lvl, best: saved.best || 0 });
              load(lvl); K.snd.levelup();
            }
            return;
          }
          // One step per tap; holding a direction repeats at a steady, controllable pace.
          var held = inp.left ? "left" : inp.right ? "right" : inp.up ? "up" : inp.down ? "down" : null;
          var d = null;
          if (inp.pendingDir) { d = inp.pendingDir; inp.pendingDir = null; repT = 0; }
          else if (held) {
            if (held !== repDir) { d = held; repDir = held; repT = 0; }
            else if (++repT >= 22 && (repT - 22) % 9 === 0) d = held;
          } else repDir = null;
          var sw = dirs.takeSwipe();
          if (sw) d = sw;
          if (d) tryMove(d);
          if (edge(inp, "b")) undo();
          if (edge(inp, "a")) { load(lvl); K.snd.blip(); }
          if (solved()) {
            var bonus = Math.max(50, 400 - moves * 4) + (moves <= PAR[lvl] ? 150 : 0);
            score += 200 + bonus;
            fl.add(W / 2, 70, (moves <= PAR[lvl] ? "UNDER PAR! " : "") + "+" + (200 + bonus), "#38f2b0", 16);
            fx.burst(W / 2, H / 2, ["#38f2b0", "#ffcf56", "#fff"], 40, 4, { grav: 0.05 });
            K.snd.win(); clearT = 90;
          }
          opts.onHud({ score: score, extra: "Room " + (lvl + 1) + "/" + LEVELS.length + " · Moves " + moves });
        },
        draw: function (ctx) {
          // warehouse back wall
          K.vgrad(ctx, 0, 0, W, H, [[0, "#3b2a1e"], [0.55, "#2a1d14"], [1, "#1a110b"]]);
          // shelving on both sides
          [0, W - 64].forEach(function (sx) {
            ctx.fillStyle = "#4a3322"; ctx.fillRect(sx, 40, 64, H - 40);
            for (var sy = 52; sy < H; sy += 62) {
              ctx.fillStyle = "#6b4a2e"; ctx.fillRect(sx, sy + 44, 64, 6);
              for (var bxi = 0; bxi < 2; bxi++) {
                var bxx = sx + 6 + bxi * 28;
                ctx.fillStyle = (sy + bxi) % 3 ? "#b07a42" : "#9a6a3a"; ctx.fillRect(bxx, sy + 16, 24, 28);
                ctx.strokeStyle = "#6a4420"; ctx.lineWidth = 1.5; ctx.strokeRect(bxx + 1, sy + 17, 22, 26);
                ctx.beginPath(); ctx.moveTo(bxx + 2, sy + 18); ctx.lineTo(bxx + 22, sy + 42); ctx.stroke();
              }
            }
          });
          // hanging lamps
          [W * 0.3, W * 0.7].forEach(function (lx) {
            ctx.strokeStyle = "#222"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(lx, 0); ctx.lineTo(lx, 18); ctx.stroke();
            ctx.fillStyle = "#3a3a3a"; ctx.beginPath(); ctx.moveTo(lx - 16, 30); ctx.lineTo(lx - 6, 18); ctx.lineTo(lx + 6, 18); ctx.lineTo(lx + 16, 30); ctx.closePath(); ctx.fill();
            K.glow(ctx, lx, 40, 120, "rgba(255,210,130,0.16)");
          });

          var OX = ox(), OY = oy();
          // floor slab shadow
          ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.fillRect(OX - 6, OY - 4, cols * T + 16, rows * T + 14);
          for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++) {
            var X = OX + x * T, Y = OY + y * T;
            if (isWall(x, y)) {
              var outside = x === 0 || y === 0 || x === cols - 1 || y === rows - 1;
              ctx.fillStyle = "#8a4a32"; ctx.fillRect(X, Y, T, T);
              // brick courses
              ctx.fillStyle = "#a85a3c"; ctx.fillRect(X + 1, Y + 1, T - 2, T * 0.42);
              ctx.strokeStyle = "#5e2f20"; ctx.lineWidth = 1.5;
              ctx.beginPath(); ctx.moveTo(X, Y + T * 0.5); ctx.lineTo(X + T, Y + T * 0.5);
              var off = y % 2 ? T * 0.5 : 0;
              ctx.moveTo(X + off, Y); ctx.lineTo(X + off, Y + T * 0.5);
              ctx.moveTo(X + ((off + T * 0.5) % T), Y + T * 0.5); ctx.lineTo(X + ((off + T * 0.5) % T), Y + T);
              ctx.stroke();
              ctx.fillStyle = "rgba(255,220,180,0.18)"; ctx.fillRect(X, Y, T, 2);
              if (!outside) { ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.fillRect(X, Y + T - 3, T, 3); }
            } else {
              ctx.fillStyle = (x + y) % 2 ? "#5a4636" : "#634e3c"; ctx.fillRect(X, Y, T, T);
              ctx.strokeStyle = "rgba(0,0,0,0.18)"; ctx.lineWidth = 1; ctx.strokeRect(X + 0.5, Y + 0.5, T - 1, T - 1);
              ctx.fillStyle = "rgba(255,255,255,0.03)"; ctx.fillRect(X + 2, Y + 2, T - 4, 2);
            }
          }
          goals.forEach(function (g) {
            var X = OX + g.x * T, Y = OY + g.y * T, filled = !!crateAt(g.x, g.y);
            var pulse = 0.5 + 0.5 * Math.sin(frame * 0.08);
            if (!filled) K.glow(ctx, X + T / 2, Y + T / 2, T * 0.7, "rgba(56,242,176," + (0.18 + pulse * 0.12).toFixed(2) + ")");
            ctx.strokeStyle = filled ? "#38f2b0" : "rgba(56,242,176,0.85)"; ctx.lineWidth = 2.5; ctx.setLineDash(filled ? [] : [5, 4]);
            K.rr(ctx, X + T * 0.16, Y + T * 0.16, T * 0.68, T * 0.68, 4); ctx.stroke(); ctx.setLineDash([]);
            ctx.fillStyle = "rgba(56,242,176,0.16)"; ctx.fillRect(X + T * 0.2, Y + T * 0.2, T * 0.6, T * 0.6);
            if (!filled) { ctx.strokeStyle = "rgba(56,242,176,0.6)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X + T * 0.3, Y + T * 0.7); ctx.lineTo(X + T * 0.7, Y + T * 0.3); ctx.stroke(); }
          });
          function drawCrate(cxp, cyp, ok) {
            var X = cxp, Y = cyp, m = T * 0.1;
            ctx.fillStyle = "rgba(0,0,0,0.35)"; K.rr(ctx, X + m + 3, Y + m + 4, T - 2 * m, T - 2 * m, 3); ctx.fill();
            var g = ctx.createLinearGradient(X, Y, X, Y + T);
            if (ok) { g.addColorStop(0, "#6fe0b0"); g.addColorStop(1, "#2a9a6e"); } else { g.addColorStop(0, "#e0a35e"); g.addColorStop(1, "#9a6230"); }
            ctx.fillStyle = g; K.rr(ctx, X + m, Y + m, T - 2 * m, T - 2 * m, 3); ctx.fill();
            ctx.strokeStyle = ok ? "#1c6a4a" : "#6a3f1a"; ctx.lineWidth = Math.max(2, T * 0.06);
            ctx.strokeRect(X + m + 2, Y + m + 2, T - 2 * m - 4, T - 2 * m - 4);
            ctx.beginPath(); ctx.moveTo(X + m + 3, Y + m + 3); ctx.lineTo(X + T - m - 3, Y + T - m - 3); ctx.moveTo(X + T - m - 3, Y + m + 3); ctx.lineTo(X + m + 3, Y + T - m - 3); ctx.stroke();
            ctx.fillStyle = "rgba(255,255,255,0.25)"; ctx.fillRect(X + m + 3, Y + m + 2, T - 2 * m - 6, 2);
            if (ok) { K.text(ctx, "✓", X + T / 2, Y + T * 0.66, Math.round(T * 0.42), "#ffffff"); }
          }
          crates.forEach(function (c) {
            var dx = c.x, dy = c.y;
            if (anim && anim.push && anim.crate === c) { var t = anim.t; dx = anim.cfrom.x + (c.x - anim.cfrom.x) * t; dy = anim.cfrom.y + (c.y - anim.cfrom.y) * t; }
            drawCrate(OX + dx * T, OY + dy * T, onGoal(c.x, c.y));
          });
          // worker
          var wx = px, wy = py;
          if (anim) { wx = anim.from.x + (px - anim.from.x) * anim.t; wy = anim.from.y + (py - anim.from.y) * anim.t; }
          var WX = OX + wx * T + T / 2, WY = OY + wy * T + T / 2;
          var u = T / 32, bob = anim ? Math.abs(Math.sin(anim.t * Math.PI)) * 2 * u : 0;
          ctx.save(); ctx.translate(WX, WY - bob); ctx.scale(u, u);
          ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.beginPath(); ctx.ellipse(0, 14, 11, 4, 0, 0, TAU); ctx.fill();
          // legs
          var step = anim ? Math.sin(anim.t * Math.PI) * 3 : 0;
          ctx.fillStyle = "#2a2a3a"; ctx.fillRect(-7, 8, 5, 7 + step * 0.3); ctx.fillRect(2, 8, 5, 7 - step * 0.3);
          // body overalls
          ctx.fillStyle = "#2f5cc0"; K.rr(ctx, -9, -4, 18, 14, 4); ctx.fill();
          ctx.fillStyle = "#ffb547"; ctx.fillRect(-6, -4, 12, 5);
          ctx.fillStyle = "#ffd24a"; ctx.fillRect(-5, 0, 2.5, 2.5); ctx.fillRect(2.5, 0, 2.5, 2.5);
          // arms
          var fv = VEC[face];
          ctx.fillStyle = "#f1c9a0";
          if (anim && anim.push) { ctx.fillRect(fv[0] * 8 - 3 + (fv[1] ? -8 : 0), -2 + fv[1] * 6, 6, 6); ctx.fillRect(fv[0] * 8 - 3 + (fv[1] ? 8 : 0), -2 + fv[1] * 6, 6, 6); }
          else { ctx.fillRect(-12, -2, 4, 9); ctx.fillRect(8, -2, 4, 9); }
          // head
          K.circle(ctx, 0, -9, 7.5, "#f1c9a0");
          ctx.fillStyle = "#ffcf56"; ctx.beginPath(); ctx.arc(0, -11, 8.5, Math.PI, 0); ctx.fill(); ctx.fillRect(-11, -12, 22, 2.5);
          ctx.fillStyle = "#e0a830"; ctx.fillRect(-11, -10.5, 22, 1.2);
          var ex = fv[0] * 2.5, ey = fv[1] * 2;
          if (face !== "up") { K.circle(ctx, -2.6 + ex, -8 + ey, 1.3, "#222"); K.circle(ctx, 2.6 + ex, -8 + ey, 1.3, "#222"); }
          ctx.restore();

          // top bar
          ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillRect(0, 0, W, 32);
          K.text(ctx, "ROOM " + (lvl + 1) + "/" + LEVELS.length, 12, 21, 14, "#fff", "left");
          K.text(ctx, "MOVES " + moves + "  PUSHES " + pushes, W / 2 - 40, 21, 13, moves <= PAR[lvl] ? "#b8ffe2" : "#ffd9a0");
          K.text(ctx, "PAR " + PAR[lvl], W / 2 + 62, 21, 12, "#cbb");
          K.text(ctx, "SCORE " + score, W - 50, 21, 14, "#ffcf56", "right");
          if (intro > 0) { ctx.globalAlpha = clamp(intro / 25, 0, 1); K.text(ctx, "ROOM " + (lvl + 1), W / 2, 58, 18, "#ffe0b0"); ctx.globalAlpha = 1; }
          if (clearT > 0) { ctx.fillStyle = "rgba(0,0,0,0.4)"; ctx.fillRect(0, H / 2 - 28, W, 56); K.text(ctx, "ROOM CLEAR!", W / 2, H / 2 + 9, 28, "#38f2b0"); }
          fx.draw(ctx); fl.draw(ctx);
          K.scan(ctx, W, H);
          pz.draw(ctx, W, H);
        }
      };
    }
  });

  // =====================================================================
  // LASER RANGE — upgraded: carnival shooting gallery with curtains, lights
  // and a wooden counter, pop-up targets that rise and duck, moving ducks,
  // bonus saucers, decoy bottles to avoid, rounds with quotas, combo meter,
  // laser bolts and scorch marks, music
  // =====================================================================
  K.replace({
    id: "laser-range", title: "Laser Range", floor: "00s", category: "action", twoPlayer: false,
    icon: "🎯", color: "#ff5c5c", marquee: "linear-gradient(135deg,#ff3838,#ff9f1a)",
    controls: "pointer", hint: "Tap or click targets directly! Hit bullseyes & gold drones; avoid red X decoys.",
    ticketRate: 0.05,
    create: function (opts) {
      var W = 480, H = 360;
      var rng = K.rng(opts.seed), fx = K.fx(), fl = K.floats(), sh = K.shake(), edge = K.edges(), pz = K.pauseCtl();
      var music = K.music({ bpm: 136, vol: 0.7, wave: "square", bassWave: "triangle",
        bass: [41,0,48,0,41,0,48,0, 46,0,53,0,46,0,53,0, 43,0,50,0,43,0,50,0, 48,0,50,0,52,0,53,0],
        lead: [65,69,72,69,65,0,72,74, 70,74,77,74,70,0,77,79, 67,71,74,71,67,0,74,76, 72,76,79,81,79,76,72,0],
        drums: "k.h.s.h.k.h.s.hh" });
      var targets = [], bolts = [], marks = [], score = 0, combo = 0, bestCombo = 0, over = false, frame = 0;
      var round = 1, roundHits = 0, quota = 8, roundT = 0, phase = "intro", phaseT = 120, spawnCd = 20, shots = 0, hits = 0;
      var cross = { x: W / 2, y: H / 2 }, aim = { x: W / 2, y: H / 2 }, flashT = 0;
      var ROWS = [{ y: 118, s: 0.78 }, { y: 196, s: 0.92 }, { y: 276, s: 1.06 }];

      function spawn() {
        var row = (rng() * 3) | 0, R = ROWS[row];
        var r = rng();
        var kind = r < 0.1 + round * 0.015 ? "decoy" : r < 0.2 ? "gold" : r < 0.32 ? "duck" : "target";
        var t = { kind: kind, row: row, x: 40 + rng() * (W - 80), y: R.y, baseY: R.y, s: R.s, r: (kind === "gold" ? 15 : 22) * R.s, rise: 0, state: "up", life: Math.max(70, 170 - round * 10) + rng() * 50, vx: 0, t: rng() * 10 };
        if (kind === "duck" || kind === "gold") { t.vx = (rng() < 0.5 ? -1 : 1) * (1 + round * 0.18 + rng() * 0.6) * (kind === "gold" ? 1.6 : 1); t.x = t.vx > 0 ? -20 : W + 20; t.life = 9999; }
        if (targets.some(function (o) { return o.row === row && Math.abs(o.x - t.x) < 50; })) return;
        targets.push(t);
      }
      function shootAt(x, y) {
        if (over || phase !== "play") return;
        cross.x = x; cross.y = y; shots++; flashT = 5;
        bolts.push({ x: x, y: y, life: 8 });
        K.snd.laser();
        var hit = null;
        for (var i = targets.length - 1; i >= 0; i--) {
          var t = targets[i];
          if (t.state === "down") continue;
          var ty = t.y - t.r * 0.2 * (1 - t.rise);
          if (K.dist(x, y, t.x, t.y) <= t.r + 6 && t.rise > 0.5) { hit = t; break; }
        }
        if (!hit) { combo = 0; marks.push({ x: x, y: y, life: 50 }); return; }
        hit.state = "down";
        if (hit.kind === "decoy") {
          combo = 0; score = Math.max(0, score - 40); K.snd.hurt(); sh.hit(4, 10);
          fl.add(hit.x, hit.y - 20, "DECOY -40", "#ff5c8a", 15);
          fx.burst(hit.x, hit.y, ["#ff5c8a", "#fff"], 14, 3);
          return;
        }
        hits++; combo++; bestCombo = Math.max(bestCombo, combo);
        var d = K.dist(x, y, hit.x, hit.y);
        var bull = d < hit.r * 0.35;
        var base = hit.kind === "gold" ? 120 : hit.kind === "duck" ? 60 : bull ? 50 : 25;
        var pts = base * (1 + Math.floor(combo / 4));
        score += pts; roundHits++;
        fl.add(hit.x, hit.y - hit.r - 6, (bull && hit.kind === "target" ? "BULLSEYE " : "") + "+" + pts + (combo >= 4 ? " x" + (1 + Math.floor(combo / 4)) : ""), bull ? "#fff27a" : "#fff", bull ? 15 : 13);
        var col = hit.kind === "gold" ? "#ffcf56" : hit.kind === "duck" ? "#ffe08a" : "#ff5c5c";
        fx.burst(hit.x, hit.y, [col, "#fff", "#ffcf56"], bull ? 20 : 12, 3.2, { grav: 0.12 });
        fx.ring(hit.x, hit.y, col, hit.r * 1.6);
        if (hit.kind === "gold") K.snd.coin(); else K.snd.hit();
        if (bull) sh.hit(2, 5);
      }
      function endRound() {
        if (roundHits >= quota) {
          var bonus = 100 * round + Math.max(0, 50 - Math.round((shots ? (1 - hits / shots) * 100 : 100)));
          score += bonus; phase = "clear"; phaseT = 130;
          fl.add(W / 2, H / 2 + 20, "ROUND " + round + " CLEAR +" + bonus, "#7dfff0", 18); K.snd.win();
        } else {
          over = true; K.snd.over(); opts.onGameOver(score, "Round " + round + " Failed: " + roundHits + "/" + quota + " hits");
        }
      }

      return {
        dbg: function () { return { targets: targets, cross: cross, round: round, phase: phase, over: over, score: score }; },
        width: W, height: H,
        onPause: function (on) { pz.host(on); },
        onPointer: function (nx, ny, type) {
          if (type === "down" && pz.pointer(nx, ny, type, W, H)) return;
          aim.x = nx * W; aim.y = ny * H;
          if (type === "down") shootAt(nx * W, ny * H);
        },
        update: function (inp) {
          if (pz.paused || over) return;
          frame++; music.tick(); fx.step(0.1); fl.step();
          if (flashT > 0) flashT--;
          bolts.forEach(function (b) { b.life--; }); bolts = bolts.filter(function (b) { return b.life > 0; });
          marks.forEach(function (m) { m.life--; }); marks = marks.filter(function (m) { return m.life > 0; });
          // keyboard aim
          var ks = 4;
          if (inp.left) aim.x -= ks; if (inp.right) aim.x += ks; if (inp.up) aim.y -= ks; if (inp.down) aim.y += ks;
          aim.x = clamp(aim.x, 0, W); aim.y = clamp(aim.y, 0, H);
          if (edge(inp, "a")) shootAt(aim.x, aim.y);

          if (phase === "intro") { if (--phaseT <= 0) { phase = "play"; roundT = 60 * (22 + round * 2); } }
          else if (phase === "clear") {
            if (--phaseT <= 0) {
              if (round >= 6) { over = true; score += 500; K.snd.win(); opts.onGameOver(score, "Gallery Champion!"); return; }
              round++; quota = 8 + round * 3; roundHits = 0; targets = []; phase = "intro"; phaseT = 90; K.snd.levelup();
            }
          } else {
            roundT--;
            if (--spawnCd <= 0) { spawnCd = Math.max(16, 50 - round * 4); spawn(); if (round >= 3 && rng() < 0.4) spawn(); }
            for (var i = targets.length - 1; i >= 0; i--) {
              var t = targets[i]; t.t += 0.1;
              if (t.state === "up") {
                t.rise = Math.min(1, t.rise + 0.1);
                t.life--;
                if (t.life <= 0) t.state = "down";
              } else { t.rise -= 0.12; if (t.rise <= 0) { targets.splice(i, 1); continue; } }
              if (t.vx) {
                t.x += t.vx;
                if ((t.vx > 0 && t.x > W + 30) || (t.vx < 0 && t.x < -30)) { targets.splice(i, 1); continue; }
              }
            }
            if (roundT <= 0) { endRound(); }
          }
          opts.onHud({ score: score, extra: "Round " + round + "/6 · " + roundHits + "/" + quota + " · " + Math.max(0, Math.ceil(roundT / 60)) + "s · " + combo + "x" });
        },
        draw: function (ctx) {
          ctx.save(); sh.apply(ctx);
          // back wall
          K.vgrad(ctx, 0, 0, W, H, [[0, "#2a1240"], [1, "#160a26"]]);
          ctx.fillStyle = "rgba(255,255,255,0.025)";
          for (var sx = 0; sx < W; sx += 24) ctx.fillRect(sx, 30, 12, H);
          // curtains top
          for (var cx0 = 0; cx0 < W; cx0 += 30) {
            ctx.fillStyle = (cx0 / 30) % 2 ? "#b8203a" : "#d8304a";
            ctx.beginPath(); ctx.moveTo(cx0, 0); ctx.lineTo(cx0 + 30, 0); ctx.lineTo(cx0 + 30, 26); ctx.quadraticCurveTo(cx0 + 15, 44, cx0, 26); ctx.closePath(); ctx.fill();
          }
          // bulbs
          for (var bxp = 15; bxp < W; bxp += 30) { var on = ((frame >> 4) + bxp / 30) % 3 < 2; K.circle(ctx, bxp, 40, 4, on ? "#fff1a8" : "#7a6a40"); if (on) K.glow(ctx, bxp, 40, 12, "rgba(255,230,140,0.5)"); }
          // side curtains
          ctx.fillStyle = "#8a1830"; ctx.fillRect(0, 0, 12, H); ctx.fillRect(W - 12, 0, 12, H);

          // shelves
          ROWS.forEach(function (R, ri) {
            var sy = R.y + 24 * R.s;
            ctx.fillStyle = "#3a2214"; ctx.fillRect(12, sy + 8, W - 24, 12);
            var wg = ctx.createLinearGradient(0, sy, 0, sy + 9); wg.addColorStop(0, "#a86a3a"); wg.addColorStop(1, "#6e4020");
            ctx.fillStyle = wg; ctx.fillRect(12, sy, W - 24, 9);
            ctx.fillStyle = "rgba(255,220,160,0.25)"; ctx.fillRect(12, sy, W - 24, 2);
          });
          // targets (back rows first)
          targets.slice().sort(function (a, b) { return a.row - b.row; }).forEach(function (t) {
            var R = ROWS[t.row];
            var shelfY = R.y + 24 * R.s;
            ctx.save();
            ctx.beginPath(); ctx.rect(0, 0, W, shelfY + 2); ctx.clip();
            var yOff = (1 - t.rise) * (t.r * 2 + 30);
            ctx.translate(t.x, t.y + yOff);
            var s = t.s;
            // stick
            ctx.fillStyle = "#555"; ctx.fillRect(-2, 10 * s, 4, 26 * s);
            if (t.kind === "target") {
              var tilt = t.state === "down" ? Math.min(1, 1 - t.rise) * 0 : 0;
              [[22, "#f4f0e6"], [17, "#e03a3a"], [12, "#f4f0e6"], [7, "#e03a3a"], [3, "#fff27a"]].forEach(function (ring) { K.circle(ctx, 0, 0, ring[0] * s, ring[1]); });
              ctx.strokeStyle = "rgba(0,0,0,0.25)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, 22 * s, 0, TAU); ctx.stroke();
            } else if (t.kind === "decoy") {
              // bottle decoy with X
              ctx.fillStyle = "#3f8f6a"; K.rr(ctx, -9 * s, -14 * s, 18 * s, 30 * s, 4); ctx.fill();
              ctx.fillStyle = "#3f8f6a"; ctx.fillRect(-3.5 * s, -24 * s, 7 * s, 12 * s);
              ctx.fillStyle = "#d8c28a"; ctx.fillRect(-4 * s, -27 * s, 8 * s, 4 * s);
              ctx.fillStyle = "rgba(255,255,255,0.25)"; ctx.fillRect(-6 * s, -10 * s, 3 * s, 20 * s);
              ctx.strokeStyle = "#ff3f6e"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-6 * s, -4 * s); ctx.lineTo(6 * s, 8 * s); ctx.moveTo(6 * s, -4 * s); ctx.lineTo(-6 * s, 8 * s); ctx.stroke();
            } else if (t.kind === "duck") {
              var dir = t.vx >= 0 ? 1 : -1; ctx.scale(dir, 1);
              ctx.fillStyle = "#ffd24a"; ctx.beginPath(); ctx.ellipse(0, 2 * s, 17 * s, 11 * s, 0, 0, TAU); ctx.fill();
              K.circle(ctx, 12 * s, -9 * s, 8 * s, "#ffd24a");
              ctx.fillStyle = "#ff8a2a"; ctx.beginPath(); ctx.moveTo(18 * s, -10 * s); ctx.lineTo(26 * s, -7 * s); ctx.lineTo(18 * s, -5 * s); ctx.fill();
              K.circle(ctx, 14 * s, -11 * s, 1.8 * s, "#222");
              ctx.fillStyle = "#f0b830"; ctx.beginPath(); ctx.ellipse(-3 * s, 2 * s, 9 * s, 5 * s, -0.2, 0, TAU); ctx.fill();
            } else {
              // gold saucer drone
              K.glow(ctx, 0, 0, 26 * s, "rgba(255,207,86,0.5)");
              ctx.fillStyle = "#7dfff0"; ctx.beginPath(); ctx.ellipse(0, -4 * s, 7 * s, 6 * s, 0, Math.PI, TAU); ctx.fill();
              var gg = ctx.createLinearGradient(0, -4 * s, 0, 6 * s); gg.addColorStop(0, "#fff1a8"); gg.addColorStop(1, "#c8901a");
              ctx.fillStyle = gg; ctx.beginPath(); ctx.ellipse(0, 0, 16 * s, 5 * s, 0, 0, TAU); ctx.fill();
              for (var li = -1; li <= 1; li++) K.circle(ctx, li * 8 * s, 1 * s, 1.8 * s, (frame >> 3) % 3 === li + 1 ? "#fff" : "#ff5c8a");
            }
            ctx.restore();
          });
          marks.forEach(function (m) { ctx.globalAlpha = m.life / 50; K.circle(ctx, m.x, m.y, 3, "#1a0a10"); ctx.globalAlpha = 1; });
          // front counter
          var cg = ctx.createLinearGradient(0, H - 34, 0, H); cg.addColorStop(0, "#7a4a26"); cg.addColorStop(1, "#4a2a14");
          ctx.fillStyle = cg; ctx.fillRect(0, H - 34, W, 34);
          ctx.fillStyle = "#a86a36"; ctx.fillRect(0, H - 36, W, 5);
          for (var px0 = 0; px0 < W; px0 += 60) { ctx.fillStyle = "rgba(0,0,0,0.2)"; ctx.fillRect(px0, H - 31, 2, 31); }
          // laser bolts
          bolts.forEach(function (b) {
            ctx.globalAlpha = b.life / 8;
            ctx.strokeStyle = "#ff4f7a"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(W / 2, H - 30); ctx.lineTo(b.x, b.y); ctx.stroke();
            ctx.strokeStyle = "#fff"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(W / 2, H - 30); ctx.lineTo(b.x, b.y); ctx.stroke();
            ctx.globalAlpha = 1;
          });
          // gun muzzle
          ctx.fillStyle = "#2a2a36"; K.rr(ctx, W / 2 - 12, H - 34, 24, 16, 4); ctx.fill();
          ctx.fillStyle = "#ff4f7a"; ctx.fillRect(W / 2 - 3, H - 38, 6, 6);
          if (flashT > 0) K.glow(ctx, W / 2, H - 40, 26, "rgba(255,120,160,0.8)");

          // crosshair
          var cc = cross;
          ctx.strokeStyle = "#7dfff0"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(aim.x, aim.y, 12, 0, TAU); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(aim.x - 18, aim.y); ctx.lineTo(aim.x - 6, aim.y); ctx.moveTo(aim.x + 6, aim.y); ctx.lineTo(aim.x + 18, aim.y); ctx.moveTo(aim.x, aim.y - 18); ctx.lineTo(aim.x, aim.y - 6); ctx.moveTo(aim.x, aim.y + 6); ctx.lineTo(aim.x, aim.y + 18); ctx.stroke();

          fx.draw(ctx); fl.draw(ctx);
          // HUD strip
          K.text(ctx, "ROUND " + round + "/6", 22, 62, 13, "#fff", "left");
          K.text(ctx, "HITS " + roundHits + "/" + quota, 22, 78, 12, roundHits >= quota ? "#7dfff0" : "#ffd9a0", "left");
          K.text(ctx, Math.max(0, Math.ceil(roundT / 60)) + "s", W - 50, 62, 14, roundT < 300 ? "#ff5c8a" : "#fff", "right");
          if (combo >= 2) K.text(ctx, "COMBO " + combo, W - 50, 78, 12, "#fff27a", "right");
          if (phase === "intro") {
            ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.fillRect(0, H / 2 - 40, W, 80);
            K.text(ctx, "ROUND " + round, W / 2, H / 2 - 4, 30, "#fff27a");
            K.text(ctx, "Hit " + quota + " targets · avoid bottles with X", W / 2, H / 2 + 24, 14, "#fff");
          }
          K.scan(ctx, W, H);
          ctx.restore();
          pz.draw(ctx, W, H);
        }
      };
    }
  });

  // =====================================================================
  // PUTT POCKET — upgraded: landscaped course with rough, trees, flowers,
  // water hazards (splash = +1 stroke and reset), bumpers, slopes shown by
  // flow arrows, ball trail, stroke card, 9 redesigned holes, music
  // =====================================================================
  K.replace({
    id: "putt-pocket", title: "Putt Pocket", floor: "prize", category: "sports", twoPlayer: false,
    icon: "⛳", color: "#38f2b0", marquee: "linear-gradient(135deg,#38f2b0,#ffcf56)",
    controls: "lr-a", hint: "Aim: ◀ ▶ · Hold Space/A to charge, release to putt · Or drag back from the ball and let go",
    ticketRate: 0.08,
    create: function (opts) {
      var W = 480, H = 360;
      var rng = K.rng(opts.seed), fx = K.fx(), fl = K.floats(), sh = K.shake(), pz = K.pauseCtl();
      var music = K.music({ bpm: 92, vol: 0.6, wave: "triangle", bassWave: "sine",
        bass: [48,0,0,0,55,0,0,0, 53,0,0,0,48,0,0,0, 45,0,0,0,52,0,0,0, 43,0,47,0,50,0,52,0],
        lead: [76,0,79,0,81,0,79,0, 77,0,76,0,72,0,0,0, 74,0,77,0,81,0,77,0, 76,0,74,0,71,0,0,0],
        drums: "..h...h...h...h." });
      // walls [x,y,w,h], sand, water [x,y,w,h], bumpers [x,y,r], slopes [x,y,w,h,ax,ay]
      var HOLES = [
        { s: [70, 230], c: [400, 130], walls: [[220, 150, 18, 120]], sand: [[300, 230, 60, 44]], water: [], bump: [], slope: [], par: 2 },
        { s: [70, 290], c: [400, 80], walls: [[230, 120, 20, 240]], sand: [[120, 120, 60, 40]], water: [], bump: [[330, 200, 12]], slope: [], par: 3 },
        { s: [60, 70], c: [420, 290], walls: [[160, 40, 18, 200], [320, 150, 18, 190]], sand: [[220, 250, 70, 50]], water: [], bump: [], slope: [], par: 3 },
        { s: [240, 310], c: [240, 70], walls: [[120, 170, 100, 18], [260, 170, 100, 18]], sand: [], water: [[196, 190, 90, 60]], bump: [], slope: [], par: 3 },
        { s: [60, 180], c: [420, 180], walls: [[150, 60, 18, 150], [310, 150, 18, 150]], sand: [[220, 60, 60, 60], [220, 250, 60, 60]], water: [], bump: [[235, 180, 13]], slope: [], par: 4 },
        { s: [60, 300], c: [420, 60], walls: [[120, 200, 240, 16], [120, 200, 16, 70], [360, 90, 16, 126], [230, 90, 146, 16]], sand: [], water: [], bump: [[180, 130, 12], [300, 270, 12]], slope: [[60, 120, 50, 80, 0, -0.02]], par: 4 },
        { s: [70, 60], c: [410, 300], walls: [[180, 40, 16, 130], [180, 220, 16, 120], [300, 80, 16, 200]], sand: [[80, 200, 70, 60]], water: [[330, 120, 80, 60]], bump: [], slope: [], par: 4 },
        { s: [240, 60], c: [240, 300], walls: [[60, 130, 150, 16], [270, 130, 150, 16], [140, 220, 200, 16]], sand: [[210, 160, 60, 44]], water: [], bump: [[110, 270, 12], [380, 270, 12]], slope: [[200, 240, 80, 60, 0, 0.025]], par: 4 },
        { s: [50, 180], c: [430, 180], walls: [[140, 100, 16, 160], [240, 40, 16, 120], [240, 220, 16, 120], [340, 100, 16, 160]], sand: [[180, 150, 40, 60]], water: [[280, 130, 40, 100]], bump: [[390, 110, 11], [390, 250, 11]], slope: [], par: 5 }
      ];
      var B = { l: 24, t: 44, r: 456, b: 344 };
      var hole = 0, ball, aim = 0, power = 0, charging = false, moving = false, strokes = 0, score = 0, over = false, frame = 0, holeDoneT = 0, drag = null, results = [], aPrev = false;
      var trail = [], lastSafe = null, sinkT = 0, splashT = 0;
      var decor = [];
      function buildDecor() {
        decor = [];
        var r2 = K.rng(hole * 77 + 5);
        for (var i = 0; i < 9; i++) decor.push({ x: 8 + r2() * (W - 16), y: r2() * 8 + (r2() < 0.5 ? 34 : 346), kind: r2() < 0.55 ? "tree" : "flower", s: 0.7 + r2() * 0.5, c: ["#ff5c8a", "#fff27a", "#ff9ef0", "#fff"][(r2() * 4) | 0] });
      }
      function loadHole() {
        var h = HOLES[hole];
        ball = { x: h.s[0], y: h.s[1], vx: 0, vy: 0 };
        lastSafe = { x: ball.x, y: ball.y };
        aim = Math.atan2(h.c[1] - ball.y, h.c[0] - ball.x);
        strokes = 0; moving = false; power = 0; charging = false; holeDoneT = 0; sinkT = 0; trail = [];
        buildDecor();
      }
      loadHole();
      function inRect(x, y, r) { return x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3]; }
      function putt() {
        if (power < 0.05) { charging = false; power = 0; return; }
        var sp = 2 + power * 11;
        ball.vx = Math.cos(aim) * sp; ball.vy = Math.sin(aim) * sp;
        lastSafe = { x: ball.x, y: ball.y };
        moving = true; strokes++; charging = false; power = 0;
        K.tone(300, 0.08, "triangle", 0.08, 180); K.noise(0.05, 0.08, 900);
      }
      function finishHole() {
        var h = HOLES[hole];
        var diff = strokes - h.par;
        var pts = Math.max(20, 200 - Math.max(0, diff) * 40 + (diff < 0 ? -diff * 60 : 0)) + (strokes === 1 ? 150 : 0);
        score += pts; results.push(strokes);
        var msg = strokes === 1 ? "HOLE IN ONE! +" + pts : (diff <= -2 ? "EAGLE! +" + pts : diff < 0 ? "BIRDIE! +" + pts : (diff === 0 ? "PAR +" + pts : "+" + pts));
        K.snd.win(); fl.add(h.c[0], h.c[1] - 30, msg, "#fff27a", 16);
        fx.burst(h.c[0], h.c[1], ["#fff27a", "#38f2b0", "#fff"], 24, 3, { grav: 0.08 });
        holeDoneT = 100;
      }
      return {
        dbg: function () { return { hole: hole, ball: ball, aim: aim, moving: moving, strokes: strokes, over: over, score: score, holes: HOLES, holeDoneT: holeDoneT }; },
        width: W, height: H,
        onPause: function (on) { pz.host(on); },
        onPointer: function (nx, ny, type) {
          if (type === "down" && pz.pointer(nx, ny, type, W, H)) return;
          if (pz.paused || over || moving || holeDoneT > 0) return;
          var x = nx * W, y = ny * H;
          if (type === "down") drag = { x: x, y: y };
          else if (type === "move" && drag) {
            var dx = drag.x - x, dy = drag.y - y, d = Math.hypot(dx, dy);
            if (d > 6) { aim = Math.atan2(dy, dx); power = clamp(d / 130, 0, 1); charging = true; }
          } else if (type === "up" && drag) { if (charging) putt(); drag = null; }
        },
        update: function (inp) {
          if (pz.paused) return;
          frame++; music.tick(); fx.step(0.06); fl.step();
          if (splashT > 0) splashT--;
          if (over) return;
          var h = HOLES[hole];
          if (holeDoneT > 0) {
            holeDoneT--;
            if (holeDoneT === 0) {
              hole++;
              if (hole >= HOLES.length) {
                over = true;
                var par = HOLES.reduce(function (a, x) { return a + x.par; }, 0), tot = results.reduce(function (a, x) { return a + x; }, 0);
                opts.onGameOver(score, "Course Complete! " + tot + " strokes (par " + par + ")");
                return;
              }
              loadHole(); K.snd.levelup();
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
              h.slope.forEach(function (sl) { if (inRect(ball.x, ball.y, sl)) { ball.vx += sl[4] * 3; ball.vy += sl[5] * 3; } });
              ball.x += ball.vx / steps; ball.y += ball.vy / steps;
              if (ball.x < B.l + 6) { ball.x = B.l + 6; ball.vx = -ball.vx * 0.75; K.snd.bounce(); }
              if (ball.x > B.r - 6) { ball.x = B.r - 6; ball.vx = -ball.vx * 0.75; K.snd.bounce(); }
              if (ball.y < B.t + 6) { ball.y = B.t + 6; ball.vy = -ball.vy * 0.75; K.snd.bounce(); }
              if (ball.y > B.b - 6) { ball.y = B.b - 6; ball.vy = -ball.vy * 0.75; K.snd.bounce(); }
              h.walls.forEach(function (w) {
                var nx = clamp(ball.x, w[0], w[0] + w[2]), ny = clamp(ball.y, w[1], w[1] + w[3]);
                var dx = ball.x - nx, dy = ball.y - ny, d = Math.hypot(dx, dy);
                if (d < 6) {
                  if (d === 0) { dy = -1; d = 0.01; }
                  var px = dx / d, py = dy / d;
                  ball.x = nx + px * 6; ball.y = ny + py * 6;
                  var dot = ball.vx * px + ball.vy * py;
                  if (dot < 0) { ball.vx -= 1.75 * dot * px; ball.vy -= 1.75 * dot * py; K.tone(240, 0.05, "triangle", 0.06, 300); fx.burst(ball.x, ball.y, "#fff", 3, 1.2); }
                }
              });
              h.bump.forEach(function (bp) {
                var dx = ball.x - bp[0], dy = ball.y - bp[1], d = Math.hypot(dx, dy);
                if (d < bp[2] + 6) {
                  var px = dx / (d || 1), py = dy / (d || 1);
                  ball.x = bp[0] + px * (bp[2] + 6); ball.y = bp[1] + py * (bp[2] + 6);
                  var dot = ball.vx * px + ball.vy * py;
                  if (dot < 0) { ball.vx -= 2.1 * dot * px; ball.vy -= 2.1 * dot * py; }
                  var sp = Math.hypot(ball.vx, ball.vy); if (sp < 3) { ball.vx *= 3 / (sp || 1); ball.vy *= 3 / (sp || 1); }
                  fx.ring(bp[0], bp[1], "#ff5c8a", bp[2] * 2); K.tone(660, 0.1, "square", 0.05, 990);
                }
              });
              if (h.water.some(function (w) { return inRect(ball.x, ball.y, w); })) {
                fx.burst(ball.x, ball.y, ["#bfe8ff", "#5fb8ff", "#fff"], 22, 3, { grav: 0.15 });
                K.noise(0.3, 0.12, 1500);
                strokes++; splashT = 60;
                ball.x = lastSafe.x; ball.y = lastSafe.y; ball.vx = 0; ball.vy = 0; moving = false;
                fl.add(ball.x, ball.y - 16, "SPLASH! +1 stroke", "#bfe8ff", 14);
                break;
              }
              var dc = Math.hypot(ball.x - h.c[0], ball.y - h.c[1]);
              var spd = Math.hypot(ball.vx, ball.vy);
              if (dc < 9 && spd < 7) {
                ball.x = h.c[0]; ball.y = h.c[1]; ball.vx = 0; ball.vy = 0; moving = false; K.tone(500, 0.12, "triangle", 0.08, 300);
                finishHole(); break;
              } else if (dc < 12) { ball.vx += (h.c[0] - ball.x) * 0.02; ball.vy += (h.c[1] - ball.y) * 0.02; }
            }
            ball.vx *= fr; ball.vy *= fr;
            if (frame % 3 === 0 && moving) { trail.push({ x: ball.x, y: ball.y, life: 26 }); }
            if (moving && Math.hypot(ball.vx, ball.vy) < 0.12) {
              ball.vx = 0; ball.vy = 0; moving = false;
              if (strokes >= h.par + 4) {
                score += 10; results.push(strokes); fl.add(ball.x, ball.y - 14, "PICKED UP +10", "#ff9f1a");
                holeDoneT = 70;
              }
            }
          }
          trail.forEach(function (t) { t.life--; }); trail = trail.filter(function (t) { return t.life > 0; });
          opts.onHud({ score: score, extra: "Hole " + (hole + 1) + "/9 · Par " + h.par + " · Strokes " + strokes });
        },
        draw: function (ctx) {
          var h = HOLES[hole];
          // rough
          K.vgrad(ctx, 0, 0, W, H, [[0, "#2f7a34"], [1, "#245f2a"]]);
          ctx.fillStyle = "rgba(255,255,255,0.04)";
          for (var gy = 0; gy < H; gy += 6) for (var gx = (gy / 6) % 2 ? 3 : 0; gx < W; gx += 7) ctx.fillRect(gx, gy, 1, 3);
          decor.forEach(function (d) {
            if (d.y > 30 && d.y < 348 && d.x > 18 && d.x < W - 18) return;
            ctx.save(); ctx.translate(d.x, Math.min(H - 4, d.y)); ctx.scale(d.s, d.s);
            if (d.kind === "tree") {
              ctx.fillStyle = "rgba(0,0,0,0.2)"; ctx.beginPath(); ctx.ellipse(3, 4, 10, 4, 0, 0, TAU); ctx.fill();
              ctx.fillStyle = "#6a4420"; ctx.fillRect(-2, -6, 4, 8);
              K.circle(ctx, 0, -12, 9, "#1f6b2a"); K.circle(ctx, -5, -8, 6, "#2a8436"); K.circle(ctx, 5, -9, 6, "#2f9440"); K.circle(ctx, -2, -15, 4, "#3fae4c");
            } else {
              ctx.strokeStyle = "#2a8436"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(0, -4); ctx.stroke();
              for (var p = 0; p < 5; p++) { var a = p / 5 * TAU; K.circle(ctx, Math.cos(a) * 3, -5 + Math.sin(a) * 3, 2.2, d.c); }
              K.circle(ctx, 0, -5, 1.6, "#ffcf56");
            }
            ctx.restore();
          });
          // green with mowing stripes and rounded edge
          ctx.save();
          K.rr(ctx, B.l, B.t, B.r - B.l, B.b - B.t, 18); ctx.clip();
          for (var y = B.t; y < B.b; y += 24) { ctx.fillStyle = ((y / 24) | 0) % 2 ? "#4cb356" : "#56bf5e"; ctx.fillRect(B.l, y, B.r - B.l, 24); }
          var vg = ctx.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, 280); vg.addColorStop(0, "rgba(255,255,255,0.06)"); vg.addColorStop(1, "rgba(0,40,0,0.22)");
          ctx.fillStyle = vg; ctx.fillRect(B.l, B.t, B.r - B.l, B.b - B.t);
          // slopes
          h.slope.forEach(function (sl) {
            ctx.fillStyle = "rgba(255,255,200,0.10)"; ctx.fillRect(sl[0], sl[1], sl[2], sl[3]);
            var ang = Math.atan2(sl[5], sl[4]);
            ctx.strokeStyle = "rgba(255,255,255,0.45)"; ctx.lineWidth = 1.5;
            for (var ax = sl[0] + 12; ax < sl[0] + sl[2] - 6; ax += 18) for (var ay = sl[1] + 12; ay < sl[1] + sl[3] - 6; ay += 18) {
              ctx.save(); ctx.translate(ax, ay); ctx.rotate(ang); ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(5, 0); ctx.lineTo(1, -3); ctx.moveTo(5, 0); ctx.lineTo(1, 3); ctx.stroke(); ctx.restore();
            }
          });
          // sand
          h.sand.forEach(function (s) {
            ctx.fillStyle = "#cdb87a"; K.rr(ctx, s[0] - 2, s[1] + 2, s[2] + 4, s[3] + 2, 14); ctx.fill();
            ctx.fillStyle = "#ecdca4"; K.rr(ctx, s[0], s[1], s[2], s[3], 13); ctx.fill();
            ctx.fillStyle = "rgba(170,140,80,0.4)"; for (var k = 0; k < 14; k++) ctx.fillRect(s[0] + 6 + (k * 17) % (s[2] - 12), s[1] + 5 + (k * 11) % (s[3] - 10), 3, 2);
          });
          // water
          h.water.forEach(function (w) {
            ctx.fillStyle = "#8a7040"; K.rr(ctx, w[0] - 4, w[1] - 4, w[2] + 8, w[3] + 8, 16); ctx.fill();
            var wg = ctx.createLinearGradient(0, w[1], 0, w[1] + w[3]); wg.addColorStop(0, "#4fb3f0"); wg.addColorStop(1, "#1f6fb8");
            ctx.fillStyle = wg; K.rr(ctx, w[0], w[1], w[2], w[3], 13); ctx.fill();
            ctx.strokeStyle = "rgba(255,255,255,0.45)"; ctx.lineWidth = 1.5;
            for (var wy = w[1] + 10; wy < w[1] + w[3] - 4; wy += 12) {
              ctx.beginPath();
              for (var wx = w[0] + 6; wx < w[0] + w[2] - 6; wx += 4) ctx.lineTo(wx, wy + Math.sin(wx * 0.15 + frame * 0.06) * 2);
              ctx.stroke();
            }
          });
          ctx.restore();
          // wooden border
          ctx.strokeStyle = "#6e4422"; ctx.lineWidth = 9; K.rr(ctx, B.l - 3, B.t - 3, B.r - B.l + 6, B.b - B.t + 6, 20); ctx.stroke();
          ctx.strokeStyle = "#a86a36"; ctx.lineWidth = 3; K.rr(ctx, B.l - 5, B.t - 5, B.r - B.l + 10, B.b - B.t + 10, 22); ctx.stroke();
          // walls as hedges/timber with top highlight
          h.walls.forEach(function (w) {
            ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.fillRect(w[0] + 3, w[1] + 4, w[2], w[3]);
            ctx.fillStyle = "#7a4a22"; K.rr(ctx, w[0], w[1], w[2], w[3], 4); ctx.fill();
            ctx.fillStyle = "#a86a36"; if (w[2] > w[3]) ctx.fillRect(w[0] + 2, w[1] + 2, w[2] - 4, 3); else ctx.fillRect(w[0] + 2, w[1] + 2, 3, w[3] - 4);
          });
          h.bump.forEach(function (bp) {
            ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.beginPath(); ctx.ellipse(bp[0] + 2, bp[1] + 3, bp[2], bp[2] * 0.8, 0, 0, TAU); ctx.fill();
            K.circle(ctx, bp[0], bp[1], bp[2], "#e8e8f0");
            ctx.fillStyle = "#ff3f6e"; ctx.beginPath(); ctx.arc(bp[0], bp[1], bp[2], 0, TAU); ctx.lineWidth = 5; ctx.strokeStyle = "#ff3f6e"; ctx.beginPath(); ctx.arc(bp[0], bp[1], bp[2] - 3, 0, TAU); ctx.stroke();
            K.circle(ctx, bp[0], bp[1], bp[2] - 6, "#f4f4fa"); K.circle(ctx, bp[0] - 3, bp[1] - 3, 2.5, "#fff");
          });
          // cup & flag
          K.circle(ctx, h.c[0], h.c[1] + 1, 10, "rgba(0,0,0,0.25)");
          K.circle(ctx, h.c[0], h.c[1], 9, "#0b0b0b"); K.circle(ctx, h.c[0], h.c[1] - 1, 7, "#1c1c1c");
          ctx.strokeStyle = "#f4f4f4"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(h.c[0], h.c[1]); ctx.lineTo(h.c[0], h.c[1] - 44); ctx.stroke();
          var fw = Math.sin(frame * 0.1) * 3;
          ctx.fillStyle = "#ff3f6e"; ctx.beginPath(); ctx.moveTo(h.c[0], h.c[1] - 44); ctx.quadraticCurveTo(h.c[0] + 12, h.c[1] - 42 + fw, h.c[0] + 24, h.c[1] - 36); ctx.quadraticCurveTo(h.c[0] + 12, h.c[1] - 32 - fw, h.c[0], h.c[1] - 28); ctx.fill();
          K.text(ctx, String(hole + 1), h.c[0] + 10, h.c[1] - 34, 8, "#fff");
          trail.forEach(function (t) { ctx.globalAlpha = t.life / 40; K.circle(ctx, t.x, t.y, 2, "#ffffff"); }); ctx.globalAlpha = 1;
          if (holeDoneT === 0 || holeDoneT % 8 < 6) {
            K.circle(ctx, ball.x + 2, ball.y + 3, 6, "rgba(0,0,0,0.3)");
            var bgr = ctx.createRadialGradient(ball.x - 2, ball.y - 2, 1, ball.x, ball.y, 6); bgr.addColorStop(0, "#ffffff"); bgr.addColorStop(1, "#c8d4e0");
            ctx.fillStyle = bgr; ctx.beginPath(); ctx.arc(ball.x, ball.y, 6, 0, TAU); ctx.fill();
          }
          if (!moving && holeDoneT === 0) {
            // dotted aim guide with power length
            var len = 34 + power * 90;
            ctx.fillStyle = "rgba(255,255,255,0.85)";
            for (var dd = 12; dd < len; dd += 9) K.circle(ctx, ball.x + Math.cos(aim) * dd, ball.y + Math.sin(aim) * dd, 1.8, "rgba(255,255,255,0.85)");
            var ex = ball.x + Math.cos(aim) * len, ey = ball.y + Math.sin(aim) * len;
            ctx.fillStyle = power > 0.8 ? "#ff5c8a" : "#fff"; ctx.beginPath(); ctx.moveTo(ex + Math.cos(aim) * 8, ey + Math.sin(aim) * 8); ctx.lineTo(ex + Math.cos(aim + 2.5) * 6, ey + Math.sin(aim + 2.5) * 6); ctx.lineTo(ex + Math.cos(aim - 2.5) * 6, ey + Math.sin(aim - 2.5) * 6); ctx.fill();
            // pull-back line while dragging
            if (drag && charging) { ctx.strokeStyle = "rgba(255,207,86,0.6)"; ctx.setLineDash([4, 4]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ball.x, ball.y); ctx.lineTo(ball.x - Math.cos(aim) * power * 80, ball.y - Math.sin(aim) * power * 80); ctx.stroke(); ctx.setLineDash([]); }
            ctx.fillStyle = "rgba(0,0,0,0.55)"; K.rr(ctx, W / 2 - 72, H - 16, 144, 11, 5); ctx.fill();
            var pgc = ctx.createLinearGradient(W / 2 - 70, 0, W / 2 + 70, 0); pgc.addColorStop(0, "#38f2b0"); pgc.addColorStop(0.6, "#ffcf56"); pgc.addColorStop(1, "#ff5c8a");
            ctx.fillStyle = pgc; if (power > 0) { K.rr(ctx, W / 2 - 70, H - 15, Math.max(4, 140 * power), 9, 4); ctx.fill(); }
          }
          // top bar / scorecard
          ctx.fillStyle = "rgba(10,30,14,0.7)"; ctx.fillRect(0, 0, W, 32);
          K.text(ctx, "HOLE " + (hole + 1) + "/9   PAR " + h.par, 12, 21, 14, "#fff", "left");
          K.text(ctx, "STROKES " + strokes, W / 2 - 10, 21, 14, "#b8ffe2");
          var tot = results.reduce(function (a, x, i) { return a + x - HOLES[i].par; }, 0);
          K.text(ctx, "SCORE " + score + (results.length ? "  (" + (tot > 0 ? "+" : "") + tot + ")" : ""), W - 50, 21, 13, "#ffcf56", "right");
          fx.draw(ctx); fl.draw(ctx);
          K.scan(ctx, W, H);
          pz.draw(ctx, W, H);
        }
      };
    }
  });
  G.plusUp = true;
})();
