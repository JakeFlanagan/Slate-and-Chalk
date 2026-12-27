#!/bin/sh
# Copies what Next's standalone server needs beside it: static assets, public files, migrations.
set -e
cd "$(dirname "$0")/.."
mkdir -p .next/standalone/.next
[ -d public ] && cp -r public .next/standalone/
cp -r .next/static .next/standalone/.next/
rm -rf .next/standalone/drizzle && cp -r drizzle .next/standalone/drizzle
mkdir -p .next/standalone/packs && rm -rf .next/standalone/packs/curricula && cp -r packs/curricula .next/standalone/packs/curricula
rm -rf .next/standalone/plan-packs && cp -r plan-packs .next/standalone/plan-packs
rm -rf .next/standalone/content && cp -r content .next/standalone/content
