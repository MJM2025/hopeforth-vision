import * as THREE from "./vendor/three.module.js";

const canvas = document.getElementById("town-canvas");
const placeEl = document.getElementById("town-place");
const noteEl = document.getElementById("town-note");
const errorEl = document.getElementById("town-error");

const places = [
  { name: "Garden gate", note: "The iron gate opens onto the cobbled road.", x: 0.2, z: 12.4 },
  { name: "Quiet Garden", note: "A walled garden with a bench, just off the path.", x: -0.4, z: 7.2 },
  { name: "Safe Haven", note: "A warm stone cottage. The windows are lit, and nobody hurries you inside.", x: 0.3, z: 4.4 },
  { name: "Lantern Library", note: "A lamp marks the library door farther down the lane.", x: -0.2, z: -2.2 },
  { name: "Community Kitchen", note: "A shared kitchen sits where the road bends toward the square.", x: 0.4, z: -8.2 },
  { name: "Riverside Path", note: "The lane slips left toward water and smooth stones.", x: -0.6, z: -13.6 },
  { name: "Open Workshop", note: "Tools and cedar wait in the workshop by the lower houses.", x: 0.3, z: -16.8 },
  { name: "Hill Overlook", note: "The road climbs toward the mist and the far hills.", x: 0.1, z: -23.5 },
];

const blockers = [];

const keys = new Set();
const walk = { forward: false, back: false, left: false, right: false };

function showError() {
  errorEl?.classList.remove("hidden");
}

function hash(n) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

function stoneMaterial(color) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.86, metalness: 0.04 });
}

function addBox(parent, w, h, d, material, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function makeSky() {
  const canvasSky = document.createElement("canvas");
  canvasSky.width = 16;
  canvasSky.height = 256;
  const ctx = canvasSky.getContext("2d");
  const gradient = ctx.createLinearGradient(0, 0, 0, 256);
  gradient.addColorStop(0, "#7ea0b0");
  gradient.addColorStop(0.38, "#f0c27a");
  gradient.addColorStop(0.62, "#f6d7a4");
  gradient.addColorStop(1, "#d7c4a2");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 16, 256);
  const texture = new THREE.CanvasTexture(canvasSky);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function cottage(options) {
  const group = new THREE.Group();
  const wall = stoneMaterial(options.wall || "#cbb79a");
  const roof = stoneMaterial(options.roof || "#3d4654");
  const trim = stoneMaterial("#8d7358");
  addBox(group, options.w, options.h, options.d, wall, 0, options.h / 2, 0);
  const roofMesh = new THREE.Mesh(new THREE.ConeGeometry(Math.max(options.w, options.d) * 0.78, options.h * 0.72, 4), roof);
  roofMesh.position.y = options.h + options.h * 0.28;
  roofMesh.rotation.y = Math.PI / 4;
  roofMesh.castShadow = true;
  group.add(roofMesh);
  addBox(group, 0.18, options.h * 1.15, 0.18, trim, options.w * 0.28, options.h * 0.95, 0);
  const glow = new THREE.MeshStandardMaterial({
    color: "#ffe1a0",
    emissive: "#ffb24a",
    emissiveIntensity: 1.4,
    roughness: 0.4,
  });
  addBox(group, 0.7, 0.85, 0.08, glow, -options.w * 0.18, options.h * 0.55, options.d / 2 + 0.02);
  addBox(group, 0.7, 0.85, 0.08, glow, options.w * 0.2, options.h * 0.55, options.d / 2 + 0.02);
  addBox(group, 0.7, 1.3, 0.1, stoneMaterial("#5a3b28"), 0, 0.65, options.d / 2 + 0.03);
  const light = new THREE.PointLight("#ffc878", 8, 10, 2);
  light.position.set(0, options.h * 0.6, options.d / 2 + 0.6);
  group.add(light);
  group.position.set(options.x, 0, options.z);
  group.rotation.y = options.rot || 0;
  const reach = Math.max(options.w, options.d) * 0.62;
  blockers.push({ x: options.x, z: options.z, radius: reach });
  return group;
}

function blocked(x, z) {
  return blockers.some((blocker) => Math.hypot(blocker.x - x, blocker.z - z) < blocker.radius);
}

function lamp(x, z) {
  const group = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({ color: "#1c1a18", roughness: 0.45, metalness: 0.6 });
  addBox(group, 0.12, 2.6, 0.12, iron, 0, 1.3, 0);
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.48, 0.38),
    new THREE.MeshStandardMaterial({ color: "#ffe7b0", emissive: "#ffb347", emissiveIntensity: 2.2 })
  );
  glass.position.y = 2.7;
  group.add(glass);
  const light = new THREE.PointLight("#ffd089", 14, 12, 2);
  light.position.y = 2.7;
  group.add(light);
  group.position.set(x, 0, z);
  return group;
}

function tree(x, z, scale) {
  const group = new THREE.Group();
  addBox(group, 0.28, 1.6, 0.28, stoneMaterial("#5a4030"), 0, 0.8, 0);
  const crown = new THREE.Mesh(new THREE.SphereGeometry(1.3, 10, 8), stoneMaterial("#3f6a45"));
  crown.position.y = 2.2;
  crown.scale.set(1.1, 0.9, 1);
  crown.castShadow = true;
  group.add(crown);
  group.position.set(x, 0, z);
  group.scale.setScalar(scale);
  return group;
}

function wallRun(x, z, length, rot) {
  const group = new THREE.Group();
  const stone = stoneMaterial("#b7aa96");
  for (let i = 0; i < length; i += 1) {
    const h = 0.7 + hash(i + x) * 0.25;
    addBox(group, 0.85, h, 0.42, stone, i * 0.8, h / 2, 0);
  }
  group.position.set(x, 0, z);
  group.rotation.y = rot;
  return group;
}

function flowers(x, z, color) {
  const group = new THREE.Group();
  for (let i = 0; i < 18; i += 1) {
    const bloom = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 6, 6),
      stoneMaterial(i % 3 === 0 ? "#efe6f4" : color)
    );
    bloom.position.set((hash(i + x) - 0.5) * 1.8, 0.18, (hash(i + z + 3) - 0.5) * 1.4);
    group.add(bloom);
  }
  group.position.set(x, 0, z);
  return group;
}

function buildWorld(scene) {
  scene.background = makeSky();
  scene.fog = new THREE.Fog("#e4c9a0", 18, 62);

  const hemi = new THREE.HemisphereLight("#ffe6c2", "#3d5348", 1.15);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight("#ffd7a1", 2.1);
  sun.position.set(-16, 10, 18);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  scene.add(sun);

  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(2.4, 20, 16),
    new THREE.MeshBasicMaterial({ color: "#fff1c4" })
  );
  sunDisc.position.set(-18, 7.5, -36);
  scene.add(sunDisc);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 90),
    new THREE.MeshStandardMaterial({ color: "#6d7d58", roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const cobbleGeo = new THREE.BoxGeometry(0.72, 0.08, 0.52);
  const cobbles = new THREE.InstancedMesh(cobbleGeo, stoneMaterial("#8d8174"), 900);
  const dummy = new THREE.Object3D();
  let index = 0;
  for (let z = 14; z > -30 && index < 900; z -= 0.58) {
    const bend = Math.sin(z * 0.08) * 1.1;
    for (let x = -1.7; x <= 1.7; x += 0.74) {
      dummy.position.set(x + bend + (hash(index) - 0.5) * 0.08, 0.04, z);
      dummy.rotation.y = (hash(index + 4) - 0.5) * 0.3;
      dummy.scale.set(0.9 + hash(index + 2) * 0.2, 1, 0.9 + hash(index + 6) * 0.2);
      dummy.updateMatrix();
      cobbles.setMatrixAt(index, dummy.matrix);
      const shade = 0.45 + hash(index + 8) * 0.2;
      cobbles.setColorAt(index, new THREE.Color(shade, shade * 0.92, shade * 0.82));
      index += 1;
    }
  }
  cobbles.count = index;
  cobbles.instanceMatrix.needsUpdate = true;
  if (cobbles.instanceColor) cobbles.instanceColor.needsUpdate = true;
  cobbles.receiveShadow = true;
  scene.add(cobbles);

  scene.add(cottage({ x: 6.2, z: 5.2, w: 4.4, h: 3.1, d: 3.6, rot: -0.35, wall: "#cfc0a8", roof: "#343c48" }));
  scene.add(cottage({ x: -6.3, z: -1.2, w: 3.6, h: 2.7, d: 3.2, rot: 0.5, wall: "#d5c4aa", roof: "#3a3344" }));
  scene.add(cottage({ x: 6.4, z: -8.2, w: 3.8, h: 2.8, d: 3.3, rot: -0.4, wall: "#cbb79c", roof: "#403848" }));
  scene.add(cottage({ x: -6.6, z: -10.5, w: 3.4, h: 2.6, d: 3.1, rot: 0.35, wall: "#d2c2a6", roof: "#2f3844" }));
  scene.add(cottage({ x: 6.1, z: -16.8, w: 3.7, h: 2.7, d: 3.2, rot: -0.25, wall: "#c8b496", roof: "#3b3340" }));
  scene.add(cottage({ x: -5.8, z: -20.4, w: 3.3, h: 2.5, d: 3, rot: 0.2, wall: "#d0bea4", roof: "#343c48" }));

  const pillar = stoneMaterial("#c2b39c");
  addBox(scene, 0.7, 2.1, 0.7, pillar, 2.3, 1.05, 11.2);
  addBox(scene, 0.7, 2.1, 0.7, pillar, 4.5, 1.05, 11.2);
  const iron = new THREE.MeshStandardMaterial({ color: "#171614", metalness: 0.7, roughness: 0.35 });
  addBox(scene, 1.5, 1.7, 0.08, iron, 3.4, 0.95, 11.2);

  scene.add(wallRun(-9.2, 12, 8, 0.15));
  scene.add(wallRun(8.4, 8.5, 6, 1.2));
  scene.add(lamp(2.4, 8.4));
  scene.add(lamp(-2.2, 2.2));
  scene.add(lamp(2.6, -5.5));
  scene.add(lamp(-2.4, -13));
  scene.add(lamp(1.8, -21));

  scene.add(tree(-8.5, 9, 1.3));
  scene.add(tree(9.2, 1.5, 1.5));
  scene.add(tree(-9, -6, 1.2));
  scene.add(tree(8.8, -12, 1.4));
  scene.add(tree(-3.5, -26, 1.8));
  scene.add(tree(4.5, -27, 1.6));

  scene.add(flowers(5.1, 7.4, "#d7c4ef"));
  scene.add(flowers(4.6, 3.2, "#f4efe4"));
  scene.add(flowers(-4.8, 6.4, "#efe6c8"));
  scene.add(person(1.7, 4.6));

  for (let i = 0; i < 7; i += 1) {
    const hill = new THREE.Mesh(
      new THREE.SphereGeometry(10 + i, 16, 12),
      new THREE.MeshStandardMaterial({ color: i % 2 ? "#8aa0a4" : "#6f8b78", roughness: 1 })
    );
    hill.position.set(-28 + i * 9, -3.5, -42 - (i % 3) * 3);
    hill.scale.y = 0.38;
    scene.add(hill);
  }
}

function person(x, z) {
  const group = new THREE.Group();
  addBox(group, 0.42, 0.7, 0.28, stoneMaterial("#1d5a52"), 0, 1.05, 0);
  addBox(group, 0.36, 0.55, 0.22, stoneMaterial("#3d4654"), 0, 0.42, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), stoneMaterial("#e2c2a4"));
  head.position.y = 1.55;
  head.castShadow = true;
  group.add(head);
  group.position.set(x, 0, z);
  return group;
}

function nearestPlace(x, z) {
  let best = places[0];
  let bestDist = Infinity;
  for (const place of places) {
    const dist = Math.hypot(place.x - x, place.z - z);
    if (dist < bestDist) {
      best = place;
      bestDist = dist;
    }
  }
  return best;
}

function start() {
  if (!canvas) return;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  } catch {
    showError();
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 120);
  buildWorld(scene);

  const player = { x: 0.1, z: 14.2, yaw: 0, pitch: -0.02 };
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  function resize() {
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    renderer.setSize(width, height, false);
    renderer.setViewport(0, 0, width, height);
    camera.aspect = width / Math.max(height, 1);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }

  function look(dx, dy) {
    player.yaw -= dx * 0.005;
    player.pitch = Math.max(-0.6, Math.min(0.35, player.pitch - dy * 0.004));
  }

  canvas.addEventListener("pointerdown", (event) => {
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!dragging) return;
    look(event.clientX - lastX, event.clientY - lastY);
    lastX = event.clientX;
    lastY = event.clientY;
  });
  canvas.addEventListener("pointerup", () => { dragging = false; });
  canvas.addEventListener("pointercancel", () => { dragging = false; });

  window.addEventListener("keydown", (event) => {
    const tag = event.target && event.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    keys.add(event.key.toLowerCase());
  });
  window.addEventListener("keyup", (event) => {
    keys.delete(event.key.toLowerCase());
  });

  document.querySelectorAll("[data-walk]").forEach((button) => {
    const dir = button.getAttribute("data-walk");
    const set = (on) => { walk[dir] = on; };
    button.addEventListener("pointerdown", (event) => { event.preventDefault(); set(true); });
    button.addEventListener("pointerup", () => set(false));
    button.addEventListener("pointerleave", () => set(false));
    button.addEventListener("pointercancel", () => set(false));
  });

  window.addEventListener("resize", resize);
  new ResizeObserver(resize).observe(canvas);
  resize();

  let last = performance.now();
  let lastSignal = "";
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const speed = 4.2;
    let step = 0;
    let strafe = 0;
    if (keys.has("w") || keys.has("arrowup") || walk.forward) step += 1;
    if (keys.has("s") || keys.has("arrowdown") || walk.back) step -= 1;
    if (keys.has("a") || keys.has("arrowleft") || walk.left) strafe -= 1;
    if (keys.has("d") || keys.has("arrowright") || walk.right) strafe += 1;
    const sin = Math.sin(player.yaw);
    const cos = Math.cos(player.yaw);
    const nextX = player.x + (-sin * step + cos * strafe) * speed * dt;
    const nextZ = player.z + (-cos * step - sin * strafe) * speed * dt;
    if (!blocked(nextX, player.z)) player.x = nextX;
    if (!blocked(player.x, nextZ)) player.z = nextZ;
    player.x = Math.max(-11, Math.min(11, player.x));
    player.z = Math.max(-28, Math.min(15, player.z));

    camera.position.set(player.x, 1.65, player.z);
    camera.rotation.order = "YXZ";
    camera.rotation.y = player.yaw;
    camera.rotation.x = player.pitch;

    const place = nearestPlace(player.x, player.z);
    if (placeEl) placeEl.textContent = place.name;
    if (noteEl) noteEl.textContent = place.note;
    const nearAlex = Math.hypot(player.x - 1.7, player.z - 4.6) < 4.2;
    const walked = Math.hypot(player.x - 0.1, player.z - 14.2) > 2.4;
    const signal = `${place.name}|${nearAlex}|${walked}`;
    if (signal !== lastSignal) {
      lastSignal = signal;
      window.dispatchEvent(new CustomEvent("hopeforth-town", {
        detail: { place: place.name, nearAlex, walked, x: player.x, z: player.z },
      }));
    }

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

start();
