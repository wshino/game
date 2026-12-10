import { test } from 'node:test';
import assert from 'node:assert';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// drive.mjs is the harness the verify-game skill drives the page with, so its
// page selection is proven here instead of by hand.

const drive = fileURLToPath(new URL('../.cursor/skills/verify-game/drive.mjs', import.meta.url));

function run(args) {
    return new Promise(resolve => {
        const child = spawn(process.execPath, [drive, ...args]);
        let stdout = '';
        let stderr = '';
        child.stdout.on('data', chunk => { stdout += chunk; });
        child.stderr.on('data', chunk => { stderr += chunk; });
        child.on('close', code => resolve({ code, stdout, stderr }));
    });
}

function serveTargets(targets) {
    const server = createServer((request, response) => {
        response.writeHead(200, { 'content-type': 'application/json' });
        response.end(JSON.stringify(targets));
    });
    return new Promise(resolve => {
        server.listen(0, () => resolve({
            port: server.address().port,
            close: () => new Promise(done => server.close(done))
        }));
    });
}

test('drive.mjs は引数が足りないと usage を出して exit 2', async () => {
    const { code, stderr } = await run(['9223']);

    assert.strictEqual(code, 2);
    assert.match(stderr, /usage: drive\.mjs/);
});

test('drive.mjs は未知のコマンドを Chrome を待たずに exit 2', async () => {
    const { code, stderr } = await run(['1', 'bogus', 'x']);

    assert.strictEqual(code, 2);
    assert.match(stderr, /unknown command: bogus/);
});

test('drive.mjs は index.html 以外の page しか無ければ掴まずに exit 1', async () => {
    // 9223 が埋まっていると Chrome は [::1] に退避して別ブラウザの page を返す。
    const server = await serveTargets([
        { type: 'page', url: 'https://platform.claude.com/oauth/code/success?app=claude-code' },
        { type: 'iframe', url: 'https://accounts.google.com/RotateCookiesPage' }
    ]);

    try {
        const { code, stderr } = await run([String(server.port), 'eval', '1 + 1']);

        assert.strictEqual(code, 1);
        assert.match(stderr, new RegExp(`no index.html page on port ${server.port}`));
        assert.match(stderr, /platform\.claude\.com/);
        assert.doesNotMatch(stderr, /RotateCookiesPage/);
    } finally {
        await server.close();
    }
});

test('drive.mjs は DevTools が居ないポートで node のスタックではなく理由を出す', async () => {
    const server = await serveTargets([]);
    const port = server.port;
    await server.close();

    const { code, stderr } = await run([String(port), 'eval', '1 + 1']);

    assert.strictEqual(code, 1);
    assert.match(stderr, new RegExp(`no DevTools endpoint on port ${port}`));
    assert.match(stderr, /remote-debugging-port/);
});
