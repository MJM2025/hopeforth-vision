# Hopeforth Vision — Unity 7.0 beta

A Unity project folder for Hopeforth Vision. It is meant to be opened on your own computer with the Unity 7.0 beta editor.

**This is not therapy**, diagnosis, or a substitute for professional mental health care.  
If you are in crisis, contact local emergency services or a crisis line (for example **988** in the United States).

This folder was prepared **without running the Unity Editor**. The scene has not been played in this environment.

Unity 7.0 beta is a preview editor. Back up the project before you open it. The project is pinned to **7000.0.0b2**.

## Open the project on your computer

1. Install [Unity Hub](https://unity.com/download).
2. In Unity Hub, open **Installs** and install **Unity 7000.0.0b2** from the beta releases. Hub can also install it from `unityhub://7000.0.0b2/60b2a45256de`.
3. Sign in with a Unity ID and activate a Personal or other license if Hub asks.
4. In Hub, choose **Add** → **Add project from disk**.
5. Select the `unity` folder in this repository (the folder that contains `Assets`, `Packages`, and `ProjectSettings`).
6. Open the project. On the first open, the editor installs the Universal Render Pipeline package that matches this Unity 7 beta, then reloads scripts.
7. Wait for Package Manager to finish. If the Scene view stays black, use **Hopeforth → Set Up Unity 7 Rendering**.
8. In the Project window, open `Assets/Scenes/SafeHaven.unity`.
9. Press **Play**.

If Hub says the editor version is missing, install 7000.0.0b2. A later 7000.0 beta can open the project if Hub offers to upgrade it.

Unity 7 no longer includes the Built-In Render Pipeline. This project uses URP, a URP Lit material, and the legacy Input Manager so the existing keyboard and mouse controls keep working.

If the Hierarchy looks incomplete after import, use the menu **Hopeforth → Rebuild Safe Haven Scene**, then open `SafeHaven` again. That menu rebuilds primitives. It does not claim a play session.

## Play

- Read the disclaimer, enter a name or keep `Traveler`, then **Begin**
- **WASD** or arrow keys to walk
- Mouse to look after play begins
- **E** near Alex to talk
- Numbered dialogue buttons to choose a branch
- **T** or **Techniques** for optional practices
- **J** or **Journal** to read or write a line
- **Save** / **Load** use JsonUtility files in Unity’s persistent data folder
- **C** shows crisis resources
- **Esc** closes menus and frees the cursor

Mood, energy, resilience, awareness, techniques, branching dialogue, journal, and relationships use the same story content as the browser and terminal versions.

## What is in this folder

```text
unity/
├── Assets/
│   ├── Scenes/SafeHaven.unity
│   ├── Materials/SafeHavenLit.mat
│   ├── Settings/              URP pipeline and renderer assets
│   ├── Scripts/PlayerController.cs
│   ├── Scripts/DialogueManager.cs
│   ├── Scripts/StatsManager.cs
│   ├── Scripts/SaveLoadManager.cs
│   ├── Scripts/FollowCamera.cs
│   ├── Scripts/NpcInteractable.cs
│   ├── Scripts/GameBootstrap.cs
│   ├── Scripts/GameUI.cs
│   ├── Scripts/HopeforthUrpMaterials.cs
│   ├── Editor/HopeforthSceneBuilder.cs
│   ├── Editor/HopeforthUnity7Setup.cs
│   └── Resources/          JsonUtility-friendly story files
├── Packages/manifest.json
├── ProjectSettings/        Unity 7000.0.0b2 settings
├── SCENE.md                scene layout
└── CINEMACHINE.md          camera notes
```

The Safe Haven scene uses primitives only: plane, cubes, and capsules. They use the URP Lit material in `Assets/Materials/SafeHavenLit.mat`. There are no custom shaders.

Cinemachine is not imported here, because that package cannot be added without the Editor. `FollowCamera` is a third-person orbit camera. See `CINEMACHINE.md` if you want to swap in Cinemachine after you open the project.

## Other versions

The browser game stays at the repository root. The terminal game stays in `cli/`. This Unity folder does not replace either one.
