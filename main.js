// ==========================================================================
// 粒子爱心 · 游离粒子状态
// ==========================================================================

const canvas = document.getElementById('heart');
const ctx = canvas.getContext('2d');

let W = 0;
let H = 0;
let scale = 1;
let cx = 0;
let cy = 0;

const mouse = { x: -9999, y: -9999 };
const MOUSE_RADIUS = 90;
const TEXT_LINES = ['我爱你', '袁可欣'];
const TEXT_DURATION = 3000;

let particles = [];
let mode = 'heart';
let modeEndTime = 0;

// ---------- 爱心参数方程 ----------
// 经典心形：x = 16 sin³t
//           y = 13 cos t - 5 cos 2t - 2 cos 3t - cos 4t
function heartX(t) { return 16 * Math.pow(Math.sin(t), 3); }
function heartY(t) { return 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t); }

// ---------- 颜色插值（底部深红 -> 顶部浅粉） ----------
function lerpColor(a, b, t) {
  const ar = parseInt(a.slice(1, 3), 16);
  const ag = parseInt(a.slice(3, 5), 16);
  const ab = parseInt(a.slice(5, 7), 16);
  const br = parseInt(b.slice(1, 3), 16);
  const bg = parseInt(b.slice(3, 5), 16);
  const bb = parseInt(b.slice(5, 7), 16);
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return `rgb(${r},${g},${bl})`;
}

// ---------- 均匀采样（拒绝采样 + 射线法包含测试） ----------
const OUTLINE_SAMPLES = 512;
let outline = [];
let bounds = { minX: 0, maxX: 0, minY: 0, maxY: 0 };

function buildOutline() {
  outline = [];
  for (let i = 0; i < OUTLINE_SAMPLES; i++) {
    const t = (i / OUTLINE_SAMPLES) * Math.PI * 2;
    outline.push({ x: heartX(t), y: heartY(t) });
  }

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of outline) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  bounds = { minX, maxX, minY, maxY };
}

// 射线法：判断点是否在爱心内部
function pointInPolygon(x, y) {
  let inside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const xi = outline[i].x, yi = outline[i].y;
    const xj = outline[j].x, yj = outline[j].y;
    if ((yi > y) !== (yj > y) &&
        x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

// 在爱心内部均匀采样一个点
function sampleHeartPoint() {
  const w = bounds.maxX - bounds.minX;
  const h = bounds.maxY - bounds.minY;
  for (let attempt = 0; attempt < 50; attempt++) {
    const x = bounds.minX + Math.random() * w;
    const y = bounds.minY + Math.random() * h;
    if (pointInPolygon(x, y)) return { x, y };
  }
  // 兜底：极少情况下退化为参数填充
  const t = Math.random() * Math.PI * 2;
  const r = Math.random();
  return { x: heartX(t) * r, y: heartY(t) * r };
}

// ---------- 生成粒子 ----------
function initParticles() {
  const density = 0.0016; // 每像素粒子密度
  const count = Math.min(3000, Math.max(1000, Math.floor(W * H * density)));
  particles = [];

  const bottom = '#c7003e';
  const top = '#ffd1dc';

  for (let i = 0; i < count; i++) {
    // 在爱心内部均匀采样
    const pt = sampleHeartPoint();
    const hx = pt.x;
    const hy = pt.y;

    // 归一化高度用于上色（顶部浅粉 -> 底部深红）
    const n = (hy - bounds.minY) / (bounds.maxY - bounds.minY);

    particles.push({
      hx, hy,
      // 初始位置随机散布全屏，开场时汇聚成爱心
      x: Math.random() * W,
      y: Math.random() * H,
      vx: 0,
      vy: 0,
      // 游离漂移参数（每颗粒子随机相位 / 频率 / 幅度）
      px: Math.random() * Math.PI * 2,
      py: Math.random() * Math.PI * 2,
      fx: 0.6 + Math.random() * 1.2,
      fy: 0.6 + Math.random() * 1.2,
      amp: 1.5 + Math.random() * 3.5,
      size: 0.6 + Math.random() * 1.7,
      color: lerpColor(bottom, top, Math.max(0, Math.min(1, n))),
    });
  }
}

// ---------- 生成文字目标点（我爱你，袁可欣，拆成两行更清晰） ----------
function buildTextPoints() {
  const baseSize = 200;
  const lineHeightRatio = 1.35;
  const fontAt = (size) =>
    `${size}px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif`;

  const tmp = document.createElement('canvas');
  const tctx = tmp.getContext('2d');
  tctx.font = fontAt(baseSize);

  // 测量最宽一行的宽度
  let maxW = 0;
  for (const line of TEXT_LINES) {
    maxW = Math.max(maxW, tctx.measureText(line).width);
  }
  const totalH = baseSize * lineHeightRatio * TEXT_LINES.length;

  // 按宽、高共同缩放，保证不溢出
  const scale = Math.min((W * 0.85) / maxW, (H * 0.55) / totalH);
  const fontSize = baseSize * scale;
  const tw = Math.max(1, Math.ceil(maxW * scale));
  const th = Math.max(1, Math.ceil(totalH * scale));

  tmp.width = tw;
  tmp.height = th;
  tctx.font = fontAt(fontSize);
  tctx.fillStyle = '#fff';
  tctx.textAlign = 'center';
  tctx.textBaseline = 'middle';

  // 逐行绘制（垂直居中、水平居中）
  const perLine = th / TEXT_LINES.length;
  TEXT_LINES.forEach((line, i) => {
    tctx.fillText(line, tw / 2, perLine * i + perLine / 2);
  });

  const imageData = tctx.getImageData(0, 0, tw, th);
  const data = imageData.data;
  const pts = [];
  const step = 1;
  for (let y = 0; y < th; y += step) {
    for (let x = 0; x < tw; x += step) {
      if (data[(y * tw + x) * 4 + 3] > 128) {
        pts.push({ x: x - tw / 2, y: y - th / 2 });
      }
    }
  }
  if (pts.length === 0) return;

  // 为每颗粒子随机分配一个文字目标点
  for (const p of particles) {
    const pt = pts[Math.floor(Math.random() * pts.length)];
    p.sx = pt.x;
    p.sy = pt.y;
  }
}

// ---------- 尺寸适配 ----------
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.floor(W * dpr);
  canvas.height = Math.floor(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  cx = W / 2;
  cy = H / 2;
  scale = Math.min(W, H) / 34;

  initParticles();
  buildTextPoints();
}

// ---------- 更新 ----------
function update(time) {
  for (const p of particles) {
    // 基础目标：爱心 或 文字
    let bx, by;
    if (mode === 'heart') {
      bx = cx + p.hx * scale;
      by = cy - p.hy * scale;
    } else {
      bx = cx + p.sx;
      by = cy + p.sy;
    }

    // 游离漂移（文字态减小幅度，让字更清晰）
    const drift = mode === 'text' ? 0.3 : 1;
    const dx = p.amp * Math.sin(time * p.fx + p.px) * drift;
    const dy = p.amp * Math.sin(time * p.fy + p.py) * drift;

    const tx = bx + dx;
    const ty = by + dy;

    // 弹簧力，拉回目标（更慢、更柔和）
    p.vx += (tx - p.x) * 0.05;
    p.vy += (ty - p.y) * 0.05;

    // 鼠标斥力（粒子被推散后又飘回）
    const mdx = p.x - mouse.x;
    const mdy = p.y - mouse.y;
    const md = Math.hypot(mdx, mdy);
    if (md < MOUSE_RADIUS && md > 0.001) {
      const f = (1 - md / MOUSE_RADIUS) * 2.5;
      p.vx += (mdx / md) * f;
      p.vy += (mdy / md) * f;
    }

    // 阻尼
    p.vx *= 0.90;
    p.vy *= 0.90;

    p.x += p.vx;
    p.y += p.vy;
  }
}

// ---------- 绘制 ----------
function draw() {
  ctx.clearRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter'; // 叠加发光

  for (const p of particles) {
    // 外圈柔光
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * 2.4, 0, Math.PI * 2);
    ctx.fill();

    // 亮核
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

// ---------- 主循环 ----------
function loop(ts) {
  // 文字态持续 3 秒后散开，变回爱心
  if (mode === 'text' && ts >= modeEndTime) {
    mode = 'heart';
  }
  update(ts / 1000);
  draw();
  requestAnimationFrame(loop);
}

// ---------- 交互 ----------
window.addEventListener('resize', resize);

// 点击 -> 粒子聚成文字，3 秒后散开变回爱心
canvas.addEventListener('click', () => {
  mode = 'text';
  modeEndTime = performance.now() + TEXT_DURATION;
});

window.addEventListener('mousemove', (e) => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
});

window.addEventListener('mouseleave', () => {
  mouse.x = -9999;
  mouse.y = -9999;
});

window.addEventListener(
  'touchmove',
  (e) => {
    const touch = e.touches[0];
    if (touch) {
      mouse.x = touch.clientX;
      mouse.y = touch.clientY;
    }
  },
  { passive: true }
);

window.addEventListener('touchend', () => {
  mouse.x = -9999;
  mouse.y = -9999;
});

// ---------- 启动 ----------
buildOutline();
resize();
requestAnimationFrame(loop);
