/* EdgeVision Arcade — Games Part 2 (2000s Floor, Prize Machines & Bonus Pinball)
   All games are original MIT-licensed works created for EdgeVision. */
(function () {
  "use strict";
  var G = window.EV_ARCADE_GAMES;
  if (!G) return;
  var registerGame = G.register;
  var mulberry32 = G.mulberry32;
  var SFX = G.SFX;

  // ==================== 9. BEAT PULSE (2000s Rhythm Dance) ====================
  registerGame({
    id: "beat-pulse",
    title: "Beat Pulse",
    floor: "00s",
    category: "action",
    twoPlayer: false,
    icon: "🎵",
    color: "#ff3fa4",
    marquee: "linear-gradient(135deg,#ff0099,#00d4ff)",
    controls: "rhythm",
    hint: "Tap the 4 lane pads (or D/F/J/K / Arrow keys) when arrows cross the glow line!",
    ticketRate: 0.05,
    create: function (opts) {
      var W = 480, H = 360;
      var rng = mulberry32(opts.seed);
      var LANE_X = [120, 200, 280, 360];
      var LANE_COLS = ["#ff3fa4", "#2be8ff", "#38f2b0", "#ffcf56"];
      var LANE_SYMS = ["◀", "▼", "▲", "▶"];
      var HIT_Y = 296;
      var NOTES_FREQ = [261.6, 329.6, 392.0, 523.3];
      var notes = [], feedbacks = [];
      var score = 0, combo = 0, hp = 100, frame = 0, totalFrames = 42 * 60, over = false;
      var prevPressed = [false, false, false, false];
      var laneFlash = [0, 0, 0, 0];

      return {
        width: W, height: H,
        update: function (inp) {
          if (over) return;
          frame++;
          if (frame >= totalFrames) { over = true; SFX.win(); opts.onGameOver(score, "Track Complete!"); return; }

          if (frame % 24 === 0 && frame < totalFrames - 90) {
            var lane = Math.floor(rng() * 4);
            notes.push({ lane: lane, y: -16, hit: false });
            if (rng() < 0.2) {
              var lane2 = (lane + 1 + Math.floor(rng() * 3)) % 4;
              notes.push({ lane: lane2, y: -16, hit: false });
            }
          }

          var curPressed = [!!inp.r0 || !!inp.left, !!inp.r1 || !!inp.down, !!inp.r2 || !!inp.up, !!inp.r3 || !!inp.right];
          for (var l = 0; l < 4; l++) {
            if (laneFlash[l] > 0) laneFlash[l]--;
            if (curPressed[l] && !prevPressed[l]) {
              laneFlash[l] = 10;
              var bestIdx = -1, bestDist = 999;
              for (var i = 0; i < notes.length; i++) {
                if (!notes[i].hit && notes[i].lane === l) {
                  var d = Math.abs(notes[i].y - HIT_Y);
                  if (d < bestDist) { bestDist = d; bestIdx = i; }
                }
              }
              if (bestIdx >= 0 && bestDist < 42) {
                notes[bestIdx].hit = true;
                var pts = bestDist < 14 ? 150 : (bestDist < 28 ? 100 : 50);
                var label = bestDist < 14 ? "PERFECT!" : (bestDist < 28 ? "GREAT" : "GOOD");
                combo++;
                score += pts + Math.min(100, combo * 5);
                hp = Math.min(100, hp + 3);
                SFX.beat(NOTES_FREQ[l]);
                feedbacks.push({ x: LANE_X[l], y: HIT_Y - 24, text: label, col: LANE_COLS[l], life: 24 });
              } else {
                combo = 0; hp = Math.max(0, hp - 5);
                feedbacks.push({ x: LANE_X[l], y: HIT_Y - 24, text: "MISS", col: "#ff4757", life: 20 });
              }
            }
            prevPressed[l] = curPressed[l];
          }

          var speed = 3.5 + (frame / totalFrames) * 1.6;
          for (var j = notes.length - 1; j >= 0; j--) {
            notes[j].y += speed;
            if (!notes[j].hit && notes[j].y > HIT_Y + 40) {
              notes[j].hit = true;
              combo = 0; hp -= 8;
              feedbacks.push({ x: LANE_X[notes[j].lane], y: HIT_Y, text: "MISS", col: "#ff4757", life: 20 });
              if (hp <= 0) { over = true; SFX.over(); opts.onGameOver(score); return; }
            }
            if (notes[j].y > H + 30 || notes[j].hit) notes.splice(j, 1);
          }

          feedbacks.forEach(function (f) { f.y -= 0.8; f.life--; });
          feedbacks = feedbacks.filter(function (f) { return f.life > 0; });
          opts.onHud({ score: score, extra: combo + "x · " + Math.ceil((totalFrames - frame) / 60) + "s" });
        },
        draw: function (ctx) {
          var A = window.EV_ARCADE_ART, S = A.S;
          var t = performance.now() / 1000;
          A.vgrad(ctx, 0, 0, W, H, [[0, "#1a0636"], [0.6, "#2a0a4a"], [1, "#0a0418"]]);
          // stage spotlights
          for (var sp = 0; sp < 4; sp++) {
            var sx = 60 + sp * 120;
            var sway = Math.sin(t * 1.3 + sp) * 40;
            ctx.fillStyle = LANE_COLS[sp] + "22";
            ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx - 50 + sway, H); ctx.lineTo(sx + 50 + sway, H); ctx.closePath(); ctx.fill();
          }
          // disco ball
          var bx = W / 2, by = 34;
          ctx.fillStyle = "#888"; ctx.fillRect(bx - 1, 0, 2, 16);
          for (var rr = -3; rr <= 3; rr++) for (var cc2 = -3; cc2 <= 3; cc2++) {
            if (rr * rr + cc2 * cc2 > 11) continue;
            var sh = (Math.floor(t * 6) + rr + cc2) % 3;
            ctx.fillStyle = sh === 0 ? "#ffffff" : sh === 1 ? "#b8c8e8" : "#7a8ab0";
            ctx.fillRect(bx + cc2 * 5 - 2, by + rr * 5 - 2, 4, 4);
          }
          // equalizer bars on sides
          for (var e = 0; e < 8; e++) {
            var eh = 10 + Math.abs(Math.sin(t * 5 + e)) * 40;
            ctx.fillStyle = "rgba(255,63,164,0.55)"; ctx.fillRect(8, H - 20 - eh - e * 0, 8, eh);
            ctx.fillStyle = "rgba(43,232,255,0.55)"; ctx.fillRect(W - 16, H - 20 - (10 + Math.abs(Math.cos(t * 5 + e)) * 40), 8, 10 + Math.abs(Math.cos(t * 5 + e)) * 40);
            break;
          }
          for (var e2 = 0; e2 < 6; e2++) {
            var h1 = 12 + Math.abs(Math.sin(t * 6 + e2 * 0.9)) * 46;
            var h2 = 12 + Math.abs(Math.cos(t * 5 + e2 * 1.1)) * 46;
            ctx.fillStyle = "rgba(255,63,164,0.5)"; ctx.fillRect(6 + e2 * 10, H - 14 - h1, 7, h1);
            ctx.fillStyle = "rgba(43,232,255,0.5)"; ctx.fillRect(W - 64 + e2 * 10, H - 14 - h2, 7, h2);
          }
          // dance floor perspective
          ctx.strokeStyle = "rgba(255,255,255,0.08)";
          for (var dfl = 0; dfl < W; dfl += 30) { ctx.beginPath(); ctx.moveTo(dfl, H); ctx.lineTo(W / 2 + (dfl - W / 2) * 0.3, HIT_Y + 30); ctx.stroke(); }

          // Lanes
          for (var l = 0; l < 4; l++) {
            ctx.fillStyle = laneFlash[l] > 0 ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.05)";
            ctx.fillRect(LANE_X[l] - 32, 0, 64, H);
            ctx.fillStyle = LANE_COLS[l] + "55"; ctx.fillRect(LANE_X[l] - 32, 0, 1, H); ctx.fillRect(LANE_X[l] + 31, 0, 1, H);
            // receptor
            ctx.fillStyle = laneFlash[l] > 0 ? LANE_COLS[l] : "#120a26";
            ctx.beginPath(); ctx.arc(LANE_X[l], HIT_Y, 24, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = LANE_COLS[l];
            ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(LANE_X[l], HIT_Y, 22, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = laneFlash[l] > 0 ? "#120a26" : LANE_COLS[l];
            ctx.font = "bold 20px sans-serif"; ctx.textAlign = "center";
            ctx.fillText(LANE_SYMS[l], LANE_X[l], HIT_Y + 7);
          }
          notes.forEach(function (n) {
            var x = LANE_X[n.lane], y = n.y;
            A.glow(ctx, x, y, 26, LANE_COLS[n.lane] + "88");
            ctx.fillStyle = "#0a0418"; ctx.beginPath(); ctx.arc(x, y, 21, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = LANE_COLS[n.lane];
            ctx.beginPath(); ctx.arc(x, y, 19, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "rgba(255,255,255,0.45)"; ctx.beginPath(); ctx.arc(x - 5, y - 6, 5, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#090418";
            ctx.font = "bold 18px sans-serif"; ctx.textAlign = "center";
            ctx.fillText(LANE_SYMS[n.lane], x, y + 6);
          });
          feedbacks.forEach(function (f) {
            ctx.fillStyle = "#000"; ctx.font = "bold 14px monospace"; ctx.textAlign = "center"; ctx.fillText(f.text, f.x + 1, f.y + 1);
            ctx.fillStyle = f.col; ctx.fillText(f.text, f.x, f.y);
          });
          // Energy bar
          ctx.fillStyle = "#0a0418"; ctx.fillRect(14, 12, 144, 14);
          ctx.fillStyle = "#221638"; ctx.fillRect(16, 14, 140, 10);
          ctx.fillStyle = hp > 30 ? "#38f2b0" : "#ff4757"; ctx.fillRect(16, 14, 140 * Math.max(0, hp / 100), 10);
          ctx.fillStyle = "#fff"; ctx.font = "bold 9px monospace"; ctx.textAlign = "left"; ctx.fillText("ENERGY", 18, 22);
        }
      };
    }
  });

  // ==================== 10. HYPER KART (2000s Kart Racing, 1P & 2P!) ====================
  registerGame({
    id: "hyper-kart",
    title: "Hyper Kart",
    floor: "00s",
    category: "racing",
    twoPlayer: true,
    icon: "🏁",
    color: "#2be8ff",
    marquee: "linear-gradient(135deg,#00b4d8,#ff6d00)",
    controls: "dpad-a",
    hint: "1P: WASD Steer/Gas, F Boost · 2P: Arrows + L Boost · Complete 3 laps!",
    ticketRate: 0.08,
    create: function (opts) {
      var W = 480, H = 360;
      var rng = mulberry32(opts.seed);
      var twoP = !!opts.twoPlayer;
      var CX = W / 2, CY = H / 2, RX = 185, RY = 128;
      var score = 0, over = false, frame = 0;

      function mkKart(angle, radOff, col, isAi, name) {
        return { ang: angle, rOff: radOff, spd: 0, lap: 1, lastQuad: 0, col: col, ai: isAi, name: name, boost: 0 };
      }
      var karts = [
        mkKart(-Math.PI / 2, -16, "#2be8ff", false, "P1"),
        mkKart(-Math.PI / 2 - 0.14, 14, "#ffcf56", !twoP, twoP ? "P2" : "Bot-1"),
        mkKart(-Math.PI / 2 - 0.28, -4, "#ff3fa4", true, "Bot-2")
      ];
      var pads = [0.2, 1.8, 3.5, 5.0];

      return {
        width: W, height: H,
        update: function (inp) {
          if (over) return;
          frame++;
          karts.forEach(function (k, idx) {
            var gas = false, left = false, right = false, boostBtn = false;
            if (idx === 0) { gas = inp.up || inp.a || true; left = inp.left; right = inp.right; boostBtn = inp.a || inp.b; }
            else if (idx === 1 && twoP) { gas = inp.p2Up || inp.p2A || true; left = inp.p2Left; right = inp.p2Right; boostBtn = inp.p2A || inp.p2B; }
            else {
              gas = true;
              if (rng() < 0.04) k.rOff += (rng() - 0.5) * 16;
            }
            if (left) k.rOff -= 1.8;
            if (right) k.rOff += 1.8;
            k.rOff = Math.max(-34, Math.min(34, k.rOff));

            var maxS = (k.ai ? 0.025 + idx * 0.0012 : 0.0275) + (k.boost > 0 ? 0.013 : 0);
            if (boostBtn && k.boost <= 0 && frame % 120 < 4) { k.boost = 40; SFX.power(); }
            if (gas) k.spd = Math.min(maxS, k.spd + 0.0008);
            else k.spd *= 0.96;
            if (Math.abs(k.rOff) > 28) k.spd *= 0.96; // grass drag
            if (k.boost > 0) k.boost--;

            // Boost pads
            pads.forEach(function (pa) {
              var normA = ((k.ang % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
              if (Math.abs(normA - pa) < 0.08 && Math.abs(k.rOff) < 16) { k.boost = 45; if (idx === 0) { score += 50; SFX.coin(); } }
            });

            var prevA = k.ang;
            k.ang += k.spd;
            var prevLapIdx = Math.floor((prevA + Math.PI / 2) / (Math.PI * 2));
            var curLapIdx = Math.floor((k.ang + Math.PI / 2) / (Math.PI * 2));
            if (curLapIdx > prevLapIdx) {
              k.lap++;
              if (idx === 0) { score += 300; SFX.power(); }
              if (k.lap > 3) {
                over = true;
                var won = idx === 0;
                if (won) { score += 600 + Math.max(0, 600 - Math.floor(frame / 4)); SFX.win(); }
                else SFX.over();
                opts.onGameOver(score, k.name + " Wins the Race!");
              }
            }
          });
          if (!over) {
            score += 0.4;
            opts.onHud({ score: Math.floor(score), extra: "Lap " + Math.min(3, karts[0].lap) + "/3" });
          }
        },
        draw: function (ctx) {
          var A = window.EV_ARCADE_ART, S = A.S;
          var t = performance.now() / 1000;
          // grass with checker mowing
          for (var gy = 0; gy < H; gy += 20) for (var gx = 0; gx < W; gx += 20) {
            ctx.fillStyle = ((gx + gy) / 20) % 2 ? "#1f7a3c" : "#238a44";
            ctx.fillRect(gx, gy, 20, 20);
          }
          // infield pond
          ctx.fillStyle = "#1d6fa8"; ctx.beginPath(); ctx.ellipse(CX, CY + 6, RX - 70, RY - 62, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#3a9ad0"; ctx.beginPath(); ctx.ellipse(CX - 20, CY - 4, 30, 12, 0, 0, Math.PI * 2); ctx.fill();
          // grandstands top and bottom edges
          for (var gs = 0; gs < 2; gs++) {
            var gyy = gs ? H - 16 : 0;
            ctx.fillStyle = "#4a4460"; ctx.fillRect(120, gyy, 240, 16);
            for (var sp2 = 0; sp2 < 40; sp2++) { ctx.fillStyle = ["#ff3fa4", "#ffcf56", "#2be8ff", "#ffffff", "#38f2b0"][sp2 % 5]; ctx.fillRect(124 + sp2 * 6, gyy + 4 + (sp2 % 2) * 5, 3, 3); }
          }
          // trees around the outside
          [[30, 60], [50, 300], [440, 70], [430, 290], [240, 180]].forEach(function (tp, ti) {
            if (ti === 4 && false) return;
            ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.beginPath(); ctx.ellipse(tp[0] + 3, tp[1] + 10, 12, 4, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#5a3a1a"; ctx.fillRect(tp[0] - 2, tp[1] + 2, 4, 10);
            ctx.fillStyle = "#16602e"; ctx.beginPath(); ctx.arc(tp[0], tp[1] - 4, 11, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#2a9a48"; ctx.beginPath(); ctx.arc(tp[0] - 3, tp[1] - 7, 6, 0, Math.PI * 2); ctx.fill();
          });
          // track: kerbs then asphalt
          ctx.strokeStyle = "#d8d8e0"; ctx.lineWidth = 80;
          ctx.beginPath(); ctx.ellipse(CX, CY, RX, RY, 0, 0, Math.PI * 2); ctx.stroke();
          // kerb stripes
          ctx.save();
          ctx.setLineDash([10, 10]);
          ctx.strokeStyle = "#e8304a"; ctx.lineWidth = 80;
          ctx.beginPath(); ctx.ellipse(CX, CY, RX, RY, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
          ctx.strokeStyle = "#3a3a48"; ctx.lineWidth = 68;
          ctx.beginPath(); ctx.ellipse(CX, CY, RX, RY, 0, 0, Math.PI * 2); ctx.stroke();
          // tire marks
          ctx.strokeStyle = "rgba(0,0,0,0.18)"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(CX, CY, RX + 12, RY + 12, 0, 0.3, 2.2); ctx.stroke();
          ctx.beginPath(); ctx.ellipse(CX, CY, RX - 14, RY - 14, 0, 3.4, 5.2); ctx.stroke();
          // Finish line checkered
          for (var fy = 0; fy < 68; fy += 6) for (var fx = 0; fx < 12; fx += 6) {
            ctx.fillStyle = ((fy / 6) + (fx / 6)) % 2 ? "#111" : "#fff";
            ctx.fillRect(CX - 6 + fx, CY - RY - 34 + fy, 6, 6);
          }
          // Boost pads
          pads.forEach(function (pa) {
            var px = CX + Math.cos(pa) * RX, py = CY + Math.sin(pa) * RY;
            ctx.save(); ctx.translate(px, py); ctx.rotate(pa + Math.PI / 2);
            ctx.fillStyle = "#0d3a2a"; ctx.fillRect(-12, -8, 24, 16);
            ctx.fillStyle = "#38f2b0";
            for (var ch = 0; ch < 2; ch++) {
              ctx.beginPath(); ctx.moveTo(-8 + ch * 9, 5); ctx.lineTo(-3 + ch * 9, -5); ctx.lineTo(2 + ch * 9, 5); ctx.lineTo(-1 + ch * 9, 5); ctx.lineTo(-3 + ch * 9, 0); ctx.lineTo(-5 + ch * 9, 5); ctx.closePath(); ctx.fill();
            }
            ctx.restore();
          });
          // Karts
          karts.forEach(function (k, ki) {
            var x = CX + Math.cos(k.ang) * (RX + k.rOff);
            var y = CY + Math.sin(k.ang) * (RY + k.rOff * 0.85);
            ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(k.ang + Math.PI / 2);
            ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.fillRect(-9, -10, 20, 26);
            if (k.boost > 0) { ctx.fillStyle = "#ff9f1a"; ctx.fillRect(-4, 14, 8, 6 + (Math.floor(t * 20) % 3) * 2); ctx.fillStyle = "#fff3b0"; ctx.fillRect(-2, 14, 4, 5); }
            // tires
            ctx.fillStyle = "#0a0a10"; ctx.fillRect(-11, -12, 4, 8); ctx.fillRect(7, -12, 4, 8); ctx.fillRect(-11, 5, 4, 8); ctx.fillRect(7, 5, 4, 8);
            // body
            ctx.fillStyle = "#0c0c14"; ctx.fillRect(-8, -14, 16, 28);
            ctx.fillStyle = k.col; ctx.fillRect(-7, -13, 14, 26);
            ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.fillRect(-6, -12, 2, 24);
            // nose
            ctx.fillStyle = "#f4f4f4"; ctx.fillRect(-3, -13, 6, 4);
            // driver
            ctx.fillStyle = "#20202a"; ctx.fillRect(-5, -2, 10, 8);
            ctx.fillStyle = ki === 1 ? "#ffcf56" : (ki === 2 ? "#ff3fa4" : "#2be8ff"); ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#1a1a24"; ctx.fillRect(-3, -2, 6, 2);
            // rear wing
            ctx.fillStyle = "#101018"; ctx.fillRect(-8, 11, 16, 3);
            ctx.restore();
          });
          A.scanlines(ctx, W, H, 0.05);
        }
      };
    }
  });

  // ==================== 11. LASER RANGE (2000s Light-Gun Target Shooter) ====================
  registerGame({
    id: "laser-range",
    title: "Laser Range",
    floor: "00s",
    category: "action",
    twoPlayer: false,
    icon: "🎯",
    color: "#ff5c5c",
    marquee: "linear-gradient(135deg,#ff3838,#ff9f1a)",
    controls: "pointer",
    hint: "Tap or click targets directly! Hit bullseyes & gold drones; avoid red X decoys.",
    ticketRate: 0.05,
    create: function (opts) {
      var W = 480, H = 360;
      var rng = mulberry32(opts.seed);
      var targets = [], flashes = [];
      var score = 0, combo = 0, timer = 35 * 60, over = false, spawnCd = 15;
      var cross = { x: W / 2, y: H / 2 };

      function shootAt(x, y) {
        if (over) return;
        cross.x = x; cross.y = y;
        SFX.shoot();
        flashes.push({ x: x, y: y, life: 10 });
        var hitAny = false;
        for (var i = targets.length - 1; i >= 0; i--) {
          var t = targets[i];
          var d = Math.hypot(x - t.x, y - t.y);
          if (d <= t.r + 6) {
            hitAny = true;
            if (t.decoy) {
              score = Math.max(0, score - 120); combo = 0; SFX.hit();
            } else {
              combo++;
              var pts = (t.gold ? 200 : (d < t.r * 0.45 ? 120 : 60)) + combo * 10;
              score += pts; SFX.coin();
            }
            targets.splice(i, 1);
            break;
          }
        }
        if (!hitAny) combo = 0;
      }

      return {
        width: W, height: H,
        onPointer: function (nx, ny, type) {
          cross.x = nx * W; cross.y = ny * H;
          if (type === "down") shootAt(nx * W, ny * H);
        },
        update: function (inp) {
          if (over) return;
          timer--;
          if (timer <= 0) { over = true; SFX.win(); opts.onGameOver(score, "Range Cleared!"); return; }
          if (inp.left) cross.x -= 6; if (inp.right) cross.x += 6;
          if (inp.up) cross.y -= 6; if (inp.down) cross.y += 6;
          cross.x = Math.max(12, Math.min(W - 12, cross.x));
          cross.y = Math.max(12, Math.min(H - 12, cross.y));
          if (inp.a && !inp._prevA) shootAt(cross.x, cross.y);
          inp._prevA = inp.a;

          spawnCd--;
          if (spawnCd <= 0 && targets.length < 6) {
            spawnCd = 24 + Math.floor(rng() * 24);
            var gold = rng() < 0.18;
            var decoy = !gold && rng() < 0.16;
            targets.push({
              x: 45 + rng() * (W - 90),
              y: 55 + rng() * (H - 110),
              vx: (rng() - 0.5) * (gold ? 3.4 : 1.8),
              vy: (rng() - 0.5) * 1.4,
              r: gold ? 18 : 24,
              gold: gold, decoy: decoy,
              life: gold ? 90 : 140
            });
          }
          for (var i = targets.length - 1; i >= 0; i--) {
            var t = targets[i];
            t.x += t.vx; t.y += t.vy; t.life--;
            if (t.x < t.r || t.x > W - t.r) t.vx *= -1;
            if (t.y < t.r + 20 || t.y > H - t.r) t.vy *= -1;
            if (t.life <= 0) targets.splice(i, 1);
          }
          flashes.forEach(function (f) { f.life--; });
          flashes = flashes.filter(function (f) { return f.life > 0; });
          opts.onHud({ score: score, extra: Math.ceil(timer / 60) + "s · " + combo + "x" });
        },
        draw: function (ctx) {
          var A = window.EV_ARCADE_ART;
          var t = performance.now() / 1000;
          // shooting gallery: striped tent wall, wooden counter
          A.vgrad(ctx, 0, 0, W, H, [[0, "#1a1030"], [1, "#2a1840"]]);
          for (var sx = 0; sx < W; sx += 40) { ctx.fillStyle = (sx / 40) % 2 ? "#2c1a48" : "#241540"; ctx.fillRect(sx, 0, 40, H - 50); }
          // bunting
          for (var b = 0; b < 16; b++) {
            ctx.fillStyle = ["#ff3fa4", "#ffcf56", "#2be8ff", "#38f2b0"][b % 4];
            ctx.beginPath(); ctx.moveTo(b * 30, 0); ctx.lineTo(b * 30 + 30, 0); ctx.lineTo(b * 30 + 15, 18); ctx.closePath(); ctx.fill();
          }
          // shelves
          ctx.fillStyle = "#5a3a22"; ctx.fillRect(0, 120, W, 6); ctx.fillRect(0, 230, W, 6);
          ctx.fillStyle = "#3e2616"; ctx.fillRect(0, 126, W, 3); ctx.fillRect(0, 236, W, 3);
          // counter
          ctx.fillStyle = "#6a4426"; ctx.fillRect(0, H - 50, W, 50);
          ctx.fillStyle = "#8a5a32"; ctx.fillRect(0, H - 50, W, 5);
          ctx.fillStyle = "#4a2e18"; for (var wd = 0; wd < W; wd += 60) ctx.fillRect(wd, H - 45, 2, 45);
          // hanging lamps
          [120, 360].forEach(function (lx) { ctx.fillStyle = "#333"; ctx.fillRect(lx, 0, 2, 26); A.glow(ctx, lx, 34, 40, "rgba(255,220,140,0.35)"); ctx.fillStyle = "#ffe6a0"; ctx.fillRect(lx - 8, 26, 16, 8); });

          targets.forEach(function (tg) {
            // stand
            ctx.fillStyle = "#8a8a9a"; ctx.fillRect(tg.x - 2, tg.y, 4, 26);
            ctx.save(); ctx.translate(tg.x, tg.y);
            if (tg.decoy) {
              // tin can with red X
              ctx.fillStyle = "#3a3a48"; ctx.fillRect(-tg.r * 0.7, -tg.r * 0.8, tg.r * 1.4, tg.r * 1.6);
              ctx.fillStyle = "#6a6a7a"; ctx.fillRect(-tg.r * 0.7, -tg.r * 0.8, tg.r * 1.4, 4); ctx.fillRect(-tg.r * 0.7, tg.r * 0.8 - 4, tg.r * 1.4, 4);
              ctx.fillStyle = "#9a9aaa"; ctx.fillRect(-tg.r * 0.5, -tg.r * 0.5, 3, tg.r);
              ctx.strokeStyle = "#ff3040"; ctx.lineWidth = 3;
              ctx.beginPath(); ctx.moveTo(-7, -7); ctx.lineTo(7, 7); ctx.moveTo(7, -7); ctx.lineTo(-7, 7); ctx.stroke();
            } else {
              var r = tg.r;
              A.glow(ctx, 0, 0, r * 1.6, tg.gold ? "rgba(255,207,86,0.5)" : "rgba(255,71,87,0.35)");
              var rings = tg.gold ? ["#b8860b", "#ffd84a", "#fff1a8", "#ffb020"] : ["#f4f4f4", "#e8304a", "#f4f4f4", "#e8304a"];
              for (var ri = 0; ri < 4; ri++) { ctx.fillStyle = rings[ri]; ctx.beginPath(); ctx.arc(0, 0, r * (1 - ri * 0.24), 0, Math.PI * 2); ctx.fill(); }
              ctx.fillStyle = tg.gold ? "#fffbe0" : "#fff"; ctx.beginPath(); ctx.arc(0, 0, r * 0.1, 0, Math.PI * 2); ctx.fill();
              if (tg.gold) { ctx.fillStyle = "#7a5200"; ctx.font = "bold 9px monospace"; ctx.textAlign = "center"; ctx.fillText("★", 0, 3); }
            }
            ctx.restore();
          });
          flashes.forEach(function (f) {
            ctx.strokeStyle = "#2be8ff"; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(f.x, f.y, 18 - f.life, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = "rgba(255,255,200," + Math.max(0, f.life / 18) * 0.6 + ")";
            for (var k = 0; k < 6; k++) { var a = k * Math.PI / 3; ctx.fillRect(f.x + Math.cos(a) * (20 - f.life) - 1, f.y + Math.sin(a) * (20 - f.life) - 1, 3, 3); }
          });
          // Crosshair (laser sight)
          A.glow(ctx, cross.x, cross.y, 18, "rgba(56,242,176,0.45)");
          ctx.strokeStyle = "#38f2b0"; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.arc(cross.x, cross.y, 12, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(cross.x - 18, cross.y); ctx.lineTo(cross.x - 5, cross.y);
          ctx.moveTo(cross.x + 5, cross.y); ctx.lineTo(cross.x + 18, cross.y);
          ctx.moveTo(cross.x, cross.y - 18); ctx.lineTo(cross.x, cross.y - 5);
          ctx.moveTo(cross.x, cross.y + 5); ctx.lineTo(cross.x, cross.y + 18); ctx.stroke();
          ctx.fillStyle = "#ff3040"; ctx.fillRect(cross.x - 1, cross.y - 1, 2, 2);
        }
      };
    }
  });

  // ==================== 12. AIR HOCKEY 2K (2000s Sports, 1P & 2P!) ====================
  registerGame({
    id: "air-hockey",
    title: "Air Hockey 2K",
    floor: "00s",
    category: "sports",
    twoPlayer: true,
    icon: "🏒",
    color: "#38f2b0",
    marquee: "linear-gradient(135deg,#00f5a0,#00d9f5)",
    controls: "dpad",
    hint: "1P: WASD or drag anywhere · 2P: Arrows or drag second half · First to 7 goals!",
    ticketRate: 0.14,
    create: function (opts) {
      var W = 480, H = 360, M = 18;
      var rng = mulberry32(opts.seed);
      var twoP = !!opts.twoPlayer;
      var portrait = false;
      var p1 = { x: 80, y: H / 2, r: 22, sc: 0, vx: 0, vy: 0 };
      var p2 = { x: W - 80, y: H / 2, r: 22, sc: 0, vx: 0, vy: 0 };
      p2.x = twoP ? W - 80 : W - 58;
      var puck = { x: W / 2, y: H / 2, vx: -3.4, vy: (rng() < 0.5 ? -1 : 1) * 1.8, r: 12 };
      var over = false;
      var frame = 0, stillT = 0, anchorX = puck.x, anchorY = puck.y, serveDir = -1, resetNote = 0;
      var cpuWait = 18, cpuTarget = { x: W - 58, y: H / 2 };
      var drags = {};

      function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
      function resetPuck(dir) {
        serveDir = dir || serveDir;
        puck.x = W / 2; puck.y = H / 2;
        puck.vx = 3.6 * serveDir; puck.vy = (rng() < 0.5 ? -1 : 1) * (1 + rng() * 1.6);
        stillT = 0; anchorX = puck.x; anchorY = puck.y;
        // Do not serve the puck inside a paddle standing at the center line.
        [p1, p2].forEach(function (m) {
          if (Math.hypot(puck.x - m.x, puck.y - m.y) < m.r + puck.r) {
            m.x = m === p1 ? 80 : W - 58;
          }
        });
      }
      function keepPuckMoving() {
        var sp = Math.hypot(puck.vx, puck.vy);
        if (!isFinite(sp) || sp < 0.05) { puck.vx = 2.6 * serveDir; puck.vy = (rng() - 0.5) * 2; return; }
        if (sp < 2.4) { puck.vx *= 2.4 / sp; puck.vy *= 2.4 / sp; }
        else if (sp > 11) { puck.vx *= 11 / sp; puck.vy *= 11 / sp; }
      }
      function clampMallet(m) {
        if (m === p1) m.x = clamp(m.x, 26, W / 2 - 24);
        else m.x = clamp(m.x, W / 2 + 24, W - 26);
        m.y = clamp(m.y, 26, H - 26);
      }
      function goalCheck() {
        var inGoal = puck.y > H / 2 - 62 && puck.y < H / 2 + 62;
        if (puck.x < puck.r + 6) {
          if (inGoal) { p2.sc++; SFX.hit(); resetPuck(1); return true; }
          puck.x = puck.r + 6; puck.vx = Math.abs(puck.vx); SFX.coin();
        }
        if (puck.x > W - puck.r - 6) {
          if (inGoal) { p1.sc++; SFX.power(); resetPuck(-1); return true; }
          puck.x = W - puck.r - 6; puck.vx = -Math.abs(puck.vx); SFX.coin();
        }
        if (puck.y < puck.r + 6) { puck.y = puck.r + 6; puck.vy = Math.abs(puck.vy); SFX.coin(); }
        if (puck.y > H - puck.r - 6) { puck.y = H - puck.r - 6; puck.vy = -Math.abs(puck.vy); SFX.coin(); }
        return false;
      }

      function collide(m) {
        var R = m.r + puck.r;
        var dx = puck.x - m.x, dy = puck.y - m.y, d = Math.hypot(dx, dy);
        var forward = m === p1 ? 1 : -1;
        // A fast drag can sweep the mallet across the puck between frames.
        var swept = false;
        if (d >= R && m.ox !== undefined) {
          var ax = m.ox - (puck.ox === undefined ? puck.x : puck.ox);
          var ay = m.oy - (puck.oy === undefined ? puck.y : puck.oy);
          var bx = m.x - puck.x, by = m.y - puck.y;
          var sx = bx - ax, sy = by - ay, ll = sx * sx + sy * sy;
          if (ll > 0.01) {
            var t = clamp(-(ax * sx + ay * sy) / ll, 0, 1);
            var cx = ax + sx * t, cy = ay + sy * t;
            if (Math.hypot(cx, cy) < R) {
              swept = true;
              // Carry the struck puck along to the current mallet.
              var ml = Math.hypot(m.vx, m.vy);
              if (ml > 0.01) { dx = m.vx / ml; dy = m.vy / ml; }
              else { dx = -ax; dy = -ay; }
              var dl = Math.hypot(dx, dy) || 1;
              dx /= dl; dy /= dl;
              dx *= R; dy *= R; d = R;
            }
          }
        }
        if (!swept && d >= R) return;

        var nx, ny;
        if (d > 0.01) { nx = dx / d; ny = dy / d; }
        else { nx = forward; ny = 0; }

        var tx = m.x + nx * (R + 1), ty = m.y + ny * (R + 1);
        var trapped = tx < M || tx > W - M || ty < M || ty > H - M;
        if (trapped) {
          // Let a puck that is already entering the opponent's goal continue into it.
          var opponentGoal = m === p1 ? (tx > W - M) : (tx < M);
          if (opponentGoal && Math.abs(puck.y - H / 2) < 50 && puck.vx * forward > 0) {
            puck.x = m === p1 ? W - 7 : 7;
            return;
          }
          // Find an open place around the mallet, preferring the way toward the opponent.
          var best = null, bestScore = -Infinity;
          for (var i = 0; i < 24; i++) {
            var ang = i * Math.PI * 2 / 24;
            var ux = Math.cos(ang), uy = Math.sin(ang);
            var qx = m.x + ux * (R + 3), qy = m.y + uy * (R + 3);
            if (qx < M || qx > W - M || qy < M || qy > H - M) continue;
            var score = ux * nx * 0.8 + ux * forward * 1.4 + (m.vx * ux + m.vy * uy) * 0.04;
            if (score > bestScore) { bestScore = score; best = [ux, uy, qx, qy]; }
          }
          if (best) { nx = best[0]; ny = best[1]; tx = best[2]; ty = best[3]; }
        }
        puck.x = clamp(tx, M, W - M);
        puck.y = clamp(ty, M, H - M);

        var mvx = m.vx || 0, mvy = m.vy || 0;
        var ms = Math.hypot(mvx, mvy);
        if (ms > 14) { mvx *= 14 / ms; mvy *= 14 / ms; }
        var rvx = puck.vx - mvx, rvy = puck.vy - mvy;
        var along = rvx * nx + rvy * ny;
        if (along < 0 || trapped || swept) {
          // Reflect relative velocity and transfer the mallet's momentum.
          var closing = Math.min(0, along);
          var outX = puck.vx - 1.9 * closing * nx + mvx * 0.12;
          var outY = puck.vy - 1.9 * closing * ny + mvx * 0;
          outY += mvy * 0.12;
          puck.vx = outX; puck.vy = outY;
          SFX.jump();
        }
        // Always leave the puck separating from the mallet.
        var sep = (puck.vx - mvx) * nx + (puck.vy - mvy) * ny;
        var minSep = 2.8 + Math.max(0, mvx * nx + mvy * ny) * 0.25;
        // Don't require separation faster than a sensible cap.
        minSep = Math.min(minSep, 4.5);
        var actualSep = puck.vx * nx + puck.vy * ny;
        var paddleSep = Math.max(0, mvx * nx + mvy * ny);
        var want = Math.max(minSep, paddleSep + 1.2);
        if (actualSep < want) {
          puck.vx += (want - actualSep) * nx;
          puck.vy += (want - actualSep) * ny;
        }
        // A puck caught behind a mallet should not be knocked straight into its own goal.
        if (puck.vx * forward < -1 && (m.x - puck.x) * forward > 0) {
          var speed = Math.max(3.2, Math.min(7, Math.hypot(puck.vx, puck.vy)));
          var side = puck.y < H / 2 ? 1 : -1;
          if (Math.abs(ny) > 0.45) side = ny > 0 ? 1 : -1;
          // Route around the mallet: move the puck to the open side.
          var sx2 = m.x + forward * 6;
          var sy2 = m.y + side * (R + 4);
          if (sy2 < M || sy2 > H - M) { side = -side; sy2 = m.y + side * (R + 4); }
          sy2 = clamp(sy2, M, H - M);
          if (Math.hypot(sx2 - m.x, sy2 - m.y) < R) sx2 = m.x + forward * R * 0.65;
          puck.x = clamp(sx2, M, W - M); puck.y = sy2;
          puck.vx = forward * speed * 0.8;
          puck.vy = side * speed * 0.6;
        }
        keepPuckMoving();
      }

      var game = {
        width: W, height: H,
        setPortrait: function (on) {
          portrait = !!on;
          this.width = portrait ? H : W;
          this.height = portrait ? W : H;
        },
        onPointer: function (nx, ny, type, pid) {
          pid = pid === undefined ? 0 : pid;
          var sx = nx * this.width, sy = ny * this.height;
          // Inverse of the counter-clockwise rotation used for portrait screens.
          var px = portrait ? W - sy : sx;
          var py = portrait ? sx : sy;
          if (type === "up") { delete drags[pid]; return; }
          if (type !== "move" && type !== "down") return;
          var dr = drags[pid];
          if (!dr || type === "down") {
            var who = twoP && px >= W / 2 ? 2 : 1;
            var m0 = who === 1 ? p1 : p2;
            dr = drags[pid] = { who: who, relative: false, ox: 0, oy: 0 };
            // In one-player mode, a drag that starts on the CPU half moves P1 relatively,
            // keeping the paddle from being stuck against the center line.
            if (!twoP && px > W / 2 - 24) {
              dr.relative = true;
              dr.ox = m0.x - px;
              dr.oy = 0;
            }
          }
          var m = dr.who === 1 ? p1 : p2;
          if (dr.relative && px > W / 2 - 24) {
            m.x = px + dr.ox;
          } else {
            m.x = px;
            if (dr.relative) dr.relative = false;
          }
          m.y = py;
          clampMallet(m);
        },
        update: function (inp) {
          if (over) return;
          frame++;
          var sp = 5.2;
          function move(m, left, right, up, down) {
            var hx = (right ? 1 : 0) - (left ? 1 : 0);
            var hy = (down ? 1 : 0) - (up ? 1 : 0);
            if (portrait) { m.x -= hy * sp; m.y += hx * sp; }
            else { m.x += hx * sp; m.y += hy * sp; }
          }
          [p1, p2].forEach(function (m) {
            if (m.px === undefined) { m.px = m.x; m.py = m.y; }
          });
          move(p1, inp.left, inp.right, inp.up, inp.down);
          clampMallet(p1);

          if (twoP) {
            move(p2, inp.p2Left, inp.p2Right, inp.p2Up, inp.p2Down);
          } else {
            // CPU reacts late and aims imperfectly, and guards the area in front of its goal.
            cpuWait--;
            if (cpuWait <= 0) {
              cpuWait = 16 + Math.floor(rng() * 15);
              if (puck.x > W * 0.58) {
                var err = (rng() - 0.5) * 104;
                cpuTarget.y = clamp(puck.y + err, 52, H - 52);
                cpuTarget.x = clamp(Math.max(W - 116, puck.x + 34), W - 116, W - 42);
              } else {
                cpuTarget.x = W - 56;
                cpuTarget.y = H / 2 + (puck.y - H / 2) * 0.2;
              }
            }
            var cx = cpuTarget.x - p2.x, cy = cpuTarget.y - p2.y;
            var cd = Math.hypot(cx, cy), cs = 2.1;
            if (cd > 0.01) {
              var step = Math.min(cs, cd);
              p2.x += cx / cd * step; p2.y += cy / cd * step;
            }
          }
          clampMallet(p2);

          [p1, p2].forEach(function (m) {
            m.vx = m.x - m.px; m.vy = m.y - m.py;
            m.ox = m.px; m.oy = m.py;
            m.px = m.x; m.py = m.y;
          });

          var distance = Math.hypot(puck.vx, puck.vy) + Math.max(Math.hypot(p1.vx, p1.vy), Math.hypot(p2.vx, p2.vy));
          var steps = Math.max(1, Math.min(12, Math.ceil(distance / 8)));
          var p1a = p1.ox, p1b = p1.oy, p2a = p2.ox, p2b = p2.oy;
          var p1x = p1.x, p1y = p1.y, p2x = p2.x, p2y = p2.y;
          for (var k = 1; k <= steps; k++) {
            var f0 = (k - 1) / steps, f1 = k / steps;
            p1.ox = p1a + (p1x - p1a) * f0; p1.oy = p1b + (p1y - p1b) * f0;
            p2.ox = p2a + (p2x - p2a) * f0; p2.oy = p2b + (p2y - p2b) * f0;
            p1.x = p1a + (p1x - p1a) * f1; p1.y = p1b + (p1y - p1b) * f1;
            p2.x = p2a + (p2x - p2a) * f1; p2.y = p2b + (p2y - p2b) * f1;
            puck.ox = puck.x; puck.oy = puck.y;
            puck.x += puck.vx / steps; puck.y += puck.vy / steps;
            if (goalCheck()) break;
            collide(p1);
            if (goalCheck()) break;
            collide(p2);
            if (goalCheck()) break;
          }
          p1.x = p1x; p1.y = p1y; p2.x = p2x; p2.y = p2y;
          puck.vx *= 0.998; puck.vy *= 0.998;
          if (resetNote > 0) resetNote--;
          keepPuckMoving();

          // Count time spent in a small area, including jitter back and forth.
          if (Math.hypot(puck.x - anchorX, puck.y - anchorY) > 24) {
            anchorX = puck.x; anchorY = puck.y; stillT = 0;
          } else {
            stillT++;
          }
          if (stillT >= 120) { resetPuck(-serveDir); resetNote = 70; }

          if (p1.sc >= 7 || p2.sc >= 7) {
            over = true;
            if (p1.sc >= 7) SFX.win(); else SFX.over();
            opts.onGameOver(p1.sc * 120 + Math.max(0, (p1.sc - p2.sc) * 80), p1.sc >= 7 ? "Player 1 Wins!" : (twoP ? "Player 2 Wins!" : "CPU Wins!"));
            return;
          }
          opts.onHud({ score: p1.sc * 100, extra: "P1 " + p1.sc + " - " + p2.sc + (twoP ? " P2" : " CPU") });
        },
        draw: function (ctx) {
          ctx.save();
          if (portrait) { ctx.translate(0, W); ctx.rotate(-Math.PI / 2); }
          var A = window.EV_ARCADE_ART;
          // icy table with sheen
          A.vgrad(ctx, 0, 0, W, H, [[0, "#d8f4ff"], [0.5, "#b8e6fa"], [1, "#d0f0ff"]]);
          ctx.fillStyle = "rgba(255,255,255,0.35)";
          for (var i = 0; i < 40; i++) { var hx = Math.floor(A.hash(i) * W), hy = Math.floor(A.hash(i + 30) * H); ctx.fillRect(hx, hy, 2, 2); }
          ctx.save(); ctx.globalAlpha = 0.18; ctx.fillStyle = "#ffffff";
          ctx.beginPath(); ctx.moveTo(60, 0); ctx.lineTo(120, 0); ctx.lineTo(40, H); ctx.lineTo(-20, H); ctx.closePath(); ctx.fill();
          ctx.restore();
          // air holes
          ctx.fillStyle = "rgba(40,90,140,0.18)";
          for (var ay = 14; ay < H; ay += 12) for (var ax = 14 + ((ay / 12) % 2) * 6; ax < W; ax += 12) ctx.fillRect(ax, ay, 1, 1);
          // rails
          ctx.strokeStyle = "#1b3a6a"; ctx.lineWidth = 8; ctx.strokeRect(4, 4, W - 8, H - 8);
          ctx.strokeStyle = "#2be8ff"; ctx.lineWidth = 2; ctx.strokeRect(8, 8, W - 16, H - 16);
          // markings
          ctx.strokeStyle = "rgba(232,48,74,0.75)"; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(W / 2, 8); ctx.lineTo(W / 2, H - 8); ctx.stroke();
          ctx.strokeStyle = "rgba(40,90,200,0.7)"; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(W / 2, H / 2, 48, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = "rgba(232,48,74,0.8)"; ctx.beginPath(); ctx.arc(W / 2, H / 2, 6, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "rgba(40,90,200,0.7)";
          ctx.beginPath(); ctx.arc(8, H / 2, 70, -Math.PI / 2, Math.PI / 2); ctx.stroke();
          ctx.beginPath(); ctx.arc(W - 8, H / 2, 70, Math.PI / 2, Math.PI * 1.5); ctx.stroke();
          // Goals
          ctx.fillStyle = "#101828"; ctx.fillRect(0, H / 2 - 62, 8, 124); ctx.fillRect(W - 8, H / 2 - 62, 8, 124);
          ctx.fillStyle = "#ff3fa4"; ctx.fillRect(0, H / 2 - 62, 5, 124); ctx.fillRect(W - 5, H / 2 - 62, 5, 124);

          function mallet(m, col, dark) {
            ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.beginPath(); ctx.arc(m.x + 3, m.y + 4, m.r, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = col; ctx.beginPath(); ctx.arc(m.x, m.y, m.r - 3, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(m.x, m.y, m.r * 0.5, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = col; ctx.beginPath(); ctx.arc(m.x, m.y, m.r * 0.36, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "rgba(255,255,255,0.55)"; ctx.beginPath(); ctx.arc(m.x - m.r * 0.35, m.y - m.r * 0.35, m.r * 0.18, 0, Math.PI * 2); ctx.fill();
          }
          mallet(p1, "#2bb8e8", "#0d5a80");
          mallet(p2, "#ff3f7a", "#8a1238");
          // puck
          ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.beginPath(); ctx.arc(puck.x + 2, puck.y + 3, puck.r, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#1a1a22"; ctx.beginPath(); ctx.arc(puck.x, puck.y, puck.r, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#3a3a48"; ctx.beginPath(); ctx.arc(puck.x, puck.y - 1, puck.r - 2, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#5a5a6a"; ctx.fillRect(puck.x - 3, puck.y - 3, 3, 2);
          ctx.restore();
          // Scores and messages stay upright in both orientations.
          ctx.save();
          ctx.textAlign = "center"; ctx.font = "bold 26px monospace";
          ctx.fillStyle = "rgba(27,58,106,0.35)";
          if (portrait) {
            ctx.fillText(String(p2.sc), H - 30, 44);
            ctx.fillText(String(p1.sc), H - 30, W - 20);
          } else {
            ctx.fillText(String(p1.sc), W / 2 - 60, 44);
            ctx.fillText(String(p2.sc), W / 2 + 60, 44);
          }
          if (resetNote > 0) {
            var dw = portrait ? H : W, dh = portrait ? W : H;
            ctx.fillStyle = "rgba(16,24,40,0.8)"; ctx.fillRect(dw / 2 - 90, dh / 2 - 16, 180, 30);
            ctx.fillStyle = "#ffffff"; ctx.font = "bold 15px monospace"; ctx.textAlign = "center";
            ctx.fillText("Puck reset", dw / 2, dh / 2 + 4);
          }
          ctx.restore();
        }
      };
      return game;
    }
  });

  // ==================== 13. CYBER CLAW (Prize Machine) ====================
  registerGame({
    id: "claw-machine",
    title: "Cyber Claw",
    floor: "prize",
    category: "sports",
    twoPlayer: false,
    icon: "🧸",
    color: "#ffcf56",
    marquee: "linear-gradient(135deg,#ffb547,#ff3fa4)",
    controls: "lr-a",
    hint: "Left/Right: Position Claw · Space/A: Drop & Grab! 5 tries to haul prizes to the chute.",
    ticketRate: 0.14,
    create: function (opts) {
      var W = 480, H = 360;
      var rng = mulberry32(opts.seed);
      var claw = { x: 240, y: 58, state: "aim", held: null };
      var tries = 5, score = 0, over = false;
      var icons = [
        { sym: "🧸", pts: 120, col: "#ffb547" },
        { sym: "🦖", pts: 160, col: "#38f2b0" },
        { sym: "👾", pts: 200, col: "#ff3fa4" },
        { sym: "⭐", pts: 300, col: "#ffcf56" },
        { sym: "🎮", pts: 180, col: "#2be8ff" }
      ];
      var prizes = [];
      for (var i = 0; i < 11; i++) {
        var it = icons[Math.floor(rng() * icons.length)];
        prizes.push({ x: 135 + rng() * 305, y: 278 + (i % 2) * 28, sym: it.sym, pts: it.pts, col: it.col, won: false });
      }

      return {
        width: W, height: H,
        update: function (inp) {
          if (over) return;
          if (claw.state === "aim") {
            if (inp.left) claw.x -= 3.8;
            if (inp.right) claw.x += 3.8;
            claw.x = Math.max(120, Math.min(W - 44, claw.x));
            if (inp.a) { claw.state = "drop"; SFX.jump(); }
          } else if (claw.state === "drop") {
            claw.y += 4.5;
            if (claw.y >= 286) {
              // Grab closest
              var best = null, bestD = 34;
              prizes.forEach(function (p) {
                if (!p.won) {
                  var d = Math.hypot(p.x - claw.x, p.y - claw.y);
                  if (d < bestD) { bestD = d; best = p; }
                }
              });
              if (best && rng() < 0.82) { claw.held = best; SFX.coin(); }
              claw.state = "lift";
            }
          } else if (claw.state === "lift") {
            claw.y -= 3.8;
            if (claw.held) { claw.held.x = claw.x; claw.held.y = claw.y + 18; }
            if (claw.y <= 58) claw.state = "return";
          } else if (claw.state === "return") {
            claw.x -= 4.2;
            if (claw.held) { claw.held.x = claw.x; claw.held.y = claw.y + 18; }
            if (claw.x <= 68) {
              if (claw.held) {
                claw.held.won = true;
                score += claw.held.pts;
                SFX.power();
                claw.held = null;
              }
              tries--;
              claw.state = "aim";
              claw.x = 240;
              if (tries <= 0) { over = true; SFX.win(); opts.onGameOver(score, "Claw Haul Complete!"); return; }
            }
          }
          opts.onHud({ score: score, extra: "Tries: " + tries });
        },
        draw: function (ctx) {
          var A = window.EV_ARCADE_ART, S = A.S;
          var t = performance.now() / 1000;
          // machine interior: back panel with stars and neon trim
          A.vgrad(ctx, 0, 0, W, H, [[0, "#2a1050"], [1, "#160a30"]]);
          for (var i = 0; i < 30; i++) { ctx.fillStyle = i % 3 ? "rgba(255,255,255,0.45)" : "#ffcf56"; var tw = (Math.floor(t * 2) + i) % 4 === 0; ctx.fillRect(Math.floor(A.hash(i) * W), Math.floor(A.hash(i + 20) * 300), tw ? 3 : 2, tw ? 3 : 2); }
          ctx.fillStyle = "#3a1a66"; for (var st = 0; st < W; st += 48) ctx.fillRect(st, 0, 2, 315);
          // neon frame
          ctx.strokeStyle = "#ff3fa4"; ctx.lineWidth = 4; ctx.strokeRect(4, 4, W - 8, H - 8);
          ctx.strokeStyle = "#2be8ff"; ctx.lineWidth = 1.5; ctx.strokeRect(9, 9, W - 18, H - 18);
          // prize floor
          ctx.fillStyle = "#2a1848"; ctx.fillRect(108, 315, W - 122, 33);
          ctx.fillStyle = "#3a2460"; for (var fl = 112; fl < W - 16; fl += 20) ctx.fillRect(fl, 318, 10, 27);
          // Glass frame & chute
          ctx.fillStyle = "#1a0e30"; ctx.fillRect(16, 220, 88, 128);
          ctx.strokeStyle = "#ffb547"; ctx.lineWidth = 3; ctx.strokeRect(16, 220, 88, 128);
          ctx.fillStyle = "#0a0614"; ctx.fillRect(26, 232, 68, 104);
          ctx.fillStyle = "#ffe2a8"; ctx.font = "bold 12px monospace"; ctx.textAlign = "center"; ctx.fillText("PRIZE", 60, 275); ctx.fillText("CHUTE", 60, 292);
          ctx.fillStyle = "rgba(255,255,255,0.08)"; ctx.beginPath(); ctx.moveTo(26, 336); ctx.lineTo(60, 232); ctx.lineTo(76, 232); ctx.lineTo(40, 336); ctx.closePath(); ctx.fill();
          // Rail & cable
          ctx.fillStyle = "#6a5a8a"; ctx.fillRect(20, 30, W - 40, 8);
          ctx.fillStyle = "#9a8aba"; ctx.fillRect(20, 30, W - 40, 2);
          ctx.fillStyle = "#3a3058"; ctx.fillRect(claw.x - 12, 26, 24, 16);
          ctx.strokeStyle = "#cbd5e1"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(claw.x, 40); ctx.lineTo(claw.x, claw.y); ctx.stroke();
          // Prizes (drawn pixel plushies)
          prizes.forEach(function (p, pi) {
            if (p.won) return;
            drawPrize(ctx, p, pi);
          });
          function drawPrize(c, p, pi) {
            c.save(); c.translate(Math.round(p.x), Math.round(p.y));
            c.fillStyle = "rgba(0,0,0,0.3)"; c.beginPath(); c.ellipse(2, 16, 14, 4, 0, 0, Math.PI * 2); c.fill();
            var kind = pi % 5;
            if (p.sym === "🧸") A.spr(c, S.teddy, -15, -18, 3, { k: "#2a1608", b: "#c98a4a", m: "#f0d0a0" });
            else if (p.sym === "⭐") A.spr(c, S.star, -15, -12, 3, { k: "#5a3a00", y: "#ffd84a" });
            else if (p.sym === "🎮") {
              c.fillStyle = "#0a0a14"; c.fillRect(-16, -9, 32, 20);
              c.fillStyle = p.col; c.fillRect(-15, -8, 30, 17);
              c.fillStyle = "#101020"; c.fillRect(-12, -3, 8, 2); c.fillRect(-9, -6, 2, 8);
              c.fillStyle = "#ff3fa4"; c.fillRect(7, -4, 4, 4); c.fillStyle = "#ffcf56"; c.fillRect(10, 0, 4, 4);
            } else if (p.sym === "👾") {
              A.spr(c, S.drone, -12, -12, 2, { k: "#12060c", m: p.col, w: "#ffffff" });
            } else {
              // dino plush
              c.fillStyle = "#0a1a10"; c.fillRect(-14, -8, 24, 18); c.fillRect(4, -18, 12, 14); c.fillRect(-18, -2, 6, 6);
              c.fillStyle = p.col; c.fillRect(-13, -7, 22, 16); c.fillRect(5, -17, 10, 12); c.fillRect(-17, -1, 5, 4);
              c.fillStyle = "#ffffff"; c.fillRect(10, -14, 3, 3);
              c.fillStyle = "#0a1a10"; c.fillRect(11, -13, 1, 2);
              c.fillStyle = "#f0e0a0"; for (var spk = 0; spk < 3; spk++) c.fillRect(-10 + spk * 6, -11, 3, 4);
              c.fillStyle = p.col; c.fillRect(-9, 9, 4, 6); c.fillRect(3, 9, 4, 6);
            }
            c.restore();
          }
          if (claw.held) { ctx.save(); drawPrize(ctx, { x: claw.x, y: claw.y + 22, sym: claw.held.sym, col: claw.held.col }, prizes.indexOf(claw.held)); ctx.restore(); }
          // Claw head and prongs
          var openAmt = claw.state === "aim" || claw.state === "open" ? 1 : 0.45;
          ctx.fillStyle = "#2a3a4a"; ctx.fillRect(claw.x - 10, claw.y - 8, 20, 12);
          ctx.fillStyle = "#6a8090"; ctx.fillRect(claw.x - 8, claw.y - 6, 16, 4);
          ctx.fillStyle = "#ffcf56"; ctx.fillRect(claw.x - 2, claw.y - 4, 4, 3);
          ctx.strokeStyle = "#cfefff"; ctx.lineWidth = 3.5; ctx.lineCap = "round";
          var spread = 8 + openAmt * 12;
          ctx.beginPath(); ctx.moveTo(claw.x - spread, claw.y + 20); ctx.lineTo(claw.x - spread + 3, claw.y + 10); ctx.lineTo(claw.x - 6, claw.y + 3); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(claw.x + spread, claw.y + 20); ctx.lineTo(claw.x + spread - 3, claw.y + 10); ctx.lineTo(claw.x + 6, claw.y + 3); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(claw.x, claw.y + 22); ctx.lineTo(claw.x, claw.y + 4); ctx.stroke();
          // glass reflection
          ctx.fillStyle = "rgba(255,255,255,0.05)"; ctx.beginPath(); ctx.moveTo(W - 120, 10); ctx.lineTo(W - 60, 10); ctx.lineTo(W - 150, H - 10); ctx.lineTo(W - 210, H - 10); ctx.closePath(); ctx.fill();
        }
      };
    }
  });

  // ==================== 14. ALLEY ROLL (Skee-Ball Prize Machine) ====================
  registerGame({
    id: "skee-ball",
    title: "Alley Roll",
    floor: "prize",
    category: "sports",
    twoPlayer: false,
    icon: "🎳",
    color: "#ffb547",
    marquee: "linear-gradient(135deg,#ff9f1a,#ff3fa4)",
    controls: "lr-a",
    hint: "Left/Right: Aim · Hold Space/A for power, release to roll! 9 balls.",
    ticketRate: 0.14,
    create: function (opts) {
      var W = 480, H = 360;
      var aimX = W / 2, power = 0, charging = false, ballsLeft = 9, score = 0, over = false;
      var ball = null, popups = [];
      var holes = [
        { x: W / 2, y: 175, r: 44, pts: 10 },
        { x: W / 2, y: 140, r: 30, pts: 20 },
        { x: W / 2, y: 108, r: 22, pts: 30 },
        { x: W / 2, y: 78, r: 17, pts: 50 },
        { x: 162, y: 72, r: 16, pts: 100 },
        { x: W - 162, y: 72, r: 16, pts: 100 }
      ];

      function launch(p) {
        ball = { x: aimX, y: H - 36, vx: (aimX - W / 2) * 0.012, vy: -(4.2 + p * 5.8), z: 0 };
        SFX.jump();
      }

      return {
        width: W, height: H,
        onPointer: function (nx, ny, type) {
          if (over || ball) return;
          aimX = Math.max(145, Math.min(W - 145, nx * W));
          if (type === "down") { charging = true; power = 0.25; }
          if (type === "up" && charging) { charging = false; launch(power); power = 0; }
        },
        update: function (inp) {
          if (over) return;
          if (!ball) {
            if (inp.left) aimX -= 3.8; if (inp.right) aimX += 3.8;
            aimX = Math.max(145, Math.min(W - 145, aimX));
            if (inp.a) { charging = true; power = Math.min(1, power + 0.025); }
            else if (charging) { charging = false; launch(power); power = 0; }
          } else {
            ball.x += ball.vx; ball.y += ball.vy; ball.vy *= 0.975;
            if (ball.x < 132 || ball.x > W - 132) ball.vx *= -0.7;
            if (ball.vy > -0.65 || ball.y < 52) {
              // Score closest hole
              var earned = 10;
              for (var i = holes.length - 1; i >= 0; i--) {
                if (Math.hypot(ball.x - holes[i].x, ball.y - holes[i].y) <= holes[i].r + 8) {
                  earned = holes[i].pts; break;
                }
              }
              score += earned; SFX.power();
              popups.push({ x: ball.x, y: ball.y, text: "+" + earned, life: 36 });
              ball = null;
              ballsLeft--;
              if (ballsLeft <= 0) { over = true; SFX.win(); opts.onGameOver(score, "9 Balls Complete!"); return; }
            }
          }
          popups.forEach(function (p) { p.y -= 0.7; p.life--; });
          popups = popups.filter(function (p) { return p.life > 0; });
          opts.onHud({ score: score, extra: "Balls: " + ballsLeft });
        },
        draw: function (ctx) {
          var A = window.EV_ARCADE_ART;
          // arcade wall
          A.vgrad(ctx, 0, 0, W, H, [[0, "#2a1040"], [1, "#140a24"]]);
          for (var sx = 0; sx < W; sx += 24) { ctx.fillStyle = "rgba(255,63,164,0.06)"; ctx.fillRect(sx, 0, 12, H); }
          // side score panels
          ctx.fillStyle = "#0a0614"; ctx.fillRect(14, 30, 96, 50); ctx.fillRect(W - 110, 30, 96, 50);
          ctx.strokeStyle = "#ff3fa4"; ctx.lineWidth = 2; ctx.strokeRect(14, 30, 96, 50); ctx.strokeRect(W - 110, 30, 96, 50);
          ctx.fillStyle = "#ffcf56"; ctx.font = "bold 11px monospace"; ctx.textAlign = "center";
          ctx.fillText("ALLEY", 62, 50); ctx.fillText("ROLL", 62, 66);
          ctx.fillText("HIGH", W - 62, 50); ctx.fillStyle = "#38f2b0"; ctx.fillText(String(score), W - 62, 68);
          // lane with wood planks and perspective
          ctx.fillStyle = "#3a2212"; ctx.fillRect(120, 22, W - 240, H - 22);
          for (var py = 28; py < H; py += 14) { ctx.fillStyle = ((py / 14) % 2) ? "#6a4426" : "#5c3a21"; ctx.fillRect(126, py, W - 252, 14); }
          ctx.fillStyle = "rgba(255,220,160,0.08)"; for (var pl = 150; pl < W - 130; pl += 38) ctx.fillRect(pl, 28, 2, H - 28);
          // gutters
          ctx.fillStyle = "#2a1a10"; ctx.fillRect(126, 28, 10, H - 28); ctx.fillRect(W - 136, 28, 10, H - 28);
          ctx.strokeStyle = "#ffb547"; ctx.lineWidth = 4; ctx.strokeRect(126, 28, W - 252, H - 28);
          // ramp lip
          ctx.fillStyle = "#8a5a32"; ctx.fillRect(136, 196, W - 272, 10);
          ctx.fillStyle = "#b07a48"; ctx.fillRect(136, 196, W - 272, 3);
          // Holes
          holes.forEach(function (h) {
            ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.beginPath(); ctx.arc(h.x + 2, h.y + 3, h.r + 5, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = h.pts >= 100 ? "#ff3fa4" : "#ffcf56"; ctx.beginPath(); ctx.arc(h.x, h.y, h.r + 5, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#f4e6c8"; ctx.beginPath(); ctx.arc(h.x, h.y, h.r + 2, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
            ctx.fillStyle = h.pts >= 100 ? "#3d1130" : "#140a1c"; ctx.fill();
            ctx.fillStyle = "rgba(255,255,255,0.12)"; ctx.beginPath(); ctx.arc(h.x, h.y - h.r * 0.4, h.r * 0.7, Math.PI, 0); ctx.fill();
            ctx.fillStyle = "#fff"; ctx.font = "bold 11px monospace"; ctx.textAlign = "center";
            ctx.fillText(String(h.pts), h.x, h.y + 4);
          });
          // Power bar
          ctx.fillStyle = "#0a0614"; ctx.fillRect(26, 98, 26, 184);
          ctx.fillStyle = "#26183b"; ctx.fillRect(28, 100, 22, 180);
          var pcol = power > 0.8 ? "#ff4757" : power > 0.5 ? "#ffcf56" : "#38f2b0";
          ctx.fillStyle = pcol; ctx.fillRect(28, 280 - power * 180, 22, power * 180);
          ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1;
          for (var tk = 0; tk <= 4; tk++) { ctx.beginPath(); ctx.moveTo(28, 100 + tk * 45); ctx.lineTo(34, 100 + tk * 45); ctx.stroke(); }
          ctx.fillStyle = "#cbbbe6"; ctx.font = "bold 9px monospace"; ctx.fillText("POWER", 39, 294);
          // Ball or aim indicator
          var bx = ball ? ball.x : aimX, by = ball ? ball.y : H - 34;
          var scaleB = ball && ball.y < 200 ? 0.8 : 1;
          ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.beginPath(); ctx.ellipse(bx + 3, by + 4, 12 * scaleB, 10 * scaleB, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#b8860b"; ctx.beginPath(); ctx.arc(bx, by, 12 * scaleB, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#ffcf56"; ctx.beginPath(); ctx.arc(bx - 1, by - 1, 10 * scaleB, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#8a5a00"; ctx.fillRect(bx - 5, by - 2, 3, 3); ctx.fillRect(bx + 2, by - 2, 3, 3); ctx.fillRect(bx - 1, by + 3, 3, 3);
          ctx.fillStyle = "#fff6c0"; ctx.fillRect(bx - 6, by - 7, 3, 3);
          if (!ball) { ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.setLineDash([4, 6]); ctx.beginPath(); ctx.moveTo(aimX, H - 50); ctx.lineTo(aimX, 210); ctx.stroke(); ctx.setLineDash([]); }
          popups.forEach(function (p) {
            ctx.fillStyle = "#000"; ctx.font = "bold 16px monospace"; ctx.textAlign = "center"; ctx.fillText(p.text, p.x + 1, p.y + 1);
            ctx.fillStyle = "#38f2b0"; ctx.fillText(p.text, p.x, p.y);
          });
        }
      };
    }
  });

  // ==================== 15. HOOP SHOT (Basketball Prize Machine) ====================
  registerGame({
    id: "basketball",
    title: "Hoop Shot",
    floor: "prize",
    category: "sports",
    twoPlayer: false,
    icon: "🏀",
    color: "#ff7f32",
    marquee: "linear-gradient(135deg,#ff6a00,#ffb547)",
    controls: "lr-a",
    hint: "Left/Right: Aim · Space/A (or tap screen): Shoot! Chain swishes for 2x fire bonus.",
    ticketRate: 0.14,
    create: function (opts) {
      var W = 480, H = 360;
      var hoopX = W / 2, hoopDir = 1.6, aimX = W / 2;
      var score = 0, streak = 0, timer = 40 * 60, over = false, cd = 0;
      var balls = [], popups = [];

      function shoot() {
        if (cd > 0 || over) return;
        cd = 18; SFX.jump();
        balls.push({ x: aimX, y: H - 36, vx: (aimX - W / 2) * 0.015, vy: -13.2, scored: false });
      }

      return {
        width: W, height: H,
        onPointer: function (nx, ny, type) {
          aimX = Math.max(80, Math.min(W - 80, nx * W));
          if (type === "down") shoot();
        },
        update: function (inp) {
          if (over) return;
          timer--;
          if (timer <= 0) { over = true; SFX.win(); opts.onGameOver(score, "Buzzer!"); return; }
          if (cd > 0) cd--;
          if (inp.left) aimX -= 5; if (inp.right) aimX += 5;
          aimX = Math.max(80, Math.min(W - 80, aimX));
          if (inp.a) shoot();

          hoopX += hoopDir * (timer < 15 * 60 ? 1.55 : 1);
          if (hoopX < 95 || hoopX > W - 95) hoopDir *= -1;

          for (var i = balls.length - 1; i >= 0; i--) {
            var b = balls[i];
            b.x += b.vx; b.y += b.vy; b.vy += 0.36;
            if (!b.scored && b.vy > 0 && Math.abs(b.y - 108) < 14 && Math.abs(b.x - hoopX) < 30) {
              b.scored = true;
              streak++;
              var pts = streak >= 3 ? 60 : 30;
              score += pts; SFX.power();
              popups.push({ x: hoopX, y: 92, text: streak >= 3 ? "🔥 +" + pts : "+" + pts, life: 30 });
            }
            if (b.y > H + 20) {
              if (!b.scored) streak = 0;
              balls.splice(i, 1);
            }
          }
          popups.forEach(function (p) { p.y -= 0.8; p.life--; });
          popups = popups.filter(function (p) { return p.life > 0; });
          opts.onHud({ score: score, extra: Math.ceil(timer / 60) + "s · Streak " + streak });
        },
        draw: function (ctx) {
          var A = window.EV_ARCADE_ART;
          var t = performance.now() / 1000;
          // arena wall with crowd
          A.vgrad(ctx, 0, 0, W, 250, [[0, "#1a1030"], [1, "#2e1a44"]]);
          for (var row = 0; row < 4; row++) {
            for (var cI = 0; cI < 32; cI++) {
              var cxp = cI * 15 + (row % 2) * 7, cyp = 120 + row * 22;
              var bob = Math.round(Math.sin(t * 3 + cI + row) * 1.5);
              ctx.fillStyle = ["#4a3468", "#5a3a6a", "#3a3a6a", "#6a3a5a", "#3a5a6a"][(cI + row) % 5];
              ctx.fillRect(cxp, cyp + 6 + bob, 11, 16);
              ctx.fillStyle = ["#c98a62", "#f1b98a", "#8a5a3a", "#e0b090"][(cI * 3 + row) % 4];
              ctx.fillRect(cxp + 2, cyp + bob, 7, 7);
            }
          }
          // banner
          ctx.fillStyle = "#ff6a00"; ctx.fillRect(0, 206, W, 18);
          ctx.fillStyle = "#fff"; ctx.font = "bold 11px monospace"; ctx.textAlign = "center";
          for (var bn = 0; bn < 5; bn++) ctx.fillText("★ HOOP SHOT ★", 50 + bn * 95, 219);
          // padded wall
          ctx.fillStyle = "#1d3a6a"; ctx.fillRect(0, 224, W, 26);
          // court floor
          A.vgrad(ctx, 0, 250, W, H - 250, [[0, "#c98a4a"], [1, "#a86a32"]]);
          ctx.fillStyle = "rgba(255,255,255,0.25)";
          for (var pk = 250; pk < H; pk += 12) ctx.fillRect(0, pk, W, 1);
          ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(W / 2 - 90, 250); ctx.lineTo(W / 2 - 150, H); ctx.moveTo(W / 2 + 90, 250); ctx.lineTo(W / 2 + 150, H); ctx.stroke();

          // support pole
          ctx.fillStyle = "#3a3a48"; ctx.fillRect(hoopX - 4, 20, 8, 26);
          // Backboard
          ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.fillRect(hoopX - 46, 46, 96, 56);
          ctx.fillStyle = "#f4f8fc"; ctx.fillRect(hoopX - 48, 44, 96, 56);
          ctx.strokeStyle = "#c0c8d8"; ctx.lineWidth = 2; ctx.strokeRect(hoopX - 48, 44, 96, 56);
          ctx.strokeStyle = "#e8304a"; ctx.lineWidth = 3; ctx.strokeRect(hoopX - 20, 68, 40, 26);
          ctx.fillStyle = "rgba(255,255,255,0.6)"; ctx.fillRect(hoopX - 44, 48, 30, 3);
          // rim
          ctx.fillStyle = "#c8501a"; ctx.fillRect(hoopX - 30, 102, 60, 5);
          ctx.fillStyle = "#ff7f32"; ctx.fillRect(hoopX - 30, 101, 60, 3);
          // net
          ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 1;
          for (var n = 0; n <= 6; n++) {
            var x0 = hoopX - 28 + n * 9.3, x1 = hoopX - 18 + n * 6;
            ctx.beginPath(); ctx.moveTo(x0, 106); ctx.lineTo(x1, 134); ctx.stroke();
          }
          for (var ny = 112; ny < 134; ny += 7) { var in0 = (ny - 106) * 0.35; ctx.beginPath(); ctx.moveTo(hoopX - 28 + in0, ny); ctx.lineTo(hoopX + 28 - in0, ny); ctx.stroke(); }

          function basketBall(x, y, r, alpha) {
            ctx.globalAlpha = alpha || 1;
            ctx.fillStyle = "#c8501a"; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#ff8a3a"; ctx.beginPath(); ctx.arc(x - 1, y - 1, r - 2, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = "#2b1206"; ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r); ctx.stroke();
            ctx.beginPath(); ctx.arc(x - r * 1.1, y, r * 0.8, -0.9, 0.9); ctx.stroke();
            ctx.beginPath(); ctx.arc(x + r * 1.1, y, r * 0.8, Math.PI - 0.9, Math.PI + 0.9); ctx.stroke();
            ctx.fillStyle = "rgba(255,255,255,0.45)"; ctx.fillRect(x - r * 0.5, y - r * 0.6, 3, 2);
            ctx.globalAlpha = 1;
          }
          // Aim marker
          ctx.strokeStyle = "rgba(255,200,120,0.8)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(aimX, H - 22, 18, 6, 0, 0, Math.PI * 2); ctx.stroke();
          basketBall(aimX, H - 30, 14, 0.75);
          balls.forEach(function (b) { basketBall(b.x, b.y, 13, 1); });
          // streak fire
          if (streak >= 3) { ctx.fillStyle = "#ffcf56"; ctx.font = "bold 14px monospace"; ctx.textAlign = "left"; ctx.fillText("🔥 ON FIRE x" + streak, 12, 30); }
          popups.forEach(function (p) {
            ctx.fillStyle = "#000"; ctx.font = "bold 16px monospace"; ctx.textAlign = "center"; ctx.fillText(p.text, p.x + 1, p.y + 1);
            ctx.fillStyle = "#ffcf56"; ctx.fillText(p.text, p.x, p.y);
          });
        }
      };
    }
  });

  // ==================== 16. PINBALL FLUX (Prize Shop Unlockable Bonus Game!) ====================
  registerGame({
    id: "pinball-flux",
    title: "Pinball Flux",
    floor: "bonus",
    category: "action",
    twoPlayer: false,
    icon: "\u26a1",
    color: "#ffcf56",
    marquee: "linear-gradient(135deg,#ffd000,#ff0099)",
    controls: "lr-a",
    hint: "Left/Right or Z/X: Flippers \u00b7 Tap the left or right half of the table to flip \u00b7 Ball launches automatically",
    ticketRate: 0.08,
    unlockable: true,
    create: function (opts) {
      var W = 480, H = 360;
      var rng = mulberry32(opts.seed);
      var balls = 3, score = 0, over = false, tick = 0;
      var bumpers = [
        { x: 185, y: 110, r: 22, lit: 0, pts: 100 },
        { x: 295, y: 110, r: 22, lit: 0, pts: 100 },
        { x: 240, y: 175, r: 24, lit: 0, pts: 150 }
      ];
      // Flipper geometry: pivot and length
      var FL = { px: 132, py: 306, len: 92 };
      var FR = { px: 348, py: 306, len: 92 };
      var leftAng = 0.22, rightAng = Math.PI - 0.22; // resting angles
      var leftUpAng = -0.48, rightUpAng = Math.PI + 0.48;
      var lang = leftAng, rang = rightAng;
      var touchL = {}, touchR = {};
      var plunger = 0, launching = true, launchTimer = 50;
      var ball = { x: 356, y: 300, vx: 0, vy: 0, r: 8 };
      var stillT = 0, lastX = ball.x, lastY = ball.y;
      var msg = "", msgT = 0;

      function serve() {
        launching = true; launchTimer = 55; plunger = 0;
        ball = { x: 356, y: 292, vx: 0, vy: 0, r: 8 };
        stillT = 0;
      }
      function launch() {
        launching = false;
        ball.vx = -1.2 - rng() * 0.8;
        ball.vy = -11.5 - rng() * 1.5;
        SFX.jump();
      }
      function segDist(px, py, x1, y1, x2, y2) {
        var vx = x2 - x1, vy = y2 - y1;
        var t = ((px - x1) * vx + (py - y1) * vy) / (vx * vx + vy * vy);
        t = Math.max(0, Math.min(1, t));
        var cx = x1 + vx * t, cy = y1 + vy * t;
        return { d: Math.hypot(px - cx, py - cy), cx: cx, cy: cy, t: t };
      }
      function flipperHit(F, ang, prevAng, up) {
        var x2 = F.px + Math.cos(ang) * F.len, y2 = F.py + Math.sin(ang) * F.len;
        var h = segDist(ball.x, ball.y, F.px, F.py, x2, y2);
        if (h.d < ball.r + 6) {
          var nx = (ball.x - h.cx) / (h.d || 1), ny = (ball.y - h.cy) / (h.d || 1);
          if (h.d < 0.01) { nx = 0; ny = -1; }
          ball.x = h.cx + nx * (ball.r + 6.5);
          ball.y = h.cy + ny * (ball.r + 6.5);
          var vn = ball.vx * nx + ball.vy * ny;
          if (vn < 0) { ball.vx -= 1.6 * vn * nx; ball.vy -= 1.6 * vn * ny; }
          if (up && Math.abs(ang - prevAng) > 0.001) {
            var swing = Math.min(1, h.t + 0.25);
            ball.vy = -7.5 - 4.5 * swing;
            ball.vx += (F === FL ? 1 : -1) * (1.2 + 2.2 * swing);
            SFX.jump();
          } else if (ball.vy > 0 && ball.vy < 1.2) {
            ball.vy *= 0.5;
          }
        }
      }

      return {
        width: W, height: H,
        onPointer: function (nx, ny, type, pid) {
          pid = pid === undefined ? 0 : pid;
          if (type === "down") {
            if (nx < 0.5) touchL[pid] = true; else touchR[pid] = true;
          } else if (type === "up") {
            delete touchL[pid]; delete touchR[pid];
          }
        },
        update: function (inp) {
          if (over) return;
          tick++;
          var tl = false, tr = false;
          Object.keys(touchL).forEach(function () { tl = true; });
          Object.keys(touchR).forEach(function () { tr = true; });
          var leftUp = !!inp.left || !!inp.a || tl;
          var rightUp = !!inp.right || !!inp.b || tr;
          var pl = lang, pr = rang;
          lang += ((leftUp ? leftUpAng : leftAng) - lang) * 0.55;
          rang += ((rightUp ? rightUpAng : rightAng) - rang) * 0.55;

          if (launching) {
            plunger = Math.min(1, plunger + 0.04);
            ball.x = 356; ball.y = 292 + plunger * 10;
            launchTimer--;
            if (launchTimer <= 0 || inp.a || inp.b || tl || tr) launch();
            opts.onHud({ score: score, extra: "Balls: " + balls });
            return;
          }

          // physics substeps for stable flipper collisions
          for (var step = 0; step < 2; step++) {
            ball.vy += 0.095;
            ball.x += ball.vx * 0.5; ball.y += ball.vy * 0.5;
            if (ball.x < 108 + ball.r) { ball.x = 108 + ball.r; ball.vx = Math.abs(ball.vx) * 0.85; }
            if (ball.x > 372 - ball.r) { ball.x = 372 - ball.r; ball.vx = -Math.abs(ball.vx) * 0.85; }
            if (ball.y < 24 + ball.r) { ball.y = 24 + ball.r; ball.vy = Math.abs(ball.vy) * 0.85; }
            // side guides funnel the ball toward the flippers
            if (ball.y > 236 && ball.y < 306) {
              var gl = 112 + (ball.y - 236) * (22 / 70);
              var gr = W - 112 - (ball.y - 236) * (22 / 70);
              if (ball.x < gl + ball.r && ball.x > 108) { ball.x = gl + ball.r; if (ball.vx < 0) ball.vx = Math.abs(ball.vx) * 0.6 + 0.8; }
              if (ball.x > gr - ball.r && ball.x < 372) { ball.x = gr - ball.r; if (ball.vx > 0) ball.vx = -Math.abs(ball.vx) * 0.6 - 0.8; }
            }
            bumpers.forEach(function (bm) {
              var dx = ball.x - bm.x, dy = ball.y - bm.y, d = Math.hypot(dx, dy);
              if (d < bm.r + ball.r && d > 0.01) {
                ball.x = bm.x + dx / d * (bm.r + ball.r + 0.5);
                ball.y = bm.y + dy / d * (bm.r + ball.r + 0.5);
                ball.vx = (dx / d) * 6.4; ball.vy = (dy / d) * 6.4;
                if (step === 0 && bm.lit <= 0) { score += bm.pts; }
                bm.lit = 14; if (step === 0) SFX.coin();
              }
            });
            flipperHit(FL, lang, pl, leftUp);
            flipperHit(FR, rang, pr, rightUp);
          }
          bumpers.forEach(function (bm) { if (bm.lit > 0) bm.lit--; });

          // Stuck detection: nudge, then relaunch if still stuck.
          if (Math.hypot(ball.x - lastX, ball.y - lastY) < 1.2) stillT++; else stillT = 0;
          lastX = ball.x; lastY = ball.y;
          if (stillT === 120) {
            ball.vy = -6.5; ball.vx = (ball.x < 240 ? 2.5 : -2.5);
            msg = "Nudge!"; msgT = 50;
          } else if (stillT > 240) {
            serve(); msg = "Ball reset"; msgT = 60;
          }
          if (msgT > 0) msgT--;

          if (ball.y > H + 15) {
            balls--; SFX.hit();
            if (balls <= 0) { over = true; SFX.over(); opts.onGameOver(score, "Pinball Complete!"); return; }
            serve();
          }
          opts.onHud({ score: score, extra: "Balls: " + balls });
        },
        draw: function (ctx) {
          var A = window.EV_ARCADE_ART;
          A.vgrad(ctx, 0, 0, W, H, [[0, "#1a0a30"], [1, "#0a0518"]]);
          for (var i = 0; i < 24; i++) { ctx.fillStyle = "rgba(255,207,86,0.35)"; ctx.fillRect(Math.floor(A.hash(i) * 90), Math.floor(A.hash(i + 9) * H), 2, 2); ctx.fillRect(W - 90 + Math.floor(A.hash(i + 3) * 90), Math.floor(A.hash(i + 5) * H), 2, 2); }
          ctx.fillStyle = "#ff3fa4"; ctx.font = "bold 12px monospace"; ctx.textAlign = "center";
          ctx.save(); ctx.translate(48, H / 2); ctx.rotate(-Math.PI / 2); ctx.fillText("FLUX", 0, 0); ctx.restore();
          ctx.save(); ctx.translate(W - 48, H / 2); ctx.rotate(Math.PI / 2); ctx.fillText("PINBALL", 0, 0); ctx.restore();
          var pg = ctx.createLinearGradient(0, 0, 0, H);
          pg.addColorStop(0, "#2a1450"); pg.addColorStop(1, "#160a30");
          ctx.fillStyle = pg; ctx.fillRect(98, 12, W - 196, H - 16);
          for (var sI = 0; sI < 18; sI++) { ctx.fillStyle = "rgba(255,255,255,0.25)"; ctx.fillRect(106 + Math.floor(A.hash(sI + 40) * (W - 212)), 20 + Math.floor(A.hash(sI + 80) * (H - 40)), 2, 2); }
          ctx.strokeStyle = "rgba(255,207,86,0.25)"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(150, 40); ctx.lineTo(170, 70); ctx.lineTo(158, 74); ctx.lineTo(180, 110); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(330, 40); ctx.lineTo(310, 70); ctx.lineTo(322, 74); ctx.lineTo(300, 110); ctx.stroke();
          // guides
          ctx.strokeStyle = "rgba(43,232,255,0.6)"; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(112, 236); ctx.lineTo(134, 306); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(W - 112, 236); ctx.lineTo(W - 134, 306); ctx.stroke();
          ctx.strokeStyle = "#ffcf56"; ctx.lineWidth = 3; ctx.strokeRect(98, 12, W - 196, H - 16);
          ctx.strokeStyle = "#ff3fa4"; ctx.lineWidth = 1; ctx.strokeRect(102, 16, W - 204, H - 24);
          // plunger lane
          ctx.strokeStyle = "rgba(255,255,255,0.25)"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(344, 250); ctx.lineTo(344, 340); ctx.stroke();
          ctx.fillStyle = "#c9ced6"; ctx.fillRect(350, 318 + plunger * 8, 12, 8);
          ctx.fillStyle = "#ff3fa4"; ctx.fillRect(353, 326 + plunger * 8, 6, 18);

          bumpers.forEach(function (bm) {
            A.glow(ctx, bm.x, bm.y, bm.r * 2, bm.lit > 0 ? "rgba(255,255,255,0.7)" : "rgba(255,63,164,0.45)");
            ctx.fillStyle = "rgba(0,0,0,0.4)"; ctx.beginPath(); ctx.arc(bm.x + 3, bm.y + 4, bm.r, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#8a1a50"; ctx.beginPath(); ctx.arc(bm.x, bm.y, bm.r, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = bm.lit > 0 ? "#ffffff" : "#ff3fa4"; ctx.beginPath(); ctx.arc(bm.x, bm.y - 2, bm.r - 3, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = "#2be8ff"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(bm.x, bm.y - 2, bm.r - 7, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = bm.lit > 0 ? "#ff3fa4" : "#fff6c0"; ctx.beginPath(); ctx.arc(bm.x, bm.y - 2, 6, 0, Math.PI * 2); ctx.fill();
          });
          function flipper(F, ang, col) {
            var x2 = F.px + Math.cos(ang) * F.len, y2 = F.py + Math.sin(ang) * F.len;
            ctx.strokeStyle = "#0a3a4a"; ctx.lineWidth = 13; ctx.lineCap = "round";
            ctx.beginPath(); ctx.moveTo(F.px, F.py + 2); ctx.lineTo(x2, y2 + 2); ctx.stroke();
            ctx.strokeStyle = col; ctx.lineWidth = 9;
            ctx.beginPath(); ctx.moveTo(F.px, F.py); ctx.lineTo(x2, y2); ctx.stroke();
            ctx.strokeStyle = "rgba(255,255,255,0.6)"; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(F.px, F.py - 2); ctx.lineTo(x2, y2 - 2); ctx.stroke();
            ctx.fillStyle = "#ff3fa4"; ctx.beginPath(); ctx.arc(F.px, F.py, 6, 0, Math.PI * 2); ctx.fill();
          }
          var lActive = Math.abs(lang - leftUpAng) < 0.25, rActive = Math.abs(rang - rightUpAng) < 0.25;
          flipper(FL, lang, lActive ? "#fff27a" : "#2be8ff");
          flipper(FR, rang, rActive ? "#fff27a" : "#2be8ff");
          // side hints
          ctx.font = "bold 13px monospace"; ctx.textAlign = "center";
          ctx.fillStyle = lActive ? "#fff27a" : "rgba(155,238,255,0.85)";
          ctx.fillText("\u25c0 LEFT", 52, 330);
          ctx.fillStyle = rActive ? "#fff27a" : "rgba(155,238,255,0.85)";
          ctx.fillText("RIGHT \u25b6", W - 50, 330);
          if (launching) {
            ctx.fillStyle = "#fff6c0"; ctx.font = "bold 14px monospace";
            ctx.fillText("LAUNCH", 240, 60);
          }
          if (msgT > 0) {
            ctx.fillStyle = "#fff27a"; ctx.font = "bold 16px monospace";
            ctx.fillText(msg, 240, 250);
          }
          if (!launching || true) {
            A.glow(ctx, ball.x, ball.y, 16, "rgba(200,240,255,0.5)");
            ctx.fillStyle = "#8aa0b8"; ctx.beginPath(); ctx.arc(ball.x, ball.y, 9, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#e2f8ff"; ctx.beginPath(); ctx.arc(ball.x - 1, ball.y - 1, 7.5, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#ffffff"; ctx.fillRect(ball.x - 4, ball.y - 5, 3, 3);
          }
        }
      };
    }
  });
})();
