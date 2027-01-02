/* Channel 99 Pinball — 3D Physics Pinball Engine
   Powered by locally vendored Three.js (MIT) and Rapier3D-compat WASM (Apache-2.0).
   Original EdgeVision arcade game. */
import * as THREE from "./vendor/three.module.js";
import RAPIER from "./vendor/rapier.mjs";

let rapierReady = null;
function initRapier() {
  if (!rapierReady) rapierReady = RAPIER.init();
  return rapierReady;
}

// ---------- WebAudio Retro Pinball Synthesizer ----------
class PinballAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }
  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }
  tone(freq, dur, type = "triangle", vol = 0.14, endFreq = null) {
    if (this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.01);
    } catch (e) {}
  }
  flipper() { this.tone(185, 0.055, "square", 0.09, 75); }
  bumper(combo = 0) {
    const base = 420 + Math.min(combo, 8) * 55;
    this.tone(base, 0.12, "triangle", 0.16, base * 1.35);
    this.tone(base * 2, 0.07, "sine", 0.07, base * 1.5);
  }
  slingshot() { this.tone(260, 0.09, "sawtooth", 0.11, 520); }
  rollover(idx = 0) { this.tone(580 + idx * 120, 0.14, "sine", 0.12, 880 + idx * 120); }
  target() { this.tone(330, 0.11, "square", 0.1, 660); }
  orbit() {
    this.tone(523, 0.1, "triangle", 0.13);
    setTimeout(() => this.tone(659, 0.1, "triangle", 0.13), 70);
    setTimeout(() => this.tone(784, 0.16, "triangle", 0.15), 140);
  }
  plunger() { this.tone(140, 0.16, "sawtooth", 0.11, 460); }
  multiball() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.18, "triangle", 0.16), i * 85);
    });
  }
  nudge() { this.tone(95, 0.09, "sawtooth", 0.12, 55); }
  tilt() { this.tone(130, 0.45, "sawtooth", 0.18, 65); }
  drain() { this.tone(320, 0.35, "triangle", 0.13, 90); }
  bonus() {
    [440, 554, 659, 880].forEach((f, i) => setTimeout(() => this.tone(f, 0.14, "sine", 0.12), i * 75));
  }
}

// ---------- Procedural 1024x2048 Retro-TV Playfield Artwork ----------
function createPlayfieldTexture() {
  const cv = document.createElement("canvas");
  cv.width = 1024;
  cv.height = 2048;
  const ctx = cv.getContext("2d");

  // Deep midnight gradient base
  const bg = ctx.createLinearGradient(0, 0, 0, 2048);
  bg.addColorStop(0, "#1c0a38");
  bg.addColorStop(0.42, "#130b2a");
  bg.addColorStop(0.78, "#0e122b");
  bg.addColorStop(1, "#090616");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 2048);

  // Retro perspective neon grid
  ctx.strokeStyle = "rgba(43, 232, 255, 0.13)";
  ctx.lineWidth = 2;
  for (let y = 120; y < 2048; y += 64) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1024, y); ctx.stroke();
  }
  for (let x = 0; x <= 1024; x += 64) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 2048); ctx.stroke();
  }

  // SMPTE retro TV color-bar diagonal sash behind bumpers
  const bars = ["#ff3fa4", "#ffcf56", "#2be8ff", "#38f2b0", "#b66dff", "#ff6b4a"];
  ctx.save();
  ctx.globalAlpha = 0.2;
  ctx.translate(480, 660);
  ctx.rotate(-0.18);
  bars.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(-340 + i * 112, -260, 96, 520);
  });
  ctx.restore();

  // Central "CHANNEL 99" retro CRT emblem
  ctx.save();
  ctx.translate(475, 1180);
  const ring = ctx.createRadialGradient(0, 0, 40, 0, 0, 260);
  ring.addColorStop(0, "rgba(255, 63, 164, 0.32)");
  ring.addColorStop(0.65, "rgba(43, 232, 255, 0.16)");
  ring.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = ring;
  ctx.beginPath(); ctx.arc(0, 0, 260, 0, Math.PI * 2); ctx.fill();

  ctx.strokeStyle = "#2be8ff";
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.arc(0, 0, 195, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "#ff3fa4";
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(0, 0, 212, 0, Math.PI * 2); ctx.stroke();

  // Decade ticks around emblem
  const decades = ["50s", "60s", "70s", "80s", "90s", "00s", "10s", "20s"];
  ctx.font = "900 24px monospace";
  ctx.fillStyle = "#ffe37a";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  decades.forEach((d, i) => {
    const a = -Math.PI / 2 + (i / decades.length) * Math.PI * 2;
    ctx.fillText(d, Math.cos(a) * 165, Math.sin(a) * 165);
  });

  ctx.fillStyle = "#fff5d6";
  ctx.font = "900 54px 'Trebuchet MS', sans-serif";
  ctx.fillText("CHANNEL", 0, -28);
  ctx.fillStyle = "#2be8ff";
  ctx.font = "900 102px monospace";
  ctx.fillText("99", 0, 48);
  ctx.fillStyle = "#ff5cb8";
  ctx.font = "900 16px monospace";
  ctx.fillText("PRIME TIME", 0, 98);
  ctx.restore();

  // Lane arrows (Left Orbit & Center Shot)
  function drawArrow(cx, cy, ang, color, label) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.82;
    ctx.beginPath();
    ctx.moveTo(0, -48); ctx.lineTo(30, 18); ctx.lineTo(-30, 18);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 20px monospace";
    ctx.textAlign = "center";
    ctx.fillText(label, 0, 46);
    ctx.restore();
  }
  drawArrow(160, 740, -0.22, "#2be8ff", "ORBIT");
  drawArrow(475, 890, 0, "#ffcf56", "BUMPERS");
  drawArrow(785, 760, 0.18, "#ff3fa4", "TUNE");

  // Top lane labels C - H - 9
  ctx.font = "900 42px monospace";
  ctx.textAlign = "center";
  ["C", "H", "9"].forEach((ch, idx) => {
    const lx = 330 + idx * 145;
    ctx.fillStyle = "#ffcf56";
    ctx.fillText(ch, lx, 250);
  });

  // Shooter lane stripe on right
  ctx.fillStyle = "rgba(255, 207, 86, 0.12)";
  ctx.fillRect(900, 320, 110, 1700);
  ctx.fillStyle = "#ffcf56";
  ctx.font = "900 24px monospace";
  ctx.save();
  ctx.translate(955, 1380);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText("LAUNCH LANE", 0, 0);
  ctx.restore();

  // Lower apron art
  ctx.fillStyle = "#ff3fa4";
  ctx.font = "900 26px monospace";
  ctx.fillText("LIGHT T-U-N-E FOR MULTIBALL", 475, 1520);
  ctx.fillStyle = "#38f2b0";
  ctx.font = "900 22px monospace";
  ctx.fillText("SIGNAL LOCK BALL SAVE", 475, 1900);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// ---------- Procedural Backglass CRT Marquee Texture ----------
function createBackglassTexture() {
  const cv = document.createElement("canvas");
  cv.width = 1024;
  cv.height = 512;
  const ctx = cv.getContext("2d");

  const g = ctx.createLinearGradient(0, 0, 1024, 512);
  g.addColorStop(0, "#240844");
  g.addColorStop(0.5, "#110a2c");
  g.addColorStop(1, "#071f38");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 512);

  // Color bars top strip
  const bars = ["#ffffff", "#ffcf56", "#2be8ff", "#38f2b0", "#ff3fa4", "#ff4757", "#3b6cff"];
  bars.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(i * (1024 / bars.length), 0, 1024 / bars.length + 1, 36);
  });

  // Glowing neon border
  ctx.strokeStyle = "#2be8ff";
  ctx.lineWidth = 10;
  ctx.strokeRect(20, 52, 984, 440);
  ctx.strokeStyle = "#ff3fa4";
  ctx.lineWidth = 4;
  ctx.strokeRect(34, 66, 956, 412);

  ctx.textAlign = "center";
  ctx.fillStyle = "#ffcf56";
  ctx.font = "900 34px monospace";
  ctx.fillText("EDGEVISION BROADCAST ARCADE", 512, 130);

  ctx.shadowColor = "#2be8ff";
  ctx.shadowBlur = 24;
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 112px 'Trebuchet MS', sans-serif";
  ctx.fillText("CHANNEL 99", 512, 268);

  ctx.shadowColor = "#ff3fa4";
  ctx.shadowBlur = 18;
  ctx.fillStyle = "#ff5cb8";
  ctx.font = "900 54px monospace";
  ctx.fillText("3D PHYSICS PINBALL", 512, 355);

  ctx.shadowBlur = 0;
  ctx.fillStyle = "#38f2b0";
  ctx.font = "900 28px monospace";
  ctx.fillText("C-H-9 MULTIPLIER  ·  T-U-N-E MULTIBALL  ·  ORBIT COMBO", 512, 430);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------- Main Pinball Mount ----------
export async function mountPinball(host) {
  await initRapier();

  const wrap = host.canvasWrap;
  const audio = new PinballAudio();

  // Check WebGL cleanly
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance", alpha: false });
  } catch (e) {
    throw new Error("WebGL context unavailable");
  }
  if (!renderer.getContext()) {
    renderer.dispose();
    throw new Error("WebGL context unavailable");
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  wrap.innerHTML = "";
  wrap.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x090514);
  scene.fog = new THREE.Fog(0x090514, 24, 46);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);

  // Lighting — bright, crisp, lightweight (60fps on mid-range mobile)
  scene.add(new THREE.HemisphereLight(0xcbe8ff, 0x2a1444, 1.15));
  const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.35);
  keyLight.position.set(4, 16, 8);
  scene.add(keyLight);

  const neonPink = new THREE.PointLight(0xff3fa4, 2.4, 18);
  neonPink.position.set(-2.5, 3.2, -3.5);
  scene.add(neonPink);

  const neonCyan = new THREE.PointLight(0x2be8ff, 2.4, 18);
  neonCyan.position.set(2.5, 3.2, 2.5);
  scene.add(neonCyan);

  // ---------- Rapier Physics World ----------
  const world = new RAPIER.World({ x: 0.0, y: -32.0, z: 12.2 });
  const eventQueue = new RAPIER.EventQueue(true);

  const colliderMeta = new Map(); // colliderHandle -> { type, id, ... }

  // Helper: add static wall box (Three mesh + Rapier cuboid)
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x2b1d45, metalness: 0.55, roughness: 0.35 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd8e8f8, metalness: 0.9, roughness: 0.16 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x3b2216, metalness: 0.15, roughness: 0.65 });
  const neonRailMat = new THREE.MeshStandardMaterial({ color: 0x2be8ff, emissive: 0x1690b8, emissiveIntensity: 0.85, roughness: 0.2 });

  function addWall(x, z, hx, hz, rotY = 0, height = 0.95, mat = wallMat, restitution = 0.45, meta = null) {
    const bodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(x, height * 0.5, z);
    if (rotY) {
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
      bodyDesc.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w });
    }
    const body = world.createRigidBody(bodyDesc);
    const colDesc = RAPIER.ColliderDesc.cuboid(hx, height * 0.5, hz)
      .setRestitution(restitution)
      .setFriction(0.08);
    if (meta) colDesc.setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
    const col = world.createCollider(colDesc, body);
    if (meta) colliderMeta.set(col.handle, meta);

    if (mat) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(hx * 2, height, hz * 2), mat);
      mesh.position.set(x, height * 0.5, z);
      mesh.rotation.y = rotY;
      scene.add(mesh);
      return { body, col, mesh };
    }
    return { body, col, mesh: null };
  }

  function addSegmentWall(x1, z1, x2, z2, thickness = 0.18, height = 0.85, mat = chromeMat, restitution = 0.5, meta = null) {
    const dx = x2 - x1, dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const mx = (x1 + x2) * 0.5, mz = (z1 + z2) * 0.5;
    const ang = -Math.atan2(dz, dx);
    return addWall(mx, mz, len * 0.5, thickness * 0.5, ang, height, mat, restitution, meta);
  }

  // v59: static round post (cylinder collider) used to fillet wall ends and corners
  function addPost(x, z, radius, height = 0.82, restitution = 0.38) {
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, height * 0.5, z));
    world.createCollider(RAPIER.ColliderDesc.cylinder(height * 0.5, radius).setRestitution(restitution).setFriction(0.04), body);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 16), chromeMat);
    mesh.position.set(x, height * 0.5, z);
    scene.add(mesh);
  }

  // Playfield floor & glass ceiling colliders
  const pfTex = createPlayfieldTexture();
  const pfMesh = new THREE.Mesh(
    new THREE.BoxGeometry(10.8, 0.4, 19.8),
    new THREE.MeshStandardMaterial({ map: pfTex, roughness: 0.32, metalness: 0.12 })
  );
  pfMesh.position.set(0.3, -0.2, 0.0);
  scene.add(pfMesh);

  // Outer retro walnut cabinet sides
  const leftCab = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.1, 20.6), woodMat);
  leftCab.position.set(-5.35, 0.35, 0.0);
  scene.add(leftCab);
  const rightCab = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.1, 20.6), woodMat);
  rightCab.position.set(5.95, 0.35, 0.0);
  scene.add(rightCab);
  const frontCab = new THREE.Mesh(new THREE.BoxGeometry(11.75, 1.5, 0.5), woodMat);
  frontCab.position.set(0.3, 0.05, 10.1);
  scene.add(frontCab);

  // Glowing side chrome rails
  const railL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 20.5), neonRailMat);
  railL.position.set(-5.25, 1.44, 0.0);
  scene.add(railL);
  const railR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 20.5), neonRailMat);
  railR.position.set(5.85, 1.44, 0.0);
  scene.add(railR);

  // CRT Backglass Headbox
  const bgTex = createBackglassTexture();
  const headBox = new THREE.Mesh(new THREE.BoxGeometry(11.8, 5.8, 0.8), woodMat);
  headBox.position.set(0.3, 3.1, -10.55);
  scene.add(headBox);
  const backglass = new THREE.Mesh(
    new THREE.PlaneGeometry(11.1, 5.2),
    new THREE.MeshBasicMaterial({ map: bgTex })
  );
  backglass.position.set(0.3, 3.15, -10.12);
  scene.add(backglass);

  // Floor physics collider
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(6.4, 0.25, 10.5).setTranslation(0.3, -0.25, 0.0).setFriction(0.06).setRestitution(0.2)
  );
  // Invisible glass ceiling collider (prevents ball from hopping over rails)
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(6.4, 0.25, 10.5).setTranslation(0.3, 1.38, 0.0).setFriction(0.01).setRestitution(0.2)
  );

  // Main side walls
  addWall(-5.05, 2.3, 0.15, 7.5, 0, 1.0, chromeMat, 0.45);
  addWall(5.65, 2.3, 0.15, 7.5, 0, 1.0, chromeMat, 0.45);
  // Bottom apron walls (drain opening between x = -1.6 and x = +1.1).
  // v59: angled down toward the drain so a ball can never rest on a flat bottom ledge.
  addSegmentWall(-5.05, 8.95, -1.75, 9.62, 0.24, 0.9, wallMat, 0.3);
  addSegmentWall(1.25, 9.62, 5.65, 8.95, 0.24, 0.9, wallMat, 0.3);

  // Smooth Top Arch (18 segments from x=-5.05,z=-4.8 around center (0.3,-4.8) radius 5.35 to x=5.65,z=-4.8)
  const archSegs = 18;
  const archCx = 0.3, archCz = -4.8, archR = 5.35;
  for (let i = 0; i < archSegs; i++) {
    const a1 = Math.PI + (i / archSegs) * Math.PI;
    const a2 = Math.PI + ((i + 1) / archSegs) * Math.PI;
    addSegmentWall(
      archCx + Math.cos(a1) * archR, archCz + Math.sin(a1) * archR,
      archCx + Math.cos(a2) * archR, archCz + Math.sin(a2) * archR,
      0.22, 1.0, chromeMat, 0.42
    );
  }

  // Shooter Lane Divider Wall (right side)
  addWall(4.42, 2.9, 0.12, 6.7, 0, 0.95, chromeMat, 0.45);
  // Top-right angled deflector to guide launched ball smoothly left into C-H-9 lanes
  addSegmentWall(4.42, -3.8, 3.65, -5.2, 0.14, 0.85, chromeMat, 0.55);

  // Upper-Left Broadcast Orbit inner guide rail
  addSegmentWall(-3.45, -5.6, -3.55, -2.5, 0.14, 0.78, neonRailMat, 0.5);

  // v59: fillers behind the standup targets so a ball can never wedge between a target and the wall
  addWall(-4.8, 0.3, 0.13, 1.32, 0, 0.72, wallMat, 0.3);
  addWall(4.2, 0.3, 0.13, 1.32, 0, 0.72, wallMat, 0.3);

  // Inlane Guides (funneling ball cleanly onto Left and Right Flippers!)
  // v59: inlane starts lowered 5.05 -> 5.45 so the outlane gap under the slingshot corner fits the ball (was a wedge)
  addSegmentWall(-4.95, 5.45, -2.56, 6.85, 0.16, 0.82, chromeMat, 0.38);
  // v59: rounded cap on the inlane end (a square box end was a tiny ledge the ball could rest on)
  addPost(-2.56, 6.85, 0.08);
  // v59: round cap on the top of the shooter-lane divider. A ball could balance on the
  // square top corner of the divider at ~(4.54, -4.46).
  addPost(4.42, -3.8, 0.13, 0.95);
  addSegmentWall(4.32, 5.45, 2.06, 6.85, 0.16, 0.82, chromeMat, 0.38);
  addPost(2.06, 6.85, 0.08);


  // ---------- 3 Top Rollover Lanes (C - H - 9) ----------
  const rolloverXs = [-1.5, 0.0, 1.5];
  [-2.25, -0.75, 0.75, 2.25].forEach(dx => {
    addWall(dx, -6.95, 0.09, 0.68, 0, 0.72, chromeMat, 0.5);
    // v59: rounded top on each lane divider; a ball could balance on the flat top at z ~= -7.98
    addPost(dx, -7.63, 0.09, 0.72);
  });
  const rollovers = rolloverXs.map((rx, idx) => {
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0x3b2c12, emissive: 0xffcf56, emissiveIntensity: 0.12, roughness: 0.25
    });
    const led = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 20), ledMat);
    led.position.set(rx, 0.03, -6.95);
    scene.add(led);

    const col = world.createCollider(
      RAPIER.ColliderDesc.cuboid(0.42, 0.4, 0.32)
        .setTranslation(rx, 0.35, -6.95)
        .setSensor(true)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS)
    );
    colliderMeta.set(col.handle, { type: "rollover", idx });
    return { idx, lit: false, ledMat, col };
  });

  // Orbit Sensor Gate (upper-left)
  const orbitMat = new THREE.MeshStandardMaterial({ color: 0x104050, emissive: 0x2be8ff, emissiveIntensity: 0.4 });
  const orbitLed = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.06, 20), orbitMat);
  orbitLed.position.set(-4.2, 0.03, -4.3);
  scene.add(orbitLed);
  const orbitCol = world.createCollider(
    RAPIER.ColliderDesc.cuboid(0.55, 0.4, 0.28)
      .setTranslation(-4.2, 0.35, -4.3)
      .setSensor(true)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS)
  );
  colliderMeta.set(orbitCol.handle, { type: "orbit" });

  // ---------- 3 Pop Bumpers (VHF, UHF, CABLE) ----------
  const bumperSpecs = [
    { id: "vhf", x: 0.0, z: -4.25, color: 0xff3fa4 },
    { id: "uhf", x: -1.85, z: -2.15, color: 0x2be8ff },
    { id: "cable", x: 1.75, z: -2.15, color: 0xffcf56 }
  ];
  const bumpers = bumperSpecs.map(spec => {
    const group = new THREE.Group();
    group.position.set(spec.x, 0, spec.z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 0.35, 24), chromeMat);
    base.position.y = 0.18;
    group.add(base);
    const capMat = new THREE.MeshStandardMaterial({
      color: spec.color, emissive: spec.color, emissiveIntensity: 0.55, roughness: 0.22, metalness: 0.25
    });
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.62, 0.42, 24), capMat);
    cap.position.y = 0.56;
    group.add(cap);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.45, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), chromeMat);
    dome.position.y = 0.76;
    group.add(dome);
    scene.add(group);

    const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(spec.x, 0.4, spec.z));
    const col = world.createCollider(
      RAPIER.ColliderDesc.cylinder(0.42, 0.74)
        .setRestitution(0.9)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body
    );
    const bObj = { spec, group, capMat, flash: 0, body, col };
    colliderMeta.set(col.handle, { type: "bumper", obj: bObj });
    return bObj;
  });

  // ---------- 4 Standup Targets (T - U - N - E) -> Multiball ----------
  const targetSpecs = [
    { id: "T", x: -4.52, z: -0.45, rotY: 0.15, color: 0x38f2b0 },
    { id: "U", x: -4.52, z: 1.05, rotY: 0.15, color: 0x2be8ff },
    { id: "N", x: 3.92, z: -0.45, rotY: -0.15, color: 0xffcf56 },
    { id: "E", x: 3.92, z: 1.05, rotY: -0.15, color: 0xff3fa4 }
  ];
  const targets = targetSpecs.map(spec => {
    const mat = new THREE.MeshStandardMaterial({
      color: spec.color, emissive: spec.color, emissiveIntensity: 0.2, roughness: 0.25
    });
    const w = addWall(spec.x, spec.z, 0.15, 0.48, spec.rotY, 0.72, mat, 0.75, { type: "target", id: spec.id });
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0x1e162e, emissive: spec.color, emissiveIntensity: 0.12
    });
    const led = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 16), ledMat);
    led.position.set(spec.x + (spec.x < 0 ? 0.52 : -0.52), 0.03, spec.z);
    scene.add(led);
    const tObj = { spec, lit: false, mat, ledMat, flash: 0 };
    colliderMeta.set(w.col.handle, { type: "target", obj: tObj });
    return tObj;
  });

  // ---------- 2 Slingshots ----------
  function buildSlingshot(side) {
    const isL = side === "L";
    const xOut = isL ? -3.72 : 3.16;
    const xIn = isL ? -2.28 : 1.72;
    const zTop = 2.65, zBot = 4.95, zMid = 4.65;
    const mat = new THREE.MeshStandardMaterial({
      color: 0xff3fa4, emissive: 0xff3fa4, emissiveIntensity: 0.35, roughness: 0.25
    });
    // Back & bottom passive edges
    addSegmentWall(xOut, zTop, xOut, zBot, 0.16, 0.72, chromeMat, 0.45);
    addSegmentWall(xOut, zBot, xIn, zMid, 0.16, 0.72, chromeMat, 0.45);
    // Active diagonal kicker face
    const sObj = { side, mat, flash: 0, nx: isL ? 0.85 : -0.85, nz: -0.52 };
    addSegmentWall(xOut, zTop, xIn, zMid, 0.2, 0.76, mat, 0.95, { type: "slingshot", obj: sObj });
    return sObj;
  }
  const slingshots = [buildSlingshot("L"), buildSlingshot("R")];

  // ---------- 2 Kinematic Flippers ----------
  function createFlipper(side) {
    const isL = side === "L";
    const pivotX = isL ? -2.42 : 1.92;
    const pivotZ = 6.95;
    const len = 1.72;
    const restAngle = isL ? -0.46 : 0.46;   // angled down toward center drain
    const upAngle = isL ? 0.48 : -0.48;     // flipped up toward playfield
    const dir = isL ? 1 : -1;

    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(pivotX, 0.38, pivotZ)
    );
    // Capsule/box offset from pivot along +X (left) or -X (right)
    const col = world.createCollider(
      RAPIER.ColliderDesc.capsule(len * 0.5 - 0.17, 0.17)
        .setRotation({ x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 })
        .setTranslation(dir * (len * 0.5), 0, 0)
        .setRestitution(0.45)
        .setFriction(0.15)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body
    );

    const group = new THREE.Group();
    group.position.set(pivotX, 0.38, pivotZ);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.68, 20), chromeMat);
    group.add(hub);
    const batMat = new THREE.MeshStandardMaterial({
      color: 0xffe37a, emissive: 0xff9f1a, emissiveIntensity: 0.32, metalness: 0.3, roughness: 0.22
    });
    const bat = new THREE.Mesh(new THREE.BoxGeometry(len, 0.58, 0.28), batMat);
    bat.position.set(dir * (len * 0.5), 0, 0);
    group.add(bat);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.58, 16), batMat);
    tip.position.set(dir * len, 0, 0);
    group.add(tip);
    scene.add(group);

    const fObj = {
      side, isL, pivotX, pivotZ, len, dir,
      restAngle, upAngle,
      angle: restAngle,
      prevAngle: restAngle,
      pressed: false,
      angularVel: 0,
      body, col, group
    };
    colliderMeta.set(col.handle, { type: "flipper", obj: fObj });
    return fObj;
  }
  const leftFlipper = createFlipper("L");
  const rightFlipper = createFlipper("R");
  const flippers = [leftFlipper, rightFlipper];

  // ---------- 3D Spring Plunger Mesh ----------
  const plungerGroup = new THREE.Group();
  plungerGroup.position.set(5.02, 0.36, 7.65);
  const plungerHead = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.35, 20), chromeMat);
  plungerHead.rotation.x = Math.PI / 2;
  plungerGroup.add(plungerHead);
  const plungerRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 2.2, 14),
    new THREE.MeshStandardMaterial({ color: 0xffcf56, metalness: 0.85, roughness: 0.2 })
  );
  plungerRod.rotation.x = Math.PI / 2;
  plungerRod.position.z = 1.25;
  plungerGroup.add(plungerRod);
  scene.add(plungerGroup);

  // ---------- Steel Pinballs ----------
  const BALL_R = 0.35;
  const ballGeo = new THREE.SphereGeometry(BALL_R, 24, 18);
  const ballMat = new THREE.MeshStandardMaterial({
    color: 0xe6f2ff, metalness: 0.95, roughness: 0.11, emissive: 0x102038, emissiveIntensity: 0.22
  });
  const balls = [];

  function spawnBall(x, z, vx = 0, vz = 0, inShooter = false) {
    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(x, BALL_R + 0.02, z)
        .setLinearDamping(0.05)
        .setAngularDamping(0.2)
        .setCcdEnabled(true)
    );
    const col = world.createCollider(
      RAPIER.ColliderDesc.ball(BALL_R)
        .setRestitution(0.46)
        .setFriction(0.04)
        .setDensity(3.2)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body
    );
    if (vx || vz) body.setLinvel({ x: vx, y: 0, z: vz }, true);
    const mesh = new THREE.Mesh(ballGeo, ballMat);
    mesh.position.set(x, BALL_R + 0.02, z);
    scene.add(mesh);
    const bObj = { body, col, mesh, inShooter, stuckTime: 0, leftShooter: !inShooter, anchorX: x, anchorZ: z, stillTime: 0, kicks: 0, kickAge: 0, kickX: x, kickZ: z };
    colliderMeta.set(col.handle, { type: "ball", obj: bObj });
    balls.push(bObj);
    return bObj;
  }

  function removeBall(bObj) {
    const idx = balls.indexOf(bObj);
    if (idx >= 0) balls.splice(idx, 1);
    colliderMeta.delete(bObj.col.handle);
    scene.remove(bObj.mesh);
    world.removeRigidBody(bObj.body);
  }

  // ---------- Game State & HUD ----------
  const MAX_BALLS = 3;
  let score = 0;
  let best = host.loadBest();
  let ballNum = 1;
  let multiplier = 1;
  let comboCount = 0;
  let comboTimer = 0;
  let ballSaveTimer = 0;
  let plungerCharge = 0;
  let plungerCharging = false;
  let waitingForPlunge = true;
  let tiltDanger = 0;      // v59: decaying tilt danger meter (0..1)
  let tilted = false;
  let tiltBallBonus = 0;   // points earned on the current ball (lost on TILT)
  let rescueCount = 0;
  let kickCount = 0;
  let shakeTime = 0;
  let paused = false;
  let gameOver = false;
  let destroyed = false;
  let multiballActive = false;

  // FPS measurement
  let fps = 60, fpsFrames = 0, fpsClock = performance.now();

  const elScore = document.getElementById("pbScore");
  const elBall = document.getElementById("pbBall");
  const elMult = document.getElementById("pbMult");
  const elBest = document.getElementById("pbBest");
  const elCallout = document.getElementById("pbCallout");
  const elPlungerPad = document.getElementById("pbPlungerPad");
  const elPlungerFill = document.getElementById("pbPlungerFill");
  let calloutTimer = null;

  function showCallout(text, warn = false) {
    if (!elCallout) return;
    elCallout.textContent = text;
    elCallout.classList.toggle("warn", !!warn);
    elCallout.classList.add("show");
    clearTimeout(calloutTimer);
    calloutTimer = setTimeout(() => elCallout.classList.remove("show"), 1550);
  }

  function updateHud() {
    if (elScore) elScore.textContent = score.toLocaleString();
    if (elBall) elBall.textContent = ballNum + "/" + MAX_BALLS;
    if (elMult) elMult.textContent = multiplier + "X";
    if (elBest) elBest.textContent = best.toLocaleString();
    if (elPlungerPad) elPlungerPad.hidden = !waitingForPlunge || gameOver || paused;
  }

  function addScore(pts) {
    if (tilted || gameOver) return;
    const gain = Math.round(pts * multiplier * (multiballActive ? 2 : 1));
    score += gain;
    tiltBallBonus += gain;
    if (score > best) {
      best = host.saveBest(score);
    }
    updateHud();
  }

  function resetRollovers() {
    rollovers.forEach(r => { r.lit = false; r.ledMat.emissiveIntensity = 0.12; });
  }
  function resetTargets() {
    targets.forEach(t => { t.lit = false; t.mat.emissiveIntensity = 0.2; t.ledMat.emissiveIntensity = 0.12; });
  }

  function readyShooterBall() {
    tilted = false;
    tiltDanger = 0;
    tiltBallBonus = 0;
    plungerCharge = 0;
    plungerCharging = false;
    waitingForPlunge = true;
    spawnBall(5.02, 6.6, 0, 0, true);
    updateHud();
  }

  function launchPlunger(powerOverride = null) {
    if (!waitingForPlunge || gameOver) return;
    audio.unlock();
    const shooterBall = balls.find(b => b.inShooter);
    if (!shooterBall) return;
    const p = powerOverride != null ? Math.max(0.25, Math.min(1, powerOverride)) : Math.max(0.32, plungerCharge);
    const speed = 25 + p * 16.5;
    shooterBall.body.setLinvel({ x: 0, y: 0, z: -speed }, true);
    shooterBall.inShooter = false;
    waitingForPlunge = false;
    plungerCharge = 0;
    plungerCharging = false;
    ballSaveTimer = 8.0; // 8s Signal Lock ball save
    audio.plunger();
    if (elPlungerFill) elPlungerFill.style.height = "0%";
    updateHud();
  }

  function triggerMultiball() {
    multiballActive = true;
    addScore(3000);
    audio.multiball();
    showCallout("PRIME TIME MULTIBALL! 2X");
    spawnBall(0.0, -7.8, (Math.random() - 0.5) * 4, 6.5, false);
    resetTargets();
  }

  // v59: stronger directional nudge. Wakes sleeping bodies, lifts the ball up-table and
  // pushes it sideways so a resting or wedged ball breaks free.
  function triggerNudge(dir = 0) {
    if (gameOver || paused || waitingForPlunge || tilted) return;
    audio.unlock();
    shakeTime = 0.22;
    const d = dir < 0 ? -1 : (dir > 0 ? 1 : (Math.random() < 0.5 ? -1 : 1));
    balls.forEach(b => {
      if (b.inShooter) return;
      try { b.body.wakeUp(); } catch (e) {}
      const v = b.body.linvel();
      const side = dir === 0 ? d * (3.2 + Math.random() * 1.6) : d * 6.2;
      b.body.setLinvel({ x: v.x * 0.4 + side, y: 0, z: Math.min(v.z, 0) * 0.3 - 8.5 }, true);
      b.stillTime = 0;
    });
    tiltDanger += 0.2;
    if (tiltDanger >= 1.0) {
      tilted = true;
      tiltDanger = 1.0;
      leftFlipper.pressed = false;
      rightFlipper.pressed = false;
      // Tilt only costs this ball's bonus points; the ball drains normally.
      const lost = Math.min(score, tiltBallBonus);
      score -= lost;
      tiltBallBonus = 0;
      audio.tilt();
      showCallout(lost > 0 ? "TILT! BALL BONUS LOST (-" + lost.toLocaleString() + ")" : "TILT! FLIPPERS OFF FOR THIS BALL", true);
      updateHud();
    } else if (tiltDanger >= 0.55) {
      audio.nudge();
      showCallout("DANGER! EASY ON THE NUDGE", true);
    } else {
      audio.nudge();
      showCallout(dir < 0 ? "NUDGE LEFT" : (dir > 0 ? "NUDGE RIGHT" : "NUDGE!"));
    }
    updateDangerMeter();
  }

  function updateDangerMeter() {
    const el = document.getElementById("pbDangerFill");
    const box = document.getElementById("pbDanger");
    if (el) el.style.width = Math.round(Math.min(1, tiltDanger) * 100) + "%";
    if (box) {
      box.classList.toggle("warn", tiltDanger >= 0.55 && !tilted);
      box.classList.toggle("tilt", tilted);
    }
  }

  // v59: automatic stuck-ball rescue
  function rescueToShooter(b) {
    rescueCount++;
    removeBall(b);
    if (balls.length === 0) {
      multiballActive = false;
      tilted = false;
      tiltDanger = 0;
      showCallout("SIGNAL RESTORED - BALL SAVED, LAUNCH AGAIN!");
      audio.bonus();
      readyShooterBall();
    } else {
      showCallout("SIGNAL RESTORED");
    }
  }

  function startNewGame() {
    while (balls.length) removeBall(balls[0]);
    score = 0;
    ballNum = 1;
    multiplier = 1;
    comboCount = 0;
    comboTimer = 0;
    multiballActive = false;
    tilted = false;
    tiltDanger = 0;
    gameOver = false;
    paused = false;
    resetRollovers();
    resetTargets();
    host.hideModal();
    readyShooterBall();
    showCallout("BALL 1 — PULL TO LAUNCH!");
  }

  function finishGame() {
    gameOver = true;
    waitingForPlunge = false;
    const tickets = host.onGameOver ? host.onGameOver(score) : 0;
    best = host.saveBest(score);
    updateHud();
    host.showModal(
      '<h2>Broadcast Complete!</h2>' +
      '<div class="pb-score-big">' + score.toLocaleString() + '</div>' +
      '<p>Personal Best: <b>' + best.toLocaleString() + '</b>' +
      (tickets ? ' &nbsp;·&nbsp; Arcade Tickets Earned: <b>+' + tickets + ' 🎟️</b>' : '') + '</p>' +
      '<div class="pb-card-actions">' +
        '<button id="pbPlayAgain" class="pb-btn primary" type="button">Play Again</button>' +
        '<button id="pbOverExit" class="pb-btn exit" type="button">Exit</button>' +
      '</div>'
    );
    const pa = document.getElementById("pbPlayAgain");
    const ex = document.getElementById("pbOverExit");
    if (pa) pa.onclick = startNewGame;
    if (ex) ex.onclick = host.onExit;
  }

  function showHowToPlay(isFirst = false) {
    paused = true;
    updateHud();
    host.showModal(
      '<h2>Channel 99 Pinball</h2>' +
      '<p>Real 3D physics pinball tuned to EdgeVision&apos;s retro TV arcade.</p>' +
      '<ul>' +
        '<li><b>Touch (Phone &amp; iPad):</b> Tap &amp; hold the <b>left half</b> for Left Flipper, <b>right half</b> for Right Flipper. Pull down or hold the golden <b>LAUNCH</b> pad to fire the plunger.</li>' +
        '<li><b>Nudge:</b> Use the <b>◀ NUDGE ▶</b> buttons, <b>swipe up</b> or <b>swipe sideways</b> on the table, or tap with <b>two fingers</b>. Keyboard: <b>W / Up</b> = Nudge, <b>Q</b> / <b>E</b> = Nudge left / right. Watch the <b>DANGER</b> meter: several quick nudges in a row cause a TILT, which only costs that ball&apos;s bonus. Flippers always return on the next ball.</li>' +
        '<li><b>Keyboard:</b> <b>Left / Z / A</b> = Left Flipper, <b>Right / / / D</b> = Right Flipper, hold &amp; release <b>Space / Down</b> = Plunger.</li>' +
        '<li><b>Scoring:</b> Light top <b>C-H-9</b> lanes for 2X–5X Multiplier. Hit all 4 <b>T-U-N-E</b> targets to unleash <b>Prime Time Multiball!</b> Shoot the left <b>Orbit</b> for combo points.</li>' +
      '</ul>' +
      '<div class="pb-card-actions">' +
        '<button id="pbResumeBtn" class="pb-btn primary" type="button">' + (isFirst ? "Start Game" : "Resume") + '</button>' +
        '<button id="pbRestartBtn" class="pb-btn" type="button">New Game</button>' +
      '</div>'
    );
    const r = document.getElementById("pbResumeBtn");
    const n = document.getElementById("pbRestartBtn");
    if (r) r.onclick = () => { paused = false; host.hideModal(); updateHud(); audio.unlock(); };
    if (n) n.onclick = () => { audio.unlock(); startNewGame(); };
  }

  // ---------- Adaptive Camera (Desktop, iPad, Portrait Phone) ----------
  function resize() {
    const w = Math.max(1, wrap.clientWidth);
    const h = Math.max(1, wrap.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    if (camera.aspect < 0.72) {
      // Portrait phone: steeper, zoomed-in view so entire playfield fills width cleanly
      camera.fov = 48;
      camera.position.set(0.3, 18.8, 13.8);
      camera.lookAt(0.3, 0.2, 0.6);
    } else if (camera.aspect < 1.15) {
      // Tablet / iPad
      camera.fov = 45;
      camera.position.set(0.3, 18.4, 14.8);
      camera.lookAt(0.3, 0.2, 0.7);
    } else {
      // Desktop widescreen
      camera.fov = 43;
      camera.position.set(0.3, 18.2, 15.0);
      camera.lookAt(0.3, 0.2, 0.5);
    }
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener("resize", resize);

  // ---------- Controls (Keyboard + Multi-Touch + Pull Plunger) ----------
  function setFlipper(side, down) {
    if (tilted && down) return;
    const f = side === "L" ? leftFlipper : rightFlipper;
    if (down && !f.pressed) { audio.unlock(); audio.flipper(); }
    f.pressed = !!down;
  }

  function onKeyDown(e) {
    if (host.overlay.hidden) return;
    const k = e.key;
    if (k === "Escape") { e.preventDefault(); host.onExit(); return; }
    if (k === "h" || k === "H" || k === "p" || k === "P") {
      e.preventDefault();
      if (paused) { paused = false; host.hideModal(); updateHud(); }
      else showHowToPlay(false);
      return;
    }
    if (paused || gameOver) return;
    if (k === "ArrowLeft" || k === "z" || k === "Z" || k === "a" || k === "A" || e.code === "ShiftLeft") {
      e.preventDefault(); setFlipper("L", true);
    } else if (k === "ArrowRight" || k === "/" || k === "d" || k === "D" || e.code === "ShiftRight") {
      e.preventDefault(); setFlipper("R", true);
    } else if (k === " " || k === "ArrowDown" || k === "Enter") {
      e.preventDefault();
      if (waitingForPlunge) { audio.unlock(); plungerCharging = true; }
    } else if (k === "ArrowUp" || k === "w" || k === "W") {
      e.preventDefault(); if (!e.repeat) triggerNudge(0);
    } else if (k === "q" || k === "Q" || k === ",") {
      e.preventDefault(); if (!e.repeat) triggerNudge(-1);
    } else if (k === "e" || k === "E" || k === ".") {
      e.preventDefault(); if (!e.repeat) triggerNudge(1);
    }
  }
  function onKeyUp(e) {
    const k = e.key;
    if (k === "ArrowLeft" || k === "z" || k === "Z" || k === "a" || k === "A" || e.code === "ShiftLeft") setFlipper("L", false);
    else if (k === "ArrowRight" || k === "/" || k === "d" || k === "D" || e.code === "ShiftRight") setFlipper("R", false);
    else if (k === " " || k === "ArrowDown" || k === "Enter") {
      if (plungerCharging) launchPlunger();
    }
  }
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  // Multi-touch / Pointer flipper controls on canvas
  const activePointers = new Map(); // pointerId -> "L" | "R"
  const pointerStart = new Map(); // pointerId -> { x, y, t, nudged }
  let twoFingerTap = null;
  function syncPointerFlippers() {
    let l = false, r = false;
    activePointers.forEach(s => { if (s === "L") l = true; else if (s === "R") r = true; });
    setFlipper("L", l);
    setFlipper("R", r);
  }
  function onCanvasPointerDown(e) {
    if (paused || gameOver) return;
    audio.unlock();
    const rect = renderer.domElement.getBoundingClientRect();
    const side = (e.clientX - rect.left) < rect.width * 0.5 ? "L" : "R";
    activePointers.set(e.pointerId, side);
    pointerStart.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now(), nudged: false });
    if (e.pointerType !== "mouse") {
      if (activePointers.size === 2) twoFingerTap = { t: performance.now(), moved: false };
      else if (activePointers.size > 2) twoFingerTap = null;
    }
    syncPointerFlippers();
  }
  function onCanvasPointerMove(e) {
    const st = pointerStart.get(e.pointerId);
    if (!st || st.nudged || paused || gameOver) return;
    const dx = e.clientX - st.x, dy = e.clientY - st.y;
    if (twoFingerTap && Math.hypot(dx, dy) > 14) twoFingerTap.moved = true;
    if (performance.now() - st.t > 450) return;
    if (dy < -42 && Math.abs(dx) < Math.abs(dy) * 0.9) {
      st.nudged = true; triggerNudge(0);
    } else if (Math.abs(dx) > 56 && Math.abs(dy) < Math.abs(dx) * 0.6 && activePointers.size === 1) {
      st.nudged = true; triggerNudge(dx < 0 ? -1 : 1);
    }
  }
  renderer.domElement.addEventListener("pointermove", onCanvasPointerMove);
  function onCanvasPointerUp(e) {
    if (activePointers.has(e.pointerId)) {
      activePointers.delete(e.pointerId);
      pointerStart.delete(e.pointerId);
      if (twoFingerTap && activePointers.size === 0) {
        if (!twoFingerTap.moved && performance.now() - twoFingerTap.t < 320) triggerNudge(0);
        twoFingerTap = null;
      }
      syncPointerFlippers();
    }
  }
  renderer.domElement.addEventListener("pointerdown", onCanvasPointerDown);
  window.addEventListener("pointerup", onCanvasPointerUp);
  window.addEventListener("pointercancel", onCanvasPointerUp);

  // Touch Plunger Pad (pull down OR hold & release!)
  let plungerDragStartY = null;
  function onPlungerDown(e) {
    e.stopPropagation();
    e.preventDefault();
    if (!waitingForPlunge || paused || gameOver) return;
    audio.unlock();
    plungerDragStartY = e.clientY;
    plungerCharging = true;
    try { elPlungerPad.setPointerCapture(e.pointerId); } catch (err) {}
  }
  function onPlungerMove(e) {
    if (plungerDragStartY == null) return;
    const dy = Math.max(0, e.clientY - plungerDragStartY);
    if (dy > 6) {
      plungerCharge = Math.max(plungerCharge, Math.min(1, dy / 95));
      if (elPlungerFill) elPlungerFill.style.height = Math.round(plungerCharge * 100) + "%";
    }
  }
  function onPlungerUp(e) {
    if (plungerDragStartY == null) return;
    plungerDragStartY = null;
    if (plungerCharging) launchPlunger();
  }
  if (elPlungerPad) {
    elPlungerPad.addEventListener("pointerdown", onPlungerDown);
    elPlungerPad.addEventListener("pointermove", onPlungerMove);
    elPlungerPad.addEventListener("pointerup", onPlungerUp);
    elPlungerPad.addEventListener("pointercancel", onPlungerUp);
  }

  // HUD Buttons
  const soundBtn = document.getElementById("pbSoundBtn");
  const helpBtn = document.getElementById("pbHelpBtn");
  const nudgeBtn = document.getElementById("pbNudgeBtn");
  if (soundBtn) soundBtn.onclick = () => {
    audio.muted = !audio.muted;
    soundBtn.textContent = audio.muted ? "Mute" : "SFX";
  };
  if (helpBtn) helpBtn.onclick = () => showHowToPlay(false);
  if (nudgeBtn) nudgeBtn.onclick = () => triggerNudge(0);
  const bindNudge = (id, dir) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); triggerNudge(dir); });
  };
  bindNudge("pbNudgeL", -1);
  bindNudge("pbNudgeUp", 0);
  bindNudge("pbNudgeR", 1);

  // ---------- Physics Step & Collision Handling ----------
  const FIXED_DT = 1 / 120;
  let accum = 0;
  let lastTime = performance.now();
  let rafId = 0;

  function handleCollision(h1, h2, started) {
    if (!started) return;
    const m1 = colliderMeta.get(h1);
    const m2 = colliderMeta.get(h2);
    if (!m1 || !m2) return;
    const ballMeta = m1.type === "ball" ? m1 : (m2.type === "ball" ? m2 : null);
    const other = ballMeta === m1 ? m2 : m1;
    if (!ballMeta || !other) return;
    const bObj = ballMeta.obj;

    if (other.type === "bumper") {
      const bm = other.obj;
      const bp = bObj.body.translation();
      const dx = bp.x - bm.spec.x, dz = bp.z - bm.spec.z;
      const d = Math.hypot(dx, dz) || 1;
      bObj.body.setLinvel({ x: (dx / d) * 16.5, y: 0, z: (dz / d) * 16.5 }, true);
      bm.flash = 1.0;
      comboCount++;
      comboTimer = 2.6;
      addScore(250);
      audio.bumper(comboCount);
    } else if (other.type === "slingshot") {
      const sl = other.obj;
      bObj.body.setLinvel({ x: sl.nx * 15.2, y: 0, z: sl.nz * 15.2 }, true);
      sl.flash = 1.0;
      addScore(150);
      audio.slingshot();
    } else if (other.type === "rollover") {
      const r = rollovers[other.idx];
      if (!r.lit) {
        r.lit = true;
        r.ledMat.emissiveIntensity = 1.4;
        addScore(350);
        audio.rollover(other.idx);
        if (rollovers.every(x => x.lit)) {
          multiplier = Math.min(5, multiplier + 1);
          addScore(2500);
          audio.bonus();
          showCallout("PRIME TIME " + multiplier + "X!");
          setTimeout(resetRollovers, 800);
        }
      } else {
        addScore(100);
      }
    } else if (other.type === "orbit") {
      addScore(1500);
      orbitMat.emissiveIntensity = 1.8;
      setTimeout(() => { orbitMat.emissiveIntensity = 0.4; }, 350);
      audio.orbit();
      showCallout("BROADCAST ORBIT +1,500!");
    } else if (other.type === "target") {
      const t = other.obj;
      t.flash = 1.0;
      if (!t.lit) {
        t.lit = true;
        t.mat.emissiveIntensity = 1.3;
        t.ledMat.emissiveIntensity = 1.4;
        addScore(500);
        audio.target();
        if (targets.every(x => x.lit)) triggerMultiball();
      } else {
        addScore(200);
        audio.target();
      }
    } else if (other.type === "flipper") {
      const fl = other.obj;
      // Add crisp upward velocity kick when ball hits an actively rising flipper
      const rising = fl.isL ? (fl.angularVel > 1.0) : (fl.angularVel < -1.0);
      if (rising && !tilted) {
        const bp = bObj.body.translation();
        const lever = Math.max(0.4, Math.min(1.25, Math.hypot(bp.x - fl.pivotX, bp.z - fl.pivotZ) / fl.len));
        const aimX = (bp.x - fl.pivotX) * (fl.isL ? 2.6 : 2.6) + (fl.isL ? 1.8 : -1.8);
        bObj.body.setLinvel({ x: aimX * lever, y: 0, z: -(16.5 + lever * 9.5) }, true);
      }
    }
  }

  function stepPhysics(dt) {
    // Update flippers smoothly
    const FLIP_SPEED = 24.0;
    for (const f of flippers) {
      f.prevAngle = f.angle;
      const target = (f.pressed && !tilted) ? f.upAngle : f.restAngle;
      const diff = target - f.angle;
      const maxStep = FLIP_SPEED * dt;
      if (Math.abs(diff) <= maxStep) f.angle = target;
      else f.angle += Math.sign(diff) * maxStep;
      f.angularVel = (f.angle - f.prevAngle) / dt;
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), f.angle);
      f.body.setNextKinematicRotation({ x: q.x, y: q.y, z: q.z, w: q.w });
    }

    world.step(eventQueue);
    eventQueue.drainCollisionEvents((h1, h2, started) => handleCollision(h1, h2, started));

    // Per-ball safeguards (keep on floor, one-way shooter gate, anti-stuck, drain check)
    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      const p = b.body.translation();
      const v = b.body.linvel();

      // Clamp vertical hop & cap extreme speed
      if (p.y > 0.6) b.body.setTranslation({ x: p.x, y: 0.42, z: p.z }, true);
      const spd = Math.hypot(v.x, v.z);
      if (spd > 44) {
        const s = 44 / spd;
        b.body.setLinvel({ x: v.x * s, y: 0, z: v.z * s }, true);
      }

      // Track leaving shooter lane + soft one-way gate
      if (!b.leftShooter && p.x < 4.15) b.leftShooter = true;
      // v59: only act on balls inside the shooter lane (x > 4.54). The old threshold (4.25)
      // caught balls resting on the playfield side of the top-right deflector and kept
      // shoving them back into it, trapping them at ~(4.25, -4.99).
      // v59: the old soft gate reversed a returning ball's sideways speed at the top of the
      // shooter lane, which parked it against the divider cap at ~(4.6, -4.3). A ball that
      // comes back into the lane now simply rolls down it and is handed back to the plunger
      // (see "shooter lane return" below), so nothing can rest up here.

      // v59 anti-stuck: measure how long the ball stays within a small radius (catches
      // jittering balls the old speed check missed). Outside shooter lane & flipper cradle:
      // 2.5 s -> automatic kick up-table; still stuck ~1.3 s later -> return to plunger lane
      // as a ball save ("SIGNAL RESTORED").
      {
        // Only a ball waiting on the plunger is exempt; a ball that rolled back into the
        // shooter lane (or sits on the divider top) is still checked.
        const inLane = b.inShooter || waitingForPlunge || (!b.leftShooter && p.x > 4.54);
        const heldByFlipper = (leftFlipper.pressed || rightFlipper.pressed) && !tilted;
        // Cradle = ball resting on a raised flipper, between the flipper bases. (The old
        // check read b.x/b.z, which the ball object does not have, so it never matched.)
        const inCradle = p.z > 6.0 && p.x > -1.75 && p.x < 1.25 && heldByFlipper;
        // Behind a raised flipper base the ball can wedge at ~(1.98, 6.4) / ~(-2.48, 6.4);
        // free it sooner than the general 2.5 s rescue.
        const nearBase = p.z > 5.9 && p.z < 6.8 && ((p.x > 1.45 && p.x < 2.45) || (p.x < -1.95 && p.x > -2.95));
        const kickAfter = nearBase ? 0.8 : 2.5;
        const drift = Math.hypot(p.x - b.anchorX, p.z - b.anchorZ);
        if (inLane || inCradle) {
          b.stillTime = 0; b.kicks = 0; b.anchorX = p.x; b.anchorZ = p.z;
        } else if (drift > 0.32) {
          b.anchorX = p.x; b.anchorZ = p.z;
          b.stillTime = 0;
        } else {
          b.stillTime += dt;
        }
        if (b.kicks > 0) b.kickAge += dt;
        if (b.kicks === 0 && b.stillTime > kickAfter) {
          kickCount++;
          b.kicks = 1; b.kickAge = 0; b.stillTime = 0;
          b.kickX = p.x; b.kickZ = p.z;
          b.anchorX = p.x; b.anchorZ = p.z;
          try { b.body.wakeUp(); } catch (e) {}
          const towardCenter = p.x < -0.25 ? 1 : -1;
          b.body.setLinvel({ x: towardCenter * 4.5, y: 0, z: -9.0 }, true);
          shakeTime = 0.15;
        } else if (b.kicks >= 1 && b.kickAge > 1.5) {
          // Freed only if the ball actually travelled away from where it was kicked.
          if (Math.hypot(p.x - b.kickX, p.z - b.kickZ) < 1.2) {
            rescueToShooter(b);
            continue;
          }
          b.kicks = 0;
        }
      }

      // v59 shooter lane return: a ball in play that rolled back down the shooter lane
      // rests on the plunger. Hand it back to the player instead of leaving it there.
      if (!waitingForPlunge && !b.inShooter && b.leftShooter && p.x > 4.56 && p.z > 7.6 && Math.hypot(v.x, v.z) < 1.2) {
        b.laneReturnTime = (b.laneReturnTime || 0) + dt;
        if (b.laneReturnTime > 0.35) {
          b.laneReturnTime = 0;
          if (balls.length === 1) {
            removeBall(b);
            multiballActive = false;
            showCallout("BACK IN THE SHOOTER LANE - LAUNCH AGAIN!");
            readyShooterBall();
            continue;
          } else {
            // Multiball: send this ball back up the lane onto the playfield.
            b.body.setLinvel({ x: 0, y: 0, z: -34 }, true);
          }
        }
      } else {
        b.laneReturnTime = 0;
      }

      // Drain check
      if (p.z > 9.35) {
        removeBall(b);
        if (balls.length === 0) {
          multiballActive = false;
          if (ballSaveTimer > 0) {
            showCallout("SIGNAL SAVED! FREE RELAUNCH");
            audio.bonus();
            readyShooterBall();
          } else if (ballNum < MAX_BALLS) {
            ballNum++;
            audio.drain();
            showCallout("BALL " + ballNum + " — PULL TO LAUNCH!");
            readyShooterBall();
          } else {
            audio.drain();
            finishGame();
          }
        } else if (balls.length === 1) {
          multiballActive = false;
        }
      }
    }
  }

  function animate(now) {
    if (destroyed) return;
    rafId = requestAnimationFrame(animate);

    const frameDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    // Track FPS
    fpsFrames++;
    if (now - fpsClock >= 500) {
      fps = Math.round((fpsFrames * 1000) / (now - fpsClock));
      fpsFrames = 0;
      fpsClock = now;
    }

    if (!paused && !gameOver) {
      if (plungerCharging && waitingForPlunge) {
        plungerCharge = Math.min(1, plungerCharge + frameDt * 0.95);
        if (elPlungerFill) elPlungerFill.style.height = Math.round(plungerCharge * 100) + "%";
      }
      if (ballSaveTimer > 0) ballSaveTimer = Math.max(0, ballSaveTimer - frameDt);
      if (comboTimer > 0) {
        comboTimer -= frameDt;
        if (comboTimer <= 0) comboCount = 0;
      }
      if (tiltDanger > 0 && !tilted) {
        tiltDanger = Math.max(0, tiltDanger - frameDt * 0.11);
        updateDangerMeter();
      }

      accum += frameDt;
      let steps = 0;
      while (accum >= FIXED_DT && steps < 4) {
        stepPhysics(FIXED_DT);
        accum -= FIXED_DT;
        steps++;
      }
    }

    // Sync Three.js meshes from Rapier bodies
    for (const f of flippers) f.group.rotation.y = f.angle;
    for (const b of balls) {
      const p = b.body.translation();
      b.mesh.position.set(p.x, Math.max(BALL_R, p.y), p.z);
    }
    plungerGroup.position.z = 7.35 + plungerCharge * 1.45;

    // Animate bumper, slingshot & target flashes
    for (const bm of bumpers) {
      if (bm.flash > 0) {
        bm.flash = Math.max(0, bm.flash - frameDt * 5.5);
        const s = 1 + bm.flash * 0.16;
        bm.group.scale.set(s, 1, s);
        bm.capMat.emissiveIntensity = 0.55 + bm.flash * 1.8;
      }
    }
    for (const sl of slingshots) {
      if (sl.flash > 0) {
        sl.flash = Math.max(0, sl.flash - frameDt * 6.0);
        sl.mat.emissiveIntensity = 0.35 + sl.flash * 1.9;
      }
    }
    for (const t of targets) {
      if (t.flash > 0) {
        t.flash = Math.max(0, t.flash - frameDt * 5.0);
        t.mat.emissiveIntensity = (t.lit ? 1.3 : 0.2) + t.flash * 1.2;
      }
    }

    // Ambient neon pulse & nudge camera shake
    const tSec = now * 0.001;
    neonPink.intensity = multiballActive ? 2.8 + Math.sin(tSec * 14) * 1.1 : 2.3 + Math.sin(tSec * 2.2) * 0.3;
    neonCyan.intensity = multiballActive ? 2.8 + Math.cos(tSec * 14) * 1.1 : 2.3 + Math.cos(tSec * 2.0) * 0.3;

    if (shakeTime > 0) {
      shakeTime = Math.max(0, shakeTime - frameDt);
      camera.position.x = 0.3 + (Math.random() - 0.5) * 0.35;
    } else {
      camera.position.x = 0.3;
    }

    renderer.render(scene, camera);
  }

  // Start initial ball & show How to Play on first launch
  readyShooterBall();
  updateHud();
  lastTime = performance.now();
  rafId = requestAnimationFrame(animate);
  showHowToPlay(true);

  return {
    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(calloutTimer);
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("pointerup", onCanvasPointerUp);
      window.removeEventListener("pointercancel", onCanvasPointerUp);
      renderer.domElement.removeEventListener("pointerdown", onCanvasPointerDown);
      if (elPlungerPad) {
        elPlungerPad.removeEventListener("pointerdown", onPlungerDown);
        elPlungerPad.removeEventListener("pointermove", onPlungerMove);
        elPlungerPad.removeEventListener("pointerup", onPlungerUp);
        elPlungerPad.removeEventListener("pointercancel", onPlungerUp);
      }
      try { pfTex.dispose(); bgTex.dispose(); renderer.dispose(); } catch (e) {}
      try { world.free(); eventQueue.free(); } catch (e) {}
      wrap.innerHTML = "";
    },
    setFlipper,
    launchPlunger,
    nudge: triggerNudge,
    resume() { paused = false; host.hideModal(); updateHud(); },
    startNewGame,
    forceDrainAll() {
      ballSaveTimer = 0;
      ballNum = MAX_BALLS;
      balls.forEach(b => b.body.setTranslation({ x: -0.25, y: BALL_R, z: 9.6 }, true));
    },
    // Debug/soak-test hooks (used by automated QA only)
    debugStep(seconds, onStep) {
      const n = Math.round(seconds / FIXED_DT);
      for (let i = 0; i < n; i++) {
        if (onStep) onStep(i * FIXED_DT);
        if (paused || gameOver) break;
        stepPhysics(FIXED_DT);
        if (ballSaveTimer > 0) ballSaveTimer = Math.max(0, ballSaveTimer - FIXED_DT);
        if (tiltDanger > 0 && !tilted) tiltDanger = Math.max(0, tiltDanger - FIXED_DT * 0.11);
      }
    },
    debugBalls() {
      return balls.map(b => { const p = b.body.translation(); const v = b.body.linvel(); return { x: p.x, y: p.y, z: p.z, vx: v.x, vz: v.z, inShooter: b.inShooter, stuckTime: b.stuckTime }; });
    },
    debugPlaceBall(x, z, vx = 0, vz = 0) {
      while (balls.length) removeBall(balls[0]);
      waitingForPlunge = false;
      return spawnBall(x, z, vx, vz, false) ? true : false;
    },
    debugSetBallSave(t) { ballSaveTimer = t; },
    getDebugState() {
      return {
        score,
        best,
        ball: ballNum,
        maxBalls: MAX_BALLS,
        multiplier,
        ballsInPlay: balls.length,
        ballPositions: balls.map(b => { const p = b.body.translation(); return { x: +p.x.toFixed(2), z: +p.z.toFixed(2) }; }),
        waitingForPlunge,
        leftFlipperAngle: +leftFlipper.angle.toFixed(3),
        rightFlipperAngle: +rightFlipper.angle.toFixed(3),
        fps,
        paused,
        gameOver,
        multiball: multiballActive,
        tilted,
        tiltDanger: +tiltDanger.toFixed(3),
        rescues: rescueCount,
        kicks: kickCount,
        ballBonus: tiltBallBonus
      };
    }
  };
}
