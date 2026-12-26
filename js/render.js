import {
  TILE,
  LOCATION_STYLE,
  NPC_LOOK,
  getScene,
  tileAt,
} from "./maps.js";

function shade(hex, amount) {
  const value = hex.replace("#", "");
  const num = Number.parseInt(value, 16);
  const r = Math.max(0, Math.min(255, (num >> 16) + amount));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (num & 255) + amount));
  return `rgb(${r}, ${g}, ${b})`;
}

function drawSnowflake(ctx, x, y, size, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.lineTo(x, y + size);
  ctx.moveTo(x - size, y);
  ctx.lineTo(x + size, y);
  ctx.moveTo(x - size * 0.7, y - size * 0.7);
  ctx.lineTo(x + size * 0.7, y + size * 0.7);
  ctx.moveTo(x + size * 0.7, y - size * 0.7);
  ctx.lineTo(x - size * 0.7, y + size * 0.7);
  ctx.stroke();
}

function drawGrass(ctx, x, y, flower) {
  ctx.fillStyle = flower ? "#e8eef8" : "#d5e0ef";
  ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = "#f7fbff";
  ctx.fillRect(x + 6, y + 10, 2, 2);
  ctx.fillRect(x + 20, y + 18, 2, 2);
  if (flower) drawSnowflake(ctx, x + 16, y + 12, 4, "#c81e3a");
}

function drawPath(ctx, x, y) {
  ctx.fillStyle = "#c5d0e4";
  ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = "#aebbd4";
  ctx.fillRect(x + 4, y + 8, 6, 3);
  ctx.fillRect(x + 18, y + 20, 7, 3);
}

function drawWater(ctx, x, y, time) {
  ctx.fillStyle = "#7ea7c8";
  ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = "rgba(244, 248, 255, 0.7)";
  const wave = Math.sin(time / 400 + x * 0.05 + y * 0.03) * 2;
  ctx.fillRect(x + 4, y + 12 + wave, 18, 2);
  drawSnowflake(ctx, x + 22, y + 8, 3, "rgba(255,255,255,0.8)");
}

function drawTree(ctx, x, y) {
  ctx.fillStyle = "#d5e0ef";
  ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = "#5a4034";
  ctx.fillRect(x + 13, y + 18, 6, 12);
  ctx.fillStyle = "#1f4d45";
  ctx.beginPath();
  ctx.moveTo(x + 16, y + 4);
  ctx.lineTo(x + 28, y + 20);
  ctx.lineTo(x + 4, y + 20);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#f4f8ff";
  ctx.beginPath();
  ctx.moveTo(x + 16, y + 4);
  ctx.lineTo(x + 22, y + 12);
  ctx.lineTo(x + 10, y + 12);
  ctx.closePath();
  ctx.fill();
}

function drawHill(ctx, x, y) {
  ctx.fillStyle = "#c9d6ea";
  ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = "#f7fbff";
  ctx.fillRect(x + 8, y + 14, 12, 4);
}

function drawFence(ctx, x, y) {
  ctx.fillStyle = "#d5e0ef";
  ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = "#6a4a58";
  ctx.fillRect(x, y + 12, TILE, 4);
  ctx.fillRect(x + 6, y + 8, 3, 16);
  ctx.fillRect(x + 22, y + 8, 3, 16);
  ctx.fillStyle = "#f7fbff";
  ctx.fillRect(x, y + 10, TILE, 2);
}

function drawBench(ctx, x, y, ground) {
  ctx.fillStyle = ground;
  ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = "#6a3040";
  ctx.fillRect(x + 4, y + 14, 24, 6);
  ctx.fillRect(x + 6, y + 20, 3, 6);
  ctx.fillRect(x + 23, y + 20, 3, 6);
  ctx.fillStyle = "#f7f4ff";
  ctx.fillRect(x + 4, y + 13, 24, 2);
}

function drawLantern(ctx, x, y) {
  ctx.fillStyle = "#c5d0e4";
  ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = "#2a1848";
  ctx.fillRect(x + 14, y + 10, 4, 18);
  ctx.fillStyle = "#f0d27a";
  ctx.fillRect(x + 11, y + 6, 10, 8);
}

function drawFloor(ctx, x, y) {
  ctx.fillStyle = "#efe6f6";
  ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = "#e0d2ee";
  ctx.fillRect(x, y + 15, TILE, 1);
  ctx.fillRect(x + 15, y, 1, TILE);
}

function drawShelf(ctx, x, y) {
  drawFloor(ctx, x, y);
  ctx.fillStyle = "#4a3058";
  ctx.fillRect(x + 2, y + 6, 28, 20);
  ctx.fillStyle = "#c81e3a";
  ctx.fillRect(x + 4, y + 8, 6, 16);
  ctx.fillStyle = "#f4f7ff";
  ctx.fillRect(x + 12, y + 8, 6, 16);
  ctx.fillStyle = "#6a4f86";
  ctx.fillRect(x + 20, y + 8, 6, 16);
}

function drawWall(ctx, x, y, tile, style) {
  if (tile === "R") {
    ctx.fillStyle = style.roof;
    ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = shade(style.roof, -18);
    ctx.fillRect(x, y + 24, TILE, 8);
    ctx.fillStyle = "rgba(244, 248, 255, 0.92)";
    ctx.fillRect(x, y, TILE, 6);
  } else {
    ctx.fillStyle = style.wall;
    ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = style.trim;
    ctx.fillRect(x, y, TILE, 3);
    ctx.fillStyle = "#d7e8ff";
    ctx.fillRect(x + 8, y + 10, 7, 8);
    ctx.fillRect(x + 18, y + 10, 7, 8);
    ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
    ctx.fillRect(x + 8, y + 10, 7, 2);
    ctx.fillRect(x + 18, y + 10, 7, 2);
  }
}

function drawDoor(ctx, x, y, style) {
  ctx.fillStyle = style.wall;
  ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = "#3a2038";
  ctx.fillRect(x + 8, y + 6, 16, 26);
  ctx.fillStyle = "#c81e3a";
  ctx.fillRect(x + 8, y + 6, 16, 3);
  ctx.fillStyle = "#f7f4ff";
  ctx.fillRect(x + 8, y + 9, 16, 2);
  ctx.fillStyle = "#e2c27a";
  ctx.fillRect(x + 20, y + 18, 3, 3);
}

function locationForTownTile(scene, tx, ty) {
  const found = Object.entries(scene.doors || {}).find(([, door]) => Math.abs(door.x - tx) <= 4 && Math.abs(door.y - ty) <= 4);
  return found ? found[0] : "safe_haven";
}

function drawTile(ctx, scene, tx, ty, time) {
  const tile = tileAt(scene, tx, ty);
  const x = tx * TILE;
  const y = ty * TILE;
  const style = LOCATION_STYLE[scene.id] || LOCATION_STYLE[locationForTownTile(scene, tx, ty)] || LOCATION_STYLE.safe_haven;
  const indoor = scene.id !== "town" && scene.id !== "garden" && scene.id !== "overlook" && scene.id !== "riverside";

  if (tile === ".") {
    if (indoor) drawFloor(ctx, x, y);
    else drawGrass(ctx, x, y, false);
  }
  else if (tile === ",") drawGrass(ctx, x, y, true);
  else if (tile === "=") drawPath(ctx, x, y);
  else if (tile === "~") drawWater(ctx, x, y, time);
  else if (tile === "T" || tile === "#") drawTree(ctx, x, y);
  else if (tile === "^") drawHill(ctx, x, y);
  else if (tile === "F") drawFence(ctx, x, y);
  else if (tile === "B") drawBench(ctx, x, y, scene.id === "town" || scene.id === "garden" || scene.id === "overlook" || scene.id === "riverside" ? "#d5e0ef" : "#efe6f4");
  else if (tile === "L") drawLantern(ctx, x, y);
  else if (tile === "K") drawShelf(ctx, x, y);
  else if (tile === "R" || tile === "H") drawWall(ctx, x, y, tile, style);
  else if (tile === "D") drawDoor(ctx, x, y, style);
  else drawGrass(ctx, x, y, false);
}

function drawStripes(ctx, x, y, w, h, color) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  for (let i = -h; i < w + h; i += 5) {
    ctx.beginPath();
    ctx.moveTo(x + i, y);
    ctx.lineTo(x + i - h, y + h);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPerson(ctx, x, y, look, facing, label) {
  ctx.fillStyle = "rgba(20, 12, 36, 0.28)";
  ctx.beginPath();
  ctx.ellipse(x, y + 13, 10, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#2a1848";
  ctx.fillRect(x - 5, y + 10, 4, 4);
  ctx.fillRect(x + 1, y + 10, 4, 4);
  ctx.fillStyle = "#f7f4ff";
  ctx.fillRect(x - 6, y + 12, 5, 2);
  ctx.fillRect(x + 1, y + 12, 5, 2);

  ctx.fillStyle = look.cloth || "#c81e3a";
  ctx.fillRect(x - 8, y - 2, 16, 13);
  drawStripes(ctx, x - 8, y - 2, 16, 13, look.stripe || "#f7f4ff");

  if (look.fur !== false) {
    ctx.fillStyle = "#f7f4ff";
    ctx.fillRect(x - 8, y - 3, 16, 3);
    ctx.fillRect(x - 9, y + 8, 4, 3);
    ctx.fillRect(x + 5, y + 8, 4, 3);
  }

  ctx.fillStyle = "#1a1228";
  ctx.fillRect(x - 8, y + 4, 16, 2);
  ctx.fillStyle = "#e2c27a";
  ctx.fillRect(x - 2, y + 4, 4, 2);

  ctx.fillStyle = look.skin;
  ctx.beginPath();
  ctx.arc(x, y - 8, 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = look.hair;
  ctx.beginPath();
  ctx.ellipse(x, y - 12, 8, 6, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(x - 8, y - 12, 3, 8);
  ctx.fillRect(x + 5, y - 12, 3, 8);

  ctx.fillStyle = "#1a1228";
  if (facing === "left") ctx.fillRect(x - 5, y - 9, 2, 2);
  else if (facing === "right") ctx.fillRect(x + 3, y - 9, 2, 2);
  else if (facing !== "up") {
    ctx.fillRect(x - 3, y - 9, 2, 2);
    ctx.fillRect(x + 2, y - 9, 2, 2);
  }

  if (look.glasses && facing !== "up") {
    ctx.strokeStyle = "#111018";
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 5, y - 10, 4, 3);
    ctx.strokeRect(x + 1, y - 10, 4, 3);
  }

  drawSnowflake(ctx, x + 5, y + 2, 2, "#f7fbff");

  if (label) {
    ctx.font = "12px Palatino, serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(26, 16, 42, 0.88)";
    const width = ctx.measureText(label).width + 10;
    ctx.fillRect(x - width / 2, y - 30, width, 14);
    ctx.fillStyle = "#f7f4ff";
    ctx.fillText(label, x, y - 19);
  }
}

function drawSign(ctx, x, y, text) {
  ctx.font = "12px Palatino, serif";
  ctx.textAlign = "center";
  const width = ctx.measureText(text).width + 12;
  ctx.fillStyle = "rgba(42, 24, 72, 0.9)";
  ctx.fillRect(x - width / 2, y, width, 16);
  ctx.fillStyle = "#f7f4ff";
  ctx.fillText(text, x, y + 12);
}

export function drawWorld(ctx, view) {
  const { pose, camera, time, characters, prompt } = view;
  const scene = getScene(pose.scene);
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;

  ctx.fillStyle = pose.scene === "town" ? "#c5d4ea" : "#d5e0ef";
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.translate(-camera.x, -camera.y);

  for (let ty = 0; ty < scene.height; ty += 1) {
    for (let tx = 0; tx < scene.width; tx += 1) {
      drawTile(ctx, scene, tx, ty, time);
    }
  }

  if (scene.id === "town") {
    Object.entries(scene.doors).forEach(([locationId, door]) => {
      const style = LOCATION_STYLE[locationId];
      drawSign(ctx, door.x * TILE + TILE / 2, door.y * TILE - 18, style.sign);
    });
  }

  (scene.npcs || []).forEach((npc) => {
    const look = NPC_LOOK[npc.id] || NPC_LOOK.alex;
    const name = (characters[npc.id] || {}).name || npc.id;
    drawPerson(ctx, npc.x * TILE + TILE / 2, npc.y * TILE + TILE / 2, look, "down", name);
  });

  drawPerson(
    ctx,
    pose.x,
    pose.y,
    { cloth: "#c81e3a", stripe: "#f7f4ff", hair: "#2a1848", skin: "#e6c2a0", fur: true, glasses: false },
    pose.facing,
    null
  );

  ctx.restore();
}

export function cameraFor(pose, canvas) {
  const scene = getScene(pose.scene);
  const mapW = scene.width * TILE;
  const mapH = scene.height * TILE;
  const x = mapW <= canvas.width
    ? (mapW - canvas.width) / 2
    : Math.max(0, Math.min(mapW - canvas.width, pose.x - canvas.width / 2));
  const y = mapH <= canvas.height
    ? (mapH - canvas.height) / 2
    : Math.max(0, Math.min(mapH - canvas.height, pose.y - canvas.height / 2));
  return { x, y };
}
