import { Game, loadContent } from "./engine.js";

const STATE_KEY = "hopeforth-haven-state";
const NAME_KEY = "hopeforth-haven-name";
const ACTIVE_KEY = "hopeforth-haven-active";

const places = [
  ["garden", "Quiet Garden"],
  ["library", "Lantern Library"],
  ["community_kitchen", "Community Kitchen"],
  ["riverside", "Riverside Path"],
  ["overlook", "Hill Overlook"],
  ["workshop", "Open Workshop"],
];

const welcomeEl = document.getElementById("haven-welcome");
const tutorialSteps = document.getElementById("tutorial-steps");
const tutorialNow = document.getElementById("tutorial-now");
const questList = document.getElementById("quest-list");
const logEl = document.getElementById("haven-log");
const talkBtn = document.getElementById("talk-btn");
const groundPanel = document.getElementById("ground-panel");
const journalPanel = document.getElementById("journal-panel");
const dialoguePanel = document.getElementById("dialogue-panel");
const errorEl = document.getElementById("town-error");

let game = null;
let walked = false;
let town = { nearAlex: false, place: "Garden gate", walked: false };

function persist() {
  if (!game) return;
  localStorage.setItem(STATE_KEY, JSON.stringify(game.exportPayload()));
}

function latestLog() {
  const lines = (game && game.log) || [];
  return lines.slice(-4).join("\n");
}

function stepDone(questId, stepIndex) {
  if (!game) return false;
  if (game.player.completed_quests.includes(questId)) return true;
  const active = game.quests.active[questId];
  if (!active) return false;
  return (active.current_step || 0) > stepIndex;
}

function tutorial() {
  return [
    { label: "Arrive in Safe Haven and notice the town.", done: stepDone("first_steps", 0) },
    { label: "Walk the cobbled road.", done: stepDone("safe_haven_welcome", 0) },
    { label: "Talk with Alex by the lit cottage, when you want.", done: stepDone("safe_haven_welcome", 1) },
    { label: "Practice the 5-4-3-2-1 grounding skill.", done: stepDone("first_steps", 1) },
    { label: "Write one honest sentence in the journal.", done: stepDone("first_steps", 2) },
  ];
}

function renderDialogue() {
  const view = game.snapshot().dialogue;
  if (!view) {
    dialoguePanel.classList.add("hidden");
    return;
  }
  dialoguePanel.classList.remove("hidden");
  document.getElementById("dialogue-speaker").textContent = view.speaker;
  document.getElementById("dialogue-text").textContent = view.text;
  const choices = document.getElementById("dialogue-choices");
  choices.innerHTML = "";
  if (!view.choices.length) {
    const close = document.createElement("button");
    close.type = "button";
    close.textContent = "End the conversation";
    close.addEventListener("click", () => {
      game.dialogue.currentDialogue = null;
      game.dialogue.currentNode = null;
      persist();
      render();
    });
    choices.append(close);
    return;
  }
  view.choices.forEach((choice) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = choice.text;
    button.addEventListener("click", () => {
      game.choose(choice.index);
      persist();
      render();
    });
    choices.append(button);
  });
}

function render() {
  if (!game) return;
  const steps = tutorial();
  tutorialSteps.innerHTML = "";
  steps.forEach((step) => {
    const item = document.createElement("li");
    item.textContent = step.label;
    if (step.done) item.classList.add("done");
    tutorialSteps.append(item);
  });
  const next = steps.find((step) => !step.done);
  tutorialNow.textContent = next ? `Now: ${next.label}` : "The first steps in Safe Haven are done. You can stay, or visit another place.";

  questList.innerHTML = "";
  ["first_steps", "safe_haven_welcome"].forEach((questId) => {
    const quest = game.questDefs[questId];
    const card = document.createElement("p");
    const done = game.player.completed_quests.includes(questId);
    const current = game.quests.currentStepText(questId);
    card.textContent = done
      ? `${quest.title}: complete.`
      : `${quest.title}: ${current || quest.description}`;
    questList.append(card);
  });

  talkBtn.disabled = !town.nearAlex || Boolean(game.dialogue.currentDialogue);
  talkBtn.textContent = town.nearAlex ? "Talk with Alex" : "Walk closer to Alex";
  welcomeEl.textContent = `${game.player.name} is in Safe Haven. Mood ${game.player.mood}. You can stop whenever you want.`;
  logEl.textContent = latestLog();
  renderDialogue();
}

function markWalk() {
  if (!game || walked) return;
  walked = true;
  game.noteWalk();
  persist();
  render();
}

async function boot() {
  try {
    const content = await loadContent();
    game = new Game(content);
    const saved = localStorage.getItem(STATE_KEY);
    const name = sessionStorage.getItem(NAME_KEY) || "Traveler";
    if (saved) {
      game.restorePayload(JSON.parse(saved));
      game.world.currentLocation = "safe_haven";
      game.world.scene = "town";
      game.push(`Welcome back to Safe Haven, ${game.player.name}.`);
    } else {
      game.startNew(name);
    }
    if (!game.player.visited.includes("safe_haven")) game.arriveInHaven();
    sessionStorage.setItem(ACTIVE_KEY, "1");
    sessionStorage.setItem(NAME_KEY, game.player.name);
    persist();
    render();
  } catch (error) {
    if (errorEl) {
      errorEl.textContent = `Safe Haven could not load. ${error.message}`;
      errorEl.classList.remove("hidden");
    }
  }
}

window.addEventListener("hopeforth-town", (event) => {
  town = event.detail || town;
  if (town.walked) markWalk();
  render();
});

document.getElementById("notice-btn").addEventListener("click", () => {
  if (!game) return;
  game.arriveInHaven();
  game.push("You notice the cobbled road, the stone cottages, and the garden gate. Safe Haven can wait with you.");
  persist();
  render();
});

talkBtn.addEventListener("click", () => {
  if (!game) return;
  if (!town.nearAlex) {
    game.push("Alex is by the lit cottage. Walk a little closer, then talk.");
    render();
    return;
  }
  game.talk("alex");
  persist();
  render();
});

document.getElementById("ground-btn").addEventListener("click", () => {
  groundPanel.classList.toggle("hidden");
  journalPanel.classList.add("hidden");
});

document.getElementById("ground-done").addEventListener("click", () => {
  if (!game) return;
  game.run("use grounding_5_4_3_2_1");
  persist();
  groundPanel.classList.add("hidden");
  render();
});

document.getElementById("journal-btn").addEventListener("click", () => {
  journalPanel.classList.toggle("hidden");
  groundPanel.classList.add("hidden");
});

document.getElementById("journal-save").addEventListener("click", () => {
  if (!game) return;
  const text = document.getElementById("journal-entry").value;
  game.addJournal(text);
  persist();
  const status = document.getElementById("journal-status");
  if (game.crisisPrompt) {
    game.crisisPrompt = false;
    status.textContent = "If you are in crisis, contact local emergency services or 988 in the US. This sentence was not turned into a quest.";
  } else {
    status.textContent = text.trim() ? "The sentence is saved in this browser." : "Write a sentence when you are ready.";
  }
  document.getElementById("journal-entry").value = "";
  render();
});

const placeLinks = document.getElementById("place-links");
places.forEach(([id, label]) => {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.addEventListener("click", () => {
    persist();
    sessionStorage.setItem(ACTIVE_KEY, "1");
    location.href = `index.html?place=${encodeURIComponent(id)}`;
  });
  placeLinks.append(button);
});

boot();
