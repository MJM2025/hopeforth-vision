# Hopeforth Vision

A supportive, fictional text RPG about emotional awareness, coping skills, and gentle self-reflection.

**This is not therapy**, diagnosis, or a substitute for professional mental health care.  
If you are in crisis, contact local emergency services or a crisis line (for example **988** in the United States).

The playable site is a static browser game. There is no server, database, or build step. Saves stay in the visitor’s browser.

## Play locally

From the repository root:

```bash
python3 -m http.server 4173
```

Then open [http://127.0.0.1:4173](http://127.0.0.1:4173).

You can also run `npm start` if Node is installed; that script only starts the same static server.

Enter a name, then use the buttons or type commands such as `look`, `talk alex`, `go garden`, `use grounding_5_4_3_2_1`, `save`, and `load`.

## Vercel

This repo is ready as a static site. Do not add a framework preset.

| Setting | Value |
| --- | --- |
| Framework Preset | Other |
| Root Directory | `.` (repository root) |
| Build Command | leave empty |
| Output Directory | leave empty / `.` |
| Install Command | leave empty |
| Node.js version | not required |

Vercel should serve `index.html`, `css/`, `js/`, and `data/` as static files.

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
js/app.js           page UI
data/               locations, characters, dialogues, techniques, quests
cli/                original terminal game
BUILD_GUIDE.md      full local and Vercel guide
```

See `BUILD_GUIDE.md` for commands, content files, save behavior, and deploy notes.
