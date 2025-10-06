#!/bin/bash

echo "🚀 Setting up Paste Downloader..."

# Check if Homebrew is installed
if ! command -v brew &> /dev/null; then
    echo "📦 Installing Homebrew..."
    /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
fi

# Install Node.js
if ! command -v node &> /dev/null; then
    echo "📦 Installing Node.js..."
    brew install node
fi

# Install Python (required for yt-dlp)
if ! command -v python3 &> /dev/null; then
    echo "🐍 Installing Python..."
    brew install python
fi

# Install yt-dlp
if ! command -v yt-dlp &> /dev/null; then
    echo "📹 Installing yt-dlp..."
    pip3 install yt-dlp
fi

# Install npm dependencies
echo "📦 Installing npm dependencies..."
npm install

echo "✅ Setup complete!"
echo ""
echo "To start the application:"
echo "  npm start"
echo ""
echo "Then open http://localhost:3000 in your browser"
