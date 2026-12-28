#!/usr/bin/env bash
set -euo pipefail

# Only the generated JSON goes on this branch. Never change the Pages branch.
ref=refs/heads/profile-stats
data="$RUNNER_TEMP/profile-stats.json"
parent=""
branch=$(git ls-remote --heads origin "$ref")
if [[ -n "$branch" ]]; then
    git fetch --depth=1 origin "$ref"
    git show FETCH_HEAD:profile-stats.json > "$data"
    parent=$(git rev-parse FETCH_HEAD)
fi

node .github/scripts/update-stats.mjs "$data"
blob=$(git hash-object -w "$data")
tree=$(printf '100644 blob %s\tprofile-stats.json\n' "$blob" | git mktree)
if [[ -n "$parent" ]] && [[ "$tree" == "$(git rev-parse 'FETCH_HEAD^{tree}')" ]]; then
    echo 'Profile counts unchanged'
    exit 0
fi

commit=$(git -c user.name='github-actions[bot]' \
    -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
    commit-tree "$tree" ${parent:+-p "$parent"} -m 'Refresh public profile counts')
git push origin "$commit:$ref"
