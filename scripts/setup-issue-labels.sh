#!/bin/bash
# One-time (maintainers): creates the labels the issue workflow uses. Needs the GitHub CLI:  gh auth login
# Run from anywhere:  bash scripts/setup-issue-labels.sh
set -e
REPO="${1:-Akataria27/MC_TierList}"
gh label create "needs-review" --repo "$REPO" --color FBCA04 --description "New request, not looked at by a maintainer yet" --force
gh label create "approved"     --repo "$REPO" --color 0E8A16 --description "A maintainer confirmed it: OK to work on" --force
gh label create "bug"          --repo "$REPO" --color D73A4A --description "Something is broken" --force
gh label create "feature"      --repo "$REPO" --color 1D76DB --description "Something new" --force
gh label create "look"         --repo "$REPO" --color 8957E5 --description "Colours, layout, pictures" --force
echo "Labels ready on $REPO"
