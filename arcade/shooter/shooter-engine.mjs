/* Signal Breach — Original 3D Tactical FPS Engine
   Powered by locally vendored Three.js (MIT).
   Kids Mode safe: rogue broadcast robots & drones burst into electric sparks & metal debris (no blood/gore). */
import * as THREE from "../pinball/vendor/three.module.js";

// ---------- Procedural WebAudio Tactical SFX ----------
class ShooterAudio {
  constructor() { this.ctx = null; this.muted = false; }
  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
  }
  noise(dur, freq = 900, vol = 0.14) {
    if (this.muted || !this.ctx) return;
    try {
      const sr = this.ctx.sampleRate;
      const len = Math.max(1, Math.floor(sr * dur));
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filt = this.ctx.createBiquadFilter();
      filt.type = "bandpass";
      filt.frequency.value = freq;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
      src.connect(filt); filt.connect(gain); gain.connect(this.ctx.destination);
      src.start();
    } catch (e) {}
  }
  tone(freq, dur, type = "sawtooth", vol = 0.12, endFreq = null) {
    if (this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(g); g.connect(this.ctx.destination);
      osc.start(now); osc.stop(now + dur + 0.01);
    } catch (e) {}
  }
  shot(wpnIdx) {
    if (wpnIdx === 0) { this.noise(0.08, 1200, 0.16); this.tone(190, 0.07, "sawtooth", 0.12, 55); }
    else if (wpnIdx === 1) { this.noise(0.06, 1750, 0.14); this.tone(260, 0.05, "square", 0.09, 95); }
    else { this.noise(0.09, 950, 0.17); this.tone(160, 0.08, "triangle", 0.14, 48); }
  }
  hit(crit = false) { this.tone(crit ? 1500 : 1050, 0.045, "triangle", crit ? 0.16 : 0.1, crit ? 900 : 650); }
  robotExplode() { this.noise(0.28, 520, 0.2); this.tone(180, 0.26, "sawtooth", 0.15, 38); }
  reload() { this.tone(420, 0.06, "square", 0.07, 260); setTimeout(() => this.tone(620, 0.07, "square", 0.08, 860), 220); }
  emp() { this.noise(0.35, 700, 0.22); this.tone(680, 0.42, "sine", 0.18, 65); }
  melee() { this.noise(0.11, 600, 0.15); this.tone(140, 0.1, "triangle", 0.12, 50); }
  hurt() { this.tone(130, 0.14, "sawtooth", 0.16, 55); }
  wave() { [440, 554, 659, 880].forEach((f, i) => setTimeout(() => this.tone(f, 0.13, "triangle", 0.12), i * 80)); }
}

// ---------- Procedural Studio Textures ----------
function makeFloorTex() {
  const cv = document.createElement("canvas");
  cv.width = 512; cv.height = 512;
  const ctx = cv.getContext("2d");
  ctx.fillStyle = "#161d2b";
  ctx.fillRect(0, 0, 512, 512);
  // Tile grid & subtle concrete grain
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? "rgba(255,255,255,0.025)" : "rgba(0,0,0,0.04)";
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
  }
  ctx.strokeStyle = "#243248";
  ctx.lineWidth = 4;
  for (let p = 0; p <= 512; p += 128) {
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(512, p); ctx.stroke();
  }
  ctx.strokeStyle = "rgba(43, 232, 255, 0.18)";
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, 504, 504);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(14, 14);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeWallTex() {
  const cv = document.createElement("canvas");
  cv.width = 512; cv.height = 512;
  const ctx = cv.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, "#141b2c");
  g.addColorStop(1, "#0d1320");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = "#24344e";
  ctx.lineWidth = 4;
  for (let x = 0; x <= 512; x += 64) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 512); ctx.stroke();
  }
  // Neon cyan broadcast stripe
  ctx.fillStyle = "#2be8ff";
  ctx.fillRect(0, 210, 512, 10);
  ctx.fillStyle = "rgba(255, 63, 164, 0.65)";
  ctx.fillRect(0, 228, 512, 5);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(8, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeCrateTex() {
  const cv = document.createElement("canvas");
  cv.width = 256; cv.height = 256;
  const ctx = cv.getContext("2d");
  ctx.fillStyle = "#222c3e";
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = "#3a4c6b";
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 240, 240);
  // Hazard stripe band
  ctx.save();
  ctx.beginPath(); ctx.rect(14, 196, 228, 36); ctx.clip();
  ctx.fillStyle = "#ffcf56";
  ctx.fillRect(14, 196, 228, 36);
  ctx.fillStyle = "#181d26";
  for (let x = -40; x < 300; x += 32) {
    ctx.beginPath(); ctx.moveTo(x, 196); ctx.lineTo(x + 16, 196); ctx.lineTo(x + 4, 232); ctx.lineTo(x - 12, 232); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = "#79e4ff";
  ctx.font = "900 32px monospace";
  ctx.textAlign = "center";
  ctx.fillText("STUDIO 99", 128, 120);
  ctx.fillStyle = "#ff5cb8";
  ctx.font = "900 18px monospace";
  ctx.fillText("BROADCAST GEAR", 128, 152);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeBannerTex() {
  const cv = document.createElement("canvas");
  cv.width = 1024; cv.height = 256;
  const ctx = cv.getContext("2d");
  ctx.fillStyle = "#0a1222";
  ctx.fillRect(0, 0, 1024, 256);
  ctx.strokeStyle = "#ff3fa4";
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 1004, 236);
  ctx.fillStyle = "#ff3b5c";
  ctx.beginPath(); ctx.arc(92, 128, 28, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 76px 'Trebuchet MS', sans-serif";
  ctx.fillText("ON AIR  ·  STUDIO LOT 99", 148, 154);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- Weapon Definitions ----------
const WEAPONS = [
  {
    id: "rifle", name: "VX-47 PULSE RIFLE", mag: 30, rpm: 600, auto: true,
    dmg: 28, critMult: 2.0, reloadSec: 1.45, spreadHip: 0.018, spreadAds: 0.004,
    adsFov: 48, recoilPitch: 0.014, recoilKick: 0.055, color: 0x2be8ff,
    hipPos: new THREE.Vector3(0.24, -0.22, -0.44), adsPos: new THREE.Vector3(0, -0.090, -0.26)
  },
  {
    id: "smg", name: "K-9 SCATTER CARBINE", mag: 24, rpm: 840, auto: true,
    dmg: 21, critMult: 1.85, reloadSec: 1.15, spreadHip: 0.028, spreadAds: 0.009,
    adsFov: 54, recoilPitch: 0.011, recoilKick: 0.04, color: 0xff3fa4,
    hipPos: new THREE.Vector3(0.23, -0.22, -0.40), adsPos: new THREE.Vector3(0, -0.090, -0.24)
  },
  {
    id: "pistol", name: "M-99 SIDEARM", mag: 12, rpm: 360, auto: false,
    dmg: 42, critMult: 2.1, reloadSec: 0.9, spreadHip: 0.014, spreadAds: 0.003,
    adsFov: 58, recoilPitch: 0.022, recoilKick: 0.065, color: 0xffcf56,
    hipPos: new THREE.Vector3(0.21, -0.21, -0.38), adsPos: new THREE.Vector3(0, -0.090, -0.25)
  }
];

function buildWeaponMesh(wSpec) {
  const g = new THREE.Group();
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1c2433, metalness: 0.78, roughness: 0.28 });
  const gunMetal = new THREE.MeshStandardMaterial({ color: 0x38465e, metalness: 0.85, roughness: 0.22 });
  const accent = new THREE.MeshStandardMaterial({ color: wSpec.color, emissive: wSpec.color, emissiveIntensity: 0.9, roughness: 0.2 });

  const isPistol = wSpec.id === "pistol";
  const bodyLen = isPistol ? 0.26 : (wSpec.id === "smg" ? 0.42 : 0.56);

  // Receiver
  const rec = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.095, bodyLen), darkMetal);
  g.add(rec);
  // Top rail
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.02, bodyLen * 0.82), gunMetal);
  rail.position.set(0, 0.056, -0.02);
  g.add(rail);
  // Glowing side accent strips
  const stripL = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.016, bodyLen * 0.68), accent);
  stripL.position.set(-0.04, 0.012, -0.03);
  g.add(stripL);
  const stripR = stripL.clone();
  stripR.position.x = 0.04;
  g.add(stripR);

  // Barrel & muzzle
  const barrelLen = isPistol ? 0.14 : (wSpec.id === "smg" ? 0.2 : 0.3);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, barrelLen, 12), gunMetal);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.018, -bodyLen * 0.5 - barrelLen * 0.42);
  g.add(barrel);

  // Magazine
  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.042, isPistol ? 0.13 : 0.17, 0.065), gunMetal);
  mag.position.set(0, -0.1, isPistol ? 0.06 : -0.04);
  mag.rotation.x = isPistol ? 0.18 : -0.14;
  g.add(mag);

  // Hollow 4-rail Holographic Sight Housing (true see-through ADS optic!)
  const opticBase = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.009, 0.068), darkMetal);
  opticBase.position.set(0, 0.066, 0.03);
  g.add(opticBase);
  const opticTop = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.007, 0.052), darkMetal);
  opticTop.position.set(0, 0.114, 0.03);
  g.add(opticTop);
  const opticL = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.048, 0.052), darkMetal);
  opticL.position.set(-0.026, 0.090, 0.03);
  g.add(opticL);
  const opticR = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.048, 0.052), darkMetal);
  opticR.position.set(0.026, 0.090, 0.03);
  g.add(opticR);
  const sightGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.046, 0.040),
    new THREE.MeshBasicMaterial({ color: wSpec.color, transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false })
  );
  sightGlass.position.set(0, 0.090, 0.03);
  g.add(sightGlass);
  const holoRing = new THREE.Mesh(
    new THREE.RingGeometry(0.0075, 0.0092, 24),
    new THREE.MeshBasicMaterial({ color: wSpec.color, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false })
  );
  holoRing.position.set(0, 0.090, 0.031);
  g.add(holoRing);
  const holoDot = new THREE.Mesh(
    new THREE.CircleGeometry(0.0022, 12),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, depthWrite: false })
  );
  holoDot.position.set(0, 0.090, 0.032);
  g.add(holoDot);

  // 3D Additive Muzzle Flash Star
  const flashMat = new THREE.MeshBasicMaterial({ color: 0xffe680, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const flash = new THREE.Group();
  const f1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), flashMat);
  f1.scale.set(1, 1, 2.2);
  flash.add(f1);
  flash.position.set(0, 0.018, -bodyLen * 0.5 - barrelLen - 0.04);
  g.add(flash);

  return { group: g, flash, flashMat, muzzleZ: -bodyLen * 0.5 - barrelLen - 0.05 };
}

// ---------- Main Shooter Mount ----------
export async function mountShooter(host) {
  const wrap = host.canvasWrap;
  const audio = new ShooterAudio();
  let prefs = host.loadPrefs();

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  } catch (e) {
    throw new Error("WebGL context unavailable");
  }
  if (!renderer.getContext()) {
    renderer.dispose();
    throw new Error("WebGL context unavailable");
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.42;
  wrap.innerHTML = "";
  wrap.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a1120);
  scene.fog = new THREE.FogExp2(0x0a1120, 0.0145);

  const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 130);
  scene.add(camera);

  // Lighting with shadows
  scene.add(new THREE.HemisphereLight(0xc2e2ff, 0x26243d, 1.38));
  const sun = new THREE.DirectionalLight(0xfff6e8, 1.85);
  sun.position.set(18, 32, 14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 85;
  const d = 32;
  sun.shadow.camera.left = -d; sun.shadow.camera.right = d;
  sun.shadow.camera.top = d; sun.shadow.camera.bottom = -d;
  sun.shadow.bias = -0.0008;
  scene.add(sun);

  const neonLights = [
    [-14, 6.5, -14, 0x2be8ff],
    [14, 6.5, -14, 0xff3fa4],
    [-14, 6.5, 14, 0xffcf56],
    [14, 6.5, 14, 0x2be8ff]
  ];
  neonLights.forEach(([x, y, z, col]) => {
    const pl = new THREE.PointLight(col, 2.2, 28);
    pl.position.set(x, y, z);
    scene.add(pl);
  });

  // ---------- Build Studio Lot 99 Arena & AABB Colliders ----------
  const ARENA_HALF = 26;
  const colliders = []; // { minX, maxX, minZ, maxZ, maxY }
  const shotMeshes = []; // static meshes for raycast decals

  const floorTex = makeFloorTex();
  const wallTex = makeWallTex();
  const crateTex = makeCrateTex();
  const bannerTex = makeBannerTex();

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(ARENA_HALF * 2, ARENA_HALF * 2),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.55, metalness: 0.25 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  shotMeshes.push(floor);

  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.45, metalness: 0.35 });
  const crateMat = new THREE.MeshStandardMaterial({ map: crateTex, roughness: 0.4, metalness: 0.45 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x28344a, roughness: 0.35, metalness: 0.72 });
  const glowCyan = new THREE.MeshBasicMaterial({ color: 0x2be8ff });
  const glowPink = new THREE.MeshBasicMaterial({ color: 0xff3fa4 });

  function addBox(x, y, z, w, h, dep, mat, addCol = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, dep), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
    shotMeshes.push(m);
    if (addCol) {
      colliders.push({ minX: x - w * 0.5, maxX: x + w * 0.5, minZ: z - dep * 0.5, maxZ: z + dep * 0.5, maxY: y + h * 0.5 });
    }
    return m;
  }

  // Perimeter studio walls
  addBox(0, 4.5, -ARENA_HALF, ARENA_HALF * 2, 9, 1.2, wallMat);
  addBox(0, 4.5, ARENA_HALF, ARENA_HALF * 2, 9, 1.2, wallMat);
  addBox(-ARENA_HALF, 4.5, 0, 1.2, 9, ARENA_HALF * 2, wallMat);
  addBox(ARENA_HALF, 4.5, 0, 1.2, 9, ARENA_HALF * 2, wallMat);

  // "ON AIR · STUDIO LOT 99" neon wall banners
  const bannerMat = new THREE.MeshBasicMaterial({ map: bannerTex });
  const bN = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.5), bannerMat);
  bN.position.set(0, 6.2, -ARENA_HALF + 0.65);
  scene.add(bN);
  const bS = bN.clone();
  bS.position.set(0, 6.2, ARENA_HALF - 0.65);
  bS.rotation.y = Math.PI;
  scene.add(bS);

  // Overhead studio lighting trusses
  for (let z = -15; z <= 15; z += 15) {
    const truss = new THREE.Mesh(new THREE.BoxGeometry(ARENA_HALF * 1.95, 0.45, 0.45), steelMat);
    truss.position.set(0, 9.2, z);
    scene.add(truss);
    for (let x = -16; x <= 16; x += 16) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.2, 0.6), x === 0 ? glowCyan : glowPink);
      lamp.position.set(x, 8.9, z);
      scene.add(lamp);
    }
  }

  // Central Broadcast Control Tower (4 pillars + canopy + dish)
  [[-3.2, -3.2], [3.2, -3.2], [-3.2, 3.2], [3.2, 3.2]].forEach(([px, pz]) => {
    addBox(px, 2.6, pz, 1.1, 5.2, 1.1, steelMat);
  });
  addBox(0, 5.3, 0, 8.2, 0.6, 8.2, steelMat, false);
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 2.2, 1.2, 16, 1, true), steelMat);
  dish.position.set(0, 6.6, 0);
  dish.rotation.x = 0.4;
  scene.add(dish);
  const towerRing = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.16, 8.4), glowCyan);
  towerRing.position.set(0, 5.0, 0);
  scene.add(towerRing);

  // Tactical Cover Crates & L-Walls (waist-high & chest-high for real peeking!)
  addBox(-11, 1.1, -9, 3.6, 2.2, 1.6, crateMat);
  addBox(11, 1.1, -9, 3.6, 2.2, 1.6, crateMat);
  addBox(-11, 1.1, 9, 3.6, 2.2, 1.6, crateMat);
  addBox(11, 1.1, 9, 3.6, 2.2, 1.6, crateMat);
  addBox(0, 0.85, -13, 5.2, 1.7, 1.4, crateMat);
  addBox(0, 0.85, 13, 5.2, 1.7, 1.4, crateMat);
  addBox(-16, 1.5, 0, 1.5, 3.0, 6.4, steelMat);
  addBox(16, 1.5, 0, 1.5, 3.0, 6.4, steelMat);

  // ---------- First-Person Weapons attached to Camera ----------
  const weaponRig = new THREE.Group();
  camera.add(weaponRig);
  const wpnLight = new THREE.PointLight(0xffe49c, 0, 7);
  wpnLight.position.set(0.15, -0.1, -0.9);
  camera.add(wpnLight);

  const wpnModels = WEAPONS.map((w, i) => {
    const m = buildWeaponMesh(w);
    m.group.visible = i === 0;
    weaponRig.add(m.group);
    return m;
  });

  // ---------- Particle Sparks, Shell Casings, Debris, Impact Decals, EMP & Enemy Bolts ----------
  const particles = []; // { mesh, vel, life, maxLife, grav, spin }
  const sparkGeo = new THREE.BoxGeometry(0.07, 0.07, 0.16);
  const debrisGeo = new THREE.BoxGeometry(0.24, 0.18, 0.28);
  const shellGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.032, 6);
  const shellMat = new THREE.MeshStandardMaterial({ color: 0xffcf56, metalness: 0.9, roughness: 0.2 });

  function spawnSparks(pos, count = 10, color = 0xffe37a, speed = 7) {
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(sparkGeo, mat);
      m.position.copy(pos);
      scene.add(m);
      particles.push({
        mesh: m,
        vel: new THREE.Vector3((Math.random() - 0.5) * speed, Math.random() * speed * 0.7 + 1.5, (Math.random() - 0.5) * speed),
        life: 0.28 + Math.random() * 0.22,
        maxLife: 0.5,
        grav: 16,
        spin: 12
      });
    }
  }

  function spawnRobotDebris(pos, color = 0x3b4e6b) {
    const mat = new THREE.MeshStandardMaterial({ color, metalness: 0.75, roughness: 0.3 });
    for (let i = 0; i < 9; i++) {
      const m = new THREE.Mesh(debrisGeo, mat);
      m.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 0.6, Math.random() * 0.8, (Math.random() - 0.5) * 0.6));
      scene.add(m);
      particles.push({
        mesh: m,
        vel: new THREE.Vector3((Math.random() - 0.5) * 9, Math.random() * 6 + 3, (Math.random() - 0.5) * 9),
        life: 0.9 + Math.random() * 0.6,
        maxLife: 1.5,
        grav: 18,
        spin: 9
      });
    }
    spawnSparks(pos, 18, 0x2be8ff, 11);
    spawnSparks(pos, 12, 0xffcf56, 9);
  }

  function ejectShell() {
    const m = new THREE.Mesh(shellGeo, shellMat);
    const worldPos = new THREE.Vector3(0.28, -0.15, -0.35).applyMatrix4(camera.matrixWorld);
    m.position.copy(worldPos);
    scene.add(m);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    particles.push({
      mesh: m,
      vel: right.multiplyScalar(2.4 + Math.random()).add(up.multiplyScalar(1.8)),
      life: 0.55,
      maxLife: 0.55,
      grav: 12,
      spin: 22
    });
  }

  // Impact decal ring pool (40 max)
  const decals = [];
  const decalGeo = new THREE.CircleGeometry(0.11, 10);
  const decalMat = new THREE.MeshBasicMaterial({ color: 0x0b1524, polygonOffset: true, polygonOffsetFactor: -2 });
  function spawnDecal(point, normal) {
    const m = new THREE.Mesh(decalGeo, decalMat);
    m.position.copy(point).addScaledVector(normal, 0.015);
    m.lookAt(point.clone().add(normal));
    scene.add(m);
    decals.push(m);
    if (decals.length > 40) {
      const old = decals.shift();
      scene.remove(old);
    }
  }

  // ---------- v59 difficulty ----------
  // Easy is the default for first-time players and in Kids Mode. Each level ramps smoothly
  // with wave number (t = 0 on wave 1, 1 from wave 8 on).
  const DIFFS = {
    easy:   { label: "Easy",   bots: n => 2 + n,            droneFrom: 4, drones: n => Math.min(3, n - 3), heavyFrom: 6, heavies: n => Math.min(2, Math.floor((n - 4) / 2)),
              dmg: [0.40, 0.75], fire: [2.0, 1.35], aimErr: [1.9, 1.1], speed: [0.55, 0.85], telegraph: 0.9, regenDelay: 2.0, regenRate: 32, magMult: 1.6, breather: 5.0, assistAng: 0.30, assistPull: 7.5 },
    normal: { label: "Normal", bots: n => 3 + Math.round(n * 1.5), droneFrom: 3, drones: n => Math.min(4, n - 2), heavyFrom: 4, heavies: n => Math.min(3, Math.floor((n - 2) / 2)),
              dmg: [0.70, 1.0], fire: [1.45, 1.1], aimErr: [1.2, 0.7], speed: [0.8, 1.0], telegraph: 0.6, regenDelay: 3.0, regenRate: 24, magMult: 1.25, breather: 3.6, assistAng: 0.16, assistPull: 4.2 },
    hard:   { label: "Hard",   bots: n => 3 + n * 2,          droneFrom: 1, drones: n => Math.min(5, Math.floor((n + 1) * 0.9)), heavyFrom: 2, heavies: n => Math.min(3, Math.floor(n / 2)),
              dmg: [1.0, 1.2], fire: [1.0, 0.85], aimErr: [0.55, 0.4], speed: [1.0, 1.1], telegraph: 0.4, regenDelay: 4.0, regenRate: 18, magMult: 1.0, breather: 2.4, assistAng: 0.12, assistPull: 3.2 }
  };
  function kidsModeOn() { try { return document.body.classList.contains("kids-mode"); } catch (e) { return false; } }
  function pickDifficulty(pf) {
    // Saved choice wins; otherwise Easy, which is also the Kids Mode default.
    return pf && DIFFS[pf.difficulty] ? pf.difficulty : "easy";
  }
  let difficulty = "easy";
  function D() { return DIFFS[difficulty] || DIFFS.easy; }
  function rampT(n) { return Math.max(0, Math.min(1, (n - 1) / 7)); }
  function lerpRamp(pair, n) { const t = rampT(n); return pair[0] + (pair[1] - pair[0]) * t; }
  function magSize(w) { return Math.round(w.mag * D().magMult); }

  // ---------- Rogue Broadcast Robots & Drones ----------
  const enemies = [];
  const enemyBolts = [];
  const boltGeo = new THREE.SphereGeometry(0.13, 8, 8);
  const boltMat = new THREE.MeshBasicMaterial({ color: 0xff4757 });

  function createEnemy(kind, x, z) {
    const group = new THREE.Group();
    const isDrone = kind === "drone";
    const isHeavy = kind === "heavy";
    const bodyCol = isHeavy ? 0x4a2e1a : (isDrone ? 0x1d2d4a : 0x2a364c);
    const glowCol = isHeavy ? 0xffcf56 : (isDrone ? 0x2be8ff : 0xff3b5c);

    const armorMat = new THREE.MeshStandardMaterial({ color: bodyCol, metalness: 0.72, roughness: 0.3 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: glowCol, emissive: glowCol, emissiveIntensity: 1.4 });
    const hitMeshes = [];

    if (isDrone) {
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 12), armorMat);
      core.castShadow = true;
      core.userData = { isHead: true };
      group.add(core); hitMeshes.push(core);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.07, 8, 22), eyeMat);
      ring.rotation.x = Math.PI / 2;
      group.add(ring);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), eyeMat);
      eye.position.set(0, 0, 0.42);
      group.add(eye);
      group.position.set(x, 2.7, z);
    } else {
      const s = isHeavy ? 1.38 : 1.0;
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.82 * s, 0.92 * s, 0.52 * s), armorMat);
      torso.position.y = 1.25 * s;
      torso.castShadow = true;
      torso.userData = { isHead: false };
      group.add(torso); hitMeshes.push(torso);

      const coreLight = new THREE.Mesh(new THREE.BoxGeometry(0.32 * s, 0.24 * s, 0.06), eyeMat);
      coreLight.position.set(0, 1.3 * s, 0.27 * s);
      group.add(coreLight);

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.46 * s, 0.42 * s, 0.44 * s), armorMat);
      head.position.y = 1.98 * s;
      head.castShadow = true;
      head.userData = { isHead: true };
      group.add(head); hitMeshes.push(head);

      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.38 * s, 0.12 * s, 0.06), eyeMat);
      visor.position.set(0, 2.0 * s, 0.23 * s);
      group.add(visor);

      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.24 * s, 0.78 * s, 0.26 * s), armorMat);
      legL.position.set(-0.22 * s, 0.4 * s, 0);
      group.add(legL);
      const legR = legL.clone(); legR.position.x = 0.22 * s;
      group.add(legR);

      const armR = new THREE.Mesh(new THREE.BoxGeometry(0.2 * s, 0.22 * s, 0.72 * s), armorMat);
      armR.position.set(0.54 * s, 1.32 * s, 0.24 * s);
      group.add(armR);
      group.position.set(x, 0, z);
    }

    scene.add(group);
    const maxHp = isHeavy ? 210 : (isDrone ? 55 : 85);
    const eObj = {
      kind, group, hitMeshes, armorMat,
      hp: maxHp, maxHp,
      speed: (isDrone ? 5.6 : (isHeavy ? 2.6 : 4.1)) * lerpRamp(D().speed, wave),
      eyeMat,
      chargeTimer: 0,
      fireCd: (1.0 + Math.random() * 1.4) * lerpRamp(D().fire, wave),
      strafeDir: Math.random() > 0.5 ? 1 : -1,
      strafeTimer: 1.5 + Math.random() * 2,
      stunTimer: 0,
      flashTimer: 0,
      radius: isHeavy ? 0.8 : 0.55
    };
    hitMeshes.forEach(m => { m.userData.enemy = eObj; });
    enemies.push(eObj);
    return eObj;
  }

  // ---------- EMP Grenades ----------
  const grenades = [];
  const empGeo = new THREE.SphereGeometry(0.16, 12, 12);
  const empMat = new THREE.MeshBasicMaterial({ color: 0x2be8ff });
  const shockwaves = [];

  function throwEmp() {
    if (empCount <= 0 || paused || gameOver) return;
    empCount--;
    audio.unlock();
    audio.melee();
    const m = new THREE.Mesh(empGeo, empMat);
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    m.position.copy(playerPos).add(new THREE.Vector3(0, eyeHeight - 0.15, 0)).addScaledVector(dir, 0.7);
    scene.add(m);
    grenades.push({
      mesh: m,
      vel: dir.multiplyScalar(17).add(new THREE.Vector3(0, 5.5, 0)),
      fuse: 1.35
    });
    updateHud();
  }

  function detonateEmp(pos) {
    audio.emp();
    shakeAmt = Math.max(shakeAmt, 0.22);
    spawnSparks(pos, 32, 0x2be8ff, 14);
    const sw = new THREE.Mesh(
      new THREE.SphereGeometry(1, 18, 12),
      new THREE.MeshBasicMaterial({ color: 0x2be8ff, transparent: true, opacity: 0.48, wireframe: true })
    );
    sw.position.copy(pos);
    scene.add(sw);
    shockwaves.push({ mesh: sw, life: 0.35, maxLife: 0.35 });

    let kills = 0;
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      const dist = e.group.position.distanceTo(pos);
      if (dist < 8.5) {
        e.stunTimer = 2.6;
        if (damageEnemy(e, 115 * (1 - dist / 11), pos, false)) kills++;
      }
    }
    if (kills >= 2) showCallout("EMP CLEAR! +" + (kills * 150));
  }

  // ---------- Player State & Game Stats ----------
  const playerPos = new THREE.Vector3(0, 0, 18);
  let playerVelY = 0;
  let onGround = true;
  let yaw = 0;      // facing -Z (north)
  let pitch = 0;
  let eyeHeight = 1.7;
  let crouching = false;
  let sprinting = false;
  let ads = false;
  let adsBlend = 0;

  let hp = 100;
  let regenDelay = 0;
  let wpnIdx = 0;
  const mags = WEAPONS.map(w => w.mag);
  let fireCd = 0;
  let reloadTimer = 0;
  let meleeTimer = 0;
  let empCount = 2;
  let recoilPitchOff = 0;
  let recoilKickOff = 0;
  let flashTimer = 0;
  let shakeAmt = 0;
  let bobPhase = 0;

  let wave = 1;
  let score = 0;
  let kills = 0;
  let streak = 0;
  let bestStreak = 0;
  let shotsFired = 0;
  let shotsHit = 0;
  let paused = true;
  let gameOver = false;
  let destroyed = false;
  let waveClearTimer = 0;

  // FPS tracking
  let fps = 60, fpsFrames = 0, fpsClock = performance.now();

  // HUD refs
  const elCompass = document.getElementById("sbCompass");
  const elWave = document.getElementById("sbWave");
  const elScore = document.getElementById("sbScore");
  const elLeft = document.getElementById("sbLeft");
  const elHpText = document.getElementById("sbHpText");
  const elHpFill = document.getElementById("sbHpFill");
  const elWpnName = document.getElementById("sbWpnName");
  const elAmmo = document.getElementById("sbAmmo");
  const elUtil = document.getElementById("sbUtilRow");
  const elVig = document.getElementById("sbVignette");
  const elDmgArc = document.getElementById("sbDmgArc");
  const elCrosshair = document.getElementById("sbCrosshair");
  const elHitmarker = document.getElementById("sbHitmarker");
  const elCallout = document.getElementById("sbCallout");
  const elTouchLayer = document.getElementById("sbTouchLayer");
  const elRotatePrompt = document.getElementById("sbRotatePrompt");
  const elMinimap = document.getElementById("sbMinimap");
  const mmCtx = elMinimap ? elMinimap.getContext("2d") : null;
  let hitmarkerTimer = 0, dmgArcTimer = 0, calloutTimeout = null;

  const isTouchDevice = ("ontouchstart" in window) || (navigator.maxTouchPoints > 0);
  if (elTouchLayer) elTouchLayer.hidden = !isTouchDevice;

  function showCallout(txt) {
    if (!elCallout) return;
    elCallout.textContent = txt;
    elCallout.classList.add("show");
    clearTimeout(calloutTimeout);
    calloutTimeout = setTimeout(() => elCallout.classList.remove("show"), 1650);
  }

  function updateHud() {
    const w = WEAPONS[wpnIdx];
    if (elWave) elWave.textContent = String(wave);
    if (elScore) elScore.textContent = score.toLocaleString();
    if (elLeft) elLeft.textContent = String(enemies.length);
    const hpInt = Math.max(0, Math.ceil(hp));
    if (elHpText) elHpText.textContent = String(hpInt);
    if (elHpFill) {
      elHpFill.style.width = hpInt + "%";
      elHpFill.classList.toggle("low", hpInt < 35);
    }
    if (elWpnName) elWpnName.textContent = reloadTimer > 0 ? (w.name + " · RELOADING…") : w.name;
    if (elAmmo) elAmmo.innerHTML = mags[wpnIdx] + ' <small>/ ' + magSize(w) + '</small>';
    if (elUtil) elUtil.textContent = "EMP [G]: " + empCount + " · MELEE [V] · [1-3] SWAP";
  }

  function spawnWave(n) {
    wave = n;
    empCount = Math.min(3, empCount + 1);
    const dd = D();
    const botCount = Math.max(1, dd.bots(n));
    const droneCount = n >= dd.droneFrom ? Math.max(0, dd.drones(n)) : 0;
    const heavyCount = n >= dd.heavyFrom ? Math.max(0, dd.heavies(n)) : 0;

    function pickSpawn() {
      for (let tries = 0; tries < 12; tries++) {
        const x = (Math.random() - 0.5) * 42;
        const z = (Math.random() - 0.5) * 42;
        if (Math.hypot(x - playerPos.x, z - playerPos.z) > 13 && Math.hypot(x, z) > 5.5) return [x, z];
      }
      return [0, -18];
    }
    for (let i = 0; i < botCount; i++) { const [x, z] = pickSpawn(); createEnemy("bot", x, z); }
    for (let i = 0; i < droneCount; i++) { const [x, z] = pickSpawn(); createEnemy("drone", x, z); }
    for (let i = 0; i < heavyCount; i++) { const [x, z] = pickSpawn(); createEnemy("heavy", x, z); }
    audio.wave();
    showCallout("WAVE " + wave + " — " + dd.label.toUpperCase() + " — ROGUE SIGNAL DETECTED!");
    updateHud();
  }

  function switchWeapon(idx) {
    const next = ((idx % WEAPONS.length) + WEAPONS.length) % WEAPONS.length;
    if (next === wpnIdx) return;
    wpnIdx = next;
    reloadTimer = 0;
    wpnModels.forEach((m, i) => { m.group.visible = i === wpnIdx; });
    audio.tone(520, 0.05, "triangle", 0.07, 740);
    updateHud();
  }

  function triggerReload() {
    const w = WEAPONS[wpnIdx];
    if (reloadTimer > 0 || mags[wpnIdx] >= magSize(w) || gameOver) return;
    reloadTimer = w.reloadSec;
    ads = false;
    audio.unlock();
    audio.reload();
    updateHud();
  }

  function doMelee() {
    if (meleeTimer > 0 || paused || gameOver) return;
    meleeTimer = 0.38;
    audio.unlock();
    audio.melee();
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      const toE = e.group.position.clone().sub(playerPos);
      if (toE.length() < 3.4 && toE.normalize().dot(fwd) > 0.35) {
        damageEnemy(e, 75, e.group.position.clone().add(new THREE.Vector3(0, 1.2, 0)), true);
        showCallout("MELEE TAKEDOWN!");
      }
    }
  }

  function damageEnemy(e, dmg, hitPt, isCrit) {
    e.hp -= dmg;
    e.flashTimer = 0.14;
    spawnSparks(hitPt, isCrit ? 12 : 7, isCrit ? 0xff4757 : 0xffe37a, 8);
    audio.hit(isCrit);
    if (elHitmarker) {
      elHitmarker.style.opacity = "1";
      elHitmarker.classList.toggle("crit", !!isCrit || e.hp <= 0);
      hitmarkerTimer = 0.15;
    }
    if (e.hp <= 0) {
      const idx = enemies.indexOf(e);
      if (idx >= 0) enemies.splice(idx, 1);
      spawnRobotDebris(e.group.position.clone().add(new THREE.Vector3(0, 1.0, 0)), e.kind === "heavy" ? 0xffcf56 : 0x2be8ff);
      scene.remove(e.group);
      audio.robotExplode();
      kills++;
      streak++;
      if (streak > bestStreak) bestStreak = streak;
      const pts = (e.kind === "heavy" ? 400 : e.kind === "drone" ? 175 : 125) + (isCrit ? 50 : 0);
      score += pts;
      if (streak === 3) showCallout("SIGNAL STREAK 3X!");
      else if (streak === 5) showCallout("UNSTOPPABLE 5X!");
      else if (isCrit) showCallout("CRITICAL SHUTDOWN +" + pts);
      updateHud();
      if (enemies.length === 0) {
        waveClearTimer = D().breather;
        score += wave * 250;
        showCallout("WAVE " + wave + " CLEARED! +" + (wave * 250));
      }
      return true;
    }
    return false;
  }

  const raycaster = new THREE.Raycaster();
  function fireOnce() {
    if (paused || gameOver || reloadTimer > 0 || fireCd > 0) return;
    const w = WEAPONS[wpnIdx];
    if (mags[wpnIdx] <= 0) { triggerReload(); return; }
    audio.unlock();
    mags[wpnIdx]--;
    shotsFired++;
    fireCd = 60 / w.rpm;
    recoilPitchOff = Math.min(0.11, recoilPitchOff + w.recoilPitch);
    recoilKickOff = Math.min(0.12, recoilKickOff + w.recoilKick);
    flashTimer = 0.055;
    shakeAmt = Math.max(shakeAmt, 0.032);
    audio.shot(wpnIdx);
    ejectShell();

    // Calculate ray with spread
    const sp = (ads ? w.spreadAds : w.spreadHip) * (crouching ? 0.65 : 1.0);
    const sx = (Math.random() - 0.5) * 2 * sp;
    const sy = (Math.random() - 0.5) * 2 * sp;
    raycaster.setFromCamera(new THREE.Vector2(sx, sy), camera);

    const enemyTargets = [];
    for (const e of enemies) for (const hm of e.hitMeshes) enemyTargets.push(hm);
    const eHits = raycaster.intersectObjects(enemyTargets, false);
    const wHits = raycaster.intersectObjects(shotMeshes, false);

    const eDist = eHits.length ? eHits[0].distance : Infinity;
    const wDist = wHits.length ? wHits[0].distance : Infinity;

    if (eDist < wDist && eHits.length) {
      shotsHit++;
      const hit = eHits[0];
      const e = hit.object.userData.enemy;
      const isCrit = !!hit.object.userData.isHead;
      if (e) damageEnemy(e, w.dmg * (isCrit ? w.critMult : 1), hit.point, isCrit);
    } else if (wHits.length) {
      const hit = wHits[0];
      spawnSparks(hit.point, 5, 0xffe37a, 5);
      if (hit.face) {
        const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
        spawnDecal(hit.point, n);
      }
    }

    if (mags[wpnIdx] === 0) triggerReload();
    updateHud();
  }

  function damagePlayer(amount, fromPos) {
    if (gameOver) return;
    hp = Math.max(0, hp - amount);
    regenDelay = D().regenDelay;
    streak = 0;
    shakeAmt = Math.max(shakeAmt, 0.14);
    audio.hurt();
    if (fromPos && elDmgArc) {
      const dx = fromPos.x - playerPos.x;
      const dz = fromPos.z - playerPos.z;
      const angToSrc = Math.atan2(dx, -dz);
      const rel = angToSrc + yaw;
      elDmgArc.style.transform = "rotate(" + (rel * 180 / Math.PI) + "deg)";
      elDmgArc.style.opacity = "0.95";
      dmgArcTimer = 0.7;
    }
    updateHud();
    if (hp <= 0) finishGame();
  }

  function finishGame() {
    gameOver = true;
    paused = true;
    if (document.pointerLockElement) { try { document.exitPointerLock(); } catch (e) {} }
    const tickets = host.onGameOver ? host.onGameOver(score) : 0;
    prefs = host.loadPrefs();
    const acc = shotsFired > 0 ? Math.round((shotsHit / shotsFired) * 100) : 0;
    host.showModal(
      '<h2>Signal Lost — Match Summary</h2>' +
      '<div class="sb-stats-grid">' +
        '<div class="sb-stat-tile"><small>Final Score</small><b>' + score.toLocaleString() + '</b></div>' +
        '<div class="sb-stat-tile"><small>Wave Reached</small><b>' + wave + '</b></div>' +
        '<div class="sb-stat-tile"><small>Robots Down</small><b>' + kills + '</b></div>' +
        '<div class="sb-stat-tile"><small>Accuracy / Streak</small><b>' + acc + '% · ' + bestStreak + 'x</b></div>' +
      '</div>' +
      '<p>Personal Best: <b>' + prefs.best.toLocaleString() + '</b>' +
      (tickets ? ' &nbsp;·&nbsp; Arcade Tickets: <b>+' + tickets + ' 🎟️</b>' : '') + '</p>' +
      '<div class="sb-card-actions">' +
        '<button id="sbPlayAgain" class="sb-btn primary" type="button">Deploy Again</button>' +
        '<button id="sbOverExit" class="sb-btn exit" type="button">Exit</button>' +
      '</div>'
    );
    const pa = document.getElementById("sbPlayAgain");
    const ex = document.getElementById("sbOverExit");
    if (pa) pa.onclick = startNewGame;
    if (ex) ex.onclick = host.onExit;
  }

  function showMenu(isStart = false) {
    paused = true;
    if (document.pointerLockElement) { try { document.exitPointerLock(); } catch (e) {} }
    host.showModal(
      '<h2>Signal Breach</h2>' +
      '<p>Rogue broadcast robots &amp; drones have hijacked Studio Lot 99. Clear waves with tactical CoD-style controls!</p>' +
      '<ul>' +
        '<li><b>Desktop:</b> <b>WASD</b> Move, <b>Mouse</b> Look (click arena for pointer lock), <b>Left Click</b> Fire, <b>Right Click</b> ADS Zoom, <b>R</b> Reload, <b>Space</b> Jump, <b>C</b> Crouch, <b>Shift</b> Sprint, <b>1–3 / Wheel</b> Swap, <b>G</b> EMP Grenade, <b>V</b> Melee, <b>Esc</b> Pause.</li>' +
        '<li><b>Phone &amp; iPad (Landscape):</b> Left virtual joystick (push to edge to sprint), right-side drag to aim, drag-aim while holding <b>FIRE</b>, plus <b>ADS / RLD / JMP / CRC / SWP / EMP / MEL</b>.</li>' +
      '</ul>' +
      '<div class="sb-settings-row sb-diff-row">' +
        '<label>Difficulty</label>' +
        '<div class="sb-diff-opts" role="radiogroup" aria-label="Difficulty">' +
          ["easy", "normal", "hard"].map(k => '<button type="button" class="sb-diff-btn' + (difficulty === k ? ' active' : '') + '" data-diff="' + k + '" role="radio" aria-checked="' + (difficulty === k) + '">' + DIFFS[k].label + '</button>').join("") +
        '</div>' +
      '</div>' +
      '<div class="sb-settings-row">' +
        '<label for="sbSensRange">Look Sensitivity (<b id="sbSensVal">' + prefs.sens.toFixed(1) + 'x</b>)</label>' +
        '<input id="sbSensRange" type="range" min="0.4" max="2.2" step="0.1" value="' + prefs.sens + '">' +
      '</div>' +
      '<div class="sb-settings-row">' +
        '<label for="sbAssistChk">Touch Aim Assist</label>' +
        '<input id="sbAssistChk" type="checkbox"' + (prefs.aimAssist ? ' checked' : '') + '>' +
      '</div>' +
      '<div class="sb-card-actions">' +
        '<button id="sbStartBtn" class="sb-btn primary" type="button">' + (isStart ? "Deploy Now" : "Resume") + '</button>' +
        '<button id="sbRestartBtn" class="sb-btn" type="button">Restart</button>' +
        '<button id="sbMenuExit" class="sb-btn exit" type="button">Exit</button>' +
      '</div>'
    );
    const sr = document.getElementById("sbSensRange");
    const sv = document.getElementById("sbSensVal");
    const ac = document.getElementById("sbAssistChk");
    if (sr) sr.oninput = () => {
      prefs = host.savePrefs({ sens: Number(sr.value) });
      if (sv) sv.textContent = prefs.sens.toFixed(1) + "x";
    };
    if (ac) ac.onchange = () => { prefs = host.savePrefs({ aimAssist: !!ac.checked }); };
    document.querySelectorAll(".sb-diff-btn").forEach(btn => {
      btn.onclick = () => {
        const k = btn.getAttribute("data-diff");
        if (!DIFFS[k]) return;
        prefs = host.savePrefs({ difficulty: k });
        difficulty = k;
        // Restart the match on the chosen difficulty so wave 1 uses it.
        audio.unlock();
        startNewGame();
        showMenu(true);
      };
    });
    const st = document.getElementById("sbStartBtn");
    const rs = document.getElementById("sbRestartBtn");
    const ex = document.getElementById("sbMenuExit");
    if (st) st.onclick = () => {
      paused = false;
      host.hideModal();
      audio.unlock();
      if (!isTouchDevice) { try { renderer.domElement.requestPointerLock(); } catch (e) {} }
    };
    if (rs) rs.onclick = () => { audio.unlock(); startNewGame(); };
    if (ex) ex.onclick = host.onExit;
  }

  function startNewGame() {
    while (enemies.length) { scene.remove(enemies.pop().group); }
    while (enemyBolts.length) { scene.remove(enemyBolts.pop().mesh); }
    while (grenades.length) { scene.remove(grenades.pop().mesh); }
    playerPos.set(0, 0, 18);
    playerVelY = 0; onGround = true;
    yaw = 0; pitch = 0;
    hp = 100; regenDelay = 0;
    wpnIdx = 0;
    difficulty = pickDifficulty(prefs);
    WEAPONS.forEach((w, i) => { mags[i] = magSize(w); wpnModels[i].group.visible = i === 0; });
    reloadTimer = 0; fireCd = 0; empCount = 2;
    score = 0; kills = 0; streak = 0; bestStreak = 0; shotsFired = 0; shotsHit = 0;
    gameOver = false; paused = false; ads = false; crouching = false;
    host.hideModal();
    spawnWave(1);
    updateHud();
  }

  // ---------- Movement & Collision Helper ----------
  function resolveCollisions(pos, radius) {
    pos.x = Math.max(-ARENA_HALF + 1.1, Math.min(ARENA_HALF - 1.1, pos.x));
    pos.z = Math.max(-ARENA_HALF + 1.1, Math.min(ARENA_HALF - 1.1, pos.z));
    for (const c of colliders) {
      const cx = Math.max(c.minX, Math.min(pos.x, c.maxX));
      const cz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
      const dx = pos.x - cx, dz = pos.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < radius * radius) {
        const dist = Math.sqrt(d2) || 0.001;
        const push = radius - dist;
        pos.x += (dx / dist) * push;
        pos.z += (dz / dist) * push;
      }
    }
  }

  // ---------- Desktop & Touch Input Wiring ----------
  const keys = Object.create(null);
  let mouseDownL = false;
  let dragLookActive = false;
  let lastDragX = 0, lastDragY = 0;

  function onKeyDown(e) {
    if (host.overlay.hidden) return;
    const code = e.code;
    if (code === "Escape" || code === "KeyP") {
      e.preventDefault();
      if (!gameOver) {
        if (paused) { paused = false; host.hideModal(); }
        else showMenu(false);
      }
      return;
    }
    if (paused || gameOver) return;
    keys[code] = true;
    if (code === "Space" && onGround) { playerVelY = 7.4; onGround = false; }
    else if (code === "KeyC" || code === "ControlLeft") crouching = !crouching;
    else if (code === "KeyR") triggerReload();
    else if (code === "Digit1") switchWeapon(0);
    else if (code === "Digit2") switchWeapon(1);
    else if (code === "Digit3") switchWeapon(2);
    else if (code === "KeyG") throwEmp();
    else if (code === "KeyV") doMelee();
  }
  function onKeyUp(e) { keys[e.code] = false; }

  function onMouseDown(e) {
    if (paused || gameOver || isTouchDevice) return;
    audio.unlock();
    if (document.pointerLockElement !== renderer.domElement) {
      try { renderer.domElement.requestPointerLock(); } catch (err) {}
      dragLookActive = true;
      lastDragX = e.clientX; lastDragY = e.clientY;
    }
    if (e.button === 0) { mouseDownL = true; fireOnce(); }
    else if (e.button === 2) { ads = true; }
  }
  function onMouseUp(e) {
    dragLookActive = false;
    if (e.button === 0) mouseDownL = false;
    else if (e.button === 2) ads = false;
  }
  function onMouseMove(e) {
    if (paused || gameOver) return;
    let dx = 0, dy = 0;
    if (document.pointerLockElement === renderer.domElement) {
      dx = e.movementX || 0; dy = e.movementY || 0;
    } else if (dragLookActive) {
      dx = e.clientX - lastDragX; dy = e.clientY - lastDragY;
      lastDragX = e.clientX; lastDragY = e.clientY;
    } else return;
    const sens = 0.0022 * prefs.sens * (ads ? 0.52 : 1.0);
    yaw -= dx * sens;
    pitch = Math.max(-1.25, Math.min(1.25, pitch - dy * sens));
  }
  function onWheel(e) {
    if (paused || gameOver) return;
    switchWeapon(wpnIdx + (e.deltaY > 0 ? 1 : -1));
  }
  function onContextMenu(e) { e.preventDefault(); }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  renderer.domElement.addEventListener("mousedown", onMouseDown);
  window.addEventListener("mouseup", onMouseUp);
  window.addEventListener("mousemove", onMouseMove);
  renderer.domElement.addEventListener("wheel", onWheel, { passive: true });
  renderer.domElement.addEventListener("contextmenu", onContextMenu);

  // Touch Controls (Floating Left Joystick + Right Look + Drag-Aim While Firing!)
  let joyId = null, joyOriginX = 92, joyOriginY = 0, joyX = 0, joyY = 0;
  let lookId = null, lookLastX = 0, lookLastY = 0;
  let touchFireHeld = false;
  const elJoyBase = document.getElementById("sbJoyBase");
  const elJoyKnob = document.getElementById("sbJoyKnob");

  function onTouchStart(e) {
    if (paused || gameOver) return;
    audio.unlock();
    const w = window.innerWidth;
    for (const t of e.changedTouches) {
      if (t.clientX < w * 0.48 && joyId === null) {
        joyId = t.identifier;
        joyOriginX = t.clientX; joyOriginY = t.clientY;
        if (elJoyBase) { elJoyBase.style.left = (joyOriginX - 58) + "px"; elJoyBase.style.top = (joyOriginY - 58) + "px"; elJoyBase.style.bottom = "auto"; }
      } else if (t.clientX >= w * 0.48 && lookId === null) {
        lookId = t.identifier;
        lookLastX = t.clientX; lookLastY = t.clientY;
      }
    }
  }
  function onTouchMove(e) {
    if (paused || gameOver) return;
    for (const t of e.changedTouches) {
      if (t.identifier === joyId) {
        const dx = t.clientX - joyOriginX, dy = t.clientY - joyOriginY;
        const maxR = 46;
        const dist = Math.hypot(dx, dy);
        const clamped = Math.min(dist, maxR);
        const ang = Math.atan2(dy, dx);
        joyX = (Math.cos(ang) * clamped) / maxR;
        joyY = (Math.sin(ang) * clamped) / maxR;
        if (elJoyKnob) elJoyKnob.style.transform = "translate(" + (joyX * 34) + "px," + (joyY * 34) + "px)";
      } else if (t.identifier === lookId) {
        const dx = t.clientX - lookLastX, dy = t.clientY - lookLastY;
        lookLastX = t.clientX; lookLastY = t.clientY;
        const sens = 0.0046 * prefs.sens * (ads ? 0.55 : 1.0);
        yaw -= dx * sens;
        pitch = Math.max(-1.25, Math.min(1.25, pitch - dy * sens));
      }
    }
  }
  function onTouchEnd(e) {
    for (const t of e.changedTouches) {
      if (t.identifier === joyId) {
        joyId = null; joyX = 0; joyY = 0;
        if (elJoyKnob) elJoyKnob.style.transform = "translate(0,0)";
      }
      if (t.identifier === lookId) lookId = null;
    }
  }
  renderer.domElement.addEventListener("touchstart", onTouchStart, { passive: true });
  window.addEventListener("touchmove", onTouchMove, { passive: true });
  window.addEventListener("touchend", onTouchEnd, { passive: true });
  window.addEventListener("touchcancel", onTouchEnd, { passive: true });

  // Touch Tactical Buttons (FIRE supports drag-to-aim while firing!)
  function bindTouchBtn(id, onDown, onUp, dragAim = false) {
    const b = document.getElementById(id);
    if (!b) return;
    let lastX = 0, lastY = 0;
    b.addEventListener("pointerdown", e => {
      e.stopPropagation(); e.preventDefault();
      audio.unlock();
      b.classList.add("active");
      lastX = e.clientX; lastY = e.clientY;
      try { b.setPointerCapture(e.pointerId); } catch (err) {}
      if (onDown) onDown();
    });
    if (dragAim) {
      b.addEventListener("pointermove", e => {
        if (!b.classList.contains("active")) return;
        const dx = e.clientX - lastX, dy = e.clientY - lastY;
        lastX = e.clientX; lastY = e.clientY;
        const sens = 0.0044 * prefs.sens * (ads ? 0.55 : 1.0);
        yaw -= dx * sens;
        pitch = Math.max(-1.25, Math.min(1.25, pitch - dy * sens));
      });
    }
    const end = () => { b.classList.remove("active"); if (onUp) onUp(); };
    b.addEventListener("pointerup", end);
    b.addEventListener("pointercancel", end);
  }
  bindTouchBtn("sbBtnFire", () => { touchFireHeld = true; fireOnce(); }, () => { touchFireHeld = false; }, true);
  bindTouchBtn("sbBtnAds", () => { ads = !ads; });
  bindTouchBtn("sbBtnJump", () => { if (onGround) { playerVelY = 7.4; onGround = false; } });
  bindTouchBtn("sbBtnCrouch", () => { crouching = !crouching; });
  bindTouchBtn("sbBtnReload", () => triggerReload());
  bindTouchBtn("sbBtnSwap", () => switchWeapon(wpnIdx + 1));
  bindTouchBtn("sbBtnEmp", () => throwEmp());
  bindTouchBtn("sbBtnMelee", () => doMelee());

  const pauseBtn = document.getElementById("sbPauseBtn");
  if (pauseBtn) pauseBtn.onclick = () => showMenu(false);

  // ---------- Resize & Portrait Rotate Prompt ----------
  function checkOrientationAndSize() {
    const w = Math.max(1, wrap.clientWidth);
    const h = Math.max(1, wrap.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (elRotatePrompt) {
      const needRotate = isTouchDevice && h > w;
      elRotatePrompt.hidden = !needRotate;
    }
  }
  checkOrientationAndSize();
  window.addEventListener("resize", checkOrientationAndSize);

  // ---------- Minimap & Compass Renderer ----------
  const DIRS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  function drawMinimapAndCompass() {
    const deg = (((-yaw * 180 / Math.PI) % 360) + 360) % 360;
    const card = DIRS[Math.round(deg / 45) % 8];
    if (elCompass) elCompass.textContent = card + " · " + String(Math.round(deg)).padStart(3, "0") + "°";

    if (!mmCtx) return;
    mmCtx.clearRect(0, 0, 128, 128);
    mmCtx.fillStyle = "rgba(8, 14, 26, 0.85)";
    mmCtx.fillRect(0, 0, 128, 128);
    const scale = 120 / (ARENA_HALF * 2);
    const toMm = (wx, wz) => [64 + wx * scale, 64 + wz * scale];

    // Cover blocks
    mmCtx.fillStyle = "#334866";
    for (const c of colliders) {
      if (c.maxX - c.minX > 40 || c.maxZ - c.minZ > 40) continue;
      const [x1, y1] = toMm(c.minX, c.minZ);
      mmCtx.fillRect(x1, y1, (c.maxX - c.minX) * scale, (c.maxZ - c.minZ) * scale);
    }
    // Enemies
    for (const e of enemies) {
      const [ex, ey] = toMm(e.group.position.x, e.group.position.z);
      mmCtx.fillStyle = e.kind === "heavy" ? "#ffcf56" : "#ff3b5c";
      mmCtx.beginPath(); mmCtx.arc(ex, ey, e.kind === "heavy" ? 4.2 : 3.2, 0, Math.PI * 2); mmCtx.fill();
    }
    // Player + facing cone
    const [px, py] = toMm(playerPos.x, playerPos.z);
    mmCtx.save();
    mmCtx.translate(px, py);
    mmCtx.rotate(-yaw);
    mmCtx.fillStyle = "rgba(43, 232, 255, 0.25)";
    mmCtx.beginPath(); mmCtx.moveTo(0, 0); mmCtx.lineTo(-10, -20); mmCtx.lineTo(10, -20); mmCtx.closePath(); mmCtx.fill();
    mmCtx.fillStyle = "#2be8ff";
    mmCtx.beginPath(); mmCtx.arc(0, 0, 4, 0, Math.PI * 2); mmCtx.fill();
    mmCtx.restore();
  }

  // ---------- Main Loop ----------
  let lastTime = performance.now();
  let rafId = 0;

  function updateSim(dt, now) {
      // 1. Player Movement
      let moveX = (keys["KeyD"] || keys["ArrowRight"] ? 1 : 0) - (keys["KeyA"] || keys["ArrowLeft"] ? 1 : 0) + joyX;
      let moveZ = (keys["KeyS"] || keys["ArrowDown"] ? 1 : 0) - (keys["KeyW"] || keys["ArrowUp"] ? 1 : 0) + joyY;
      const mag = Math.hypot(moveX, moveZ);
      if (mag > 1) { moveX /= mag; moveZ /= mag; }
      sprinting = (!!keys["ShiftLeft"] || !!keys["ShiftRight"] || Math.hypot(joyX, joyY) > 0.78) && moveZ < -0.2 && !crouching;
      if (sprinting) ads = false;

      const speed = crouching ? 4.2 : (sprinting ? 10.6 : (ads ? 5.2 : 7.4));
      const sinY = Math.sin(yaw), cosY = Math.cos(yaw);
      const wx = moveX * cosY + moveZ * sinY;
      const wz = -moveX * sinY + moveZ * cosY;
      playerPos.x += wx * speed * dt;
      playerPos.z += wz * speed * dt;
      resolveCollisions(playerPos, 0.55);

      // Jump & Crouch
      playerVelY -= 20.5 * dt;
      playerPos.y += playerVelY * dt;
      if (playerPos.y <= 0) { playerPos.y = 0; playerVelY = 0; onGround = true; }
      const targetEye = crouching ? 1.05 : 1.7;
      eyeHeight += (targetEye - eyeHeight) * Math.min(1, dt * 14);

      // Touch Aim Assist (gentle magnetic pull toward robot near center)
      if (isTouchDevice && prefs.aimAssist && enemies.length) {
        let bestE = null, bestAng = D().assistAng;
        const camFwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
        for (const e of enemies) {
          const targetPt = e.group.position.clone().add(new THREE.Vector3(0, e.kind === "drone" ? 0 : 1.4, 0));
          const toE = targetPt.sub(camera.position).normalize();
          const ang = Math.acos(Math.max(-1, Math.min(1, camFwd.dot(toE))));
          if (ang < bestAng) { bestAng = ang; bestE = e; }
        }
        if (bestE) {
          const dx = bestE.group.position.x - playerPos.x;
          const dz = bestE.group.position.z - playerPos.z;
          const targetYaw = Math.atan2(-dx, -dz);
          let diff = targetYaw - yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          yaw += diff * Math.min(1, dt * D().assistPull);
        }
      }

      // 2. Firing, Reload, ADS, Recoil
      if (fireCd > 0) fireCd = Math.max(0, fireCd - dt);
      if (meleeTimer > 0) meleeTimer = Math.max(0, meleeTimer - dt);
      if (reloadTimer > 0) {
        reloadTimer -= dt;
        if (reloadTimer <= 0) {
          reloadTimer = 0;
          mags[wpnIdx] = magSize(WEAPONS[wpnIdx]);
          updateHud();
        }
      }
      if ((mouseDownL || touchFireHeld) && WEAPONS[wpnIdx].auto) fireOnce();

      adsBlend += ((ads ? 1 : 0) - adsBlend) * Math.min(1, dt * 15);
      const wSpec = WEAPONS[wpnIdx];
      camera.fov = 72 + (wSpec.adsFov - 72) * adsBlend;
      camera.updateProjectionMatrix();

      recoilPitchOff *= Math.pow(0.002, dt);
      recoilKickOff *= Math.pow(0.001, dt);
      shakeAmt = Math.max(0, shakeAmt - dt * 1.4);

      if (mag > 0.1 && onGround) bobPhase += dt * (sprinting ? 13 : 8.5);
      const bobX = Math.cos(bobPhase) * 0.012 * (1 - adsBlend * 0.85);
      const bobY = Math.abs(Math.sin(bobPhase)) * 0.014 * (1 - adsBlend * 0.85);

      const activeM = wpnModels[wpnIdx];
      activeM.group.position.lerpVectors(wSpec.hipPos, wSpec.adsPos, adsBlend);
      activeM.group.position.x += bobX;
      activeM.group.position.y -= bobY + (reloadTimer > 0 ? 0.16 : 0);
      activeM.group.position.z += recoilKickOff - (meleeTimer > 0.15 ? 0.28 : 0);
      activeM.group.rotation.x = (reloadTimer > 0 ? -0.55 : 0) + recoilPitchOff * 2.2 - (sprinting ? 0.18 : 0);
      activeM.group.rotation.y = (sprinting ? 0.35 : 0) + (meleeTimer > 0.15 ? 0.45 : 0);

      if (flashTimer > 0) {
        flashTimer -= dt;
        activeM.flashMat.opacity = Math.min(1, flashTimer * 22);
        activeM.flash.rotation.z += dt * 40;
        wpnLight.intensity = 3.5;
      } else {
        activeM.flashMat.opacity = 0;
        wpnLight.intensity = 0;
      }

      // Dynamic crosshair spread
      if (elCrosshair) {
        elCrosshair.style.opacity = String(Math.max(0.05, 1 - adsBlend * 0.95));
        const gap = Math.round(7 + (mag * 7) + (recoilKickOff * 180) - (crouching ? 3 : 0));
        const bars = elCrosshair.children;
        bars[0].style.bottom = gap + "px";
        bars[1].style.top = gap + "px";
        bars[2].style.right = gap + "px";
        bars[3].style.left = gap + "px";
      }

      // Health regen
      if (regenDelay > 0) regenDelay -= dt;
      else if (hp < 100) { hp = Math.min(100, hp + D().regenRate * dt); updateHud(); }
      if (elVig) elVig.style.opacity = hp < 45 ? String((45 - hp) / 55) : "0";

      // 3. Wave Timer & Enemy AI
      if (waveClearTimer > 0) {
        waveClearTimer -= dt;
        if (waveClearTimer <= 0) spawnWave(wave + 1);
      }

      for (const e of enemies) {
        if (e.flashTimer > 0) {
          e.flashTimer -= dt;
          e.armorMat.emissive.setHex(e.flashTimer > 0 ? 0x664422 : 0x000000);
        }
        if (e.stunTimer > 0) {
          e.stunTimer -= dt;
          e.group.rotation.y += dt * 9;
          continue;
        }
        const toP = new THREE.Vector3(playerPos.x - e.group.position.x, 0, playerPos.z - e.group.position.z);
        const dist = toP.length() || 1;
        toP.divideScalar(dist);
        e.group.rotation.y = Math.atan2(toP.x, toP.z);

        e.strafeTimer -= dt;
        if (e.strafeTimer <= 0) { e.strafeDir *= -1; e.strafeTimer = 1.4 + Math.random() * 1.8; }
        const right = new THREE.Vector3(-toP.z, 0, toP.x);
        const desiredDist = e.kind === "heavy" ? 13 : (e.kind === "drone" ? 10 : 11);
        const fwdFactor = dist > desiredDist + 2 ? 1 : (dist < desiredDist - 3 ? -0.6 : 0.15);

        e.group.position.x += (toP.x * fwdFactor + right.x * e.strafeDir * 0.65) * e.speed * dt;
        e.group.position.z += (toP.z * fwdFactor + right.z * e.strafeDir * 0.65) * e.speed * dt;
        if (e.kind === "drone") e.group.position.y = 2.65 + Math.sin(now * 0.004 + e.strafeTimer) * 0.35;
        resolveCollisions(e.group.position, e.radius);

        // Shoot visible plasma bolts. v59: the robot first charges up (its lights flare
        // white-hot) so the shot is telegraphed before it fires.
        if (e.chargeTimer > 0) {
          e.chargeTimer -= dt;
          const prog = 1 - Math.max(0, e.chargeTimer) / D().telegraph;
          e.eyeMat.emissiveIntensity = 1.4 + prog * 5.0;
          e.eyeMat.emissive.setHex(0xffffff);
          if (e.chargeTimer <= 0) {
            e.eyeMat.emissiveIntensity = 1.4;
            e.eyeMat.emissive.setHex(e.kind === "heavy" ? 0xffcf56 : (e.kind === "drone" ? 0x2be8ff : 0xff3b5c));
            e.fireCd = ((e.kind === "heavy" ? 1.55 : e.kind === "drone" ? 1.35 : 1.7) + Math.random() * 0.6) * lerpRamp(D().fire, wave);
            const origin = e.group.position.clone().add(new THREE.Vector3(0, e.kind === "drone" ? 0 : 1.45, 0));
            const err = lerpRamp(D().aimErr, wave);
            const target = playerPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2 * err, eyeHeight - 0.25, (Math.random() - 0.5) * 2 * err));
            const bDir = target.sub(origin).normalize();
            const bm = new THREE.Mesh(boltGeo, boltMat);
            bm.position.copy(origin);
            scene.add(bm);
            const dmgMul = lerpRamp(D().dmg, wave);
            enemyBolts.push({ mesh: bm, vel: bDir.multiplyScalar(e.kind === "heavy" ? 21 : 18), dmg: (e.kind === "heavy" ? 16 : 11) * dmgMul, life: 2.6, origin });
          }
        } else {
          e.fireCd -= dt;
          if (e.fireCd <= 0 && dist < 34) e.chargeTimer = D().telegraph;
        }
      }

      // 4. Enemy Plasma Bolts
      for (let i = enemyBolts.length - 1; i >= 0; i--) {
        const b = enemyBolts[i];
        b.life -= dt;
        b.mesh.position.addScaledVector(b.vel, dt);
        let dead = b.life <= 0 || Math.abs(b.mesh.position.x) > ARENA_HALF || Math.abs(b.mesh.position.z) > ARENA_HALF;
        if (!dead) {
          const pHead = playerPos.clone().add(new THREE.Vector3(0, eyeHeight * 0.7, 0));
          if (b.mesh.position.distanceTo(pHead) < 0.85) {
            damagePlayer(b.dmg, b.origin);
            dead = true;
          }
        }
        if (dead) { scene.remove(b.mesh); enemyBolts.splice(i, 1); }
      }

      // 5. EMP Grenades & Shockwaves
      for (let i = grenades.length - 1; i >= 0; i--) {
        const gr = grenades[i];
        gr.fuse -= dt;
        gr.vel.y -= 17 * dt;
        gr.mesh.position.addScaledVector(gr.vel, dt);
        if (gr.mesh.position.y < 0.16) { gr.mesh.position.y = 0.16; gr.vel.y *= -0.45; gr.vel.x *= 0.75; gr.vel.z *= 0.75; }
        if (gr.fuse <= 0) {
          const pos = gr.mesh.position.clone();
          scene.remove(gr.mesh);
          grenades.splice(i, 1);
          detonateEmp(pos);
        }
      }
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.life -= dt;
        const p = 1 - sw.life / sw.maxLife;
        sw.mesh.scale.setScalar(1 + p * 8.0);
        sw.mesh.material.opacity = Math.max(0, (1 - p) * 0.5);
        if (sw.life <= 0) { scene.remove(sw.mesh); shockwaves.splice(i, 1); }
      }

      // 6. Particles (Sparks, Shells, Robot Debris)
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.life -= dt;
        pt.vel.y -= pt.grav * dt;
        pt.mesh.position.addScaledVector(pt.vel, dt);
        if (pt.mesh.position.y < 0.08) { pt.mesh.position.y = 0.08; pt.vel.y *= -0.4; pt.vel.x *= 0.7; pt.vel.z *= 0.7; }
        pt.mesh.rotation.x += pt.spin * dt;
        pt.mesh.rotation.y += pt.spin * 0.7 * dt;
        if (pt.life <= 0) { scene.remove(pt.mesh); particles.splice(i, 1); }
      }

      if (hitmarkerTimer > 0) { hitmarkerTimer -= dt; if (hitmarkerTimer <= 0 && elHitmarker) elHitmarker.style.opacity = "0"; }
      if (dmgArcTimer > 0) { dmgArcTimer -= dt; if (dmgArcTimer <= 0 && elDmgArc) elDmgArc.style.opacity = "0"; }
    }

  function animate(now) {
    if (destroyed) return;
    rafId = requestAnimationFrame(animate);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    fpsFrames++;
    if (now - fpsClock >= 500) {
      fps = Math.round((fpsFrames * 1000) / (now - fpsClock));
      fpsFrames = 0; fpsClock = now;
    }

    const portraitBlocked = isTouchDevice && window.innerHeight > window.innerWidth;
    if (!paused && !gameOver && !portraitBlocked) updateSim(dt, now);

    // Apply camera transform
    const shX = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt : 0;
    const shY = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt : 0;
    camera.position.set(playerPos.x + shX, playerPos.y + eyeHeight + shY, playerPos.z);
    camera.rotation.order = "YXZ";
    camera.rotation.y = yaw;
    camera.rotation.x = Math.max(-1.3, Math.min(1.3, pitch + recoilPitchOff));

    drawMinimapAndCompass();
    renderer.render(scene, camera);
  }

  difficulty = pickDifficulty(prefs);
  startNewGame();
  paused = true;
  showMenu(true);
  lastTime = performance.now();
  rafId = requestAnimationFrame(animate);

  return {
    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(calloutTimeout);
      window.removeEventListener("resize", checkOrientationAndSize);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      renderer.domElement.removeEventListener("mousedown", onMouseDown);
      renderer.domElement.removeEventListener("wheel", onWheel);
      renderer.domElement.removeEventListener("contextmenu", onContextMenu);
      renderer.domElement.removeEventListener("touchstart", onTouchStart);
      try { floorTex.dispose(); wallTex.dispose(); crateTex.dispose(); bannerTex.dispose(); renderer.dispose(); } catch (e) {}
      wrap.innerHTML = "";
    },
    aimAtNearestEnemy() {
      if (!enemies.length) return false;
      const eye = new THREE.Vector3(playerPos.x, playerPos.y + eyeHeight, playerPos.z);
      let best = null, bd = Infinity;
      const ray = new THREE.Raycaster();
      for (const e of enemies) {
        const ty = e.kind === "drone" ? e.group.position.y : 1.35;
        const tgt = new THREE.Vector3(e.group.position.x, ty, e.group.position.z);
        const dir = tgt.clone().sub(eye);
        const d = dir.length();
        ray.set(eye, dir.normalize());
        ray.far = d - 0.5;
        const blocked = ray.intersectObjects(shotMeshes, false).length > 0;
        const scoreD = blocked ? d + 100 : d;
        if (scoreD < bd) { bd = scoreD; best = e; }
      }
      if (!best) best = enemies[0];
      const ty = best.kind === "drone" ? best.group.position.y : 1.35;
      const dx = best.group.position.x - playerPos.x;
      const dz = best.group.position.z - playerPos.z;
      const dy = ty - (playerPos.y + eyeHeight);
      yaw = Math.atan2(-dx, -dz);
      pitch = Math.atan2(dy, Math.hypot(dx, dz));
      camera.position.set(playerPos.x, playerPos.y + eyeHeight, playerPos.z);
      camera.rotation.order = "YXZ";
      camera.rotation.y = yaw;
      camera.rotation.x = pitch;
      camera.updateMatrixWorld(true);
      return true;
    },
    setAds(on) { ads = !!on; },
    fireOnce,
    triggerReload,
    switchWeapon,
    throwEmp,
    doMelee,
    forcePlayerDamage(amt) { damagePlayer(amt, playerPos.clone().add(new THREE.Vector3(0, 0, -5))); },
    setDifficulty(k) { if (DIFFS[k]) { prefs = host.savePrefs({ difficulty: k }); difficulty = k; startNewGame(); paused = false; } },
    debugStep(seconds) {
      const n = Math.round(seconds / (1 / 60));
      for (let i = 0; i < n; i++) {
        if (paused || gameOver) break;
        updateSim(1 / 60);
        scene.updateMatrixWorld(true);
      }
    },
    debugEnemies() { return enemies.map(e => ({ kind: e.kind, x: +e.group.position.x.toFixed(1), z: +e.group.position.z.toFixed(1), hp: Math.round(e.hp), speed: +e.speed.toFixed(2), charging: e.chargeTimer > 0 })); },
    getDebugState() {
      return {
        difficulty,
        hp: Math.round(hp),
        score,
        wave,
        kills,
        enemiesLeft: enemies.length,
        wpnId: WEAPONS[wpnIdx].id,
        ammo: mags[wpnIdx],
        reloading: reloadTimer > 0,
        ads,
        fov: Math.round(camera.fov),
        crouching,
        empCount,
        pos: { x: +playerPos.x.toFixed(2), z: +playerPos.z.toFixed(2) },
        yaw: +yaw.toFixed(3),
        fps,
        paused,
        gameOver,
        rotatePromptVisible: elRotatePrompt ? !elRotatePrompt.hidden : false
      };
    }
  };
}
