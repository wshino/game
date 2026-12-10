#!/usr/bin/env node
// Drives the running game page over the Chrome DevTools Protocol.
//   node drive.mjs <cdp-port> eval "<javascript expression>"
//   node drive.mjs <cdp-port> shot <file.png>
// Prints the evaluated value as JSON, or the screenshot path.

import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const [port, command, argument] = process.argv.slice(2);
if (!port || !command || !argument) {
    console.error('usage: drive.mjs <cdp-port> eval "<expression>" | shot <file.png>');
    process.exit(2);
}

if (typeof WebSocket !== 'function') {
    console.error(`drive.mjs needs Node 22 or newer for the global WebSocket; this is ${process.version}`);
    process.exit(2);
}

let targets;
try {
    targets = await (await fetch(`http://localhost:${port}/json/list`)).json();
} catch (error) {
    console.error(`no DevTools endpoint on port ${port} (${error.message}); start Chrome with --remote-debugging-port=${port}`);
    process.exit(1);
}

// Chrome falls back to [::1] and keeps printing "DevTools listening" when the port is taken,
// so match the game page by URL instead of taking whatever page comes first.
const pages = targets.filter(target => target.type === 'page');
const page = pages.find(target => target.url.includes('index.html'));
if (!page) {
    const urls = pages.map(target => target.url).join(', ') || 'none';
    console.error(`no index.html page on port ${port}; page targets: ${urls}`);
    process.exit(1);
}

const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = () => reject(new Error(`cannot connect to ${page.webSocketDebuggerUrl}`));
});

let nextId = 0;
const pending = new Map();
socket.onmessage = event => {
    const message = JSON.parse(event.data);
    const settle = pending.get(message.id);
    if (!settle) return;
    pending.delete(message.id);
    if (message.error) settle.reject(new Error(JSON.stringify(message.error)));
    else settle.resolve(message.result);
};

function send(method, params = {}) {
    const id = ++nextId;
    socket.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}

let exitCode = 0;
if (command === 'eval') {
    const { result, exceptionDetails } = await send('Runtime.evaluate', {
        expression: argument,
        returnByValue: true,
        awaitPromise: true
    });
    if (exceptionDetails) {
        console.error(exceptionDetails.exception?.description ?? exceptionDetails.text);
        exitCode = 1;
    } else {
        console.log(JSON.stringify(result.value));
    }
} else if (command === 'shot') {
    const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
    mkdirSync(dirname(argument), { recursive: true });
    writeFileSync(argument, Buffer.from(data, 'base64'));
    console.log(argument);
} else {
    console.error(`unknown command: ${command}`);
    exitCode = 2;
}

socket.close();
process.exit(exitCode);
