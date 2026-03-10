// DOM Elements
const videoUpload = document.getElementById('video-upload');
const sourceVideo = document.getElementById('source-video');
const previewCanvas = document.getElementById('preview-canvas');
const ctx = previewCanvas.getContext('2d');
const btnDownload = document.getElementById('btn-download');
const btnPlayPause = document.getElementById('btn-play-pause');
const previewPlaceholder = document.querySelector('.preview-placeholder');

const progressContainer = document.getElementById('progress-container');
const progressText = document.getElementById('progress-text');
const progressBarFill = document.getElementById('progress-bar-fill');
const timeRemaining = document.getElementById('time-remaining');
const btnCancel = document.getElementById('btn-cancel');

// Input fields
const inputDate = document.getElementById('input-date');
const inputTime = document.getElementById('input-time');
const inputAddress = document.getElementById('input-address');
const inputVillage = document.getElementById('input-village');
const inputDistrict = document.getElementById('input-district');
const inputCity = document.getElementById('input-city');
const inputProvince = document.getElementById('input-province');

// State
let isProcessing = false;
let isPlaying = false;

// Initialize defaults
function init() {
    const now = new Date();
    // Manual date/time from metadata or local
    // Current local time: 2026-03-10T21:12:16+07:00
    const today = now.toISOString().split('T')[0];
    const time = now.toTimeString().split(' ')[0];
    
    inputDate.value = today;
    inputTime.value = time;
    
    // Default location values based on example
    inputAddress.value = "No 62 Jalan Ipik Gandamanah";
    inputVillage.value = "Munjuljaya";
    inputDistrict.value = "Kecamatan Purwakarta";
    inputCity.value = "Kabupaten Purwakarta";
    inputProvince.value = "Jawa Barat";

    // Set up listeners
    videoUpload.addEventListener('change', handleFileUpload);
    btnPlayPause.addEventListener('click', togglePlay);
    btnDownload.addEventListener('click', processAndDownload);

    // Update canvas whenever input changes
    [inputDate, inputTime, inputAddress, inputVillage, inputDistrict, inputCity, inputProvince].forEach(input => {
        input.addEventListener('input', drawFrame);
    });

    window.addEventListener('resize', resizeCanvasDisplay);
}

function handleFileUpload(e) {
    const file = e.target.files[0];
    if (!file) return;

    const url = URL.createObjectURL(file);
    sourceVideo.src = url;
    
    sourceVideo.onloadedmetadata = () => {
        // Set canvas resolution to match video
        previewCanvas.width = sourceVideo.videoWidth;
        previewCanvas.height = sourceVideo.videoHeight;
        
        previewPlaceholder.style.display = 'none';
        btnDownload.disabled = false;
        
        // Auto play
        sourceVideo.play();
        isPlaying = true;
        btnPlayPause.textContent = '⏸️';
        
        renderLoop();
    };
}

function togglePlay() {
    if (sourceVideo.paused) {
        sourceVideo.play();
        isPlaying = true;
        btnPlayPause.textContent = '⏸️';
    } else {
        sourceVideo.pause();
        isPlaying = false;
        btnPlayPause.textContent = '▶️';
    }
}

function resizeCanvasDisplay() {
    // Just for CSS scaling, logic stays same
}

function drawFrame() {
    if (!sourceVideo.videoWidth) return;

    // Draw video frame
    ctx.drawImage(sourceVideo, 0, 0, previewCanvas.width, previewCanvas.height);

    // Overlay text settings
    const padding = previewCanvas.width * 0.04; // 4% padding
    let fontSize = Math.max(previewCanvas.width * 0.03, 16); // Scale with width
    
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = 'white';
    
    // Text Shadow for readability
    ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 2;

    const lines = [];
    
    // Format Date: 3 Mar 2026
    const dateObj = new Date(inputDate.value);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const formattedDate = `${dateObj.getDate()} ${months[dateObj.getMonth()]} ${dateObj.getFullYear()}`;
    
    // Row 1: Date and Time
    lines.push(`${formattedDate} ${inputTime.value}`);
    
    // Rows
    if (inputAddress.value) lines.push(inputAddress.value);
    if (inputVillage.value) lines.push(inputVillage.value);
    if (inputDistrict.value) lines.push(inputDistrict.value);
    if (inputCity.value) lines.push(inputCity.value);
    if (inputProvince.value) lines.push(inputProvince.value);

    // Draw from bottom up
    let y = previewCanvas.height - padding;
    const lineHeight = fontSize * 1.3;

    for (let i = lines.length - 1; i >= 0; i--) {
        // First line (Date/Time) is slightly larger or same
        ctx.font = `${i === 0 ? '500' : '400'} ${fontSize}px 'Inter', sans-serif`;
        ctx.fillText(lines[i], previewCanvas.width - padding, y);
        y -= lineHeight;
    }
}

function renderLoop() {
    if (!sourceVideo.paused && !sourceVideo.ended) {
        drawFrame();
    }
    requestAnimationFrame(renderLoop);
}

async function processAndDownload() {
    if (isProcessing) return;
    
    // Preparation
    sourceVideo.pause();
    sourceVideo.currentTime = 0;
    
    // We can speed up the playback rate slightly to process faster, 
    // BUT MediaRecorder records based on system time, so the output will be sped up.
    // For a simple "render", real-time is usually the most compatible way in browser.
    // However, we can use a higher FPS for smoother capture.
    const stream = previewCanvas.captureStream(30); 
    
    // Prioritize MP4 if supported, otherwise fall back to WebM
    const types = [
        'video/mp4',
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm'
    ];
    let supportedType = types.find(t => MediaRecorder.isTypeSupported(t)) || '';
    
    const recorder = new MediaRecorder(stream, {
        mimeType: supportedType,
        videoBitsPerSecond: 6000000
    });

    const chunks = [];
    let recorderStartTime = 0;
    
    recorder.ondataavailable = e => {
        if (e.data.size > 0) chunks.push(e.data);
    };

    recorder.onstop = () => {
        if (!isProcessing) return; 
        
        try {
            const blob = new Blob(chunks, { type: supportedType || 'video/webm' });
            const url = URL.createObjectURL(blob);
            
            const a = document.createElement('a');
            a.style.display = 'none';
            a.href = url;
            // Force .mp4 extension as requested
            a.download = `video-timestamp-${Date.now()}.mp4`;
            
            document.body.appendChild(a);
            a.click();
            
            // Cleanup
            setTimeout(() => {
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
            }, 100);
        } catch (err) {
            console.error("Error creating blob or downloading:", err);
            alert("Gagal mengunduh video. Silakan coba lagi.");
        }
        
        resetProcessingUI();
    };

    function resetProcessingUI() {
        isProcessing = false;
        btnDownload.style.display = 'flex';
        progressContainer.style.display = 'none';
        btnDownload.disabled = false;
        sourceVideo.playbackRate = 1.0;
        sourceVideo.pause();
        document.getElementById('processor-status').innerHTML = '<span class="status-dot"></span> Ready';
    }

    // Cancel logic
    btnCancel.onclick = () => {
        isProcessing = false;
        recorder.stop();
        resetProcessingUI();
    };

    // Update UI state
    isProcessing = true;
    btnDownload.style.display = 'none';
    progressContainer.style.display = 'block';
    document.getElementById('processor-status').innerHTML = '<span class="status-dot" style="background:#f59e0b; box-shadow:0 0 10px #f59e0b"></span> Recording...';

    // Start video
    sourceVideo.play();
    recorder.start(100); // chunk every 100ms

    // Progress monitoring
    const updateProgress = () => {
        if (!isProcessing) return;
        
        const progress = (sourceVideo.currentTime / sourceVideo.duration) * 100;
        progressBarFill.style.width = `${progress}%`;
        progressText.textContent = `Memproses: ${Math.round(progress)}%`;
        
        // Estimation
        const elapsed = (Date.now() - recorderStartTime) / 1000;
        if (progress > 5 && elapsed > 0) {
            const totalEst = (elapsed / progress) * 100;
            const remaining = Math.max(0, totalEst - elapsed);
            const mins = Math.floor(remaining / 60);
            const secs = Math.floor(remaining % 60);
            timeRemaining.textContent = `Estimasi: ${mins}:${secs.toString().padStart(2, '0')}`;
        }

        if (sourceVideo.ended || sourceVideo.currentTime >= sourceVideo.duration - 0.1) {
            // Wait a tiny bit to ensure the last frame is captured
            setTimeout(() => {
                if (isProcessing) recorder.stop();
            }, 200);
        } else {
            requestAnimationFrame(updateProgress);
        }
    };

    recorderStartTime = Date.now();
    updateProgress();
}

// Start the app
init();
