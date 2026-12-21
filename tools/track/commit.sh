#!/usr/bin/env bash
# Apply the readings of a tracker run to the newest main, check, commit and push (GitHub Actions, track-prices.yml).
#   tools/track/commit.sh <readings.json> <YYYY-MM-DD> [--dry-run]
# The tracker may change only data/parts/; the build then regenerates what depends on it (plan data, plan pages, the
# bridge copies, the home page facts). Nothing is pushed unless the build, the component check, every node test and
# the pipeline gate pass on the result. If main moved meanwhile, the readings are applied again to the new main
# (the shops are not asked twice).
set -euo pipefail
READINGS="$1"; TODAY="$2"; DRY="${3:-}"
SUMMARY="${GITHUB_STEP_SUMMARY:-/dev/null}"

for attempt in 1 2 3; do
  git fetch -q origin main
  git reset -q --hard origin/main
  git clean -qfd -- data/parts

  node tools/track/track.mjs --readings "$READINGS" --today "$TODAY" $( [ "$attempt" = 1 ] && echo --summary "$SUMMARY" )

  outside=$(git status --porcelain --untracked-files=all | cut -c4- | grep -v '^data/parts/' || true)
  if [ -n "$outside" ]; then
    echo "::error::the tracker changed files outside data/parts/:"; echo "$outside"; exit 1
  fi

  node tools/build.mjs
  node tools/check-components.mjs
  node --test tests/*.test.mjs
  node tools/pipeline.mjs --check
  node tools/build.mjs
  git add -A
  if git diff --cached --quiet; then echo "No changes."; exit 0; fi
  git diff --cached --stat

  if [ "$DRY" = "--dry-run" ]; then echo "Dry run: nothing pushed."; exit 0; fi
  git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
    commit -q -m "Price check ${TODAY}: data/parts (tracker)" -m "Automated by .github/workflows/track-prices.yml, run ${GITHUB_RUN_ID:-local}. See data/parts/_history/${TODAY}.json."
  if git push -q origin HEAD:main; then echo "Pushed to main."; exit 0; fi
  echo "main moved; applying the readings again (attempt $attempt)"; sleep $((attempt * 10))
done
echo "::error::could not push after 3 attempts"; exit 1
