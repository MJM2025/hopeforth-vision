# Hopeforth Vision — Godot 4

A simple third-person scene in Godot 4.3 or newer. The player walks a quiet room and talks with Alex.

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

- **Begin** after reading the disclaimer
- **WASD** or arrow keys to walk
- Mouse to look
- **E** near Alex to talk
- **T** techniques, **J** journal, **C** crisis resources

Mood, techniques, dialogue, and journal use the same story JSON as the browser and terminal versions, copied into `godot/data/`.

## What this scene uses

- `CharacterBody3D` player
- `SpringArm3D` + `Camera3D` third-person camera
- `CapsuleMesh` characters and simple boxes for the room
- Built-in Godot nodes and `StandardMaterial3D` only

No web export is included. Export from the Godot editor if you need one later.
