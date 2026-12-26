# Hopeforth Vision — Build Guide

This guide is copy-pasteable. It covers the browser game that Vercel can host, plus the original terminal version.

**Important disclaimer**  
This is **not therapy**, diagnosis, or a substitute for professional mental health care.  
If you are in crisis, contact local emergency services or a crisis line (for example **988** in the United States).

---

## 1. What you are building

Hopeforth Vision is a supportive, fictional 3D third-person RPG about emotional awareness, coping skills, and gentle self-reflection. It runs in desktop and mobile browsers. No download is required.

The live site is a **static browser game**:

- Enter a name
- Walk Hopeforth Town in third person and enter seven locations
- Talk with eight characters
- Choose dialogue options
- Practice optional techniques
- Keep a journal
- Follow quests
- Save and load in the browser (`localStorage`)

The same story content also runs as a Python terminal game in `cli/`.

The browser game needs **no compile step**. Online accounts need Node, the `pg` package, and a database on the live site.

---

## 2. Requirements

| Item | Browser site | Terminal game |
| --- | --- | --- |
| Runtime | Any modern browser | Python 3.10+ |
| Packages | None | Standard library only |
| Local server | Yes, because the page loads JSON with `fetch` | No |
| Network | Not required after the files are served | Not required |

Check Python if you want the terminal game or a local static server:

```bash
python3 --version
```

On Windows, `python` may be the command instead of `python3`.

---

## 3. Project layout

Run site commands from the repository root, the folder that contains `index.html`.

```text
.
├── index.html              # browser game
├── BUILD_GUIDE.md          # this guide
├── README.md
├── vercel.json
├── middleware.js           # serve the shop on MJRPro hosts
├── package.json            # optional local serve script only
├── css/style.css
├── js/
│   ├── engine.js           # player, world, dialogue, quests, saves
│   ├── app.js              # walking, camera look, touch, dialogue, buttons
│   ├── art.js              # title, place, and portrait image paths
│   ├── world3d.js          # town and interior layout
│   ├── view3d.js           # Three.js third-person view
│   ├── vendor/             # Three.js
│   └── paths.js            # relative URLs for /hopeforth-vision/
├── assets/                 # title, place, and portrait paintings
├── data/
│   ├── locations.json
│   ├── characters.json
│   ├── dialogues.json
│   ├── techniques.json
│   └── quests.json
└── cli/                    # original Python game
    ├── main.py
    ├── game/
    └── data/
```

Browser saves are **not** files in the repo. They live in the visitor’s browser under the key `hopeforth-vision-saves`.

---

## 4. Get the files

```bash
git clone https://github.com/MJM2025/hopeforth-vision.git
cd hopeforth-vision
```

If the browser game is not on `main` yet, check out the pull-request branch that added it.

Confirm the layout:

```bash
ls index.html css js data
ls data
```

You should see the five JSON files listed above.

---

## 5. Run the browser game locally

Do **not** open `index.html` as a `file://` URL. The game loads `data/*.json` with `fetch`, which needs HTTP.

From the repository root:

```bash
npm install
npm start
```

Open [http://127.0.0.1:4174](http://127.0.0.1:4174).

Optional equivalent:

```bash
npm start
```

`npm start` runs `server.mjs`, which serves the game and `/api` account routes. Local accounts use `.data/hopeforth.sqlite`.

Stop the server with `Ctrl+C`.

---

## 6. First browser session

1. Read the disclaimer at the top of the page.
2. Enter a name, or leave the field empty to play as `Traveler`.
3. If this browser already has saves, choose one or start a new game.
4. Click **Begin**.
5. You arrive in **Hopeforth Town**. The starter quest **Finding Solid Ground** begins.

Walk with the arrow keys, WASD, or the on-screen pad. Drag the view, or use **Look**, to turn the camera. Stand at a doorway and press **E** or **Talk** to enter. Inside, stand near a person and press **E** or **Talk**.

A short play path:

```text
walk to Safe Haven, press E
walk up to Alex, press E
1
walk to the door, press E
walk to Quiet Garden and enter
walk to Mira, press E
1
save
```

You can do the same things with buttons and commands:

- Path buttons enter a place
- **Talk: Alex** starts a conversation
- Numbered choice buttons answer dialogue
- **Techniques** → **Practice**
- **Journal**, **Save**, **Load**, **Crisis**

Quit is not required. Close the tab whenever you want. Use **Crisis** if you need real-world resources.

---

## 7. Commands

The command box accepts the same commands as the terminal game. Commands are case-insensitive.

| Command | What it does |
| --- | --- |
| `look` | Describe the current location, people, and paths. In the 3D view, drag or use Look to turn the camera |
| `people` | List people here |
| `status` | Show name, mood, energy, resilience, awareness, relationships |
| `journal` | Show recent journal lines and offer a new entry |
| `techniques` | List technique ids |
| `use <id>` | Practice a technique, for example `use grounding_5_4_3_2_1` |
| `rest` | Recover energy and raise mood a little |
| `hard moment` | Notice a difficult feeling; mood may dip |
| `talk <name>` | Start a conversation, for example `talk alex` |
| `1` / `2` / `3` … | Choose a dialogue option |
| `quest` or `quests` | Show active and completed quests |
| `go <location>` | Enter a place, for example `go garden` |
| `go town` | Step back onto the town path |
| `save` | Save in this browser |
| `load` | Load a browser save |
| `saves` | List browser saves |
| `crisis` | Show crisis resources |
| `help` | Show the command list and disclaimer |

Notes:

- `talk` only works if that character is in your current location.
- Dialogue choices appear only when their conditions are true.
- `use grounding` is not enough. Use the full id from Techniques.
- After a conversation ends, world commands work again.

---

## 8. World map

You start in `safe_haven`. Movement only follows listed paths.

| Id | Name | Paths | Who is here |
| --- | --- | --- | --- |
| `safe_haven` | Safe Haven | Quiet Garden, Lantern Library, Community Kitchen | Alex |
| `garden` | Quiet Garden | Safe Haven, Riverside Path, Hill Overlook | Mira |
| `library` | Lantern Library | Safe Haven, Open Workshop | Jun |
| `community_kitchen` | Community Kitchen | Safe Haven, Open Workshop | Rowan, Jordan |
| `riverside` | Riverside Path | Quiet Garden, Hill Overlook | Elena |
| `overlook` | Hill Overlook | Quiet Garden, Riverside Path | Soren |
| `workshop` | Open Workshop | Lantern Library, Community Kitchen | Kai |

Useful `go` aliases include `haven`, `home`, `garden`, `kitchen`, `river`, `hill`, `shop`, and `books`.

---

## 9. Characters and conversations

Each character has a first conversation and a later check-in. The later tree opens when relationship is at least **12**, or when that character’s `later_flag` is set.

| Talk command | First dialogue id | Theme |
| --- | --- | --- |
| `talk alex` | `alex_first_meeting` | Arrival, sitting together, grounding |
| `talk mira` | `mira_anxiety` | Anxiety and noticing the garden |
| `talk rowan` | `rowan_boundaries` | Naming a clear no |
| `talk soren` | `soren_self_compassion` | Kindness without pretending |
| `talk jun` | `jun_inner_critic` | Noticing a harsh inner voice |
| `talk elena` | `elena_grief` | Making room for grief |
| `talk kai` | `kai_pacing` | Rest and pacing |
| `talk jordan` | `jordan_boundaries` | Overextending and small boundaries |

Later dialogue ids: `alex_check_in`, `mira_later`, `rowan_later`, `soren_later`, `jun_later`, `elena_later`, `kai_later`, `jordan_later`.

---

## 10. Techniques

These are optional reflection practices, not treatments. Each one spends energy and can raise mood. If energy is too low, rest first.

| Id | Name |
| --- | --- |
| `grounding_5_4_3_2_1` | 5-4-3-2-1 Grounding |
| `thought_record` | Thought Record (CBT-style) |
| `breathing_box` | Box Breathing |
| `self_compassion` | Self-Compassion Break |
| `name_the_feeling` | Name the Feeling |
| `leaves_on_a_stream` | Leaves on a Stream |
| `body_scan` | Gentle Body Scan |
| `values_pause` | Values Pause |
| `paced_breathing` | Paced Breathing |

The prompt text is shown for you to consider. The game does not require a typed answer to that prompt.

---

## 11. Quests

**Finding Solid Ground** (`first_steps`) starts automatically:

1. Arrive at Safe Haven
2. Practice `grounding_5_4_3_2_1`
3. Write one journal sentence

A later journal entry can also start a personal story chapter. The chapter quotes a short excerpt of that entry, then asks the player to visit the matching place, talk with the person there, and write one more sentence. If an entry looks like a crisis, the game shows crisis resources and does not turn that entry into a quest. Journal text is not sent to a server.

Other quests start from conversation:

| Quest id | Title | How it begins |
| --- | --- | --- |
| `garden_presence` | A Bench in the Garden | Talk with Mira |
| `clear_no` | A Clear No | Talk with Rowan |
| `kinder_voice` | A Kinder Voice | Talk with Soren |
| `meet_the_critic` | Meet the Inner Critic | Talk with Jun |
| `remembering_well` | Remembering Well | Talk with Elena |
| `enough_for_today` | Enough for Today | Talk with Jordan |
| `rest_without_guilt` | Rest Without a Trial | Talk with Kai |

---

## 12. Player stats

A new game starts with:

| Stat | Start | Range |
| --- | --- | --- |
| Mood | 50 | 0–100 |
| Energy | 70 | 0–100 |
| Resilience | 40 | 0–100 |
| Awareness | 30 | 0–100 |

Mood changes from techniques, rest, `hard moment`, dialogue, and quest rewards are also written into the journal.

---

## 13. Browser saves

Guest saves stay in the current browser under `hopeforth-vision-saves`. An online account requires an email, a password of at least 8 characters, and a player name. Logged-in saves and daily rewards are stored with that account. The daily reward day is counted in UTC.

| Action | Result |
| --- | --- |
| Save, keep `autosave` | Writes the `autosave` slot |
| Save with another name | Writes that slot |
| Load | Restores stats, journal, techniques, flags, location, and quests |
| Start screen load list | Same restore, before play begins |

A save payload looks like this:

```json
{
  "name": "Traveler",
  "mood": 74,
  "energy": 90,
  "resilience": 48,
  "awareness": 48,
  "relationships": { "alex": 14, "mira": 5 },
  "journal": ["feeling okay today"],
  "completed_quests": ["first_steps", "garden_presence"],
  "active_techniques": ["grounding_5_4_3_2_1"],
  "flags": ["met_alex", "met_mira"],
  "visited": ["safe_haven", "garden"],
  "current_location": "garden",
  "quests": { "active": {} },
  "storyChapter": 1,
  "storyQuests": {}
}
```

To clear saves, use the browser’s site-data tools for this origin, or run this in the page console:

```js
localStorage.removeItem("hopeforth-vision-saves")
```

Private windows lose saves when the window closes, depending on the browser.

---

## 14. Content files

Edit JSON in `data/`. Keep valid JSON: double quotes, no trailing commas, UTF-8.

The terminal game in `cli/data/` has its own copy of the same files. If you change story content, update both copies or copy `data/` into `cli/data/`.

### `data/locations.json`

Each location has `name`, `description`, `aliases`, `exits`, and `characters`. If you add a room, add it to a neighbor’s `exits` as well.

### `data/characters.json`

Each character has `name`, `description`, `location`, `dialogue`, `later_dialogue`, `later_relationship`, `later_flag`, and `aliases`.

`js/engine.js` also has a `DIALOGUE_MAP` for first meetings. If you add a character, add both the JSON entry and a map line. The terminal game has the same map in `cli/main.py`.

### `data/dialogues.json`

Top-level keys are dialogue ids. Each dialogue is a map of node ids. Every tree needs a `start` node.

Supported conditions include:

```text
mood >= 55
mood <= 45
relationship.alex >= 12
has_technique grounding_5_4_3_2_1
completed_quest first_steps
has_flag met_alex
location garden
```

Supported effects include `mood`, `energy`, `resilience`, `awareness`, `relationship.<id>`, `add_technique`, `journal`, `set_flag`, `start_quest`, `advance_quest`, and `complete_quest`.

### `data/techniques.json`

Each technique needs `name`, `description`, `mood_boost`, `energy_cost`, and `prompt`. `note` is optional.

### `data/quests.json`

Each quest has `title`, `description`, `auto_start`, `steps`, and `rewards`. A step can include `advance_on`, for example `{ "action": "talk", "target": "mira" }`.

After editing content, reload the local page.

---

## 15. Terminal game

```bash
cd cli
python3 -m py_compile main.py game/player.py game/world.py game/dialogue.py game/techniques.py game/quest.py game/save.py
python3 main.py
```

CLI saves are JSON files in `cli/saves/`. They are separate from browser saves.

A piped smoke test:

```bash
cd cli
printf '%s\n' \
  'Tester' 'help' 'look' 'techniques' 'use grounding_5_4_3_2_1' \
  'journal' 'feeling okay today' 'talk alex' '1' '1' \
  'go garden' 'talk mira' '1' 'save' 'autosave.json' 'quit' \
  | python3 main.py
```

---

## 16. Vercel settings

The game pages stay static. Account routes in `api/` run as Vercel serverless functions.

| Setting | Value |
| --- | --- |
| Framework Preset | Other |
| Root Directory | repository root (`.`) |
| Build Command | empty |
| Output Directory | empty, or `.` |
| Install Command | default |
| Environment variables | `DATABASE_URL` and `SESSION_SECRET` |

`vercel.json` turns on clean URLs. `index.html` is the entry page. The Hopeforth game belongs on `hopeforth.online`. `mjrpro.com` is a separate MJRPro shop. If the `mjrpro` Vercel project is still linked to this repository, `middleware.js` serves the shop on those hosts so `mjrpro.com` stays on the shop.

Speed Insights is the HTML snippet in `index.html`, not the Next.js component. After deploy, Vercel serves `/_vercel/speed-insights/script.js` and collects visits at `/_vercel/speed-insights/vitals`. Leave the install and build commands empty.

Do not set the root directory to `cli/`. That folder is the terminal game, not the website.

This guide does not deploy the site. After the pull request is merged, connect the GitHub repo in Vercel and use the settings above.

---

## 17. Checks

JSON check:

```bash
python3 -c "import json, pathlib; [json.loads(p.read_text()) for p in pathlib.Path('data').glob('*.json')]; print('JSON OK')"
```

Local page check, with the static server running:

```bash
curl -I http://127.0.0.1:4173/
curl -I http://127.0.0.1:4173/data/dialogues.json
curl -I http://127.0.0.1:4173/js/engine.js
```

Each should return HTTP 200.

Then open the page and confirm:

- The disclaimer and 988 / emergency-services note are visible
- A new name can begin a game
- `talk alex` shows choices
- Save and load restore the same location and stats

---

## 18. Troubleshooting

| Problem | What to do |
| --- | --- |
| Blank page or “could not load story files” | Serve the repo over HTTP. Do not open `index.html` as a file. |
| `python3: command not found` | Install Python 3.10+, or use any other static server on port 4173 |
| JSON error on startup | A file in `data/` is invalid JSON |
| Technique not found | Use the full id, such as `grounding_5_4_3_2_1` |
| No conversation available | Use **People** or `people`. If they are elsewhere, move first |
| Path is not open | Use a listed path button or `look` |
| Save not found | Saves belong to this browser origin. `127.0.0.1` and `localhost` are different origins |
| Vercel shows the README instead of the game | Root Directory must be the repo root, and `index.html` must be present |
| Vercel tries to run Python | Framework Preset should be Other, with an empty Build Command |

---

## 19. Safety rules

- Keep the page disclaimer, Crisis button, `help` text, and `crisis` command.
- This game is fictional. It is not therapy, diagnosis, or crisis care.
- Techniques are optional practices, not treatments.
- Do not add self-harm methods, diagnostic labels presented as fact, or instructions that replace professional care.
- If a player is in crisis, point them to local emergency services or a crisis line (988 in the US).
- Keep the tone warm, non-judgmental, and non-clinical.

---

## 20. Quick start card

```bash
npm install
npm start
```

Open [http://127.0.0.1:4174](http://127.0.0.1:4174), enter a name, then: walk to Safe Haven → Talk with Alex → Quiet Garden → Save.

Vercel: Framework **Other**, root **repository root**, empty build command, empty output directory.
