# Features

Each file names one user-facing feature, how a player reaches it, the drive recipe, and the end state that proves it works. The harness is `.cursor/skills/verify-game/drive.mjs` (see `../SKILL.md`).

| feature | file | what a proof shows |
|---|---|---|
| Trade at the exchange | `trade.md` | gold down, cargo up, purchase log line |
| Voyage to another port | `voyage.md` | ship moves, arrival changes the current port |
| Save and reload | `save-load.md` | gold, cargo and the log survive `location.reload()` |
| Autopilot | `autopilot.md` | the run starts, stops, and leaves a report |
| Rest a day | `rest.md` | the day counter and port stock change |

Anything not listed here is unverified by this skill until a file is added.
