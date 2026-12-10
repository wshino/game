import { test, beforeEach } from 'node:test';
import assert from 'node:assert';

global.localStorage = {
    data: {},
    getItem(key) {
        return this.data[key] || null;
    },
    setItem(key, value) {
        this.data[key] = value;
    },
    removeItem(key) {
        delete this.data[key];
    },
    clear() {
        this.data = {};
    }
};

global.document = {
    getElementById: () => ({
        textContent: '',
        innerHTML: '',
        appendChild: () => {},
        scrollTop: 0,
        scrollHeight: 0
    }),
    createElement: () => ({
        textContent: '',
        innerHTML: '',
        appendChild: () => {}
    })
};

global.window = {
    addEventListener: () => {}
};

const { gameState, gameStateDefaults } = await import('../src/core/game-state.js');
const { portInventory } = await import('../src/core/game-state.js');
const { saveGame, loadGame } = await import('../src/services/save-service.js');
const { initializePortInventory } = await import('../src/services/port-service.js');

// A value of the same shape as the default that no default can equal, so a
// field the loader forgets shows up as a difference.
function distinctValue(value) {
    if (Array.isArray(value)) {
        return ['loaded'];
    }
    if (value === null) {
        return 'loaded';
    }
    if (typeof value === 'number') {
        return value + 7;
    }
    if (typeof value === 'string') {
        return `${value}-loaded`;
    }
    if (typeof value === 'boolean') {
        return !value;
    }
    if (typeof value === 'object') {
        const changed = {};
        for (const [key, nested] of Object.entries(value)) {
            changed[key] = distinctValue(nested);
        }
        return Object.keys(changed).length > 0 ? changed : { loaded: true };
    }
    return value;
}

function resetGameState() {
    for (const key of Object.keys(gameState)) {
        delete gameState[key];
    }
    Object.assign(gameState, structuredClone(gameStateDefaults));
    initializePortInventory();
}

function resetState() {
    global.localStorage.clear();
    resetGameState();
}

beforeEach(resetState);

test('セーブした gameState の全フィールドがロードで戻る', () => {
    const saved = distinctValue(gameStateDefaults);
    // These two flags resume timers on load; the voyage and autopilot tests own them.
    saved.isVoyaging = false;
    saved.autopilotActive = false;

    Object.assign(gameState, saved);
    saveGame();
    resetGameState();

    assert.strictEqual(loadGame(), true, 'セーブデータがあればロードは成功する');

    const loaded = structuredClone(gameState);
    const logsAfterLoad = loaded.logs.slice(saved.logs.length);
    delete loaded.logs;
    const expected = structuredClone(saved);
    delete expected.logs;

    assert.deepStrictEqual(loaded, expected);
    assert.deepStrictEqual(saved.logs, ['loaded'], 'ロード前のログは 1 件');
    assert.strictEqual(logsAfterLoad.length, 1, 'ロード時に 1 行だけログが足される');
    assert.match(logsAfterLoad[0], /前回のセーブデータを読み込みました/, 'ロードしたことを知らせる行');
});

test('港の在庫もセーブした値で戻る', () => {
    gameState.currentPort = 'lisbon';
    saveGame();
    portInventory.lisbon.wine = 3;
    portInventory.venice.spices = 0;
    saveGame();
    resetGameState();

    assert.strictEqual(loadGame(), true);

    assert.strictEqual(portInventory.lisbon.wine, 3, 'セーブした在庫が戻る');
    assert.strictEqual(portInventory.venice.spices > 0, true, '記録の無い商品は最大在庫で埋まる');
});

test('フィールドの無い古いセーブは既定値で埋まる', () => {
    global.localStorage.setItem('daikokaiGameSave', JSON.stringify({ gold: 5 }));

    assert.strictEqual(loadGame(), true, 'セーブデータがあればロードは成功する');

    assert.strictEqual(gameState.gold, 5, 'セーブにある値は残る');
    assert.deepStrictEqual(gameState.portDisasters, gameStateDefaults.portDisasters, '無い枝は既定値で埋まる');
    assert.deepStrictEqual(gameState.achievements, gameStateDefaults.achievements);
    assert.deepStrictEqual(gameState.statistics, gameStateDefaults.statistics);
});

test('古いセーブから埋めた既定値は既定値表と実体を共有しない', () => {
    global.localStorage.setItem('daikokaiGameSave', JSON.stringify({ gold: 5 }));
    assert.strictEqual(loadGame(), true);

    gameState.portDisasters.lisbon = { type: 'earthquake', startDay: 100, remainingDays: 10 };
    gameState.statistics.goodsTraded.wine = 5;

    assert.strictEqual(gameStateDefaults.portDisasters.lisbon, null, 'ゲームの書き込みで既定値表が汚れない');
    assert.strictEqual(gameStateDefaults.statistics.goodsTraded.wine, 0);

    resetGameState();
    assert.strictEqual(loadGame(), true);
    assert.deepStrictEqual(gameState.portDisasters, gameStateDefaults.portDisasters, '2 回目のロードも汚れていない既定値から始まる');
});
