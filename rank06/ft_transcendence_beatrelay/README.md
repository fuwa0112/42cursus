*This project has been created as part of the 42 curriculum by thitoe, htate, nando, hakama.*

# Beat Relay

## Description

Beat Relay is a four-beat name-calling game. On beat three you call a player; on beat four you choose how many times they must answer. A voice, a moving beat guide and an illuminated avatar identify each turn. The main stage supports two to four people or CPUs on one keyboard. Online rooms use the same score-based stage, voices, avatars and rules. Accounts, spectators and match history are available over HTTPS.

## Instructions

From the directory containing this README, run:

```sh
make play
```

Install Docker Engine or Docker Desktop, Docker Compose v2 with support for `up --wait`, and GNU Make. The first build downloads the base image and npm packages. `make play` builds the app, starts it, waits for HTTPS and opens the browser. The default URL is **https://localhost:8443/**. `make` starts the game and prints the URL. The ZIP also contains a prebuilt offline HTML file that can be opened directly for local matches.

The server generates a local certificate authority and a server certificate on first use. For a trusted review connection, run `make cert` and import the exported public CA into the test device's trust store. For LAN play, copy `.env.example` to `.env`, set `SITE_HOST` to the host's LAN address, and set `PORT` if needed. Each device uses the public CA and the same host address. Review accounts and results persist in the Compose data volume.

| Command | What it does |
| --- | --- |
| `make review` | Build, start, check the HTTPS game, lobby and guest API, and run the automated tests. |
| `make play`, `make game`, `make open` | Start and open the game; `open` opens the running instance. |
| `make check`, `make health`, `make test` | Check the running service and tests, check HTTPS only, or run the tests in a temporary container. |
| `make url`, `make ps`, `make logs` | Print the public URL, list containers, or follow the service log. |
| `make config`, `make build`, `make cert`, `make demo` | Validate Compose configuration, build the image, export the public CA, or export the standalone HTML. |
| `make restart`, `make stop`, `make down` | Restart, stop, or remove the containers. Saved accounts and scores stay in the named volume. |
| `make clean`, `make fclean`, `make re` | Remove containers, also remove the locally built image, or rebuild and restart. These commands retain the data volume. |
| `make help` | Show the command list. |

For a native build, use Node.js 24, npm and OpenSSL 3:

```sh
npm ci
npm test
npm run build
npm start
```

This serves the same HTTPS app and generates `dist/beat-relay-v12.html`. The synthesised speech, font and artwork needed for local play are included.

## Features and controls

| Seat | Name and number keys, left to right | Star key | Example for 7 |
| --- | --- | --- | --- |
| 1P, upper left | Q W E R | T | T + E |
| 2P, upper right | U I O P | Y | Y + O |
| 3P, lower left | Z X C V | B | B + C |
| 4P, lower right | M , . / | N | N + period |

- **Local sessions.** Assign each of two to four seats to a human or a CPU. Each CPU has three difficulty levels with different timing spread, wrong-key rates and missed notes. Players can enter display names and kana readings, choose pitch accents, audition voices and select avatars.
- **Calls and answers.** Name a seat on beat three and choose a count on beat four. The respondent taps their own name on the final beats of the next measure, then becomes the caller. With Rhythm 8 enabled, a star plus a number key calls 5–8. Responses span two measures: 5 is 1+4, 6 is 2+4, 7 is 3+4 and 8 is 4+4.
- **Timing.** A number entered after a valid name can lead beat four by up to 70% of a beat, capped at 440 ms (about 438 ms at 96 BPM). Human number cues play when the input is resolved. Chord mode records the first key's timestamp and allows up to 70 ms for its partner. CPU syllables and percussion use the same Web Audio clock. The normal reply and PERFECT windows remain independent.
- **Optional chants.** The star alone can cue a continuous four-beat rap. Missing a beat cuts the phrase short. With the “woo-one” option, a call of one asks everyone to tap their own star on beat three and the nominated seat's name on beat four.
- **Score and recovery.** Each player starts with 100 points. A normal completed measure earns 10 and a precise hit earns 1 for the caller or respondent. A successful woo-one participant earns 5. A nominated respondent completing an advanced challenge earns another 15. Self-nomination gives the caller no points. A miss costs the offender 50. A wrong press plays its actual syllable before the reaction and displays the key. Press Space to start with the offender at the original BPM.
- **Match length.** Set a rally limit, a total-miss limit, a score gap between first and second, or endless play. With a score-gap limit each rematch starts at 100. The other modes carry scores forward. Optional acceleration adds 4 BPM per completed rally up to 144.
- **Live stage.** Each set draws a fresh skyline and selects a venue different from the preceding set. Crowd participation rises at 4, 10, 20 and 32 consecutive inputs. Light sticks, claps, moving stage lights and skyline fireworks follow the shared beat. Reduced-motion settings keep the lights and crowd poses still.
- **Online play.** Run `make play` and open the footer’s online lobby at `/online`. Sign in to separate accounts on each device. One player creates a room and shares its five-character code. Joiners and spectators enter that code on the same server. The host chooses the tempo, avatars, optional rules and end condition, then starts the set. Connected players occupy the first seats. Additional seats can be CPUs. The lobby shows each player’s keys. Any participant can press Space after a miss. The host can start another set with the same group. Score leaders share the win on a tie.
- **Updating an older installation.** From the extracted project, `make restart` rebuilds the image and recreates the service. Refresh the page on each device. `make down` removes this project's containers and network and keeps its database.

### Quick review

1. Set four human seats, 96 BPM and tempo acceleration. Have seat one call seat four with **R**, then tap **R** again just before beat four. Seat four answers on all four beats. The following call is at 100 BPM.
2. Have an inactive human press a mapped key. Listen for that key's voice followed by the miss reaction. Press Space and check that the offender leads the count-in at 96 BPM.
3. Complete several rallies to raise the crowd level. Finish a set, choose the same players again and compare the venue. Open the online lobby in two separate browser profiles for an independent account and room test.

### Where to read the code

| Path | Responsibility |
| --- | --- |
| `local/rules.mjs` | Timing allowance, chords, two-measure counts, scoring and end conditions. |
| `local/game.js` | Local session clock, turn ownership, CPU planning, timing judgments, settings and score display. |
| `local/audio.js`, `local/voice/` | Audio clock, drums, speech atlas, name pronunciation and caching. |
| `local/floor.js`, `web/art.js` | Venues, audience, stage lights, fireworks and avatars. |
| `local/online.js`, `server/score.js`, `server/rooms.js` | Online input and audio, authoritative score sessions, and authenticated WebSocket rooms. |
| `server/main.js`, `server/store.js` | HTTPS routing, accounts and SQLite persistence. |
| `test/`, `scripts/health.mjs` | Automated rule, storage and room tests, and HTTPS smoke checks. |

## Online platform — technical stack

| Part | Technology | Reason |
| --- | --- | --- |
| UI | Vue 3 single-file components, Vite and custom CSS | The statistics pages use Vue. The online game shares the local stage renderer, voices and beat display. |
| Game | Plain JavaScript | Online and local modes share score calculations, number timing, completion goals and rhythm patterns. |
| Server | One Node.js process, Fastify for HTTPS, `ws` for WSS | The process serving the web app also serializes room actions and owns the clock. |
| Storage | SQLite through Node's built-in `node:sqlite` | A single volume and a transaction per finished game are sufficient for a school deployment. |
| Presentation | Canvas pixel art and the Web Audio API | The four musicians and percussion are generated locally. Sound is optional and each cue also has a visual representation. |

### Read the game code

- `local/rules.mjs` and `server/score.js` — The shared scoring rules award each completed measure. The server validates the seat, bar, command and beat, runs CPU seats and determines the final ranking.
- `local/online.js` — Converts the server clock to Web Audio time. The local monitor plays a tapped syllable immediately and the server broadcasts its judgment to the room.
- `server/rooms.js` — Owns membership, reconnection, clock deadlines and score snapshots. Inputs include a set ID and bar sequence. The server allows up to 120 ms of backdating.
- `server/store.js` — Handles salted scrypt passwords, expiring sessions and match transactions. SQL parameters bind all user values. The browser receives an opaque Secure, HttpOnly, SameSite cookie. The database stores its hash.

### Reconnection and concurrent actions

A disconnected participant pauses the room for up to 25 seconds. Reconnecting with the same account restores the seat and shifts the shared bar clock for everyone. An explicit departure or expired grace period returns the remaining group to the lobby. Spectators may come and go during a set.

The server broadcasts accepted actions and phase changes. Each seat has its own hit mask. A repeated packet cannot score the same note twice. Only one tab controls each account.

## Database schema

| Table | Key fields and relations |
| --- | --- |
| `users` | `id INTEGER` primary key, unique `email TEXT`, display `name TEXT`, salted `password TEXT` hash. |
| `sessions` | `token TEXT` primary key containing a digest, `user_id INTEGER` → users, expiry time `expires INTEGER` in milliseconds. |
| `matches` | `id TEXT` UUID primary key, `code TEXT`, `bpm INTEGER`, `finished INTEGER`, `winner INTEGER` → users. |
| `set_results` | Current scored sets: one row per human account with the match ID, opponents, win flag, hits, tempo and completion time. The `all_results` view combines these with earlier matches. |
| `scores` | Composite primary key `(match_id, user_id)` → matches and users, `hits INTEGER`. One row per participant, including those who forfeit. |

Users and matches have a many-to-many relation through scores. A transaction writes the match and all participants together. The match UUID makes finalization idempotent. The statistics page derives wins, losses, rank, XP, badges and the last 30 match records from this data. XP equals ten per completed match, plus 25 for winning and two per successful input. Each 100 XP advances one level. The leaderboard sorts by wins, successful inputs and user ID to break ties.

## Features and modules

The technical implementation targets the supplied **ft_transcendence v21.2**, chapters III and IV. The table proposes **six Major modules and seven Minor modules, totalling 19 points**: 14 mandatory module points and five additional module points, corresponding to the maximum bonus described in Chapter VII. Each module is subject to individual validation by the reviewer; the bonus is considered only once the mandatory requirements are satisfied.

| Module and feature | Points | Demonstration |
| --- | ---: | --- |
| Web — frontend and backend frameworks | 2 | Show Vue's statistics display and Fastify's HTTPS account and statistics routes. |
| Web — real-time features | 2 | Watch one action update every room client. Room membership and spectator counts update as users enter and leave. |
| Gaming — a complete web game | 2 | Two people exchange a call and response, then miss a beat and finish with the same winner. |
| Gaming — remote players | 2 | Use two devices and a shared room code. Reload during a live match to demonstrate pause and recovery. |
| Gaming — three or more players | 2 | Start a three- or four-person game, target a nonadjacent player, then resume with the player who missed. |
| AI — opponent | 2 | Play CPU practice. Explain target counts, timing jitter and mistakes, and demonstrate both a CPU win and loss. |
| Gaming — spectator mode | 1 | A separate account watches a room and sees the beat, active player and results, with read-only membership. |
| User Management — game statistics and match history | 1 | Open the personal history, opponent names, dates, results, level, badges and leaderboard after an online match. |
| Gaming — game customization options | 1 | Change BPM, optional chants, Rhythm 8, end conditions, avatars and CPU difficulty; demonstrate default settings and a customized online set. |
| AI — voice/speech integration | 1 | Demonstrate spoken turn cues, player names, numbers, opening phrases and chants, with corresponding visual cues and optional sound. |
| Gaming — gamification system | 1 | Complete an online set and demonstrate achievements/badges, the leaderboard and XP/level progression derived from persistent match results. |
| Modules of choice — custom name-pronunciation synthesis | 1 | Enter a new kana reading, choose a pitch accent and preview the synthesized name; demonstrate how stored speech fragments are combined, adjusted and cached for beat-aligned playback. |
| Modules of choice — dynamic live-stage system | 1 | Complete consecutive inputs to trigger crowd participation tiers, synchronized lighting and effects; start a new set to show venue variation and enable reduced motion. |
| **Total proposed module points** | **19** | **6 Major × 2 + 7 Minor × 1 = 19 (14 mandatory + 5 additional).** |

### Justification for the custom Minor modules

- **Custom name-pronunciation synthesis (1 point).** Fixed recordings alone cannot cover arbitrary player names. The implementation in `local/audio.js` and `local/voice/` uses a bundled speech atlas, kana-based speech fragments, selectable pitch accents, duration adjustment and caching to produce name cues without a runtime speech-generation service. The technical challenge is constructing a usable pronunciation from reusable fragments and fitting it to the game's beat. This adds personalization and avoids network-dependent synthesis during play. The proposed Minor credit concerns the pronunciation construction and scheduling technique, rather than the ordinary spoken interaction claimed under voice/speech integration.
- **Dynamic live-stage system (1 point).** The implementation in `local/floor.js` and the game renderer generates varied venues and a fresh skyline, drives crowd participation through successive input streak thresholds, and synchronizes crowd poses, lights and effects with the beat. Reduced-motion mode suppresses motion while retaining the stage. The challenge is coordinating procedural visual variation and state-driven animation with game timing. This adds responsive performance feedback and replay variety. The proposed Minor credit concerns the independent stage-generation and animation system rather than ordinary game controls or selectable themes.

The two custom modules are proposed at Minor level only. Their separate technical scope and eligibility, including potential overlap with voice/speech integration and game customization, must be accepted by the reviewer. Gamification relies on the persistent match data from which progression is derived; it is also subject to validation against the subject's persistence and progression requirements.


The mandatory platform also includes validated signup and login, concurrent sessions for different users, responsive keyboard and touch controls, persistent storage, HTTPS/WSS, container configuration and substantive privacy and terms pages.

## Team information and individual contributions

The four project members are thitoe, htate, nando and hakama. Thitoe reports being the sole implementer of this revision, with the AI assistance described below. Thitoe defined the game rules, playtested successive releases, reported timing problems and directed the integration of the local game and review package.

The following division of work is **proposed for the remaining review and handover**. Completed implementation credit for this revision belongs to thitoe. No completed code or review work by the other three members has been reported.

| Member | Proposed role | Next responsibility and evidence of completion |
| --- | --- | --- |
| thitoe | Project owner and integration lead | Own gameplay, scoring, overall integration and release decisions. Reproduce a full match on the evaluation machine and record fixes. |
| htate | Online platform reviewer | Exercise authentication, four-player rooms, spectating, reconnection and stored match results. Document reproducible issues and any fixes made. |
| nando | Audio and interaction reviewer | Check number timing at 80/96/112 BPM, physical keyboard chords, custom pronunciation and the order of miss feedback. Record device and observed results. |
| hakama | Deployment and review coordinator | Run the clean Compose build, certificate export, smoke tests, restart and shutdown. Record the environment and reviewer steps. |

## Project management

Development of this revision used successive playable builds. Thitoe tested and requested changes in this conversation. Timing, scoring, mixed CPU seats and restart behavior were rechecked against those requests. The source package includes executable tests and Make targets for a reproducible handover. The team should record its actual review results and individual changes in its submission repository as that work is completed.

## Resources and AI use

- The original play pattern and examples informed the timing rules. [Rhythm 4 classroom explanation](https://www.kanjifumi.jp/seicho/13872/)
- Frontend framework and reactivity. [Vue guide](https://vuejs.org/guide/introduction.html)
- HTTP routing and the database API. [Fastify reference](https://fastify.dev/docs/latest/) · [Node.js SQLite](https://nodejs.org/docs/latest-v24.x/api/sqlite.html)
- Duplex transport and audio scheduling. [ws](https://github.com/websockets/ws) · [Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)
- One-command deployment and persistent volumes. [Docker Compose](https://docs.docker.com/compose/)
- Third-party notices for the bundled Vue runtime and Barlow Condensed font are in `public/third-party.txt` and embedded in the portable HTML.

AI assisted with adapting the rules, writing the shared engine, frontend, server, artwork code, tests and documentation, and exercising the application in the browser. The team must review the implementation, be able to change it and be able to explain its own work during peer evaluation.
