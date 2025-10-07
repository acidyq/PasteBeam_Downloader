const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn } = require('child_process');
const YTDlpWrap = require('yt-dlp-wrap').default;
const urlRegex = require('url-regex');

const app = express();
const PORT = process.env.PORT || 4002;

// Initialize yt-dlp wrapper with correct binary path
const ytDlpWrap = new YTDlpWrap('/Users/acydyca/Library/Python/3.9/bin/yt-dlp');
const fsPromises = fs.promises;

const audioDownloadProfiles = [
  {
    key: 'mp3',
    label: 'MP3',
    note: 'High quality (320 kbps)',
    abr: 320
  },
  {
    key: 'wav',
    label: 'WAV',
    note: 'Uncompressed PCM',
    abr: null
  },
  {
    key: 'flac',
    label: 'FLAC',
    note: 'Lossless compression',
    abr: null
  },
  {
    key: 'm4a',
    label: 'M4A',
    note: 'AAC (256 kbps)',
    abr: 256
  }
];

// Middleware
app.use(helmet({
  contentSecurityPolicy: false // Allow inline scripts for our frontend
}));
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Serve the main page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// API endpoint to get video info
app.post('/api/video-info', async (req, res) => {
  try {
    const { url } = req.body;
    
    // Validate URL
    if (!url || !urlRegex().test(url)) {
      return res.status(400).json({ 
        error: 'Invalid URL provided. Please enter a valid video URL.' 
      });
    }

    // Check if URL is from supported platforms
    const supportedPlatforms = [
      'youtube.com', 'youtu.be', 'tiktok.com', 'instagram.com', 
      'facebook.com', 'vimeo.com', 'twitter.com', 'x.com',
      'dailymotion.com', 'twitch.tv'
    ];
    
    const isSupported = supportedPlatforms.some(platform => 
      url.toLowerCase().includes(platform)
    );

    if (!isSupported) {
      return res.status(400).json({
        error: 'Platform not supported. Supported platforms: YouTube, TikTok, Instagram, Facebook, Vimeo, Twitter/X, Dailymotion, Twitch'
      });
    }

    // Force audio+video merging with explicit format selection
    const options = [
      '--no-warnings',
      '--no-playlist',
      '--socket-timeout', '30', // Add timeout to prevent hanging
      '--user-agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      '--format', 'bestvideo[height<=1080]+bestaudio/best[height<=1080]'
    ];

    // Add timeout handling for yt-dlp operations
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Video processing timeout - the video may be unavailable or the platform is experiencing issues')), 45000); // 45 second timeout
    });

    const videoInfo = await Promise.race([
      ytDlpWrap.getVideoInfo([...options, url]),
      timeoutPromise
    ]);
    
    // Extract only complete video formats with audio included
    const formats = videoInfo.formats || [];
    
    // Filter for formats that already have both video and audio
    const completeFormats = formats.filter(format => {
      const hasVideo = format.vcodec && format.vcodec !== 'none';
      const hasAudio = format.acodec && format.acodec !== 'none';
      const withinCap = !format.height || format.height <= 1080;
      return hasVideo && hasAudio && withinCap;
    });

    const videoFormats = completeFormats
      .slice(0, 5) // Limit to top 5 complete formats
      .map(format => ({
        format_id: format.format_id,
        ext: format.ext || 'mp4',
        quality: format.height ? `${format.height}p` : 'Unknown',
        filesize: format.filesize || format.filesize_approx,
        url: format.url,
        vcodec: format.vcodec,
        acodec: format.acodec,
        fps: format.fps,
        format_note: 'Video + Audio'
      }));

    const isYouTubeSource = Boolean(
      videoInfo?.extractor?.toLowerCase().includes('youtube') ||
      videoInfo?.extractor_key?.toLowerCase().includes('youtube') ||
      (url && /youtube\.com|youtu\.be/.test(url.toLowerCase()))
    );

    const audioFormats = isYouTubeSource
      ? audioDownloadProfiles.map(profile => ({
          format_id: profile.key,
          ext: profile.key,
          label: profile.label,
          abr: profile.abr,
          format_note: profile.note,
          url: `/api/audio-download?format=${profile.key}&source=${encodeURIComponent(url)}`,
          dynamic: true
        }))
      : [];

    const primaryThumbnail = videoInfo.thumbnail
      || (Array.isArray(videoInfo.thumbnails) && videoInfo.thumbnails.length > 0
        ? videoInfo.thumbnails[videoInfo.thumbnails.length - 1].url
        : null);

    const uploaderName = videoInfo.uploader
      || videoInfo.channel
      || videoInfo.artist
      || videoInfo.uploader_id
      || null;

    const response = {
      title: videoInfo.title || videoInfo.fulltitle || null,
      thumbnail: primaryThumbnail,
      duration: Number.isFinite(videoInfo.duration) ? videoInfo.duration : null,
      uploader: uploaderName,
      view_count: videoInfo.view_count || videoInfo.play_count || null,
      upload_date: videoInfo.upload_date,
      videoFormats: videoFormats.sort((a, b) => {
        const heightA = parseInt(a.quality) || 0;
        const heightB = parseInt(b.quality) || 0;
        return heightB - heightA; // Sort by quality descending
      }),
      audioFormats: isYouTubeSource ? audioFormats : []
    };

    res.json(response);

  } catch (error) {
    console.error('Error processing video:', error);
    
    if (error.message.includes('Video unavailable')) {
      return res.status(404).json({
        error: 'Video not found or is private. Please check the URL and try again.'
      });
    }
    
    if (error.message.includes('Unsupported URL')) {
      return res.status(400).json({
        error: 'This video platform is not supported or the URL format is invalid.'
      });
    }

    if (error.message.includes('Unable to extract')) {
      return res.status(400).json({
        error: 'Unable to extract video information. This may be due to platform restrictions, age-gated content, or the video being private/deleted.'
      });
    }


    res.status(500).json({
      error: 'Failed to process video. Please try again or check if the video is publicly available.'
    });
  }
});

// Health check endpoint
app.get('/healthz', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Audio conversion endpoint for on-demand MP3/WAV/FLAC/M4A downloads
app.get('/api/audio-download', async (req, res) => {
  const { source, format } = req.query;

  try {
    if (!source || !format) {
      return res.status(400).json({ error: 'Source URL and format are required' });
    }

    const trimmedFormat = String(format).toLowerCase();
    const audioProfile = audioDownloadProfiles.find(profile => profile.key === trimmedFormat);

    if (!audioProfile) {
      return res.status(400).json({ error: 'Unsupported audio format requested' });
    }

    if (!urlRegex({ strict: false }).test(source)) {
      return res.status(400).json({ error: 'Invalid source URL supplied' });
    }

    const lowerSource = source.toLowerCase();
    if (!lowerSource.includes('youtube.com') && !lowerSource.includes('youtu.be')) {
      return res.status(400).json({ error: 'Audio conversion is currently supported for YouTube URLs only' });
    }

    let tempDir;
    let convertedFilePath;

    const cleanup = async () => {
      if (tempDir) {
        try {
          await fsPromises.rm(tempDir, { recursive: true, force: true });
        } catch (cleanupError) {
          console.warn('Failed to clean up temp audio directory:', cleanupError.message);
        }
      }
    };

    try {
      tempDir = await fsPromises.mkdtemp(path.join(os.tmpdir(), 'paste-audio-'));
      const outputTemplate = path.join(tempDir, '%(title)s.%(ext)s');

      const commandArgs = [
        source,
        '--no-warnings',
        '--no-playlist',
        '--socket-timeout', '45',
        '--extract-audio',
        '--audio-format', trimmedFormat,
        '--audio-quality', '0',
        '--ffmpeg-location', '/opt/homebrew/bin/ffmpeg',
        '-o', outputTemplate,
        '--print', 'after_move:filepath'
      ];

      const commandOutput = await ytDlpWrap.execPromise(commandArgs);
      convertedFilePath = commandOutput.trim().split('\n').filter(Boolean).pop();

      if (!convertedFilePath) {
        throw new Error('Failed to determine converted audio file path');
      }

      const fileStat = await fsPromises.stat(convertedFilePath);
      if (!fileStat.isFile()) {
        throw new Error('Audio conversion did not produce a downloadable file');
      }

      const downloadName = path.basename(convertedFilePath);

      res.download(convertedFilePath, downloadName, (downloadErr) => {
        cleanup().catch(() => {});
        if (downloadErr && !res.headersSent) {
          res.status(500).json({ error: 'Failed to send converted audio file' });
        }
      });
    } catch (conversionError) {
      await cleanup();
      console.error('Audio conversion error:', conversionError);

      if (conversionError.message.includes('Unsupported URL')) {
        return res.status(400).json({ error: 'Unable to process this YouTube URL for audio conversion.' });
      }

      return res.status(500).json({ error: 'Audio conversion failed. Please try again later.' });
    }
  } catch (error) {
    console.error('Audio download request error:', error);
    return res.status(500).json({ error: 'Unexpected error while preparing audio download.' });
  }
});

// Download endpoint that forces audio+video merging
app.get('/api/download', async (req, res) => {
  try {
    const { format, url } = req.query;
    
    if (!format || !url) {
      return res.status(400).json({ error: 'Format and URL required' });
    }

    // Fix format string construction
    const formatString = format.includes('+') ? format : `${format}+bestaudio`;
    
    const options = [
      '--no-warnings',
      '--format', formatString,
      '--merge-output-format', 'mp4',
      '--prefer-ffmpeg',
      '--ffmpeg-location', '/opt/homebrew/bin/ffmpeg',
      '--get-url'
    ];

    console.log('Attempting download with format:', formatString, 'for URL:', url);
    
    const downloadUrl = await ytDlpWrap.execPromise([url, ...options]);
    const finalUrl = downloadUrl.trim().split('\n').pop();
    
    res.redirect(finalUrl);
  } catch (error) {
    console.error('Download error:', error.message);
    
    // Fallback to best available format with audio
    try {
      const fallbackOptions = [
        '--no-warnings',
        '--format', 'best[height<=1080]/best',
        '--get-url'
      ];
      
      const fallbackUrl = await ytDlpWrap.execPromise([url, ...fallbackOptions]);
      const finalFallbackUrl = fallbackUrl.trim().split('\n').pop();
      
      res.redirect(finalFallbackUrl);
    } catch (fallbackError) {
      console.error('Fallback download error:', fallbackError.message);
      res.status(500).json({ error: 'Failed to generate download link' });
    }
  }
});

// Helper function to extract YouTube video ID from URL
function extractYouTubeVideoId(url) {
  const regex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  const match = url.match(regex);
  return match ? match[1] : null;
}

// Transcript endpoint for YouTube videos
app.get('/api/transcript', async (req, res) => {
  try {
    const { url } = req.query;
    
    if (!url) {
      return res.status(400).json({ error: 'URL parameter is required' });
    }

    // Check if it's a YouTube URL
    if (!url.includes('youtube.com') && !url.includes('youtu.be')) {
      return res.status(400).json({ error: 'Only YouTube URLs are supported for transcripts' });
    }

    const videoId = extractYouTubeVideoId(url);
    if (!videoId) {
      return res.status(400).json({ error: 'Invalid YouTube URL format' });
    }

    // Use Python script to fetch transcript
    const pythonArgs = ['-c', `
import sys
import warnings
from urllib3.exceptions import NotOpenSSLWarning

warnings.filterwarnings("ignore", category=NotOpenSSLWarning)

try:
    from youtube_transcript_api import YouTubeTranscriptApi
except Exception as exc:
    print(f"IMPORT_ERROR:{exc}", file=sys.stderr)
    sys.exit(2)

video_id = ${JSON.stringify(videoId)}

api = YouTubeTranscriptApi()
try:
    fetched = api.fetch(video_id)
    full_text = " ".join(snippet.text for snippet in fetched)
    print(full_text)
except Exception as exc:
    print(f"ERROR:{exc}", file=sys.stderr)
    sys.exit(1)
`];

    let pythonProcess;
    try {
      pythonProcess = spawn('python3', pythonArgs);
    } catch (spawnError) {
      console.error('Failed to start Python process for transcript:', spawnError);
      const message = spawnError.code === 'ENOENT'
        ? 'Transcript feature unavailable: Python 3 is not installed on the server.'
        : 'Unable to start transcript helper process.';
      return res.status(500).json({ error: message });
    }

    let transcriptData = '';
    let errorData = '';
    let responded = false;

    pythonProcess.stdout.on('data', (data) => {
      transcriptData += data.toString();
    });

    pythonProcess.stderr.on('data', (data) => {
      errorData += data.toString();
    });

    pythonProcess.on('error', (processError) => {
      if (responded) return;
      responded = true;
      console.error('Transcript process error:', processError);
      const message = processError.code === 'ENOENT'
        ? 'Transcript feature unavailable: Python 3 runtime not found.'
        : 'Transcript helper failed to start. Ensure youtube-transcript-api is installed.';
      res.status(500).json({ error: message });
    });

    pythonProcess.on('close', (code) => {
      if (responded) return;
      if (code !== 0) {
        responded = true;
        console.error('Transcript error:', errorData);
        return res.status(404).json({ 
          error: errorData.includes('IMPORT_ERROR')
            ? 'Transcript feature unavailable: youtube-transcript-api Python package is missing.'
            : 'No transcript available for this video or video is private/unavailable'
        });
      }

      responded = true;
      res.json({
        videoId: videoId,
        transcript: transcriptData.trim(),
        success: true
      });
    });

  } catch (error) {
    console.error('Transcript fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch transcript' });
  }
});

// Download transcript as TXT file
app.get('/api/transcript/download', async (req, res) => {
  try {
    const { url, title } = req.query;
    
    if (!url) {
      return res.status(400).json({ error: 'URL parameter is required' });
    }

    const videoId = extractYouTubeVideoId(url);
    if (!videoId) {
      return res.status(400).json({ error: 'Invalid YouTube URL format' });
    }

    // Use Python script to fetch transcript
    const pythonArgs = ['-c', `
import sys
from youtube_transcript_api import YouTubeTranscriptApi
try:
    transcript = YouTubeTranscriptApi.get_transcript('${videoId}')
    full_text = ' '.join([entry['text'] for entry in transcript])
    print(full_text)
except Exception as e:
    print(f"ERROR: {str(e)}", file=sys.stderr)
    sys.exit(1)
`];

    let pythonProcess;
    try {
      pythonProcess = spawn('python3', pythonArgs);
    } catch (spawnError) {
      console.error('Failed to start Python process for transcript download:', spawnError);
      const message = spawnError.code === 'ENOENT'
        ? 'Transcript download unavailable: Python 3 is not installed on the server.'
        : 'Unable to start transcript helper process.';
      return res.status(500).json({ error: message });
    }

    let transcriptData = '';
    let errorData = '';
    let responded = false;

    pythonProcess.stdout.on('data', (data) => {
      transcriptData += data.toString();
    });

    pythonProcess.stderr.on('data', (data) => {
      errorData += data.toString();
    });

    pythonProcess.on('error', (processError) => {
      if (responded) return;
      responded = true;
      console.error('Transcript download process error:', processError);
      const message = processError.code === 'ENOENT'
        ? 'Transcript download unavailable: Python 3 runtime not found.'
        : 'Transcript helper failed to start. Ensure youtube-transcript-api is installed.';
      res.status(500).json({ error: message });
    });

    pythonProcess.on('close', (code) => {
      if (responded) return;
      if (code !== 0) {
        responded = true;
        console.error('Transcript download error:', errorData);
        return res.status(404).json({ 
          error: errorData.includes('IMPORT_ERROR')
            ? 'Transcript download unavailable: youtube-transcript-api Python package is missing.'
            : 'No transcript available for this video' 
        });
      }

      responded = true;
      // Clean up title for filename
      const cleanTitle = (title || `YouTube_${videoId}`).replace(/[^a-z0-9]/gi, '_').substring(0, 50);
      const filename = `${cleanTitle}_transcript.txt`;

      res.setHeader('Content-Type', 'text/plain');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(transcriptData.trim());
    });

  } catch (error) {
    console.error('Transcript download error:', error);
    res.status(500).json({ error: 'Failed to download transcript' });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
