import { test } from 'node:test';
import assert from 'node:assert';
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ui } from '../src/services/ui-callbacks.js';

const srcDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const OWNER = 'services/ui-callbacks.js';

const jsFiles = (dir) =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) return jsFiles(path);
        return entry.name.endsWith('.js') ? [path] : [];
    });

const sources = jsFiles(srcDir).map((file) => ({
    name: relative(srcDir, file),
    text: readFileSync(file, 'utf8')
}));

test('UI コールバックの持ち主は src/services/ui-callbacks.js だけ', () => {
    assert.ok(sources.length > 10, `src を読めていない: ${srcDir}`);

    const problems = [];

    const setters = sources
        .filter((source) => /export function set\w*UICallbacks\b/.test(source.text))
        .map((source) => source.name);
    for (const name of setters.filter((name) => name !== OWNER)) {
        problems.push(`${name} が自前の setUICallbacks を export している`);
    }

    const callbackState = /^let (updateAll|saveGame|showAutopilotReport|showVoyageModalInProgress|updateAutopilotUI);/gm;
    for (const source of sources) {
        for (const match of source.text.matchAll(callbackState)) {
            problems.push(`${source.name} がモジュール先頭で let ${match[1]} を持っている`);
        }
    }

    assert.deepStrictEqual(
        problems,
        [],
        'UI コールバックは src/services/ui-callbacks.js の ui オブジェクト 1 つが持ち、' +
            'src/game.js が起動時に 1 回だけ差し込む。モジュールごとの setter と let を消し、ui.<name> を読むこと: ' +
            problems.join(' / ')
    );
});

test('service が読む UI コールバックはすべて game.js が差し込む', () => {
    const reads = new Set();
    for (const source of sources) {
        if (source.name === OWNER) continue;
        for (const match of source.text.matchAll(/(?<![\w-])ui\.([A-Za-z_$][\w$]*)/g)) reads.add(match[1]);
    }
    assert.ok(reads.size > 0, 'ui.<name> の読み取りを 1 つも見つけられなかった');

    const unknown = [...reads].filter((name) => !(name in ui)).sort();
    assert.deepStrictEqual(
        unknown,
        [],
        'ui に無い名前を読んでいる（呼んでも何も起きない）。src/services/ui-callbacks.js の ui に足すこと: ' +
            unknown.join(', ')
    );

    const game = sources.find((source) => source.name === 'game.js');
    assert.ok(game, 'src/game.js を読めなかった');
    const install = game.text.match(/setUICallbacks\(\{([\s\S]*?)\}\)/);
    assert.ok(install, 'src/game.js が setUICallbacks({ ... }) を 1 回だけ呼ぶこと');
    const installed = new Set(
        install[1]
            .split(',')
            .map((entry) => entry.trim())
            .filter(Boolean)
    );
    const missing = [...reads].filter((name) => !installed.has(name)).sort();
    assert.deepStrictEqual(
        missing,
        [],
        'service が呼ぶのに src/game.js が差し込んでいないコールバック（起動しても null のまま）: ' +
            missing.join(', ')
    );
});
