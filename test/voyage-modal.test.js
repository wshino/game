import { test } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const source = readFileSync(
    fileURLToPath(new URL('../src/services/voyage-service.js', import.meta.url)),
    'utf8'
);

test('航海モーダルの HTML は 1 か所だけで組み立てる', () => {
    const copies = source.match(/<g id="landmasses"/g) ?? [];

    assert.strictEqual(
        copies.length,
        1,
        '航海モーダルの HTML を showVoyageModal と showVoyageModalInProgress に 2 つ書かない。' +
            '1 つの renderVoyageModal にまとめ、違う値だけ引数で渡すこと: ' +
            `${copies.length} 個`
    );
});
