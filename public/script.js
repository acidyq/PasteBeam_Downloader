class VideoDownloader {
    constructor() {
        this.urlInput = document.getElementById('videoUrl');
        this.submitBtn = document.getElementById('downloadBtn');
        this.loadingSpinner = document.getElementById('loading');
        this.errorMessage = document.getElementById('error');
        this.resultsContainer = document.getElementById('results');
        this.currentVideoData = null;
        this.currentUrl = '';
        
        this.init();
    }

    init() {
        this.initializeElements();
        this.attachEventListeners();
    }

    initializeElements() {
        this.thumbnail = document.getElementById('thumbnail');
        this.videoTitle = document.getElementById('videoTitle');
        this.uploader = document.getElementById('uploader');
        this.duration = document.getElementById('duration');
        this.viewCount = document.getElementById('viewCount');
        this.videoFormats = document.getElementById('videoFormats');
        this.audioFormats = document.getElementById('audioFormats');
        this.audioDownloads = document.getElementById('audioDownloads');
        this.transcriptSection = document.getElementById('transcriptSection');
        this.fetchTranscriptBtn = document.getElementById('fetchTranscriptBtn');
        this.transcriptStatus = document.getElementById('transcriptStatus');
        this.transcriptContent = document.getElementById('transcriptContent');
        this.transcriptDownloadLink = document.getElementById('transcriptDownloadLink');
    }

    attachEventListeners() {
        this.submitBtn.addEventListener('click', () => this.handleDownload());
        this.urlInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.handleDownload();
            }
        });
        this.urlInput.addEventListener('input', () => this.clearResults());
        if (this.fetchTranscriptBtn) {
            this.fetchTranscriptBtn.addEventListener('click', () => this.fetchTranscript());
        }
    }

    async handleDownload() {
        const url = this.urlInput.value.trim();
        
        if (!url) {
            this.showError('Please enter a video URL');
            return;
        }

        this.currentUrl = url;
        this.showLoading();
        
        try {
            const response = await fetch('/api/video-info', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ url })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Failed to process video');
            }

            this.showResults(data);
        } catch (error) {
            this.showError(error.message);
        }
    }

    showLoading() {
        this.hideAllSections();
        this.loadingSpinner.classList.remove('hidden');
        this.submitBtn.disabled = true;
        this.submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Processing...';
        this.resetTranscriptUI();
    }

    showError(message) {
        this.hideAllSections();
        const errorMessageText = document.getElementById('errorMessage');
        errorMessageText.textContent = message;
        this.errorMessage.classList.remove('hidden');
        this.resetButton();
        this.resetTranscriptUI();
    }


    showResults(data) {
        this.hideAllSections();
        this.resetButton();
        this.resetTranscriptUI();

        const hasVideoFormats = Array.isArray(data.videoFormats) && data.videoFormats.length > 0;
        const hasAudioFormats = Array.isArray(data.audioFormats) && data.audioFormats.length > 0;

        if (!hasVideoFormats && !hasAudioFormats) {
            this.showError('No downloadable formats were found for this URL. The video may be restricted or stream-only.');
            return;
        }

        this.resultsContainer.classList.remove('hidden');

        // Store current video data for future features
        this.currentVideoData = data;

        if (this.transcriptSection) {
            if (this.isYouTubeUrl(this.currentUrl)) {
                this.transcriptSection.classList.remove('hidden');
                this.setTranscriptButtonIdle();
            } else {
                this.transcriptSection.classList.add('hidden');
            }
        }

        // Update video information
        if (data.thumbnail) {
            this.thumbnail.src = data.thumbnail;
            this.thumbnail.alt = data.title ? `${data.title} thumbnail` : 'Video thumbnail';
        } else {
            this.thumbnail.removeAttribute('src');
            this.thumbnail.alt = 'No thumbnail available';
        }

        this.videoTitle.textContent = data.title || 'Unknown title';
        this.uploader.textContent = data.uploader || 'Unknown';
        this.duration.textContent = this.formatDuration(data.duration);
        this.viewCount.textContent = this.formatViewCount(data.view_count);

        // Clear previous formats
        this.videoFormats.innerHTML = '';
        if (this.audioFormats) {
            this.audioFormats.innerHTML = '';
        }

        if (this.audioDownloads) {
            this.audioDownloads.classList.add('hidden');
        }


        // Add video formats
        if (data.videoFormats && data.videoFormats.length > 0) {
            data.videoFormats.forEach(format => {
                const formatElement = this.createFormatElement(format, 'video');
                this.videoFormats.appendChild(formatElement);
            });
        } else {
            this.videoFormats.innerHTML = '<p class="no-formats">No video formats available</p>';
        }

        // Add audio-only formats for supported sources
        if (this.audioDownloads && data.audioFormats && data.audioFormats.length > 0) {
            data.audioFormats.forEach(format => {
                const formatElement = this.createFormatElement(format, 'audio');
                this.audioFormats.appendChild(formatElement);
            });
            this.audioDownloads.classList.remove('hidden');
        }
    }

    createFormatElement(format, type) {
        const div = document.createElement('div');
        div.className = 'format-item';

        const ext = format.ext ? format.ext.toUpperCase() : null;
        const bitrateValue = format.abr ? Math.round(format.abr) : null;
        const sizeLabel = format.filesize
            ? this.formatFileSize(format.filesize)
            : (type === 'audio' && format.dynamic ? 'Converts on download' : (type === 'audio' ? '' : 'Unknown size'));

        const detailsParts = [];
        let qualityLabel = '';

        if (type === 'video') {
            const quality = format.quality || 'Unknown';
            if (ext) detailsParts.push(ext);
            if (format.fps) detailsParts.push(`${format.fps}fps`);
            if (format.vcodec) detailsParts.push(format.vcodec);
            if (format.acodec) detailsParts.push(format.acodec);
            if (sizeLabel) detailsParts.push(sizeLabel);
            qualityLabel = `${quality} (Video + Audio)`;
        } else {
            const label = format.label || ext || 'Audio';
            if (label) detailsParts.push(label);
            if (bitrateValue) detailsParts.push(`${bitrateValue} kbps`);
            if (format.format_note) detailsParts.push(format.format_note);
            if (sizeLabel) detailsParts.push(sizeLabel);

            const qualityParts = [label];
            if (bitrateValue) qualityParts.push(`${bitrateValue} kbps`);
            if (format.format_note) qualityParts.push(format.format_note);
            qualityLabel = qualityParts.filter(Boolean).join(' • ');
        }

        const details = detailsParts.filter(Boolean).join(' • ');

        div.innerHTML = `
            <div class="format-info">
                <div class="format-quality">${qualityLabel}</div>
                <div class="format-details">${details}</div>
            </div>
            <a href="${format.url}" class="download-link" target="_blank" rel="noopener noreferrer">
                <i class="fas fa-download"></i> Download
            </a>
        `;

        return div;
    }

    formatDuration(seconds) {
        if (!seconds) return 'Unknown';
        
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const secs = seconds % 60;

        if (hours > 0) {
            return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
        }
        return `${minutes}:${secs.toString().padStart(2, '0')}`;
    }

    formatViewCount(count) {
        if (!count) return 'Unknown';
        
        if (count >= 1000000) {
            return `${(count / 1000000).toFixed(1)}M`;
        } else if (count >= 1000) {
            return `${(count / 1000).toFixed(1)}K`;
        }
        return count.toString();
    }

    formatFileSize(bytes) {
        if (!bytes) return 'Unknown';
        
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(1024));
        return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${sizes[i]}`;
    }

    hideAllSections() {
        this.loadingSpinner.classList.add('hidden');
        this.errorMessage.classList.add('hidden');
        this.resultsContainer.classList.add('hidden');
        if (this.audioDownloads) {
            this.audioDownloads.classList.add('hidden');
        }
        if (this.transcriptSection) {
            this.transcriptSection.classList.add('hidden');
        }
    }

    clearResults() {
        this.hideAllSections();
        this.resetButton();
        this.currentVideoData = null;
        this.currentUrl = '';
        
    }

    resetButton() {
        this.submitBtn.disabled = false;
        this.submitBtn.innerHTML = '<i class="fas fa-search"></i> Get Download Links';
    }

    async fetchTranscript() {
        if (!this.isYouTubeUrl(this.currentUrl)) {
            this.showTranscriptError('Transcripts are only available for YouTube videos.');
            return;
        }

        this.setTranscriptButtonLoading();
        this.showTranscriptStatus('Fetching transcript...', 'info');

        try {
            const response = await fetch(`/api/transcript?url=${encodeURIComponent(this.currentUrl)}`);
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Transcript is unavailable for this video.');
            }

            const transcriptText = data.transcript || '';

            if (!transcriptText.trim()) {
                throw new Error('Transcript exists but contains no captions.');
            }

            this.showTranscriptStatus('Transcript fetched successfully.', 'success');
            this.transcriptContent.textContent = transcriptText;
            this.transcriptContent.classList.remove('hidden');

            if (this.transcriptDownloadLink) {
                const title = this.currentVideoData?.title || '';
                const downloadUrl = `/api/transcript/download?url=${encodeURIComponent(this.currentUrl)}${title ? `&title=${encodeURIComponent(title)}` : ''}`;
                this.transcriptDownloadLink.href = downloadUrl;
                this.transcriptDownloadLink.classList.remove('hidden');
            }
        } catch (error) {
            this.showTranscriptError(error.message || 'Unable to fetch transcript.');
        } finally {
            this.setTranscriptButtonIdle();
        }
    }

    showTranscriptStatus(message, state = 'info') {
        if (!this.transcriptStatus) return;

        this.transcriptStatus.textContent = message;
        this.transcriptStatus.classList.remove('hidden', 'error', 'success', 'info');
        this.transcriptStatus.classList.add(state);
    }

    showTranscriptError(message) {
        this.showTranscriptStatus(message, 'error');
        if (this.transcriptContent) {
            this.transcriptContent.classList.add('hidden');
            this.transcriptContent.textContent = '';
        }
        if (this.transcriptDownloadLink) {
            this.transcriptDownloadLink.classList.add('hidden');
            this.transcriptDownloadLink.removeAttribute('href');
        }
    }

    resetTranscriptUI() {
        if (!this.transcriptSection) return;

        if (this.transcriptStatus) {
            this.transcriptStatus.classList.add('hidden');
            this.transcriptStatus.classList.remove('error', 'success', 'info');
            this.transcriptStatus.textContent = '';
        }
        if (this.transcriptContent) {
            this.transcriptContent.classList.add('hidden');
            this.transcriptContent.textContent = '';
        }
        if (this.transcriptDownloadLink) {
            this.transcriptDownloadLink.classList.add('hidden');
            this.transcriptDownloadLink.removeAttribute('href');
        }
        this.setTranscriptButtonIdle();
    }

    setTranscriptButtonLoading() {
        if (!this.fetchTranscriptBtn) return;
        this.fetchTranscriptBtn.disabled = true;
        this.fetchTranscriptBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Fetching...';
    }

    setTranscriptButtonIdle() {
        if (!this.fetchTranscriptBtn) return;
        this.fetchTranscriptBtn.disabled = false;
        this.fetchTranscriptBtn.innerHTML = '<i class="fas fa-file-alt"></i> Fetch Transcript';
    }

    isYouTubeUrl(url) {
        if (!url) return false;
        return /(?:youtube\.com|youtu\.be)/i.test(url);
    }

}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new VideoDownloader();
});

// Add some utility functions for better UX
document.addEventListener('paste', (e) => {
    const urlInput = document.getElementById('videoUrl');
    if (document.activeElement !== urlInput) {
        const clipboardData = e.clipboardData || window.clipboardData;
        const pastedData = clipboardData.getData('text');
        
        // Check if pasted data looks like a URL
        if (pastedData && (pastedData.startsWith('http') || pastedData.includes('.'))) {
            urlInput.value = pastedData;
            urlInput.focus();
        }
    }
});
