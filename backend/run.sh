#!/usr/bin/env bash
# Usage: ./backend/run.sh   (expects ./pocketbase binary in backend/, download from pocketbase.io)
cd "$(dirname "$0")"
./pocketbase serve --http=0.0.0.0:8090 --dir=./pb_data --hooksDir=./pb_hooks --migrationsDir=./pb_migrations
