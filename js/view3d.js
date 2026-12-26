import * as THREE from "three";
import { assetUrl } from "./paths.js";
import { NPC_LOOK, getScene3d } from "./world3d.js";

const SKY_TOP = 0x6f8fb8;
const SKY_HORIZON = 0xf0b56a;

function hex(color) {
  return new THREE.Color(color);
}

function mat(color, extras = {}) {
  return new THREE.MeshStandardMaterial({
    color: hex(color),
    roughness: extras.roughness ?? 0.86,
    metalness: extras.metalness ?? 0.04,
    emissive: extras.emissive ? hex(extras.emissive) : 0x000000,
    emissiveIntensity: extras.emissiveIntensity ?? 0,
  });
}

function addBox(group, x, y, z, w, h, d, color, extras = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), extras.material || mat(color, extras));
  mesh.position.set(x, y, z);
  if (extras.yaw) mesh.rotation.y = extras.yaw;
  group.add(mesh);
  return mesh;
}

function addCyl(group, x, y, z, radius, height, color) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 10), mat(color));
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}

function addSphere(group, x, y, z, radius, color, extras = {}) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 10), extras.material || mat(color, extras));
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}

function makeLabel(text) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "rgba(42, 24, 72, 0.72)";
  ctx.roundRect(16, 24, 480, 80, 18);
  ctx.fill();
  ctx.fillStyle = "#f7f4ff";
  ctx.font = "bold 42px Palatino, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, 66);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  sprite.scale.set(3.1, 0.78, 1);
  return sprite;
}

function makePerson({ cloth, skin, hair }, scale = 1) {
  const root = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28 * scale, 0.72 * scale, 4, 10), mat(cloth));
  body.position.y = 0.72 * scale;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2 * scale, 12, 10), mat(skin));
  head.position.y = 1.32 * scale;
  const hairMesh = new THREE.Mesh(new THREE.SphereGeometry(0.21 * scale, 10, 8), mat(hair));
  hairMesh.position.set(0, 1.4 * scale, -0.02 * scale);
  hairMesh.scale.set(1, 0.72, 1);
  root.add(body, head, hairMesh);
  return root;
}

function addTree(group, x, z, scale = 1) {
  addCyl(group, x, 1.1 * scale, z, 0.18 * scale, 2.2 * scale, 0x52361c);
  addSphere(group, x, 2.5 * scale, z, 1.15 * scale, 0x3d6a38);
  addSphere(group, x + 0.4 * scale, 2.2 * scale, z + 0.2, 0.8 * scale, 0x345c30);
}

function addLantern(group, x, z) {
  addCyl(group, x, 1.3, z, 0.06, 2.6, 0x2c2824);
  addBox(group, x, 2.55, z, 0.28, 0.34, 0.28, 0xffcc6a, { emissive: 0xffb347, emissiveIntensity: 1.1 });
  const light = new THREE.PointLight(0xffc878, 1.3, 8, 2);
  light.position.set(x, 2.55, z);
  group.add(light);
}

function addCottage(group, house) {
  const root = new THREE.Group();
  root.position.set(house.pos.x, 0, house.pos.z);
  root.rotation.y = house.yaw;
  addBox(root, 0, 1.5, 0, 5.4, 3.0, 4.6, house.wall);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.3, 1.9, 4), mat(0x4a3a48));
  roof.position.y = 3.85;
  roof.rotation.y = Math.PI / 4;
  root.add(roof);
  addBox(root, 0, 1.05, 2.32, 1.15, 2.1, 0.12, 0x472e1a);
  addBox(root, -1.6, 1.7, 2.32, 0.9, 0.9, 0.08, 0xffc76b, { emissive: 0xffb347, emissiveIntensity: 0.9 });
  addBox(root, 1.6, 1.7, 2.32, 0.9, 0.9, 0.08, 0xffc76b, { emissive: 0xffb347, emissiveIntensity: 0.9 });
  addBox(root, 1.8, 3.7, -1.2, 0.5, 1.2, 0.5, 0x665c52);
  const label = makeLabel(house.label);
  label.position.set(0, 4.6, 2.2);
  root.add(label);
  group.add(root);
}

function addBackdrop(group, texture, x, y, z, w, h) {
  const material = texture
    ? new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide })
    : new THREE.MeshBasicMaterial({ color: 0xd9a066, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  mesh.position.set(x, y, z);
  group.add(mesh);
}

function addRoomShell(group, wall, floor) {
  addBox(group, 0, -0.12, 0, 14.4, 0.24, 14.4, floor);
  addBox(group, 0, 1.7, -7.05, 14.4, 3.4, 0.3, wall);
  addBox(group, 0, 1.7, 7.05, 14.4, 3.4, 0.3, wall);
  addBox(group, -7.05, 1.7, 0, 0.3, 3.4, 14.4, wall);
  addBox(group, 7.05, 1.7, 0, 0.3, 3.4, 14.4, wall);
  addBox(group, 0, 3.5, 0, 14.4, 0.2, 14.4, wall);
}

export class HopeforthView {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.1, 180);
    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);
    this.player = makePerson({ cloth: 0x3d6ea8, skin: 0xe2b894, hair: 0x2a221c }, 1.05);
    this.scene.add(this.player);
    this.textures = {};
    this.currentSceneId = "";
    this.building = false;
    this.loader = new THREE.TextureLoader();
    this.hemi = new THREE.HemisphereLight(0xffe2b8, 0x3d4a32, 0.85);
    this.sun = new THREE.DirectionalLight(0xffd2a0, 1.15);
    this.sun.position.set(18, 22, 10);
    this.scene.add(this.hemi, this.sun);
    this.ready = this.loadTextures();
  }

  async loadTextures() {
    const files = [
      "bg-town-path.jpg",
      "bg-safe-haven.jpg",
      "bg-quiet-garden.jpg",
      "source-village.jpg",
      "title-hopeforth.jpg",
    ];
    await Promise.all(files.map(async (file) => {
      try {
        const texture = await this.loader.loadAsync(assetUrl(`assets/${file}`));
        texture.colorSpace = THREE.SRGBColorSpace;
        this.textures[file] = texture;
      } catch {
        this.textures[file] = null;
      }
    }));
  }

  resize() {
    const wrap = this.canvas.parentElement;
    const width = Math.max(280, Math.floor(wrap.clientWidth));
    const height = Math.max(280, Math.min(560, Math.floor(width * 0.62)));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.renderer.setSize(width, height, false);
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
    }
    this.canvas.style.width = "100%";
    this.canvas.style.height = `${height}px`;
  }

  clearWorld() {
    while (this.worldGroup.children.length) {
      const child = this.worldGroup.children[0];
      this.worldGroup.remove(child);
      child.traverse((node) => {
        if (node.geometry) node.geometry.dispose();
      });
    }
  }

  buildTown() {
    const g = this.worldGroup;
    this.scene.background = hex(0xe0a15a);
    this.scene.fog = new THREE.Fog(0xe0a15a, 34, 92);
    addBox(g, 0, -0.12, 0, 78, 0.24, 78, 0x547044);
    addBox(g, 0, 0.02, 0, 5.2, 0.08, 42, 0x75685a);
    addBox(g, 0, 0.02, -2, 28, 0.08, 4.4, 0x75685a);
    addBox(g, -10, 0.02, 8, 4.2, 0.08, 16, 0x75685a);
    addBox(g, 12, 0.02, 6, 4.2, 0.08, 18, 0x75685a);
    addBackdrop(g, this.textures["bg-town-path.jpg"] || this.textures["title-hopeforth.jpg"], 0, 16, -42, 120, 64);
    addSphere(g, -28, -4, -34, 8, 0x667656);
    addSphere(g, 30, -4, -34, 8, 0x617050);
    getScene3d("town").cottages.forEach((house) => addCottage(g, house));
    addBox(g, -10.1, 1.1, -16.5, 0.45, 2.2, 0.45, 0x807a70);
    addBox(g, -6.9, 1.1, -16.5, 0.45, 2.2, 0.45, 0x807a70);
    addBox(g, -8.5, 2.15, -16.5, 3.6, 0.25, 0.3, 0x473828);
    const gardenLabel = makeLabel("Quiet Garden");
    gardenLabel.position.set(-8.5, 2.8, -16.5);
    g.add(gardenLabel);
    addBox(g, 9.5, 0.7, -16.8, 0.18, 1.4, 0.18, 0x593d24);
    addBox(g, 10.05, 1.25, -16.8, 1.2, 0.45, 0.08, 0x6b4c2e);
    const riverLabel = makeLabel("Riverside Path");
    riverLabel.position.set(9.5, 2.1, -16.8);
    g.add(riverLabel);
    addBox(g, 0, 0.7, -20.5, 0.18, 1.4, 0.18, 0x593d24);
    addBox(g, 0.55, 1.25, -20.5, 1.2, 0.45, 0.08, 0x6b4c2e);
    const hillLabel = makeLabel("Hill Overlook");
    hillLabel.position.set(0, 2.1, -20.5);
    g.add(hillLabel);
    [[-18, -12, 1.15], [18.5, -13, 1.3], [-20, 4, 1], [20, 2, 1.2], [-6, 16, 0.9], [7, 17, 1.05]]
      .forEach(([x, z, s]) => addTree(g, x, z, s));
    addBox(g, -16, 0.55, -2, 0.45, 1.1, 10, 0x807a70);
    addBox(g, 16.5, 0.55, -1, 0.45, 1.1, 10, 0x807a70);
    [[-3.2, 4], [3.2, 4], [-3.2, -8], [3.2, -8]].forEach(([x, z]) => addLantern(g, x, z));
    addSphere(g, -4.5, 0.18, 7.5, 0.22, 0x9e6190);
    addSphere(g, 4.8, 0.16, 6.2, 0.2, 0xb07aa0);
    const townLabel = makeLabel("Hopeforth Town");
    townLabel.position.set(0, 3.4, 14.4);
    g.add(townLabel);
  }

  buildInterior(sceneId) {
    const g = this.worldGroup;
    const outdoor = ["garden", "riverside", "overlook"].includes(sceneId);
    this.scene.fog = outdoor ? new THREE.Fog(0xe8b57a, 18, 48) : new THREE.Fog(0x6a5340, 16, 36);
    this.scene.background = hex(outdoor ? SKY_HORIZON : 0x3a2c24);
    if (sceneId === "safe_haven") {
      addRoomShell(g, 0x806b56, 0x615044);
      addBackdrop(g, this.textures["bg-safe-haven.jpg"], 0, 2.4, -6.85, 13.4, 7.2);
      addBox(g, -3.4, 0.55, -1.6, 1.5, 1.1, 1.4, 0x8c7556);
      addBox(g, -3.4, 1.2, -1.85, 1.5, 0.7, 0.28, 0x806b52);
      addBox(g, 0.2, 0.42, -0.4, 1.8, 0.18, 1.1, 0x664528);
      addBox(g, 3.6, 1.1, 1.8, 0.7, 2.2, 1.6, 0x5c3d24);
      const lamp = new THREE.PointLight(0xffd09a, 1.8, 12, 2);
      lamp.position.set(0.2, 2.2, -0.2);
      g.add(lamp);
    } else if (sceneId === "garden") {
      addBox(g, 0, -0.12, 0, 22, 0.24, 22, 0x4d663d);
      addBox(g, 0, 0.02, 1.5, 3.2, 0.08, 12, 0x75685a);
      addBackdrop(g, this.textures["bg-quiet-garden.jpg"], 0, 6.2, -9.6, 22, 12);
      addBox(g, -8.5, 0.65, 0, 0.5, 1.3, 16, 0x807a70);
      addBox(g, 8.5, 0.65, 0, 0.5, 1.3, 16, 0x807a70);
      addBox(g, 0, 0.65, -8.2, 17.4, 1.3, 0.5, 0x807a70);
      addTree(g, 3.4, -2.2, 1.45);
      addBox(g, 3.2, 0.42, 0.4, 2.2, 0.16, 0.7, 0x664528);
      addSphere(g, -3.5, 0.18, -1.5, 0.22, 0x9e6190);
    } else if (sceneId === "library") {
      addRoomShell(g, 0x75604c, 0x524032);
      addBackdrop(g, this.textures["source-village.jpg"], 0, 2.5, -6.85, 8.5, 4.6);
      addBox(g, -5.2, 1.5, -1.5, 0.5, 3.0, 6.5, 0x573824);
      addBox(g, 5.2, 1.5, -1.5, 0.5, 3.0, 6.5, 0x573824);
      addBox(g, 0, 0.55, -0.6, 3.4, 0.16, 1.3, 0x6b4728);
      const lamp = new THREE.PointLight(0xffcc80, 1.6, 10, 2);
      lamp.position.set(1.2, 2.0, -0.6);
      g.add(lamp);
    } else if (sceneId === "community_kitchen") {
      addRoomShell(g, 0x847056, 0x66523d);
      addBackdrop(g, this.textures["bg-town-path.jpg"], 0, 2.5, -6.85, 8.5, 4.6);
      addBox(g, -3.8, 0.7, -2.4, 3.2, 1.4, 1.1, 0x735233);
      addBox(g, 3.6, 0.7, -2.2, 2.6, 1.4, 1.1, 0x735233);
      addCyl(g, 0.2, 0.7, 0.4, 0.7, 0.12, 0x805c38);
      const lamp = new THREE.PointLight(0xffcc84, 1.6, 10, 2);
      lamp.position.set(0, 2.2, 0);
      g.add(lamp);
    } else if (sceneId === "riverside") {
      addBox(g, 0, -0.12, 2, 24, 0.24, 18, 0x576642);
      addBox(g, 0, -0.02, -5.5, 24, 0.08, 6.5, 0x476b80);
      addBox(g, 0, 0.02, 2.2, 4.0, 0.08, 12, 0x75685a);
      addBackdrop(g, this.textures["source-village.jpg"], 0, 7, -12, 28, 14);
      addSphere(g, -3.2, 0.18, -2.4, 0.35, 0x807a70);
      addSphere(g, 2.6, 0.16, -2.8, 0.28, 0x7a756c);
      addTree(g, -7, 1, 1.1);
      addTree(g, 7.2, 0.4, 1.2);
    } else if (sceneId === "overlook") {
      addBox(g, 0, -0.12, 0, 22, 0.24, 22, 0x5c6648);
      addBox(g, 0, 0.18, -1.5, 10, 0.36, 8, 0x66604c);
      addBackdrop(g, this.textures["bg-town-path.jpg"], 0, 7.2, -11, 26, 14);
      addBox(g, 0, 0.7, -5.4, 10, 0.7, 0.4, 0x807a70);
      addTree(g, -6.5, 2, 1);
    } else if (sceneId === "workshop") {
      addRoomShell(g, 0x7a6652, 0x564434);
      addBackdrop(g, this.textures["source-village.jpg"], 0, 2.5, -6.85, 8.5, 4.6);
      addBox(g, -4.8, 1.6, -2.5, 0.2, 2.4, 3.2, 0x664c34);
      addBox(g, 0.2, 0.5, -1.2, 1.6, 0.14, 1.0, 0x6b4728);
      addCyl(g, 1.6, 0.4, -0.4, 0.28, 0.8, 0x614228);
      const lamp = new THREE.PointLight(0xffc878, 1.5, 10, 2);
      lamp.position.set(0, 2.2, 0);
      g.add(lamp);
    }
    addBox(g, 0, 1.15, 6.7, 1.4, 2.3, 0.16, 0x4c331e);
    const leave = makeLabel("Town path");
    leave.position.set(0, 2.7, 6.5);
    g.add(leave);
    const scene = getScene3d(sceneId);
    scene.npcs.forEach((npc) => {
      const look = NPC_LOOK[npc.id] || NPC_LOOK.alex;
      const person = makePerson(look);
      person.position.set(npc.x, 0, npc.z);
      const label = makeLabel(npc.name);
      label.position.set(0, 1.85, 0);
      person.add(label);
      g.add(person);
    });
  }

  async setScene(sceneId) {
    await this.ready;
    if (this.currentSceneId === sceneId || this.building) return;
    this.building = true;
    this.clearWorld();
    this.currentSceneId = sceneId;
    if (sceneId === "town") this.buildTown();
    else this.buildInterior(sceneId);
    this.building = false;
  }

  updatePlayer(pose) {
    this.player.position.set(pose.x, 0, pose.z);
    this.player.rotation.y = pose.yaw || 0;
  }

  updateCamera(pose) {
    const yaw = pose.cameraYaw ?? pose.yaw ?? 0;
    const pitch = pose.pitch ?? -0.28;
    const distance = 4.4;
    const height = 1.55;
    const camX = pose.x + Math.sin(yaw) * distance;
    const camZ = pose.z + Math.cos(yaw) * distance;
    const camY = height + Math.sin(-pitch) * 1.4;
    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(pose.x, 1.25, pose.z);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
