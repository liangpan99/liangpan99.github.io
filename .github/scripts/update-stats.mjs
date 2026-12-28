import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { stars, followers } from '../../js/profile.js';

export function parseCitations(html) {
    const table = html.match(/<table\b[^>]*\bid=["']gsc_rsb_st["'][^>]*>([\s\S]*?)<\/table>/i)?.[1];
    const row = table?.match(/<tr\b[^>]*>\s*<td\b[\s\S]*?<\/tr>/i)?.[0];
    const cells = [...(row || '').matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)]
        .map(match => match[1].replace(/<[^>]*>/g, '').trim());
    if (!/id=["']gsc_prf_in["'][^>]*>\s*Liang Pan\s*</i.test(html) ||
        !/>\s*All\s*<\/th>/i.test(table || '') || cells[0] !== 'Citations' ||
        !/^(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)$/.test(cells[1] || '')) {
        throw new Error('Scholar profile or all-time citations unavailable');
    }
    const total = Number(cells[1].replaceAll(',', ''));
    if (!Number.isSafeInteger(total) || total < 1) throw new Error('Invalid citation count');
    return total;
}

async function citations() {
    const response = await fetch('https://scholar.google.com/citations?user=B5rO1jcAAAAJ&hl=en',
        { signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error('Scholar HTTP ' + response.status);
    return parseCitations(await response.text());
}

export async function update(previous, sources) {
    const next = { ...previous };
    const names = Object.keys(sources);
    const results = await Promise.allSettled(names.map(key => sources[key]()));
    results.forEach((result, i) => {
        const key = names[i];
        if (result.status === 'fulfilled') next[key] = result.value;
        else console.warn(`::warning::${key} unavailable, keeping previous value: ${result.reason.message}`);
    });
    return next;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const path = process.argv[2] || 'profile-stats.json';
    const previous = JSON.parse(await readFile(path, 'utf8').catch(error => {
        if (error.code === 'ENOENT') return '{}';
        throw error;
    }));
    const next = await update(previous, { citations, followers, stars });
    if (!Object.keys(next).length) throw new Error('No profile data available');
    await writeFile(path, JSON.stringify(next, null, 2) + '\n');
}
