import { test } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VERSION } from '../src/core/version.js';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));

test('VERSION は package.json の version から導く', () => {
    const source = readFileSync(join(ROOT, 'src/core/version.js'), 'utf8');
    const literal = source.match(/['"`]\d+\.\d+\.\d+['"`]/);

    assert.strictEqual(
        literal,
        null,
        `バージョンは package.json の version を読むこと（手で同期しない）: ${literal?.[0]}`
    );
    assert.strictEqual(VERSION, pkg.version);
});
