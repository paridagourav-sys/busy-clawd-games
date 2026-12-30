#!/usr/bin/env bash
# Merges what is new in busy-clawd into the branch that is checked out, as one merge commit: .github/upstream.sh <upstream ref>
# Runs nothing that comes from there. Ends with 3 if there is a conflict that somebody has to look at, and names the files.
set -euo pipefail
from=$1
ours=$(git rev-parse HEAD)
manifests=(.claude-plugin/plugin.json .claude-plugin/marketplace.json)

git merge --no-commit --no-ff "$from" >&2 || true
[ -f "$(git rev-parse --git-path MERGE_HEAD)" ] || { echo "Nothing to merge, or it could not begin" >&2; exit 1; }
# Our name, version and description stay. Only which Claude Code he needs is theirs to say.
git checkout "$ours" -- "${manifests[@]}" README.md
# His readme is kept beside ours, with its pictures and links as they are from there.
{
  printf '%s\n\n%s\n' '# busy-clawd' '> This is the original README of [busy-clawd](https://github.com/samyin999/busy-clawd) by samyin999, kept for everything he can do. To install the gaming edition, see [its own README](../README.md).'
  git show "$from:README.md" | tail -n +2 | sed -e 's#src="docs/#src="#g' -e 's#](docs/#](#g' -e 's#](LICENSE)#](../LICENSE)#g'
} > docs/busy-clawd.md
git add docs/busy-clawd.md
left=$(git diff --name-only --diff-filter=U)
if [ -n "$left" ]; then echo "$left"; git merge --abort; exit 3; fi

version=$(git show "$from:.claude-plugin/plugin.json" | node -p 'JSON.parse(require("fs").readFileSync(0)).version')
engine=$(git show "$from:.claude-plugin/plugin.json" | node -p 'JSON.parse(require("fs").readFileSync(0)).engines["claude-code"]')
VERSION=$version ENGINE=$engine node - <<'JS'
const fs = require('fs')
const { VERSION, ENGINE } = process.env
const file = '.claude-plugin/plugin.json'
const text = fs.readFileSync(file, 'utf8')
const [major, minor, patch] = JSON.parse(text).version.split('.').map(Number)
const next = `${major}.${minor}.${patch + 1}`
// Without a new version nobody who has it installed would get the update.
fs.writeFileSync(file, text.replace(/"version": "[^"]*"/, () => `"version": "${next}"`).replace(/"claude-code": "[^"]*"/, () => `"claude-code": ${JSON.stringify(ENGINE)}`))
const log = fs.readFileSync('CHANGELOG.md', 'utf8')
fs.writeFileSync('CHANGELOG.md', log.replace('# Changelog\n', () => `# Changelog\n\n## ${next}\n\nBrings in busy-clawd ${VERSION}.\n`))
JS
# The state of a plugin goes by its name, so new files have to have ours.
{ grep -rlE "'busy-clawd'|'busy-clawd:make'" hooks types || true; } | while IFS= read -r file; do
  perl -pi -e "s/'busy-clawd'/'busy-clawd-games'/g; s/'busy-clawd:make'/'busy-clawd-games:make'/g" "$file"
done
git add -A
git commit -q -m "Bring in busy-clawd $version"
echo "$version"
