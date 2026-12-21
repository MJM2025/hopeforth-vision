import json
from dataclasses import asdict, fields
from pathlib import Path
from typing import Any, Dict, List, Optional

from game.player import Player

# Keep saves next to the project even if the game is launched from another folder.
SAVE_DIR = Path(__file__).resolve().parent.parent / "saves"
SAVE_DIR.mkdir(exist_ok=True)

PLAYER_FIELDS = {item.name for item in fields(Player)}


def _safe_filename(filename: str) -> str:
    name = Path(filename or "autosave.json").name
    if not name.endswith(".json"):
        name += ".json"
    return name or "autosave.json"


def save_game(player, filename: str = "autosave.json", world=None, quests=None) -> str:
    """Write player state, plus location and quests when those objects are provided."""
    SAVE_DIR.mkdir(exist_ok=True)
    filename = _safe_filename(filename)
    payload: Dict[str, Any] = asdict(player)
    # Extra resume data lives beside player fields so older loaders can still read stats.
    if world is not None:
        payload["current_location"] = getattr(world, "current_location", "safe_haven")
    if quests is not None:
        payload["quests"] = quests.to_dict() if hasattr(quests, "to_dict") else quests
    path = SAVE_DIR / filename
    path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    return f"Saved to {filename}."


def load_game(filename: str = "autosave.json") -> Optional[Player]:
    """Return a Player, ignoring unknown keys. Extra resume data is kept on the player."""
    SAVE_DIR.mkdir(exist_ok=True)
    filename = _safe_filename(filename)
    path = SAVE_DIR / filename
    if not path.exists():
        return None
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None
    if not isinstance(data, dict):
        return None

    # Support both a flat player dump and a nested {"player": ..., "world": ...} snapshot.
    raw_player = data.get("player") if isinstance(data.get("player"), dict) else data
    player_data = {key: value for key, value in raw_player.items() if key in PLAYER_FIELDS}
    if "name" not in player_data or not player_data.get("name"):
        player_data["name"] = "Traveler"
    try:
        player = Player(**player_data)
    except TypeError:
        return None

    resume: Dict[str, Any] = {}
    if "current_location" in data:
        resume["current_location"] = data["current_location"]
    elif isinstance(data.get("world"), dict):
        resume["current_location"] = data["world"].get("current_location")
    if "quests" in data:
        resume["quests"] = data["quests"]
    player._resume_state = resume
    return player


def list_saves() -> List[str]:
    SAVE_DIR.mkdir(exist_ok=True)
    return sorted(path.name for path in SAVE_DIR.glob("*.json"))
