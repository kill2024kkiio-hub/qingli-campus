// 清璃校园官网 · 动态极光画布 + 3D交互卡片 + 双独立线上小游戏 (钓鱼 & 种菜)

// ---------------- 1. 灵动极光花瓣 & 交互气泡画布 ----------------
(function initAmbientCanvas() {
  const canvas = document.getElementById('bg-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let w = 0, h = 0, dpr = 1;
  const particles = [];
  const bursts = [];

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  const count = Math.min(34, Math.max(18, Math.floor(window.innerWidth / 42)));
  for (let i = 0; i < count; i++) {
    particles.push({
      kind: i % 3 === 0 ? 'petal' : (i % 3 === 1 ? 'bubble' : 'spark'),
      x: Math.random() * w,
      y: Math.random() * h,
      r: 5 + Math.random() * 11,
      vx: (Math.random() - 0.5) * 0.45,
      vy: i % 3 === 0 ? (0.45 + Math.random() * 0.65) : -(0.28 + Math.random() * 0.45),
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.025,
      alpha: 0.28 + Math.random() * 0.42
    });
  }

  function spawnBurst(x, y, amount = 9) {
    const palette = ['#38BDF8', '#F472B6', '#FBBF24', '#34D399'];
    for (let i = 0; i < amount; i++) {
      const ang = (Math.PI * 2 * i) / amount + Math.random() * 0.5;
      const spd = 1.2 + Math.random() * 2.6;
      bursts.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: 2.5 + Math.random() * 3.5,
        life: 1,
        color: palette[i % palette.length]
      });
    }
  }

  window.spawnHomeSparkle = spawnBurst;

  let lastTrailAt = 0;
  window.addEventListener('pointermove', (e) => {
    const now = performance.now();
    if (now - lastTrailAt > 85) {
      lastTrailAt = now;
      bursts.push({
        x: e.clientX,
        y: e.clientY,
        vx: (Math.random() - 0.5) * 0.6,
        vy: -0.6 - Math.random() * 0.6,
        r: 2.5 + Math.random() * 2,
        life: 0.72,
        color: Math.random() > 0.5 ? '#7DD3FC' : '#F9A8D4'
      });
    }
  }, { passive: true });

  window.addEventListener('pointerdown', (e) => {
    if (e.target.closest && e.target.closest('button, a, canvas.pond-canvas')) return;
    spawnBurst(e.clientX, e.clientY, 8);
  }, { passive: true });

  function drawPetal(p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = '#FBCFE8';
    ctx.beginPath();
    ctx.moveTo(0, -p.r * 0.8);
    ctx.bezierCurveTo(p.r * 0.75, -p.r * 0.5, p.r * 0.75, p.r * 0.5, 0, p.r * 0.8);
    ctx.bezierCurveTo(-p.r * 0.75, p.r * 0.5, -p.r * 0.75, -p.r * 0.5, 0, -p.r * 0.8);
    ctx.fill();
    ctx.restore();
  }

  function tick() {
    ctx.clearRect(0, 0, w, h);
    for (const p of particles) {
      p.x += p.vx + Math.sin(p.y * 0.01) * 0.18;
      p.y += p.vy;
      p.rot += p.vrot;
      if (p.y > h + 24) { p.y = -20; p.x = Math.random() * w; }
      if (p.y < -24) { p.y = h + 20; p.x = Math.random() * w; }
      if (p.x > w + 24) p.x = -20;
      if (p.x < -24) p.x = w + 20;

      if (p.kind === 'petal') {
        drawPetal(p);
      } else if (p.kind === 'bubble') {
        ctx.save();
        ctx.globalAlpha = p.alpha * 0.75;
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.fillStyle = 'rgba(224, 242, 254, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 0.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.save();
        ctx.globalAlpha = p.alpha * (0.55 + 0.45 * Math.sin(p.rot * 2));
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.x += b.vx;
      b.y += b.vy;
      b.vy += 0.04;
      b.life -= 0.025;
      if (b.life <= 0) {
        bursts.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = b.life;
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * b.life, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();

// ---------------- 2. 3D 卡片微倾、滚动入场与动态切卡 ----------------
(function initInteractiveCards() {
  document.querySelectorAll('.tilt-card').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      card.style.setProperty('--rx', `${(-py * 7).toFixed(2)}deg`);
      card.style.setProperty('--ry', `${(px * 9).toFixed(2)}deg`);
      card.style.setProperty('--mx', `${((px + 0.5) * 100).toFixed(1)}%`);
      card.style.setProperty('--my', `${((py + 0.5) * 100).toFixed(1)}%`);
    });
    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    });
  });

  if ('IntersectionObserver' in window) {
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add('in-view');
          obs.unobserve(en.target);
        }
      });
    }, { threshold: 0.08 });
    document.querySelectorAll('.reveal-up').forEach((el) => obs.observe(el));
  } else {
    document.querySelectorAll('.reveal-up').forEach((el) => el.classList.add('in-view'));
  }
})();

// Animated Showcase Tab Switcher (slides smoothly with active pill indicator)
window.switchShowcaseTab = function switchShowcaseTab(idx) {
  const pills = document.querySelectorAll('.showcase-tab');
  const panels = document.querySelectorAll('.showcase-panel');
  const glider = document.getElementById('showcase-glider');
  pills.forEach((p, i) => p.classList.toggle('active', i === idx));
  panels.forEach((panel, i) => panel.classList.toggle('active', i === idx));
  if (glider && pills[idx]) {
    glider.style.width = pills[idx].offsetWidth + 'px';
    glider.style.transform = `translateX(${pills[idx].offsetLeft - 4}px)`;
  }
};
window.addEventListener('load', () => { if (window.switchShowcaseTab) window.switchShowcaseTab(0); });
window.addEventListener('resize', () => {
  const active = Array.from(document.querySelectorAll('.showcase-tab')).findIndex((b) => b.classList.contains('active'));
  if (active >= 0) window.switchShowcaseTab(active);
});

// Switch Game View Mode ('both' | 'fish' | 'farm')
window.switchGameMode = function switchGameMode(mode) {
  const grid = document.getElementById('arcade-grid');
  const fishCard = document.getElementById('game-slot-fish');
  const farmCard = document.getElementById('game-slot-farm');
  document.querySelectorAll('.arcade-mode-btn').forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
  if (!grid || !fishCard || !farmCard) return;
  if (mode === 'fish') {
    grid.classList.add('single-col');
    fishCard.style.display = 'flex';
    farmCard.style.display = 'none';
  } else if (mode === 'farm') {
    grid.classList.add('single-col');
    fishCard.style.display = 'none';
    farmCard.style.display = 'flex';
  } else {
    grid.classList.remove('single-col');
    fishCard.style.display = 'flex';
    farmCard.style.display = 'flex';
  }
};

// ---------------- 3. 独立小游戏 A：🎣 校园摸鱼钓鱼 ----------------
const FISH_KEY = 'qingli_game_fish_v1';
const FISH_SPECIES = [
  { id: 'f1', icon: '🐟', name: '早八小青鱼', rarity: '常见', pts: 12, color: '#38BDF8', weight: 32 },
  { id: 'f2', icon: '🦀', name: '海珠小螃蟹', rarity: '常见', pts: 18, color: '#FB7185', weight: 24 },
  { id: 'f3', icon: '🐡', name: '鼓气胖河豚', rarity: '稀有', pts: 30, color: '#FBBF24', weight: 16 },
  { id: 'f4', icon: '🦆', name: '图书馆小黄鸭', rarity: '稀有', pts: 42, color: '#F59E0B', weight: 12 },
  { id: 'f5', icon: '🐠', name: '琉璃神仙鱼', rarity: '史诗', pts: 68, color: '#A855F7', weight: 8 },
  { id: 'f6', icon: '🐉', name: '学霸许愿锦鲤', rarity: '传说', pts: 128, color: '#EF4444', weight: 4 },
  { id: 'f7', icon: '🥾', name: '水草凉鞋', rarity: '彩蛋', pts: 6, color: '#64748B', weight: 4 }
];

let fishState = { score: 0, count: 0, book: [] };
try {
  const saved = JSON.parse(localStorage.getItem(FISH_KEY) || 'null');
  if (saved && typeof saved.score === 'number') fishState = saved;
} catch (_) {}

function saveFishState() {
  try { localStorage.setItem(FISH_KEY, JSON.stringify(fishState)); } catch (_) {}
}

function pickWeightedFish() {
  const total = FISH_SPECIES.reduce((acc, s) => acc + s.weight, 0);
  let r = Math.random() * total;
  for (const sp of FISH_SPECIES) {
    r -= sp.weight;
    if (r <= 0) return sp;
  }
  return FISH_SPECIES[0];
}

let fishPhase = 'idle'; // 'idle' | 'waiting' | 'biting'
let fishWaitTimer = null;
let fishMissTimer = null;
let pondAnimTime = 0;
let pondRipples = [];
let swimmingSilhouettes = [
  { x: 60, y: 88, spd: 0.7, sz: 12, phase: 0 },
  { x: 190, y: 124, spd: -0.55, sz: 15, phase: 2.1 },
  { x: 250, y: 68, spd: 0.45, sz: 10, phase: 4.2 }
];

function renderFishStats() {
  const scoreEl = document.getElementById('fish-score');
  const countEl = document.getElementById('fish-count');
  const bookEl = document.getElementById('fish-book');
  if (scoreEl) scoreEl.textContent = String(fishState.score);
  if (countEl) countEl.textContent = String(fishState.count);
  if (bookEl) {
    bookEl.innerHTML = FISH_SPECIES.map((sp) => {
      const got = (fishState.book || []).includes(sp.id);
      return `<span class="dex-chip ${got ? 'unlocked' : ''}" title="${got ? `${sp.name} (${sp.rarity} +${sp.pts}分)` : '未解锁'}">${got ? sp.icon : '❓'}</span>`;
    }).join('');
  }
}

function updateFishBtnUi(statusMsg) {
  const btn = document.getElementById('fish-action-btn');
  const msg = document.getElementById('fish-status');
  if (msg && statusMsg) msg.textContent = statusMsg;
  if (!btn) return;
  btn.classList.remove('bite-pulse');
  if (fishPhase === 'idle') {
    btn.textContent = '🎣 抛竿下钩';
  } else if (fishPhase === 'waiting') {
    btn.textContent = '⏳ 等鱼上钩...（点此收竿）';
  } else {
    btn.textContent = '⚡ 咬钩了！点我猛拉！';
    btn.classList.add('bite-pulse');
  }
}

window.handleFishAction = function handleFishAction() {
  clearTimeout(fishWaitTimer);
  clearTimeout(fishMissTimer);
  const canvas = document.getElementById('pond-canvas');
  const bx = canvas ? canvas.width * 0.52 : 160;
  const by = canvas ? canvas.height * 0.56 : 90;

  if (fishPhase === 'idle') {
    fishPhase = 'waiting';
    pondRipples.push({ x: bx, y: by, r: 4, maxR: 38, alpha: 0.8 });
    updateFishBtnUi('浮漂已入水，屏息等待鱼儿靠近...');
    const waitMs = 1100 + Math.random() * 1900;
    fishWaitTimer = setTimeout(() => {
      fishPhase = 'biting';
      pondRipples.push({ x: bx, y: by, r: 6, maxR: 48, alpha: 1 });
      updateFishBtnUi('💦 浮漂剧烈下沉！快点击按钮拉竿！');
      fishMissTimer = setTimeout(() => {
        if (fishPhase === 'biting') {
          fishPhase = 'idle';
          updateFishBtnUi('😅 手慢一步，鱼儿吐了个泡泡溜走了，再抛一竿！');
        }
      }, 2200);
    }, waitMs);
  } else if (fishPhase === 'waiting') {
    fishPhase = 'idle';
    updateFishBtnUi('空竿收回～耐心等浮漂抖动再拉哦！');
  } else if (fishPhase === 'biting') {
    fishPhase = 'idle';
    const caught = pickWeightedFish();
    fishState.score += caught.pts;
    fishState.count += 1;
    if (!fishState.book.includes(caught.id)) fishState.book.push(caught.id);
    saveFishState();
    renderFishStats();
    pondRipples.push({ x: bx, y: by, r: 8, maxR: 56, alpha: 1 });
    if (canvas && window.spawnHomeSparkle) {
      const rect = canvas.getBoundingClientRect();
      window.spawnHomeSparkle(rect.left + rect.width * 0.5, rect.top + rect.height * 0.45, 12);
    }
    updateFishBtnUi(`🎉 钓到了【${caught.rarity}】${caught.icon} ${caught.name}！+${caught.pts} 钓鱼分`);
  }
};

(function runPondCanvas() {
  const canvas = document.getElementById('pond-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  function frame() {
    pondAnimTime += 0.04;
    const w = canvas.width, h = canvas.height;
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#BAE6FD');
    grad.addColorStop(1, '#7DD3FC');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle sunlit water shimmer stripes
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const y = 30 + i * 32;
      const sx = ((pondAnimTime * 18 + i * 70) % (w + 60)) - 40;
      ctx.beginPath();
      ctx.moveTo(sx, y);
      ctx.lineTo(sx + 36, y);
      ctx.stroke();
    }

    // Swimming fish silhouettes
    swimmingSilhouettes.forEach((f) => {
      f.x += f.spd;
      if (f.x > w + 24) f.x = -24;
      if (f.x < -24) f.x = w + 24;
      const yy = f.y + Math.sin(pondAnimTime + f.phase) * 4;
      ctx.save();
      ctx.translate(f.x, yy);
      if (f.spd < 0) ctx.scale(-1, 1);
      ctx.fillStyle = 'rgba(2, 132, 199, 0.25)';
      ctx.beginPath();
      ctx.ellipse(0, 0, f.sz, f.sz * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-f.sz * 0.9, 0);
      ctx.lineTo(-f.sz * 1.45, -f.sz * 0.42);
      ctx.lineTo(-f.sz * 1.45, f.sz * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });

    // Floating lotus pads
    [[48, 36, 17], [w - 52, h - 34, 19]].forEach(([lx, ly, lr], idx) => {
      ctx.save();
      ctx.fillStyle = idx === 0 ? '#6EE7B7' : '#34D399';
      ctx.beginPath();
      ctx.arc(lx, ly + Math.sin(pondAnimTime + idx) * 1.5, lr, 0.25, Math.PI * 1.88);
      ctx.lineTo(lx, ly);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });

    // Water ripples
    for (let i = pondRipples.length - 1; i >= 0; i--) {
      const rp = pondRipples[i];
      rp.r += 0.9;
      rp.alpha -= 0.02;
      if (rp.alpha <= 0 || rp.r > rp.maxR) {
        pondRipples.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = rp.alpha;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Fishing rod line + bobber
    const bx = w * 0.52;
    const dip = fishPhase === 'biting' ? Math.sin(pondAnimTime * 9) * 5 + 4 : (fishPhase === 'waiting' ? Math.sin(pondAnimTime * 2) * 1.8 : 0);
    const by = h * 0.56 + dip;
    if (fishPhase !== 'idle') {
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(w * 0.85, 0);
      ctx.quadraticCurveTo(w * 0.68, h * 0.22, bx, by);
      ctx.stroke();

      // Cute red-white bobber
      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.arc(bx, by, 6.5, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(bx, by, 6.5, 0, Math.PI);
      ctx.fill();
    }
    requestAnimationFrame(frame);
  }
  renderFishStats();
  requestAnimationFrame(frame);
})();

// ---------------- 4. 独立小游戏 B：🥬 开心阳台种菜 ----------------
const FARM_KEY = 'qingli_game_farm_v1';
const SEEDS = [
  { id: 'cabbage', name: '小青菜', icon: '🥬', sprout: '🌱', growSec: 5, pts: 15 },
  { id: 'carrot', name: '胡萝卜', icon: '🥕', sprout: '🌿', growSec: 7, pts: 24 },
  { id: 'berry', name: '奶油草莓', icon: '🍓', sprout: '🌼', growSec: 9, pts: 36 },
  { id: 'sun', name: '向日葵', icon: '🌻', sprout: '🌷', growSec: 11, pts: 48 }
];

let farmState = {
  score: 0,
  harvested: 0,
  selectedSeed: 'cabbage',
  plots: Array.from({ length: 6 }, () => null)
};
try {
  const saved = JSON.parse(localStorage.getItem(FARM_KEY) || 'null');
  if (saved && Array.isArray(saved.plots) && saved.plots.length === 6) farmState = saved;
} catch (_) {}

function saveFarmState() {
  try { localStorage.setItem(FARM_KEY, JSON.stringify(farmState)); } catch (_) {}
}

window.selectSeed = function selectSeed(seedId) {
  farmState.selectedSeed = seedId;
  saveFarmState();
  renderFarm();
};

window.clickFarmPlot = function clickFarmPlot(idx) {
  const plot = farmState.plots[idx];
  const now = Date.now();
  const msg = document.getElementById('farm-status');
  if (!plot) {
    const seed = SEEDS.find((s) => s.id === farmState.selectedSeed) || SEEDS[0];
    farmState.plots[idx] = { seedId: seed.id, plantedAt: now, boostMs: 0 };
    saveFarmState();
    renderFarm();
    if (msg) msg.textContent = `🌱 已种下【${seed.name}】，点成长中的格子可以浇水加速哦！`;
    return;
  }

  const seed = SEEDS.find((s) => s.id === plot.seedId) || SEEDS[0];
  const elapsed = (now - plot.plantedAt) + (plot.boostMs || 0);
  const totalMs = seed.growSec * 1000;
  if (elapsed >= totalMs) {
    farmState.plots[idx] = null;
    farmState.score += seed.pts;
    farmState.harvested += 1;
    saveFarmState();
    renderFarm();
    const tile = document.querySelectorAll('.farm-plot')[idx];
    if (tile && window.spawnHomeSparkle) {
      const r = tile.getBoundingClientRect();
      window.spawnHomeSparkle(r.left + r.width / 2, r.top + r.height / 2, 10);
    }
    if (msg) msg.textContent = `🎉 收获一颗大${seed.icon} ${seed.name}！+${seed.pts} 种菜分`;
  } else {
    plot.boostMs = (plot.boostMs || 0) + 2500;
    saveFarmState();
    renderFarm();
    if (msg) msg.textContent = `💧 给【${seed.name}】浇了清甜井水，生长进度提前 2.5 秒！`;
  }
};

function renderFarm() {
  const scoreEl = document.getElementById('farm-score');
  const harvEl = document.getElementById('farm-harvested');
  const seedBar = document.getElementById('farm-seeds');
  const grid = document.getElementById('farm-plots');
  if (scoreEl) scoreEl.textContent = String(farmState.score);
  if (harvEl) harvEl.textContent = String(farmState.harvested);

  if (seedBar) {
    seedBar.innerHTML = SEEDS.map((s) => `
      <button type="button" class="seed-pill ${farmState.selectedSeed === s.id ? 'active' : ''}" onclick="selectSeed('${s.id}')">
        <span>${s.icon}</span><span>${s.name}</span><small>${s.growSec}s</small>
      </button>
    `).join('');
  }

  if (grid) {
    const now = Date.now();
    grid.innerHTML = farmState.plots.map((plot, idx) => {
      if (!plot) {
        return `<button type="button" class="farm-plot empty" onclick="clickFarmPlot(${idx})">
          <span class="plot-ico">🪴</span>
          <span class="plot-lbl">点击播种</span>
        </button>`;
      }
      const seed = SEEDS.find((s) => s.id === plot.seedId) || SEEDS[0];
      const elapsed = (now - plot.plantedAt) + (plot.boostMs || 0);
      const pct = Math.min(100, Math.round((elapsed / (seed.growSec * 1000)) * 100));
      const ripe = pct >= 100;
      const stageIco = ripe ? seed.icon : (pct >= 55 ? seed.sprout : '🌱');
      return `<button type="button" class="farm-plot ${ripe ? 'ripe' : 'growing'}" onclick="clickFarmPlot(${idx})">
        <span class="plot-ico">${stageIco}</span>
        <span class="plot-lbl">${ripe ? `点我收获 +${seed.pts}` : `浇水提速 ${pct}%`}</span>
        <span class="plot-bar"><i style="width:${pct}%"></i></span>
      </button>`;
    }).join('');
  }
}

if (document.getElementById('farm-plots')) {
  renderFarm();
  setInterval(() => {
    if ((farmState.plots || []).some(Boolean)) renderFarm();
  }, 500);
}

// ---------------- 5. 二维码放大 & 联系邮箱复制 ----------------
window.openQrLightbox = function openQrLightbox(src, title) {
  const modal = document.getElementById('qr-lightbox');
  const img = document.getElementById('qr-lightbox-img');
  const ttl = document.getElementById('qr-lightbox-title');
  if (img) img.src = src;
  if (ttl) ttl.textContent = title || '扫码请喝咖啡 ☕';
  if (modal) modal.classList.add('open');
};

window.closeQrLightbox = function closeQrLightbox() {
  const modal = document.getElementById('qr-lightbox');
  if (modal) modal.classList.remove('open');
};

window.copyAuthorEmail = function copyAuthorEmail() {
  const email = 'wjjk039341@126.com';
  const toast = document.getElementById('home-toast');
  const done = () => {
    if (!toast) return;
    toast.textContent = `已复制联系邮箱：${email}`;
    toast.classList.add('show');
    clearTimeout(window.__homeToastTimer);
    window.__homeToastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(email).then(done).catch(done);
  } else {
    done();
  }
};
