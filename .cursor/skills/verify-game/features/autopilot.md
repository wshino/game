# Autopilot

## Sub-features

- Set the duration in hours and press 🤖 開始 (`startAutopilot`).
- The button becomes ⏹️ 停止 and `#autopilot-timer` counts down the remaining time.
- Pressing 停止 calls `stopAutopilot`, which shows the オートパイロット作業報告書 modal when no voyage is in progress.
- Progress survives a reload: `loadGame` simulates the elapsed minutes and resumes the loop.

## How to get to it (user POV)

The オートパイロット panel on the right. Duration defaults to 1 hour; the run trades and sails on its own until it stops.

## Driving it with drive.mjs

```bash
node .cursor/skills/verify-game/drive.mjs 9223 eval "document.getElementById('autopilot-duration').value = '1'; document.querySelector('#autopilot-toggle').click(); ({label: document.querySelector('#autopilot-toggle').textContent.trim(), timer: document.getElementById('autopilot-timer').textContent})"
node .cursor/skills/verify-game/drive.mjs 9223 eval "({gold: document.getElementById('gold').textContent, port: document.getElementById('current-port').textContent, log: [...document.querySelectorAll('#game-log p')].slice(-3).map(p => p.textContent)})"
node .cursor/skills/verify-game/drive.mjs 9223 eval "document.querySelector('#autopilot-toggle').click(); ({modal: document.querySelector('.voyage-modal')?.textContent.replace(/\s+/g,' ').slice(0, 80)})"
```

Verified run: the button read `⏹️ 停止` and the timer `⏱️ 残り: 59分59秒` right after the start. The timer is a live countdown, so 59分58秒 is the same result.

## Gotchas

- Stopping while a voyage is in progress shows the 航海中 modal, not the report. Stop between voyages to see オートパイロット作業報告書.
- The run is real time. To prove the report without waiting an hour, set the duration to `1` and stop it yourself; to prove the end-of-run report, wait the duration out or reload mid-run, which makes `loadGame` fast-forward the elapsed minutes.
- The autopilot moves the ship, so read `#current-port` in the same proof if the report must be attributed to a port.
