/* EdgeVision Arcade — original pixel-art helpers (sprites, backdrops, cabinet previews). MIT. */
(function () {
  "use strict";

  // Draw a string-map sprite. "." or " " = transparent. flip mirrors horizontally.
  function spr(ctx, rows, x, y, s, pal, flip) {
    s = s || 1;
    x = Math.round(x); y = Math.round(y);
    for (var r = 0; r < rows.length; r++) {
      var row = rows[r];
      for (var c = 0; c < row.length; c++) {
        var ch = row.charAt(c);
        if (ch === "." || ch === " ") continue;
        var col = pal[ch];
        if (!col) continue;
        var cc = flip ? (row.length - 1 - c) : c;
        ctx.fillStyle = col;
        ctx.fillRect(x + cc * s, y + r * s, s, s);
      }
    }
  }
  function sprW(rows, s) { return rows[0].length * (s || 1); }
  function sprH(rows, s) { return rows.length * (s || 1); }

  function rect(ctx, x, y, w, h, col) { ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }

  function vgrad(ctx, x, y, w, h, stops) {
    var g = ctx.createLinearGradient(0, y, 0, y + h);
    stops.forEach(function (st) { g.addColorStop(st[0], st[1]); });
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  }

  // Deterministic pseudo random for static scenery
  function hash(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  function scanlines(ctx, W, H, alpha) {
    ctx.fillStyle = "rgba(0,0,0," + (alpha || 0.12) + ")";
    for (var y = 0; y < H; y += 3) ctx.fillRect(0, y, W, 1);
  }

  function glow(ctx, x, y, r, col) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col); g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }

  // ---------------- Sprite library ----------------
  var S = {};

  // Fighter (Turbo Brawl). 16 wide x 24 tall. Faces right.
  var FIGHTER_IDLE = [
    ".....kkkkkk.....",
    "....khhhhhhk....",
    "....khsssssk....",
    "....kssesssk....",
    "....kssssssk....",
    ".....kssssk.....",
    "......kssk......",
    "...kkttttttkk...",
    "..kgkttwwttkgk..",
    "..kgkttttttkgk..",
    "..kgkttbttbtk...",
    "..kkktttttttkk..",
    "...kkppppppkk...",
    "....kppkkppk....",
    "....kppk.kppk...",
    "....kppk.kppk...",
    "....kppk.kppk...",
    "....kppk.kppk...",
    "....kppk.kppk...",
    "...kkppk.kppkk..",
    "...kbbbk.kbbbk..",
    "..kbbbbk.kbbbbk.",
    "..kkkkkk.kkkkkk.",
    "................"
  ];
  var FIGHTER_PUNCH = [
    ".....kkkkkk.....",
    "....khhhhhhk....",
    "....khsssssk....",
    "....kssesssk....",
    "....kssssssk....",
    ".....kssssk.....",
    "......kssk......",
    "...kkttttttkkkkk",
    "..kgkttwwttggggk",
    "..kgkttttttkkkkk",
    "..kkkttbttbtk...",
    "....ktttttttkk..",
    "...kkppppppkk...",
    "....kppkkppk....",
    "...kppk..kppk...",
    "...kppk..kppk...",
    "..kppk....kppk..",
    "..kppk....kppk..",
    "..kppk....kppk..",
    ".kkppk....kppkk.",
    ".kbbbk....kbbbk.",
    "kbbbbk....kbbbbk",
    "kkkkkk....kkkkkk",
    "................"
  ];
  var FIGHTER_JUMP = [
    ".....kkkkkk.....",
    "....khhhhhhk....",
    "....khsssssk....",
    "....kssesssk....",
    "....kssssssk....",
    ".....kssssk.....",
    "..kk..kssk..kk..",
    "..kgkttttttkgk..",
    "..kgkttwwttkgk..",
    "...kkttttttkk...",
    "....kttbttbtk...",
    "....ktttttttk...",
    "...kkppppppkk...",
    "..kppkkkkkkppk..",
    "..kppk....kppk..",
    "..kbbk....kbbk..",
    "..kkkk....kkkk..",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................"
  ];
  var FIGHTER_HURT = [
    "................",
    "....kkkkkk......",
    "...khhhhhhk.....",
    "...khsssssk.....",
    "...ksseessk.....",
    "...kssssssk.....",
    "....kssssk......",
    "...kkttttttkk...",
    "..kgkttwwttkgk..",
    ".kgkkttttttkkgk.",
    ".kkk.ttbttbtkkk.",
    ".....kttttttk...",
    "....kkppppppkk..",
    "....kppkkppk....",
    "....kppk.kppk...",
    "....kppk.kppk...",
    "....kppk.kppk...",
    "....kppk.kppk...",
    "....kppk.kppk...",
    "...kkppk.kppkk..",
    "...kbbbk.kbbbk..",
    "..kbbbbk.kbbbbk.",
    "..kkkkkk.kkkkkk.",
    "................"
  ];
  S.fighter = { idle: FIGHTER_IDLE, punch: FIGHTER_PUNCH, jump: FIGHTER_JUMP, hurt: FIGHTER_HURT };
  S.fighterPal = function (main, trim, hair) {
    return { k: "#120a1c", h: hair, s: "#f1b98a", e: "#1a1020", t: main, w: trim, b: trim, g: "#e8453c", p: "#2d3358", };
  };

  // Platformer hero (Pixel Hopper) 12x16
  S.hopper = {
    idle: [
      "...kkkkkk...",
      "..krrrrrrk..",
      ".krrrrrrrrk.",
      ".kkkkkkkkkk.",
      "..kssssssk..",
      "..ksessesk..",
      "..kssssssk..",
      "...kssssk...",
      "..kbbbbbbk..",
      ".ksbbyybbsk.",
      ".ksbbbbbbsk.",
      "..kbbbbbbk..",
      "..kppkkppk..",
      "..kppk.kppk.",
      ".kkook.kookk",
      ".kkkkk.kkkkk"
    ],
    run: [
      "...kkkkkk...",
      "..krrrrrrk..",
      ".krrrrrrrrk.",
      ".kkkkkkkkkk.",
      "..kssssssk..",
      "..ksessesk..",
      "..kssssssk..",
      "...kssssk...",
      "..kbbbbbbk..",
      ".ksbbyybbsk.",
      "kksbbbbbbsk.",
      "..kbbbbbbk..",
      "..kppkkppk..",
      ".kppk..kppk.",
      "kkook...kook",
      "kkkk....kkkk"
    ],
    jump: [
      "...kkkkkk..k",
      "..krrrrrrksk",
      ".krrrrrrrrkk",
      ".kkkkkkkkkk.",
      "..kssssssk..",
      "..ksessesk..",
      "..kssssssk..",
      "k..kssssk...",
      "kskbbbbbbk..",
      ".kkbbyybbsk.",
      "..kbbbbbbsk.",
      "..kbbbbbbk..",
      "..kppkkppk..",
      ".kppk.kppk..",
      ".kook.kook..",
      ".kkkk.kkkk.."
    ]
  };
  S.hopperPal = { k: "#140c22", r: "#ff4757", s: "#f6c79a", e: "#1a1020", b: "#2f7bff", y: "#ffd84a", p: "#34406e", o: "#7a3b1e" };

  S.walkerBot = [
    "..kkkkkkkk..",
    ".krrrrrrrrk.",
    "krrwwrrwwrrk",
    "krrwkrrwkrrk",
    "krrrrrrrrrrk",
    ".krrkkkrrrk.",
    "..kkkkkkkk..",
    ".kk.k..k.kk.",
    "kk..k..k..kk"
  ];

  // Maze chomper bot (Neon Chomp) 14x14, with open/closed mouth facing right
  S.chompOpen = [
    ".....kkkk.....",
    "...kkyyyykk...",
    "..kyyyyyyyyk..",
    ".kyyyyyyyyykk.",
    ".kyykyyyyykk..",
    "kyyykyyyykk...",
    "kyyyyyykk.....",
    "kyyyyyyykk....",
    "kyyyyyyyyykk..",
    ".kyyyyyyyyykk.",
    ".kyyyyyyyyyyk.",
    "..kyyyyyyyyk..",
    "...kkyyyykk...",
    ".....kkkk....."
  ];
  S.chompShut = [
    ".....kkkk.....",
    "...kkyyyykk...",
    "..kyyyyyyyyk..",
    ".kyyyyyyyyyyk.",
    ".kyykyyyyyyyk.",
    "kyyykyyyyyyyk.",
    "kyyyyyyyyyyyk.",
    "kyyyyykkkkkkk.",
    "kyyyyyyyyyyyk.",
    ".kyyyyyyyyyyk.",
    ".kyyyyyyyyyyk.",
    "..kyyyyyyyyk..",
    "...kkyyyykk...",
    ".....kkkk....."
  ];
  S.drone = [
    "...kkkkkk...",
    "..kmmmmmmk..",
    ".kmmmmmmmmk.",
    "kmmwwmmwwmmk",
    "kmmwkmmwkmmk",
    "kmmmmmmmmmmk",
    "kmmkmkkmkmmk",
    ".kmmmmmmmmk.",
    "..kkkkkkkk..",
    "..k.kk.kk.k.",
    ".k..k...k..k"
  ];
  S.droneScared = [
    "...kkkkkk...",
    "..kbbbbbbk..",
    ".kbbbbbbbbk.",
    "kbbwwbbwwbbk",
    "kbbwkbbwkbbk",
    "kbbbbbbbbbbk",
    "kbwkbwwkbwkb",
    ".kbwbbbbwbk.",
    "..kkkkkkkk..",
    "..k.kk.kk.k.",
    ".k..k...k..k"
  ];

  // Ships
  S.viper = [
    "......kk......",
    ".....kwwk.....",
    ".....kwwk.....",
    "....kcwwck....",
    "....kcwwck....",
    "...kccwwcck...",
    "..kkccwwcckk..",
    ".kckcccwcckck.",
    "kccckcwwckccck",
    "kcrkccwwcckrck",
    "kcckccccccckck",
    ".kk.kccccck.kk",
    "....kfkkfk....",
    ".....f..f....."
  ];
  S.alienA = [
    "k..........k",
    "kk.kkkkkk.kk",
    ".kkmqqqqmkk.",
    "..kmqqqqmk..",
    ".kmmqwwqmmk.",
    "kmmmmmmmmmmk",
    "kmkmmmmmmkmk",
    ".k.kkkkkk.k.",
    "...k....k..."
  ];
  S.alienB = [
    "....kkkk....",
    "..kkmmmmkk..",
    ".kmmqqqqmmk.",
    "kmmqwqqwqmmk",
    "kmmmmmmmmmmk",
    ".kkmkmmkmkk.",
    "..k.k..k.k..",
    ".k........k."
  ];
  S.boss = [
    "k......kk......k",
    "kk.kkkkmmkkkk.kk",
    ".kkmmmmmmmmmmkk.",
    "..kmmqqqqqqmmk..",
    ".kmmqwqqqqwqmmk.",
    "kmmmmmmmmmmmmmmk",
    "kmqkmmmmmmmmkqmk",
    "kqkkmkmkmkmkkkqk",
    ".k..kkkkkkkk..k.",
    ".....k.kk.k....."
  ];
  S.driftShip = [
    ".......kk.......",
    "......kwwk......",
    "......kwwk......",
    ".....kcwwck.....",
    ".....kcwwck.....",
    "....kccwwcck....",
    "...kkccwwcckk...",
    "..kckcccccckck..",
    ".kcckccwwcckcck.",
    "kcckkcccccckkcck",
    "kkk..kffffk..kkk",
    "......ffff......"
  ];

  // Top-down cars (nose up) 14x22
  S.carTop = [
    "...kkkkkkkk...",
    "..kcccccccck..",
    ".kcckkkkkkkcck",
    ".kckwwwwwwkck.",
    ".kckwwwwwwkck.",
    ".kcckkkkkkkcck",
    "kkcccccccccckk",
    "kckcccccccckck",
    "kckccwwwwcckck",
    "kckccwwwwcckck",
    "kkcccccccccckk",
    ".kcccccccccck.",
    ".kcccccccccck.",
    ".kcckkkkkkkcck",
    ".kckwwwwwwkck.",
    ".kcckkkkkkkcck",
    "kkcccccccccckk",
    "kckcccccccckck",
    "kkcccccccccckk",
    ".kckkkkkkkkkck",
    ".krrk..krrk...",
    "..kk....kk...."
  ];

  // Kart top-down 12x16
  S.kart = [
    ".kk......kk.",
    "kbbk....kbbk",
    "kbbkkkkkkbbk",
    ".kkcccccckk.",
    "..kcwwwwck..",
    "..kcwwwwck..",
    ".kkcccccckk.",
    "kbbkccccckbb".slice(0, 12),
    "kbbkckkckbbk",
    "kbbkccccckbb".slice(0, 12),
    ".kkcccccckk.",
    "..kckkkkck..",
    ".kk......kk.",
    "kbbk....kbbk",
    "kbbk....kbbk",
    ".kk......kk."
  ];

  S.coin = [
    "..kkkk..",
    ".kyyyyk.",
    "kyywyyyk",
    "kywyyyyk",
    "kyyyyyyk",
    "kyyyyyok",
    ".kyyyok.",
    "..kkkk.."
  ];
  S.gem = [
    "...kkkk...",
    "..kwwcck..",
    ".kwccccck.",
    "kwccccccck",
    "kcccccccdk",
    ".kccccccdk",
    "..kccccdk.",
    "...kccdk..",
    "....kk...."
  ];
  S.teddy = [
    ".kk....kk.",
    "kbbk..kbbk",
    "kbmbkkbmbk",
    ".kbbbbbbk.",
    ".kbkbbkbk.",
    ".kbbmmbbk.",
    "..kbbbbk..",
    ".kkbbbbkk.",
    "kbbkbbkbbk",
    "kbbkbbkbbk",
    ".kkbbbbkk.",
    ".kbbkkbbk.",
    ".kkk..kkk."
  ];
  S.gift = [
    "....kk....",
    "..kkk.kkk.",
    ".kkkkkkkkk",
    "krrrkrrrrk",
    "kkkkkkkkkk",
    "krrrkrrrrk",
    "krrrkrrrrk",
    "krrrkrrrrk",
    "kkkkkkkkkk"
  ];
  S.star = [
    "....kk....",
    "...kyyk...",
    "kkkkkkkkkk",
    ".kyyyyyyk.",
    "..kyyyyk..",
    ".kyykkyyk.",
    ".kyk..kyk.",
    ".kk....kk."
  ];


  // ---------------- Cabinet screen previews (animated pixel-art attract scenes) ----------------
  function drawPreview(ctx, id, t, W, H) {
    W = W || 480; H = H || 360;
    var f = Math.floor(t * 10);
    ctx.imageSmoothingEnabled = false;
    function bg(c1, c2) { vgrad(ctx, 0, 0, W, H, [[0, c1], [1, c2]]); }
    function stars(n, col) { for (var i = 0; i < n; i++) { ctx.fillStyle = col || "#cfe6ff"; ctx.globalAlpha = 0.4 + 0.6 * ((f + i) % 5) / 5; ctx.fillRect(Math.floor(hash(i) * W), Math.floor((hash(i + 50) * H + t * 30) % H), 2, 2); } ctx.globalAlpha = 1; }
    switch (id) {
      case "star-viper": {
        bg("#04020c", "#160a30"); stars(40);
        glow(ctx, 380, 70, 60, "rgba(255,150,90,0.35)"); ctx.fillStyle = "#c9663a"; ctx.beginPath(); ctx.arc(380, 70, 26, 0, Math.PI * 2); ctx.fill();
        for (var i = 0; i < 8; i++) {
          var ex = 70 + (i % 4) * 110 + Math.sin(t * 1.5) * 20, ey = 60 + Math.floor(i / 4) * 50;
          spr(ctx, i % 2 ? S.alienA : S.alienB, ex, ey, 4, { k: "#06180f", m: i % 3 ? "#1f9a68" : "#d9821a", q: i % 3 ? "#5cf0b0" : "#ffc65a", w: "#fff" });
        }
        var sx = W / 2 + Math.sin(t * 1.2) * 120;
        spr(ctx, S.viper, sx - 28, 270, 4, { k: "#04121c", w: "#e8ffff", c: "#22b8e6", r: "#ff3f6e", f: "#ffb547" });
        ctx.fillStyle = "#e8ffff"; if (f % 6 < 4) ctx.fillRect(sx - 2, 200 - (f % 6) * 20, 4, 16);
        break;
      }
      case "meteor-drift": {
        bg("#03020a", "#0d0720"); stars(40);
        for (var r = 0; r < 4; r++) {
          var rx = 80 + r * 110 + Math.sin(t + r) * 20, ry = 90 + (r % 2) * 120 + Math.cos(t * 0.8 + r) * 16, rr = 26 + r * 6;
          ctx.fillStyle = "#4a3a36"; ctx.beginPath();
          for (var k = 0; k < 9; k++) { var a = k / 9 * Math.PI * 2 + t * 0.3; var d = rr * (0.8 + hash(k + r) * 0.3); if (k) ctx.lineTo(rx + Math.cos(a) * d, ry + Math.sin(a) * d); else ctx.moveTo(rx + Math.cos(a) * d, ry + Math.sin(a) * d); }
          ctx.closePath(); ctx.fill(); ctx.strokeStyle = "#c9a27a"; ctx.lineWidth = 3; ctx.stroke();
          ctx.fillStyle = "#2a2226"; ctx.beginPath(); ctx.arc(rx, ry, rr * 0.22, 0, Math.PI * 2); ctx.fill();
        }
        ctx.save(); ctx.translate(W / 2, 270); ctx.rotate(Math.sin(t) * 0.5);
        spr(ctx, S.driftShip, -32, -24, 4, { k: "#04121c", w: "#e8ffff", c: "#22b8e6", f: "#ffb547" });
        ctx.restore();
        break;
      }
      case "neon-chomp": {
        ctx.fillStyle = "#04030c"; ctx.fillRect(0, 0, W, H);
        var T = 40;
        for (var rr2 = 0; rr2 < 9; rr2++) for (var cc = 0; cc < 12; cc++) {
          var wall = rr2 === 0 || rr2 === 8 || cc === 0 || cc === 11 || (rr2 === 2 && cc > 1 && cc < 5) || (rr2 === 2 && cc > 6 && cc < 10) || (rr2 === 6 && cc > 1 && cc < 5) || (rr2 === 6 && cc > 6 && cc < 10) || ((rr2 === 4) && (cc === 3 || cc === 8));
          var x = cc * T, y = rr2 * T;
          if (wall) { ctx.fillStyle = "#141a52"; ctx.fillRect(x, y, T, T); ctx.fillStyle = "#222c7a"; ctx.fillRect(x + 5, y + 5, T - 10, T - 10); ctx.strokeStyle = "#4d63ff"; ctx.lineWidth = 3; ctx.strokeRect(x + 2, y + 2, T - 4, T - 4); }
          else if ((cc + rr2) % 1 === 0 && !(rr2 === 4 && cc > 4 && cc < 8)) { ctx.fillStyle = "#7cf7d4"; ctx.fillRect(x + 17, y + 17, 6, 6); }
        }
        var px = 80 + ((t * 70) % 300);
        spr(ctx, (f % 4) < 2 ? S.chompOpen : S.chompShut, px, 4 * T - 8, 4, { k: "#3a2a00", y: "#ffd84a" });
        spr(ctx, S.drone, px - 90, 4 * T - 4, 4, { k: "#12060c", m: "#ff3fa4", w: "#fff" });
        spr(ctx, S.drone, px - 150, 4 * T - 4, 4, { k: "#12060c", m: "#ffb547", w: "#fff" });
        break;
      }
      case "brick-breaker": {
        bg("#12062a", "#07030f");
        var cols = ["#ff3fa4", "#ffb547", "#38f2b0", "#2be8ff", "#a270ff"];
        for (var br = 0; br < 5; br++) for (var bc = 0; bc < 8; bc++) {
          if ((br * 8 + bc + Math.floor(t / 2)) % 11 === 0) continue;
          var bx = 24 + bc * 55, by = 30 + br * 26;
          ctx.fillStyle = cols[br]; ctx.fillRect(bx, by, 50, 20);
          ctx.fillStyle = "rgba(255,255,255,0.4)"; ctx.fillRect(bx + 2, by + 2, 46, 3);
        }
        var bxp = W / 2 + Math.sin(t * 1.7) * 150;
        ctx.fillStyle = "#1490c8"; ctx.fillRect(bxp - 50, 320, 100, 14); ctx.fillStyle = "#ff3fa4"; ctx.fillRect(bxp - 50, 320, 10, 14); ctx.fillRect(bxp + 40, 320, 10, 14);
        var byp = 200 + Math.abs(Math.sin(t * 2.2)) * 100;
        glow(ctx, bxp + 20, byp, 18, "rgba(255,255,255,0.5)");
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(bxp + 20, byp, 9, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case "turbo-brawl": {
        vgrad(ctx, 0, 0, W, 250, [[0, "#0a0626"], [1, "#5a1d5e"]]);
        ctx.fillStyle = "#ffe9b8"; ctx.beginPath(); ctx.arc(390, 60, 22, 0, Math.PI * 2); ctx.fill();
        for (var b2 = 0; b2 < 12; b2++) { var bh = 50 + hash(b2) * 80; ctx.fillStyle = "#1d1040"; ctx.fillRect(b2 * 42, 250 - bh, 34, bh); for (var wy = 250 - bh + 8; wy < 244; wy += 14) { ctx.fillStyle = "#ffcf6b"; ctx.fillRect(b2 * 42 + 6, wy, 5, 6); ctx.fillRect(b2 * 42 + 20, wy, 5, 6); } }
        ctx.fillStyle = "#0c0718"; ctx.fillRect(0, 230, W, 40);
        vgrad(ctx, 0, 270, W, 90, [[0, "#3a2050"], [1, "#1a0e2a"]]);
        ctx.fillStyle = "#ff3fa4"; ctx.fillRect(0, 270, W, 3);
        var punch = (f % 20) > 14;
        var p1 = { k: "#0a0814", h: "#2a1a10", s: "#f1b98a", e: "#1a1020", t: "#2364e0", w: "#e8f4ff", b: "#ffd23f", g: "#d8302a", p: "#e8e8f0" };
        var p2 = { k: "#0a0814", h: "#d8d0c0", s: "#c98a62", e: "#1a1020", t: "#d8264a", w: "#ffd23f", b: "#ffd23f", g: "#20202a", p: "#2a2a3a" };
        spr(ctx, punch ? S.fighter.punch : S.fighter.idle, 90, 180 + Math.round(Math.sin(t * 6)), 6, p1);
        spr(ctx, punch ? S.fighter.hurt : S.fighter.idle, 290, 180 + Math.round(Math.cos(t * 6)), 6, p2, true);
        if (punch) { ctx.fillStyle = "#fff6c0"; ctx.fillRect(250, 230, 14, 14); }
        break;
      }
      case "highway-rush": {
        var sc = (t * 160) % 48;
        for (var gy = -48 + sc; gy < H; gy += 48) { ctx.fillStyle = Math.floor((gy - t * 160) / 48) % 2 ? "#1f7a3a" : "#238a42"; ctx.fillRect(0, gy, 86, 48); ctx.fillRect(W - 86, gy, 86, 48); }
        ctx.fillStyle = "#34343f"; ctx.fillRect(92, 0, W - 184, H);
        for (var ry = -20 + (t * 160) % 20; ry < H; ry += 20) { ctx.fillStyle = Math.floor((ry - t * 160) / 20) % 2 === 0 ? "#e8304a" : "#f4f4f4"; ctx.fillRect(92, ry, 7, 20); ctx.fillRect(W - 99, ry, 7, 20); }
        ctx.fillStyle = "#f4f4f4"; for (var y = -40 + (t * 160) % 40; y < H; y += 40) { ctx.fillRect(166, y, 4, 22); ctx.fillRect(240, y, 4, 22); ctx.fillRect(314, y, 4, 22); }
        function car(x, y, col) {
          ctx.fillStyle = "#0a0a10"; ctx.fillRect(x - 19, y - 20, 5, 12); ctx.fillRect(x + 14, y - 20, 5, 12); ctx.fillRect(x - 19, y + 10, 5, 12); ctx.fillRect(x + 14, y + 10, 5, 12);
          ctx.fillStyle = "#0c0c14"; ctx.fillRect(x - 15, y - 26, 30, 52); ctx.fillStyle = col; ctx.fillRect(x - 13, y - 24, 26, 48);
          ctx.fillStyle = "#5fb8e8"; ctx.fillRect(x - 9, y - 9, 18, 6); ctx.fillStyle = col; ctx.fillRect(x - 9, y - 1, 18, 10);
          ctx.fillStyle = "#3f86b0"; ctx.fillRect(x - 8, y + 10, 16, 4);
          ctx.fillStyle = "#fff6b0"; ctx.fillRect(x - 12, y - 25, 6, 3); ctx.fillRect(x + 6, y - 25, 6, 3);
          ctx.fillStyle = "#ff2a3a"; ctx.fillRect(x - 12, y + 22, 6, 3); ctx.fillRect(x + 6, y + 22, 6, 3);
        }
        car(150, ((t * 90) % 460) - 50, "#ff4757");
        car(330, ((t * 70 + 200) % 460) - 50, "#a270ff");
        car(240 + Math.sin(t) * 60, 290, "#2be8ff");
        break;
      }
      case "pixel-hopper": {
        vgrad(ctx, 0, 0, W, H, [[0, "#2a1a6a"], [0.5, "#8a3a8a"], [1, "#ffd08a"]]);
        ctx.fillStyle = "#fff1b8"; ctx.beginPath(); ctx.arc(370, 90, 32, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#5a3a8a"; ctx.beginPath(); ctx.moveTo(20, 290); ctx.lineTo(130, 140); ctx.lineTo(240, 290); ctx.fill();
        ctx.beginPath(); ctx.moveTo(200, 290); ctx.lineTo(320, 160); ctx.lineTo(450, 290); ctx.fill();
        var off = (t * 60) % 200;
        [[0, 290, 220], [280, 240, 200], [520, 280, 200]].forEach(function (p) {
          var x = p[0] - off; if (x < -220) x += 600;
          ctx.fillStyle = "#6a3e22"; ctx.fillRect(x, p[1] + 6, p[2], H - p[1]);
          ctx.fillStyle = "#2f9a3a"; ctx.fillRect(x, p[1], p[2], 8); ctx.fillStyle = "#5ad05a"; ctx.fillRect(x, p[1], p[2], 3);
        });
        var jump = Math.abs(Math.sin(t * 2.5)) * 70;
        spr(ctx, jump > 10 ? S.hopper.jump : (f % 2 ? S.hopper.run : S.hopper.idle), 110, 290 - 32 - jump, 3, S.hopperPal);
        spr(ctx, S.walkerBot, 330 - off / 2, 240 - 20, 3, { k: "#1a0610", r: "#e0303a", w: "#fff6a0" });
        spr(ctx, S.coin, 230, 200 + Math.sin(t * 4) * 4, 3, { k: "#5a3a00", y: "#ffcf3a", w: "#fff4b0", o: "#c8901a" });
        break;
      }
      case "block-drop": {
        bg("#160a36", "#07041a");
        var SZ = 30, OX = 150, OY = 10;
        ctx.fillStyle = "#0c0720"; ctx.fillRect(OX, OY, 6 * SZ, 11 * SZ);
        ctx.strokeStyle = "#a270ff"; ctx.lineWidth = 3; ctx.strokeRect(OX, OY, 6 * SZ, 11 * SZ);
        var gc = ["", "#ff3fa4", "#2be8ff", "#38f2b0", "#ffcf56", "#a270ff"];
        function gem(c, r, v) { var x = OX + c * SZ + 2, y = OY + r * SZ + 2, s = SZ - 4; ctx.fillStyle = gc[v]; ctx.fillRect(x, y, s, s); ctx.fillStyle = "rgba(255,255,255,0.5)"; ctx.fillRect(x + 1, y + 1, s - 2, 3); ctx.fillRect(x + 1, y + 1, 3, s - 2); ctx.fillStyle = "#fff"; ctx.fillRect(x + 4, y + 4, 3, 3); }
        for (var r3 = 7; r3 < 11; r3++) for (var c3 = 0; c3 < 6; c3++) if ((r3 + c3) % 3 !== 0 || r3 > 8) gem(c3, r3, 1 + ((r3 * 2 + c3) % 5));
        var fall = Math.floor((t * 2) % 6);
        gem(3, fall, 2); gem(3, fall + 1, 4); gem(3, fall + 2, 1);
        break;
      }
      case "beat-pulse": {
        bg("#1a0636", "#0a0418");
        var LC = ["#ff3fa4", "#2be8ff", "#38f2b0", "#ffcf56"], LS = ["◀", "▼", "▲", "▶"];
        for (var l = 0; l < 4; l++) {
          var lx = 120 + l * 80;
          ctx.fillStyle = "rgba(255,255,255,0.05)"; ctx.fillRect(lx - 32, 0, 64, H);
          ctx.strokeStyle = LC[l]; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(lx, 296, 22, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = LC[l]; ctx.font = "bold 20px sans-serif"; ctx.textAlign = "center"; ctx.fillText(LS[l], lx, 303);
          for (var n = 0; n < 2; n++) {
            var ny = ((t * 140 + l * 70 + n * 180) % 380) - 20;
            ctx.fillStyle = LC[l]; ctx.beginPath(); ctx.arc(lx, ny, 19, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#090418"; ctx.fillText(LS[l], lx, ny + 6);
          }
        }
        break;
      }
      case "hyper-kart": {
        for (var yy = 0; yy < H; yy += 20) for (var xx = 0; xx < W; xx += 20) { ctx.fillStyle = ((xx + yy) / 20) % 2 ? "#1f7a3c" : "#238a44"; ctx.fillRect(xx, yy, 20, 20); }
        ctx.strokeStyle = "#d8d8e0"; ctx.lineWidth = 80; ctx.beginPath(); ctx.ellipse(240, 180, 185, 128, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.save(); ctx.setLineDash([10, 10]); ctx.strokeStyle = "#e8304a"; ctx.lineWidth = 80; ctx.beginPath(); ctx.ellipse(240, 180, 185, 128, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
        ctx.strokeStyle = "#3a3a48"; ctx.lineWidth = 68; ctx.beginPath(); ctx.ellipse(240, 180, 185, 128, 0, 0, Math.PI * 2); ctx.stroke();
        ["#2be8ff", "#ffcf56", "#ff3fa4"].forEach(function (col, ki) {
          var a = t * 0.9 + ki * 0.5;
          var x = 240 + Math.cos(a) * 185, y = 180 + Math.sin(a) * 128;
          ctx.save(); ctx.translate(x, y); ctx.rotate(a + Math.PI / 2); ctx.scale(1.5, 1.5);
          ctx.fillStyle = "#0a0a10"; ctx.fillRect(-11, -12, 4, 8); ctx.fillRect(7, -12, 4, 8); ctx.fillRect(-11, 5, 4, 8); ctx.fillRect(7, 5, 4, 8);
          ctx.fillStyle = col; ctx.fillRect(-7, -13, 14, 26);
          ctx.fillStyle = "#20202a"; ctx.fillRect(-5, -2, 10, 8);
          ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        });
        break;
      }
      case "laser-range": {
        bg("#1a1030", "#2a1840");
        for (var sxx = 0; sxx < W; sxx += 40) { ctx.fillStyle = (sxx / 40) % 2 ? "#2c1a48" : "#241540"; ctx.fillRect(sxx, 0, 40, H - 50); }
        ctx.fillStyle = "#6a4426"; ctx.fillRect(0, H - 50, W, 50);
        for (var tg = 0; tg < 3; tg++) {
          var tx = 100 + tg * 140, ty = 110 + (tg % 2) * 90 + Math.sin(t * 1.5 + tg) * 10;
          var rings = tg === 1 ? ["#b8860b", "#ffd84a", "#fff1a8", "#ffb020"] : ["#f4f4f4", "#e8304a", "#f4f4f4", "#e8304a"];
          for (var ri = 0; ri < 4; ri++) { ctx.fillStyle = rings[ri]; ctx.beginPath(); ctx.arc(tx, ty, 34 * (1 - ri * 0.24), 0, Math.PI * 2); ctx.fill(); }
        }
        var cx = 240 + Math.cos(t * 1.3) * 140, cy = 170 + Math.sin(t * 1.9) * 70;
        ctx.strokeStyle = "#38f2b0"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, 18, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx - 28, cy); ctx.lineTo(cx + 28, cy); ctx.moveTo(cx, cy - 28); ctx.lineTo(cx, cy + 28); ctx.stroke();
        break;
      }
      case "air-hockey": {
        bg("#d8f4ff", "#d0f0ff");
        ctx.strokeStyle = "#1b3a6a"; ctx.lineWidth = 8; ctx.strokeRect(4, 4, W - 8, H - 8);
        ctx.strokeStyle = "rgba(232,48,74,0.75)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(240, 8); ctx.lineTo(240, H - 8); ctx.stroke();
        ctx.strokeStyle = "rgba(40,90,200,0.7)"; ctx.beginPath(); ctx.arc(240, 180, 48, 0, Math.PI * 2); ctx.stroke();
        var pkx = 240 + Math.sin(t * 2.4) * 150, pky = 180 + Math.cos(t * 3.1) * 90;
        function mal(x, y, col, dark) { ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(x, y, 30, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 26, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(x, y, 13, 0, Math.PI * 2); ctx.fill(); }
        mal(80, 180 + Math.cos(t * 3.1) * 60, "#2bb8e8", "#0d5a80");
        mal(400, 180 - Math.cos(t * 3.1) * 60, "#ff3f7a", "#8a1238");
        ctx.fillStyle = "#1a1a22"; ctx.beginPath(); ctx.arc(pkx, pky, 14, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case "claw-machine": {
        bg("#2a1050", "#160a30");
        ctx.strokeStyle = "#ff3fa4"; ctx.lineWidth = 4; ctx.strokeRect(4, 4, W - 8, H - 8);
        ctx.fillStyle = "#6a5a8a"; ctx.fillRect(20, 30, W - 40, 8);
        var clx = 240 + Math.sin(t * 0.8) * 120;
        ctx.strokeStyle = "#cbd5e1"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(clx, 38); ctx.lineTo(clx, 110); ctx.stroke();
        ctx.strokeStyle = "#cfefff"; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(clx - 24, 140); ctx.lineTo(clx - 8, 110); ctx.lineTo(clx + 8, 110); ctx.lineTo(clx + 24, 140); ctx.stroke();
        spr(ctx, S.teddy, 120, 250, 6, { k: "#2a1608", b: "#c98a4a", m: "#f0d0a0" });
        spr(ctx, S.star, 230, 270, 6, { k: "#5a3a00", y: "#ffd84a" });
        spr(ctx, S.teddy, 330, 260, 6, { k: "#1a0a20", b: "#d86aa8", m: "#f0d0e0" });
        spr(ctx, S.gift, 60, 270, 5, { k: "#200810", r: "#ff4757" });
        break;
      }
      case "skee-ball": {
        bg("#2a1040", "#140a24");
        ctx.fillStyle = "#5c3a21"; ctx.fillRect(126, 28, W - 252, H - 28);
        ctx.strokeStyle = "#ffb547"; ctx.lineWidth = 4; ctx.strokeRect(126, 28, W - 252, H - 28);
        [[240, 80, 26, "100"], [190, 120, 22, "50"], [290, 120, 22, "40"], [240, 150, 20, "30"]].forEach(function (h) {
          ctx.fillStyle = "#ffcf56"; ctx.beginPath(); ctx.arc(h[0], h[1], h[2] + 5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#140a1c"; ctx.beginPath(); ctx.arc(h[0], h[1], h[2], 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#fff"; ctx.font = "bold 14px monospace"; ctx.textAlign = "center"; ctx.fillText(h[3], h[0], h[1] + 5);
        });
        var by = H - 30 - ((t * 120) % 260);
        ctx.fillStyle = "#ffcf56"; ctx.beginPath(); ctx.arc(240 + Math.sin(t) * 20, Math.max(80, by), 14, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case "basketball": {
        vgrad(ctx, 0, 0, W, 250, [[0, "#1a1030"], [1, "#2e1a44"]]);
        ctx.fillStyle = "#c98a4a"; ctx.fillRect(0, 250, W, 110);
        ctx.fillStyle = "#f4f8fc"; ctx.fillRect(192, 44, 96, 56);
        ctx.strokeStyle = "#e8304a"; ctx.lineWidth = 3; ctx.strokeRect(220, 68, 40, 26);
        ctx.fillStyle = "#ff7f32"; ctx.fillRect(210, 101, 60, 5);
        var ph = (t % 1.6) / 1.6;
        var bx2 = 240 + (ph - 0.5) * 0, byy = 320 - Math.sin(ph * Math.PI) * 250;
        ctx.fillStyle = "#ff8a3a"; ctx.beginPath(); ctx.arc(240, byy, 16, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#2b1206"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(224, byy); ctx.lineTo(256, byy); ctx.moveTo(240, byy - 16); ctx.lineTo(240, byy + 16); ctx.stroke();
        break;
      }
      case "pinball-flux": {
        bg("#1a0a30", "#0a0518");
        ctx.fillStyle = "#2a1450"; ctx.fillRect(98, 12, W - 196, H - 16);
        ctx.strokeStyle = "#ffcf56"; ctx.lineWidth = 3; ctx.strokeRect(98, 12, W - 196, H - 16);
        [[185, 110], [295, 110], [240, 175]].forEach(function (bm, bi) {
          var lit = (f + bi * 3) % 9 < 3;
          glow(ctx, bm[0], bm[1], 44, "rgba(255,63,164,0.45)");
          ctx.fillStyle = lit ? "#fff" : "#ff3fa4"; ctx.beginPath(); ctx.arc(bm[0], bm[1], 22, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#2be8ff"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(bm[0], bm[1], 15, 0, Math.PI * 2); ctx.stroke();
        });
        ctx.strokeStyle = "#2be8ff"; ctx.lineWidth = 10; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(132, 306); ctx.lineTo(222, 314); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(348, 306); ctx.lineTo(258, 314); ctx.stroke();
        ctx.fillStyle = "#e2f8ff"; ctx.beginPath(); ctx.arc(240 + Math.sin(t * 3) * 80, 230 + Math.cos(t * 4) * 40, 9, 0, Math.PI * 2); ctx.fill();
        break;
      }
      default:
        bg("#120a24", "#05030a");
    }
    scanlines(ctx, W, H, 0.1);
  }

  window.EV_ARCADE_ART = {
    spr: spr, sprW: sprW, sprH: sprH, rect: rect, vgrad: vgrad, hash: hash, scanlines: scanlines, glow: glow, S: S, drawPreview: drawPreview
  };
})();
