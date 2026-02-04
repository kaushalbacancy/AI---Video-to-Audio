const state = {
    file: null,
    catboxLink: null
};

const ui = {
    dropzone: document.getElementById('dropzone'),
    videoInput: document.getElementById('videoInput'),
    uploadBtn: document.getElementById('uploadBtn'),
    uploadSpinner: document.getElementById('uploadBtn').querySelector('.spinner'),
    fileMeta: document.getElementById('fileMeta'),
    fileName: document.getElementById('fileName'),
    fileSize: document.getElementById('fileSize'),
    result: document.getElementById('result'),
    message: document.getElementById('message'),
    audioPlayer: document.getElementById('audioPlayer'),
    downloadLink: document.getElementById('downloadLink'),
    shareBtn: document.getElementById('shareBtn'),
    shareSpinner: document.getElementById('shareBtn').querySelector('.spinner'),
    shareLink: document.getElementById('shareLink')
};

const formatBytes = (bytes) => {
    if (!bytes && bytes !== 0) return '';
    const units = ['B', 'KB', 'MB', 'GB'];
    let size = bytes;
    let unitIndex = 0;
    while (size >= 1024 && unitIndex < units.length - 1) {
        size /= 1024;
        unitIndex += 1;
    }
    return `${size.toFixed(size >= 10 ? 0 : 1)} ${units[unitIndex]}`;
};

const setStatus = (text, isError = false) => {
    ui.message.textContent = text;
    ui.message.style.color = isError ? '#f29b9b' : '';
};

const resetResult = () => {
    state.catboxLink = null;
    ui.shareLink.classList.add('hidden');
    ui.shareLink.textContent = '';
    ui.shareBtn.disabled = true;
    ui.audioPlayer.src = '';
    ui.downloadLink.href = '#';
};

const setLoading = (loading) => {
    ui.uploadBtn.disabled = loading;
    ui.uploadSpinner.classList.toggle('hidden', !loading);
};

const setShareLoading = (loading) => {
    ui.shareBtn.disabled = loading;
    ui.shareSpinner.classList.toggle('hidden', !loading);
};

const setFile = (file) => {
    state.file = file;
    if (!file) {
        ui.fileMeta.classList.add('hidden');
        ui.fileName.textContent = '';
        ui.fileSize.textContent = '';
        return;
    }

    ui.fileMeta.classList.remove('hidden');
    ui.fileName.textContent = file.name;
    ui.fileSize.textContent = formatBytes(file.size);
};

ui.videoInput.addEventListener('change', (event) => {
    const file = event.target.files[0];
    setFile(file);
    resetResult();
});

ui.dropzone.addEventListener('dragover', (event) => {
    event.preventDefault();
    ui.dropzone.classList.add('dragover');
});

ui.dropzone.addEventListener('dragleave', () => {
    ui.dropzone.classList.remove('dragover');
});

ui.dropzone.addEventListener('drop', (event) => {
    event.preventDefault();
    ui.dropzone.classList.remove('dragover');
    const file = event.dataTransfer.files[0];
    if (file) {
        ui.videoInput.files = event.dataTransfer.files;
        setFile(file);
        resetResult();
    }
});

ui.uploadBtn.addEventListener('click', async () => {
    if (!state.file) {
        setStatus('Pick a video file to begin.', true);
        return;
    }

    setLoading(true);
    resetResult();
    setStatus('Extracting audio...');

    const formData = new FormData();
    formData.append('video', state.file);

    try {
        const response = await fetch('/upload', {
            method: 'POST',
            body: formData
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            const message = data.message || 'Processing failed. Try a different file.';
            setStatus(message, true);
            setLoading(false);
            return;
        }

        setStatus('Audio ready. Preview below or download the MP3.');
        ui.audioPlayer.src = `/uploads/${data.audioFile}`;
        ui.downloadLink.href = `/uploads/${data.audioFile}`;
        ui.downloadLink.setAttribute('download', data.audioFile);
        state.catboxLink = data.catboxLink || null;
        ui.shareBtn.disabled = !state.catboxLink;
        if (!state.catboxLink) {
            ui.shareLink.classList.remove('hidden');
            ui.shareLink.textContent = 'Share link unavailable. Try again in a moment.';
        }
    } catch (error) {
        console.error(error);
        setStatus('Something went wrong. Please try again.', true);
    } finally {
        setLoading(false);
    }
});

ui.shareBtn.addEventListener('click', () => {
    if (!state.catboxLink) {
        return;
    }

    setShareLoading(true);
    ui.shareLink.textContent = `Shareable link: ${state.catboxLink}`;
    ui.shareLink.classList.remove('hidden');
    setTimeout(() => setShareLoading(false), 400);
});

resetResult();
