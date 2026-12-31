import { test } from 'node:test';
import assert from 'node:assert';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const SRC_DIR = new URL('../src/', import.meta.url).pathname;
const ROOT_DIR = new URL('../', import.meta.url).pathname;

function listRootScripts() {
    return readdirSync(ROOT_DIR)
        .filter(entry => entry.endsWith('.js'))
        .map(entry => join(ROOT_DIR, entry));
}

function listJsFiles(dir) {
    const files = [];
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) {
            files.push(...listJsFiles(path));
        } else if (entry.name.endsWith('.js')) {
            files.push(path);
        }
    }
    return files;
}

test('src と直下のスクリプトが ESM だけで書かれている', () => {
    const offenders = [...listJsFiles(SRC_DIR), ...listRootScripts()]
        .filter(file => /^\s*(module\.exports|exports\.)/m.test(readFileSync(file, 'utf8')))
        .map(file => relative(ROOT_DIR, file));

    assert.deepStrictEqual(
        offenders,
        [],
        `package.json は "type": "module" なので CommonJS の export は誰も読まない。export 文だけを残すこと: ${offenders.join(', ')}`
    );
});
