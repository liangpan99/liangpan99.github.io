import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCitations, update } from './update-stats.mjs';
import { displayStats, refreshStats, projects } from '../../js/profile.js';

const sample = `<div id="gsc_prf_in">Liang Pan</div>
    <table id="gsc_rsb_st"><thead><tr><th></th><th>All</th><th>Since 2021</th></tr></thead>
    <tbody><tr><td><a>Citations</a></td><td>1,234</td><td>891</td></tr>
    <tr><td>h-index</td><td>12</td></tr></tbody></table>`;

test('read all-time citations only and reject unexpected Scholar pages', () => {
    assert.equal(parseCitations(sample), 1234);
    for (const invalid of ['captcha', '0', 'N/A', '']) {
        assert.throws(() => parseCitations(sample.replace('1,234', invalid)));
    }
    assert.throws(() => parseCitations(sample.replace('Liang Pan', 'Someone Else')));
    assert.throws(() => parseCitations(sample.replace('Citations', 'h-index')));
});

test('a source outage preserves its own last count while others can decrease', async () => {
    const old = { citations: 600, followers: 1131 };
    const next = await update(old, {
        citations: async () => { throw new Error('test outage'); },
        followers: async () => 1129
    });
    assert.deepEqual(next, { citations: 600, followers: 1129 });
});

function fixture() {
    const fields = { 'profile-stars': { textContent: '1,838' } };
    const page = { getElementById(id) { return fields[id] ??= {}; } };
    return { page, read: key => fields[key]?.textContent };
}

test('invalid responses cannot replace the HTML or produce a partial total', () => {
    const { page, read } = fixture();
    displayStats({ stars: { lightnav: 40 }, citations: '0', followers: -1 }, page);
    assert.equal(read('profile-stars'), '1,838');
    assert.equal(read('profile-followers'), undefined);
    assert.equal(read('profile-citations'), undefined);
});

test('live counts win over slower snapshot, even when lower', async t => {
    const { page, read } = fixture();
    t.mock.method(globalThis, 'fetch', async url => {
        if (url === 'snapshot') {
            await new Promise(resolve => setImmediate(resolve));
            return Response.json({ citations: 601, followers: 1900,
                stars: Object.fromEntries(Object.keys(projects).map(k => [k, 300])) });
        }
        if (url.includes('fxtwitter')) return Response.json({user: {id:'1125388445403115521', followers:1132}});
        return Response.json({ full_name: url.split('/repos/')[1], stargazers_count: 210 });
    });
    await refreshStats(page, 'snapshot');
    assert.equal(read('profile-stars'), '1,050');
    assert.equal(read('tokenhsi-stars'), '210');
    assert.equal(read('profile-followers'), '1,132');
    assert.equal(read('profile-citations'), '601');
});

test('rate limits and missing accounts use the snapshot', async t => {
    const { page, read } = fixture();
    t.mock.method(globalThis, 'fetch', async url => {
        if (url === 'snapshot') return Response.json({ citations: 603, followers: 1151,
            stars: Object.fromEntries(Object.keys(projects).map(k => [k, 380])) });
        if (url.includes('fxtwitter')) return Response.json({user: {id:'wrong', followers:1}});
        if (url.endsWith('/SamCon')) return new Response(null, {status:403});
        return Response.json({ full_name: url.split('/repos/')[1], stargazers_count: 999 });
    });
    await refreshStats(page, 'snapshot');
    assert.equal(read('profile-stars'), '1,900');
    assert.equal(read('profile-followers'), '1,151');
    assert.equal(read('profile-citations'), '603');
});
