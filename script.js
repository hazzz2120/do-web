const $ = (selector, root = document) => root.querySelector(selector);

/* =========================================================
   PLAYLIST
========================================================= */
const playlist = [
  { title: '2gsang', artist: 'Obito', src: 'music/2gsang.mp3' },
  { title: 'Cảm Ơn', artist: 'MCK', src: 'music/camon.mp3' },
  { title: 'Túy ÂM', artist: 'Masew', src: 'music/tuyam.mp3' },
  { title: 'The Night', artist: 'Avicii', src: 'music/TN.mp3' }
];

/* =========================================================
   ELEMENTS
========================================================= */
const enterScreen = $('#enterScreen');
const profileCard = $('#profileCard');
const audioPlayer = $('#audioPlayer');
const playBtn = $('#playBtn');
const prevBtn = $('#prevBtn');
const nextBtn = $('#nextBtn');
const playIcon = $('#playIcon');
const pauseIcon = $('#pauseIcon');
const discIcon = $('#discIcon');
const trackTitle = $('#trackTitle');
const trackArtist = $('#trackArtist');
const trackCount = $('#trackCount');
const progressBar = $('#progressBar');
const progressFill = $('#progressFill');
const currentTimeEl = $('#currentTime');
const durationEl = $('#duration');
const muteBtn = $('#muteBtn');
const volIconOn = $('#volIconOn');
const volIconOff = $('#volIconOff');
const volumeSlider = $('#volumeSlider');
const copyHandleBtn = $('#copyHandleBtn');
const toast = $('#toast');
const typewriterText = $('#typewriterText');
const bgCanvas = $('#bgCanvas');

let currentIndex = 0;
let hasEntered = false;
let lastVolume = 0.45;
let toastTimer = null;

/* =========================================================
   SUBTLE PARTICLE CANVAS
========================================================= */
if (bgCanvas) {
  const ctx = bgCanvas.getContext('2d');
  let width = 0;
  let height = 0;
  let particles = [];

  const resizeCanvas = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    bgCanvas.width = width * dpr;
    bgCanvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const count = Math.min(70, Math.max(30, Math.floor(width / 22)));
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 1.4 + 0.4,
      vy: Math.random() * 0.35 + 0.12,
      vx: (Math.random() - 0.5) * 0.18,
      alpha: Math.random() * 0.45 + 0.12
    }));
  };

  const renderParticles = () => {
    ctx.clearRect(0, 0, width, height);

    for (const p of particles) {
      p.y += p.vy;
      p.x += p.vx;

      if (p.y > height + 4) {
        p.y = -4;
        p.x = Math.random() * width;
      }
      if (p.x < -4) p.x = width + 4;
      if (p.x > width + 4) p.x = -4;

      ctx.fillStyle = `rgba(255, 255, 255, ${p.alpha})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    requestAnimationFrame(renderParticles);
  };

  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  requestAnimationFrame(renderParticles);
}

/* =========================================================
   3D CARD TILT (DESKTOP POINTER ONLY)
========================================================= */
if (profileCard && window.matchMedia('(pointer: fine)').matches) {
  profileCard.addEventListener('mousemove', (e) => {
    const rect = profileCard.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    profileCard.style.transform = `perspective(900px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 5).toFixed(2)}deg)`;
  });

  profileCard.addEventListener('mouseleave', () => {
    profileCard.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg)';
  });
}

/* =========================================================
   BIO TYPEWRITER
========================================================= */
if (typewriterText) {
  const phrases = [
    'Thích code & thiết kế web',
    'Đang theo đuổi lập trình thi đấu (C++)',
    'Nhận làm web lớp, cá nhân theo yêu cầu'
  ];

  let phraseIdx = 0;
  let charIdx = 0;
  let isDeleting = false;

  const tickTypewriter = () => {
    const currentPhrase = phrases[phraseIdx];
    if (isDeleting) {
      charIdx -= 1;
    } else {
      charIdx += 1;
    }

    typewriterText.textContent = currentPhrase.slice(0, charIdx);

    let delay = isDeleting ? 34 : 58;
    if (!isDeleting && charIdx === currentPhrase.length) {
      delay = 1900;
      isDeleting = true;
    } else if (isDeleting && charIdx === 0) {
      isDeleting = false;
      phraseIdx = (phraseIdx + 1) % phrases.length;
      delay = 360;
    }

    setTimeout(tickTypewriter, delay);
  };

  tickTypewriter();
}

/* =========================================================
   MUSIC PLAYER & VOLUME
========================================================= */
function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function updatePlayState(isPlaying) {
  if (playIcon && pauseIcon) {
    playIcon.classList.toggle('hidden', isPlaying);
    pauseIcon.classList.toggle('hidden', !isPlaying);
  }
  if (discIcon) {
    discIcon.classList.toggle('is-playing', isPlaying);
  }
}

function updateVolumeUI(volume, muted) {
  const isMuted = muted || volume === 0;
  if (volIconOn && volIconOff) {
    volIconOn.classList.toggle('hidden', isMuted);
    volIconOff.classList.toggle('hidden', !isMuted);
  }
  if (volumeSlider) {
    volumeSlider.value = isMuted ? 0 : volume;
  }
}

function loadTrack(index, autoplay = false) {
  if (!playlist.length || !audioPlayer) return;
  currentIndex = (index + playlist.length) % playlist.length;
  const track = playlist[currentIndex];

  audioPlayer.src = track.src;
  if (trackTitle) trackTitle.textContent = track.title;
  if (trackArtist) trackArtist.textContent = track.artist;
  if (trackCount) {
    const num = String(currentIndex + 1).padStart(2, '0');
    const total = String(playlist.length).padStart(2, '0');
    trackCount.textContent = `${num} / ${total}`;
  }

  if (progressFill) progressFill.style.width = '0%';
  if (currentTimeEl) currentTimeEl.textContent = '0:00';
  if (durationEl) durationEl.textContent = '0:00';

  if (autoplay) {
    audioPlayer.play().then(() => {
      updatePlayState(true);
    }).catch(() => {
      updatePlayState(false);
    });
  } else {
    updatePlayState(false);
  }
}

if (audioPlayer) {
  audioPlayer.volume = lastVolume;
  updateVolumeUI(lastVolume, false);
  loadTrack(0, false);

  audioPlayer.addEventListener('loadedmetadata', () => {
    if (durationEl) durationEl.textContent = formatTime(audioPlayer.duration);
  });

  audioPlayer.addEventListener('timeupdate', () => {
    if (!audioPlayer.duration) return;
    const pct = (audioPlayer.currentTime / audioPlayer.duration) * 100;
    if (progressFill) progressFill.style.width = `${pct}%`;
    if (progressBar) progressBar.setAttribute('aria-valuenow', String(Math.round(pct)));
    if (currentTimeEl) currentTimeEl.textContent = formatTime(audioPlayer.currentTime);
  });

  audioPlayer.addEventListener('play', () => updatePlayState(true));
  audioPlayer.addEventListener('pause', () => updatePlayState(false));
  audioPlayer.addEventListener('ended', () => loadTrack(currentIndex + 1, true));
}

if (playBtn && audioPlayer) {
  playBtn.addEventListener('click', () => {
    if (audioPlayer.paused) {
      audioPlayer.play().catch(() => {});
    } else {
      audioPlayer.pause();
    }
  });
}

if (prevBtn) {
  prevBtn.addEventListener('click', () => loadTrack(currentIndex - 1, true));
}

if (nextBtn) {
  nextBtn.addEventListener('click', () => loadTrack(currentIndex + 1, true));
}

if (progressBar && audioPlayer) {
  progressBar.addEventListener('click', (e) => {
    if (!audioPlayer.duration) return;
    const rect = progressBar.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    audioPlayer.currentTime = ratio * audioPlayer.duration;
  });
}

if (volumeSlider && audioPlayer) {
  volumeSlider.addEventListener('input', (e) => {
    const val = parseFloat(e.target.value);
    audioPlayer.volume = val;
    audioPlayer.muted = val === 0;
    if (val > 0) lastVolume = val;
    updateVolumeUI(val, audioPlayer.muted);
  });
}

if (muteBtn && audioPlayer) {
  muteBtn.addEventListener('click', () => {
    if (audioPlayer.muted || audioPlayer.volume === 0) {
      audioPlayer.muted = false;
      audioPlayer.volume = lastVolume > 0 ? lastVolume : 0.45;
    } else {
      lastVolume = audioPlayer.volume;
      audioPlayer.muted = true;
    }
    updateVolumeUI(audioPlayer.volume, audioPlayer.muted);
  });
}

/* =========================================================
   ENTER SPLASH & SHORTCUTS
========================================================= */
function enterSite() {
  if (hasEntered) return;
  hasEntered = true;
  if (enterScreen) enterScreen.classList.add('is-hidden');
  if (audioPlayer) {
    audioPlayer.play().then(() => {
      updatePlayState(true);
    }).catch(() => {
      updatePlayState(false);
    });
  }
}

if (enterScreen) {
  enterScreen.addEventListener('click', enterSite);
  enterScreen.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      enterSite();
    }
  });
}

document.addEventListener('keydown', (e) => {
  if (!hasEntered || !audioPlayer) return;
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'BUTTON' || tag === 'A') return;

  if (e.code === 'Space') {
    e.preventDefault();
    if (audioPlayer.paused) {
      audioPlayer.play().catch(() => {});
    } else {
      audioPlayer.pause();
    }
  } else if (e.code === 'ArrowRight') {
    loadTrack(currentIndex + 1, true);
  } else if (e.code === 'ArrowLeft') {
    loadTrack(currentIndex - 1, true);
  }
});

/* =========================================================
   COPY HANDLE TOAST
========================================================= */
function showToast(message) {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('is-visible');
  }, 2000);
}

if (copyHandleBtn) {
  copyHandleBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText('@vianh');
      showToast('Đã sao chép @vianh');
    } catch {
      showToast('@vianh');
    }
  });
}
