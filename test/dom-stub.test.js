import { test } from 'node:test';
import assert from 'node:assert';
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const testDir = dirname(fileURLToPath(import.meta.url));

const testFiles = (dir) =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) return testFiles(path);
        return entry.name.endsWith('.test.js') ? [path] : [];
    });

// `global.document = ...` and friends, at any indentation, outside a comment.
const BROWSER_GLOBAL = /^\s*global\.(document|window|localStorage)\s*=/;

test('ブラウザのグローバルは test/helpers/dom.mjs だけが定義する', () => {
    const files = testFiles(testDir);
    assert.ok(files.length > 0, `テストを 1 つも見つけられなかった: ${testDir}`);

    const offenders = [];
    for (const file of files) {
        const lines = readFileSync(file, 'utf8').split('\n');
        lines.forEach((line, index) => {
            if (!BROWSER_GLOBAL.test(line)) return;
            if (line.trim().startsWith('//')) return;
            offenders.push(`${relative(testDir, file)}:${index + 1}`);
        });
    }

    assert.deepStrictEqual(
        offenders,
        [],
        'ブラウザのグローバルは test/helpers/dom.mjs の installDom() / installSvgDom() を呼んで用意すること。' +
            'テストごとに手で書くと、同じスタブが少しずつ食い違って増える: ' +
            offenders.join(', ')
    );
});
