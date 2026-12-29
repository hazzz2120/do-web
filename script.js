const $ = (selector, root = document) => root.querySelector(selector);

/* =========================================================
   PLAYLIST
========================================================= */
const playlist = [
  { title: '2gsang', artist: 'Obito', src: 'music/2gsang.mp3', cover: 'assets/covers/2gsang.jpg' },
  { title: 'Cảm Ơn', artist: 'MCK', src: 'music/camon.mp3', cover: 'assets/covers/camon.jpg' },
  { title: 'Túy ÂM', artist: 'Masew', src: 'music/tuyam.mp3', cover: 'assets/covers/tuyam.jpg' },
  { title: 'The Nights', artist: 'Avicii', src: 'music/TN.mp3', cover: 'assets/covers/thenights.jpg' }
];

/* =========================================================
   ELEMENTS
========================================================= */
const enterScreen = $('#enterScreen');
const profileCard = $('#profileCard');
const playerCard = $('#playerCard');
const audioPlayer = $('#audioPlayer');
const playBtn = $('#playBtn');
const prevBtn = $('#prevBtn');
const nextBtn = $('#nextBtn');
const playIcon = $('#playIcon');
const pauseIcon = $('#pauseIcon');
const trackCoverWrap = $('#trackCoverWrap');
const trackCover = $('#trackCover');
const eqBars = $('#eqBars');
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
const cursorCanvas = $('#cursorCanvas');
const cursorRing = $('#cursorRing');
const cursorDot = $('#cursorDot');

const isFinePointer = window.matchMedia('(pointer: fine)').matches;
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let currentIndex = 0;
let hasEntered = false;
let isAudioPlaying = false;
let lastVolume = 0.45;
let toastTimer = null;
let coverLoadToken = 0;

/* =========================================================
   3D BACKGROUND SCENE (PURE CANVAS 2D)
========================================================= */
if (bgCanvas) {
  const ctx = bgCanvas.getContext('2d');
  let width = 0;
  let height = 0;

  const pointer = {
    x: 0,
    y: 0,
    nx: 0,
    ny: 0,
    smoothNx: 0,
    smoothNy: 0,
    active: false
  };

  // Build normalized icosahedron (12 vertices, 30 edges)
  const phi = (1 + Math.sqrt(5)) / 2;
  const rawIcoVerts = [
    [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
    [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
    [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1]
  ];
  const icoVerts = rawIcoVerts.map(([x, y, z]) => {
    const len = Math.hypot(x, y, z);
    return [x / len, y / len, z / len];
  });
  const icoEdges = [];
  for (let i = 0; i < rawIcoVerts.length; i += 1) {
    for (let j = i + 1; j < rawIcoVerts.length; j += 1) {
      const dx = rawIcoVerts[i][0] - rawIcoVerts[j][0];
      const dy = rawIcoVerts[i][1] - rawIcoVerts[j][1];
      const dz = rawIcoVerts[i][2] - rawIcoVerts[j][2];
      if (Math.hypot(dx, dy, dz) < 2.05) {
        icoEdges.push([i, j]);
      }
    }
  }

  // Inner octahedron (6 vertices, 12 edges)
  const octVerts = [
    [1, 0, 0], [-1, 0, 0],
    [0, 1, 0], [0, -1, 0],
    [0, 0, 1], [0, 0, -1]
  ];
  const octEdges = [];
  for (let i = 0; i < octVerts.length; i += 1) {
    for (let j = i + 1; j < octVerts.length; j += 1) {
      const dx = octVerts[i][0] - octVerts[j][0];
      const dy = octVerts[i][1] - octVerts[j][1];
      const dz = octVerts[i][2] - octVerts[j][2];
      if (Math.hypot(dx, dy, dz) < 1.5) {
        octEdges.push([i, j]);
      }
    }
  }

  const DEPTH_MAX = 900;
  const FOV = 520;
  let stars = [];
  let audioPulse = 0;

  const createStar = (randomZ = true) => ({
    x: (Math.random() - 0.5) * Math.max(width, 1200) * 1.8,
    y: (Math.random() - 0.5) * Math.max(height, 900) * 1.8,
    z: randomZ ? Math.random() * DEPTH_MAX + 60 : DEPTH_MAX,
    speed: Math.random() * 0.45 + 0.18,
    size: Math.random() * 1.4 + 0.5,
    twinkleOffset: Math.random() * Math.PI * 2,
    tint: Math.random() > 0.72 ? '196, 181, 253' : '236, 238, 255'
  });

  const resizeCanvas = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    bgCanvas.width = width * dpr;
    bgCanvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const starCount = Math.min(130, Math.max(55, Math.floor((width * height) / 14500)));
    stars = Array.from({ length: starCount }, () => createStar(true));
  };

  const rotatePoint = ([x, y, z], rx, ry, rz) => {
    // Rotate X
    const cosX = Math.cos(rx);
    const sinX = Math.sin(rx);
    const y1 = y * cosX - z * sinX;
    const z1 = y * sinX + z * cosX;

    // Rotate Y
    const cosY = Math.cos(ry);
    const sinY = Math.sin(ry);
    const x2 = x * cosY + z1 * sinY;
    const z2 = -x * sinY + z1 * cosY;

    // Rotate Z
    const cosZ = Math.cos(rz);
    const sinZ = Math.sin(rz);
    const x3 = x2 * cosZ - y1 * sinZ;
    const y3 = x2 * sinZ + y1 * cosZ;

    return [x3, y3, z2];
  };

  const drawPolyhedron = (verts, edges, radius, centerX, centerY, rx, ry, rz, colorRGB, edgeAlphaBase, vertexGlow) => {
    const projected = verts.map((v) => {
      const [px, py, pz] = rotatePoint(v, rx, ry, rz);
      const wz = pz * radius + 420;
      const scale = FOV / (FOV + wz);
      return {
        x: centerX + px * radius * scale,
        y: centerY + py * radius * scale,
        z: pz,
        scale
      };
    });

    ctx.lineWidth = 1;
    for (const [a, b] of edges) {
      const pa = projected[a];
      const pb = projected[b];
      const depthFactor = Math.max(0.18, Math.min(1, ((pa.z + pb.z) * 0.5 + 1.2) / 2.2));
      ctx.strokeStyle = `rgba(${colorRGB}, ${(edgeAlphaBase * depthFactor).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }

    for (const p of projected) {
      const depthFactor = Math.max(0.25, Math.min(1, (p.z + 1.2) / 2.2));
      const r = (1.6 + vertexGlow * 0.9) * p.scale * 1.45;
      ctx.fillStyle = `rgba(${colorRGB}, ${(0.55 * depthFactor + vertexGlow * 0.25).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  if (isFinePointer) {
    window.addEventListener('mousemove', (e) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.nx = (e.clientX / Math.max(1, width) - 0.5) * 2;
      pointer.ny = (e.clientY / Math.max(1, height) - 0.5) * 2;
      pointer.active = true;
    });
    document.addEventListener('mouseleave', () => {
      pointer.active = false;
    });
  }

  let lastTime = performance.now();
  let angle = 0;

  const renderScene = (now) => {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    ctx.clearRect(0, 0, width, height);

    pointer.smoothNx += (pointer.nx - pointer.smoothNx) * 0.06;
    pointer.smoothNy += (pointer.ny - pointer.smoothNy) * 0.06;

    const targetPulse = isAudioPlaying ? 1 : 0;
    audioPulse += (targetPulse - audioPulse) * 0.05;
    const beatWave = audioPulse > 0.01 ? (Math.sin(now * 0.0045) * 0.5 + 0.5) * audioPulse : 0;

    const cx = width * 0.5;
    const cy = height * 0.5;
    const parallaxX = pointer.smoothNx * 55;
    const parallaxY = pointer.smoothNy * 40;

    const projectedStars = [];
    const nearPointerStars = [];
    const speedMult = prefersReducedMotion ? 0.2 : 1 + audioPulse * 0.35;

    for (const s of stars) {
      s.z -= s.speed * speedMult * 60 * dt;
      if (s.z <= 24) {
        Object.assign(s, createStar(false));
      }

      const scale = FOV / (FOV + s.z);
      const sx = cx + (s.x - parallaxX * (1 - s.z / DEPTH_MAX)) * scale;
      const sy = cy + (s.y - parallaxY * (1 - s.z / DEPTH_MAX)) * scale;

      if (sx < -40 || sx > width + 40 || sy < -40 || sy > height + 40) continue;

      const depthAlpha = Math.max(0.08, Math.min(0.9, 1 - s.z / DEPTH_MAX));
      const twinkle = 0.78 + 0.22 * Math.sin(now * 0.002 + s.twinkleOffset);
      const alpha = depthAlpha * twinkle;
      const radius = Math.max(0.45, s.size * scale * 1.9);

      projectedStars.push({ x: sx, y: sy, alpha, radius, tint: s.tint });

      if (pointer.active && isFinePointer) {
        const distToPointer = Math.hypot(sx - pointer.x, sy - pointer.y);
        if (distToPointer < 190) {
          nearPointerStars.push({ x: sx, y: sy, dist: distToPointer });
        }
      }
    }

    // Interactive constellation lines near pointer
    if (nearPointerStars.length > 1) {
      ctx.lineWidth = 0.85;
      for (let i = 0; i < nearPointerStars.length; i += 1) {
        const a = nearPointerStars[i];
        for (let j = i + 1; j < nearPointerStars.length; j += 1) {
          const b = nearPointerStars[j];
          const pairDist = Math.hypot(a.x - b.x, a.y - b.y);
          if (pairDist < 115) {
            const fade = (1 - pairDist / 115) * (1 - Math.max(a.dist, b.dist) / 190);
            ctx.strokeStyle = `rgba(196, 181, 253, ${(fade * 0.34).toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }
    }

    // Draw starfield particles
    for (const ps of projectedStars) {
      ctx.fillStyle = `rgba(${ps.tint}, ${ps.alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(ps.x, ps.y, ps.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rotating 3D wireframe polyhedra (icosahedron + inner octahedron)
    angle += dt * (prefersReducedMotion ? 0.08 : 0.24 + audioPulse * 0.14);
    const polyCenterX = cx + pointer.smoothNx * 28;
    const polyCenterY = cy + pointer.smoothNy * 22;
    const baseRadius = Math.min(width, height) * 0.27;
    const outerRadius = baseRadius * (1 + beatWave * 0.055);
    const innerRadius = outerRadius * 0.54;

    const rx = angle * 0.72 + pointer.smoothNy * 0.55;
    const ry = angle * 1.05 + pointer.smoothNx * 0.65;
    const rz = angle * 0.38;

    drawPolyhedron(
      icoVerts,
      icoEdges,
      outerRadius,
      polyCenterX,
      polyCenterY,
      rx,
      ry,
      rz,
      '205, 198, 255',
      0.16 + beatWave * 0.09,
      beatWave
    );

    drawPolyhedron(
      octVerts,
      octEdges,
      innerRadius,
      polyCenterX,
      polyCenterY,
      -rx * 1.35,
      -ry * 1.15,
      rz * 1.5,
      '152, 128, 255',
      0.22 + beatWave * 0.12,
      beatWave
    );

    requestAnimationFrame(renderScene);
  };

  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  requestAnimationFrame(renderScene);
}

/* =========================================================
   3D CARD TILT (DESKTOP POINTER ONLY)
========================================================= */
function setupCardTilt(card, maxTilt = 8.5) {
  if (!card || !isFinePointer) return;

  let targetRx = 0;
  let targetRy = 0;
  let currentRx = 0;
  let currentRy = 0;
  let targetMx = 50;
  let targetMy = 50;
  let currentMx = 50;
  let currentMy = 50;
  let isHovering = false;
  let rafId = null;

  const updateLoop = () => {
    const ease = isHovering ? 0.16 : 0.1;
    currentRx += (targetRx - currentRx) * ease;
    currentRy += (targetRy - currentRy) * ease;
    currentMx += (targetMx - currentMx) * ease;
    currentMy += (targetMy - currentMy) * ease;

    card.style.transform = `perspective(1000px) rotateX(${currentRx.toFixed(2)}deg) rotateY(${currentRy.toFixed(2)}deg)`;
    card.style.setProperty('--mx', `${currentMx.toFixed(1)}%`);
    card.style.setProperty('--my', `${currentMy.toFixed(1)}%`);

    const settled =
      !isHovering &&
      Math.abs(currentRx) < 0.02 &&
      Math.abs(currentRy) < 0.02;

    if (settled) {
      card.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg)';
      rafId = null;
      return;
    }

    rafId = requestAnimationFrame(updateLoop);
  };

  const ensureLoop = () => {
    if (!rafId) rafId = requestAnimationFrame(updateLoop);
  };

  card.addEventListener('mouseenter', () => {
    isHovering = true;
    card.classList.add('is-tilting');
    ensureLoop();
  });

  card.addEventListener('mousemove', (e) => {
    const rect = card.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const ny = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));

    targetRy = (nx - 0.5) * 2 * maxTilt;
    targetRx = -(ny - 0.5) * 2 * maxTilt;
    targetMx = nx * 100;
    targetMy = ny * 100;
    ensureLoop();
  });

  card.addEventListener('mouseleave', () => {
    isHovering = false;
    card.classList.remove('is-tilting');
    targetRx = 0;
    targetRy = 0;
    targetMx = 50;
    targetMy = 50;
    ensureLoop();
  });
}

setupCardTilt(profileCard, 8.5);
setupCardTilt(playerCard, 7.5);

/* =========================================================
   CUSTOM CURSOR ENGINE (DESKTOP POINTER ONLY)
========================================================= */
if (isFinePointer && cursorDot && cursorRing && cursorCanvas) {
  const cCtx = cursorCanvas.getContext('2d');
  let cWidth = 0;
  let cHeight = 0;

  const resizeCursorCanvas = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cWidth = window.innerWidth;
    cHeight = window.innerHeight;
    cursorCanvas.width = cWidth * dpr;
    cursorCanvas.height = cHeight * dpr;
    cCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  resizeCursorCanvas();
  window.addEventListener('resize', resizeCursorCanvas);

  let mouseX = -100;
  let mouseY = -100;
  let lastSparkleX = -100;
  let lastSparkleY = -100;
  let ringX = -100;
  let ringY = -100;
  let ringVx = 0;
  let ringVy = 0;
  let cursorVisible = false;

  const sparkles = [];
  const ripples = [];
  const interactiveSelector = 'a, button, input, [role="button"], [role="slider"], .badge, .project-pill, .progress-bar';

  const setCursorVisibility = (visible) => {
    cursorVisible = visible;
    const opacity = visible ? '1' : '0';
    cursorDot.style.opacity = opacity;
    cursorRing.style.opacity = opacity;
  };

  setCursorVisibility(false);

  window.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;

    if (!cursorVisible) {
      ringX = mouseX;
      ringY = mouseY;
      lastSparkleX = mouseX;
      lastSparkleY = mouseY;
      cursorDot.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) translate(-50%, -50%)`;
      cursorRing.style.transform = `translate3d(${ringX.toFixed(2)}px, ${ringY.toFixed(2)}px, 0) translate(-50%, -50%)`;
      setCursorVisibility(true);
    }

    cursorDot.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) translate(-50%, -50%)`;

    const dist = Math.hypot(mouseX - lastSparkleX, mouseY - lastSparkleY);
    if (dist > 6 && !prefersReducedMotion) {
      const count = Math.min(3, Math.floor(dist / 10) + 1);
      for (let i = 0; i < count; i += 1) {
        sparkles.push({
          x: mouseX + (Math.random() - 0.5) * 8,
          y: mouseY + (Math.random() - 0.5) * 8,
          vx: (Math.random() - 0.5) * 0.9,
          vy: (Math.random() - 0.5) * 0.9 - 0.25,
          size: Math.random() * 2 + 0.9,
          life: 1,
          decay: Math.random() * 0.03 + 0.025,
          hue: Math.random() > 0.45 ? '216, 200, 255' : '255, 255, 255'
        });
      }
      if (sparkles.length > 90) {
        sparkles.splice(0, sparkles.length - 90);
      }
      lastSparkleX = mouseX;
      lastSparkleY = mouseY;
    }

    const hovered = e.target?.closest?.(interactiveSelector);
    cursorRing.classList.toggle('is-hovering', Boolean(hovered));
    cursorDot.classList.toggle('is-hovering', Boolean(hovered));
  });

  window.addEventListener('mousedown', (e) => {
    cursorRing.classList.add('is-clicking');
    cursorDot.classList.add('is-clicking');
    if (!prefersReducedMotion) {
      ripples.push({
        x: e.clientX,
        y: e.clientY,
        radius: 6,
        maxRadius: 38,
        life: 1
      });
    }
  });

  window.addEventListener('mouseup', () => {
    cursorRing.classList.remove('is-clicking');
    cursorDot.classList.remove('is-clicking');
  });

  document.addEventListener('mouseleave', () => {
    setCursorVisibility(false);
    cursorRing.classList.remove('is-hovering', 'is-clicking');
    cursorDot.classList.remove('is-hovering', 'is-clicking');
  });

  const renderCursorFX = () => {
    if (cursorVisible) {
      const stiffness = 0.22;
      const damping = 0.72;
      ringVx = (ringVx + (mouseX - ringX) * stiffness) * damping;
      ringVy = (ringVy + (mouseY - ringY) * stiffness) * damping;
      ringX += ringVx;
      ringY += ringVy;

      cursorRing.style.transform = `translate3d(${ringX.toFixed(2)}px, ${ringY.toFixed(2)}px, 0) translate(-50%, -50%)`;
    }

    cCtx.clearRect(0, 0, cWidth, cHeight);

    for (let i = sparkles.length - 1; i >= 0; i -= 1) {
      const s = sparkles[i];
      s.x += s.vx;
      s.y += s.vy;
      s.life -= s.decay;
      if (s.life <= 0) {
        sparkles.splice(i, 1);
        continue;
      }

      cCtx.fillStyle = `rgba(${s.hue}, ${(s.life * 0.75).toFixed(3)})`;
      cCtx.beginPath();
      cCtx.arc(s.x, s.y, s.size * s.life, 0, Math.PI * 2);
      cCtx.fill();
    }

    for (let i = ripples.length - 1; i >= 0; i -= 1) {
      const r = ripples[i];
      r.radius += (r.maxRadius - r.radius) * 0.16;
      r.life -= 0.045;
      if (r.life <= 0) {
        ripples.splice(i, 1);
        continue;
      }

      cCtx.strokeStyle = `rgba(196, 181, 253, ${(r.life * 0.65).toFixed(3)})`;
      cCtx.lineWidth = 1.4;
      cCtx.beginPath();
      cCtx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      cCtx.stroke();
    }

    requestAnimationFrame(renderCursorFX);
  };

  requestAnimationFrame(renderCursorFX);
}

/* =========================================================
   BIO TYPEWRITER
========================================================= */
if (typewriterText) {
  const phrases = [
    "One day you'll leave this world behind",
    "Một ngày nào đó bạn sẽ rời bỏ thế giới này",
    "So live a life you will remember",
    "Vậy nên hãy sống một cuộc đời thật đáng nhớ"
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
  isAudioPlaying = Boolean(isPlaying);
  if (playIcon && pauseIcon) {
    playIcon.classList.toggle('hidden', isAudioPlaying);
    pauseIcon.classList.toggle('hidden', !isAudioPlaying);
  }
  if (trackCoverWrap) {
    trackCoverWrap.classList.toggle('is-playing', isAudioPlaying);
  }
  if (eqBars) {
    eqBars.classList.toggle('is-playing', isAudioPlaying);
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

function updateTrackCover(track) {
  if (!trackCover || !track.cover) return;
  const token = ++coverLoadToken;
  const nextAlt = `${track.title} - ${track.artist}`;
  const currentSrc = trackCover.getAttribute('src');

  if (currentSrc === track.cover) {
    trackCover.alt = nextAlt;
    trackCover.style.opacity = '1';
    return;
  }

  trackCover.style.opacity = '0';

  const applyCover = () => {
    if (token !== coverLoadToken) return;
    const reveal = () => {
      if (token !== coverLoadToken) return;
      trackCover.style.opacity = '1';
    };
    trackCover.addEventListener('load', reveal, { once: true });
    trackCover.addEventListener('error', reveal, { once: true });
    trackCover.src = track.cover;
    trackCover.alt = nextAlt;
    if (trackCover.complete) reveal();
    setTimeout(reveal, 350);
  };

  setTimeout(applyCover, 140);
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

  updateTrackCover(track);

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
  document.body.classList.add('is-entered');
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
