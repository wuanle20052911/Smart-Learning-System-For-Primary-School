export const AVATAR_BACKDROPS = [
  {
    id: 'winter',
    name: 'Đêm tuyết',
    icon: '❄️',
    swatch: 'linear-gradient(135deg, #1d3b72, #5ca7e8)',
    sky: ['#1b3668', '#3c78c2', '#b9e2ff'],
    floor: '#e7f4ff'
  },
  {
    id: 'sunny',
    name: 'Phòng nắng',
    icon: '☀️',
    swatch: 'linear-gradient(135deg, #74d2ff, #ffd586)',
    sky: ['#7ed5ff', '#d9f4ff'],
    floor: '#f5ce8d'
  },
  {
    id: 'garden',
    name: 'Vườn hoa',
    icon: '🌿',
    swatch: 'linear-gradient(135deg, #7be0ff, #65c96e)',
    sky: ['#8ae0ff', '#e4f9ff'],
    floor: '#77cf6b'
  },
  {
    id: 'space',
    name: 'Vũ trụ',
    icon: '🚀',
    swatch: 'linear-gradient(135deg, #1f1b52, #7a52c7)',
    sky: ['#16133d', '#3e2c7a', '#7c5cd6'],
    floor: '#322666'
  },
  {
    id: 'ocean',
    name: 'Đại dương',
    icon: '🌊',
    swatch: 'linear-gradient(135deg, #1aa3d8, #63e2d8)',
    sky: ['#138ec4', '#4ecde6', '#a8f2f0'],
    floor: '#f2d399'
  },
  {
    id: 'classroom',
    name: 'Lớp học',
    icon: '🏫',
    swatch: 'linear-gradient(135deg, #ffe8b6, #2d6a4f)',
    sky: ['#fff3d4', '#fde2a8'],
    floor: '#d8a468'
  }
];

export const DEFAULT_BACKDROP_ID = 'winter';

export function getBackdropById(id) {
  return AVATAR_BACKDROPS.find((item) => item.id === id) || AVATAR_BACKDROPS[0];
}

export function getBackdropStorageKey(studentId) {
  return `mathjoy-avatar-backdrop-${studentId || 'guest'}`;
}

export function readStoredBackdrop(studentId) {
  try {
    const saved = localStorage.getItem(getBackdropStorageKey(studentId));
    return getBackdropById(saved || DEFAULT_BACKDROP_ID).id;
  } catch {
    return DEFAULT_BACKDROP_ID;
  }
}

export function saveStoredBackdrop(studentId, backdropId) {
  const valid = getBackdropById(backdropId).id;
  try {
    localStorage.setItem(getBackdropStorageKey(studentId), valid);
  } catch {
    // Ignore storage errors in private browsing.
  }
  return valid;
}

export function drawBackdropOnCanvas(ctx, width, height, backdropId) {
  const bg = getBackdropById(backdropId);
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  bg.sky.forEach((color, idx) => {
    grad.addColorStop(bg.sky.length === 1 ? 0 : idx / (bg.sky.length - 1), color);
  });
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Decorative sky elements per backdrop
  ctx.save();
  if (bg.id === 'winter') {
    // Moon + snowflakes
    ctx.fillStyle = '#fff5b8';
    ctx.beginPath();
    ctx.arc(width * 0.82, height * 0.14, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    [[0.12, 0.14, 5], [0.28, 0.22, 4], [0.46, 0.1, 6], [0.64, 0.18, 4], [0.88, 0.28, 5], [0.18, 0.36, 4], [0.76, 0.38, 6], [0.35, 0.32, 3], [0.56, 0.27, 4]].forEach(([x, y, r]) => {
      ctx.beginPath();
      ctx.arc(width * x, height * y, r, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (bg.id === 'sunny' || bg.id === 'garden') {
    // Sun + soft clouds
    ctx.fillStyle = '#ffe15d';
    ctx.beginPath();
    ctx.arc(width * 0.82, height * 0.14, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    [[0.2, 0.16, 26], [0.25, 0.15, 32], [0.31, 0.17, 24], [0.64, 0.24, 22], [0.69, 0.23, 26], [0.74, 0.25, 20]].forEach(([x, y, r]) => {
      ctx.beginPath();
      ctx.arc(width * x, height * y, r, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (bg.id === 'space') {
    // Stars + ringed planet
    ctx.fillStyle = 'rgba(255, 248, 205, 0.9)';
    [[0.12, 0.12, 3], [0.26, 0.2, 4], [0.42, 0.09, 3], [0.58, 0.16, 4], [0.88, 0.24, 3], [0.16, 0.38, 3], [0.76, 0.35, 4], [0.32, 0.32, 2.5], [0.68, 0.1, 3]].forEach(([x, y, r]) => {
      ctx.beginPath();
      ctx.arc(width * x, height * y, r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = '#ff9f68';
    ctx.beginPath();
    ctx.arc(width * 0.8, height * 0.17, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 232, 166, 0.8)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(width * 0.8, height * 0.17, 46, 12, -0.25, 0, Math.PI * 2);
    ctx.stroke();
  } else if (bg.id === 'ocean') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 3;
    [[0.16, 0.22, 14], [0.22, 0.32, 9], [0.82, 0.18, 16], [0.75, 0.28, 10], [0.86, 0.38, 8]].forEach(([x, y, r]) => {
      ctx.beginPath();
      ctx.arc(width * x, height * y, r, 0, Math.PI * 2);
      ctx.stroke();
    });
  } else if (bg.id === 'classroom') {
    // Green chalkboard
    ctx.fillStyle = '#245c43';
    ctx.strokeStyle = '#9c6631';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(width * 0.1, height * 0.1, width * 0.8, height * 0.38, 16);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Floor band
  const floorY = height * 0.72;
  ctx.fillStyle = bg.floor;
  ctx.fillRect(0, floorY, width, height - floorY);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fillRect(0, floorY, width, 6);
}
