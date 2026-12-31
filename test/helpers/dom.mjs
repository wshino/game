// The browser globals the modules under test touch. One definition, installed
// by every test file before it imports a module.

export const domOperations = {
    classChanges: [],
    reset() {
        this.classChanges = [];
    }
};

const element = () => ({
    textContent: '',
    innerHTML: '',
    appendChild: () => {},
    remove: () => {},
    scrollTop: 0,
    scrollHeight: 0,
    style: {},
    classList: {
        add: (name) => {
            domOperations.classChanges.push({ action: 'add', class: name });
        },
        remove: (name) => {
            domOperations.classChanges.push({ action: 'remove', class: name });
        }
    },
    querySelectorAll: () => [],
    querySelector: () => ({ addEventListener: () => {} })
});

const installStorage = () => {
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
};

const installWindow = () => {
    global.window = { addEventListener: () => {} };
};

// Plain document: every id is a fresh element, nothing is remembered.
export function installDom() {
    installStorage();
    installWindow();
    global.document = {
        getElementById: () => element(),
        querySelector: () => element(),
        createElement: () => element(),
        body: { appendChild: () => {} }
    };
}

const createSvgElement = (tagName) => {
    const attributes = {};
    const children = [];
    return {
        tagName,
        attributes,
        children,
        setAttribute(name, value) {
            attributes[name] = value;
        },
        getAttribute(name) {
            return attributes[name];
        },
        appendChild(child) {
            children.push(child);
        },
        get textContent() {
            return attributes._textContent || '';
        },
        set textContent(value) {
            attributes._textContent = value;
        }
    };
};

// SVG document: getElementById remembers the element it handed out, so the
// voyage map tests can inspect what the page drew.
export function installSvgDom() {
    installStorage();
    installWindow();
    global.document = {
        mockElements: {},
        getElementById(id) {
            if (!this.mockElements[id]) {
                this.mockElements[id] = createSvgElement('div');
                this.mockElements[id].id = id;
            }
            return this.mockElements[id];
        },
        querySelector: () => createSvgElement('div'),
        createElement: (tag) => createSvgElement(tag),
        createElementNS: (ns, tag) => createSvgElement(tag),
        body: { appendChild: () => {}, children: [] }
    };
}
