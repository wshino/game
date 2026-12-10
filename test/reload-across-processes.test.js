import { test } from 'node:test';
import assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const probe = join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'reload-probe.mjs');

function runProbe(mode, saveFile) {
    const out = execFileSync(process.execPath, [probe, mode, saveFile], { encoding: 'utf8' });
    return mode === 'load' ? JSON.parse(out) : null;
}

// The bug this guards against (#111) only shows up when the process that saves
// and the process that loads are different: a load that misses a field looks
// fine in-process because gameState still holds the value it was given.
test('保存した gameState は別プロセスでのロードでも戻る', () => {
    const dir = mkdtempSync(join(tmpdir(), 'game-reload-'));
    const saveFile = join(dir, 'save.json');

    try {
        runProbe('save', saveFile);
        const { loaded, gameState } = runProbe('load', saveFile);

        assert.strictEqual(loaded, true, 'セーブデータがあればロードは成功する');
        assert.deepStrictEqual(
            gameState.portDisasters.lisbon,
            { type: 'earthquake', startDay: 100, remainingDays: 10 },
            '天災はリロードで消えない'
        );
        assert.strictEqual(gameState.statistics.disastersWitnessed, 1, '目撃数の統計も戻る');
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
});
