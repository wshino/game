import { test } from 'node:test';
import assert from 'node:assert';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

const DATA_TABLES = ['ports', 'goods', 'portDistances', 'portPrices', 'shipUpgrades', 'inventorySettings'];

const rootScripts = () =>
    readdirSync(ROOT)
        .filter((name) => name.endsWith('.js'))
        .map((name) => join(ROOT, name));

test('直下のスクリプトはゲームデータを src から import する', () => {
    const declaration = new RegExp(`^(?:export\\s+)?const\\s+(${DATA_TABLES.join('|')})\\b`, 'gm');
    const offenders = [];
    for (const file of rootScripts()) {
        for (const match of readFileSync(file, 'utf8').matchAll(declaration)) {
            offenders.push(`${relative(ROOT, file)}: ${match[1]}`);
        }
    }

    assert.deepStrictEqual(
        offenders,
        [],
        `ゲームデータは src/core/constants.js から import すること（写すと実装とずれる）: ${offenders.join(', ')}`
    );
});
