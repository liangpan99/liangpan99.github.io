# liangpan99.github.io
## Profile counters

Each page load requests the five repositories in `js/profile.js` from GitHub
and the public X profile from FxEmbed. No credentials are sent. A successful
live result takes priority over the cached count, including when a count drops.

The **Refresh profile stats** workflow runs on setup, twice an hour, and on
manual dispatch. It reads the All column of Liang Pan's public Google Scholar
profile and refreshes backup counts for GitHub and X. Only changed values are
committed to `profile-stats.json` on the separate `profile-stats` branch.
This needs Actions enabled and `contents: write` for the workflow. The homepage
reads that branch via raw.githubusercontent.com. Schedules, provider caches
and CDN caching can add delay. A failed source keeps its last good value.
If both live data and the snapshot are unavailable, HTML defaults remain.

For a local preview with Node.js 22.7+:

```sh
node --test .github/scripts/profile.test.mjs
node .github/scripts/update-stats.mjs
python3 -m http.server 56262 --bind 127.0.0.1
```

Open http://127.0.0.1:56262/ and rerun the update command to refresh the
ignored local snapshot. If the site or default branch moves, check the URLs
in the module and the workflow triggers. For stale counts, check the last
workflow run for provider warnings and whether scheduled runs are enabled.
