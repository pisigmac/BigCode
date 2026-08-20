#!/usr/bin/env bash
set -e

echo "Building client bundle..."
npm run build:client

echo "Building server code..."
npm run build:server

echo "Building desktop code..."
npm run build:desktop

echo "Build complete."
