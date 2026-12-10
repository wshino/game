// One half of a save/load cycle, run in its own process so the two halves
// cannot share module state. localStorage is backed by the file argument.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const [mode, file] = process.argv.slice(2);

global.localStorage = {
    getItem: () => (existsSync(file) ? readFileSync(file, 'utf8') : null),
    setItem: (key, value) => writeFileSync(file, value),
    removeItem: () => {}
};

global.document = {
    getElementById: () => ({ textContent: '', innerHTML: '', appendChild: () => {} }),
    createElement: () => ({ textContent: '', innerHTML: '', appendChild: () => {} })
};

const { gameState } = await import('../../src/core/game-state.js');
const { saveGame, loadGame } = await import('../../src/services/save-service.js');

if (mode === 'save') {
    gameState.portDisasters.lisbon = { type: 'earthquake', startDay: 100, remainingDays: 10 };
    gameState.statistics.disastersWitnessed = 1;
    saveGame();
} else {
    const loaded = loadGame();
    process.stdout.write(JSON.stringify({ loaded, gameState: { ...gameState } }));
}
