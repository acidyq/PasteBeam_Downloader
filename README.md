# PasteBeam Downloader

A web-based video downloader application that replicates the core functionality of pastedownload.com. PasteBeam Downloader lets you download videos from popular platforms like YouTube, TikTok, Instagram, Facebook, Vimeo, Twitter, and more.

## Features

- **Simple Interface**: Clean, mobile-friendly UI with a single input field for video URLs
- **Multiple Platforms**: Supports YouTube, TikTok, Instagram, Facebook, Vimeo, Twitter/X, Dailymotion, and Twitch
- **Multiple Formats**: Download videos in various qualities (8K to 240p) and audio formats (MP3, M4A, etc.)
- **Real-time Processing**: Fast video information extraction and format detection
- **Error Handling**: Comprehensive error messages for unsupported URLs or failed downloads
- **Legal Compliance**: Built-in warnings about copyright and usage restrictions

## Supported Platforms

- YouTube (youtube.com, youtu.be)
- TikTok (tiktok.com)
- Instagram (instagram.com)
- Facebook (facebook.com)
- Vimeo (vimeo.com)
- Twitter/X (twitter.com, x.com)
- Dailymotion (dailymotion.com)
- Twitch (twitch.tv)

## Installation

1. Clone or download this repository
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the server:
   ```bash
   npm start
   ```
   For development with auto-reload:
   ```bash
   npm run dev
   ```

## Usage

1. Open your browser and navigate to `http://localhost:3000`
2. Paste a video URL from any supported platform
3. Click "Get Download Links" or press Enter
4. Choose your preferred video quality or audio format
5. Click the download button to save the file

## API Endpoints

- `GET /` - Main application page
- `POST /api/video-info` - Extract video information and download links
- `GET /api/health` - Health check endpoint

## Technical Stack

- **Backend**: Node.js with Express
- **Video Processing**: yt-dlp-wrap (Python yt-dlp wrapper)
- **Frontend**: Vanilla JavaScript, HTML5, CSS3
- **Security**: Helmet.js for security headers
- **CORS**: Enabled for cross-origin requests

## Dependencies

- express: Web framework
- yt-dlp-wrap: Video extraction library
- cors: Cross-origin resource sharing
- helmet: Security middleware
- url-regex: URL validation
- multer: File upload handling

## Legal Notice & Privacy Policy

This tool is for personal use only. Please respect copyright laws and only download content you have permission to use.

### Privacy & Security
- No user data, URLs, or video information is stored on our servers
- All processing is done in real-time and discarded after response
- We recommend using this tool responsibly and in accordance with platform terms of service
- The developers are not responsible for any misuse of this application

### Content Responsibility
Users are solely responsible for:
- Verifying they have permission to download content
- Ensuring compliance with copyright laws
- Following their local jurisdiction's laws

## Development

The application consists of:
- `server.js` - Express server with API endpoints
- `public/index.html` - Main HTML structure
- `public/styles.css` - Responsive CSS styling
- `public/script.js` - Frontend JavaScript functionality

## License

MIT License - see LICENSE file for details.
