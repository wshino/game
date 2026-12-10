# Save and reload

## Sub-features

- `saveGame` writes `gameState` plus `portInventory` to `localStorage['daikokaiGameSave']` after every action.
- `loadGame` runs on page load and restores the state; it logs 前回のセーブデータを読み込みました.
- データリセット (`clearSave`) wipes the save and reloads.

## How to get to it (user POV)

There is no save button. Do something, then reload the tab. The status bar and the 所持品 panel must show the same numbers.

## Driving it with drive.mjs

```bash
node .cursor/skills/verify-game/drive.mjs 9223 eval "document.querySelector('#trade-goods .good-item .btn-buy').click(); document.getElementById('gold').textContent"
sleep 1
node .cursor/skills/verify-game/drive.mjs 9223 eval "location.reload(); 'reloading'"
sleep 2
node .cursor/skills/verify-game/drive.mjs 9223 eval "({gold: document.getElementById('gold').textContent, inventory: document.getElementById('inventory').textContent.replace(/\s+/g,' ').trim().slice(0, 40), log: [...document.querySelectorAll('#game-log p')].pop().textContent})"
```

Verified run: `#gold` read `1,063` and 所持品 held one ワイン before the reload, the same gold and cargo after, and the newest log line `前回のセーブデータを読み込みました`. The purchase price is randomized (see `trade.md`), so read the gold before the reload and compare it with the gold after; do not expect a fixed number. Reloading within 500 ms of the purchase instead gives the pre-purchase gold, because `updateAll` only schedules the save.

This is the only place that proves a field survives a save. `npm test` covers the loader, but only a real reload proves that `src/game.js` calls `loadGame` at boot.

## Gotchas

- The save after an action is debounced by 500 ms in `saveGameDebounced` (`src/services/save-service.js`), which `updateAll` in `src/ui/ui-updater.js` calls. Reload sooner and the action is gone, so `sleep 1` between an action and a reload.
- `location.reload()` needs a `sleep 2` before the next `eval`, otherwise CDP evaluates against the document that is being torn down and prints null.
- Every proof leaves a save behind in the throwaway Chrome profile. Start a fresh proof with `localStorage.clear(); location.reload()`.
- When a field vanishes after a reload, look at `loadGame` in `src/services/save-service.js`: a field written outside `gameState` needs its own save and load code.
