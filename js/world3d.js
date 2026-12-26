/** Hopeforth 3D town and interiors. Coordinates are meters on the XZ plane. */

export const PLAYER_RADIUS = 0.38;
export const INTERACT_RANGE = 2.6;

export const NPC_LOOK = {
  alex: { cloth: 0xc81e3a, skin: 0xe2b894, hair: 0x1c1412 },
  mira: { cloth: 0xd6455d, skin: 0xe8c4a4, hair: 0x8a3a28 },
  rowan: { cloth: 0x9e1d34, skin: 0xd9ae88, hair: 0x241c18 },
  jordan: { cloth: 0xc81e3a, skin: 0xe0b890, hair: 0x4a3424 },
  jun: { cloth: 0x3d4f9a, skin: 0xe6c2a0, hair: 0x141018 },
  elena: { cloth: 0x2f5f8a, skin: 0xe4be9c, hair: 0x5a4030 },
  soren: { cloth: 0x6a3d86, skin: 0xddb492, hair: 0x3a3028 },
  kai: { cloth: 0x8a3048, skin: 0xd8ae86, hair: 0x2a221c },
};

const TOWN_SPAWNS = {
  safe_haven: { spawnX: -10.2, spawnZ: -1.6, yaw: 0.2 },
  library: { spawnX: 10.6, spawnZ: -2.2, yaw: -0.2 },
  community_kitchen: { spawnX: -11.2, spawnZ: 12.6, yaw: 3.0 },
  workshop: { spawnX: 11.4, spawnZ: 13.0, yaw: -3.0 },
  garden: { spawnX: -8.5, spawnZ: -13.4, yaw: 0 },
  riverside: { spawnX: 9.5, spawnZ: -13.8, yaw: 0 },
  overlook: { spawnX: 0.0, spawnZ: -17.2, yaw: 0 },
};

function box(x, z, w, d, yaw = 0) {
  return { type: "box", x, z, w, d, yaw };
}

function circle(x, z, r) {
  return { type: "circle", x, z, r };
}

function rotate(x, z, yaw) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { x: x * c + z * s, z: -x * s + z * c };
}

function cottageDoor(pos, yaw, localZ = 3.3) {
  const offset = rotate(0, localZ, yaw);
  return { x: pos.x + offset.x, z: pos.z + offset.z };
}

function townScene() {
  const cottages = [
    { id: "safe_haven", label: "Safe Haven", pos: { x: -11.5, z: -6.5 }, yaw: 0.35, wall: 0x9e8a72 },
    { id: "library", label: "Lantern Library", pos: { x: 11.8, z: -7.2 }, yaw: -0.4, wall: 0x94806c },
    { id: "community_kitchen", label: "Community Kitchen", pos: { x: -13.2, z: 8.4 }, yaw: 0.9, wall: 0x9a8068 },
    { id: "workshop", label: "Open Workshop", pos: { x: 13.4, z: 8.8 }, yaw: -0.95, wall: 0x8e7864 },
  ];
  const colliders = [
    ...cottages.map((house) => box(house.pos.x, house.pos.z, 5.6, 4.8, house.yaw)),
    box(-8.5, -16.5, 0.5, 0.5),
    box(-6.9, -16.5, 0.5, 0.5),
    box(-10.1, -16.5, 0.5, 0.5),
    box(-16, -2, 0.5, 10),
    box(16.5, -1, 0.5, 10),
    circle(-18, -12, 0.7),
    circle(18.5, -13, 0.75),
    circle(-20, 4, 0.65),
    circle(20, 2, 0.7),
    circle(-6, 16, 0.6),
    circle(7, 17, 0.65),
    circle(-3.2, 4, 0.18),
    circle(3.2, 4, 0.18),
    circle(-3.2, -8, 0.18),
    circle(3.2, -8, 0.18),
  ];
  const doors = [
    ...cottages.map((house) => {
      const door = cottageDoor(house.pos, house.yaw);
      return { type: "enter", locationId: house.id, label: house.label, x: door.x, z: door.z };
    }),
    { type: "enter", locationId: "garden", label: "Quiet Garden", x: -8.5, z: -15.4 },
    { type: "enter", locationId: "riverside", label: "Riverside Path", x: 9.5, z: -16.0 },
    { type: "enter", locationId: "overlook", label: "Hill Overlook", x: 0, z: -19.7 },
  ];
  return {
    id: "town",
    name: "Hopeforth Town",
    outdoor: true,
    spawn: { x: 0, z: 12.2, yaw: 0 },
    bounds: { minX: -36, maxX: 36, minZ: -36, maxZ: 36 },
    colliders,
    doors,
    npcs: [],
    cottages,
    visuals: "town",
  };
}

function roomScene(id, name, extras) {
  return {
    id,
    name,
    outdoor: Boolean(extras.outdoor),
    spawn: extras.spawn || { x: 0, z: 2.2, yaw: 0 },
    bounds: extras.bounds || { minX: -6.6, maxX: 6.6, minZ: -6.6, maxZ: 6.6 },
    colliders: extras.colliders || [],
    doors: [{ type: "exit", locationId: id, label: "Town path", x: 0, z: 5.8 }],
    npcs: extras.npcs || [],
    visuals: id,
  };
}

const INTERIORS = {
  safe_haven: roomScene("safe_haven", "Safe Haven", {
    colliders: [
      box(0, -7.05, 14.4, 0.35),
      box(0, 7.05, 14.4, 0.35),
      box(-7.05, 0, 0.35, 14.4),
      box(7.05, 0, 0.35, 14.4),
      box(-3.4, -1.6, 1.6, 1.5),
      box(0.2, -0.4, 1.9, 1.2),
      box(3.6, 1.8, 0.8, 1.7),
    ],
    npcs: [{ id: "alex", name: "Alex", x: 1.8, z: -2.2 }],
  }),
  garden: roomScene("garden", "Quiet Garden", {
    outdoor: true,
    spawn: { x: 0, z: 4.2, yaw: 0 },
    bounds: { minX: -8.2, maxX: 8.2, minZ: -8.0, maxZ: 8.2 },
    colliders: [
      box(-8.5, 0, 0.55, 16),
      box(8.5, 0, 0.55, 16),
      box(0, -8.2, 17.4, 0.55),
      circle(3.4, -2.2, 0.7),
      box(3.2, 0.4, 2.3, 0.8),
    ],
    npcs: [{ id: "mira", name: "Mira", x: 1.4, z: -1.4 }],
    doors: [{ type: "exit", locationId: "garden", label: "Town path", x: 0, z: 7.6 }],
  }),
  library: roomScene("library", "Lantern Library", {
    colliders: [
      box(0, -7.05, 14.4, 0.35),
      box(0, 7.05, 14.4, 0.35),
      box(-7.05, 0, 0.35, 14.4),
      box(7.05, 0, 0.35, 14.4),
      box(-5.2, -1.5, 0.6, 6.6),
      box(5.2, -1.5, 0.6, 6.6),
      box(0, -0.6, 3.5, 1.4),
    ],
    npcs: [{ id: "jun", name: "Jun", x: -1.3, z: -2.0 }],
  }),
  community_kitchen: roomScene("community_kitchen", "Community Kitchen", {
    colliders: [
      box(0, -7.05, 14.4, 0.35),
      box(0, 7.05, 14.4, 0.35),
      box(-7.05, 0, 0.35, 14.4),
      box(7.05, 0, 0.35, 14.4),
      box(-3.8, -2.4, 3.3, 1.2),
      box(3.6, -2.2, 2.7, 1.2),
      circle(0.2, 0.4, 0.8),
    ],
    npcs: [
      { id: "rowan", name: "Rowan", x: -1.6, z: -1.6 },
      { id: "jordan", name: "Jordan", x: 1.8, z: -1.4 },
    ],
  }),
  riverside: roomScene("riverside", "Riverside Path", {
    outdoor: true,
    spawn: { x: 0, z: 4.2, yaw: 0 },
    bounds: { minX: -11, maxX: 11, minZ: -8.2, maxZ: 8.4 },
    colliders: [
      box(0, -8.4, 24, 0.6),
      circle(-7, 1, 0.65),
      circle(7.2, 0.4, 0.7),
      circle(-3.2, -2.4, 0.4),
      circle(2.6, -2.8, 0.35),
    ],
    npcs: [{ id: "elena", name: "Elena", x: 0.8, z: -1.2 }],
    doors: [{ type: "exit", locationId: "riverside", label: "Town path", x: 0, z: 7.4 }],
  }),
  overlook: roomScene("overlook", "Hill Overlook", {
    outdoor: true,
    spawn: { x: 0, z: 4.4, yaw: 0 },
    bounds: { minX: -10, maxX: 10, minZ: -8.2, maxZ: 8.4 },
    colliders: [
      box(0, -5.4, 10.2, 0.5),
      circle(-6.5, 2, 0.6),
    ],
    npcs: [{ id: "soren", name: "Soren", x: 0.4, z: -2.0 }],
    doors: [{ type: "exit", locationId: "overlook", label: "Town path", x: 0, z: 7.6 }],
  }),
  workshop: roomScene("workshop", "Open Workshop", {
    colliders: [
      box(0, -7.05, 14.4, 0.35),
      box(0, 7.05, 14.4, 0.35),
      box(-7.05, 0, 0.35, 14.4),
      box(7.05, 0, 0.35, 14.4),
      box(-4.8, -2.5, 0.3, 3.3),
      box(0.2, -1.2, 1.7, 1.1),
      circle(1.6, -0.4, 0.35),
    ],
    npcs: [{ id: "kai", name: "Kai", x: -0.8, z: -2.0 }],
  }),
};

const TOWN = townScene();

export function getScene3d(sceneId) {
  if (sceneId === "town") return TOWN;
  return INTERIORS[sceneId] || TOWN;
}

export function townSpawn(locationId) {
  const door = TOWN_SPAWNS[locationId] || TOWN_SPAWNS.safe_haven;
  return {
    scene: "town",
    x: door.spawnX,
    y: 0,
    z: door.spawnZ,
    yaw: door.yaw,
    cameraYaw: door.yaw,
    pitch: -0.28,
    facing: "down",
  };
}

export function interiorSpawn(locationId) {
  const room = INTERIORS[locationId] || INTERIORS.safe_haven;
  return {
    scene: locationId,
    x: room.spawn.x,
    y: 0,
    z: room.spawn.z,
    yaw: room.spawn.yaw,
    cameraYaw: room.spawn.yaw,
    pitch: -0.28,
    facing: "up",
  };
}

export function defaultTownPose() {
  return { scene: "town", x: 0, y: 0, z: 12.2, yaw: 0, cameraYaw: 0, pitch: -0.28, facing: "up" };
}

export function isLegacyPose(pose) {
  if (!pose) return true;
  if (!Number.isFinite(Number(pose.z))) return true;
  return Math.abs(Number(pose.x)) > 40 || Math.abs(Number(pose.y)) > 40;
}

function hitsBox(px, pz, radius, item) {
  const local = rotate(px - item.x, pz - item.z, -(item.yaw || 0));
  const hw = item.w / 2 + radius;
  const hd = item.d / 2 + radius;
  return Math.abs(local.x) < hw && Math.abs(local.z) < hd;
}

export function collides(scene, x, z, radius = PLAYER_RADIUS) {
  const bounds = scene.bounds;
  if (x < bounds.minX + radius || x > bounds.maxX - radius) return true;
  if (z < bounds.minZ + radius || z > bounds.maxZ - radius) return true;
  return scene.colliders.some((item) => {
    if (item.type === "circle") return Math.hypot(x - item.x, z - item.z) < item.r + radius;
    return hitsBox(x, z, radius, item);
  });
}

export function nearbyNpc(scene, x, z, maxDist = INTERACT_RANGE) {
  let best = null;
  let bestDist = maxDist;
  (scene.npcs || []).forEach((npc) => {
    const dist = Math.hypot(npc.x - x, npc.z - z);
    if (dist < bestDist) {
      best = npc;
      bestDist = dist;
    }
  });
  return best;
}

export function nearbyDoor(scene, x, z, maxDist = INTERACT_RANGE) {
  let best = null;
  let bestDist = maxDist;
  (scene.doors || []).forEach((door) => {
    const dist = Math.hypot(door.x - x, door.z - z);
    if (dist < bestDist) {
      best = door;
      bestDist = dist;
    }
  });
  return best;
}
