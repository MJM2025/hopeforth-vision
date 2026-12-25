import { assetUrl } from "./paths.js";
import { currentSession, GUEST_SAVE_KEY, readRemoteSaves, takePendingReward, writeRemoteSave } from "./accounts.js";
import { buildStoryQuest, isStoryQuestId, looksLikeCrisis } from "./story.js";

const DIALOGUE_MAP = {
  alex: "alex_first_meeting",
  jordan: "jordan_boundaries",
  mira: "mira_anxiety",
  rowan: "rowan_boundaries",
  soren: "soren_self_compassion",
  jun: "jun_inner_critic",
  elena: "elena_grief",
  kai: "kai_pacing",
};

function saveKey() {
  return GUEST_SAVE_KEY;
}

function clamp(value, min = 0, max = 100) {
  return Math.max(min, Math.min(max, value));
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

export class Player {
  constructor(name = "Traveler") {
    this.name = name || "Traveler";
    this.mood = 50;
    this.energy = 70;
    this.resilience = 40;
    this.awareness = 30;
    this.relationships = {};
    this.journal = [];
    this.completed_quests = [];
    this.active_techniques = [];
    this.flags = [];
    this.visited = [];
    this.storyQuests = {};
    this.storyChapter = 0;
  }

  adjustMood(amount, reason = "") {
    const old = this.mood;
    this.mood = clamp(this.mood + amount);
    if (reason) this.journal.push(`Mood ${old} → ${this.mood}: ${reason}`);
  }

  adjustEnergy(amount) {
    this.energy = clamp(this.energy + amount);
  }

  adjustResilience(amount) {
    this.resilience = clamp(this.resilience + amount);
  }

  adjustAwareness(amount) {
    this.awareness = clamp(this.awareness + amount);
  }

  setFlag(flag) {
    if (flag && !this.flags.includes(flag)) this.flags.push(flag);
  }

  hasFlag(flag) {
    return this.flags.includes(flag);
  }

  markVisited(locationId) {
    if (locationId && !this.visited.includes(locationId)) this.visited.push(locationId);
  }

  statusLine() {
    const rels = Object.entries(this.relationships)
      .map(([key, value]) => `${key}:${value}`)
      .join(", ") || "none";
    return `${this.name} | Mood: ${this.mood}/100 | Energy: ${this.energy}/100 | Resilience: ${this.resilience}/100 | Awareness: ${this.awareness}/100\nRelationships: ${rels}`;
  }

  toDict() {
    return {
      name: this.name,
      mood: this.mood,
      energy: this.energy,
      resilience: this.resilience,
      awareness: this.awareness,
      relationships: { ...this.relationships },
      journal: [...this.journal],
      completed_quests: [...this.completed_quests],
      active_techniques: [...this.active_techniques],
      flags: [...this.flags],
      visited: [...this.visited],
      storyQuests: clone(this.storyQuests || {}),
      storyChapter: Number(this.storyChapter || 0),
    };
  }

  static fromDict(data) {
    const player = new Player(data.name || "Traveler");
    player.mood = Number(data.mood ?? 50);
    player.energy = Number(data.energy ?? 70);
    player.resilience = Number(data.resilience ?? 40);
    player.awareness = Number(data.awareness ?? 30);
    player.relationships = { ...(data.relationships || {}) };
    player.journal = [...(data.journal || [])];
    player.completed_quests = [...(data.completed_quests || [])];
    player.active_techniques = [...(data.active_techniques || [])];
    player.flags = [...(data.flags || [])];
    player.visited = [...(data.visited || [])];
    player.storyQuests = clone(data.storyQuests || {});
    player.storyChapter = Number(data.storyChapter || 0);
    return player;
  }
}

export class World {
  constructor(locations, characters) {
    this.locations = locations || {};
    this.characters = characters || {};
    this.currentLocation = "safe_haven";
    this.scene = "safe_haven";
  }

  resolveLocation(raw) {
    const needle = String(raw || "").trim().toLowerCase().replaceAll(" ", "_");
    if (this.locations[needle]) return needle;
    for (const [locId, loc] of Object.entries(this.locations)) {
      const aliases = (loc.aliases || []).map((alias) => alias.toLowerCase().replaceAll(" ", "_"));
      const name = String(loc.name || "").toLowerCase().replaceAll(" ", "_");
      if (needle === name || aliases.includes(needle)) return locId;
    }
    return needle;
  }

  describe() {
    if (this.scene === "town") {
      const names = Object.values(this.locations).map((loc) => loc.name).filter(Boolean);
      const haven = this.currentLocation === "safe_haven"
        ? "You are in Safe Haven, the home town. The cobbled road, stone cottages, and garden gate are yours to walk at your own pace."
        : "You are on the quiet paths of Hopeforth. Lanterns, gardens, and open doors wait nearby.";
      return [
        haven,
        `Places you can walk to: ${names.join(", ")}.`,
        "Walk with the arrow keys, WASD, or the touch pad. Step into a doorway to enter.",
      ].join("\n");
    }
    const loc = this.locations[this.currentLocation] || {};
    const lines = [loc.description || "You are in an undefined place."];
    const people = this.peopleHere();
    if (people.length) lines.push(`People here: ${people.map((person) => person.name).join(", ")}.`);
    const exits = loc.exits || [];
    if (exits.length) {
      const labels = exits.map((exitId) => (this.locations[exitId] || {}).name || exitId);
      lines.push(`Paths: ${labels.join(", ")}.`);
    }
    lines.push("The town path is just outside the door.");
    return lines.join("\n");
  }

  peopleHere() {
    if (this.scene === "town" && this.currentLocation !== "safe_haven") return [];
    return Object.entries(this.characters)
      .filter(([, char]) => char.location === this.currentLocation && (this.scene === this.currentLocation || (this.scene === "town" && this.currentLocation === "safe_haven")))
      .map(([id, char]) => ({ id, ...char }));
  }

  findCharacter(raw) {
    const needle = String(raw || "").trim().toLowerCase();
    if (this.characters[needle]) return [needle, this.characters[needle]];
    for (const [charId, char] of Object.entries(this.characters)) {
      const names = [charId, String(char.name || "").toLowerCase(), ...(char.aliases || []).map((alias) => alias.toLowerCase())];
      if (names.includes(needle)) return [charId, char];
    }
    return [null, null];
  }

  moveTo(locationId) {
    const resolved = this.resolveLocation(locationId);
    if (!this.locations[resolved]) return { ok: false, text: "You can't go there right now." };
    const current = this.locations[this.currentLocation] || {};
    const exits = current.exits;
    if (exits && resolved !== this.currentLocation && !exits.includes(resolved)) {
      return { ok: false, text: "That path isn't open from here. Try one of the listed paths." };
    }
    this.currentLocation = resolved;
    this.scene = resolved;
    return { ok: true, text: this.describe() };
  }

  enterTown() {
    this.scene = "town";
    return this.describe();
  }

  enterLocation(locationId) {
    const resolved = this.resolveLocation(locationId);
    if (!this.locations[resolved]) return { ok: false, text: "You can't go there right now." };
    this.currentLocation = resolved;
    this.scene = resolved;
    return { ok: true, text: this.describe() };
  }

  loadState(data) {
    const loc = (data || {}).current_location;
    if (loc && this.locations[loc]) this.currentLocation = loc;
    const scene = (data || {}).scene;
    if (scene === "town") this.scene = "town";
    else if (scene && this.locations[scene]) this.scene = scene;
    else this.scene = this.currentLocation;
  }
}

export class QuestLog {
  constructor(player, definitions) {
    this.player = player;
    this.definitions = { ...(definitions || {}), ...(player.storyQuests || {}) };
    this.active = {};
    this.autostart();
  }

  rememberStoryQuest(questId, quest) {
    this.player.storyQuests = this.player.storyQuests || {};
    this.player.storyQuests[questId] = quest;
    this.definitions[questId] = quest;
  }

  autostart() {
    for (const [questId, quest] of Object.entries(this.definitions)) {
      if (quest.auto_start && !this.player.completed_quests.includes(questId)) this.start(questId);
    }
  }

  start(questId) {
    if (!this.definitions[questId]) return null;
    if (this.player.completed_quests.includes(questId) || this.active[questId]) return null;
    this.active[questId] = { current_step: 0 };
    return `Quest started: ${this.definitions[questId].title || questId}`;
  }

  currentStepText(questId) {
    const state = this.active[questId];
    const quest = this.definitions[questId];
    if (!state || !quest) return null;
    const steps = quest.steps || [];
    const index = state.current_step || 0;
    if (index >= 0 && index < steps.length) {
      const step = steps[index];
      return typeof step === "object" ? step.text : String(step);
    }
    return null;
  }

  advance(questId) {
    const messages = [];
    if (this.player.completed_quests.includes(questId)) return messages;
    if (!this.active[questId]) {
      const started = this.start(questId);
      if (started) messages.push(started);
      else return messages;
    }
    const quest = this.definitions[questId];
    const steps = quest.steps || [];
    const state = this.active[questId];
    const stepText = this.currentStepText(questId);
    if (stepText) messages.push(`Quest update (${quest.title || questId}): ${stepText}`);
    state.current_step = (state.current_step || 0) + 1;
    if (state.current_step >= steps.length) messages.push(...this.complete(questId));
    return messages;
  }

  complete(questId) {
    const messages = [];
    if (!this.definitions[questId] || this.player.completed_quests.includes(questId)) return messages;
    const quest = this.definitions[questId];
    delete this.active[questId];
    this.player.completed_quests.push(questId);
    const rewards = quest.rewards || {};
    if ("mood" in rewards) this.player.adjustMood(Number(rewards.mood), `Completed ${quest.title || questId}`);
    if ("energy" in rewards) this.player.adjustEnergy(Number(rewards.energy));
    if ("resilience" in rewards) this.player.adjustResilience(Number(rewards.resilience));
    if ("awareness" in rewards) this.player.adjustAwareness(Number(rewards.awareness));
    messages.push(`Quest complete: ${quest.title || questId}`);
    if (Object.keys(rewards).length) messages.push("A quiet sense of progress settles in.");
    return messages;
  }

  noteAction(action, target = null) {
    const messages = [];
    for (const questId of Object.keys(this.active)) {
      const quest = this.definitions[questId] || {};
      const steps = quest.steps || [];
      const index = this.active[questId].current_step || 0;
      if (index >= steps.length) continue;
      const step = steps[index];
      if (!step || typeof step !== "object") continue;
      const req = step.advance_on || {};
      if (req.action !== action) continue;
      if (req.target && req.target !== target) continue;
      messages.push(...this.advance(questId));
    }
    return messages;
  }

  summary() {
    const lines = ["--- Quests ---"];
    const activeIds = Object.keys(this.active);
    if (activeIds.length) {
      lines.push("Active:");
      for (const questId of activeIds) {
        const quest = this.definitions[questId] || {};
        const step = this.currentStepText(questId) || "In progress";
        lines.push(`  • ${quest.title || questId} — ${step}`);
        if (quest.description) lines.push(`    ${quest.description}`);
      }
    } else {
      lines.push("No active quests right now.");
    }
    if (this.player.completed_quests.length) {
      lines.push("Completed:");
      for (const questId of this.player.completed_quests) {
        lines.push(`  • ${(this.definitions[questId] || {}).title || questId}`);
      }
    }
    return lines.join("\n");
  }

  toDict() {
    return { active: clone(this.active) };
  }

  loadState(data) {
    const saved = (data || {}).active || {};
    this.active = {};
    for (const [questId, state] of Object.entries(saved)) {
      if (this.definitions[questId] && !this.player.completed_quests.includes(questId)) {
        this.active[questId] = { current_step: Number(state.current_step || 0) };
      }
    }
    for (const [questId, quest] of Object.entries(this.definitions)) {
      if (quest.auto_start && !this.player.completed_quests.includes(questId) && !this.active[questId]) {
        this.start(questId);
      }
    }
  }
}

export class DialogueEngine {
  constructor(player, world, questLog, dialogues) {
    this.player = player;
    this.world = world;
    this.questLog = questLog;
    this.dialogues = dialogues || {};
    this.currentDialogue = null;
    this.currentNode = null;
    this.notices = [];
  }

  start(dialogueId, startNode = "start") {
    if (!this.dialogues[dialogueId]) return false;
    this.currentDialogue = dialogueId;
    this.currentNode = startNode;
    this.notices = [];
    return true;
  }

  compare(a, op, b) {
    if (op === ">=") return a >= b;
    if (op === "<=") return a <= b;
    if (op === ">") return a > b;
    if (op === "<") return a < b;
    if (op === "==") return a === b;
    return false;
  }

  evalCondition(condition) {
    if (!condition) return true;
    try {
      const player = this.player;
      if (condition.startsWith("mood")) {
        const [op, val] = condition.slice(4).trim().split(/\s+/);
        return this.compare(player.mood, op, Number(val));
      }
      if (condition.startsWith("energy")) {
        const [op, val] = condition.slice(6).trim().split(/\s+/);
        return this.compare(player.energy, op, Number(val));
      }
      if (condition.startsWith("resilience")) {
        const [op, val] = condition.slice(10).trim().split(/\s+/);
        return this.compare(player.resilience, op, Number(val));
      }
      if (condition.startsWith("awareness")) {
        const [op, val] = condition.slice(9).trim().split(/\s+/);
        return this.compare(player.awareness, op, Number(val));
      }
      if (condition.startsWith("relationship.")) {
        const parts = condition.split(/\s+/);
        const npc = parts[0].split(".")[1];
        return this.compare(player.relationships[npc] || 0, parts[1], Number(parts[2]));
      }
      if (condition.startsWith("has_technique ")) {
        return player.active_techniques.includes(condition.slice(14).trim());
      }
      if (condition.startsWith("completed_quest ")) {
        return player.completed_quests.includes(condition.slice(16).trim());
      }
      if (condition.startsWith("has_flag ")) return player.hasFlag(condition.slice(9).trim());
      if (condition.startsWith("location ")) return this.world.currentLocation === condition.slice(9).trim();
    } catch {
      return false;
    }
    return false;
  }

  applyEffects(effects) {
    if (!effects) return;
    const player = this.player;
    for (const [key, value] of Object.entries(effects)) {
      if (key === "mood") player.adjustMood(Number(value), "Dialogue effect");
      else if (key === "energy") player.adjustEnergy(Number(value));
      else if (key === "resilience") player.adjustResilience(Number(value));
      else if (key === "awareness") player.adjustAwareness(Number(value));
      else if (key.startsWith("relationship.")) {
        const npc = key.split(".")[1];
        const current = player.relationships[npc] || 0;
        player.relationships[npc] = clamp(current + Number(value), -100, 100);
      } else if (key === "add_technique") {
        if (!player.active_techniques.includes(value)) player.active_techniques.push(value);
      } else if (key === "journal") player.journal.push(String(value));
      else if (key === "set_flag") player.setFlag(String(value));
      else if (key === "start_quest" && this.questLog) {
        const msg = this.questLog.start(String(value));
        if (msg) this.notices.push(msg);
      } else if (key === "advance_quest" && this.questLog) {
        this.notices.push(...this.questLog.advance(String(value)));
      } else if (key === "complete_quest" && this.questLog) {
        this.notices.push(...this.questLog.complete(String(value)));
      }
    }
  }

  availableChoices() {
    if (!this.currentDialogue || !this.currentNode) return [];
    const node = (this.dialogues[this.currentDialogue] || {})[this.currentNode];
    if (!node) return [];
    return (node.choices || []).filter((choice) => this.evalCondition(choice.condition));
  }

  drainNotices() {
    const notices = [...this.notices];
    this.notices = [];
    return notices;
  }

  showCurrent() {
    if (!this.currentDialogue || !this.currentNode) {
      return { text: "No active dialogue.", choices: [], ended: true, notices: [] };
    }
    const node = this.dialogues[this.currentDialogue][this.currentNode];
    this.applyEffects(node.effects || {});
    const choices = this.availableChoices();
    const ended = !choices.length && Boolean(node.is_end);
    const view = {
      speaker: node.speaker || "Narrator",
      text: node.text,
      choices: choices.map((choice, index) => ({ index: index + 1, text: choice.text })),
      ended,
      notices: this.drainNotices(),
    };
    if (ended) {
      this.currentDialogue = null;
      this.currentNode = null;
    }
    return view;
  }

  choose(index) {
    const choices = this.availableChoices();
    if (!choices.length || index < 1 || index > choices.length) {
      return { text: "Invalid choice.", choices: this.availableChoices().map((choice, i) => ({ index: i + 1, text: choice.text })), ended: false, notices: [], invalid: true };
    }
    const choice = choices[index - 1];
    this.applyEffects(choice.effects || {});
    this.currentNode = choice.next;
    return this.showCurrent();
  }
}

export function useTechnique(player, techniques, techniqueId) {
  const tech = techniques[techniqueId];
  if (!tech) return "Technique not found. Open Techniques to see the list.";
  if (player.energy < tech.energy_cost) return "You're too tired right now. Rest first.";
  player.adjustEnergy(-tech.energy_cost);
  player.adjustMood(tech.mood_boost, `Used ${tech.name}`);
  if (!player.active_techniques.includes(techniqueId)) player.active_techniques.push(techniqueId);
  const note = tech.note || "This is an optional practice, not a treatment.";
  return `You practiced ${tech.name}.\n${tech.prompt}\n(${note})`;
}

export function readSaves() {
  if (currentSession()) return readRemoteSaves();
  try {
    const raw = localStorage.getItem(saveKey());
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function writeSaves(saves) {
  localStorage.setItem(saveKey(), JSON.stringify(saves));
}

export function listSaveNames() {
  return Object.keys(readSaves()).sort();
}

export function safeSaveName(filename) {
  let name = String(filename || "autosave").trim() || "autosave";
  name = name.replaceAll("\\", "/").split("/").pop();
  name = name.replace(/\.json$/i, "");
  return name || "autosave";
}

export class Game {
  constructor(content) {
    this.locations = content.locations;
    this.characters = content.characters;
    this.dialogues = content.dialogues;
    this.techniques = content.techniques;
    this.questDefs = content.quests;
    this.player = new Player("Traveler");
    this.world = new World(this.locations, this.characters);
    this.quests = new QuestLog(this.player, this.questDefs);
    this.dialogue = new DialogueEngine(this.player, this.world, this.quests, this.dialogues);
    this.log = [];
    this.pose = { scene: "safe_haven", x: 240, y: 272, facing: "up" };
    this.crisisPrompt = false;
  }

  bindSession() {
    this.world = new World(this.locations, this.characters);
    this.quests = new QuestLog(this.player, this.questDefs);
    this.quests.player = this.player;
    const resume = this.player._resume || {};
    if (resume.current_location || resume.scene) {
      this.world.loadState({ current_location: resume.current_location, scene: resume.scene });
    }
    if ("quests" in resume) this.quests.loadState(resume.quests || {});
    this.dialogue = new DialogueEngine(this.player, this.world, this.quests, this.dialogues);
    if (resume.pose) this.pose = { ...this.pose, ...resume.pose };
    else this.pose = { scene: this.world.scene, x: this.pose.x, y: this.pose.y, facing: this.pose.facing || "up" };
  }

  push(text) {
    if (text) this.log.push(String(text));
  }

  startNew(name) {
    this.player = new Player((name || "").trim() || "Traveler");
    this.bindSession();
    this.log = [];
    this.world.currentLocation = "safe_haven";
    this.world.scene = "town";
    this.pose = { scene: "town", x: 0.1, y: 14.2, facing: "up" };
    this.push(`Welcome, ${this.player.name}.`);
    this.push(this.world.describe());
    this.push("You arrive at the garden gate of Safe Haven. Walk the road when you are ready. Stand near Alex and talk if you want.");
    this.push("Buttons and typed commands still work. Help lists everything. Crisis shows support resources.");
    this.push("Journal entries can begin a personal story chapter.");
    return this.snapshot();
  }

  async applyPendingDailyReward() {
    const reward = await takePendingReward();
    if (!reward) return;
    if (reward.mood) this.player.adjustMood(Number(reward.mood), reward.label || "Daily reward");
    if (reward.energy) this.player.adjustEnergy(Number(reward.energy));
    if (reward.awareness) this.player.adjustAwareness(Number(reward.awareness));
    this.push(`Daily reward: ${reward.label || "Welcome back"}. Day ${reward.streak || 1}.`);
  }

  activeStoryQuestId() {
    return Object.keys(this.quests.active).find((questId) => isStoryQuestId(questId)) || null;
  }

  considerJournalStory(text, completedBefore) {
    if (looksLikeCrisis(text)) {
      this.crisisPrompt = true;
      this.push("If you are in crisis, this game cannot help in an emergency.");
      this.push("Contact local emergency services or a crisis line (e.g. 988 in the US).");
      this.push("This journal line was saved in this browser and was not turned into a quest.");
      return;
    }
    const completedNow = this.player.completed_quests.filter((questId) => isStoryQuestId(questId));
    if (completedNow.length > completedBefore) {
      this.push("That journal sentence closed this story chapter. Write again when you want the next one.");
      return;
    }
    const activeId = this.activeStoryQuestId();
    if (activeId) {
      const step = this.quests.currentStepText(activeId);
      if (step) this.push(`Your story continues: ${step}`);
      return;
    }
    const chapter = Number(this.player.storyChapter || 0) + 1;
    const built = buildStoryQuest(chapter, text, this.player.name);
    this.player.storyChapter = chapter;
    this.quests.rememberStoryQuest(built.id, built.quest);
    const started = this.quests.start(built.id);
    if (started) this.push(started);
    this.push(built.quest.description);
    const step = this.quests.currentStepText(built.id);
    if (step) this.push(step);
  }

  snapshot() {
    return {
      player: this.player,
      world: this.world,
      quests: this.quests,
      dialogueOpen: Boolean(this.dialogue.currentDialogue),
      log: this.log,
      location: this.world.scene === "town"
        ? (this.world.currentLocation === "safe_haven"
          ? this.world.locations.safe_haven
          : { name: "Hopeforth Town", description: "Quiet paths between the town's places." })
        : this.world.locations[this.world.currentLocation] || {},
      people: this.world.peopleHere(),
      pose: this.pose,
      scene: this.world.scene,
      dialogue: this.currentDialogueView(),
    };
  }

  currentDialogueView() {
    if (!this.dialogue.currentDialogue || !this.dialogue.currentNode) return null;
    const node = ((this.dialogues[this.dialogue.currentDialogue] || {})[this.dialogue.currentNode]) || {};
    const choices = this.dialogue.availableChoices();
    return {
      speaker: node.speaker || "Narrator",
      text: node.text || "",
      choices: choices.map((choice, index) => ({ index: index + 1, text: choice.text })),
    };
  }

  setPose(pose) {
    this.pose = {
      scene: pose.scene || this.world.scene,
      x: Number(pose.x),
      y: Number(pose.y),
      facing: pose.facing || "down",
    };
    this.world.scene = this.pose.scene;
  }

  visitLocation(locationId, pose) {
    const result = this.world.enterLocation(locationId);
    if (!result.ok) {
      this.push(result.text);
      return this.snapshot();
    }
    if (pose) this.setPose({ ...pose, scene: this.world.scene });
    else this.pose.scene = this.world.scene;
    this.player.markVisited(this.world.currentLocation);
    this.push(result.text);
    this.quests.noteAction("visit", this.world.currentLocation).forEach((notice) => this.push(notice));
    return this.snapshot();
  }

  visitTown(pose) {
    this.world.enterTown();
    if (pose) this.setPose({ ...pose, scene: "town" });
    else this.pose.scene = "town";
    this.push(this.world.describe());
    return this.snapshot();
  }

  run(command) {
    const cmd = String(command || "").trim().toLowerCase();
    if (!cmd) return this.snapshot();

    if (["quit", "exit", "q"].includes(cmd)) {
      this.push("Take care of yourself. You can return anytime.");
      this.push("If you are in crisis, contact local emergency services or 988 (US).");
      return this.snapshot();
    }
    if (cmd === "help") {
      this.push(helpText());
      return this.snapshot();
    }
    if (cmd === "crisis") {
      this.push("If you are in crisis, this game cannot help in an emergency.");
      this.push("Contact local emergency services or a crisis line (e.g. 988 in the US).");
      this.push("This project is fictional and is not therapy.");
      return this.snapshot();
    }
    if (cmd === "look") {
      this.push(this.world.describe());
      return this.snapshot();
    }
    if (cmd === "people") {
      const people = this.world.peopleHere();
      if (!people.length) this.push("No one else is here right now.");
      else {
        this.push("People here:");
        people.forEach((person) => this.push(`  • ${person.name} — ${person.description || ""}`));
      }
      return this.snapshot();
    }
    if (cmd === "status") {
      this.push(this.player.statusLine());
      return this.snapshot();
    }
    if (cmd === "journal") {
      return this.snapshot();
    }
    if (cmd === "techniques") {
      this.push("Available techniques (optional practices, not treatments):");
      for (const [tid, tech] of Object.entries(this.techniques)) {
        const known = this.player.active_techniques.includes(tid) ? "✓" : " ";
        this.push(`  [${known}] ${tid}: ${tech.name} – ${tech.description}`);
      }
      return this.snapshot();
    }
    if (cmd.startsWith("use ")) {
      const techId = cmd.slice(4).trim();
      this.push(useTechnique(this.player, this.techniques, techId));
      if (this.techniques[techId]) this.quests.noteAction("technique", techId).forEach((notice) => this.push(notice));
      return this.snapshot();
    }
    if (cmd === "rest") {
      this.player.adjustEnergy(25);
      this.player.adjustMood(5, "Rested");
      this.push("You rest. Energy recovers a little. Rest is allowed.");
      return this.snapshot();
    }
    if (cmd === "hard moment") {
      this.player.adjustMood(-8, "A hard moment");
      this.push("A heavy feeling passes through. It is okay to notice it.");
      this.push("You can rest, use a technique, talk with someone, or type 'crisis' if you need real-world help.");
      return this.snapshot();
    }
    if (cmd.startsWith("talk ")) {
      return this.talk(cmd.slice(5).trim());
    }
    if (/^\d+$/.test(cmd) && this.dialogue.currentDialogue) {
      return this.choose(Number(cmd));
    }
    if (cmd === "quest" || cmd === "quests") {
      this.push(this.quests.summary());
      return this.snapshot();
    }
    if (cmd === "daily") {
      this.push("Use the daily reward button after you log in. Rewards stay with that online account.");
      return this.snapshot();
    }
    if (cmd === "go town" || cmd === "leave" || cmd === "exit town") {
      return this.visitTown();
    }
    if (cmd.startsWith("go ")) {
      const loc = cmd.slice(3).trim();
      if (this.world.scene === "town") {
        const resolved = this.world.resolveLocation(loc);
        return this.visitLocation(resolved);
      }
      const result = this.world.moveTo(loc);
      this.push(result.text);
      if (result.ok && this.world.resolveLocation(loc) === this.world.currentLocation) {
        this.world.scene = this.world.currentLocation;
        this.pose.scene = this.world.scene;
        this.player.markVisited(this.world.currentLocation);
        this.quests.noteAction("visit", this.world.currentLocation).forEach((notice) => this.push(notice));
      }
      return this.snapshot();
    }
    if (cmd === "save" || cmd === "load" || cmd === "saves") {
      return this.snapshot();
    }
    this.push("Unknown command. Type 'help'.");
    return this.snapshot();
  }

  talk(rawName) {
    const [charId, char] = this.world.findCharacter(rawName);
    if (!char) {
      this.push(`No conversation available with '${rawName}' right now.`);
      return this.snapshot();
    }
    const inHavenTown = this.world.scene === "town" && this.world.currentLocation === "safe_haven" && char.location === "safe_haven";
    if (!inHavenTown && (this.world.scene === "town" || char.location !== this.world.currentLocation || this.world.scene !== char.location)) {
      const place = (this.world.locations[char.location] || {}).name || "somewhere else";
      this.push(`${char.name || rawName} isn't here. You might find them at ${place}.`);
      return this.snapshot();
    }
    let dialogueId = DIALOGUE_MAP[charId] || char.dialogue;
    const later = char.later_dialogue;
    const threshold = Number(char.later_relationship || 12);
    const flag = char.later_flag;
    const rel = this.player.relationships[charId] || 0;
    if (later && (rel >= threshold || (flag && this.player.hasFlag(flag)))) dialogueId = later;
    if (dialogueId && this.dialogue.start(dialogueId)) {
      const view = this.dialogue.showCurrent();
      this.renderDialogue(view);
      this.quests.noteAction("talk", charId).forEach((notice) => this.push(notice));
    } else {
      this.push(`No conversation available with '${rawName}' right now.`);
    }
    return this.snapshot();
  }

  choose(index) {
    const view = this.dialogue.choose(index);
    if (view.invalid) this.push(view.text);
    else this.renderDialogue(view);
    return this.snapshot();
  }

  renderDialogue(view) {
    this.push(`[${view.speaker || "Narrator"}]`);
    this.push(view.text);
    if (view.choices && view.choices.length) {
      this.push("Choices:");
      view.choices.forEach((choice) => this.push(`  ${choice.index}. ${choice.text}`));
    } else if (view.ended) {
      this.push("(End of conversation)");
    }
    (view.notices || []).forEach((notice) => this.push(notice));
  }

  addJournal(entry) {
    const text = String(entry || "").trim();
    if (!text) return this.snapshot();
    this.player.journal.push(text);
    this.player.adjustAwareness(2);
    this.push("Written.");
    const completedBefore = this.player.completed_quests.filter((questId) => isStoryQuestId(questId)).length;
    if (!looksLikeCrisis(text)) {
      this.quests.noteAction("journal").forEach((notice) => this.push(notice));
    }
    this.considerJournalStory(text, completedBefore);
    return this.snapshot();
  }

  exportPayload() {
    return {
      ...this.player.toDict(),
      current_location: this.world.currentLocation,
      scene: this.world.scene,
      pose: { ...this.pose, scene: this.world.scene },
      quests: this.quests.toDict(),
    };
  }

  restorePayload(data) {
    if (!data || typeof data !== "object") return this.snapshot();
    this.player = Player.fromDict(data);
    this.player._resume = {
      current_location: data.current_location,
      scene: data.scene,
      pose: data.pose,
      quests: data.quests || { active: {} },
    };
    this.bindSession();
    this.log = [];
    return this.snapshot();
  }

  arriveInHaven() {
    this.world.currentLocation = "safe_haven";
    this.world.scene = "town";
    this.pose = { scene: "town", x: 0.1, y: 14.2, facing: "up" };
    this.player.markVisited("safe_haven");
    this.quests.noteAction("visit", "safe_haven").forEach((notice) => this.push(notice));
    return this.snapshot();
  }

  noteWalk() {
    this.quests.noteAction("walk", "safe_haven").forEach((notice) => this.push(notice));
    return this.snapshot();
  }

  async save(filename) {
    const name = safeSaveName(filename);
    const payload = {
      ...this.player.toDict(),
      current_location: this.world.currentLocation,
      scene: this.world.scene,
      pose: { ...this.pose, scene: this.world.scene },
      quests: this.quests.toDict(),
    };
    if (currentSession()) {
      const result = await writeRemoteSave(name, payload);
      if (!result.ok) {
        this.push(result.error || "The account save could not be stored.");
        return this.snapshot();
      }
      this.push(`Saved ${name} to your online account.`);
      return this.snapshot();
    }
    const saves = readSaves();
    saves[name] = payload;
    writeSaves(saves);
    this.push(`Saved to ${name}.`);
    return this.snapshot();
  }

  load(filename) {
    const name = safeSaveName(filename);
    const saves = readSaves();
    const data = saves[name];
    if (!data || typeof data !== "object") {
      this.push("Save not found.");
      return this.snapshot();
    }
    this.player = Player.fromDict(data);
    this.player._resume = {
      current_location: data.current_location,
      scene: data.scene,
      pose: data.pose,
      quests: data.quests || { active: {} },
    };
    this.bindSession();
    this.log = [];
    this.push(`Loaded ${this.player.name}.`);
    this.push(this.world.describe());
    return this.snapshot();
  }
}

export function helpText() {
  return [
    "Commands:",
    "  look              – Look around",
    "  people            – See who is here",
    "  status            – Show detailed status",
    "  journal           – Read / write in journal; a personal story can follow",
    "  daily             – Claim a logged-in daily reward",
    "  techniques        – List available techniques",
    "  use <id>          – Practice a technique",
    "  rest              – Rest and recover energy",
    "  hard moment       – Notice a difficult feeling (mood may dip)",
    "  talk <name>       – Start conversation (e.g. talk alex, talk mira)",
    "  1 / 2 / 3 ...     – Choose a dialogue option",
    "  quest / quests    – Check quest progress",
    "  walk              – Arrow keys, WASD, or the touch pad",
    "  E / Talk          – Speak with someone nearby, or use a door",
    "  go <location>     – Enter a place (e.g. go garden)",
    "  save              – Save the game",
    "  load              – Load a save",
    "  saves             – List save files",
    "  crisis            – Show crisis resources",
    "  help              – Show this help",
    "",
    "This game is not therapy. If you are in crisis, contact local emergency",
    "services or a crisis line (e.g. 988 in the US).",
  ].join("\n");
}

export async function loadContent() {
  const names = ["locations", "characters", "dialogues", "techniques", "quests"];
  const entries = await Promise.all(
    names.map(async (name) => {
      const response = await fetch(assetUrl(`data/${name}.json`));
      if (!response.ok) throw new Error(`Could not load data/${name}.json`);
      return [name, await response.json()];
    })
  );
  return Object.fromEntries(entries);
}
