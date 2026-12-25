# Hopeforth

A supportive, fictional town about emotional awareness, coping skills, and gentle self-reflection. The public name is Hopeforth. Older notes may still say Hopeforth Vision.

**This is not therapy**, diagnosis, or a substitute for professional mental health care.  
If you are in crisis, contact local emergency services or a crisis line (for example **988** in the United States).

The playable site is a browser game. Guest saves stay in the visitor’s browser. An online player account uses email, password, and a player name, and can keep saves and daily rewards with that account. The start screen can also continue with Google, Facebook, Epic Games, Apple, or Discord once those sign-ins are connected on the Hopeforth Vercel project.

## Play locally

From the repository root:

```bash
npm install
npm start
```

Then open [http://127.0.0.1:4174](http://127.0.0.1:4174).

`npm start` serves the game and the account API. Local accounts are stored in `.data/hopeforth.sqlite`. The live site needs `DATABASE_URL` and `SESSION_SECRET` on the Vercel project.

The logo, colors, and voice are on [brand.html](brand.html). A walkable 3D concept of the town is on [town.html](town.html). The Discord channel plan is on [community.html](community.html). The playable game stays the top-down town.

Enter a name, then walk the town with arrow keys, WASD, or the touch pad. Step into a doorway to visit a place. Stand near someone and press **E** or **Talk**. You can still use buttons or type commands such as `look`, `talk alex`, `go garden`, `use grounding_5_4_3_2_1`, `save`, and `load`.

A journal entry can begin a personal story chapter based on the words in that entry. The chapter asks the player to visit a matching place, talk with the person there, and write one more sentence. A guest journal stays in the browser. An account save can keep journal text with the online account.

Creating an account requires an email, a password, and a player name. After login, a player can claim one daily reward per day. Guest play still works without an account.

A Hopeforth email and password open the Hopeforth account. They do not sign in to Google, Facebook, Epic Games, Apple, or Discord. Those buttons send the player to that company, then link the result to one Hopeforth account. A first social sign-in asks for a player name. If that email already belongs to a Hopeforth account, the player logs in with the Hopeforth password and then links the other sign-in.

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

Provider buttons stay on the login screen even before a provider is connected. Until its secrets are set, that button says the sign-in is not connected yet. Connect only the Hopeforth project, not the MJRPro shop:

| Provider | Environment variables |
| --- | --- |
| Google | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` |
| Facebook | `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET` |
| Epic Games | `EPIC_CLIENT_ID`, `EPIC_CLIENT_SECRET` |
| Discord | `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` |
| Apple | `APPLE_CLIENT_ID`, `APPLE_CLIENT_SECRET` |

Each provider’s redirect URL is `https://www.hopeforth.online/api/oauth-callback`. Request only an account id and email. Do not request friends, posts, or contacts.

`index.html` loads Vercel Speed Insights from `/_vercel/speed-insights/script.js`. That route is provided by the Vercel deployment. Local serving does not include it. The Next.js `<SpeedInsights />` component is not used, because this site is static HTML.

This repository is the Hopeforth Vision game. The live game domain is [https://www.hopeforth.online](https://www.hopeforth.online). [https://mjrpro.com](https://mjrpro.com) belongs to the separate MJRPro shop. If the `mjrpro` Vercel project is still connected to this repository, `middleware.js` serves the shop on those MJRPro hosts so the address stays on `mjrpro.com`.

## Unity version

A Unity 7.0 beta project is in `unity/`. It is pinned to **7000.0.0b2**. Open that folder in Unity Hub on your computer. See `unity/README.md` for the exact steps. The Unity Editor was not run while those files were prepared, and the scene was not played here.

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
brand.html          logo, colors, and voice
town.html           walkable 3D town concept
community.html      Discord channel plan
discord/            channel list and setup script
brand/              logo, mark, and town reference
css/style.css
js/engine.js        game rules ported from the Python version
js/app.js           walking, touch controls, dialogue, and page UI
js/maps.js          town and location maps
js/render.js        canvas drawing
js/paths.js         relative asset URLs for subpath hosting
data/               locations, characters, dialogues, techniques, quests
cli/                original terminal game
unity/              Unity 7.0 beta project files
BUILD_GUIDE.md      full local and Vercel guide
```

See `BUILD_GUIDE.md` for commands, content files, save behavior, and deploy notes.
