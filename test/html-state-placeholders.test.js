import { test } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const html = readFileSync(join(ROOT, 'index.html'), 'utf8');

const STATE_IDS = ['gold', 'ship-name', 'crew-count', 'cargo-space', 'game-time', 'current-port'];

test('index.html に gameState の初期値を写さない', () => {
    const offenders = [];

    for (const id of STATE_IDS) {
        const element = html.match(new RegExp(`<span id="${id}"[^>]*>([\\s\\S]*?)</span>`));
        assert.ok(element, `index.html に #${id} 見つからない`);
        if (element[1].trim() !== '') offenders.push(`#${id}=${element[1].trim()}`);
    }

    const cargoUnit = html.match(/<span id="cargo-space"[^>]*>[\s\S]*?<\/span>\s*<span class="stat-unit">([\s\S]*?)<\/span>/);
    assert.ok(cargoUnit, 'index.html に #cargo-space の単位が見つからない');
    if (cargoUnit[1].trim() !== '') offenders.push(`#cargo-space の単位=${cargoUnit[1].trim()}`);

    const log = html.match(/<div id="game-log"[^>]*>([\s\S]*?)<\/div>/);
    assert.ok(log, 'index.html に #game-log が見つからない');
    if (log[1].trim() !== '') offenders.push(`#game-log=${log[1].trim().slice(0, 40)}`);

    assert.deepStrictEqual(
        offenders,
        [],
        `画面の値は gameState が持ち、updateStatusBar が描画する。index.html に初期値を写さない（写すと実装とずれる）: ${offenders.join(', ')}`
    );
});
