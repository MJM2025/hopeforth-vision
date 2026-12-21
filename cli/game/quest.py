from dataclasses import dataclass, field
from typing import List, Dict, Optional, Any
import json
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent.parent / "data"


@dataclass
class Quest:
    """Kept for compatibility with the original single-quest shape."""
    id: str
    title: str
    description: str
    steps: List[str]
    current_step: int = 0
    completed: bool = False
    rewards: Dict[str, int] = field(default_factory=dict)

    def progress(self) -> Optional[str]:
        if self.completed:
            return None
        if self.current_step < len(self.steps):
            step = self.steps[self.current_step]
            self.current_step += 1
            if self.current_step >= len(self.steps):
                self.completed = True
            return step
        return None


class QuestLog:
    """Tracks multiple quests loaded from JSON. Dialogue and actions can change state."""

    def __init__(self, player):
        self.player = player
        self.definitions: Dict[str, Dict[str, Any]] = {}
        self.active: Dict[str, Dict[str, Any]] = {}
        self.load()

    def load(self):
        path = DATA_DIR / "quests.json"
        if path.exists():
            self.definitions = json.loads(path.read_text(encoding="utf-8"))
        for quest_id, quest in self.definitions.items():
            if quest.get("auto_start") and quest_id not in self.player.completed_quests:
                self.start(quest_id)

    def start(self, quest_id: str) -> Optional[str]:
        if quest_id not in self.definitions:
            return None
        if quest_id in self.player.completed_quests or quest_id in self.active:
            return None
        self.active[quest_id] = {"current_step": 0}
        title = self.definitions[quest_id].get("title", quest_id)
        return f"Quest started: {title}"

    def current_step_text(self, quest_id: str) -> Optional[str]:
        state = self.active.get(quest_id)
        quest = self.definitions.get(quest_id)
        if not state or not quest:
            return None
        steps = quest.get("steps") or []
        index = state.get("current_step", 0)
        if 0 <= index < len(steps):
            step = steps[index]
            return step.get("text") if isinstance(step, dict) else str(step)
        return None

    def advance(self, quest_id: str) -> List[str]:
        messages: List[str] = []
        if quest_id in self.player.completed_quests:
            return messages
        if quest_id not in self.active:
            started = self.start(quest_id)
            if started:
                messages.append(started)
            else:
                return messages
        quest = self.definitions[quest_id]
        steps = quest.get("steps") or []
        state = self.active[quest_id]
        step_text = self.current_step_text(quest_id)
        if step_text:
            messages.append(f"Quest update ({quest.get('title', quest_id)}): {step_text}")
        state["current_step"] = state.get("current_step", 0) + 1
        if state["current_step"] >= len(steps):
            messages.extend(self.complete(quest_id))
        return messages

    def complete(self, quest_id: str) -> List[str]:
        messages: List[str] = []
        if quest_id not in self.definitions:
            return messages
        if quest_id in self.player.completed_quests:
            return messages
        quest = self.definitions[quest_id]
        self.active.pop(quest_id, None)
        self.player.completed_quests.append(quest_id)
        rewards = quest.get("rewards") or {}
        if "mood" in rewards:
            self.player.adjust_mood(int(rewards["mood"]), reason=f"Completed {quest.get('title', quest_id)}")
        if "energy" in rewards:
            self.player.adjust_energy(int(rewards["energy"]))
        if "resilience" in rewards:
            self.player.adjust_resilience(int(rewards["resilience"]))
        if "awareness" in rewards:
            self.player.adjust_awareness(int(rewards["awareness"]))
        messages.append(f"Quest complete: {quest.get('title', quest_id)}")
        if rewards:
            messages.append("A quiet sense of progress settles in.")
        return messages

    def note_action(self, action: str, target: Optional[str] = None) -> List[str]:
        """Advance any active step whose advance_on matches this action."""
        messages: List[str] = []
        for quest_id in list(self.active.keys()):
            quest = self.definitions.get(quest_id) or {}
            steps = quest.get("steps") or []
            index = self.active[quest_id].get("current_step", 0)
            if index >= len(steps):
                continue
            step = steps[index]
            if not isinstance(step, dict):
                continue
            req = step.get("advance_on") or {}
            if req.get("action") != action:
                continue
            expected = req.get("target")
            if expected and expected != target:
                continue
            messages.extend(self.advance(quest_id))
        return messages

    def summary(self) -> str:
        lines = ["\n--- Quests ---"]
        if self.active:
            lines.append("Active:")
            for quest_id, state in self.active.items():
                quest = self.definitions.get(quest_id, {})
                step = self.current_step_text(quest_id) or "In progress"
                lines.append(f"  • {quest.get('title', quest_id)} — {step}")
                if quest.get("description"):
                    lines.append(f"    {quest['description']}")
        else:
            lines.append("No active quests right now.")
        if self.player.completed_quests:
            lines.append("Completed:")
            for quest_id in self.player.completed_quests:
                title = self.definitions.get(quest_id, {}).get("title", quest_id)
                lines.append(f"  • {title}")
        return "\n".join(lines)

    def to_dict(self) -> Dict[str, Any]:
        return {"active": dict(self.active)}

    def load_state(self, data: Dict[str, Any]):
        saved = (data or {}).get("active") or {}
        self.active = {}
        for quest_id, state in saved.items():
            if quest_id in self.definitions and quest_id not in self.player.completed_quests:
                self.active[quest_id] = {"current_step": int(state.get("current_step", 0))}
        # Keep auto-start quests available if a save predates them and they are unfinished.
        for quest_id, quest in self.definitions.items():
            if quest.get("auto_start") and quest_id not in self.player.completed_quests and quest_id not in self.active:
                self.start(quest_id)
