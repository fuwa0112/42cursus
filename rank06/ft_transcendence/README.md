*This project has been created as part of the 42 curriculum by thitoe, htate, nando, hakama.*

# One in 42 · Piscine Rush: Encore

## Description

A Japanese-language arcade career game built on the original ACE prototype. Four days pass with each growth action in the Piscine. Three weekend Rushes and four exams structure the first 28 days. An occasional invitation lets you pick a team role. Chance encounters and the decision to attempt BSQ can change your skills and admission result. Later C projects take progressively more work. A successful run continues into seven Common Core circles, with retries until the Black Hole deadline, then into fictional RNCP specializations. Choices affect skills, titles and career endings. Campus scenes, odds and results are fictionalized. No 42 account or API key is required.

The online Campus Rush mode seats two to four human players for five nights. Each chooses one of three jobs before the deadline. A job's points are divided between everyone who chose it. A smaller job can beat a popular one. Players can watch, chat with friends, reconnect and compare results.

## Instructions

Install Docker with Compose v2 supporting `up --wait` and GNU Make. The first build downloads a Python base image and the pinned dependencies. Start from the directory containing the Makefile.

```sh
make
make ps
```

Open https://localhost:8443/ in Chrome. Make creates .env from .env.example. For a LAN match set TLS_HOST to the host's reachable IP or DNS name, run make again and open that address on every device. HTTPS_PORT sets the published port. The local self-signed certificate includes TLS_HOST. Check its SHA-256 fingerprint on the host before trusting it on the evaluation devices.

```sh
docker compose exec game openssl x509 -in var/tls/cert.pem -noout -fingerprint -sha256
make test
make logs
make down
```

Use START to play as a guest. Enable sound in the top bar. The default campus is 42 Tokyo. Choose おまかせ for the original ten-campus draw. From 演出を試す, preview the full-width skill reels with ten gain colors and a jackpot cut-in, Tokyo exam, team jackpot, evaluation sheet or admission letter. Previews do not create runs. For a saved solo record, open アカウント, register or sign in, start a new run, and register its result on the ending screen. For multiplayer, choose 週末Rush対戦, create a room and have each other account join from its own browser profile or computer. A logged-in nonparticipant can watch. Normal shutdown preserves the named volume.

For native development use Python 3.12, Node.js 18+ and OpenSSL. From a virtual environment run:

```sh
python -m pip install -r requirements.txt
python -m unittest discover -s tests -v
python tools/serve.py
```

To generate the portable offline game, rebuild the integrated HTML after changing the entry template, or measure difficulty:

```sh
python tools/build_demo.py piscine-rush-encore.html
python tools/build_demo.py app/static/index.html --server
node app/static/ace/simulate.js 20000
```

The offline HTML contains its game logic, art, ranking reference and sound synthesis. Accounts and remote multiplayer require the HTTPS application.

## Team information, project management and individual contributions

This distribution contains the implementation and a review guide. Before school submission, replace the roster in the first line with the actual four or five Intra logins. Record actual roles, decisions, challenges, contributions and Git evidence here. One person may hold multiple roles. The team must include Product Owner, Project Manager, Technical Lead and Developers.

| Login | Actual roles | Features or modules implemented | Individual challenge, solution and commit or PR |
|---|---|---|---|
| <login1> | — | — | — |
| <login2> | — | — | — |
| <login3> | — | — | — |
| <login4> | — | — | — |

Add a fifth row if applicable. Describe how the team assigned tasks, tracked progress, communicated and reviewed changes, naming the tools actually used. Keep each contributor's development history in the assigned Git repository. Use the feature paths below to identify the owner of each deliverable.

## Technical stack and features

| Feature | Implementation and design choice |
|---|---|
| Solo simulation, selectable roles, retries, career and titles | app/static/ace/engine.js, flow.js and encounters.js. Seeded rules are shared by the browser, the balance simulator and the replay process. |
| Interface, grades F–SS, audio, skippable reveals | app/static/ace/ui.js, reels.js, scenes.js and their stylesheets. Plain HTML, CSS and JavaScript keep the demo playable offline. |
| Verified solo records | app/records.py and tools/replay.cjs. The server keeps the campus choice and seed, replays choices and derives the result. Repeated submissions for a finished run keep one record. |
| Live matches | app/arena.py, app/commons.py and app/main.py. The server owns deadlines, accepted moves and scores. WSS notifications prompt clients to fetch the permitted state over HTTPS. |
| Accounts, profiles, friendships, DM, search and history | app/auth.py, app/main.py, app/static/campus.html and app/static/ui.js. Passwords use salted scrypt, sessions use a cookie and uploaded avatars are decoded and re-encoded. |
| Deployment | FastAPI, Uvicorn, Pydantic, SQLite, Python, Node.js for replay, OpenSSL and Docker Compose. One worker owns the match clock and socket registry. SQLite transactions serialize competing writes. |

## Database schema

| Table | Relationships and stored data |
|---|---|
| users, sessions | Unique player name and email, password hash, bio, avatar. Each expiring session belongs to one user. |
| friends, messages | One ordered pair of users per friendship. Messages link sender and recipient with body and timestamp. |
| ace_runs | User, seed, start timestamp and, after verified completion, score, ending and campus. |
| rooms, seats | A room has a host, serialized state, status and creation time. A seat maps its user and room to a choice, cumulative score and final outcome. |
| rounds | A room, turn and user identify the recorded choice and awarded points. |

## Modules for evaluation

Target under subject v21.2: 16 candidate points. Each row refers to a working feature the team can demonstrate. Final credit is determined at evaluation.

| Module | Points | Walkthrough |
|---|---:|---|
| Backend framework | 1 | Show a FastAPI route, validation model and persisted response. |
| Real-time features | 2 | Exchange a DM and watch room scores update over WSS. |
| User interaction | 2 | Find another profile, become friends and exchange private messages. |
| Standard user management | 2 | Register, sign in, edit profile, change avatar and inspect presence. |
| Web-based game | 2 | Finish the five-night competitive job-sharing game and see the winner. |
| Remote players | 2 | Play from separate devices and reconnect to the same live room. |
| More than two players | 2 | Seat three or four independent accounts and resolve a shared round. |
| Statistics and match history | 1 | Read outcomes, XP, ranking and earlier opponents. |
| Spectator mode | 1 | Observe rounds, reveals and final scores with a separate account. |
| Advanced search | 1 | Filter history by opponent and result, sort it and change pages. |

## Resources and AI use

The team's issued ft_transcendence subject v21.2 defines the requirements. The supplied dopamine42_ace prototype provided the original single-player game. Yakyu Slot (https://yakyu-slot.pages.dev/) inspired the large ability values and pace. Framework references: https://fastapi.tiangolo.com/, https://www.sqlite.org/docs.html and https://docs.docker.com/compose/.

The final-week BBQ / BSQ invitation and the Tokyo cafeteria scene adapt two participants’ accounts. The Tokyo exam music and disappearing Discord room use participant anecdotes supplied with the brief. In-game dialogue, timing and synthesized cues are original. Sources and the distinction between the anecdote and the game scene are recorded in docs/REVIEW_JA.md.

ChatGPT and Codex helped implement and revise the game, write the server integration and test cases, simulate the game's odds and prepare documentation. The seeded replay runs against the actual rules; changing them also changes the recorded balance. Use docs/REVIEW_JA.md for a Japanese evaluation walkthrough and record the human team's own review and contributions before submission.
