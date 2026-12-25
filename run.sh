#!/usr/bin/env bash
set -euo pipefail

MODE="${1:-production}"

case "$MODE" in
  development|staging|production)
    ;;
  *)
    echo "Usage: ./run.sh [development|staging|production]" >&2
    exit 1
    ;;
esac

echo "[1/4] Typechecking with tsc --noEmit..."
npm run lint

echo "[2/4] Running Vitest edge-case and timing-budget tests..."
npm test

echo "[3/4] Building Vite bundle in mode: ${MODE}..."
npx vite build --mode "$MODE"

echo "[4/4] Starting Vite preview server..."
npm run preview
