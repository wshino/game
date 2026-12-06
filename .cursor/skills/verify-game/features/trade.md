# Trade at the exchange

## Sub-features

- Buy one unit of a good (`買う`), buy all of it (`全部買う`), sell one (`売る`), sell all (`全部売る`).
- Each row shows the buy price, the sell price, and the port stock, so a proof reads the row it acted on.

## How to get to it (user POV)

The page opens at リスボン. The 交易所 panel on the left holds one row per good; the buttons are on that row.

## Driving it with drive.mjs

```bash
node .cursor/skills/verify-game/drive.mjs 9223 eval "document.querySelector('#trade-goods .good-item .item-name').textContent"
node .cursor/skills/verify-game/drive.mjs 9223 eval "document.getElementById('gold').textContent"
node .cursor/skills/verify-game/drive.mjs 9223 eval "document.querySelector('#trade-goods .good-item .btn-buy').click()"
node .cursor/skills/verify-game/drive.mjs 9223 eval "({gold: document.getElementById('gold').textContent, inventory: document.getElementById('inventory').textContent.replace(/\s+/g,' ').trim(), log: [...document.querySelectorAll('#game-log p')].pop().textContent})"
node .cursor/skills/verify-game/drive.mjs 9223 shot /tmp/verify-game-evidence/trade.png
```

Verified run: the first row was `🍷 ワイン`, gold went `1,100` to `1,060`, 所持品 gained `🍷 ワイン 1個`, and the log read `🍷 ワインを40Gで購入しました。(残り在庫: 99)`.

## Gotchas

- Buy buttons are disabled when the port stock is 0; a click on a disabled button changes nothing, so check `#trade-goods .good-item` stock text when a proof looks inert.
- `sellGood` needs cargo, so buy first or the sell button stays disabled.
- Prices differ per port, so quote the log line instead of a hardcoded price in a proof.
