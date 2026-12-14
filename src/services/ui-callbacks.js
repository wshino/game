// The UI functions the services call. src/game.js installs them once, at startup,
// and every service reads them from here.

export const ui = {
    updateAll: null,
    saveGame: null,
    showVoyageModalInProgress: null,
    showAutopilotReport: null,
    updateAutopilotUI: null
};

export function setUICallbacks(callbacks) {
    Object.assign(ui, callbacks);
}
