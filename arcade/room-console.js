/* EdgeVision room game systems: play the arcade games on the room TV through a decade-matched console.
   Loaded lazily together with the arcade files. Uses the shared arcade state for scores and tickets. */
(function () {
  "use strict";
  var A = window.EV_ARCADE;
  if (!A || window.EV_ROOM_CONSOLE) return;

  var CONSOLES = {
    "1950s": { name: "TV Arcade 58", desc: "1950s TV game console with paddle knobs", era: ["brick-breaker", "pinball-flux", "skee-ball"] },
    "60s":   { name: "Beam-O-Matic", desc: "1960s TV game box with two paddle knobs", era: ["brick-breaker", "pinball-flux", "skee-ball"] },
    "70s":   { name: "Walnut Rally Duo", desc: "1970s wood-grain paddle console", era: ["brick-breaker", "air-hockey", "pinball-flux", "basketball"] },
    "80s":   { name: "Cartridge Cruiser", desc: "1980s cartridge console with a wired joystick", era: ["star-viper", "meteor-drift", "neon-chomp", "brick-breaker"] },
    "90s":   { name: "TurboDeck 16", desc: "1990s 16-bit console with a wired pad", era: ["turbo-brawl", "highway-rush", "pixel-hopper", "block-drop"] },
    "00s":   { name: "DiscWave", desc: "2000s disc console with a wireless pad", era: ["beat-pulse", "hyper-kart", "laser-range", "air-hockey"] },
    "10s":   { name: "MotionSlate", desc: "2010s slim console with motion wand", era: ["beat-pulse", "hyper-kart", "laser-range", "claw-machine"] },
    "20s":   { name: "StreamBox Mini", desc: "2020s compact streaming console", era: ["hyper-kart", "beat-pulse", "block-drop", "basketball"] },
    "50s":   { name: "HoloCore", desc: "2050s hovering hologram console", era: ["laser-range", "star-viper", "meteor-drift", "beat-pulse"] },
    "2070s": { name: "Synapse Orb", desc: "2070s floating orb console", era: ["neon-chomp", "laser-range", "pinball-flux", "claw-machine"] }
  };

  var $ = function (id) { return document.getElementById(id); };
  var era = "90s";
  var active = false;       // console is on (picker or game showing on TV)
  var expanded = false;
  var gameId = null;
  var game = null, def = null, raf = null, buf = null;
  var phase = "pick";       // pick | ready | play | over
  var twoP = false;
  var lastResult = null;
  var inp = { left: false, right: false, up: false, down: false, a: false, b: false, p2Left: false, p2Right: false, p2Up: false, p2Down: false, p2A: false, p2B: false, r0: false, r1: false, r2: false, r3: false };
  function resetInput() { Object.keys(inp).forEach(function (k) { inp[k] = false; }); inp.pendingDir = null; }

  function host() { return window.EV_ROOM_HOST || {}; }
  function con() { return CONSOLES[era] || CONSOLES["90s"]; }

  // ---------- DOM ----------
  var layer, canvas, overlay, pad, pick;
  function buildDom() {
    if (layer) return;
    var sb = $("screenBox");
    layer = document.createElement("div");
    layer.id = "rcLayer";
    layer.className = "rc-layer";
    layer.hidden = true;
    layer.innerHTML =
      '<canvas id="rcCanvas" class="rc-canvas" width="480" height="360"></canvas>' +
      '<div id="rcOverlay" class="rc-overlay"></div>' +
      '<div class="rc-topbar"><span id="rcTitle" class="rc-title"></span><span id="rcScore" class="rc-score"></span>' +
      '<button type="button" id="rcReset" class="rc-mini" aria-label="Reset game">&#8635; Reset</button>' +
      '<button type="button" id="rcExpand" class="rc-mini" aria-label="Expand game">&#9974; Expand</button>' +
      '<button type="button" id="rcOff" class="rc-mini rc-off" aria-label="Turn off the game system">&#9211; Off</button></div>';
    sb.appendChild(layer);
    canvas = $("rcCanvas");
    overlay = $("rcOverlay");

    pad = document.createElement("div");
    pad.id = "rcPad";
    pad.className = "rc-pad";
    pad.hidden = true;
    pad.setAttribute("aria-label", "Game controller");
    var bar = $("roomControls");
    if (bar && bar.parentNode) bar.parentNode.insertBefore(pad, bar.nextSibling);
    else document.body.appendChild(pad);

    canvas.addEventListener("pointerdown", function (e) { fwd(e, "down"); });
    canvas.addEventListener("pointermove", function (e) { if (e.buttons > 0 || e.pointerType === "touch") fwd(e, "move"); });
    canvas.addEventListener("pointerup", function (e) { fwd(e, "up"); });
    canvas.addEventListener("pointercancel", function (e) { fwd(e, "up"); });
    $("rcExpand").addEventListener("click", function () { setExpanded(!expanded); });
    $("rcReset").addEventListener("click", function () { resetRun(); });
    $("rcOff").addEventListener("click", function () { turnOff(); });
  }

  // ---------- placement of the console object near the TV ----------
  var objBtn = null;
  function ensureObject() {
    if (objBtn) return objBtn;
    objBtn = document.createElement("button");
    objBtn.type = "button";
    objBtn.id = "roomConsole";
    objBtn.className = "room-console";
    objBtn.innerHTML = '<span class="rc-obj-art" aria-hidden="true"><i class="rc-o-body"></i><i class="rc-o-slot"></i><i class="rc-o-light"></i><i class="rc-o-pad"></i><i class="rc-o-wire"></i></span>';
    objBtn.addEventListener("click", function () { openPicker(); });
    $("stage").appendChild(objBtn);
    return objBtn;
  }
  var CONSOLE_ART = {
  "1950s": "<svg viewBox=\"0 0 200 120\" focusable=\"false\" aria-hidden=\"true\"><ellipse cx=\"99\" cy=\"109\" rx=\"94\" ry=\"7\" fill=\"#100a18\" opacity=\".35\"/><path d=\"M45 36L30 9M76 36L94 8\" stroke=\"#fff1c9\" stroke-width=\"4\" stroke-linecap=\"round\"/><circle cx=\"29\" cy=\"8\" r=\"5\" fill=\"#ffbf38\"/><circle cx=\"95\" cy=\"8\" r=\"5\" fill=\"#ffbf38\"/><path d=\"M26 37H119L139 68H7Z\" fill=\"#ffd17c\" stroke=\"#693b30\" stroke-width=\"3\" stroke-linejoin=\"round\"/><path d=\"M7 68H139V99Q139 104 132 104H14Q7 104 7 99Z\" fill=\"#f58d35\" stroke=\"#693b30\" stroke-width=\"3\" stroke-linejoin=\"round\"/><path d=\"M16 93H130\" stroke=\"#fff0bd\" stroke-width=\"5\"/><circle cx=\"22\" cy=\"79\" r=\"5\" fill=\"#8dff75\" stroke=\"#693b30\" stroke-width=\"2\"/><rect x=\"37\" y=\"72\" width=\"86\" height=\"15\" rx=\"4\" fill=\"#fff4d6\"/><circle cx=\"49\" cy=\"50\" r=\"6\" fill=\"#e94e57\"/><circle cx=\"70\" cy=\"50\" r=\"6\" fill=\"#35c9b5\"/><circle cx=\"91\" cy=\"50\" r=\"6\" fill=\"#fff4d6\"/><path d=\"M116 86 C137 116 130 116 148 92\" fill=\"none\" stroke=\"#fff0c5\" stroke-width=\"4\" stroke-linecap=\"round\"/><g transform=\"translate(140 10)\"><rect width=\"55\" height=\"43\" rx=\"8\" fill=\"#39c8bb\" stroke=\"#442b36\" stroke-width=\"3\"/><circle cx=\"27\" cy=\"22\" r=\"15\" fill=\"#fff4d6\" stroke=\"#442b36\" stroke-width=\"3\"/><path d=\"M27 22l7-9\" stroke=\"#442b36\" stroke-width=\"4\" stroke-linecap=\"round\"/></g><g transform=\"translate(140 61)\"><rect width=\"55\" height=\"43\" rx=\"8\" fill=\"#39c8bb\" stroke=\"#442b36\" stroke-width=\"3\"/><circle cx=\"27\" cy=\"22\" r=\"15\" fill=\"#fff4d6\" stroke=\"#442b36\" stroke-width=\"3\"/><path d=\"M27 22l7-9\" stroke=\"#442b36\" stroke-width=\"4\" stroke-linecap=\"round\"/></g></svg>",
  "60s": "<svg viewBox=\"0 0 200 120\" focusable=\"false\" aria-hidden=\"true\"><ellipse cx=\"99\" cy=\"109\" rx=\"94\" ry=\"7\" fill=\"#100a18\" opacity=\".35\"/><path d=\"M45 36L30 9M76 36L94 8\" stroke=\"#fff1c9\" stroke-width=\"4\" stroke-linecap=\"round\"/><circle cx=\"29\" cy=\"8\" r=\"5\" fill=\"#ffbf38\"/><circle cx=\"95\" cy=\"8\" r=\"5\" fill=\"#ffbf38\"/><path d=\"M26 37H119L139 68H7Z\" fill=\"#ffd17c\" stroke=\"#693b30\" stroke-width=\"3\" stroke-linejoin=\"round\"/><path d=\"M7 68H139V99Q139 104 132 104H14Q7 104 7 99Z\" fill=\"#f58d35\" stroke=\"#693b30\" stroke-width=\"3\" stroke-linejoin=\"round\"/><path d=\"M16 93H130\" stroke=\"#fff0bd\" stroke-width=\"5\"/><circle cx=\"22\" cy=\"79\" r=\"5\" fill=\"#8dff75\" stroke=\"#693b30\" stroke-width=\"2\"/><rect x=\"37\" y=\"72\" width=\"86\" height=\"15\" rx=\"4\" fill=\"#fff4d6\"/><circle cx=\"49\" cy=\"50\" r=\"6\" fill=\"#e94e57\"/><circle cx=\"70\" cy=\"50\" r=\"6\" fill=\"#35c9b5\"/><circle cx=\"91\" cy=\"50\" r=\"6\" fill=\"#fff4d6\"/><path d=\"M116 86 C137 116 130 116 148 92\" fill=\"none\" stroke=\"#fff0c5\" stroke-width=\"4\" stroke-linecap=\"round\"/><g transform=\"translate(140 10)\"><rect width=\"55\" height=\"43\" rx=\"8\" fill=\"#39c8bb\" stroke=\"#442b36\" stroke-width=\"3\"/><circle cx=\"27\" cy=\"22\" r=\"15\" fill=\"#fff4d6\" stroke=\"#442b36\" stroke-width=\"3\"/><path d=\"M27 22l7-9\" stroke=\"#442b36\" stroke-width=\"4\" stroke-linecap=\"round\"/></g><g transform=\"translate(140 61)\"><rect width=\"55\" height=\"43\" rx=\"8\" fill=\"#39c8bb\" stroke=\"#442b36\" stroke-width=\"3\"/><circle cx=\"27\" cy=\"22\" r=\"15\" fill=\"#fff4d6\" stroke=\"#442b36\" stroke-width=\"3\"/><path d=\"M27 22l7-9\" stroke=\"#442b36\" stroke-width=\"4\" stroke-linecap=\"round\"/></g></svg>",
  "70s": "<svg viewBox=\"0 0 200 120\" focusable=\"false\" aria-hidden=\"true\"><ellipse cx=\"99\" cy=\"109\" rx=\"94\" ry=\"7\" fill=\"#100a18\" opacity=\".35\"/><path d=\"M26 37H119L139 68H7Z\" fill=\"#ffc95c\" stroke=\"#62351f\" stroke-width=\"3\" stroke-linejoin=\"round\"/><path d=\"M7 68H139V99Q139 104 132 104H14Q7 104 7 99Z\" fill=\"#e78d35\" stroke=\"#62351f\" stroke-width=\"3\" stroke-linejoin=\"round\"/><path d=\"M16 93H130\" stroke=\"#ffe89c\" stroke-width=\"5\"/><circle cx=\"22\" cy=\"79\" r=\"5\" fill=\"#8dff75\" stroke=\"#62351f\" stroke-width=\"2\"/><path d=\"M32 75H132M12 84H132M12 100H132\" stroke=\"#a65322\" stroke-width=\"2.5\"/><path d=\"M44 45h18v14H44zM78 45h18v14H78z\" fill=\"#fff4d6\"/><path d=\"M111 43v18\" stroke=\"#ff553d\" stroke-width=\"7\"/><path d=\"M116 86 C137 116 130 116 148 92\" fill=\"none\" stroke=\"#fff0c5\" stroke-width=\"4\" stroke-linecap=\"round\"/><g transform=\"translate(140 10)\"><rect width=\"55\" height=\"43\" rx=\"8\" fill=\"#ff9b61\" stroke=\"#442b36\" stroke-width=\"3\"/><circle cx=\"27\" cy=\"22\" r=\"15\" fill=\"#fff4d6\" stroke=\"#442b36\" stroke-width=\"3\"/><path d=\"M27 22l7-9\" stroke=\"#442b36\" stroke-width=\"4\" stroke-linecap=\"round\"/></g><g transform=\"translate(140 61)\"><rect width=\"55\" height=\"43\" rx=\"8\" fill=\"#ff9b61\" stroke=\"#442b36\" stroke-width=\"3\"/><circle cx=\"27\" cy=\"22\" r=\"15\" fill=\"#fff4d6\" stroke=\"#442b36\" stroke-width=\"3\"/><path d=\"M27 22l7-9\" stroke=\"#442b36\" stroke-width=\"4\" stroke-linecap=\"round\"/></g></svg>",
  "80s": "<svg viewBox=\"0 0 200 120\" focusable=\"false\" aria-hidden=\"true\"><ellipse cx=\"99\" cy=\"109\" rx=\"94\" ry=\"7\" fill=\"#100a18\" opacity=\".35\"/><path d=\"M26 37H119L139 68H7Z\" fill=\"#ffe0a1\" stroke=\"#572d40\" stroke-width=\"3\" stroke-linejoin=\"round\"/><path d=\"M7 68H139V99Q139 104 132 104H14Q7 104 7 99Z\" fill=\"#f16a45\" stroke=\"#572d40\" stroke-width=\"3\" stroke-linejoin=\"round\"/><path d=\"M16 93H130\" stroke=\"#ffe5a5\" stroke-width=\"5\"/><circle cx=\"22\" cy=\"79\" r=\"5\" fill=\"#8dff75\" stroke=\"#572d40\" stroke-width=\"2\"/><path d=\"M12 71h32v17H12zM96 71h38v17H96z\" fill=\"#b94a36\"/><path d=\"M48 9H94V56H42V15Z\" fill=\"#fff3ce\" stroke=\"#3e2b42\" stroke-width=\"3\" stroke-linejoin=\"round\"/><rect x=\"51\" y=\"17\" width=\"35\" height=\"27\" rx=\"3\" fill=\"#4d8ff0\"/><path d=\"M68 21l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z\" fill=\"#fff9df\"/><path d=\"M36 52H103L108 59H31Z\" fill=\"#3e2b42\"/><path d=\"M116 86 C137 116 130 116 148 92\" fill=\"none\" stroke=\"#fff0c5\" stroke-width=\"4\" stroke-linecap=\"round\"/><g><path d=\"M166 76V40\" stroke=\"#fff2d2\" stroke-width=\"9\" stroke-linecap=\"round\"/><circle cx=\"166\" cy=\"32\" r=\"15\" fill=\"#ff405c\" stroke=\"#572d40\" stroke-width=\"3\"/><circle cx=\"161\" cy=\"27\" r=\"4\" fill=\"#ffd0d5\"/><path d=\"M137 77h45l14 23H130z\" fill=\"#28b8c4\" stroke=\"#263d50\" stroke-width=\"3\" stroke-linejoin=\"round\"/><circle cx=\"184\" cy=\"88\" r=\"6\" fill=\"#ffe04d\" stroke=\"#572d40\" stroke-width=\"2\"/></g></svg>",
  "90s": "<svg viewBox=\"0 0 200 120\" focusable=\"false\" aria-hidden=\"true\"><ellipse cx=\"99\" cy=\"109\" rx=\"94\" ry=\"7\" fill=\"#100a18\" opacity=\".35\"/><path d=\"M26 37H119L139 68H7Z\" fill=\"#eee4fa\" stroke=\"#443463\" stroke-width=\"3\" stroke-linejoin=\"round\"/><path d=\"M7 68H139V99Q139 104 132 104H14Q7 104 7 99Z\" fill=\"#a58be5\" stroke=\"#443463\" stroke-width=\"3\" stroke-linejoin=\"round\"/><path d=\"M16 93H130\" stroke=\"#fff4c9\" stroke-width=\"5\"/><circle cx=\"22\" cy=\"79\" r=\"5\" fill=\"#8dff75\" stroke=\"#443463\" stroke-width=\"2\"/><circle cx=\"55\" cy=\"79\" r=\"6\" fill=\"#e83d9c\"/><rect x=\"72\" y=\"74\" width=\"48\" height=\"10\" rx=\"3\" fill=\"#554478\"/><path d=\"M48 9H94V56H42V15Z\" fill=\"#fff4d8\" stroke=\"#3e2b42\" stroke-width=\"3\" stroke-linejoin=\"round\"/><rect x=\"51\" y=\"17\" width=\"35\" height=\"27\" rx=\"3\" fill=\"#ed5ca8\"/><path d=\"M68 21l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z\" fill=\"#fff9df\"/><path d=\"M36 52H103L108 59H31Z\" fill=\"#3e2b42\"/><path d=\"M116 86 C137 116 130 116 148 92\" fill=\"none\" stroke=\"#fff0c5\" stroke-width=\"4\" stroke-linecap=\"round\"/><g transform=\"translate(126 46)\"><path d=\"M16 8 Q36 0 55 8 Q66 12 71 34 Q76 53 64 55 Q56 55 49 43 L23 43 Q15 56 7 55 Q-4 52 2 32 Q6 13 16 8Z\" fill=\"#fff1cf\" stroke=\"#382747\" stroke-width=\"3\" stroke-linejoin=\"round\"/><path d=\"M17 12h8v9h9v8h-9v9h-8v-9H8v-8h9z\" fill=\"#382747\"/><circle cx=\"54\" cy=\"19\" r=\"5\" fill=\"#ffdf43\" stroke=\"#80501c\" stroke-width=\"1.5\"/><circle cx=\"46\" cy=\"28\" r=\"5\" fill=\"#ff568d\" stroke=\"#71304d\" stroke-width=\"1.5\"/><circle cx=\"60\" cy=\"32\" r=\"5\" fill=\"#35c9e8\" stroke=\"#245b79\" stroke-width=\"1.5\"/></g></svg>",
  "00s": "<svg viewBox=\"0 0 200 120\" focusable=\"false\" aria-hidden=\"true\"><ellipse cx=\"99\" cy=\"109\" rx=\"94\" ry=\"7\" fill=\"#100a18\" opacity=\".35\"/><path d=\"M26 37H119L139 68H7Z\" fill=\"#70c9ff\" stroke=\"#263e78\" stroke-width=\"3\" stroke-linejoin=\"round\"/><path d=\"M7 68H139V99Q139 104 132 104H14Q7 104 7 99Z\" fill=\"#377ee8\" stroke=\"#263e78\" stroke-width=\"3\" stroke-linejoin=\"round\"/><path d=\"M16 93H130\" stroke=\"#d9f6ff\" stroke-width=\"5\"/><circle cx=\"22\" cy=\"79\" r=\"5\" fill=\"#8dff75\" stroke=\"#263e78\" stroke-width=\"2\"/><ellipse cx=\"72\" cy=\"51\" rx=\"38\" ry=\"12\" fill=\"#d9f3ff\" stroke=\"#263e78\" stroke-width=\"3\"/><ellipse cx=\"72\" cy=\"51\" rx=\"10\" ry=\"4\" fill=\"#377ee8\"/><path d=\"M38 78h80\" stroke=\"#e9faff\" stroke-width=\"5\" stroke-linecap=\"round\"/><g transform=\"translate(126 46)\"><path d=\"M16 8 Q36 0 55 8 Q66 12 71 34 Q76 53 64 55 Q56 55 49 43 L23 43 Q15 56 7 55 Q-4 52 2 32 Q6 13 16 8Z\" fill=\"#70d4ff\" stroke=\"#382747\" stroke-width=\"3\" stroke-linejoin=\"round\"/><path d=\"M17 12h8v9h9v8h-9v9h-8v-9H8v-8h9z\" fill=\"#382747\"/><circle cx=\"54\" cy=\"19\" r=\"5\" fill=\"#ffdf43\" stroke=\"#80501c\" stroke-width=\"1.5\"/><circle cx=\"46\" cy=\"28\" r=\"5\" fill=\"#ff568d\" stroke=\"#71304d\" stroke-width=\"1.5\"/><circle cx=\"60\" cy=\"32\" r=\"5\" fill=\"#35c9e8\" stroke=\"#245b79\" stroke-width=\"1.5\"/></g></svg>",
  "10s": "<svg viewBox=\"0 0 200 120\" focusable=\"false\" aria-hidden=\"true\"><ellipse cx=\"99\" cy=\"109\" rx=\"94\" ry=\"7\" fill=\"#100a18\" opacity=\".35\"/><path d=\"M26 37H119L139 68H7Z\" fill=\"#75e5d5\" stroke=\"#205b68\" stroke-width=\"3\" stroke-linejoin=\"round\"/><path d=\"M7 68H139V99Q139 104 132 104H14Q7 104 7 99Z\" fill=\"#26b6b0\" stroke=\"#205b68\" stroke-width=\"3\" stroke-linejoin=\"round\"/><path d=\"M16 93H130\" stroke=\"#fff5d2\" stroke-width=\"5\"/><circle cx=\"22\" cy=\"79\" r=\"5\" fill=\"#8dff75\" stroke=\"#205b68\" stroke-width=\"2\"/><path d=\"M37 78h83\" stroke=\"#f4fffb\" stroke-width=\"5\" stroke-linecap=\"round\"/><g transform=\"rotate(17 165 55)\"><rect x=\"149\" y=\"8\" width=\"34\" height=\"96\" rx=\"14\" fill=\"#fff8e8\" stroke=\"#35465a\" stroke-width=\"3\"/><path d=\"M162 23h9v9h9v9h-9v9h-9v-9h-9v-9h9z\" fill=\"#35465a\"/><circle cx=\"166\" cy=\"65\" r=\"8\" fill=\"#ff8b63\" stroke=\"#35465a\" stroke-width=\"2\"/><path d=\"M160 88h12\" stroke=\"#26b6b0\" stroke-width=\"4\"/></g></svg>",
  "20s": "<svg viewBox=\"0 0 200 120\" focusable=\"false\" aria-hidden=\"true\"><ellipse cx=\"99\" cy=\"109\" rx=\"94\" ry=\"7\" fill=\"#100a18\" opacity=\".35\"/><path d=\"M26 37H119L139 68H7Z\" fill=\"#ff9bc4\" stroke=\"#602c61\" stroke-width=\"3\" stroke-linejoin=\"round\"/><path d=\"M7 68H139V99Q139 104 132 104H14Q7 104 7 99Z\" fill=\"#df4c95\" stroke=\"#602c61\" stroke-width=\"3\" stroke-linejoin=\"round\"/><path d=\"M16 93H130\" stroke=\"#fff0cc\" stroke-width=\"5\"/><circle cx=\"22\" cy=\"79\" r=\"5\" fill=\"#8dff75\" stroke=\"#602c61\" stroke-width=\"2\"/><path d=\"M35 72v29M119 72v29\" stroke=\"#fff3d5\" stroke-width=\"6\"/><path d=\"M53 79h47\" stroke=\"#49244f\" stroke-width=\"5\" stroke-linecap=\"round\"/><g transform=\"translate(126 43)\"><path d=\"M16 8 Q36 0 55 8 Q66 12 71 34 Q76 53 64 55 Q56 55 49 43 L23 43 Q15 56 7 55 Q-4 52 2 32 Q6 13 16 8Z\" fill=\"#fff6df\" stroke=\"#382747\" stroke-width=\"3\" stroke-linejoin=\"round\"/><path d=\"M17 12h8v9h9v8h-9v9h-8v-9H8v-8h9z\" fill=\"#382747\"/><circle cx=\"54\" cy=\"19\" r=\"5\" fill=\"#ffdf43\" stroke=\"#80501c\" stroke-width=\"1.5\"/><circle cx=\"46\" cy=\"28\" r=\"5\" fill=\"#ff568d\" stroke=\"#71304d\" stroke-width=\"1.5\"/><circle cx=\"60\" cy=\"32\" r=\"5\" fill=\"#35c9e8\" stroke=\"#245b79\" stroke-width=\"1.5\"/></g></svg>",
  "50s": "<svg viewBox=\"0 0 200 120\" focusable=\"false\" aria-hidden=\"true\"><ellipse cx=\"99\" cy=\"109\" rx=\"94\" ry=\"7\" fill=\"#100a18\" opacity=\".35\"/><path d=\"M35 89L94 15L163 89Z\" fill=\"#5de8ff\" opacity=\".32\"/><ellipse cx=\"99\" cy=\"94\" rx=\"61\" ry=\"15\" fill=\"#39d5ef\" stroke=\"#24577d\" stroke-width=\"3\"/><path d=\"M38 94v8q61 25 122 0v-8\" fill=\"#2589c5\" stroke=\"#24577d\" stroke-width=\"3\"/><g transform=\"translate(39 13) scale(1.65)\"><g transform=\"translate(0 0)\"><path d=\"M16 8 Q36 0 55 8 Q66 12 71 34 Q76 53 64 55 Q56 55 49 43 L23 43 Q15 56 7 55 Q-4 52 2 32 Q6 13 16 8Z\" fill=\"#9ff7ff\" stroke=\"#382747\" stroke-width=\"3\" stroke-linejoin=\"round\"/><path d=\"M17 12h8v9h9v8h-9v9h-8v-9H8v-8h9z\" fill=\"#382747\"/><circle cx=\"54\" cy=\"19\" r=\"5\" fill=\"#ffdf43\" stroke=\"#80501c\" stroke-width=\"1.5\"/><circle cx=\"46\" cy=\"28\" r=\"5\" fill=\"#ff568d\" stroke=\"#71304d\" stroke-width=\"1.5\"/><circle cx=\"60\" cy=\"32\" r=\"5\" fill=\"#35c9e8\" stroke=\"#245b79\" stroke-width=\"1.5\"/></g></g><path d=\"M22 37v18M13 46h18M177 20v18M168 29h18\" stroke=\"#fff0a0\" stroke-width=\"4\" stroke-linecap=\"round\"/></svg>",
  "2070s": "<svg viewBox=\"0 0 200 120\" focusable=\"false\" aria-hidden=\"true\"><ellipse cx=\"99\" cy=\"109\" rx=\"94\" ry=\"7\" fill=\"#100a18\" opacity=\".35\"/><ellipse cx=\"99\" cy=\"61\" rx=\"91\" ry=\"29\" transform=\"rotate(-15 99 61)\" fill=\"none\" stroke=\"#8cf4ff\" stroke-width=\"5\"/><circle cx=\"99\" cy=\"59\" r=\"52\" fill=\"#e77bf0\" stroke=\"#692e8e\" stroke-width=\"3\"/><path d=\"M62 40q12-24 37-25\" fill=\"none\" stroke=\"#ffd6ff\" stroke-width=\"7\" stroke-linecap=\"round\"/><g transform=\"translate(63 32)\"><path d=\"M16 8 Q36 0 55 8 Q66 12 71 34 Q76 53 64 55 Q56 55 49 43 L23 43 Q15 56 7 55 Q-4 52 2 32 Q6 13 16 8Z\" fill=\"#fff0d8\" stroke=\"#382747\" stroke-width=\"3\" stroke-linejoin=\"round\"/><path d=\"M17 12h8v9h9v8h-9v9h-8v-9H8v-8h9z\" fill=\"#382747\"/><circle cx=\"54\" cy=\"19\" r=\"5\" fill=\"#ffdf43\" stroke=\"#80501c\" stroke-width=\"1.5\"/><circle cx=\"46\" cy=\"28\" r=\"5\" fill=\"#ff568d\" stroke=\"#71304d\" stroke-width=\"1.5\"/><circle cx=\"60\" cy=\"32\" r=\"5\" fill=\"#35c9e8\" stroke=\"#245b79\" stroke-width=\"1.5\"/></g><path d=\"M12 79q47 20 100 1t78-42\" fill=\"none\" stroke=\"#ffe47b\" stroke-width=\"4\"/><circle cx=\"184\" cy=\"40\" r=\"7\" fill=\"#ffe47b\"/></svg>"
};
  function setEra(e) {
    era = CONSOLES[e] ? e : "90s";
    var b = ensureObject();
    b.className = "room-console rc-" + era + (active ? " on" : "");
    b.setAttribute("aria-label", con().name + ", " + con().desc + ". Play games on this TV");
    if (b.dataset.art !== era) {
      b.querySelector(".rc-obj-art").innerHTML = CONSOLE_ART[era];
      b.dataset.art = era;
    }
    if (pad) pad.className = "rc-pad rc-" + era + (expanded ? " is-expanded" : "");
    if (layer) layer.className = "rc-layer rc-" + era;
  }
  // Fixed position in the room, near but never over the TV.
  function place(info) {
    var b = ensureObject();
    if (!info) return;
    var W = info.imgW, H = info.imgH, s = info.screen;
    if (info.quad && info.quad.length) {
      var xs = info.quad.map(function (q) { return q[0]; }).concat([s.x, s.x + s.w]);
      var ys = info.quad.map(function (q) { return q[1]; }).concat([s.y, s.y + s.h]);
      var x0 = Math.min.apply(null, xs), y0 = Math.min.apply(null, ys);
      s = { x: x0, y: y0, w: Math.max.apply(null, xs) - x0, h: Math.max.apply(null, ys) - y0 };
    }
    var cw = Math.max(W * 0.125, Math.min(s.w * 0.70, W * 0.18));
    var ch = cw * 0.6;
    var gap = Math.max(12, W * 0.018);
    function hits(a, c) { return a.x < c.x + c.w && c.x < a.x + a.w && a.y < c.y + c.h && c.y < a.y + a.h; }
    var screen = { x: s.x - 4, y: s.y - 4, w: s.w + 8, h: s.h + 8 };
    var objs = info.objects || [];
    var cands = [
      { x: s.x + s.w / 2 - cw / 2, y: s.y + s.h + gap * 1.7 },
      { x: s.x + s.w - cw, y: s.y + s.h + gap * 1.7 },
      { x: s.x, y: s.y + s.h + gap * 1.7 },
      { x: s.x + s.w / 2 - cw / 2, y: s.y + s.h + gap },
      { x: s.x + s.w + gap * 1.5, y: s.y + s.h - ch },
      { x: s.x - cw - gap * 1.5, y: s.y + s.h - ch },
      { x: s.x + s.w + gap * 1.5, y: s.y + 10 },
      { x: s.x - cw - gap * 1.5, y: s.y + 10 },
      { x: s.x + s.w / 2 - cw / 2, y: s.y - ch - gap },
      { x: s.x + s.w + gap, y: s.y + s.h + gap },
      { x: s.x - cw - gap, y: s.y + s.h + gap }
    ];
    // The radio normally rests in the bottom-left corner of the whole room.
    var radioArea = { x: 0, y: H * 0.66, w: W * 0.24, h: H * 0.34 };
    var best = null, bestScore = -1e9;
    function consider(c, i) {
      var box = { x: c.x, y: c.y, w: cw, h: ch };
      if (c.x < 6 || c.y < 6 || c.x + cw > W - 6 || c.y + ch > H - 6 || hits(box, screen)) return;
      var score = -i * 3;
      if (hits(box, radioArea)) score -= 300;
      objs.forEach(function (o) { if (hits(box, o)) score -= 18; });
      if (score > bestScore) { bestScore = score; best = box; }
    }
    cands.forEach(consider);
    if (!best) {
      var fallback = [];
      for (var fx = 0; fx <= 10; fx++) for (var fy = 0; fy <= 10; fy++) {
        var c = { x: 6 + (W - cw - 12) * fx / 10, y: 6 + (H - ch - 12) * fy / 10 };
        c.d = Math.hypot(c.x + cw / 2 - (s.x + s.w / 2), c.y + ch / 2 - (s.y + s.h / 2));
        fallback.push(c);
      }
      fallback.sort(function (a, c) { return a.d - c.d; });
      fallback.slice(0, 121).forEach(function (c, i) { consider(c, i / 3); });
    }
    b.dataset.none = best ? "" : "1";
    if (!best) { layoutObject(info); return; }
    b.dataset.x = best.x; b.dataset.y = best.y; b.dataset.w = cw; b.dataset.h = ch;
    layoutObject(info);
  }
  function layoutObject(info) {
    var b = ensureObject();
    var stage = $("stage");
    var sw = stage.clientWidth, sh = stage.clientHeight;
    var W = (info && info.imgW) || 1280, H = (info && info.imgH) || 720;
    var x = Number(b.dataset.x || 40), y = Number(b.dataset.y || 560), w = Number(b.dataset.w || 150), h = Number(b.dataset.h || 90);
    var z = (info && info.z) || 1, tx = (info && info.tx) || 0, ty = (info && info.ty) || 0;
    var left = x / W * sw * z + tx, top = y / H * sh * z + ty;
    var bw = w / W * sw * z, bh = h / H * sh * z;
    b.style.left = left + "px";
    b.style.top = top + "px";
    b.style.width = bw + "px";
    b.style.height = bh + "px";
    var clipped = left < -2 || top < -2 || left + bw > sw + 2 || top + bh > sh + 2;
    var hide = b.dataset.none === "1" || (clipped && z > 1.01);
    var sb = $("screenBox");
    if (!hide && sb && !document.body.classList.contains("room-game-expanded")) {
      var a = b.getBoundingClientRect(), t = sb.getBoundingClientRect();
      if (a.width && t.width && a.left < t.right - 1 && a.right > t.left + 1 && a.top < t.bottom - 1 && a.bottom > t.top + 1) hide = true;
    }
    b.style.visibility = hide ? "hidden" : "";
    b.tabIndex = hide ? -1 : 0;
    if (hide) b.setAttribute("aria-hidden", "true"); else b.removeAttribute("aria-hidden");
  }

  // ---------- picker ----------
  // ---------- picker ----------
  function gameList() {
    var REG = A.registry();
    var ids = Object.keys(REG);
    var first = con().era.filter(function (id) { return ids.indexOf(id) >= 0; });
    return first.concat(ids.filter(function (id) { return first.indexOf(id) < 0; }));
  }
  function renderPicker() {
    var REG = A.registry();
    var st = A.shared();
    var first = con().era;
    var html = '<div class="rc-pick"><div class="rc-pick-head"><b>' + con().name + '</b><span>&#127915; ' + st.tickets + ' tickets</span></div>' +
      '<div class="rc-pick-grid">';
    gameList().forEach(function (id) {
      var g = REG[id];
      var best = st.highScores[id] || 0;
      html += '<button type="button" class="rc-pick-game' + (first.indexOf(id) >= 0 ? " era" : "") + '" data-game="' + id + '">' +
        '<span class="rc-pick-ico" aria-hidden="true">' + (g.icon || "&#127918;") + '</span><span class="rc-pick-name">' + g.title + '</span>' +
        (best ? '<small>Best ' + best + '</small>' : '') + '</button>';
    });
    html += '<button type="button" class="rc-pick-game" data-chess="1"><span class="rc-pick-ico" aria-hidden="true">&#9823;</span><span class="rc-pick-name">Chess</span></button>';
    html += '</div><p class="rc-pick-note">Games from this era are listed first.</p></div>';
    overlay.innerHTML = html;
    overlay.hidden = false;
    Array.prototype.forEach.call(overlay.querySelectorAll("[data-game]"), function (b) {
      b.addEventListener("click", function () { chooseGame(b.dataset.game); });
    });
    var chessPick = overlay.querySelector("[data-chess]");
    if (chessPick) chessPick.addEventListener("click", function () {
      if (window.EV_CHESS) window.EV_CHESS.open({ from: "room" });
    });
    $("rcTitle").textContent = con().name;
    $("rcScore").textContent = "";
    if (window.EV_READYMADE && window.EV_READYMADE.sync) window.EV_READYMADE.sync();
  }

  function openPicker() {
    buildDom();
    A.ensureState().then(function () {
      if (!active) {
        active = true;
        if (host().pauseTv) host().pauseTv();
        document.body.classList.add("room-console-on");
        if ($("radioPanel")) $("radioPanel").hidden = true;
      }
      stopGame();
      phase = "pick";
      layer.hidden = false;
      ensureObject().classList.add("on");
      drawIdle();
      renderPicker();
      buildPad(null);
      pad.hidden = false;
      // On phones the TV in the room can be small, so expand right away for comfortable play.
      // Start expanded so the picker and controls are easy to use; Shrink shows the game inside the room TV.
      setExpanded(true);
    });
  }

  function chooseGame(id) {
    var REG = A.registry();
    def = REG[id];
    if (!def) return;
    gameId = id;
    phase = "ready";
    twoP = false;
    $("rcTitle").textContent = def.title;
    $("rcScore").textContent = "";
    showReady();
    buildPad(def);
    drawIdle();
  }

  function showReady() {
    var st = A.shared();
    var best = st.highScores[def.id] || 0;
    var hint = A.isTouch() ? A.touchHint(def) : (def.hint || "");
    overlay.hidden = false;
    overlay.innerHTML = '<div class="rc-card"><b>' + (def.icon || "") + " " + def.title + '</b><small>' + hint + (best ? " &middot; Best " + best : "") + '</small>' +
      '<div class="rc-card-actions"><button type="button" class="rc-go" data-start="1">' + (def.twoPlayer ? "Play 1P" : "Start") + '</button>' +
      (def.twoPlayer ? '<button type="button" class="rc-alt" data-start="2">Play 2P</button>' : '') +
      '<button type="button" class="rc-alt" data-back="1">Games</button></div></div>';
    bindCard();
  }
  function bindCard() {
    Array.prototype.forEach.call(overlay.querySelectorAll("[data-start]"), function (b) {
      b.addEventListener("click", function () { startRun(b.dataset.start === "2"); });
    });
    var back = overlay.querySelector("[data-back]");
    if (back) back.addEventListener("click", function () { stopGame(); phase = "pick"; renderPicker(); buildPad(null); drawIdle(); });
  }

  // ---------- running a game ----------
  var runSeed = 1;
  function resetRun() {
    if (!def) return;
    if (phase !== "play" && phase !== "over" && phase !== "ready") return;
    startRun(twoP, true);
  }
  function startRun(tp, keepSeed) {
    stopGame();
    if (def.openCustom) {
      phase = "ready";
      showReady();
      def.openCustom({
        pass: !!tp,
        award: function (score) {
          var st = A.shared();
          var tickets = Math.max(5, Math.round(score * (def.ticketRate || 0.06)));
          st.tickets += tickets;
          st.lifetimeTickets += tickets;
          if (score > (st.highScores[def.id] || 0)) st.highScores[def.id] = score;
          if (st.playedGames.indexOf(def.id) < 0) st.playedGames.push(def.id);
          if (st.lifetimeTickets >= 200) A.unlock("tickets-200");
          if (st.lifetimeTickets >= 1000) A.unlock("tickets-1000");
          if (tp) A.unlock("two-player");
          A.saveShared();
          return tickets;
        }
      });
      return;
    }
    twoP = !!tp;
    resetInput();
    phase = "play";
    overlay.hidden = true;
    var st = A.shared();
    if (st.playedGames.indexOf(def.id) < 0) st.playedGames.push(def.id);
    if (twoP) A.unlock("two-player");
    game = def.create({
      seed: (function () { if (!keepSeed) runSeed = Math.floor(Math.random() * 999999) + 1; return runSeed; })(),
      twoPlayer: twoP,
      onHud: function (h) { $("rcScore").textContent = "Score: " + (h.score || 0) + (h.extra ? " · " + h.extra : ""); },
      onGameOver: function (finalScore, msg) { endRun(finalScore, msg); }
    });
    if (!buf) buf = document.createElement("canvas");
    var ctx = buf.getContext("2d");
    function syncOrientation() {
      if (game && game.setPortrait) game.setPortrait(layer.clientHeight > layer.clientWidth * 1.05);
    }
    syncOrientation();
    buf.width = game.width || 480; buf.height = game.height || 360;
    buildPad(def);
    function loop() {
      if (!game) return;
      syncOrientation();
      if (buf.width !== (game.width || 480) || buf.height !== (game.height || 360)) {
        buf.width = game.width || 480; buf.height = game.height || 360;
      }
      game.update(inp);
      if (!game) return; // game over during update clears the game
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      game.draw(ctx);
      present();
      raf = requestAnimationFrame(loop);
    }
    raf = requestAnimationFrame(loop);
    try { if (window.EV_ANALYTICS) window.EV_ANALYTICS.gameStart("console", def.id, twoP); } catch (e) {}
  }

  function endRun(finalScore, msg) {
    if (raf) { cancelAnimationFrame(raf); raf = null; }
    phase = "over";
    var st = A.shared();
    var score = Math.max(0, Math.floor(finalScore || 0));
    try { if (window.EV_ANALYTICS) window.EV_ANALYTICS.gameEnd("console", "completed", score); } catch (e) {}
    var tickets = Math.max(5, Math.round(score * (def.ticketRate || 0.06)));
    st.tickets += tickets;
    st.lifetimeTickets += tickets;
    if (score > (st.highScores[def.id] || 0)) st.highScores[def.id] = score;
    if (st.lifetimeTickets >= 200) A.unlock("tickets-200");
    if (st.lifetimeTickets >= 1000) A.unlock("tickets-1000");
    A.saveShared();
    lastResult = { score: score, tickets: tickets };
    game = null;
    overlay.hidden = false;
    overlay.innerHTML = '<div class="rc-card"><b>' + (msg || "Game Over") + '</b><small>Score: ' + score + ' &middot; +' + tickets + ' &#127915; &middot; Best ' + (st.highScores[def.id] || score) + '</small>' +
      '<div class="rc-card-actions"><button type="button" class="rc-go" data-start="1">Play Again</button>' +
      '<button type="button" class="rc-alt" data-back="1">Games</button>' +
      '<button type="button" class="rc-alt" data-off="1">Turn off</button></div></div>';
    bindCard();
    var off = overlay.querySelector("[data-off]");
    if (off) off.addEventListener("click", function () { turnOff(); });
  }

  function stopGame() {
    try { if (window.EV_ANALYTICS) window.EV_ANALYTICS.gameEnd("console", "closed"); } catch (e) {}
    if (raf) { cancelAnimationFrame(raf); raf = null; }
    game = null;
    resetInput();
  }

  function fit() {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var cw = Math.max(1, layer.clientWidth), ch = Math.max(1, layer.clientHeight);
    var pw = Math.round(cw * dpr), ph = Math.round(ch * dpr);
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
  }
  var pinfo = { dx: 0, dy: 0, dw: 1, dh: 1 };
  function present() {
    if (!buf) return;
    fit();
    var ctx = canvas.getContext("2d");
    var cw = canvas.width, ch = canvas.height, gw = buf.width, gh = buf.height;
    var sc = Math.min(cw / gw, ch / gh);
    var dw = Math.round(gw * sc), dh = Math.round(gh * sc);
    var dx = Math.round((cw - dw) / 2), dy = Math.round((ch - dh) / 2);
    pinfo = { dx: dx, dy: dy, dw: dw, dh: dh };
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#05030a"; ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(buf, dx, dy, dw, dh);
  }
  var idleRaf = null;
  function drawIdle() {
    if (idleRaf) cancelAnimationFrame(idleRaf);
    if (!buf) buf = document.createElement("canvas");
    buf.width = 480; buf.height = 360;
    var ctx = buf.getContext("2d");
    var t0 = performance.now();
    var art = window.EV_ARCADE_ART;
    function step() {
      if (!active || game || !layer || layer.hidden) { idleRaf = null; return; }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (phase === "pick") {
        ctx.fillStyle = "#070414"; ctx.fillRect(0, 0, 480, 360);
      } else if (art && art.drawPreview && def) art.drawPreview(ctx, def.id, (performance.now() - t0) / 1000, 480, 360);
      else {
        ctx.fillStyle = "#070414"; ctx.fillRect(0, 0, 480, 360);
        ctx.fillStyle = "#2be8ff"; ctx.font = "bold 30px monospace"; ctx.textAlign = "center";
        ctx.fillText(con().name, 240, 170);
        ctx.fillStyle = "#ffb547"; ctx.font = "bold 16px monospace"; ctx.fillText("Pick a game", 240, 205);
      }
      present();
      idleRaf = requestAnimationFrame(step);
    }
    idleRaf = requestAnimationFrame(step);
  }

  function fwd(e, type) {
    if (!game || !game.onPointer) return;
    var r = canvas.getBoundingClientRect();
    var px = (e.clientX - r.left) * (canvas.width / Math.max(1, r.width));
    var py = (e.clientY - r.top) * (canvas.height / Math.max(1, r.height));
    var nx = Math.max(0, Math.min(1, (px - pinfo.dx) / Math.max(1, pinfo.dw)));
    var ny = Math.max(0, Math.min(1, (py - pinfo.dy) / Math.max(1, pinfo.dh)));
    game.onPointer(nx, ny, type, e.pointerId);
    e.preventDefault();
  }

  // ---------- controller ----------
  var heldPointers = {};
  function bindHold(el, key) {
    var mine = {};
    function release(e) {
      if (e && e.cancelable) e.preventDefault();
      if (e && e.pointerId !== undefined) { delete mine[e.pointerId]; delete heldPointers[e.pointerId]; }
      var any = Object.keys(mine).length > 0;
      inp[key] = any;
      el.classList.toggle("pressed", any);
    }
    el.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      mine[e.pointerId] = true;
      heldPointers[e.pointerId] = { key: key, el: el };
      inp[key] = true;
      el.classList.add("pressed");
      if (key === "left" || key === "right" || key === "up" || key === "down") inp.pendingDir = key;
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
    });
    el.addEventListener("pointerup", release);
    el.addEventListener("pointercancel", release);
    el.addEventListener("lostpointercapture", release);
    el.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  }
  function mkBtn(cls, text, key, label) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = cls;
    b.textContent = text;
    if (label) b.setAttribute("aria-label", label);
    bindHold(b, key);
    return b;
  }
  function buildPad(d) {
    if (!pad) return;
    pad.innerHTML = "";
    pad.className = "rc-pad rc-" + era + (expanded ? " is-expanded" : "");
    var head = document.createElement("div");
    head.className = "rc-pad-head";
    head.innerHTML = '<span class="rc-pad-name"></span>';
    head.querySelector(".rc-pad-name").textContent = con().name;
    var ex = document.createElement("button");
    ex.type = "button"; ex.className = "rc-mini"; ex.id = "rcPadExpand";
    ex.innerHTML = expanded ? "&#9974; Shrink" : "&#9974; Expand";
    ex.addEventListener("click", function () { setExpanded(!expanded); });
    var off = document.createElement("button");
    off.type = "button"; off.className = "rc-mini rc-off"; off.id = "rcPadOff";
    off.innerHTML = "&#9211; Turn off";
    off.addEventListener("click", function () { turnOff(); });
    var reset = document.createElement("button");
    reset.type = "button"; reset.className = "rc-mini"; reset.id = "rcPadReset";
    reset.innerHTML = "&#8635; Reset";
    reset.setAttribute("aria-label", "Reset game");
    reset.addEventListener("click", function () { resetRun(); });
    head.appendChild(reset);
    var games = document.createElement("button");
    games.type = "button"; games.className = "rc-mini"; games.id = "rcPadGames";
    games.textContent = "Games";
    games.addEventListener("click", function () { stopGame(); phase = "pick"; def = null; renderPicker(); buildPad(null); drawIdle(); });
    head.appendChild(games); head.appendChild(ex); head.appendChild(off);
    pad.appendChild(head);

    var body = document.createElement("div");
    body.className = "rc-pad-body";
    pad.appendChild(body);
    if (!d) {
      var note = document.createElement("p");
      note.className = "rc-pad-note";
      note.textContent = "Choose a game on the TV.";
      body.appendChild(note);
      return;
    }
    if (d.controls === "rhythm") {
      var wrap = document.createElement("div");
      wrap.className = "rc-rhythm";
      var syms = ["◀", "▼", "▲", "▶"];
      for (var i = 0; i < 4; i++) wrap.appendChild(mkBtn("rc-rbtn rc-r" + i, syms[i], "r" + i, "Lane " + (i + 1)));
      body.appendChild(wrap);
      return;
    }
    function dpad(prefix) {
      var dp = document.createElement("div");
      dp.className = "rc-dpad";
      var slots = [null, ["▲", "Up"], null, ["◀", "Left"], ["▼", "Down"], ["▶", "Right"]];
      slots.forEach(function (s) {
        if (!s) { dp.appendChild(document.createElement("i")); return; }
        var key = prefix ? prefix + s[1] : s[1].toLowerCase();
        dp.appendChild(mkBtn("rc-dbtn", s[0], key, s[1]));
      });
      return dp;
    }
    function actions(prefix) {
      var ag = document.createElement("div");
      ag.className = "rc-actions";
      if (d.controls === "pointer") {
        var n = document.createElement("span");
        n.className = "rc-pad-note";
        n.textContent = "Tap the TV screen";
        ag.appendChild(n);
        return ag;
      }
      var la = d.id === "pinball-flux" ? "L FLIP" : A.actionLabel(d, "a");
      ag.appendChild(mkBtn("rc-abtn", la, prefix ? prefix + "A" : "a", la));
      if (d.controls === "dpad-ab" || d.controls === "fight" || d.id === "pinball-flux") {
        var lb = d.id === "pinball-flux" ? "R FLIP" : A.actionLabel(d, "b");
        ag.appendChild(mkBtn("rc-abtn alt", lb, prefix ? prefix + "B" : "b", lb));
      }
      return ag;
    }
    if (twoP) {
      var s1 = document.createElement("div"); s1.className = "rc-side";
      s1.innerHTML = '<span class="rc-tag">P1</span>';
      s1.appendChild(dpad("")); s1.appendChild(actions(""));
      var s2 = document.createElement("div"); s2.className = "rc-side";
      s2.innerHTML = '<span class="rc-tag">P2</span>';
      s2.appendChild(dpad("p2")); s2.appendChild(actions("p2"));
      body.appendChild(s1); body.appendChild(s2);
      body.classList.add("is-2p");
      return;
    }
    body.appendChild(dpad(""));
    body.appendChild(actions(""));
  }

  // ---------- expand / off ----------
  function setExpanded(on) {
    expanded = !!on;
    document.body.classList.toggle("room-game-expanded", expanded);
    if (pad) pad.classList.toggle("is-expanded", expanded);
    var e1 = $("rcExpand");
    if (e1) e1.innerHTML = expanded ? "&#9974; Shrink" : "&#9974; Expand";
    var e2 = $("rcPadExpand");
    if (e2) e2.innerHTML = expanded ? "&#9974; Shrink" : "&#9974; Expand";
    if (host().layout) host().layout();
    setTimeout(function () { if (game || active) present(); }, 60);
  }

  function turnOff() {
    stopGame();
    if (idleRaf) { cancelAnimationFrame(idleRaf); idleRaf = null; }
    active = false;
    phase = "pick";
    def = null;
    if (layer) layer.hidden = true;
    if (pad) pad.hidden = true;
    document.body.classList.remove("room-console-on");
    expanded = false;
    document.body.classList.remove("room-game-expanded");
    if (objBtn) objBtn.classList.remove("on");
    if (host().resumeTv) host().resumeTv();
    if (host().layout) host().layout();
  }

  // keyboard
  function onKey(e, isDown) {
    if (!active) return;
    if (isDown && e.key === "Escape") { if (expanded) setExpanded(false); else turnOff(); return; }
    if (!game) return;
    var k = e.key.toLowerCase();
    if (twoP) {
      if (k === "a") inp.left = isDown;
      if (k === "d") inp.right = isDown;
      if (k === "w") inp.up = isDown;
      if (k === "s") inp.down = isDown;
      if (k === "f" || k === " ") inp.a = isDown;
      if (k === "g") inp.b = isDown;
      if (e.key === "ArrowLeft") inp.p2Left = isDown;
      if (e.key === "ArrowRight") inp.p2Right = isDown;
      if (e.key === "ArrowUp") inp.p2Up = isDown;
      if (e.key === "ArrowDown") inp.p2Down = isDown;
      if (k === "k" || k === "enter") inp.p2A = isDown;
      if (k === "l") inp.p2B = isDown;
    } else {
      if (e.key === "ArrowLeft" || k === "a") inp.left = isDown;
      if (e.key === "ArrowRight" || k === "d") inp.right = isDown;
      if (e.key === "ArrowUp" || k === "w") inp.up = isDown;
      if (e.key === "ArrowDown" || k === "s") inp.down = isDown;
      if (k === " " || k === "z" || k === "f" || k === "enter") inp.a = isDown;
      if (k === "x" || k === "g" || k === "shift") inp.b = isDown;
      if (k === "d") inp.r0 = isDown;
      if (k === "f") inp.r1 = isDown;
      if (k === "j") inp.r2 = isDown;
      if (k === "k") inp.r3 = isDown;
    }
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].indexOf(e.key) >= 0) { e.preventDefault(); e.stopPropagation(); }
  }
  window.addEventListener("keydown", function (e) { onKey(e, true); }, true);
  window.addEventListener("keyup", function (e) { onKey(e, false); }, true);
  window.addEventListener("resize", function () { if (active) setTimeout(present, 80); });

  window.EV_ROOM_CONSOLE = {
    setEra: setEra,
    place: place,
    layout: layoutObject,
    open: openPicker,
    off: turnOff,
    isOn: function () { return active; },
    consoles: CONSOLES
  };
  if (host().ready) host().ready();
})();
