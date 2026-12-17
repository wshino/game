import { test } from 'node:test';
import assert from 'node:assert';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative, resolve, sep } from 'node:path';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const TEST_DIR = join(ROOT, 'test');
const ALLOWED_DIRS = [join(ROOT, 'src'), TEST_DIR];

// Static ESM imports: `from '...'`, the side-effect form `import '...'` and the
// dynamic form `import('...')`. Both quote styles count; single quotes only would
// let a double-quoted relay through.
const IMPORT_SPECIFIER_RE = /(?:\bfrom\s*|\bimport\s*\(?\s*)(['"])(\.[^'"]*)\1/g;

// Comments may talk about imports (this file does), so drop them before scanning.
// Newlines are kept so a reported line still matches the file on disk.
function stripComments(text) {
    return text
        .replace(/\/\*[\s\S]*?\*\//g, comment => comment.replace(/[^\n]/g, ''))
        .replace(/(^|[^:])\/\/[^\n]*/g, '$1');
}

function listTestFiles(dir = TEST_DIR) {
    return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) {
            return listTestFiles(path);
        }
        return entry.name.endsWith('.test.js') ? [path] : [];
    });
}

// A test may import from src/ (the module under test) or from test/ (local helpers
// and fixtures). Anything else, such as a re-export relay at the repo root, is an
// entry point other than src.
function isAllowedFrom(testFile, specifier) {
    const target = resolve(dirname(testFile), specifier);
    return ALLOWED_DIRS.some(dir => target === dir || target.startsWith(dir + sep));
}

test('テストは検証対象のモジュールを src から直接 import する', () => {
    const testFiles = listTestFiles();
    assert.ok(
        testFiles.length > 0,
        `テストを 1 件も見つけられなかった（走査先がずれている）: ${TEST_DIR}`
    );

    const offenders = [];
    for (const file of testFiles) {
        const text = stripComments(readFileSync(file, 'utf8'));
        for (const match of text.matchAll(IMPORT_SPECIFIER_RE)) {
            const specifier = match[2];
            if (!isAllowedFrom(file, specifier)) {
                const line = text.slice(0, match.index).split('\n').length;
                offenders.push(`${relative(ROOT, file)}:${line} -> ${specifier}`);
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
