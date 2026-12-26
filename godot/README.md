# Hopeforth Vision — Godot 4

A third-person Hopeforth RPG in Godot 4.3 or newer. Walk the golden-hour town, enter places, talk with the people who live there, practice optional techniques, keep a journal, and save.

**This is not therapy**, diagnosis, or a substitute for professional care.  
If you are in crisis, contact local emergency services or a crisis line (for example **988** in the United States).

## Open the project

1. Install [Godot 4.3+](https://godotengine.org/download).
2. Open Godot and choose **Import**.
3. Select `godot/project.godot` in this repository.
4. Press **Play**.

From a terminal:

```bash
godot --path godot
```

## Play

- Read the disclaimer, enter a name, then **Begin**
- **WASD** or arrow keys to walk the town
- Mouse to look
- **E** near a doorway to enter a place, or near a person to talk
- **T** techniques, **J** journal, **C** crisis resources
- **F5** save, **F9** load, or use the Save and Load buttons

Places: Safe Haven (Alex), Quiet Garden (Mira), Lantern Library (Jun), Community Kitchen (Rowan and Jordan), Riverside Path (Elena), Hill Overlook (Soren), Open Workshop (Kai).

Mood, techniques, dialogue, quests, and journal use the same story JSON as the browser and terminal versions, copied into `godot/data/`. Title art, place backgrounds, and portraits come from the approved Hopeforth artwork package.

## What this game uses

- `CharacterBody3D` player with a third-person spring-arm camera
- Built-in Godot meshes and `StandardMaterial3D` for the town and rooms
- Approved title art, place backgrounds, and character portraits
- Local JSON saves under Godot's `user://` folder

No web export is included. Export from the Godot editor if you need one later.
