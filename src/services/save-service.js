import { gameState, gameStateDefaults, portInventory } from '../core/game-state.js';
import { ports, shipUpgrades, inventorySettings, goods } from '../core/constants.js';
import { addLog } from '../utils/logger.js';
import { initializePortInventory, refreshPortInventory } from './port-service.js';
import { completeVoyageCore, checkAndTriggerDisasters } from './voyage-service.js';
import { updateDisasters, getActiveDisaster } from './disaster-service.js';
import {
    simulateOfflineAutopilot,
    runAutopilotCycle,
    startAutopilotTimer,
    checkAutopilotTimeout,
    getRemainingAutopilotTime,
    executeAutopilotDecision
} from './autopilot-service.js';

let updateAll;
let showVoyageModalInProgress;

// Set UI callback functions (call this from main game initialization)
export function setUICallbacks(updateAllFn, showVoyageModalInProgressFn) {
    updateAll = updateAllFn;
    showVoyageModalInProgress = showVoyageModalInProgressFn;
}

// Save game to localStorage
export function saveGame() {
    try {
        const saveData = {
            ...gameState,
            portInventory: portInventory
        };
        localStorage.setItem('daikokaiGameSave', JSON.stringify(saveData));
    } catch (e) {
        console.error('セーブに失敗しました:', e);
    }
}

let saveTimeout = null;
export function saveGameDebounced() {
    if (saveTimeout) {
        clearTimeout(saveTimeout);
    }
    saveTimeout = setTimeout(() => {
        saveGame();
        saveTimeout = null;
    }, 500);
}

function isPlainObject(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// Every field of gameStateDefaults survives a save/load, so a new field needs
// no code here. Unknown keys in an old or newer save are kept as they are.
// A branch the save lacks is cloned, so gameState never aliases gameStateDefaults.
function mergeDefaults(defaults, saved) {
    if (!isPlainObject(defaults) || !isPlainObject(saved)) {
        return saved === undefined ? structuredClone(defaults) : saved;
    }

    const merged = { ...saved };
    for (const key of Object.keys(defaults)) {
        merged[key] = mergeDefaults(defaults[key], saved[key]);
    }
    return merged;
}

// The one field the defaults table does not own: shipUpgrades is the source of
// truth for ship stats, so the merged ship is replaced with the current definition.
function applyShipDefinition(savedShip) {
    if (!savedShip) {
        return;
    }

    const latestShipDef = shipUpgrades.find(s => s.name === savedShip.name);
    if (!latestShipDef) {
        return;
    }

    gameState.ship = {
        ...latestShipDef,
        crew: savedShip.crew ?? latestShipDef.crew,
        durability: savedShip.durability ?? latestShipDef.maxDurability,
        maxDurability: latestShipDef.maxDurability,
        combatPower: latestShipDef.combatPower,
        speedBonus: savedShip.speedBonus ?? 0
    };
}

function applySavedPortInventory(savedPortInventory) {
    if (!savedPortInventory) {
        initializePortInventory();
        return;
    }

    for (const portId in savedPortInventory) {
        portInventory[portId] = savedPortInventory[portId];
    }

    for (const portId in ports) {
        if (!portInventory[portId]) {
            portInventory[portId] = {};
        }

        const maxStock = inventorySettings[ports[portId].size].maxStock;
        for (const goodId in goods) {
            if (!portInventory[portId][goodId]) {
                portInventory[portId][goodId] = maxStock;
            }
        }
    }
}

function renderSavedLogs() {
    const logDiv = document.getElementById('game-log');
    logDiv.innerHTML = '';
    for (const log of gameState.logs) {
        const p = document.createElement('p');
        p.textContent = log;
        logDiv.appendChild(p);
    }
}

// Load game from localStorage
export function loadGame() {
    try {
        const saved = localStorage.getItem('daikokaiGameSave');
        if (!saved) {
            return false;
        }

        const { portInventory: savedPortInventory, ...loadedState } = JSON.parse(saved);

        Object.assign(gameState, mergeDefaults(gameStateDefaults, loadedState));
        applyShipDefinition(loadedState.ship);
        // Old saves without statistics got maxGold = gold from the hand-written
        // loader; keep that so a load never lowers the recorded best.
        gameState.statistics.maxGold = Math.max(gameState.statistics.maxGold, gameState.gold);
        applySavedPortInventory(savedPortInventory);
        renderSavedLogs();

        addLog('💾 前回のセーブデータを読み込みました！');

        checkAndUpdateVoyageProgress();
        checkAndUpdateAutopilotProgress();
        return true;
    } catch (e) {
        console.error('ロードに失敗しました:', e);
    }
    return false;
}

// Check if a voyage is in progress and update based on real-time elapsed
function checkAndUpdateVoyageProgress() {
    // Validate voyage state - if any critical data is missing, cancel the voyage
    if (!gameState.isVoyaging || !gameState.voyageStartTime || !gameState.voyageDestinationPort) {
        if (gameState.isVoyaging) {
            gameState.isVoyaging = false;
            gameState.voyageStartTime = null;
            gameState.voyageStartPort = null;
            gameState.voyageDestinationPort = null;
            gameState.voyageEstimatedDays = null;
            gameState.voyageActualDays = null;
            gameState.voyageWeatherHistory = [];
            saveGame();
        }
        return;
    }

    // Ensure voyageStartPort exists (for backward compatibility with old saves)
    if (!gameState.voyageStartPort) {
        gameState.isVoyaging = false;
        gameState.voyageStartTime = null;
        gameState.voyageStartPort = null;
        gameState.voyageDestinationPort = null;
        gameState.voyageEstimatedDays = null;
        gameState.voyageActualDays = null;
        gameState.voyageWeatherHistory = [];
        saveGame();
        return;
    }

    const TIME_PER_DAY = 15000; // 15 seconds per game day
    const now = Date.now();
    const elapsedRealTime = now - gameState.voyageStartTime;
    const elapsedGameDays = Math.floor(elapsedRealTime / TIME_PER_DAY);

    // Check if voyage is complete
    const requiredDays = gameState.voyageActualDays || gameState.voyageEstimatedDays;
    if (elapsedGameDays >= requiredDays) {
        // Voyage is complete - finish it immediately
        completeVoyageImmediately(requiredDays);
    } else {
        // Voyage is still in progress - show modal
        const fromPort = ports[gameState.voyageStartPort].name;
        const toPort = ports[gameState.voyageDestinationPort].name;
        if (showVoyageModalInProgress) {
            showVoyageModalInProgress(fromPort, toPort, elapsedGameDays, requiredDays);
        }
    }
}

// Complete voyage immediately (for when returning to game after voyage finished)
function completeVoyageImmediately(actualDays) {
    const destinationPortId = gameState.voyageDestinationPort;

    // Use shared core logic
    completeVoyageCore(destinationPortId, actualDays);

    // Save and update UI immediately (no modal to close)
    saveGame();
    if (updateAll) {
        updateAll();
    }
}

// Check if autopilot is active and resume after page reload
function checkAndUpdateAutopilotProgress() {
    if (!gameState.autopilotActive || !gameState.autopilotStartTime) {
        return;
    }

    const now = Date.now();
    const elapsedRealTime = now - gameState.autopilotStartTime;
    const elapsedMinutes = elapsedRealTime / 60000;

    // If autopilot duration has not elapsed, simulate offline progress
    if (elapsedMinutes < gameState.autopilotDurationMinutes) {
        addLog('🤖 オートパイロット再開中...');

        // Simulate offline autopilot progress with dependencies
        const executorWithDeps = () => executeAutopilotDecision(getRemainingAutopilotTime);
        const summary = simulateOfflineAutopilot(elapsedMinutes, checkAutopilotTimeout, executorWithDeps);

        // Show offline progress details
        const profit = summary.goldEnd - summary.goldStart;
        const profitSign = profit >= 0 ? '+' : '';
        addLog(`📊 オフライン中の進捗: 取引${summary.tradesCompleted}回、航海${summary.voyagesCompleted}回、利益${profitSign}${profit}G`);

        // If autopilot is still active after simulation, resume the loop
        if (gameState.autopilotActive) {
            addLog(`🤖 オートパイロットを再開しました (残り: ${Math.round(gameState.autopilotDurationMinutes - elapsedMinutes)}分)`);
            startAutopilotTimer();
            runAutopilotCycle(checkAutopilotTimeout, executorWithDeps);
        }

        // Save and update after simulation
        saveGame();
        if (updateAll) {
            updateAll();
        }
    } else {
        // Autopilot duration has elapsed while offline - it should have stopped
        // The simulateOfflineAutopilot will handle stopping it properly
        addLog('🤖 オフライン中にオートパイロットが完了しました');

        const executorWithDeps = () => executeAutopilotDecision(getRemainingAutopilotTime);
        const summary = simulateOfflineAutopilot(gameState.autopilotDurationMinutes, checkAutopilotTimeout, executorWithDeps);

        // Show offline progress details
        const profit = summary.goldEnd - summary.goldStart;
        const profitSign = profit >= 0 ? '+' : '';
        addLog(`📊 オフライン中の進捗: 取引${summary.tradesCompleted}回、航海${summary.voyagesCompleted}回、利益${profitSign}${profit}G`);

        // Save and update
        saveGame();
        if (updateAll) {
            updateAll();
        }
    }
}

// Rest for one day to replenish port inventory
export function restOneDay() {
    if (gameState.isVoyaging) {
        addLog('❌ 航海中は休息できません');
        return;
    }

    // Advance time by 1 day
    gameState.gameTime += 1;

    // Refresh port inventory
    refreshPortInventory(1);

    // Update existing disasters and check for new ones
    updateDisasters(1);
    checkAndTriggerDisasters(1);

    // Check if current port has a disaster
    const disaster = getActiveDisaster(gameState.currentPort);

    // Add log
    addLog(`🌙 1日休息しました（${gameState.gameTime}日目）`);
    addLog(`✨ 港の在庫が補充されました`);

    if (disaster) {
        addLog(`${disaster.info.emoji} この港は${disaster.info.name}の被害を受けている（残り${disaster.remainingDays}日）`);
    }

    // Update UI
    if (updateAll) {
        updateAll();
    }
}

// Clear save data and reload
export function clearSave() {
    if (confirm('セーブデータを削除して最初からやり直しますか？')) {
        localStorage.removeItem('daikokaiGameSave');
        location.reload();
    }
}

// CommonJS support for tests
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        saveGame,
        loadGame,
        clearSave,
        restOneDay,
        setUICallbacks
    };
}
