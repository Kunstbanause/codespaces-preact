#!/bin/bash
set -e
echo "Building project..."
npm run build
echo "Deploying to surge..."
surge dist --domain alert-jar.surge.sh
echo "Done!"
