#!/usr/bin/env bash
# Acceptance: no code path calls IG/TikTok/X APIs with user credentials.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
# Flag patterns that look like credentialed social API clients / OAuth tokens for those platforms.
# Allow public profile URLs and deep links.
if rg -n --glob '!**/node_modules/**' --glob '!**/docs/**' --glob '!**/scripts/check-no-social-creds.sh' \
  -e 'instagram\.com/oauth' \
  -e 'api\.instagram\.com' \
  -e 'graph\.instagram\.com' \
  -e 'api\.tiktok\.com' \
  -e 'open\.tiktokapis\.com' \
  -e 'api\.twitter\.com' \
  -e 'api\.x\.com' \
  -e 'IG_ACCESS_TOKEN|TIKTOK_ACCESS_TOKEN|TWITTER_ACCESS_TOKEN|X_ACCESS_TOKEN' \
  -e 'social.*(password|passwd|secret).*store' \
  "$root"; then
  echo "FAIL: possible social credential / API usage found" >&2
  exit 1
fi
echo "OK: no credentialed Instagram/TikTok/X API paths detected"
