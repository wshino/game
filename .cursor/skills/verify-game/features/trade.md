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

Verified run: the first row was `🍷 ワイン`, the log read `🍷 ワインを37Gで購入しました。(残り在庫: 99)`, and `#gold` fell by exactly that 37, from `1,100` to `1,063`, with 所持品 gaining `🍷 ワイン 1個`. The price is not fixed: `getPrice` in `src/utils/calculations.js` multiplies the port price by `0.9 + Math.random() * 0.2`, so ワイン at リスボン costs 36 to 44G. Compare the gold drop against the price in the log line, never against a hardcoded 1,060.

## Gotchas

- Buy buttons are disabled when the port stock is 0; a click on a disabled button changes nothing, so check `#trade-goods .good-item` stock text when a proof looks inert.
- `sellGood` needs cargo, so buy first or the sell button stays disabled.
- Prices differ per port and by up to ±10% per call, so quote the log line and the gold delta instead of a hardcoded price in a proof.
