#!/usr/bin/env bash
set -e

echo "Building client bundle..."
npm run build:client

echo "Building server code..."
npm run build:server

echo "Build complete."
