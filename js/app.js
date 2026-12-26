import { Game, listSaveNames, loadContent } from "./engine.js";
import {
  claimDailyReward,
  createAccount,
  currentSession,
  dailyStatus,
  loginAccount,
  logoutAccount,
  refreshRemoteSaves,
  restoreSession,
} from "./accounts.js";
import {
  collides,
  defaultTownPose,
  getScene3d,
  interiorSpawn,
  isLegacyPose,
  nearbyDoor,
  nearbyNpc,
  townSpawn,
} from "./world3d.js";
import { HopeforthView } from "./view3d.js";
import { artUrl, portraitForSpeaker } from "./art.js";

const startScreen = document.getElementById("start-screen");
const gameScreen = document.getElementById("game-screen");
const startForm = document.getElementById("start-form");
const startSaves = document.getElementById("start-saves");
const startLoad = document.getElementById("start-load");
const loadError = document.getElementById("load-error");
const transcript = document.getElementById("transcript");
const commandForm = document.getElementById("command-form");
const commandInput = document.getElementById("command-input");
const choiceRow = document.getElementById("choice-row");
const pathButtons = document.getElementById("path-buttons");
const peopleButtons = document.getElementById("people-buttons");
const canvas = document.getElementById("world-canvas");
const promptEl = document.getElementById("world-prompt");
const talkBtn = document.getElementById("talk-btn");
const dialogueOverlay = document.getElementById("dialogue-overlay");
const dialogueSpeaker = document.getElementById("dialogue-speaker");
const dialogueText = document.getElementById("dialogue-text");
const dialoguePortrait = document.getElementById("dialogue-portrait");

const journalDialog = document.getElementById("journal-dialog");
const techniquesDialog = document.getElementById("techniques-dialog");
const saveDialog = document.getElementById("save-dialog");
const loadDialog = document.getElementById("load-dialog");
const crisisDialog = document.getElementById("crisis-dialog");

const keys = new Set();
const touchDirs = new Set();
const lookDirs = new Set();
let game = null;
let view = null;
let playing = false;
let lastTime = 0;
let doorLockUntil = 0;
let lastPrompt = "";
let lookPointer = null;

function showLoginError(message) {
  const error = document.getElementById("login-error");
  error.textContent = message || "";
  error.classList.toggle("hidden", !message);
}

function refreshLoginUi() {
  const session = currentSession();
  const status = dailyStatus();
  const loginStatus = document.getElementById("login-status");
  const dailyStart = document.getElementById("daily-start");
  const logoutBtn = document.getElementById("logout-btn");
  const dailyPanel = document.getElementById("daily-panel");
  logoutBtn.classList.toggle("hidden", !session);
  dailyStart.classList.toggle("hidden", !session);
  if (dailyPanel) dailyPanel.classList.toggle("hidden", !session || !playing);
  if (!session) {
    loginStatus.textContent = "Playing as a guest. Guest saves stay in this browser.";
  } else {
    loginStatus.textContent = `Logged in as ${session.displayName}. Saves for this account are stored online.`;
    const rewardText = status.claimed
      ? `Daily reward claimed. Streak: ${status.streak} day${status.streak === 1 ? "" : "s"}.`
      : `Day ${status.nextStreak} reward ready: ${status.reward.label}.`;
    document.getElementById("daily-start-status").textContent = rewardText;
    const claimLabel = status.claimed ? "Claimed for today" : "Claim daily reward";
    document.getElementById("daily-start-claim").disabled = status.claimed;
    document.getElementById("daily-start-claim").textContent = claimLabel;
    if (document.getElementById("daily-status")) {
      document.getElementById("daily-status").textContent = rewardText;
      document.getElementById("daily-claim").disabled = status.claimed;
      document.getElementById("daily-claim").textContent = claimLabel;
    }
    const nameField = document.getElementById("player-name");
    if (nameField && !nameField.value) nameField.value = session.displayName;
  }
  const names = fillSaveSelect(startLoad, true);
  startSaves.classList.toggle("hidden", names.length === 0);
}

async function claimReward(inGame) {
  const result = await claimDailyReward();
  if (!result.ok) {
    if (inGame && game) {
      game.push(result.error);
      render(game.snapshot());
    } else {
      showLoginError(result.error);
    }
    refreshLoginUi();
    return;
  }
  showLoginError("");
  if (inGame && game && playing) {
    await game.applyPendingDailyReward();
    render(game.snapshot());
  }
  refreshLoginUi();
}

function fillSaveSelect(select, includeEmpty) {
  const names = listSaveNames();
  select.innerHTML = "";
  if (includeEmpty) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "Start a new game";
    select.append(option);
  }
  names.forEach((name) => {
    const option = document.createElement("option");
    option.value = name;
    option.textContent = name;
    select.append(option);
  });
  return names;
}

function modalOpen() {
  return [journalDialog, techniquesDialog, saveDialog, loadDialog, crisisDialog].some((dialog) => dialog.open);
}

function typingInField() {
  const active = document.activeElement;
  return active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.tagName === "SELECT");
}

function placeForScene(sceneId, locationId) {
  if (sceneId === "town") return townSpawn(locationId || "safe_haven");
  return interiorSpawn(sceneId || locationId || "safe_haven");
}

function ensurePose() {
  if (!game) return;
  if (!game.pose || isLegacyPose(game.pose) || game.pose.scene !== game.world.scene) {
    game.setPose(game.world.scene === "town" ? defaultTownPose() : placeForScene(game.world.scene, game.world.currentLocation));
  } else {
    game.setPose({
      ...game.pose,
      scene: game.world.scene,
      z: Number(game.pose.z),
      yaw: Number(game.pose.yaw || 0),
      cameraYaw: Number(game.pose.cameraYaw ?? game.pose.yaw ?? 0),
      pitch: Number(game.pose.pitch ?? -0.28),
    });
  }
}

function syncPoseAfterTravel(previousScene) {
  if (!game) return;
  const scene = game.world.scene;
  if (scene === previousScene && game.pose && game.pose.scene === scene && !isLegacyPose(game.pose)) return;
  game.setPose(placeForScene(scene, game.world.currentLocation));
  doorLockUntil = performance.now() + 450;
}

function currentPrompt() {
  if (!game || game.dialogue.currentDialogue) return "";
  const pose = game.pose;
  const scene = getScene3d(pose.scene);
  const npc = nearbyNpc(scene, pose.x, pose.z);
  if (npc) {
    const name = (game.characters[npc.id] || {}).name || npc.id;
    return `E / Talk: speak with ${name}`;
  }
  const door = nearbyDoor(scene, pose.x, pose.z);
  if (door && door.type === "enter") {
    const place = (game.locations[door.locationId] || {}).name || door.locationId;
    return `E / Talk: enter ${place}`;
  }
  if (door && door.type === "exit") return "E / Talk: return to the town path";
  if (pose.scene !== "town") return "Walk to the door to return to town";
  return "Walk to a doorway to visit a place. Drag to look around.";
}

function updateDialoguePortrait(speaker) {
  const portrait = portraitForSpeaker(speaker);
  if (!portrait) {
    dialoguePortrait.classList.add("hidden");
    dialoguePortrait.removeAttribute("src");
    dialoguePortrait.alt = "";
    return;
  }
  dialoguePortrait.classList.remove("hidden");
  dialoguePortrait.src = artUrl(portrait.src);
  dialoguePortrait.alt = portrait.alt;
}

function render(snapshot) {
  const player = snapshot.player;
  document.getElementById("status-name").textContent = player.name;
  document.getElementById("stat-mood").textContent = `${player.mood}/100`;
  document.getElementById("stat-energy").textContent = `${player.energy}/100`;
  document.getElementById("stat-resilience").textContent = `${player.resilience}/100`;
  document.getElementById("stat-awareness").textContent = `${player.awareness}/100`;
  const rels = Object.entries(player.relationships).map(([key, value]) => `${key}:${value}`).join(", ") || "none";
  document.getElementById("status-rels").textContent = `Relationships: ${rels}`;
  const session = currentSession();
  const status = dailyStatus();
  document.getElementById("status-login").textContent = session
    ? `Account: ${session.displayName}${status ? ` · streak ${status.claimed ? status.streak : status.nextStreak - 1}` : ""}`
    : "Guest play. Create an account on the start screen to keep an online save.";
  refreshLoginUi();
  document.getElementById("location-name").textContent = snapshot.location.name || "Unknown place";

  pathButtons.innerHTML = "";
  if (snapshot.scene === "town") {
    Object.entries(game.world.locations).forEach(([locationId, loc]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = loc.name || locationId;
      button.addEventListener("click", () => runCommand(`go ${locationId}`));
      pathButtons.append(button);
    });
  } else {
    const townButton = document.createElement("button");
    townButton.type = "button";
    townButton.textContent = "Town path";
    townButton.addEventListener("click", () => runCommand("go town"));
    pathButtons.append(townButton);
    (snapshot.location.exits || []).forEach((exitId) => {
      const button = document.createElement("button");
      button.type = "button";
      const exit = game.world.locations[exitId] || {};
      button.textContent = exit.name || exitId;
      button.addEventListener("click", () => runCommand(`go ${exitId}`));
      pathButtons.append(button);
    });
  }

  peopleButtons.innerHTML = "";
  snapshot.people.forEach((person) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = `Talk: ${person.name}`;
    button.addEventListener("click", () => runCommand(`talk ${person.id}`));
    peopleButtons.append(button);
  });

  transcript.innerHTML = "";
  snapshot.log.forEach((line) => {
    const p = document.createElement("p");
    p.textContent = line;
    transcript.append(p);
  });
  transcript.scrollTop = transcript.scrollHeight;

  const choices = game.dialogue.availableChoices();
  choiceRow.innerHTML = "";
  if (snapshot.dialogue) {
    dialogueOverlay.classList.remove("hidden");
    dialogueSpeaker.textContent = snapshot.dialogue.speaker;
    dialogueText.textContent = snapshot.dialogue.text;
    updateDialoguePortrait(snapshot.dialogue.speaker);
  } else {
    dialogueOverlay.classList.add("hidden");
    dialogueSpeaker.textContent = "";
    dialogueText.textContent = "";
    updateDialoguePortrait("");
  }
  if (game.dialogue.currentDialogue && choices.length) {
    choiceRow.classList.remove("hidden");
    choices.forEach((choice, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "primary";
      button.textContent = `${index + 1}. ${choice.text}`;
      button.addEventListener("click", () => {
        game.choose(index + 1);
        render(game.snapshot());
      });
      choiceRow.append(button);
    });
  } else {
    choiceRow.classList.add("hidden");
  }

  const prompt = currentPrompt();
  promptEl.textContent = prompt;
  lastPrompt = prompt;
}

function runCommand(command) {
  const previousScene = game.world.scene;
  const cmd = String(command || "").trim().toLowerCase();
  if (cmd === "journal") {
    const recent = game.player.journal.slice(-8);
    document.getElementById("journal-recent").textContent = recent.length
      ? recent.map((entry) => `• ${entry}`).join("\n")
      : "Your journal is empty.";
    document.getElementById("journal-entry").value = "";
    journalDialog.showModal();
    return;
  }
  if (cmd === "techniques") {
    const list = document.getElementById("technique-list");
    list.innerHTML = "";
    Object.entries(game.techniques).forEach(([id, tech]) => {
      const card = document.createElement("div");
      card.className = "technique-card";
      const known = game.player.active_techniques.includes(id) ? "practiced" : "not yet practiced";
      card.innerHTML = `<h3>${tech.name}</h3><p>${tech.description}</p><p class="muted">${id} · ${known}</p>`;
      const use = document.createElement("button");
      use.type = "button";
      use.textContent = "Practice";
      use.addEventListener("click", () => {
        techniquesDialog.close();
        game.run(`use ${id}`);
        render(game.snapshot());
      });
      card.append(use);
      list.append(card);
    });
    techniquesDialog.showModal();
    game.run("techniques");
    render(game.snapshot());
    return;
  }
  if (cmd === "crisis") {
    game.run("crisis");
    render(game.snapshot());
    crisisDialog.showModal();
    return;
  }
  if (cmd === "save") {
    document.getElementById("save-name").value = "autosave";
    saveDialog.showModal();
    return;
  }
  if (cmd === "load" || cmd === "saves") {
    const names = fillSaveSelect(document.getElementById("load-name"), false);
    document.getElementById("load-empty").classList.toggle("hidden", names.length > 0);
    loadDialog.showModal();
    if (cmd === "saves") {
      game.push(names.length ? `Saves: ${names.join(", ")}` : "No saves found.");
      render(game.snapshot());
    }
    return;
  }
  game.run(command);
  syncPoseAfterTravel(previousScene);
  render(game.snapshot());
}

function interact() {
  if (!game || !playing || game.dialogue.currentDialogue || modalOpen()) return;
  const pose = game.pose;
  const scene = getScene3d(pose.scene);
  const npc = nearbyNpc(scene, pose.x, pose.z);
  if (npc) {
    runCommand(`talk ${npc.id}`);
    return;
  }
  const door = nearbyDoor(scene, pose.x, pose.z);
  if (door && door.type === "enter") {
    game.visitLocation(door.locationId, interiorSpawn(door.locationId));
    doorLockUntil = performance.now() + 450;
    render(game.snapshot());
  } else if (door && door.type === "exit") {
    game.visitTown(townSpawn(door.locationId));
    doorLockUntil = performance.now() + 450;
    render(game.snapshot());
  }
}

function applyLook(dx, dy) {
  if (!game || !playing) return;
  const pose = game.pose;
  pose.cameraYaw = (pose.cameraYaw ?? pose.yaw ?? 0) - dx * 0.005;
  pose.pitch = Math.max(-0.85, Math.min(-0.08, (pose.pitch ?? -0.28) - dy * 0.004));
  game.setPose(pose);
}

function movePlayer(dt) {
  if (!game || !playing || game.dialogue.currentDialogue || modalOpen() || typingInField()) return;
  let lookX = 0;
  if (keys.has("q") || lookDirs.has("left")) lookX -= 1;
  if (keys.has("r") || lookDirs.has("right")) lookX += 1;
  if (lookX) applyLook(lookX * 180 * dt, 0);

  let strafe = 0;
  let forward = 0;
  if (keys.has("arrowleft") || keys.has("a") || touchDirs.has("left")) strafe -= 1;
  if (keys.has("arrowright") || keys.has("d") || touchDirs.has("right")) strafe += 1;
  if (keys.has("arrowup") || keys.has("w") || touchDirs.has("up")) forward += 1;
  if (keys.has("arrowdown") || keys.has("s") || touchDirs.has("down")) forward -= 1;
  if (!strafe && !forward) return;

  const length = Math.hypot(strafe, forward) || 1;
  const yaw = game.pose.cameraYaw ?? game.pose.yaw ?? 0;
  const speed = 5.2;
  const dx = ((Math.sin(yaw) * -forward) + (Math.cos(yaw) * strafe)) / length;
  const dz = ((Math.cos(yaw) * -forward) + (Math.sin(yaw) * -strafe)) / length;
  const pose = game.pose;
  const scene = getScene3d(pose.scene);
  const nextX = pose.x + dx * speed * dt;
  const nextZ = pose.z + dz * speed * dt;
  if (!collides(scene, nextX, pose.z)) pose.x = nextX;
  if (!collides(scene, pose.x, nextZ)) pose.z = nextZ;
  pose.yaw = Math.atan2(-dx, -dz);
  pose.facing = Math.abs(dx) > Math.abs(dz) ? (dx < 0 ? "left" : "right") : (dz < 0 ? "up" : "down");
  game.setPose(pose);
}

async function beginPlay() {
  playing = true;
  ensurePose();
  doorLockUntil = performance.now() + 450;
  if (view) await view.setScene(game.world.scene);
  render(game.snapshot());
  canvas.scrollIntoView({ block: "center", inline: "nearest" });
  canvas.focus({ preventScroll: true });
}

async function boot() {
  try {
    const content = await loadContent();
    game = new Game(content);
    view = new HopeforthView(canvas);
    await view.ready;
    await restoreSession();
    refreshLoginUi();
  } catch (error) {
    loadError.textContent = `The game could not load its story files. ${error.message}`;
    loadError.classList.remove("hidden");
  }
}

function frame(time) {
  const dt = Math.min(0.05, (time - lastTime) / 1000 || 0.016);
  lastTime = time;
  if (playing && game && view) {
    view.resize();
    movePlayer(dt);
    const prompt = currentPrompt();
    if (prompt !== lastPrompt) {
      promptEl.textContent = prompt;
      lastPrompt = prompt;
    }
    view.setScene(game.world.scene);
    view.updatePlayer(game.pose);
    view.updateCamera(game.pose);
    view.render();
    canvas.dataset.scene = game.pose.scene;
    canvas.dataset.x = String(game.pose.x);
    canvas.dataset.z = String(game.pose.z);
    canvas.dataset.yaw = String(game.pose.cameraYaw ?? game.pose.yaw ?? 0);
  }
  requestAnimationFrame(frame);
}

startForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!game) return;
  const session = currentSession();
  const name = document.getElementById("player-name").value || (session && session.displayName) || "";
  const saveName = startLoad.value;
  startScreen.classList.add("hidden");
  gameScreen.classList.remove("hidden");
  if (saveName) game.load(saveName);
  else game.startNew(name);
  await game.applyPendingDailyReward();
  await beginPlay();
  refreshLoginUi();
});

document.getElementById("login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = document.getElementById("login-email").value;
  const password = document.getElementById("login-password").value;
  const playerName = document.getElementById("login-display").value;
  const creating = event.submitter && event.submitter.value === "create";
  if (creating && !playerName.trim()) {
    showLoginError("Enter the player name for this account.");
    return;
  }
  const result = creating
    ? await createAccount(email, password, playerName)
    : await loginAccount(email, password);
  if (!result.ok) {
    showLoginError(result.error);
    return;
  }
  document.getElementById("login-password").value = "";
  showLoginError("");
  refreshLoginUi();
});

document.getElementById("logout-btn").addEventListener("click", async () => {
  await logoutAccount();
  playing = false;
  gameScreen.classList.add("hidden");
  startScreen.classList.remove("hidden");
  showLoginError("");
  refreshLoginUi();
});

document.getElementById("daily-start-claim").addEventListener("click", () => claimReward(false));
document.getElementById("daily-claim").addEventListener("click", () => claimReward(true));

commandForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const value = commandInput.value;
  commandInput.value = "";
  runCommand(value);
  commandInput.focus({ preventScroll: true });
});

document.querySelectorAll("[data-cmd]").forEach((button) => {
  button.addEventListener("click", () => runCommand(button.dataset.cmd));
});

document.getElementById("save-btn").addEventListener("click", () => runCommand("save"));
document.getElementById("load-btn").addEventListener("click", () => runCommand("load"));
talkBtn.addEventListener("click", () => interact());

document.getElementById("journal-form").addEventListener("submit", (event) => {
  const submitter = event.submitter;
  if (submitter && submitter.value === "write") {
    game.addJournal(document.getElementById("journal-entry").value);
    render(game.snapshot());
    if (game.crisisPrompt) {
      game.crisisPrompt = false;
      crisisDialog.showModal();
    }
  }
});

document.getElementById("save-form").addEventListener("submit", async (event) => {
  const submitter = event.submitter;
  if (submitter && submitter.value === "save") {
    await game.save(document.getElementById("save-name").value);
    await refreshRemoteSaves();
    render(game.snapshot());
    canvas.scrollIntoView({ block: "center", inline: "nearest" });
  }
});

document.getElementById("load-form").addEventListener("submit", (event) => {
  const submitter = event.submitter;
  if (submitter && submitter.value === "load") {
    const name = document.getElementById("load-name").value;
    if (name) {
      game.load(name);
      game.applyPendingDailyReward().then(() => {
        beginPlay();
        render(game.snapshot());
        canvas.scrollIntoView({ block: "center", inline: "nearest" });
      });
    }
  }
});

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key) && playing && !typingInField()) {
    event.preventDefault();
  }
  keys.add(key);
  if ((key === "e" || key === "enter" || key === " ") && playing && !typingInField() && !modalOpen()) {
    if (game && game.dialogue.currentDialogue && (key === "enter" || key === " ")) return;
    event.preventDefault();
    interact();
  }
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key.toLowerCase());
});

document.querySelectorAll("[data-dir]").forEach((button) => {
  const dir = button.dataset.dir;
  const start = (event) => {
    event.preventDefault();
    touchDirs.add(dir);
  };
  const end = (event) => {
    event.preventDefault();
    touchDirs.delete(dir);
  };
  button.addEventListener("pointerdown", start);
  button.addEventListener("pointerup", end);
  button.addEventListener("pointerleave", end);
  button.addEventListener("pointercancel", end);
});

document.querySelectorAll("[data-look]").forEach((button) => {
  const dir = button.dataset.look;
  const start = (event) => {
    event.preventDefault();
    lookDirs.add(dir);
  };
  const end = (event) => {
    event.preventDefault();
    lookDirs.delete(dir);
  };
  button.addEventListener("pointerdown", start);
  button.addEventListener("pointerup", end);
  button.addEventListener("pointerleave", end);
  button.addEventListener("pointercancel", end);
});

canvas.addEventListener("pointerdown", (event) => {
  canvas.focus({ preventScroll: true });
  lookPointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
  canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener("pointermove", (event) => {
  if (!lookPointer || lookPointer.id !== event.pointerId) return;
  applyLook(event.clientX - lookPointer.x, event.clientY - lookPointer.y);
  lookPointer.x = event.clientX;
  lookPointer.y = event.clientY;
});

function endLook(event) {
  if (lookPointer && lookPointer.id === event.pointerId) lookPointer = null;
}

canvas.addEventListener("pointerup", endLook);
canvas.addEventListener("pointercancel", endLook);

boot();
requestAnimationFrame(frame);
