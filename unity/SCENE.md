# Safe Haven scene

This is a description of `Assets/Scenes/SafeHaven.unity`. The scene was authored as project files. It was **not** played in the Unity Editor in the environment that created these files.

**This is not therapy**, diagnosis, or a substitute for professional care.  
If you are in crisis, contact local emergency services or **988** in the United States.

## Layout

A quiet indoor Safe Haven built from Unity primitives and the URP Lit material in `Assets/Materials/SafeHavenLit.mat`.

| Object | Primitive | Role |
| --- | --- | --- |
| Ground | Plane, scale 3 | Walkable floor |
| Wall North / South / East / West | Cubes | Simple room bounds |
| Bench | Cube | Seat near Alex |
| Player | Capsule + CharacterController | Walkable player |
| Alex | Capsule + collider | One NPC |
| Main Camera | Camera + FollowCamera | Third-person follow |
| Directional Light | Light | Default sun |
| GameSystems | Empty object | Stats, dialogue, save/load, bootstrap, UI |

Player start: `(0, 1, -3)`  
Alex: `(2.2, 1, 2.4)`  
Bench: `(2.2, 0.3, 1.4)`

## Runtime UI

`GameUI` builds a simple overlay when Play starts:

- Disclaimer panel with name field, Begin, Load save, and crisis resources
- HUD for mood, energy, resilience, awareness, relationships, and the starter quest
- Dialogue panel with speaker, line, and branching choice buttons
- Journal panel
- Techniques panel
- Crisis panel with the not-therapy / 988 note

## Camera

Cinemachine is not in this project. `FollowCamera` orbits behind the player in a Cinemachine-like third-person way. See `CINEMACHINE.md`.

## If the scene looks empty

Open Unity on your computer, then use **Hopeforth → Rebuild Safe Haven Scene**. That rebuild uses the same primitives. It still needs to be opened and played on your machine.
