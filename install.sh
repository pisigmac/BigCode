#!/usr/bin/env bash
set -e

echo "=== Agent Collaboration Terminal Bootstrapper ==="

# Check Node.js prerequisite
if ! command -v node >/dev/null 2>&1; then
    echo "Error: Node.js is not installed or not available in PATH." >&2
    exit 1
fi

# Check npm prerequisite
if ! command -v npm >/dev/null 2>&1; then
    echo "Error: npm is not installed or not available in PATH." >&2
    exit 1
fi

echo "Node.js version: $(node -v)"
echo "npm version: $(npm -v)"

echo "Installing dependencies..."
npm install

echo "Building application..."
./scripts/build.sh

echo "Starting ACT..."
npm start
