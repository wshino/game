import { test } from 'node:test';
import assert from 'node:assert';
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');

const jsFiles = (dir) =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) return jsFiles(path);
        return entry.name.endsWith('.js') ? [path] : [];
    });

const nameWords = (name) =>
    name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().match(/[a-z]+/g) ?? [];

const restates = (comment, name) => {
    const nameTokens = nameWords(name);
    if (nameTokens.length < 2) return false;
    const commentTokens = comment.toLowerCase().match(/[a-z]+/g) ?? [];
    const extra = commentTokens.filter((word) => !nameTokens.includes(word));
    return nameTokens.every((word) => commentTokens.includes(word)) && extra.length <= 2;
};

test('宣言の名前を言い換えただけのコメントを置かない', () => {
    const offenders = [];

    for (const file of jsFiles(SRC_DIR)) {
        const lines = readFileSync(file, 'utf8').split('\n');
        lines.forEach((line, index) => {
            const text = line.trim();
            if (!text.startsWith('//')) return;
            const comment = text.slice(2).trim();
            if (!comment) return;

            let next = index + 1;
            while (next < lines.length && lines[next].trim() === '') next++;
            if (next >= lines.length) return;

            const declaration = lines[next].trim();
            const match =
                declaration.match(/^(?:export\s+)?function\s+([A-Za-z_$][\w$]*)/) ??
                declaration.match(/^(?:export\s+)?(?:const|let)\s+([A-Za-z_$][\w$]*)\s*=/);
            if (!match || !restates(comment, match[1])) return;

            offenders.push(`${relative(SRC_DIR, file)}:${index + 1} // ${comment}`);
        });
    }

    assert.deepStrictEqual(
        offenders,
        [],
        '宣言の名前を言い換えただけのコメントは消すこと（名前で足りる）: ' + offenders.join(' / ')
    );
});
