from game.player import Player
from game.world import World
from game.dialogue import DialogueEngine
from game.techniques import use_technique, TECHNIQUES
from game.quest import QuestLog
from game.save import save_game, load_game, list_saves

# First-meeting dialogue ids. Later arcs still come from character data.
dialogue_map = {
    "alex": "alex_first_meeting",
    "jordan": "jordan_boundaries",
    "mira": "mira_anxiety",
    "rowan": "rowan_boundaries",
    "soren": "soren_self_compassion",
    "jun": "jun_inner_critic",
    "elena": "elena_grief",
    "kai": "kai_pacing",
}

DISCLAIMER = """============================================================
  MENTAL HEALTH RPG
  A supportive, fictional journey
  This is not therapy, diagnosis, or a substitute for professional care.
  If you are in crisis, contact local emergency services
  or a crisis line (e.g. 988 in the US).
============================================================"""

HELP_TEXT = """
Commands:
  look              – Look around
  people            – See who is here
  status            – Show detailed status
  journal           – Read / write in journal
  techniques        – List available techniques
  use <id>          – Practice a technique
  rest              – Rest and recover energy
  hard moment       – Notice a difficult feeling (mood may dip)
  talk <name>       – Start conversation (e.g. talk alex, talk mira)
  1 / 2 / 3 ...     – Choose a dialogue option
  quest / quests    – Check quest progress
  go <location>     – Move (e.g. go garden)
  save              – Save the game
  load              – Load a save
  saves             – List save files
  crisis            – Show crisis resources
  help              – Show this help
  quit              – Exit the game

This game is not therapy. If you are in crisis, contact local emergency
services or a crisis line (e.g. 988 in the US).
"""


def print_crisis():
    print("\nIf you are in crisis, this game cannot help in an emergency.")
    print("Contact local emergency services or a crisis line (e.g. 988 in the US).")
    print("This project is fictional and is not therapy.\n")


def apply_notices(notices):
    for notice in notices:
        print(notice)


def apply_resume(player, world, quests):
    """Restore location and quests stored beside the player in a save file."""
    resume = getattr(player, "_resume_state", None) or {}
    location = resume.get("current_location")
    if location:
        world.load_state({"current_location": location})
    if "quests" in resume:
        quests.load_state(resume.get("quests") or {})
    return world, quests


def bind_session(player, world=None, quests=None):
    world = world or World()
    quests = QuestLog(player) if quests is None else quests
    quests.player = player
    world, quests = apply_resume(player, world, quests)
    dialogue = DialogueEngine(player, world, quests)
    return player, world, quests, dialogue


def main():
    print(DISCLAIMER)

    name = input("\nWhat is your name, traveler? ").strip() or "Traveler"
    player = Player(name=name)

    saves = list_saves()
    if saves:
        print(f"\nFound saves: {', '.join(saves)}")
        load_choice = input("Load a save? (enter filename or press Enter to start new): ").strip()
        if load_choice:
            loaded = load_game(load_choice)
            if loaded:
                player = loaded
                print(f"Loaded save for {player.name}.")
            else:
                print("Save not found. Starting new game.")

    world = World()
    player, world, quests, dialogue = bind_session(player, world)

    player.mark_visited(world.current_location)
    apply_notices(quests.note_action("visit", world.current_location))

    print(f"\nWelcome, {player.name}.")
    print(world.describe())
    print("\nType 'help' for commands. Type 'crisis' for support resources.\n")

    while True:
        print("\n" + player.status())
        cmd = input("> ").strip().lower()

        if cmd in ("quit", "exit", "q"):
            print("Take care of yourself. You can return anytime.")
            print("If you are in crisis, contact local emergency services or 988 (US).")
            break

        elif cmd == "help":
            print(HELP_TEXT)

        elif cmd == "crisis":
            print_crisis()

        elif cmd == "look":
            print(world.describe())

        elif cmd == "people":
            people = world.people_here()
            if not people:
                print("No one else is here right now.")
            else:
                print("\nPeople here:")
                for person in people:
                    print(f"  • {person['name']} — {person.get('description', '')}")

        elif cmd == "status":
            print(player.status())

        elif cmd == "journal":
            if player.journal:
                print("\n--- Recent Journal ---")
                for entry in player.journal[-8:]:
                    print("•", entry)
            else:
                print("Your journal is empty.")
            entry = input("\nAdd a journal entry (or press Enter to skip): ").strip()
            if entry:
                player.journal.append(entry)
                player.adjust_awareness(2)
                print("Written.")
                apply_notices(quests.note_action("journal"))

        elif cmd == "techniques":
            print("\nAvailable techniques (optional practices, not treatments):")
            for tid, t in TECHNIQUES.items():
                known = "✓" if tid in player.active_techniques else " "
                print(f"  [{known}] {tid}: {t['name']} – {t['description']}")

        elif cmd.startswith("use "):
            tech_id = cmd[4:].strip()
            print(use_technique(player, tech_id))
            if tech_id in TECHNIQUES:
                apply_notices(quests.note_action("technique", tech_id))

        elif cmd == "rest":
            player.adjust_energy(25)
            player.adjust_mood(5, "Rested")
            print("You rest. Energy recovers a little. Rest is allowed.")

        elif cmd == "hard moment":
            player.adjust_mood(-8, "A hard moment")
            print("A heavy feeling passes through. It is okay to notice it.")
            print("You can rest, use a technique, talk with someone, or type 'crisis' if you need real-world help.")

        elif cmd.startswith("talk "):
            raw_name = cmd[5:].strip()
            char_id, char = world.find_character(raw_name)
            if not char:
                print(f"No conversation available with '{raw_name}' right now.")
                continue
            if char.get("location") != world.current_location:
                place = world.locations.get(char.get("location"), {}).get("name", "somewhere else")
                print(f"{char.get('name', raw_name)} isn't here. You might find them at {place}.")
                continue
            dialogue_id = dialogue_map.get(char_id) or char.get("dialogue")
            later = char.get("later_dialogue")
            threshold = int(char.get("later_relationship", 12))
            flag = char.get("later_flag")
            rel = player.relationships.get(char_id, 0)
            if later and (rel >= threshold or (flag and player.has_flag(flag))):
                dialogue_id = later
            if dialogue_id and dialogue.start(dialogue_id):
                print(dialogue.show_current())
                apply_notices(quests.note_action("talk", char_id))
            else:
                print(f"No conversation available with '{raw_name}' right now.")

        elif cmd.isdigit() and dialogue.current_dialogue:
            print(dialogue.choose(int(cmd)))

        elif cmd in ("quest", "quests"):
            print(quests.summary())

        elif cmd.startswith("go "):
            loc = cmd[3:].strip()
            result = world.move_to(loc)
            print(result)
            if world.resolve_location(loc) == world.current_location:
                player.mark_visited(world.current_location)
                apply_notices(quests.note_action("visit", world.current_location))

        elif cmd == "save":
            filename = input("Save filename (or Enter for autosave.json): ").strip() or "autosave.json"
            if not filename.endswith(".json"):
                filename += ".json"
            print(save_game(player, filename, world=world, quests=quests))

        elif cmd == "load":
            saves = list_saves()
            if not saves:
                print("No saves found.")
            else:
                print("Saves:", ", ".join(saves))
                filename = input("Load which save? ").strip()
                loaded = load_game(filename)
                if loaded:
                    player = loaded
                    dialogue.player = player
                    world = World()
                    player, world, quests, dialogue = bind_session(player, world)
                    print(f"Loaded {player.name}.")
                    print(world.describe())
                else:
                    print("Save not found.")

        elif cmd == "saves":
            saves = list_saves()
            if saves:
                print("Saves:", ", ".join(saves))
            else:
                print("No saves found.")

        else:
            print("Unknown command. Type 'help'.")


if __name__ == "__main__":
    main()
