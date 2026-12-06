# Voyage to another port

## Sub-features

- Pick a destination (`selectDestination`), start it (`startSelectedVoyage`), cancel it (`cancelDestination`).
- The panel shows the days, the supplies the voyage needs, and the goods worth carrying there.
- The trip runs in real time, 15 seconds per game day, so a 3-day trip lands in about 45 seconds.

## How to get to it (user POV)

The 航海先を選ぶ panel lists every other port. Click a port, then 航海を開始する.

## Driving it with drive.mjs

```bash
node .cursor/skills/verify-game/drive.mjs 9223 eval "[...document.querySelectorAll('#ports .port-item')].find(e => e.textContent.includes('セビリア')).querySelector('.btn-travel').click(); document.querySelector('.btn-travel[onclick=\"startSelectedVoyage()\"]').click(); 'departed'"
sleep 50
node .cursor/skills/verify-game/drive.mjs 9223 eval "({port: document.getElementById('current-port').textContent, log: [...document.querySelectorAll('#game-log p')].slice(-3).map(p => p.textContent)})"
node .cursor/skills/verify-game/drive.mjs 9223 shot /tmp/verify-game-evidence/voyage.png
```

Verified run from リスボン to セビリア: `#current-port` became `セビリア` after about 45 seconds, and the log read `⛵ リスボンからセビリアへ3日間の航海を終えました` then `🏖️ 🇪🇸 セビリアに到着！`.

## Gotchas

- `航海を開始する` does not exist until a destination is picked; a selector that finds it before the pick returns null.
- The trip needs supplies. With low gold the start button is disabled, so reset with `localStorage.clear(); location.reload()` between proofs.
- Reading `#current-port` too early shows the departure port. Wait past days times 15 seconds, and confirm with the arrival log line rather than the clock alone.
