import { Game, listSaveNames, loadContent } from "./engine.js";
import {
  claimDailyReward,
  createAccount,
  currentSession,
  dailyStatus,
  finishAccountName,
  loadProviders,
  loginAccount,
  logoutAccount,
  refreshRemoteSaves,
  restoreSession,
  unlinkProvider,
} from "./accounts.js";
import {
  INTERIORS,
  TOWN,
  collides,
  doorAt,
  getScene,
  nearbyNpc,
  spawnPose,
} from "./maps.js";
import { cameraFor, drawWorld } from "./render.js";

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
const ctx = canvas.getContext("2d");
const promptEl = document.getElementById("world-prompt");
const talkBtn = document.getElementById("talk-btn");
const dialogueOverlay = document.getElementById("dialogue-overlay");
const dialogueSpeaker = document.getElementById("dialogue-speaker");
const dialogueText = document.getElementById("dialogue-text");

const journalDialog = document.getElementById("journal-dialog");
const techniquesDialog = document.getElementById("techniques-dialog");
const saveDialog = document.getElementById("save-dialog");
const loadDialog = document.getElementById("load-dialog");
const crisisDialog = document.getElementById("crisis-dialog");

const keys = new Set();
const touchDirs = new Set();
let game = null;
let playing = false;
let lastTime = 0;
let doorLockUntil = 0;
let lastPrompt = "";

function showLoginError(message) {
  const error = document.getElementById("login-error");
  error.textContent = message || "";
  error.classList.toggle("hidden", !message);
}

const PROVIDER_LABELS = {
  google: "Google",
  facebook: "Facebook",
  epic: "Epic Games",
  apple: "Apple",
  discord: "Discord",
  mock: "Test sign-in",
};

let providers = [];
let lastSessionKey = "";

function startProvider(provider, mode) {
  const url = new URL("/api/oauth-start", window.location.origin);
  url.searchParams.set("provider", provider);
  url.searchParams.set("mode", mode);
  window.location.assign(url.pathname + url.search);
}

function renderProviderButtons() {
  const box = document.getElementById("provider-buttons");
  if (!box) return;
  box.innerHTML = "";
  providers.forEach((provider) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = provider.button;
    button.addEventListener("click", () => startProvider(provider.id, "login"));
    box.append(button);
  });
}

function renderLinkedSignIns(session) {
  const list = document.getElementById("linked-list");
  if (!list) return;
  list.innerHTML = "";
  const linked = new Set((session.links || []).map((link) => link.provider));
  if (session.hasPassword) {
    const row = document.createElement("div");
    row.className = "provider-row";
    row.textContent = "Hopeforth email · connected";
    list.append(row);
  }
  providers.filter((provider) => provider.id !== "mock" || linked.has("mock")).forEach((provider) => {
    const row = document.createElement("div");
    row.className = "provider-row";
    const label = document.createElement("span");
    const isLinked = linked.has(provider.id);
    label.textContent = `${PROVIDER_LABELS[provider.id] || provider.label} · ${isLinked ? "connected" : "not linked"}`;
    const button = document.createElement("button");
    button.type = "button";
    const canUnlink = isLinked && (session.hasPassword || linked.size > 1);
    button.textContent = isLinked ? "Unlink" : "Link";
    button.hidden = isLinked && !canUnlink;
    button.addEventListener("click", async () => {
      if (!isLinked) {
        startProvider(provider.id, "link");
        return;
      }
      const result = await unlinkProvider(provider.id);
      if (!result.ok) {
        showLoginError(result.error);
        return;
      }
      showLoginError("");
      refreshLoginUi();
    });
    row.append(label, button);
    list.append(row);
  });
}

function showLoginReturnMessage() {
  const params = new URLSearchParams(window.location.search);
  const login = params.get("login");
  if (!login) return;
  if (login === "error") showLoginError(params.get("message") || "That sign-in did not finish.");
  if (login === "conflict") {
    const provider = params.get("provider") || "That";
    const email = params.get("email") || "that email";
    showLoginError(`${provider} matches the Hopeforth account for ${email}. Log in with the Hopeforth password, then link ${provider}.`);
  }
  if (login === "linked") showLoginError("");
  params.delete("login");
  params.delete("message");
  params.delete("provider");
  params.delete("email");
  const next = `${window.location.pathname}${params.toString() ? `?${params}` : ""}`;
  window.history.replaceState({}, "", next);
}

function refreshLoginUi() {
  const session = currentSession();
  const status = dailyStatus();
  const loginStatus = document.getElementById("login-status");
  const dailyStart = document.getElementById("daily-start");
  const logoutBtn = document.getElementById("logout-btn");
  const dailyPanel = document.getElementById("daily-panel");
  const loginForm = document.getElementById("login-form");
  const providerLogin = document.getElementById("provider-login");
  const finishForm = document.getElementById("finish-form");
  const linkedBox = document.getElementById("linked-box");
  const needsName = Boolean(session && session.needsPlayerName);
  logoutBtn.classList.toggle("hidden", !session);
  dailyStart.classList.toggle("hidden", !session || needsName);
  loginForm.classList.toggle("hidden", Boolean(session));
  providerLogin.classList.toggle("hidden", Boolean(session));
  finishForm.classList.toggle("hidden", !needsName);
  linkedBox.classList.toggle("hidden", !session || needsName);
  if (dailyPanel) dailyPanel.classList.toggle("hidden", !session || !playing);
  if (session && !needsName) renderLinkedSignIns(session);
  const nameField = document.getElementById("player-name");
  const sessionKey = session ? `${session.email}:${session.displayName}` : "";
  if (nameField && sessionKey !== lastSessionKey) {
    nameField.value = session && !needsName ? session.displayName : "";
    lastSessionKey = sessionKey;
  }
  if (!session) {
    loginStatus.textContent = "Playing as a guest. Guest saves stay in this browser.";
  } else if (needsName) {
    loginStatus.textContent = "Signed in. Save a player name to finish this account.";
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

function interiorSpawn(locationId) {
  const room = INTERIORS[locationId] || INTERIORS.safe_haven;
  return spawnPose(locationId, room.spawn.x, room.spawn.y, room.spawn.facing);
}

function townSpawn(locationId) {
  const door = TOWN.doors[locationId] || TOWN.doors.safe_haven;
  return spawnPose("town", door.spawnX, door.spawnY, "down");
}

function placeForScene(sceneId, locationId) {
  if (sceneId === "town") return townSpawn(locationId || "safe_haven");
  return interiorSpawn(sceneId || locationId || "safe_haven");
}

function syncPoseAfterTravel(previousScene) {
  if (!game) return;
  const scene = game.world.scene;
  if (scene === previousScene && game.pose && game.pose.scene === scene) return;
  const pose = placeForScene(scene, game.world.currentLocation);
  game.setPose(pose);
  doorLockUntil = performance.now() + 450;
}

function currentPrompt() {
  if (!game || game.dialogue.currentDialogue) return "";
  const pose = game.pose;
  const scene = getScene(pose.scene);
  const npc = nearbyNpc(scene, pose.x, pose.y);
  if (npc) {
    const name = (game.characters[npc.id] || {}).name || npc.id;
    return `E / Talk: speak with ${name}`;
  }
  const door = doorAt(scene, pose.x, pose.y);
  if (door && door.type === "enter") {
    const place = (game.locations[door.locationId] || {}).name || door.locationId;
    return `Walk in to enter ${place}`;
  }
  if (door && door.type === "exit") return "Walk out to the town path";
  if (pose.scene !== "town") return "Walk to the door to return to town";
  return "Walk to a doorway to visit a place";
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
  } else {
    dialogueOverlay.classList.add("hidden");
    dialogueSpeaker.textContent = "";
    dialogueText.textContent = "";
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

function havenSession() {
  return sessionStorage.getItem("hopeforth-haven-active") === "1";
}

function persistHaven() {
  if (!game || !havenSession()) return;
  localStorage.setItem("hopeforth-haven-state", JSON.stringify(game.exportPayload()));
}

function returnToHaven() {
  game.visitTown();
  game.world.currentLocation = "safe_haven";
  persistHaven();
  location.href = "town.html";
}

function runCommand(command) {
  const previousScene = game.world.scene;
  const cmd = String(command || "").trim().toLowerCase();
  if (havenSession() && (cmd === "go town" || cmd === "leave" || cmd === "exit town")) {
    returnToHaven();
    return;
  }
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
        persistHaven();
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
  persistHaven();
  render(game.snapshot());
}

function interact() {
  if (!game || !playing || game.dialogue.currentDialogue || modalOpen()) return;
  const pose = game.pose;
  const scene = getScene(pose.scene);
  const npc = nearbyNpc(scene, pose.x, pose.y);
  if (npc) {
    runCommand(`talk ${npc.id}`);
    return;
  }
  const door = doorAt(scene, pose.x, pose.y);
  if (door && door.type === "enter") {
    game.visitLocation(door.locationId, interiorSpawn(door.locationId));
    doorLockUntil = performance.now() + 450;
    render(game.snapshot());
  } else if (door && door.type === "exit") {
    if (havenSession()) {
      returnToHaven();
      return;
    }
    game.visitTown(townSpawn(door.locationId));
    doorLockUntil = performance.now() + 450;
    render(game.snapshot());
  }
}

function movePlayer(dt) {
  if (!game || !playing || game.dialogue.currentDialogue || modalOpen() || typingInField()) return;
  let dx = 0;
  let dy = 0;
  if (keys.has("arrowleft") || keys.has("a") || touchDirs.has("left")) dx -= 1;
  if (keys.has("arrowright") || keys.has("d") || touchDirs.has("right")) dx += 1;
  if (keys.has("arrowup") || keys.has("w") || touchDirs.has("up")) dy -= 1;
  if (keys.has("arrowdown") || keys.has("s") || touchDirs.has("down")) dy += 1;
  if (!dx && !dy) return;

  const length = Math.hypot(dx, dy) || 1;
  const speed = 118;
  const pose = game.pose;
  const scene = getScene(pose.scene);
  const nextX = pose.x + (dx / length) * speed * dt;
  const nextY = pose.y + (dy / length) * speed * dt;
  if (!collides(scene, nextX, pose.y)) pose.x = nextX;
  if (!collides(scene, pose.x, nextY)) pose.y = nextY;
  if (Math.abs(dx) > Math.abs(dy)) pose.facing = dx < 0 ? "left" : "right";
  else pose.facing = dy < 0 ? "up" : "down";
  game.setPose(pose);

  if (performance.now() < doorLockUntil) return;
  const door = doorAt(scene, pose.x, pose.y);
  if (door && door.type === "enter") {
    game.visitLocation(door.locationId, interiorSpawn(door.locationId));
    doorLockUntil = performance.now() + 450;
    render(game.snapshot());
  } else if (door && door.type === "exit") {
    if (havenSession()) {
      returnToHaven();
      return;
    }
    game.visitTown(townSpawn(door.locationId));
    doorLockUntil = performance.now() + 450;
    render(game.snapshot());
  }
}

function fitCanvas() {
  const wrap = canvas.parentElement;
  const width = Math.max(280, Math.floor(wrap.clientWidth));
  const height = Math.max(260, Math.min(440, Math.floor(width * 0.62)));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
}

function frame(time) {
  const dt = Math.min(0.05, (time - lastTime) / 1000 || 0.016);
  lastTime = time;
  if (playing && game) {
    fitCanvas();
    movePlayer(dt);
    const camera = cameraFor(game.pose, canvas);
    const prompt = currentPrompt();
    if (prompt !== lastPrompt) {
      promptEl.textContent = prompt;
      lastPrompt = prompt;
    }
    drawWorld(ctx, {
      pose: game.pose,
      camera,
      time,
      characters: game.characters,
      prompt,
    });
  }
  requestAnimationFrame(frame);
}

function beginPlay() {
  playing = true;
  if (!game.pose || !Number.isFinite(game.pose.x)) {
    game.setPose(placeForScene(game.world.scene, game.world.currentLocation));
  } else {
    game.pose.scene = game.world.scene;
  }
  doorLockUntil = performance.now() + 450;
  render(game.snapshot());
  canvas.focus({ preventScroll: true });
}

async function boot() {
  try {
    const content = await loadContent();
    game = new Game(content);
    providers = await loadProviders();
    renderProviderButtons();
    await restoreSession();
    showLoginReturnMessage();
    refreshLoginUi();
    const place = new URLSearchParams(location.search).get("place");
    if (place) {
      if (place === "safe_haven") {
        location.href = "town.html";
        return;
      }
      const havenName = sessionStorage.getItem("hopeforth-haven-name") || "Traveler";
      const raw = localStorage.getItem("hopeforth-haven-state");
      startScreen.classList.add("hidden");
      gameScreen.classList.remove("hidden");
      if (raw) game.restorePayload(JSON.parse(raw));
      else game.startNew(havenName);
      sessionStorage.setItem("hopeforth-haven-active", "1");
      game.visitLocation(place, interiorSpawn(place));
      await game.applyPendingDailyReward();
      beginPlay();
    }
  } catch (error) {
    loadError.textContent = `The game could not load its story files. ${error.message}`;
    loadError.classList.remove("hidden");
  }
}

startForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!game) return;
  const session = currentSession();
  if (session && session.needsPlayerName) {
    showLoginError("Save a player name before you begin.");
    return;
  }
  const name = document.getElementById("player-name").value || (session && session.displayName) || "";
  const saveName = startLoad.value;
  if (!saveName) {
    sessionStorage.setItem("hopeforth-haven-name", name.trim() || "Traveler");
    sessionStorage.setItem("hopeforth-haven-active", "1");
    localStorage.removeItem("hopeforth-haven-state");
    location.href = "town.html";
    return;
  }
  startScreen.classList.add("hidden");
  gameScreen.classList.remove("hidden");
  sessionStorage.removeItem("hopeforth-haven-active");
  game.load(saveName);
  await game.applyPendingDailyReward();
  beginPlay();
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

document.getElementById("finish-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const result = await finishAccountName(document.getElementById("finish-name").value);
  if (!result.ok) {
    showLoginError(result.error);
    return;
  }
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
    persistHaven();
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

canvas.addEventListener("pointerdown", () => {
  canvas.focus({ preventScroll: true });
});

boot();
requestAnimationFrame(frame);
