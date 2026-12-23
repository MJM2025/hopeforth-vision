export const TILE = 32;

const SOLID = new Set(["#", "T", "~", "H", "R", "F", "B", "W", "L", "K"]);

export const LOCATION_STYLE = {
  safe_haven: { roof: "#b4233a", wall: "#f4efe8", trim: "#6e1830", sign: "Safe Haven" },
  garden: { roof: "#3f6f8f", wall: "#e7f2f8", trim: "#23485c", sign: "Quiet Garden" },
  library: { roof: "#5b3d86", wall: "#efe6f8", trim: "#342250", sign: "Lantern Library" },
  community_kitchen: { roof: "#c81e3a", wall: "#fff6f4", trim: "#7a1830", sign: "Kitchen" },
  riverside: { roof: "#2f6f8a", wall: "#e5f3f8", trim: "#1d4658", sign: "Riverside" },
  overlook: { roof: "#6a4f86", wall: "#f3eef8", trim: "#3d2c58", sign: "Overlook" },
  workshop: { roof: "#8a3048", wall: "#f7eef2", trim: "#542033", sign: "Workshop" },
};

export const NPC_LOOK = {
  alex: { cloth: "#c81e3a", stripe: "#f7f4ff", hair: "#1c1412", skin: "#e2b894", fur: true, glasses: false },
  mira: { cloth: "#d6455d", stripe: "#fff7f8", hair: "#8a3a28", skin: "#e8c4a4", fur: true, glasses: false },
  rowan: { cloth: "#9e1d34", stripe: "#f4f0ff", hair: "#241c18", skin: "#d9ae88", fur: true, glasses: true },
  jordan: { cloth: "#c81e3a", stripe: "#ffe8ec", hair: "#4a3424", skin: "#e0b890", fur: true, glasses: false },
  jun: { cloth: "#3d4f9a", stripe: "#e7ecff", hair: "#141018", skin: "#e6c2a0", fur: true, glasses: true },
  elena: { cloth: "#2f5f8a", stripe: "#e8f4ff", hair: "#5a4030", skin: "#e4be9c", fur: true, glasses: false },
  soren: { cloth: "#6a3d86", stripe: "#f3e9ff", hair: "#3a3028", skin: "#ddb492", fur: true, glasses: true },
  kai: { cloth: "#8a3048", stripe: "#fff4f6", hair: "#2a221c", skin: "#d8ae86", fur: true, glasses: false },
};

function grid(width, height, fill) {
  return Array.from({ length: height }, () => Array.from({ length: width }, () => fill));
}

function inBounds(map, x, y) {
  return y >= 0 && y < map.length && x >= 0 && x < map[0].length;
}

function setTile(map, x, y, tile) {
  if (inBounds(map, x, y)) map[y][x] = tile;
}

function fillRect(map, x, y, w, h, tile) {
  for (let j = y; j < y + h; j += 1) {
    for (let i = x; i < x + w; i += 1) setTile(map, i, j, tile);
  }
}

function strokeRect(map, x, y, w, h, tile) {
  for (let i = x; i < x + w; i += 1) {
    setTile(map, i, y, tile);
    setTile(map, i, y + h - 1, tile);
  }
  for (let j = y; j < y + h; j += 1) {
    setTile(map, x, j, tile);
    setTile(map, x + w - 1, j, tile);
  }
}

function stampBuilding(map, x, y, w, h, doorX) {
  fillRect(map, x, y, w, h - 1, "R");
  fillRect(map, x, y + h - 2, w, 2, "H");
  setTile(map, doorX, y + h - 1, "D");
}

function stampPath(map, points) {
  const paintable = new Set([".", ",", "=", "^"]);
  for (let i = 0; i < points.length - 1; i += 1) {
    let [x, y] = points[i];
    const [tx, ty] = points[i + 1];
    while (x !== tx || y !== ty) {
      if (paintable.has(map[y][x])) setTile(map, x, y, "=");
      if (x !== tx) x += tx > x ? 1 : -1;
      else if (y !== ty) y += ty > y ? 1 : -1;
    }
    if (paintable.has(map[ty][tx])) setTile(map, tx, ty, "=");
  }
}

function buildTown() {
  const width = 42;
  const height = 30;
  const tiles = grid(width, height, ".");

  strokeRect(tiles, 0, 0, width, height, "T");
  fillRect(tiles, 1, 1, width - 2, 1, "T");
  fillRect(tiles, 1, height - 2, width - 2, 1, "T");

  fillRect(tiles, 1, 9, 4, 9, "~");
  fillRect(tiles, 5, 9, 1, 10, "=");
  setTile(tiles, 5, 13, "D");

  fillRect(tiles, 14, 1, 12, 6, "^");
  fillRect(tiles, 16, 2, 8, 3, "H");
  setTile(tiles, 19, 5, "D");
  setTile(tiles, 15, 3, "B");
  setTile(tiles, 24, 3, "B");

  fillRect(tiles, 28, 2, 12, 7, ",");
  strokeRect(tiles, 28, 2, 12, 7, "F");
  setTile(tiles, 33, 8, "D");
  setTile(tiles, 31, 4, "T");
  setTile(tiles, 36, 4, "T");
  setTile(tiles, 34, 5, "B");

  stampBuilding(tiles, 6, 12, 7, 5, 9);
  stampBuilding(tiles, 17, 12, 8, 5, 20);
  stampBuilding(tiles, 28, 12, 8, 5, 31);
  stampBuilding(tiles, 17, 22, 8, 5, 20);

  stampPath(tiles, [
    [20, 17],
    [20, 19],
    [9, 19],
    [9, 17],
  ]);
  stampPath(tiles, [
    [20, 19],
    [31, 19],
    [31, 17],
  ]);
  stampPath(tiles, [
    [20, 19],
    [20, 21],
    [16, 21],
    [16, 27],
    [20, 27],
  ]);
  stampPath(tiles, [
    [20, 17],
    [16, 17],
    [16, 7],
    [19, 7],
    [19, 6],
  ]);
  stampPath(tiles, [
    [31, 19],
    [37, 19],
    [37, 9],
    [33, 9],
  ]);
  stampPath(tiles, [
    [9, 19],
    [5, 19],
    [5, 14],
  ]);

  setTile(tiles, 16, 18, "L");
  setTile(tiles, 24, 18, "L");
  setTile(tiles, 12, 8, "T");
  setTile(tiles, 26, 8, "T");
  setTile(tiles, 12, 22, "T");
  setTile(tiles, 28, 22, "T");
  setTile(tiles, 4, 22, "T");
  setTile(tiles, 37, 20, "T");
  setTile(tiles, 14, 24, ",");
  setTile(tiles, 26, 24, ",");
  setTile(tiles, 22, 8, ",");

  const doors = {
    safe_haven: { x: 20, y: 16, spawnX: 20, spawnY: 18 },
    garden: { x: 33, y: 8, spawnX: 33, spawnY: 10 },
    library: { x: 9, y: 16, spawnX: 9, spawnY: 18 },
    community_kitchen: { x: 31, y: 16, spawnX: 31, spawnY: 18 },
    riverside: { x: 5, y: 13, spawnX: 5, spawnY: 14 },
    overlook: { x: 19, y: 5, spawnX: 19, spawnY: 7 },
    workshop: { x: 20, y: 26, spawnX: 20, spawnY: 27 },
  };

  return {
    id: "town",
    name: "Hopeforth",
    width,
    height,
    tiles,
    doors,
    spawn: { x: 20, y: 18, facing: "up" },
  };
}

function roomTemplate(kind) {
  const width = 15;
  const height = 11;
  const tiles = grid(width, height, kind === "outdoor" ? "," : ".");
  strokeRect(tiles, 0, 0, width, height, kind === "outdoor" ? "F" : "H");
  setTile(tiles, 7, height - 1, "D");
  return { width, height, tiles };
}

function buildInterior(locationId) {
  const outdoor = locationId === "garden" || locationId === "riverside" || locationId === "overlook";
  const room = roomTemplate(outdoor ? "outdoor" : "indoor");
  const { tiles, width, height } = room;

  if (locationId === "safe_haven") {
    setTile(tiles, 3, 3, "B");
    setTile(tiles, 11, 3, "K");
    setTile(tiles, 4, 6, "L");
  } else if (locationId === "garden") {
    fillRect(tiles, 1, 1, width - 2, height - 2, ",");
    setTile(tiles, 7, height - 1, "D");
    setTile(tiles, 4, 3, "T");
    setTile(tiles, 10, 3, "T");
    setTile(tiles, 7, 5, "B");
  } else if (locationId === "library") {
    fillRect(tiles, 2, 2, 3, 1, "K");
    fillRect(tiles, 10, 2, 3, 1, "K");
    setTile(tiles, 7, 4, "B");
    setTile(tiles, 3, 6, "L");
  } else if (locationId === "community_kitchen") {
    fillRect(tiles, 2, 2, 4, 1, "K");
    fillRect(tiles, 9, 2, 4, 1, "K");
    setTile(tiles, 7, 5, "B");
  } else if (locationId === "riverside") {
    fillRect(tiles, 1, 1, width - 2, height - 2, ".");
    fillRect(tiles, 1, 1, 4, height - 2, "~");
    fillRect(tiles, 5, 2, 2, height - 4, "=");
    setTile(tiles, 7, height - 1, "D");
    setTile(tiles, 10, 4, "B");
  } else if (locationId === "overlook") {
    fillRect(tiles, 1, 1, width - 2, height - 2, "^");
    setTile(tiles, 7, height - 1, "D");
    setTile(tiles, 5, 4, "B");
    setTile(tiles, 9, 4, "B");
  } else if (locationId === "workshop") {
    fillRect(tiles, 2, 2, 5, 1, "K");
    setTile(tiles, 11, 3, "B");
    setTile(tiles, 4, 6, "L");
  }

  const npcs = {
    safe_haven: [{ id: "alex", x: 7, y: 4 }],
    garden: [{ id: "mira", x: 8, y: 5 }],
    library: [{ id: "jun", x: 8, y: 4 }],
    community_kitchen: [
      { id: "rowan", x: 5, y: 4 },
      { id: "jordan", x: 9, y: 4 },
    ],
    riverside: [{ id: "elena", x: 9, y: 5 }],
    overlook: [{ id: "soren", x: 7, y: 4 }],
    workshop: [{ id: "kai", x: 8, y: 5 }],
  };

  return {
    id: locationId,
    width,
    height,
    tiles,
    npcs: npcs[locationId] || [],
    spawn: { x: 7, y: 8, facing: "up" },
    exit: { x: 7, y: 10 },
  };
}

export const TOWN = buildTown();

export const INTERIORS = Object.fromEntries(
  ["safe_haven", "garden", "library", "community_kitchen", "riverside", "overlook", "workshop"].map((id) => [
    id,
    buildInterior(id),
  ])
);

export function getScene(sceneId) {
  if (sceneId === "town") return TOWN;
  return INTERIORS[sceneId] || TOWN;
}

export function tileAt(scene, tx, ty) {
  if (!scene || ty < 0 || ty >= scene.height || tx < 0 || tx >= scene.width) return "T";
  return scene.tiles[ty][tx];
}

export function isSolidTile(tile) {
  return SOLID.has(tile);
}

export function pixelToTile(value) {
  return Math.floor(value / TILE);
}

export function tileCenter(tx, ty) {
  return { x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 };
}

export function spawnPose(sceneId, tileX, tileY, facing = "down") {
  const center = tileCenter(tileX, tileY);
  return { scene: sceneId, x: center.x, y: center.y, facing };
}

export function collides(scene, x, y) {
  const radius = 9;
  const points = [
    [x - radius, y - 4],
    [x + radius, y - 4],
    [x - radius, y + 10],
    [x + radius, y + 10],
  ];
  return points.some(([px, py]) => isSolidTile(tileAt(scene, pixelToTile(px), pixelToTile(py))));
}

export function doorAt(scene, x, y) {
  const tx = pixelToTile(x);
  const ty = pixelToTile(y + 6);
  if (tileAt(scene, tx, ty) !== "D" && tileAt(scene, pixelToTile(x), pixelToTile(y)) !== "D") return null;
  if (scene.id === "town") {
    const found = Object.entries(scene.doors).find(([, door]) => door.x === tx && door.y === ty);
    if (found) return { type: "enter", locationId: found[0] };
    const nearby = Object.entries(scene.doors).find(([, door]) => {
      const cx = door.x * TILE + TILE / 2;
      const cy = door.y * TILE + TILE / 2;
      return Math.hypot(cx - x, cy - y) < 18;
    });
    return nearby ? { type: "enter", locationId: nearby[0] } : null;
  }
  if (scene.exit && Math.hypot(scene.exit.x * TILE + TILE / 2 - x, scene.exit.y * TILE + TILE / 2 - y) < 20) {
    return { type: "exit", locationId: scene.id };
  }
  return null;
}

export function nearbyNpc(scene, x, y, maxDist = 42) {
  if (!scene.npcs) return null;
  let best = null;
  let bestDist = maxDist;
  scene.npcs.forEach((npc) => {
    const cx = npc.x * TILE + TILE / 2;
    const cy = npc.y * TILE + TILE / 2;
    const dist = Math.hypot(cx - x, cy - y);
    if (dist < bestDist) {
      best = npc;
      bestDist = dist;
    }
  });
  return best;
}
