from dataclasses import dataclass, field
from typing import Dict, List, Optional, Any
import json
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent.parent / "data"


@dataclass
class DialogueChoice:
    text: str
    next_node: str
    condition: Optional[str] = None
    effects: Dict[str, Any] = field(default_factory=dict)


@dataclass
class DialogueNode:
    id: str
    speaker: str
    text: str
    choices: List[DialogueChoice] = field(default_factory=list)
    effects: Dict[str, Any] = field(default_factory=dict)
    is_end: bool = False


class DialogueEngine:
    def __init__(self, player, world, quest_log=None):
        self.player = player
        self.world = world
        self.quest_log = quest_log
        self.dialogues: Dict[str, Dict[str, DialogueNode]] = {}
        self.current_dialogue: Optional[str] = None
        self.current_node: Optional[str] = None
        self.notices: List[str] = []
        self.load_all()

    def load_all(self):
        path = DATA_DIR / "dialogues.json"
        if not path.exists():
            return
        raw = json.loads(path.read_text(encoding="utf-8"))
        for dialogue_id, nodes_data in raw.items():
            self.dialogues[dialogue_id] = {}
            for node_id, node_data in nodes_data.items():
                choices = [
                    DialogueChoice(
                        text=c["text"],
                        next_node=c["next"],
                        condition=c.get("condition"),
                        effects=c.get("effects", {})
                    )
                    for c in node_data.get("choices", [])
                ]
                self.dialogues[dialogue_id][node_id] = DialogueNode(
                    id=node_id,
                    speaker=node_data.get("speaker", "Narrator"),
                    text=node_data["text"],
                    choices=choices,
                    effects=node_data.get("effects", {}),
                    is_end=node_data.get("is_end", False)
                )

    def start(self, dialogue_id: str, start_node: str = "start") -> bool:
        if dialogue_id not in self.dialogues:
            return False
        self.current_dialogue = dialogue_id
        self.current_node = start_node
        self.notices = []
        return True

    def _eval_condition(self, condition: Optional[str]) -> bool:
        if not condition:
            return True
        try:
            p = self.player
            if condition.startswith("mood"):
                op, val = condition[4:].strip().split()
                return self._compare(p.mood, op, int(val))
            if condition.startswith("energy"):
                op, val = condition[6:].strip().split()
                return self._compare(p.energy, op, int(val))
            if condition.startswith("resilience"):
                op, val = condition[10:].strip().split()
                return self._compare(p.resilience, op, int(val))
            if condition.startswith("awareness"):
                op, val = condition[9:].strip().split()
                return self._compare(p.awareness, op, int(val))
            if condition.startswith("relationship."):
                parts = condition.split()
                npc = parts[0].split(".")[1]
                op, val = parts[1], int(parts[2])
                rel = p.relationships.get(npc, 0)
                return self._compare(rel, op, val)
            if condition.startswith("has_technique "):
                tech = condition[14:].strip()
                return tech in p.active_techniques
            if condition.startswith("completed_quest "):
                q = condition[16:].strip()
                return q in p.completed_quests
            if condition.startswith("has_flag "):
                return p.has_flag(condition[9:].strip())
            if condition.startswith("location "):
                return self.world.current_location == condition[9:].strip()
        except Exception:
            return False
        return False

    def _compare(self, a, op, b):
        if op == ">=": return a >= b
        if op == "<=": return a <= b
        if op == ">":  return a > b
        if op == "<":  return a < b
        if op == "==": return a == b
        return False

    def _apply_effects(self, effects: Dict[str, Any]):
        if not effects:
            return
        p = self.player
        for key, value in effects.items():
            if key == "mood":
                p.adjust_mood(value, reason="Dialogue effect")
            elif key == "energy":
                p.adjust_energy(value)
            elif key == "resilience":
                p.adjust_resilience(value)
            elif key == "awareness":
                p.adjust_awareness(value)
            elif key.startswith("relationship."):
                npc = key.split(".")[1]
                current = p.relationships.get(npc, 0)
                p.relationships[npc] = max(-100, min(100, current + value))
            elif key == "add_technique":
                if value not in p.active_techniques:
                    p.active_techniques.append(value)
            elif key == "journal":
                p.journal.append(str(value))
            elif key == "set_flag":
                p.set_flag(str(value))
            elif key == "start_quest" and self.quest_log:
                msg = self.quest_log.start(str(value))
                if msg:
                    self.notices.append(msg)
            elif key == "advance_quest" and self.quest_log:
                self.notices.extend(self.quest_log.advance(str(value)))
            elif key == "complete_quest" and self.quest_log:
                self.notices.extend(self.quest_log.complete(str(value)))

    def get_available_choices(self) -> List[DialogueChoice]:
        if not self.current_dialogue or not self.current_node:
            return []
        node = self.dialogues[self.current_dialogue].get(self.current_node)
        if not node:
            return []
        return [c for c in node.choices if self._eval_condition(c.condition)]

    def _drain_notices(self) -> List[str]:
        notices = list(self.notices)
        self.notices = []
        return notices

    def show_current(self) -> str:
        if not self.current_dialogue or not self.current_node:
            return "No active dialogue."
        node = self.dialogues[self.current_dialogue][self.current_node]
        self._apply_effects(node.effects)

        lines = [f"\n[{node.speaker}]"]
        lines.append(node.text)

        choices = self.get_available_choices()
        if choices:
            lines.append("\nChoices:")
            for i, c in enumerate(choices, 1):
                lines.append(f"  {i}. {c.text}")
        elif node.is_end:
            lines.append("\n(End of conversation)")
            self.current_dialogue = None
            self.current_node = None
        for notice in self._drain_notices():
            lines.append(notice)
        return "\n".join(lines)

    def choose(self, index: int) -> str:
        choices = self.get_available_choices()
        if not choices or index < 1 or index > len(choices):
            return "Invalid choice."
        choice = choices[index - 1]
        self._apply_effects(choice.effects)
        self.current_node = choice.next_node
        return self.show_current()
