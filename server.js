const express = require('express');
const multer = require('multer');
const ffmpeg = require('ffmpeg-static');
const { spawn } = require('child_process');
const axios = require('axios');
const path = require('path');
const fs = require('fs');
const FormData = require('form-data');

const app = express();
const port = process.env.PORT || 3001;

const UPLOAD_DIR = path.join(__dirname, 'uploads');
const MAX_FILE_MB = Number(process.env.MAX_FILE_MB || 250);
const FILE_RETENTION_TIME = Number(process.env.FILE_RETENTION_MS || 10 * 60 * 1000);
const CLEANUP_INTERVAL = Number(process.env.CLEANUP_INTERVAL_MS || 10 * 60 * 1000);

if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Configure multer for file uploads
const upload = multer({
    dest: UPLOAD_DIR,
    limits: { fileSize: MAX_FILE_MB * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (file.mimetype && file.mimetype.startsWith('video/')) {
            cb(null, true);
            return;
        }
        cb(new Error('Only video files are allowed.'));
    }
});

// Serve static files
app.use(express.static('public'));
app.use('/uploads', express.static(UPLOAD_DIR));

// Track uploaded files with timestamps
const uploadedFiles = new Map();

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.post('/upload', upload.single('video'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: 'No file uploaded.' });
        }

        const videoPath = req.file.path;
        const audioFilename = `${req.file.filename}.mp3`;
        const audioPath = path.join(UPLOAD_DIR, audioFilename);

        const ffmpegArgs = [
            '-i',
            videoPath,
            '-vn',
            '-acodec',
            'mp3',
            audioPath
        ];

        const ffmpegProcess = spawn(ffmpeg, ffmpegArgs);
        let ffmpegError = '';

        ffmpegProcess.stderr.on('data', (chunk) => {
            ffmpegError += chunk.toString();
        });

        ffmpegProcess.on('error', async () => {
            await fs.promises.unlink(videoPath).catch(() => {});
            return res.status(500).json({
                success: false,
                message: 'FFmpeg failed to start.'
            });
        });

        ffmpegProcess.on('close', async (code) => {
            await fs.promises.unlink(videoPath).catch(() => {});

            if (code !== 0) {
                return res.status(422).json({
                    success: false,
                    message: 'No audio detected in the video or processing failed.',
                    details: ffmpegError.trim().slice(0, 500)
                });
            }

            uploadedFiles.set(audioPath, Date.now());

            try {
                const form = new FormData();
                form.append('reqtype', 'fileupload');
                form.append('fileToUpload', fs.createReadStream(audioPath));

                const catboxResponse = await axios.post('https://catbox.moe/user/api.php', form, {
                    headers: form.getHeaders()
                });

                if (catboxResponse.data.startsWith('https://files.catbox.moe/')) {
                    return res.json({
                        success: true,
                        audioFile: audioFilename,
                        catboxLink: catboxResponse.data
                    });
                }

                await fs.promises.unlink(audioPath).catch(() => {});
                uploadedFiles.delete(audioPath);
                return res.status(502).json({
                    success: false,
                    message: 'Catbox upload failed: ' + catboxResponse.data
                });
            } catch (catboxError) {
                await fs.promises.unlink(audioPath).catch(() => {});
                uploadedFiles.delete(audioPath);
                return res.status(502).json({
                    success: false,
                    message: 'Error uploading to Catbox: ' + (catboxError.response?.data || catboxError.message)
                });
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error processing video: ' + error.message
        });
    }
});

app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        return res.status(400).json({
            success: false,
            message: err.code === 'LIMIT_FILE_SIZE'
                ? `File too large. Max size is ${MAX_FILE_MB}MB.`
                : err.message
        });
    }
    if (err) {
        return res.status(400).json({
            success: false,
            message: err.message || 'Upload failed.'
        });
    }
    return next();
});

// Cleanup old files periodically
setInterval(() => {
    const now = Date.now();
    for (const [filePath, timestamp] of uploadedFiles.entries()) {
        if (now - timestamp > FILE_RETENTION_TIME) {
            fs.promises.unlink(filePath)
                .then(() => {
                    uploadedFiles.delete(filePath);
                })
                .catch(() => {});
        }
    }
}, CLEANUP_INTERVAL);

app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
});
