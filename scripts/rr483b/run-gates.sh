#!/usr/bin/env bash
# RR-483b · run every gate of the build script locally (no next build, no seed), one by one, and report each exit code.
cd "$(dirname "$0")/../.."
run() { echo "=== $*"; "$@" 2>&1 | grep -v "npm warn" | tail -6; echo "exit ${PIPESTATUS[0]}"; }
run node scripts/gates/rr400-health-gate.mjs
run node scripts/seo/fork-hygiene-gate.mjs
run npx tsx scripts/items/rule7-gate.mts
run npx tsx scripts/items/conformance-gate.mts
run npx tsx scripts/seed-key-check.ts
run npx tsx scripts/rr423/rr423-gate.mts
run npx tsx scripts/gates/rr450-french-gate.mts
run node scripts/seo/uniqueness-gate.mjs
run npx tsx scripts/gates/rr456-word-rule.mts
run npx tsx scripts/gates/rr483-french-gate.mts
run npx tsx scripts/gates/rr483b-french-gate.mts
run npx tsx scripts/gates/rr483c-french-gate.mts
run npx tsx scripts/rr483c/trial-text.test.mts
run npx tsc --noEmit
