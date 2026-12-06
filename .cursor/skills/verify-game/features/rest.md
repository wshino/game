# Rest a day

## Sub-features

- 休息する（1日経過、在庫回復） advances `gameTime` by one day (`restOneDay`).
- Port stock refills, and the day is fed to `updateDisasters`, so an active disaster loses a day and a new one can start.

## How to get to it (user POV)

The button at the top of the 交易所 panel.

## Driving it with drive.mjs

```bash
node .cursor/skills/verify-game/drive.mjs 9223 eval "({before: document.getElementById('game-time').textContent, stock: document.querySelector('#trade-goods .good-item').textContent.replace(/\s+/g,' ').trim()})"
node .cursor/skills/verify-game/drive.mjs 9223 eval "document.querySelector('button[onclick=\"restOneDay()\"]').click()"
node .cursor/skills/verify-game/drive.mjs 9223 eval "({after: document.getElementById('game-time').textContent, log: [...document.querySelectorAll('#game-log p')].slice(-2).map(p => p.textContent)})"
```

Verified run: `#game-time` went `0` to `1` and the log gained `🌙 1日休息しました（1日目）` followed by `✨ 港の在庫が補充されました`.

## Gotchas

- Resting is refused while a voyage is in progress (`航海中は休息できません`), so wait for the arrival log line first.
- A disaster can start on the same rest; an extra log line about the affected port is expected, not a failure.
