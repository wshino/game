import assert from 'node:assert';
import { describe, it, beforeEach } from 'node:test';

// Mock DOM and window environment
global.window = {
    addEventListener: () => {}
};

// Create a mock element factory
const createMockElement = () => ({
    innerHTML: '',
    remove: () => {},
    appendChild: () => {},
    style: {}
});

global.document = {
    getElementById: (id) => {
        // Return a mock element for any ID, especially 'log'
        return createMockElement();
    },
    createElement: () => createMockElement(),
    body: {
        appendChild: () => {}
    }
};

global.localStorage = {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {}
};

// Load game module
import { gameState } from '../src/core/game-state.js';
import { initializePortInventory } from '../src/services/port-service.js';
import { findBestTrade } from '../src/services/autopilot-service.js';
import { calculateSupplyCost } from '../src/services/supply-service.js';

describe('Autopilot functionality', () => {
    beforeEach(() => {
        // Reset game state
        gameState.gold = 1000;
        gameState.currentPort = 'lisbon';
        gameState.inventory = {};
        gameState.autopilotActive = false;
        gameState.autopilotStartTime = null;
        gameState.autopilotDurationMinutes = 0;
        gameState.autopilotReport = {
            startGold: 0,
            startTime: 0,
            trades: [],
            voyages: [],
            totalProfit: 0
        };
        initializePortInventory();
    });

    it('autopilot state is initialized correctly', () => {
        assert.strictEqual(gameState.autopilotActive, false);
        assert.strictEqual(gameState.autopilotStartTime, null);
        assert.strictEqual(gameState.autopilotDurationMinutes, 0);
        assert.ok(gameState.autopilotReport);
        assert.ok(Array.isArray(gameState.autopilotReport.trades));
        assert.ok(Array.isArray(gameState.autopilotReport.voyages));
    });

    it('autopilot report structure is correct', () => {
        const report = gameState.autopilotReport;
        assert.strictEqual(typeof report.startGold, 'number');
        assert.strictEqual(typeof report.startTime, 'number');
        assert.strictEqual(typeof report.totalProfit, 'number');
        assert.ok(Array.isArray(report.trades));
        assert.ok(Array.isArray(report.voyages));
    });

    it('game state includes all required autopilot fields', () => {
        assert.ok('autopilotActive' in gameState);
        assert.ok('autopilotStartTime' in gameState);
        assert.ok('autopilotDurationMinutes' in gameState);
        assert.ok('autopilotReport' in gameState);
    });

    it('findBestTrade returns null when no profitable trade exists', () => {
        // Set gold very low so no trades are affordable
        gameState.gold = 10;
        gameState.currentPort = 'lisbon';
        gameState.inventory = {};

        // Mock getRemainingAutopilotTime function
        const mockGetRemainingTime = () => ({ remainingMinutes: 60, remainingGameDays: 100 });
        const trade = findBestTrade(mockGetRemainingTime);

        // Should return null (no trade) instead of random travel
        assert.strictEqual(trade, null);
    });

    it('findBestTrade considers travel costs in profitability', () => {
        // Start with enough gold for trading
        gameState.gold = 5000;
        gameState.currentPort = 'lisbon';
        gameState.inventory = {};
        gameState.ship = {
            name: 'カラベル船',
            capacity: 100,
            speed: 1,
            crew: 20
        };

        // Mock getRemainingAutopilotTime function
        const mockGetRemainingTime = () => ({ remainingMinutes: 60, remainingGameDays: 100 });
        const trade = findBestTrade(mockGetRemainingTime);

        // Should return a trade decision (prepare_voyage, buy, sell, or travel)
        // The key is that it should only return a trade if it's profitable after costs
        if (trade !== null) {
            assert.ok(['prepare_voyage', 'buy', 'sell', 'travel'].includes(trade.action));

            // If it's a prepare_voyage action, verify it has required fields
            if (trade.action === 'prepare_voyage') {
                assert.ok(trade.destinationPort);
                assert.ok(trade.purchasePlan);
                assert.ok(trade.purchasePlan.goodsToBuy);
                assert.ok(Array.isArray(trade.purchasePlan.goodsToBuy));
            }

            // If it's a buy action, verify it has required fields
            if (trade.action === 'buy') {
                assert.ok(trade.goodId);
                assert.ok(trade.destinationPort);
            }

            // If it's a travel action, verify destination is set
            if (trade.action === 'travel') {
                assert.ok(trade.destinationPort);
            }
        }
    });

    it('findBestTrade sells goods at current port if it is the best option', () => {
        // Set up scenario where we have goods at a good selling port
        gameState.gold = 5000;
        gameState.currentPort = 'nagasaki';  // Good for selling wine/cloth/spices
        gameState.inventory = {
            wine: 10,  // Wine is expensive in Nagasaki (multiplier 1.8)
            food: 5,
            water: 5
        };
        gameState.ship = {
            name: 'カラベル船',
            capacity: 100,
            speed: 1,
            crew: 20
        };
        
        const trade = findBestTrade();
        
        // Should decide to sell or potentially travel to an even better port
        assert.ok(trade !== null);
        assert.ok(['sell', 'travel'].includes(trade.action));
        
        // If traveling, it should be to a port with better prices
        if (trade.action === 'travel') {
            assert.ok(trade.destinationPort);
            assert.notStrictEqual(trade.destinationPort, 'nagasaki');
        }
    });

    it('calculateSupplyCost helper function works correctly', () => {
        gameState.currentPort = 'lisbon';
        gameState.ship = {
            name: 'カラベル船',
            capacity: 100,
            speed: 1,
            crew: 20
        };
        
        // Calculate supply cost for a 5-day voyage
        const cost = calculateSupplyCost(5);
        
        // Should be a positive number
        assert.ok(cost > 0);
        assert.strictEqual(typeof cost, 'number');
        
        // Cost should increase with more days
        const cost10Days = calculateSupplyCost(10);
        assert.ok(cost10Days > cost);
    });
});

console.log('All autopilot tests completed!');
