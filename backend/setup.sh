#!/usr/bin/env bash
# One-time local setup (Linux / WSL Ubuntu):  bash backend/setup.sh you@example.com 'strong-password'
# Downloads PocketBase (tested v0.40.6) into backend/ and creates the superuser. Binary and pb_data are git-ignored.
set -e
cd "$(dirname "$0")"
V=0.40.6
[ -n "$1" ] && [ -n "$2" ] || { echo "usage: bash backend/setup.sh <email> <password>"; exit 1; }
if [ ! -x ./pocketbase ]; then
  curl -fL -o pb.zip "https://github.com/pocketbase/pocketbase/releases/download/v$V/pocketbase_${V}_linux_amd64.zip" \
    || { echo "download failed: get the linux_amd64 zip from pocketbase.io manually and unzip the 'pocketbase' file into backend/"; exit 1; }
  unzip -o -q pb.zip pocketbase && rm pb.zip && chmod +x pocketbase
fi
./pocketbase superuser upsert "$1" "$2" --dir=./pb_data --migrationsDir=./pb_migrations
echo "OK. Start it with: npm run backend"
