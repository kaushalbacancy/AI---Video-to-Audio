# ReelTone - Video to MP3 Extractor

ReelTone is a lightweight web app that strips clean MP3 audio from uploaded video files. It is designed for fast turnarounds and a simple flow: upload, extract, download, share.

## Features

- Video upload with size limits and file validation
- MP3 extraction via `ffmpeg`
- In-browser audio preview
- Direct MP3 download
- Optional shareable link via Catbox.moe
- Automatic cleanup of temporary files

## Tech Stack

- Node.js, Express
- Multer for uploads
- ffmpeg (via `ffmpeg-static`)
- Axios + FormData for Catbox
- Vanilla HTML/CSS/JS frontend

## Getting Started

### Prerequisites

- Node.js 18+
- `ffmpeg` available on your system

### Install

```bash
npm install
```

### Run

```bash
npm start
```

Open `http://localhost:3001`.

## Configuration

Environment variables (optional):

- `PORT`: server port (default: 3001)
- `MAX_FILE_MB`: max upload size in MB (default: 250)
- `FILE_RETENTION_MS`: how long to keep output files (default: 10 minutes)
- `CLEANUP_INTERVAL_MS`: cleanup cadence (default: 10 minutes)

## How It Works

1. The client uploads a video to `/upload`.
2. The server extracts audio with `ffmpeg` and stores an MP3 in `/uploads`.
3. The server returns a download path and a Catbox share link (when available).
4. Old files are cleaned up periodically.
