import json
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent.parent / "data"


def load_json(name: str):
    path = DATA_DIR / f"{name}.json"
    if path.exists():
        return json.loads(path.read_text(encoding="utf-8"))
    return {}


class World:
    def __init__(self):
        self.locations = load_json("locations")
        self.characters = load_json("characters")
        self.current_location = "safe_haven"

    def resolve_location(self, raw: str) -> str:
        needle = (raw or "").strip().lower().replace(" ", "_")
        if needle in self.locations:
            return needle
        for loc_id, loc in self.locations.items():
            aliases = [a.lower().replace(" ", "_") for a in loc.get("aliases", [])]
            name = str(loc.get("name", "")).lower().replace(" ", "_")
            if needle == name or needle in aliases:
                return loc_id
        return needle

    def describe(self) -> str:
        loc = self.locations.get(self.current_location, {})
        lines = [loc.get("description", "You are in an undefined place.")]
        people = self.people_here()
        if people:
            names = ", ".join(p["name"] for p in people)
            lines.append(f"People here: {names}.")
        exits = loc.get("exits") or []
        if exits:
            labels = []
            for exit_id in exits:
                exit_loc = self.locations.get(exit_id, {})
                labels.append(exit_loc.get("name", exit_id))
            lines.append("Paths: " + ", ".join(labels) + ".")
        return "\n".join(lines)

    def people_here(self):
        present = []
        for char_id, char in self.characters.items():
            if char.get("location") == self.current_location:
                present.append({"id": char_id, **char})
        return present

    def find_character(self, raw: str):
        needle = (raw or "").strip().lower()
        if needle in self.characters:
            return needle, self.characters[needle]
        for char_id, char in self.characters.items():
            names = [char_id, str(char.get("name", "")).lower()]
            names.extend(a.lower() for a in char.get("aliases", []))
            if needle in names:
                return char_id, char
        return None, None

    def move_to(self, location_id: str) -> str:
        resolved = self.resolve_location(location_id)
        if resolved not in self.locations:
            return "You can't go there right now."
        current = self.locations.get(self.current_location, {})
        exits = current.get("exits")
        if exits and resolved != self.current_location and resolved not in exits:
            return "That path isn't open from here. Try one of the listed paths."
        self.current_location = resolved
        return self.describe()

    def to_dict(self):
        return {"current_location": self.current_location}

    def load_state(self, data):
        loc = (data or {}).get("current_location")
        if loc in self.locations:
            self.current_location = loc
