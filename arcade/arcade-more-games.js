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
          ctx.fillStyle = "#090418"; ctx.fillRect(0, 0, W, H);
          // Lanes
          for (var l = 0; l < 4; l++) {
            ctx.fillStyle = laneFlash[l] > 0 ? "rgba(255,255,255,0.16)" : "rgba(255,255,255,0.04)";
            ctx.fillRect(LANE_X[l] - 32, 0, 64, H);
            ctx.strokeStyle = LANE_COLS[l];
            ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.arc(LANE_X[l], HIT_Y, 22, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = LANE_COLS[l];
            ctx.font = "bold 20px sans-serif"; ctx.textAlign = "center";
            ctx.fillText(LANE_SYMS[l], LANE_X[l], HIT_Y + 7);
          }
          notes.forEach(function (n) {
            ctx.fillStyle = LANE_COLS[n.lane];
            ctx.beginPath(); ctx.arc(LANE_X[n.lane], n.y, 19, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#090418";
            ctx.font = "bold 18px sans-serif"; ctx.textAlign = "center";
            ctx.fillText(LANE_SYMS[n.lane], LANE_X[n.lane], n.y + 6);
          });
          feedbacks.forEach(function (f) {
            ctx.fillStyle = f.col; ctx.font = "bold 14px monospace"; ctx.textAlign = "center";
            ctx.fillText(f.text, f.x, f.y);
          });
          // Energy bar
          ctx.fillStyle = "#221638"; ctx.fillRect(16, 14, 140, 10);
          ctx.fillStyle = "#38f2b0"; ctx.fillRect(16, 14, 140 * Math.max(0, hp / 100), 10);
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
          ctx.fillStyle = "#11241e"; ctx.fillRect(0, 0, W, H);
          // Track oval
          ctx.strokeStyle = "#312945"; ctx.lineWidth = 68;
          ctx.beginPath(); ctx.ellipse(CX, CY, RX, RY, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = "#ff3fa4"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(CX, CY, RX + 34, RY + 34, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath(); ctx.ellipse(CX, CY, RX - 34, RY - 34, 0, 0, Math.PI * 2); ctx.stroke();
          // Finish line
          ctx.fillStyle = "#fff"; ctx.fillRect(CX - 4, CY - RY - 34, 8, 68);
          // Boost pads
          pads.forEach(function (pa) {
            var px = CX + Math.cos(pa) * RX, py = CY + Math.sin(pa) * RY;
            ctx.fillStyle = "#38f2b0"; ctx.beginPath(); ctx.arc(px, py, 8, 0, Math.PI * 2); ctx.fill();
          });
          // Karts
          karts.forEach(function (k) {
            var x = CX + Math.cos(k.ang) * (RX + k.rOff);
            var y = CY + Math.sin(k.ang) * (RY + k.rOff * 0.85);
            ctx.save(); ctx.translate(x, y); ctx.rotate(k.ang + Math.PI / 2);
            ctx.fillStyle = k.col; ctx.fillRect(-7, -11, 14, 22);
            ctx.fillStyle = "#fff"; ctx.fillRect(-4, -8, 8, 5);
            ctx.restore();
          });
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
          ctx.fillStyle = "#0b0d1f"; ctx.fillRect(0, 0, W, H);
          ctx.strokeStyle = "rgba(43,232,255,0.12)";
          for (var x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
          for (var y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

          targets.forEach(function (t) {
            ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
            ctx.fillStyle = t.decoy ? "#3d0f1a" : (t.gold ? "#ffcf56" : "#ff4757");
            ctx.fill();
            ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.stroke();
            if (t.decoy) {
              ctx.fillStyle = "#ff4757"; ctx.font = "bold 20px sans-serif"; ctx.textAlign = "center";
              ctx.fillText("✕", t.x, t.y + 7);
            } else {
              ctx.beginPath(); ctx.arc(t.x, t.y, t.r * 0.45, 0, Math.PI * 2);
              ctx.fillStyle = "#fff"; ctx.fill();
            }
          });
          flashes.forEach(function (f) {
            ctx.strokeStyle = "#2be8ff"; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(f.x, f.y, 18 - f.life, 0, Math.PI * 2); ctx.stroke();
          });
          // Crosshair
          ctx.strokeStyle = "#38f2b0"; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.arc(cross.x, cross.y, 12, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(cross.x - 16, cross.y); ctx.lineTo(cross.x + 16, cross.y);
          ctx.moveTo(cross.x, cross.y - 16); ctx.lineTo(cross.x, cross.y + 16); ctx.stroke();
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
    hint: "1P: WASD or drag left half · 2P: Arrows or drag right half · First to 7 goals!",
    ticketRate: 0.14,
    create: function (opts) {
      var W = 480, H = 360;
      var twoP = !!opts.twoPlayer;
      var p1 = { x: 80, y: H / 2, r: 22, sc: 0 };
      var p2 = { x: W - 80, y: H / 2, r: 22, sc: 0 };
      var puck = { x: W / 2, y: H / 2, vx: 3.4, vy: 2.1, r: 12 };
      var over = false;

      function resetPuck(dir) {
        puck.x = W / 2; puck.y = H / 2; puck.vx = 3.2 * dir; puck.vy = (Math.random() - 0.5) * 3;
      }

      return {
        width: W, height: H,
        onPointer: function (nx, ny, type) {
          if (type !== "move" && type !== "down") return;
          var px = nx * W, py = ny * H;
          if (px < W / 2) { p1.x = Math.max(26, Math.min(W / 2 - 24, px)); p1.y = Math.max(26, Math.min(H - 26, py)); }
          else if (twoP) { p2.x = Math.max(W / 2 + 24, Math.min(W - 26, px)); p2.y = Math.max(26, Math.min(H - 26, py)); }
        },
        update: function (inp) {
          if (over) return;
          var sp = 5.2;
          if (inp.left) p1.x -= sp; if (inp.right) p1.x += sp;
          if (inp.up) p1.y -= sp; if (inp.down) p1.y += sp;
          p1.x = Math.max(26, Math.min(W / 2 - 24, p1.x));
          p1.y = Math.max(26, Math.min(H - 26, p1.y));

          if (twoP) {
            if (inp.p2Left) p2.x -= sp; if (inp.p2Right) p2.x += sp;
            if (inp.p2Up) p2.y -= sp; if (inp.p2Down) p2.y += sp;
          } else {
            var ty = puck.x > W * 0.42 ? puck.y : H / 2;
            p2.y += Math.max(-4.1, Math.min(4.1, ty - p2.y));
            p2.x += Math.max(-3.0, Math.min(3.0, (puck.x > W * 0.55 ? Math.min(W - 40, puck.x + 12) : W - 75) - p2.x));
          }
          p2.x = Math.max(W / 2 + 24, Math.min(W - 26, p2.x));
          p2.y = Math.max(26, Math.min(H - 26, p2.y));

          puck.x += puck.vx; puck.y += puck.vy;
          puck.vx *= 0.996; puck.vy *= 0.996;

          if (puck.y < puck.r + 6 || puck.y > H - puck.r - 6) { puck.vy *= -1; puck.y = Math.max(puck.r + 6, Math.min(H - puck.r - 6, puck.y)); SFX.coin(); }
          var inGoal = puck.y > H / 2 - 58 && puck.y < H / 2 + 58;
          if (puck.x < puck.r + 6) {
            if (inGoal) { p2.sc++; SFX.hit(); resetPuck(1); }
            else { puck.vx = Math.abs(puck.vx); SFX.coin(); }
          }
          if (puck.x > W - puck.r - 6) {
            if (inGoal) { p1.sc++; SFX.power(); resetPuck(-1); }
            else { puck.vx = -Math.abs(puck.vx); SFX.coin(); }
          }

          [p1, p2].forEach(function (m) {
            var dx = puck.x - m.x, dy = puck.y - m.y, d = Math.hypot(dx, dy);
            if (d < m.r + puck.r && d > 0.01) {
              var nx = dx / d, ny = dy / d;
              puck.x = m.x + nx * (m.r + puck.r + 1);
              puck.y = m.y + ny * (m.r + puck.r + 1);
              puck.vx = nx * 7.2; puck.vy = ny * 7.2;
              SFX.jump();
            }
          });

          if (p1.sc >= 7 || p2.sc >= 7) {
            over = true;
            if (p1.sc >= 7) SFX.win(); else SFX.over();
            opts.onGameOver(p1.sc * 120 + Math.max(0, (p1.sc - p2.sc) * 80), p1.sc >= 7 ? "Player 1 Wins!" : (twoP ? "Player 2 Wins!" : "CPU Wins!"));
            return;
          }
          opts.onHud({ score: p1.sc * 100, extra: "P1 " + p1.sc + " - " + p2.sc + (twoP ? " P2" : " CPU") });
        },
        draw: function (ctx) {
          ctx.fillStyle = "#0b1428"; ctx.fillRect(0, 0, W, H);
          ctx.strokeStyle = "#2be8ff"; ctx.lineWidth = 4; ctx.strokeRect(4, 4, W - 8, H - 8);
          ctx.strokeStyle = "rgba(255,63,164,0.45)"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke();
          ctx.beginPath(); ctx.arc(W / 2, H / 2, 48, 0, Math.PI * 2); ctx.stroke();
          // Goals
          ctx.fillStyle = "#ff3fa4"; ctx.fillRect(0, H / 2 - 58, 6, 116); ctx.fillRect(W - 6, H / 2 - 58, 6, 116);
          // Mallets
          ctx.fillStyle = "#2be8ff"; ctx.beginPath(); ctx.arc(p1.x, p1.y, p1.r, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#ff3fa4"; ctx.beginPath(); ctx.arc(p2.x, p2.y, p2.r, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#ffcf56"; ctx.beginPath(); ctx.arc(puck.x, puck.y, puck.r, 0, Math.PI * 2); ctx.fill();
        }
      };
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
          ctx.fillStyle = "#140b28"; ctx.fillRect(0, 0, W, H);
          // Glass frame & chute
          ctx.fillStyle = "#22153d"; ctx.fillRect(16, 220, 88, 128);
          ctx.strokeStyle = "#ffb547"; ctx.lineWidth = 3; ctx.strokeRect(16, 220, 88, 128);
          ctx.fillStyle = "#ffe2a8"; ctx.font = "bold 12px monospace"; ctx.textAlign = "center"; ctx.fillText("PRIZE", 60, 275); ctx.fillText("CHUTE", 60, 292);
          ctx.fillStyle = "#1d1233"; ctx.fillRect(108, 315, W - 122, 33);
          // Rail & cable
          ctx.fillStyle = "#4c3b73"; ctx.fillRect(20, 30, W - 40, 8);
          ctx.strokeStyle = "#cbd5e1"; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(claw.x, 34); ctx.lineTo(claw.x, claw.y); ctx.stroke();
          // Claw prongs
          ctx.strokeStyle = "#2be8ff"; ctx.lineWidth = 3.5;
          ctx.beginPath(); ctx.moveTo(claw.x - 16, claw.y + 18); ctx.lineTo(claw.x - 8, claw.y); ctx.lineTo(claw.x + 8, claw.y); ctx.lineTo(claw.x + 16, claw.y + 18); ctx.stroke();
          // Prizes
          ctx.font = "28px sans-serif"; ctx.textAlign = "center";
          prizes.forEach(function (p) {
            if (p.won) return;
            ctx.fillText(p.sym, p.x, p.y + 10);
          });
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
          ctx.fillStyle = "#180f29"; ctx.fillRect(0, 0, W, H);
          // Wood alley
          ctx.fillStyle = "#5c3a21"; ctx.fillRect(126, 28, W - 252, H - 28);
          ctx.strokeStyle = "#ffb547"; ctx.lineWidth = 4; ctx.strokeRect(126, 28, W - 252, H - 28);
          // Holes
          holes.forEach(function (h) {
            ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
            ctx.fillStyle = h.pts >= 100 ? "#3d1130" : "#1c1028"; ctx.fill();
            ctx.strokeStyle = h.pts >= 100 ? "#ff3fa4" : "#ffcf56"; ctx.lineWidth = 2.5; ctx.stroke();
            ctx.fillStyle = "#fff"; ctx.font = "bold 11px monospace"; ctx.textAlign = "center";
            ctx.fillText(String(h.pts), h.x, h.y + 4);
          });
          // Power bar
          ctx.fillStyle = "#26183b"; ctx.fillRect(28, 100, 22, 180);
          ctx.fillStyle = "#38f2b0"; ctx.fillRect(28, 280 - power * 180, 22, power * 180);
          // Ball or aim indicator
          var bx = ball ? ball.x : aimX, by = ball ? ball.y : H - 34;
          ctx.fillStyle = "#ffcf56"; ctx.beginPath(); ctx.arc(bx, by, 12, 0, Math.PI * 2); ctx.fill();
          popups.forEach(function (p) {
            ctx.fillStyle = "#38f2b0"; ctx.font = "bold 16px monospace"; ctx.textAlign = "center"; ctx.fillText(p.text, p.x, p.y);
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
        balls.push({ x: aimX, y: H - 36, vx: (aimX - W / 2) * 0.015, vy: -10.8, scored: false });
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
          ctx.fillStyle = "#160d24"; ctx.fillRect(0, 0, W, H);
          // Backboard & rim
          ctx.fillStyle = "#e2e8f0"; ctx.fillRect(hoopX - 48, 44, 96, 56);
          ctx.strokeStyle = "#ff4757"; ctx.lineWidth = 3; ctx.strokeRect(hoopX - 20, 68, 40, 26);
          ctx.strokeStyle = "#ff7f32"; ctx.lineWidth = 5;
          ctx.beginPath(); ctx.moveTo(hoopX - 30, 104); ctx.lineTo(hoopX + 30, 104); ctx.stroke();
          // Aim marker
          ctx.fillStyle = "rgba(255,127,50,0.45)";
          ctx.beginPath(); ctx.arc(aimX, H - 30, 14, 0, Math.PI * 2); ctx.fill();
          balls.forEach(function (b) {
            ctx.fillStyle = "#ff7f32"; ctx.beginPath(); ctx.arc(b.x, b.y, 13, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = "#2b1206"; ctx.lineWidth = 1.5; ctx.stroke();
          });
          popups.forEach(function (p) {
            ctx.fillStyle = "#ffcf56"; ctx.font = "bold 16px monospace"; ctx.textAlign = "center"; ctx.fillText(p.text, p.x, p.y);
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
    icon: "⚡",
    color: "#ffcf56",
    marquee: "linear-gradient(135deg,#ffd000,#ff0099)",
    controls: "lr-a",
    hint: "Left/Right: Flippers · Space/A: Launch Ball · Hit neon bumpers for massive jackpots!",
    ticketRate: 0.08,
    unlockable: true,
    create: function (opts) {
      var W = 480, H = 360;
      var rng = mulberry32(opts.seed);
      var ball = { x: 240, y: 120, vx: (rng() - 0.5) * 4, vy: -2 };
      var balls = 3, score = 0, over = false;
      var bumpers = [
        { x: 185, y: 110, r: 22, lit: 0, pts: 100 },
        { x: 295, y: 110, r: 22, lit: 0, pts: 100 },
        { x: 240, y: 175, r: 24, lit: 0, pts: 150 }
      ];

      return {
        width: W, height: H,
        update: function (inp) {
          if (over) return;
          ball.vy += 0.19;
          ball.x += ball.vx; ball.y += ball.vy;
          if (ball.x < 108) { ball.x = 108; ball.vx = Math.abs(ball.vx) * 0.9; }
          if (ball.x > W - 108) { ball.x = W - 108; ball.vx = -Math.abs(ball.vx) * 0.9; }
          if (ball.y < 24) { ball.y = 24; ball.vy = Math.abs(ball.vy) * 0.9; }

          bumpers.forEach(function (bm) {
            if (bm.lit > 0) bm.lit--;
            var dx = ball.x - bm.x, dy = ball.y - bm.y, d = Math.hypot(dx, dy);
            if (d < bm.r + 9 && d > 0.01) {
              ball.vx = (dx / d) * 6.8; ball.vy = (dy / d) * 6.8;
              bm.lit = 14; score += bm.pts; SFX.coin();
            }
          });

          // Flippers zone
          var leftUp = !!inp.left || !!inp.a;
          var rightUp = !!inp.right || !!inp.b;
          if (ball.y > 292 && ball.y < 322) {
            if (ball.x > 125 && ball.x < 234 && leftUp && ball.vy > 0) {
              ball.vy = -8.6; ball.vx = 2.4 + (ball.x - 180) * 0.06; SFX.jump();
            } else if (ball.x > 246 && ball.x < 355 && rightUp && ball.vy > 0) {
              ball.vy = -8.6; ball.vx = -2.4 + (ball.x - 300) * 0.06; SFX.jump();
            }
          }

          if (ball.y > H + 15) {
            balls--; SFX.hit();
            if (balls <= 0) { over = true; SFX.over(); opts.onGameOver(score, "Pinball Complete!"); return; }
            ball = { x: 240, y: 80, vx: (rng() - 0.5) * 4.5, vy: 1 };
          }
          opts.onHud({ score: score, extra: "Balls: " + balls });
        },
        draw: function (ctx) {
          ctx.fillStyle = "#0a0518"; ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = "#180f30"; ctx.fillRect(98, 12, W - 196, H - 16);
          ctx.strokeStyle = "#ffcf56"; ctx.lineWidth = 3; ctx.strokeRect(98, 12, W - 196, H - 16);
          bumpers.forEach(function (bm) {
            ctx.beginPath(); ctx.arc(bm.x, bm.y, bm.r, 0, Math.PI * 2);
            ctx.fillStyle = bm.lit > 0 ? "#fff" : "#ff3fa4"; ctx.fill();
            ctx.strokeStyle = "#2be8ff"; ctx.lineWidth = 3; ctx.stroke();
          });
          // Flippers
          ctx.strokeStyle = "#2be8ff"; ctx.lineWidth = 10; ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(132, 306); ctx.lineTo(222, 314); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(348, 306); ctx.lineTo(258, 314); ctx.stroke();
          // Ball
          ctx.fillStyle = "#e2f8ff"; ctx.beginPath(); ctx.arc(ball.x, ball.y, 9, 0, Math.PI * 2); ctx.fill();
        }
      };
    }
  });
})();
