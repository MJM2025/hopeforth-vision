import { Game, listSaveNames, loadContent } from "./engine.js";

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

const journalDialog = document.getElementById("journal-dialog");
const techniquesDialog = document.getElementById("techniques-dialog");
const saveDialog = document.getElementById("save-dialog");
const loadDialog = document.getElementById("load-dialog");
const crisisDialog = document.getElementById("crisis-dialog");

let game = null;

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

function render(snapshot) {
  const player = snapshot.player;
  document.getElementById("status-name").textContent = player.name;
  document.getElementById("stat-mood").textContent = `${player.mood}/100`;
  document.getElementById("stat-energy").textContent = `${player.energy}/100`;
  document.getElementById("stat-resilience").textContent = `${player.resilience}/100`;
  document.getElementById("stat-awareness").textContent = `${player.awareness}/100`;
  const rels = Object.entries(player.relationships).map(([key, value]) => `${key}:${value}`).join(", ") || "none";
  document.getElementById("status-rels").textContent = `Relationships: ${rels}`;
  document.getElementById("location-name").textContent = snapshot.location.name || "Unknown place";

  pathButtons.innerHTML = "";
  (snapshot.location.exits || []).forEach((exitId) => {
    const button = document.createElement("button");
    button.type = "button";
    const exit = game.world.locations[exitId] || {};
    button.textContent = exit.name || exitId;
    button.addEventListener("click", () => runCommand(`go ${exitId}`));
    pathButtons.append(button);
  });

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
}

function runCommand(command) {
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
  render(game.snapshot());
}

async function boot() {
  try {
    const content = await loadContent();
    game = new Game(content);
    const names = fillSaveSelect(startLoad, true);
    startSaves.classList.toggle("hidden", names.length === 0);
  } catch (error) {
    loadError.textContent = `The game could not load its story files. ${error.message}`;
    loadError.classList.remove("hidden");
  }
}

startForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!game) return;
  const name = document.getElementById("player-name").value;
  const saveName = startLoad.value;
  startScreen.classList.add("hidden");
  gameScreen.classList.remove("hidden");
  if (saveName) game.load(saveName);
  else game.startNew(name);
  render(game.snapshot());
  commandInput.focus({ preventScroll: true });
});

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

document.getElementById("journal-form").addEventListener("submit", (event) => {
  const submitter = event.submitter;
  if (submitter && submitter.value === "write") {
    game.addJournal(document.getElementById("journal-entry").value);
    render(game.snapshot());
  }
});

document.getElementById("save-form").addEventListener("submit", (event) => {
  const submitter = event.submitter;
  if (submitter && submitter.value === "save") {
    game.save(document.getElementById("save-name").value);
    render(game.snapshot());
  }
});

document.getElementById("load-form").addEventListener("submit", (event) => {
  const submitter = event.submitter;
  if (submitter && submitter.value === "load") {
    const name = document.getElementById("load-name").value;
    if (name) {
      game.load(name);
      render(game.snapshot());
    }
  }
});

boot();
