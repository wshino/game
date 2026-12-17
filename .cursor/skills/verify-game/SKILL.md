---
name: verify-game
description: Prove a change to the browser game in this repo works by driving the real page in headless Chrome over CDP, reading the DOM and the save in localStorage. Use after changing src/, index.html, or style.css, when `npm test` alone is not enough proof.
---

# Verify the game

The game is a static page. `index.html` loads `src/game.js` as an ES module, all state lives in `gameState` in memory and in `localStorage` under `daikokaiGameSave`, and there is no build step. `npm test` runs the module tests under `node --test`; it never boots the page, so wiring, the `window.*` handlers that `index.html` calls from `onclick`, and save/load through a real reload are only proven here.

## Launch

Two processes, both isolated from any browser you are using.

```bash
cd <repo root>
python3 -m http.server 8123 > /tmp/verify-game-http.log 2>&1 &
echo $! > /tmp/verify-game-http.pid

CHROME_PROFILE=$(mktemp -d /tmp/verify-game-chrome.XXXXXX)
echo "$CHROME_PROFILE" > /tmp/verify-game-profile
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"   # macOS path; set CHROME= on another OS
"$CHROME" \
  --headless=new --remote-debugging-port=9223 \
  --user-data-dir="$CHROME_PROFILE" --no-first-run --no-default-browser-check \
  --window-size=1400,1200 "http://localhost:8123/index.html" \
  > /tmp/verify-game-chrome.log 2>&1 &
echo $! > /tmp/verify-game-chrome.pid
```

Ready when both of these answer, which takes about 3 seconds:

```bash
curl -sf -o /dev/null -w 'http=%{http_code}\n' http://localhost:8123/index.html   # http=200
curl -sf http://localhost:9223/json/version | head -2                             # {"Browser": "Chrome/..."
```

Ports 8123 and 9223 are the skill's own; if either is taken, change both in the commands above and in every drive call. Chrome prints `DevTools listening` even when it had to fall back to `[::1]` because the port was busy, so before driving anything confirm `curl -s http://localhost:9223/json/list` lists one `index.html` page. `drive.mjs` matches that URL and refuses to attach to any other page, so a busy port fails loudly instead of clicking in a browser you are using.

## Doctor

One read-only check that the page you connected to is the game, not an error page:

```bash
node .cursor/skills/verify-game/drive.mjs 9223 eval \
  "({gold: document.getElementById('gold')?.textContent, port: document.getElementById('current-port')?.textContent, goods: document.querySelectorAll('#trade-goods .good-item').length})"
```

Good output is `{"gold":"1,100","port":"リスボン","goods":10}`. `null` for gold, or `goods: 0`, means the module failed to load; the 404 for `src/game.js` is in `/tmp/verify-game-http.log`, and the browser's own exception is in the page console, not in `/tmp/verify-game-chrome.log`.

## Drive

`.cursor/skills/verify-game/drive.mjs` talks CDP over Node's global `WebSocket`, so it needs Node 22 or newer and no dependencies. On an older Node it exits 2 and names the version it found. Two commands:

```bash
node .cursor/skills/verify-game/drive.mjs 9223 eval "<javascript expression>"
node .cursor/skills/verify-game/drive.mjs 9223 shot <file.png>
```

`eval` prints the value as JSON; an expression with no value, such as `click()` or `location.reload()`, prints `undefined`. Click the controls a player clicks, do not call the service modules directly, so the `window.*` wiring is exercised:

| what | expression |
|---|---|
| buy one of the first good | `document.querySelector('#trade-goods .good-item .btn-buy').click()` |
| sell one | `document.querySelector('#trade-goods .good-item .btn-sell').click()` |
| pick a destination | `document.querySelector('#ports .port-item .btn-travel').click()` |
| start the voyage | `document.querySelector('.btn-travel[onclick="startSelectedVoyage()"]').click()` (this button only exists once a destination is picked) |
| rest a day | `document.querySelector('button[onclick="restOneDay()"]').click()` |
| start autopilot | `document.querySelector('#autopilot-toggle').click()` |
| reload the page (proves save/load) | `location.reload()` then `sleep 2` |

Read state from the DOM the player reads, not from `window.gameState`: `#gold`, `#current-port`, `#game-time`, `#inventory`, `#game-log p` (last child is the newest log line).

## Evidence

Write screenshots and the commands you ran to `/tmp/verify-game-evidence/`, named for the feature, and keep them after cleanup; `shot` creates the directory if it is missing. A proof is: the action, the state before, the state after, and the log line the game wrote. For example a trade is `#gold` 1,100 before, the purchase price lower after, and a `#game-log` line saying ワインを40Gで購入しました. Prices are randomized ±10%, so quote the log line and the delta, not a fixed number. A save/load proof is a purchase, `location.reload()`, then the same `#gold` and `#inventory` plus the 前回のセーブデータを読み込みました line. The screenshot is the supporting artifact, not the proof.

Reset state between proofs with `localStorage.clear(); location.reload()`, otherwise a save from the last run leaks into the next one. The game writes to `localStorage` in a throwaway profile, so nothing here touches a real browser.

## Cleanup

Kill what you started, by the pids you wrote, and never by name:

```bash
kill "$(cat /tmp/verify-game-http.pid)" "$(cat /tmp/verify-game-chrome.pid)" 2>/dev/null
rm -rf "$(cat /tmp/verify-game-profile)"
```

Chrome spawns helper processes; if 9223 still answers, `pkill -f "user-data-dir=$(cat /tmp/verify-game-profile)"`, which cannot match a browser outside this run. Cleanup removes processes and the profile, never `/tmp/verify-game-evidence/`.

## Helpers

`.cursor/skills/verify-game/drive.mjs` is the only helper. It is executable and its two commands are shown above. It exits 1 and prints the page's exception when an `eval` throws, so a broken expression fails the run instead of printing `undefined`.

## Features

`features/README.md` indexes the user-facing features and the exact drive recipe for each.
