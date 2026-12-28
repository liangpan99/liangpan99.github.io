// These five public projects are also the basis of the star count on the CV.
export const projects = {
    lighto1: 'lightorigins/Light-O1',
    lightnav: 'lightorigins/LightNav-0',
    tokenhsi: 'liangpan99/TokenHSI',
    interscene: 'liangpan99/InterScene',
    samcon: 'liangpan99/SamCon'
};

const xId = '1125388445403115521';
const isCount = n => Number.isSafeInteger(n) && n >= 0;

async function getJSON(url) {
    const response = await fetch(url, {
        cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
    return response.json();
}

export async function followers() {
    // FxEmbed's public profile endpoint works without a browser-side API key.
    const { user } = await getJSON(`https://api.fxtwitter.com/2/profile/id:${xId}`);
    if (user?.id !== xId || !isCount(user.followers)) throw new Error('Invalid X profile');
    return user.followers;
}

export async function stars() {
    const results = await Promise.all(Object.entries(projects).map(async ([key, repo]) => {
        const data = await getJSON('https://api.github.com/repos/' + repo);
        if (data.full_name?.toLowerCase() !== repo.toLowerCase() || !isCount(data.stargazers_count)) {
            throw new Error('Invalid GitHub response for ' + repo);
        }
        return [key, data.stargazers_count];
    }));
    return Object.fromEntries(results);
}

export function displayStats(stats, page) {
    function show(id, value) {
        const node = page.getElementById(id);
        if (node && isCount(value)) node.textContent = value.toLocaleString('en-US');
    }

    show('profile-citations', stats?.citations);
    show('profile-followers', stats?.followers);
    const keys = Object.keys(projects);
    // Never mix dates or display a partial sum after a rate limit.
    if (keys.every(key => isCount(stats?.stars?.[key]))) {
        for (const key of keys) show(key + '-stars', stats.stars[key]);
        show('profile-stars', keys.reduce((sum, key) => sum + stats.stars[key], 0));
    }
}

export async function refreshStats(page, snapshotURL) {
    // A slower snapshot must never overwrite a successful per-visit response.
    const live = {};
    await Promise.allSettled([
        getJSON(snapshotURL).then(saved => displayStats({ ...saved, ...live }, page)),
        followers().then(value => { live.followers = value; displayStats(live, page); }),
        stars().then(value => { live.stars = value; displayStats(live, page); })
    ]);
}

if (typeof document !== 'undefined') {
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
    const snapshot = local ? './profile-stats.json'
        : 'https://raw.githubusercontent.com/liangpan99/liangpan99.github.io/profile-stats/profile-stats.json';
    refreshStats(document, snapshot);
    window.addEventListener('pageshow', event => {
        if (event.persisted) refreshStats(document, snapshot);
    });
}
