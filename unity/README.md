# Hopeforth Vision — Unity 2022.3 LTS

A Unity project folder for Hopeforth Vision. It is meant to be opened later on your own computer.

**This is not therapy**, diagnosis, or a substitute for professional mental health care.  
If you are in crisis, contact local emergency services or a crisis line (for example **988** in the United States).

This folder was prepared **without running the Unity Editor**. The scene has not been played in this environment.

## Open the project on your computer

1. Install [Unity Hub](https://unity.com/download).
2. In Unity Hub, install **Unity 2022.3 LTS**. The project is pinned to **2022.3.62f3**. A nearby 2022.3 LTS editor can open it if Hub offers to upgrade or keep the version.
3. Sign in with a Unity ID and activate a Personal or other license if Hub asks.
4. In Hub, choose **Open** → **Add project from disk**.
5. Select the `unity` folder in this repository (the folder that contains `Assets`, `Packages`, and `ProjectSettings`).
6. Open the project. Wait for Package Manager to import `com.unity.ugui` and the built-in modules.
7. In the Project window, open `Assets/Scenes/SafeHaven.unity`.
8. Press **Play**.

If Hub says the editor version is missing, install 2022.3.62f3 or open with another installed 2022.3 LTS editor.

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
│   ├── Scripts/PlayerController.cs
│   ├── Scripts/DialogueManager.cs
│   ├── Scripts/StatsManager.cs
│   ├── Scripts/SaveLoadManager.cs
│   ├── Scripts/FollowCamera.cs
│   ├── Scripts/NpcInteractable.cs
│   ├── Scripts/GameBootstrap.cs
│   ├── Scripts/GameUI.cs
│   ├── Editor/HopeforthSceneBuilder.cs
│   └── Resources/          JsonUtility-friendly story files
├── Packages/manifest.json
├── ProjectSettings/        Unity 2022.3 LTS settings
├── SCENE.md                scene layout
└── CINEMACHINE.md          camera notes
```

The Safe Haven scene uses built-in primitives only: plane, cubes, and capsules. It uses the default material. There are no custom shaders.

Cinemachine is not imported here, because that package cannot be added without the Editor. `FollowCamera` is a built-in third-person orbit camera. See `CINEMACHINE.md` if you want to swap in Cinemachine after you open the project.

## Other versions

The browser game stays at the repository root. The terminal game stays in `cli/`. This Unity folder does not replace either one.
