from dataclasses import dataclass, field
from typing import Dict, List, Any


@dataclass
class Player:
    name: str
    mood: int = 50          # 0-100
    energy: int = 70
    resilience: int = 40
    awareness: int = 30
    relationships: Dict[str, int] = field(default_factory=dict)
    journal: List[str] = field(default_factory=list)
    completed_quests: List[str] = field(default_factory=list)
    active_techniques: List[str] = field(default_factory=list)
    flags: List[str] = field(default_factory=list)
    visited: List[str] = field(default_factory=list)

    def adjust_mood(self, amount: int, reason: str = ""):
        old = self.mood
        self.mood = max(0, min(100, self.mood + amount))
        if reason:
            self.journal.append(f"Mood {old} → {self.mood}: {reason}")

    def adjust_energy(self, amount: int):
        self.energy = max(0, min(100, self.energy + amount))

    def adjust_resilience(self, amount: int):
        self.resilience = max(0, min(100, self.resilience + amount))

    def adjust_awareness(self, amount: int):
        self.awareness = max(0, min(100, self.awareness + amount))

    def set_flag(self, flag: str):
        if flag and flag not in self.flags:
            self.flags.append(flag)

    def has_flag(self, flag: str) -> bool:
        return flag in self.flags

    def mark_visited(self, location_id: str):
        if location_id and location_id not in self.visited:
            self.visited.append(location_id)

    def status(self) -> str:
        rels = ", ".join(f"{k}:{v}" for k, v in self.relationships.items()) or "none"
        return (f"{self.name} | Mood: {self.mood}/100 | Energy: {self.energy}/100 | "
                f"Resilience: {self.resilience}/100 | Awareness: {self.awareness}/100\n"
                f"Relationships: {rels}")

    def to_dict(self) -> Dict[str, Any]:
        return {
            "name": self.name,
            "mood": self.mood,
            "energy": self.energy,
            "resilience": self.resilience,
            "awareness": self.awareness,
            "relationships": dict(self.relationships),
            "journal": list(self.journal),
            "completed_quests": list(self.completed_quests),
            "active_techniques": list(self.active_techniques),
            "flags": list(self.flags),
            "visited": list(self.visited),
        }

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "Player":
        player = cls(name=data.get("name") or "Traveler")
        player.mood = int(data.get("mood", 50))
        player.energy = int(data.get("energy", 70))
        player.resilience = int(data.get("resilience", 40))
        player.awareness = int(data.get("awareness", 30))
        player.relationships = dict(data.get("relationships") or {})
        player.journal = list(data.get("journal") or [])
        player.completed_quests = list(data.get("completed_quests") or [])
        player.active_techniques = list(data.get("active_techniques") or [])
        player.flags = list(data.get("flags") or [])
        player.visited = list(data.get("visited") or [])
        return player
