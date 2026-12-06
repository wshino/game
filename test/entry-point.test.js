import { test } from 'node:test';
import assert from 'node:assert';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('../', import.meta.url).pathname;
const TEST_DIR = join(ROOT, 'test');

function listTestFiles() {
    return readdirSync(TEST_DIR)
        .filter(name => name.endsWith('.test.js'))
        .map(name => join(TEST_DIR, name));
}

test('テストは検証対象のモジュールを src から直接 import する', () => {
    const offenders = [];
    for (const file of listTestFiles()) {
        const text = readFileSync(file, 'utf8');
        for (const [, specifier] of text.matchAll(/from\s+'(\.[^']*)'/g)) {
            if (!specifier.startsWith('../src/')) {
                offenders.push(`${relative(ROOT, file)} -> ${specifier}`);
            }
        }
    }

    assert.deepStrictEqual(
        offenders,
        [],
        `テストは src のモジュールを直接 import すること（再 export する中継ファイルを作らない）: ${offenders.join(', ')}`
    );
});

test('リポジトリ直下に退避したソースのコピーが無い', () => {
    const offenders = readdirSync(ROOT).filter(name => /\.(backup|bak|old|orig)$/.test(name));

    assert.deepStrictEqual(
        offenders,
        [],
        `直下の退避コピーは最新のコードと食い違い、エージェントがそれを写す。消すこと: ${offenders.join(', ')}`
    );
});
