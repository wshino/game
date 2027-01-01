import { test } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gameState } from '../src/core/game-state.js';

const readDoc = (rel) => readFileSync(
    fileURLToPath(new URL(`../${rel}`, import.meta.url)),
    'utf8'
);
const project = readDoc('openspec/project.md');
const readme = readDoc('README.md');
const specsReadme = readDoc('openspec/specs/README.md');

test('openspec/project.md の保存先は実装どおり localStorage', () => {
    assert.ok(
        !/No persistence/i.test(project),
        'セーブは localStorage に残る。消えた前提の記述を戻さないこと'
    );
    assert.match(project, /localStorage/, '保存先は localStorage と書くこと');
});

test('openspec/project.md はセーブ/ロード実装済みと書く', () => {
    assert.ok(
        !/Save\/Load system:\s*✗/.test(project),
        'save-service.js は保存と読み込みを実装している。未実装の記述を戻さないこと'
    );
    assert.match(project, /Save\/Load system:\s*✓ Implemented/, 'Save/Load は実装済みと書くこと');
});

test('openspec/project.md は npm test を案内する', () => {
    assert.ok(
        !/no automated tests/i.test(project),
        'test/*.test.js と npm test がある。自動テストなしの記述を戻さないこと'
    );
    assert.match(project, /npm test/, 'テスト手順は npm test を案内すること');
});

test('openspec/project.md の開始資金が gameState.gold と一致する', () => {
    const match = project.match(/Starting Capital\*\*:\s*([\d,]+)\s*Gold/);
    assert.ok(match, 'Starting Capital の行が見つからない');
    assert.strictEqual(
        Number(match[1].replace(/,/g, '')),
        gameState.gold,
        '開始資金は src/core/game-state.js の gameState.gold に合わせること'
    );
});

test('README.md の開始資金が gameState.gold と一致する', () => {
    const match = readme.match(/初期資金は([\d,]+)ゴールド/);
    assert.ok(match, 'README.md に初期資金の行が見つからない');
    assert.strictEqual(
        Number(match[1].replace(/,/g, '')),
        gameState.gold,
        'README.md の開始資金は src/core/game-state.js の gameState.gold に合わせること'
    );
});

test('openspec/specs/README.md の開始資金が gameState.gold と一致する', () => {
    const match = specsReadme.match(/初期状態[^\n]*?([\d,]+)G/);
    assert.ok(match, 'openspec/specs/README.md に初期状態の行が見つからない');
    assert.strictEqual(
        Number(match[1].replace(/,/g, '')),
        gameState.gold,
        'openspec/specs/README.md の開始資金は src/core/game-state.js の gameState.gold に合わせること'
    );
});
