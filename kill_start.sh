#!/bin/bash

# Load NVM
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"

# Kill any existing server processes
echo "Stopping existing server..."
pkill -f "node server.js" || echo "No existing server found"

# Wait a moment for processes to fully terminate
sleep 2

# Start the server
echo "Starting server..."
node server.js > server.log 2>&1 &
echo "Server started. Check server.log for details."
