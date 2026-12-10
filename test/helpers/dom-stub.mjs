// The DOM the load path touches: the log list addLog appends to, and nothing else.
const element = () => ({
    textContent: '',
    innerHTML: '',
    appendChild: () => {},
    scrollTop: 0,
    scrollHeight: 0
});

export function installDomStub() {
    global.document = { getElementById: element, createElement: element };
    global.window = { addEventListener: () => {} };
}
