#!/usr/bin/env bash
# Usage: ./set-ca.sh 0xYourTokenAddress
# Sets $BALLAST's contract address on Vercel production and redeploys. The site shows it in the footer.
set -euo pipefail
CA="${1:?usage: ./set-ca.sh 0x...}"
[[ "$CA" =~ ^0x[0-9a-fA-F]{40}$ ]] || { echo "Not an EVM address: $CA"; exit 1; }
npx -y vercel env rm NEXT_PUBLIC_TOKEN_CA production -y >/dev/null 2>&1 || true
printf '%s' "$CA" | npx -y vercel env add NEXT_PUBLIC_TOKEN_CA production
npx -y vercel deploy --prod --yes
echo "CA set: $CA"
