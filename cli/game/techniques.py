import json
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent.parent / "data"

# Fallback if techniques.json is missing. Prefer the JSON library.
_FALLBACK = {
    "grounding_5_4_3_2_1": {
        "name": "5-4-3-2-1 Grounding",
        "description": "Name 5 things you see, 4 you can touch, 3 you hear, 2 you smell, 1 you taste.",
        "mood_boost": 8,
        "energy_cost": 5,
        "prompt": "What are 5 things you can see right now?"
    }
}


def load_techniques():
    path = DATA_DIR / "techniques.json"
    if path.exists():
        return json.loads(path.read_text(encoding="utf-8"))
    return dict(_FALLBACK)


TECHNIQUES = load_techniques()


def use_technique(player, technique_id: str) -> str:
    tech = TECHNIQUES.get(technique_id)
    if not tech:
        return "Technique not found. Type 'techniques' to see the list."
    if player.energy < tech["energy_cost"]:
        return "You're too tired right now. Rest first."
    player.adjust_energy(-tech["energy_cost"])
    player.adjust_mood(tech["mood_boost"], reason=f"Used {tech['name']}")
    if technique_id not in player.active_techniques:
        player.active_techniques.append(technique_id)
    note = tech.get("note", "This is an optional practice, not a treatment.")
    return f"You practiced {tech['name']}.\n{tech['prompt']}\n({note})"
