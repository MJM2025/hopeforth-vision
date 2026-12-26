# Hopeforth Vision

A supportive, fictional 3D third-person RPG about emotional awareness, coping skills, and gentle self-reflection. It runs in desktop and mobile browsers with WebGL. No download is required.

**This is not therapy**, diagnosis, or a substitute for professional mental health care.  
If you are in crisis, contact local emergency services or a crisis line (for example **988** in the United States).

The playable site is a browser game. Guest saves stay in the visitor’s browser. An online player account uses email, password, and a player name, and can keep saves and daily rewards with that account.

## Play locally

From the repository root:

```bash
npm install
npm start
```

Then open [http://127.0.0.1:4174](http://127.0.0.1:4174).

`npm start` serves the game and the account API. Local accounts are stored in `.data/hopeforth.sqlite`. The live site needs `DATABASE_URL` and `SESSION_SECRET` on the Vercel project.

Enter a name, then walk Hopeforth Town in third person with arrow keys, WASD, or the touch pad. Drag the view, or use **Look**, to turn the camera. Stand near a doorway or a person and press **E** or **Talk**. You can still use buttons or type commands such as `look`, `talk alex`, `go garden`, `use grounding_5_4_3_2_1`, `save`, and `load`.

A journal entry can begin a personal story chapter based on the words in that entry. The chapter asks the player to visit a matching place, talk with the person there, and write one more sentence. A guest journal stays in the browser. An account save can keep journal text with the online account.

Creating an account requires an email, a password, and a player name. After login, a player can claim one daily reward per day. Guest play still works without an account.

The title screen shows the Hopeforth village art. The 3D town and rooms use the approved place paintings as backdrops. Talking with a character shows that person's portrait.

Asset paths are relative, so the same files work at `/` and under `/hopeforth-vision/`.

## Vercel

This repo is ready as a static site. Do not add a framework preset.

| Setting | Value |
| --- | --- |
| Framework Preset | Other |
| Root Directory | `.` (repository root) |
| Build Command | leave empty |
| Output Directory | leave empty / `.` |
| Install Command | default, so `pg` can install |
| Node.js version | 22 or newer |

Vercel should serve `index.html`, `css/`, `js/`, `data/`, and the account routes in `api/`. Set `DATABASE_URL` and `SESSION_SECRET` on the Hopeforth Vercel project before players can create online accounts.

`index.html` loads Vercel Speed Insights from `/_vercel/speed-insights/script.js`. That route is provided by the Vercel deployment. Local serving does not include it. The Next.js `<SpeedInsights />` component is not used, because this site is static HTML.

This repository is the Hopeforth Vision game. The live game domain is [https://www.hopeforth.online](https://www.hopeforth.online). [https://mjrpro.com](https://mjrpro.com) belongs to the separate MJRPro shop. If the `mjrpro` Vercel project is still connected to this repository, `middleware.js` serves the shop on those MJRPro hosts so the address stays on `mjrpro.com`.

## Unity version

A Unity 7.0 beta project is in `unity/`. It is pinned to **7000.0.0b2**. Open that folder in Unity Hub on your computer. See `unity/README.md` for the exact steps. The Unity Editor was not run while those files were prepared, and the scene was not played here.

## Godot version

A third-person Godot 4 RPG lives in `godot/`. Open `godot/project.godot` in Godot 4.3 or newer, then press Play. Walk the town, enter places, talk with the characters, and use techniques, journal, and save. See `godot/README.md`.

## Terminal version

The original Python command-line game is in `cli/`:

```bash
cd cli
python3 main.py
```

Python 3.10+ is enough. The CLI uses only the standard library and writes saves to `cli/saves/`.

## Project layout

```text
index.html          browser game
css/style.css
js/engine.js        game rules ported from the Python version
js/app.js           walking, camera look, touch controls, dialogue, and page UI
js/art.js           title, place, and portrait image paths
js/world3d.js       Hopeforth Town and interior layout
js/view3d.js        Three.js third-person view
js/vendor/          Three.js
js/paths.js         relative asset URLs for subpath hosting
assets/             title, place, and portrait paintings
data/               locations, characters, dialogues, techniques, quests
cli/                original terminal game
godot/              Godot 4 third-person RPG
unity/              Unity 7.0 beta project files
BUILD_GUIDE.md      full local and Vercel guide
```

See `BUILD_GUIDE.md` for commands, content files, save behavior, and deploy notes.
