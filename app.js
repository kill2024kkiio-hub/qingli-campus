// 清璃校园 Apple PWA 主应用引擎 (v1.2.0) - 纯本地存储 · 全功能对齐安卓
'use strict';

const STORAGE_KEY = 'qingli_web_state_v2';
const DAYS = ['一', '二', '三', '四', '五', '六', '日'];
const PALETTE = [
  ['rgba(224, 242, 254, 0.90)', '#0369A1'],
  ['rgba(209, 250, 229, 0.90)', '#047857'],
  ['rgba(252, 231, 243, 0.90)', '#BE185D'],
  ['rgba(254, 243, 199, 0.90)', '#B45309'],
  ['rgba(237, 233, 254, 0.90)', '#6D28D9'],
  ['rgba(255, 237, 213, 0.90)', '#C2410C']
];

const GDSTY_SLOTS = [
  { period: 1, startTime: '08:30', endTime: '09:10' },
  { period: 2, startTime: '09:10', endTime: '09:50' },
  { period: 3, startTime: '10:20', endTime: '11:00' },
  { period: 4, startTime: '11:10', endTime: '11:50' },
  { period: 5, startTime: '14:10', endTime: '14:50' },
  { period: 6, startTime: '15:00', endTime: '15:40' },
  { period: 7, startTime: '16:00', endTime: '16:40' },
  { period: 8, startTime: '16:50', endTime: '17:30' },
  { period: 9, startTime: '18:30', endTime: '19:10' },
  { period: 10, startTime: '19:20', endTime: '20:00' },
  { period: 11, startTime: '20:10', endTime: '20:50' },
  { period: 12, startTime: '21:00', endTime: '21:40' },
  { period: 13, startTime: '12:20', endTime: '13:00' },
  { period: 14, startTime: '13:10', endTime: '13:50' }
];

// Legal Texts (Synced with Android Official Privacy & Disclaimer)
const LEGAL_TEXTS = {
  privacy: `清璃校园（Qingli Campus）官方隐私政策（更新：2026年12月9日）

1. 纯本地存储与零后台收集：您的课表、笔记、备考、待办与壁纸设置全部仅存储在您的本机浏览器 localStorage 中，无开发者后端服务器收集、上传或共享个人数据。
2. 零账号安全设计：苹果网页版无需登录任何学校教务账号，不收集、不读取、不存储任何校园账号密码；可通过截图 AI 识图、豆包/Kimi 粘贴或 QINGLI:// 口令安全同步课表。
3. 截图识图：离线中文 OCR 在您浏览器内本地执行；当您使用 Cloudflare Worker 安全代理、自定义 HTTPS Vision AI 接口或「豆包/Kimi 粘贴识图」时，仅发送您主动选择的单张课表截图，不会持久化留存任何课表或身份数据。
4. 免定位天气：不请求 GPS 精确权限，仅在同步城市天气时通过 HTTPS 查询当前网络归属城市与 Open-Meteo 天气。`,
  disclaimer: `清璃校园（Qingli Campus）官方免责声明

1. 独立工具定位：清璃课表是由独立开发者制作的免费公益第三方工具，与广东生态工程职业学院或任何高校官方均无隶属或商业关系。
2. 课表准确性提示：因教务网改版、截图清晰度或 OCR 误差，导入生成的课程、时间、教室与考场信息仅供参考，请务必以学校官方教务通知为准。
3. 兼容性提示：iOS Safari 浏览器可能对本地存储空间、剪切板或第三方 CDN 脚本存在系统级限制，实际体验以系统环境为准。
4. 开源致谢：本软件永久免费无广告、禁止倒卖，视觉参考自开源项目 Lianx-Campus (MIT License)。`
};

function localIso(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getMondayIso() {
  const d = new Date();
  const day = d.getDay() || 7;
  const mon = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (day - 1));
  return localIso(mon);
}

function parseLocalDate(iso) {
  const p = (iso || '').split('-').map(Number);
  if (p.length !== 3 || !p[0]) return new Date();
  return new Date(p[0], p[1] - 1, p[2]);
}

function createFreshState() {
  return {
    timetable: {
      id: 'web-main',
      name: '我的大学课表',
      termStartDateIso: getMondayIso(),
      totalWeeks: 20,
      showWeekends: true,
      periodSlots: JSON.parse(JSON.stringify(GDSTY_SLOTS)),
      courses: []
    },
    exams: [],
    todos: [],
    changes: [],
    notes: {},
    pet: {
      name: '璃小猫',
      hydrationMl: 0,
      hydrationDate: localIso(new Date()),
      interactCount: 0
    },
    wallpaper: {
      sourceType: 'none', // 'none' | 'asset' | 'custom'
      assetName: 'wall_ice_mist.jpg',
      customDataUrl: '',
      scale: 1.0,
      offsetX: 0,
      offsetY: 0,
      maskAlpha: 0.16
    },
    weather: {
      cityName: '广州',
      lat: 23.1291,
      lon: 113.2644,
      tempC: null,
      emoji: '☁️'
    },
    aiConfig: {
      proxyUrl: '',
      preset: 'zhipu',
      baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
      model: 'glm-4v-flash',
      apiKey: ''
    },
    mealOptions: ['黄焖鸡米饭', '滑蛋牛肉饭', '番茄肥牛米线', '轻食鸡胸沙拉', '广式烧腊双拼', '麻辣香锅', '隆江猪脚饭'],
    theme: 'auto',
    pomodoroDone: 0,
    legalAccepted: false
  };
}

let state = loadState();
let currentWeek = calcCurrentWeek(state.timetable);
let activeImportDrafts = [];
let activeDetailKey = null;
let activeToolId = null;
let selectedOcrDataUrl = null;
let pomoTimer = null;
let pomoSeconds = 25 * 60;
let pomoRunning = false;

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const fresh = createFreshState();
      return Object.assign(fresh, parsed, {
        timetable: Object.assign(fresh.timetable, parsed.timetable || {}),
        pet: Object.assign(fresh.pet, parsed.pet || {}),
        wallpaper: Object.assign(fresh.wallpaper, parsed.wallpaper || {}),
        weather: Object.assign(fresh.weather, parsed.weather || {}),
        aiConfig: Object.assign(fresh.aiConfig, parsed.aiConfig || {})
      });
    }
  } catch (e) {}
  const init = createFreshState();
  saveState(init);
  return init;
}

function saveState(obj) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(obj || state));
  } catch (e) {
    showToast('本地存储空间不足（可缩小自定义壁纸尺寸）');
  }
}

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(el._tid);
  el._tid = setTimeout(() => el.classList.remove('show'), 2600);
}

function escapeHtml(s) {
  return String(s || '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function calcCurrentWeek(t) {
  const start = parseLocalDate(t.termStartDateIso);
  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.floor((todayMidnight - start) / 86400000);
  if (isNaN(days) || days < 0) return 1;
  return Math.min(Math.max(Math.floor(days / 7) + 1, 1), t.totalWeeks || 20);
}

function shiftWeek(delta) {
  currentWeek = Math.min(Math.max(currentWeek + delta, 1), state.timetable.totalWeeks || 20);
  renderWeek();
}

function jumpCurrentWeek() {
  currentWeek = calcCurrentWeek(state.timetable);
  renderWeek();
  showToast(`已定位到第 ${currentWeek} 周`);
}

function loadOptionalDemo() {
  if (state.timetable.courses.length && !confirm('载入广生态示例将替换当前课程，确定吗？')) return;
  const all16 = [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16];
  state.timetable.name = '广东生态工程职业学院（示例）';
  state.timetable.courses = [
    { id: 'd1', name: '鱼类学', teacher: '林老师', colorIndex: 0, sessions: [{ id: 's1', dayOfWeek: 1, startPeriod: 1, endPeriod: 2, location: '教学楼103', weeks: all16 }, { id: 's1b', dayOfWeek: 2, startPeriod: 7, endPeriod: 8, location: '教学楼302', weeks: all16 }] },
    { id: 'd2', name: '体育（一）', teacher: '陈教练', colorIndex: 1, sessions: [{ id: 's2', dayOfWeek: 2, startPeriod: 1, endPeriod: 2, location: '海珠校区运动场3', weeks: all16 }] },
    { id: 'd3', name: '普通动物学', teacher: '张老师', colorIndex: 2, sessions: [{ id: 's3', dayOfWeek: 2, startPeriod: 3, endPeriod: 4, location: '教学楼305', weeks: all16 }, { id: 's3b', dayOfWeek: 5, startPeriod: 1, endPeriod: 2, location: '教学楼303', weeks: all16 }] },
    { id: 'd4', name: '美育教育', teacher: '王老师', colorIndex: 4, sessions: [{ id: 's4', dayOfWeek: 3, startPeriod: 3, endPeriod: 4, location: '教学楼603', weeks: all16 }] },
    { id: 'd5', name: '渔业导论', teacher: '李老师', colorIndex: 5, sessions: [{ id: 's5', dayOfWeek: 3, startPeriod: 5, endPeriod: 6, location: '教学楼305', weeks: all16 }] },
    { id: 'd6', name: '思想道德与法治', teacher: '周老师', colorIndex: 3, sessions: [{ id: 's6', dayOfWeek: 4, startPeriod: 1, endPeriod: 2, location: '综合楼101', weeks: all16 }] },
    { id: 'd7', name: '职业英语（一）', teacher: '刘老师', colorIndex: 0, sessions: [{ id: 's7', dayOfWeek: 5, startPeriod: 3, endPeriod: 4, location: '教学楼406', weeks: all16 }] }
  ];
  saveState();
  renderAll();
  showToast('已载入广生态示例课表');
}

// ---------------- Theme ----------------
function applyTheme() {
  const mode = state.theme || 'auto';
  if (mode === 'auto') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', mode);
  const lbl = document.getElementById('theme-label');
  if (lbl) lbl.textContent = mode === 'auto' ? '跟随系统' : (mode === 'dark' ? '深海琉璃暗色' : '冰川透亮浅色');
}

function cycleThemeMode() {
  const order = ['auto', 'light', 'dark'];
  state.theme = order[(order.indexOf(state.theme) + 1) % order.length];
  saveState();
  applyTheme();
}

// ---------------- Wallpaper Frame ----------------
function applyWallpaperToFrame() {
  const layer = document.getElementById('wallpaper-layer');
  const mask = document.getElementById('wallpaper-mask');
  if (!layer || !mask) return;
  const wp = state.wallpaper;
  if (wp.sourceType === 'none') {
    layer.style.backgroundImage = 'none';
    mask.style.background = 'transparent';
    return;
  }
  const url = wp.sourceType === 'custom' && wp.customDataUrl
    ? wp.customDataUrl
    : `./assets/wallpapers/${wp.assetName || 'wall_ice_mist.jpg'}`;
  layer.style.backgroundImage = `url("${url}")`;
  layer.style.transform = `translate(${wp.offsetX || 0}px, ${wp.offsetY || 0}px) scale(${wp.scale || 1})`;
  mask.style.background = `rgba(255, 255, 255, ${wp.maskAlpha != null ? wp.maskAlpha : 0.16})`;
}

function setWallpaperPreset(name) {
  if (name === 'none') {
    state.wallpaper.sourceType = 'none';
  } else {
    state.wallpaper.sourceType = 'asset';
    state.wallpaper.assetName = name;
  }
  saveState();
  applyWallpaperToFrame();
  showToast(name === 'none' ? '已关闭课表画框壁纸' : '已切换课表壁纸');
}

function handleCustomWallpaper(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      // Compress reasonably for localStorage (~1080px max edge)
      const scale = Math.min(1, 1080 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      state.wallpaper.sourceType = 'custom';
      state.wallpaper.customDataUrl = c.toDataURL('image/jpeg', 0.82);
      saveState();
      applyWallpaperToFrame();
      showToast('已应用相册原图到课表画框');
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

function syncWallpaperSliders() {
  const wp = state.wallpaper;
  document.getElementById('wp-scale').value = wp.scale;
  document.getElementById('wp-mask').value = wp.maskAlpha;
  document.getElementById('wp-ox').value = wp.offsetX;
  document.getElementById('wp-oy').value = wp.offsetY;
  document.getElementById('wp-scale-val').textContent = Number(wp.scale).toFixed(2);
  document.getElementById('wp-mask-val').textContent = Math.round(wp.maskAlpha * 100);
  document.getElementById('wp-ox-val').textContent = wp.offsetX;
  document.getElementById('wp-oy-val').textContent = wp.offsetY;
}

function updateWallpaperSlider() {
  state.wallpaper.scale = parseFloat(document.getElementById('wp-scale').value) || 1;
  state.wallpaper.maskAlpha = parseFloat(document.getElementById('wp-mask').value) || 0;
  state.wallpaper.offsetX = parseInt(document.getElementById('wp-ox').value, 10) || 0;
  state.wallpaper.offsetY = parseInt(document.getElementById('wp-oy').value, 10) || 0;
  saveState();
  syncWallpaperSliders();
  applyWallpaperToFrame();
}

function resetWallpaperTransform() {
  state.wallpaper.scale = 1.0;
  state.wallpaper.offsetX = 0;
  state.wallpaper.offsetY = 0;
  state.wallpaper.maskAlpha = 0.16;
  saveState();
  syncWallpaperSliders();
  applyWallpaperToFrame();
}

// ---------------- Week Timetable Grid ----------------
function toggleWeekendsView() {
  state.timetable.showWeekends = !state.timetable.showWeekends;
  saveState();
  renderWeek();
}

function renderWeek() {
  const t = state.timetable;
  document.getElementById('week-label').textContent = `第 ${currentWeek} 周`;
  document.getElementById('header-sub').textContent = `第 ${currentWeek} 周 · ${t.name}`;
  document.getElementById('empty-week-banner').style.display = t.courses.length === 0 ? 'block' : 'none';
  const toggleBtn = document.getElementById('btn-toggle-weekends');
  if (toggleBtn) toggleBtn.textContent = t.showWeekends ? '仅看5天' : '显示7天';
  applyWallpaperToFrame();

  const cols = t.showWeekends ? 7 : 5;
  const maxPeriod = 12;
  const timeColW = window.innerWidth <= 430 ? '28px' : '36px';
  const colTemplate = `${timeColW} repeat(${cols}, minmax(0, 1fr))`;

  // Header dates
  const termStart = parseLocalDate(t.termStartDateIso);
  const weekMon = new Date(termStart.getFullYear(), termStart.getMonth(), termStart.getDate() + (currentWeek - 1) * 7);
  const todayIso = localIso(new Date());

  const headEl = document.getElementById('week-grid-head');
  headEl.style.gridTemplateColumns = colTemplate;
  let headHtml = `<div class="day-head-cell muted">${weekMon.getMonth() + 1}月</div>`;
  const weekDates = [];
  for (let d = 1; d <= cols; d++) {
    const dt = new Date(weekMon.getFullYear(), weekMon.getMonth(), weekMon.getDate() + (d - 1));
    const iso = localIso(dt);
    weekDates.push(iso);
    const isToday = iso === todayIso;
    headHtml += `<div class="day-head-cell ${isToday ? 'today' : ''}"><div>周${DAYS[d - 1]}</div><div style="font-size:10px;opacity:.75;">${dt.getMonth() + 1}/${dt.getDate()}</div></div>`;
  }
  headEl.innerHTML = headHtml;

  // Body grid (taller adaptive rows so multi-line course titles + classrooms stay readable across all iPhones)
  const bodyEl = document.getElementById('week-grid-body');
  bodyEl.style.gridTemplateColumns = colTemplate;
  bodyEl.style.gridTemplateRows = `repeat(${maxPeriod}, clamp(48px, 6.8vh, 58px))`;

  let bodyHtml = '';
  for (let p = 1; p <= maxPeriod; p++) {
    const slot = (t.periodSlots || []).find((x) => x.period === p) || { startTime: '' };
    bodyHtml += `<div class="period-cell" style="grid-column:1;grid-row:${p};"><b>${p}</b><span style="font-size:8.5px;">${slot.startTime}</span></div>`;
    for (let d = 1; d <= cols; d++) {
      bodyHtml += `<div class="grid-slot-bg" style="grid-column:${d + 1};grid-row:${p};"></div>`;
    }
  }

  // Course blocks
  t.courses.forEach((c) => {
    (c.sessions || []).forEach((s) => {
      if (s.dayOfWeek > cols) return;
      if (s.weeks && !s.weeks.includes(currentWeek)) return;
      const [bg, fg] = PALETTE[(c.colorIndex || 0) % PALETTE.length];
      const sp = Math.min(maxPeriod, Math.max(1, s.startPeriod));
      const ep = Math.min(maxPeriod, Math.max(sp, s.endPeriod));
      const changeKey = `${currentWeek}_${c.id}_${s.id}`;
      const cancelled = state.changes.includes(changeKey);
      const hasNote = Boolean(state.notes[c.id]);

      const diagIdx = Math.min(9, (s.dayOfWeek - 1) + Math.floor((sp - 1) / 2));

      bodyHtml += `<div class="course-block app-stagger-item ${cancelled ? 'cancelled' : ''}"
        style="grid-column:${s.dayOfWeek + 1};grid-row:${sp} / ${ep + 1};background:${bg};color:${fg};z-index:3;--stagger-i:${diagIdx};"
        onclick="openCourseDetail('${c.id}','${s.id}')">
        <div class="course-title">${escapeHtml(c.name)}${hasNote ? ' 📝' : ''}</div>
        ${s.location ? `<div class="course-loc-pill">@${escapeHtml(s.location)}</div>` : ''}
      </div>`;
    });
  });
  bodyEl.innerHTML = bodyHtml;

  // Map matching-week exams onto grid bottom strip
  const weekExams = (state.exams || []).filter((e) => weekDates.includes(e.dateIso));
  const examStrip = document.getElementById('week-exam-strip');
  examStrip.innerHTML = weekExams.map((e) =>
    `<div class="exam-badge-row">🎓 本周备考：${escapeHtml(e.courseName)} · ${e.dateIso} ${e.startTime || ''} ${e.location ? '@' + escapeHtml(e.location) : ''}</div>`
  ).join('');
}

// ---------------- Course CRUD + Detail ----------------
function openCourseModal(editCourse) {
  document.getElementById('modal-course-title').textContent = editCourse ? '编辑课程' : '添加课程';
  document.getElementById('c-edit-id').value = editCourse ? editCourse.id : '';
  document.getElementById('c-name').value = editCourse ? editCourse.name : '';
  document.getElementById('c-teacher').value = editCourse ? (editCourse.teacher || '') : '';
  const s = editCourse && editCourse.sessions && editCourse.sessions[0];
  document.getElementById('c-loc').value = s ? (s.location || '') : '';
  document.getElementById('c-day').value = s ? String(s.dayOfWeek) : '1';
  document.getElementById('c-start').value = s ? String(s.startPeriod) : '1';
  document.getElementById('c-end').value = s ? String(s.endPeriod) : '2';
  document.getElementById('c-weeks').value = s && s.weeks ? `${s.weeks[0]}-${s.weeks[s.weeks.length - 1]}` : '1-16';
  openModal('modal-course');
}

function parseWeeksInput(raw) {
  const clean = (raw || '1-16').replace(/\s+/g, '');
  const odd = clean.includes('单');
  const even = clean.includes('双');
  const out = [];
  const re = /(\d+)(?:-(\d+))?/g;
  let m;
  while ((m = re.exec(clean)) !== null) {
    const a = parseInt(m[1], 10), b = m[2] ? parseInt(m[2], 10) : a;
    for (let w = a; w <= Math.min(30, b); w++) {
      if (odd && w % 2 === 0) continue;
      if (even && w % 2 === 1) continue;
      if (!out.includes(w)) out.push(w);
    }
  }
  return out.length ? out : [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16];
}

function saveCourseForm() {
  const id = document.getElementById('c-edit-id').value;
  const name = document.getElementById('c-name').value.trim();
  if (!name) return showToast('请填写课程名称');
  const teacher = document.getElementById('c-teacher').value.trim();
  const loc = document.getElementById('c-loc').value.trim();
  const day = parseInt(document.getElementById('c-day').value, 10) || 1;
  const start = Math.min(14, Math.max(1, parseInt(document.getElementById('c-start').value, 10) || 1));
  const end = Math.min(14, Math.max(start, parseInt(document.getElementById('c-end').value, 10) || start));
  const weeks = parseWeeksInput(document.getElementById('c-weeks').value);

  if (id) {
    const existing = state.timetable.courses.find((c) => c.id === id);
    if (existing) {
      existing.name = name;
      existing.teacher = teacher;
      existing.sessions = [{ id: (existing.sessions[0] && existing.sessions[0].id) || ('s' + Date.now()), dayOfWeek: day, startPeriod: start, endPeriod: end, location: loc, weeks }];
    }
  } else {
    state.timetable.courses.push({
      id: 'c' + Date.now(),
      name,
      teacher,
      colorIndex: state.timetable.courses.length % PALETTE.length,
      sessions: [{ id: 's' + Date.now(), dayOfWeek: day, startPeriod: start, endPeriod: end, location: loc, weeks }]
    });
  }
  saveState();
  closeModal('modal-course');
  renderAll();
  showToast('已保存课程');
}

function openCourseDetail(courseId, sessionId) {
  const c = state.timetable.courses.find((x) => x.id === courseId);
  if (!c) return;
  const s = (c.sessions || []).find((x) => x.id === sessionId) || c.sessions[0];
  activeDetailKey = { courseId, sessionId };
  document.getElementById('cd-title').textContent = c.name;
  document.getElementById('cd-meta').textContent = `周${DAYS[(s.dayOfWeek || 1) - 1]} · 第${s.startPeriod}-${s.endPeriod}节 · @${s.location || '未写教室'}${c.teacher ? ' · ' + c.teacher : ''}`;
  document.getElementById('cd-note').value = state.notes[courseId] || '';
  const cKey = `${currentWeek}_${courseId}_${sessionId}`;
  document.getElementById('cd-cancel-btn').textContent = state.changes.includes(cKey) ? '恢复本周上课' : '本周停课';
  openModal('modal-course-detail');
}

function saveCourseNote() {
  if (!activeDetailKey) return;
  const val = document.getElementById('cd-note').value.trim();
  if (val) state.notes[activeDetailKey.courseId] = val;
  else delete state.notes[activeDetailKey.courseId];
  saveState();
  renderAll();
  showToast('已保存随堂笔记');
}

function toggleCancelCurrentWeek() {
  if (!activeDetailKey) return;
  const key = `${currentWeek}_${activeDetailKey.courseId}_${activeDetailKey.sessionId}`;
  if (state.changes.includes(key)) state.changes = state.changes.filter((k) => k !== key);
  else state.changes.push(key);
  saveState();
  closeModal('modal-course-detail');
  renderAll();
}

function editCurrentCourse() {
  if (!activeDetailKey) return;
  const c = state.timetable.courses.find((x) => x.id === activeDetailKey.courseId);
  closeModal('modal-course-detail');
  if (c) openCourseModal(c);
}

function deleteCurrentCourse() {
  if (!activeDetailKey) return;
  state.timetable.courses = state.timetable.courses.filter((x) => x.id !== activeDetailKey.courseId);
  saveState();
  closeModal('modal-course-detail');
  renderAll();
  showToast('已删除课程');
}

// ---------------- Today, Kawaii Cat & Weather ----------------
function evaluatePetMood() {
  const hr = new Date().getHours();
  if (hr >= 23 || hr < 6) return { img: './assets/pet/cat_sleep.png', label: '深夜安睡', tip: '夜深了，早点休息明天精力充沛~' };
  const soonExam = (state.exams || []).some((e) => {
    const diff = (parseLocalDate(e.dateIso) - new Date()) / 86400000;
    return diff >= -1 && diff <= 7;
  });
  if (soonExam) return { img: './assets/pet/cat_study.png', label: '陪你冲刺备考', tip: '考试倒计时中，璃小猫和你一起复习加油！' };
  if ((state.pet.hydrationMl || 0) >= 1000 || (state.pet.interactCount || 0) >= 3) {
    return { img: './assets/pet/cat_happy.png', label: '元气满满', tip: '今天喝水很棒，继续保持好状态 ✨' };
  }
  return { img: './assets/pet/cat_relax.png', label: '惬意陪学', tip: '轻触璃小猫互动打气，按课表与饮水自动切换可爱形态 ✨' };
}

function renderPet() {
  const todayStr = localIso(new Date());
  if (state.pet.hydrationDate !== todayStr) {
    state.pet.hydrationDate = todayStr;
    state.pet.hydrationMl = 0;
    state.pet.hydrationLog = [];
    saveState();
  }
  const mood = evaluatePetMood();
  const petEl = document.getElementById('pet-sprite');
  if (petEl) petEl.src = mood.img;
  document.getElementById('pet-mood-title').textContent = `${state.pet.name} · ${mood.label}`;
  document.getElementById('pet-water-badge').textContent = `💧 ${state.pet.hydrationMl}ml`;
  document.getElementById('pet-msg').textContent = mood.tip;
}

function interactPet() {
  state.pet.interactCount = (state.pet.interactCount || 0) + 1;
  saveState();
  renderPet();
  showToast('璃小猫蹭了蹭你：今天也要顺利呀~ 🐾');
}

function renderToday() {
  const now = new Date();
  const dow = now.getDay() || 7;
  document.getElementById('today-title').textContent = `${now.getMonth() + 1}月${now.getDate()}日 星期${DAYS[dow - 1]}`;
  document.getElementById('today-sub').textContent = `第 ${currentWeek} 周 · ${state.timetable.name}`;

  const w = state.weather;
  document.getElementById('weather-pill').textContent = w.tempC !== null
    ? `${w.emoji || '☁️'} ${w.cityName} ${w.tempC}°C`
    : `☁️ ${w.cityName} (点击刷新)`;

  renderPet();

  const items = [];
  state.timetable.courses.forEach((c) => {
    (c.sessions || []).forEach((s) => {
      if (s.dayOfWeek === dow && (!s.weeks || s.weeks.includes(currentWeek))) {
        items.push({ course: c, session: s });
      }
    });
  });
  items.sort((a, b) => a.session.startPeriod - b.session.startPeriod);

  const courseBox = document.getElementById('today-courses');
  courseBox.innerHTML = items.length ? items.map(({ course, session }) => {
    const st = ((state.timetable.periodSlots || []).find((x) => x.period === session.startPeriod) || {}).startTime || '08:30';
    const et = ((state.timetable.periodSlots || []).find((x) => x.period === session.endPeriod) || {}).endTime || '09:50';
    return `<div class="glass card" style="padding:13px;display:flex;justify-content:space-between;align-items:center;" onclick="openCourseDetail('${course.id}','${session.id}')">
      <div><strong>${escapeHtml(course.name)}</strong><div class="muted" style="font-size:12px;">第${session.startPeriod}-${session.endPeriod}节 (${st}-${et}) · ${escapeHtml(session.location || '未写教室')}</div></div>
      <span class="badge">${st}</span>
    </div>`;
  }).join('') : '<div class="glass card muted" style="font-size:13px;">今日没有排课，点击下方可安排待办或打开番茄钟自习 ☕</div>';

  // Exams
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const exBox = document.getElementById('today-exams');
  exBox.innerHTML = (state.exams || []).length ? state.exams.map((ex) => {
    const diff = Math.round((parseLocalDate(ex.dateIso) - todayMidnight) / 86400000);
    const badge = diff >= 0 ? `还剩 ${diff} 天` : '已结束';
    return `<div class="glass card" style="padding:12px;display:flex;justify-content:space-between;align-items:center;">
      <div><strong>${escapeHtml(ex.courseName)}</strong><div class="muted" style="font-size:12px;">${ex.dateIso} ${ex.startTime || ''} · ${escapeHtml(ex.location || '未写考场')}</div></div>
      <div style="display:flex;align-items:center;gap:6px;"><span class="badge" style="color:var(--danger);background:rgba(225,29,72,0.12);">${badge}</span><button class="btn btn-outline btn-sm" onclick="removeExam('${ex.id}')">删</button></div>
    </div>`;
  }).join('') : '<div class="glass card muted" style="font-size:13px;">暂无备考日程，点上方「记考试」或用「群消息提炼」快速导入</div>';

  // Todos
  const tdBox = document.getElementById('today-todos');
  tdBox.innerHTML = (state.todos || []).length ? state.todos.map((td) =>
    `<div class="glass card" style="padding:12px;display:flex;justify-content:space-between;align-items:center;">
      <label style="display:flex;align-items:center;gap:8px;cursor:pointer;flex:1;">
        <input type="checkbox" ${td.completed ? 'checked' : ''} style="width:auto;" onchange="toggleTodo('${td.id}')" />
        <span style="${td.completed ? 'text-decoration:line-through;opacity:.55;' : ''}"><strong>${escapeHtml(td.title)}</strong> <span class="muted" style="font-size:11px;">${td.dueDateIso || ''}</span></span>
      </label>
      <button class="btn btn-outline btn-sm" onclick="removeTodo('${td.id}')">删</button>
    </div>`
  ).join('') : '<div class="glass card muted" style="font-size:13px;">暂无待办事项</div>';
}

function wmoToEmoji(code) {
  if (code === 0) return '☀️';
  if (code <= 3) return '⛅';
  if (code <= 48) return '🌫️';
  if (code <= 67 || (code >= 80 && code <= 82)) return '🌧️';
  if (code >= 95) return '⛈️';
  return '☁️';
}

async function fetchWeatherCoords(lat, lon, cityName) {
  const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code`).then((r) => r.json());
  state.weather = {
    cityName,
    lat,
    lon,
    tempC: Math.round(res.current.temperature_2m),
    emoji: wmoToEmoji(res.current.weather_code)
  };
  saveState();
  renderToday();
}

async function syncIpWeather(showFeedback) {
  try {
    let lat, lon, city;
    try {
      const ipRes = await fetch('https://ipwho.is/?lang=zh-CN').then((r) => r.json());
      if (ipRes && ipRes.success !== false && ipRes.latitude) {
        lat = ipRes.latitude; lon = ipRes.longitude; city = ipRes.city || ipRes.region;
      }
    } catch (e) {}
    if (!lat) {
      const geoRes = await fetch('https://get.geojs.io/v1/ip/geo.json').then((r) => r.json());
      lat = parseFloat(geoRes.latitude); lon = parseFloat(geoRes.longitude); city = geoRes.city || geoRes.region;
    }
    if (lat && lon) {
      await fetchWeatherCoords(lat, lon, city || '当前城市');
      if (showFeedback) { closeModal('modal-weather'); showToast(`已同步所在城市：${state.weather.cityName} ${state.weather.tempC}°C`); }
      return;
    }
  } catch (e) {}
  // Fallback to saved coords
  try {
    await fetchWeatherCoords(state.weather.lat || 23.1291, state.weather.lon || 113.2644, state.weather.cityName || '广州');
  } catch (e) {}
}

async function searchWeatherCity() {
  const q = document.getElementById('city-search-input').value.trim();
  if (!q) return;
  const box = document.getElementById('city-candidates');
  box.innerHTML = '<div class="muted" style="font-size:12px;">搜索中...</div>';
  try {
    const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=zh&format=json`).then((r) => r.json());
    const list = res.results || [];
    box.innerHTML = list.length ? list.map((c) =>
      `<button class="btn btn-outline btn-sm" style="justify-content:flex-start;" onclick="selectWeatherCity(${c.latitude},${c.longitude},'${escapeHtml(c.name)}')">${escapeHtml(c.name)} · ${escapeHtml(c.admin1 || c.country || '')}</button>`
    ).join('') : '<div class="muted" style="font-size:12px;">未找到匹配城市</div>';
  } catch (e) {
    box.innerHTML = '<div class="muted" style="font-size:12px;">搜索失败，请检查网络</div>';
  }
}

async function selectWeatherCity(lat, lon, name) {
  await fetchWeatherCoords(lat, lon, name);
  closeModal('modal-weather');
  showToast(`已切换城市为：${name}`);
}

// ---------------- Notices, Exams, Todos ----------------
let currentNoticeDrafts = [];
function runNoticeExtract() {
  const raw = document.getElementById('notice-input').value;
  currentNoticeDrafts = QingliImporters.extractGroupNotices(raw);
  const box = document.getElementById('notice-results');
  if (!currentNoticeDrafts.length) {
    box.innerHTML = '<div class="muted" style="font-size:12px;">未识别到包含时间或任务关键词的事项</div>';
    return;
  }
  box.innerHTML = currentNoticeDrafts.map((d, i) =>
    `<div class="glass card" style="padding:10px;display:grid;gap:6px;">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <span class="badge">${d.isExam ? '🎓 考试' : '📌 待办'}</span>
        <span class="muted" style="font-size:12px;">${d.dateIso} ${d.timeText || ''}</span>
      </div>
      <strong>${escapeHtml(d.title)}</strong>
      <div class="muted" style="font-size:12px;">地点：${escapeHtml(d.location || '待定')}</div>
      <button class="btn btn-primary btn-sm" onclick="acceptNoticeDraft(${i})">加入${d.isExam ? '备考' : '待办'}</button>
    </div>`
  ).join('');
}

function acceptNoticeDraft(idx) {
  const d = currentNoticeDrafts[idx];
  if (!d) return;
  if (d.isExam) {
    state.exams.push({ id: 'ex' + Date.now(), courseName: d.title, dateIso: d.dateIso, startTime: d.timeText, endTime: d.endTimeText, location: d.location });
  } else {
    state.todos.push({ id: 'td' + Date.now(), title: d.location ? `${d.title} (@${d.location})` : d.title, dueDateIso: d.dateIso, completed: false });
  }
  saveState();
  renderAll();
  showToast(`已添加到${d.isExam ? '备考倒计时' : '待办事项'}`);
}

function saveNewExam() {
  const name = document.getElementById('ex-course').value.trim();
  const dateIso = document.getElementById('ex-date').value || localIso(new Date());
  if (!name) return showToast('请填写考试科目');
  state.exams.push({
    id: 'ex' + Date.now(),
    courseName: name,
    dateIso,
    startTime: document.getElementById('ex-start').value,
    endTime: document.getElementById('ex-end').value,
    location: document.getElementById('ex-loc').value.trim()
  });
  saveState();
  closeModal('modal-exam');
  renderAll();
}

function removeExam(id) { state.exams = state.exams.filter((x) => x.id !== id); saveState(); renderAll(); }
function saveNewTodo() {
  const title = document.getElementById('td-title').value.trim();
  if (!title) return showToast('请填写待办内容');
  state.todos.push({ id: 'td' + Date.now(), title, dueDateIso: document.getElementById('td-date').value, completed: false });
  saveState();
  closeModal('modal-todo');
  renderAll();
}
function toggleTodo(id) {
  const t = state.todos.find((x) => x.id === id);
  if (t) t.completed = !t.completed;
  saveState();
  renderToday();
}
function removeTodo(id) { state.todos = state.todos.filter((x) => x.id !== id); saveState(); renderToday(); }

// ---------------- Import Center (OCR + Vision AI + Prompt Paste) ----------------
function openImportCenter() {
  const cfg = state.aiConfig || {};
  const proxyEl = document.getElementById('ai-proxy-url');
  const presetEl = document.getElementById('ai-preset');
  if (proxyEl) proxyEl.value = cfg.proxyUrl || '';
  if (presetEl) presetEl.value = cfg.preset || 'zhipu';
  document.getElementById('ai-base').value = cfg.baseUrl || 'https://open.bigmodel.cn/api/paas/v4';
  document.getElementById('ai-model').value = cfg.model || 'glm-4v-flash';
  document.getElementById('ai-key').value = cfg.apiKey || '';
  openModal('modal-import');
}

function handleOcrFilePicked(input) {
  const file = input && input.files && input.files[0];
  if (!file) return;
  const statusEl = document.getElementById('ocr-status');
  statusEl.textContent = '正在读取截图到内存...';
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 2400;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * scale));
      c.height = Math.max(1, Math.round(img.height * scale));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      selectedOcrDataUrl = c.toDataURL('image/jpeg', 0.95);
      const wrap = document.getElementById('ocr-preview-wrap');
      const prev = document.getElementById('ocr-preview-img');
      if (wrap && prev) {
        prev.src = selectedOcrDataUrl;
        wrap.style.display = 'block';
      }
      statusEl.textContent = `已加载高清截图 (${c.width}×${c.height})，正在自动调用 AI 智能识图...`;
      startAutoAiWithFallbackOcr();
    };
    img.onerror = () => {
      selectedOcrDataUrl = reader.result;
      statusEl.textContent = '已读取原图，正在自动调用 AI 智能识图...';
      startAutoAiWithFallbackOcr();
    };
    img.src = reader.result;
  };
  reader.onerror = () => {
    statusEl.textContent = '截图读取失败，请重新选择图片';
  };
  reader.readAsDataURL(file);
}

function readSelectedOcrFile() {
  if (selectedOcrDataUrl) return Promise.resolve(selectedOcrDataUrl);
  return new Promise((res, rej) => {
    const inp = document.getElementById('ocr-file-input');
    const file = inp && inp.files && inp.files[0];
    if (!file) return rej(new Error('请先选择一张课表截图'));
    const reader = new FileReader();
    reader.onload = () => { selectedOcrDataUrl = reader.result; res(reader.result); };
    reader.onerror = () => rej(new Error('读取图片失败，请重选截图'));
    reader.readAsDataURL(file);
  });
}

function resetOcrImport() {
  selectedOcrDataUrl = null;
  activeImportDrafts = [];
  const inp = document.getElementById('ocr-file-input');
  if (inp) inp.value = '';
  const wrap = document.getElementById('ocr-preview-wrap');
  if (wrap) wrap.style.display = 'none';
  document.getElementById('import-draft-box').style.display = 'none';
  document.getElementById('ocr-status').textContent = '已清空，请重新选择课表截图';
}

function openOcrZoom() {
  if (!selectedOcrDataUrl) return;
  const z = document.getElementById('ocr-zoom-img');
  if (z) z.src = selectedOcrDataUrl;
  openModal('modal-ocr-zoom');
}

function removeImportDraft(idx) {
  activeImportDrafts.splice(idx, 1);
  renderImportDrafts(activeImportDrafts, document.getElementById('ocr-status').textContent);
}

function renderImportDrafts(drafts, summaryText) {
  activeImportDrafts = drafts || [];
  const box = document.getElementById('import-draft-box');
  const list = document.getElementById('import-draft-list');
  if (!activeImportDrafts.length) {
    box.style.display = 'none';
    showToast('未识别到课程，请尝试上传更清晰的课表截图或使用豆包/Kimi 粘贴识图');
    return;
  }
  box.style.display = 'block';
  if (summaryText) document.getElementById('ocr-status').textContent = summaryText;
  list.innerHTML = activeImportDrafts.map((d, idx) =>
    `<div class="glass card" style="padding:11px;display:grid;gap:7px;">
      <div style="display:flex;gap:8px;align-items:center;">
        <input type="checkbox" ${d.selected !== false ? 'checked' : ''} style="width:auto;" onchange="activeImportDrafts[${idx}].selected=this.checked" />
        <input value="${escapeHtml(d.name)}" placeholder="课程名" onchange="activeImportDrafts[${idx}].name=this.value" style="padding:7px 9px;font-size:13px;font-weight:600;flex:1;" />
        <button class="btn btn-danger btn-sm" style="padding:6px 10px;" onclick="removeImportDraft(${idx})">删</button>
      </div>
      <div style="display:grid;grid-template-columns:1.5fr 0.7fr 0.7fr 0.7fr;gap:6px;">
        <div><label class="small-lbl" style="font-size:10px;">教室</label><input value="${escapeHtml(d.location || '')}" placeholder="教室" onchange="activeImportDrafts[${idx}].location=this.value" style="padding:6px;font-size:12px;" /></div>
        <div><label class="small-lbl" style="font-size:10px;">星期</label><input type="number" min="1" max="7" value="${d.dayOfWeek}" onchange="activeImportDrafts[${idx}].dayOfWeek=+this.value" style="padding:6px;font-size:12px;" /></div>
        <div><label class="small-lbl" style="font-size:10px;">起节</label><input type="number" min="1" max="14" value="${d.startPeriod}" onchange="activeImportDrafts[${idx}].startPeriod=+this.value" style="padding:6px;font-size:12px;" /></div>
        <div><label class="small-lbl" style="font-size:10px;">止节</label><input type="number" min="1" max="14" value="${d.endPeriod}" onchange="activeImportDrafts[${idx}].endPeriod=+this.value" style="padding:6px;font-size:12px;" /></div>
      </div>
    </div>`
  ).join('');
}

async function startAutoAiWithFallbackOcr() {
  const statusEl = document.getElementById('ocr-status');
  try {
    const dataUrl = await readSelectedOcrFile();
    if (statusEl) statusEl.textContent = '正在使用内置 AI 智能识图（约 3 秒）...';
    const drafts = await QingliImporters.runVisionAiImport(dataUrl, state.aiConfig);
    if (!drafts || !drafts.length) {
      throw new Error('未返回有效课程');
    }
    renderImportDrafts(drafts, `✨ AI 智能识图完成：共 ${drafts.length} 条课程`);
  } catch (e) {
    const errMsg = (e && e.message) ? e.message : '网络异常';
    if (statusEl) statusEl.textContent = `AI 识图暂不可用（${errMsg}），正在自动降级为本地离线识别...`;
    await startLocalOcr();
  }
}

async function startLocalOcr() {
  try {
    const dataUrl = await readSelectedOcrFile();
    const res = await QingliImporters.runLocalTesseractOcr(dataUrl, (msg) => {
      document.getElementById('ocr-status').textContent = msg;
    });
    renderImportDrafts(res.drafts, res.summary);
  } catch (e) {
    document.getElementById('ocr-status').textContent = '识别出错：' + e.message;
  }
}

function applyAiPreset(presetKey) {
  const presets = QingliImporters.AI_PROVIDER_PRESETS || {};
  const chosen = presets[presetKey];
  if (!chosen) return;
  document.getElementById('ai-base').value = chosen.baseUrl;
  document.getElementById('ai-model').value = chosen.model;
  state.aiConfig = {
    ...(state.aiConfig || {}),
    preset: presetKey,
    baseUrl: chosen.baseUrl,
    model: chosen.model
  };
  saveState();
  showToast('已切换预设：' + chosen.label);
}

function saveAiConfig() {
  const proxyEl = document.getElementById('ai-proxy-url');
  const presetEl = document.getElementById('ai-preset');
  state.aiConfig = {
    proxyUrl: proxyEl ? proxyEl.value.trim() : '',
    preset: presetEl ? presetEl.value : 'zhipu',
    baseUrl: document.getElementById('ai-base').value.trim(),
    model: document.getElementById('ai-model').value.trim(),
    apiKey: document.getElementById('ai-key').value.trim()
  };
  saveState();
  showToast('已保存 Vision AI 配置');
}

async function startVisionAiOcr() {
  try {
    saveAiConfig();
    const dataUrl = await readSelectedOcrFile();
    document.getElementById('ocr-status').textContent = '正在请求 Vision AI 大模型解析课表...';
    const drafts = await QingliImporters.runVisionAiImport(dataUrl, state.aiConfig);
    renderImportDrafts(drafts, `Vision AI 提取完成：共 ${drafts.length} 条课程`);
  } catch (e) {
    if (e && (e.code === 'NEED_AI_CONFIG' || e.message === 'NEED_AI_CONFIG')) {
      const details = document.getElementById('ai-config-details');
      if (details) {
        details.open = true;
        details.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      const msg = '尚未配置云端代理或个人 API Key：可填上方 Cloudflare Worker / 智谱免费 Key，或直接用下方「豆包/Kimi 粘贴识图」。';
      document.getElementById('ocr-status').textContent = msg;
      showToast('请先配置 AI 接口或使用下方豆包/Kimi 粘贴识图');
      return;
    }
    document.getElementById('ocr-status').textContent = 'Vision AI 出错：' + e.message;
  }
}

async function copyAiTimetablePrompt() {
  const prompt = QingliImporters.TIMETABLE_AI_PROMPT;
  try {
    await navigator.clipboard.writeText(prompt);
    document.getElementById('ocr-status').textContent = '已复制专属课表提示词，请去 豆包 / Kimi / 元宝 发送「课表截图 + 此提示词」。';
    showToast('已复制课表提示词');
  } catch {
    const pasteBox = document.getElementById('ai-json-paste');
    if (pasteBox) {
      pasteBox.value = prompt;
      pasteBox.select();
    }
    showToast('请手动长按全选文本框中的提示词复制');
  }
}

function parsePastedAiReply() {
  const raw = (document.getElementById('ai-json-paste').value || '').trim();
  try {
    const drafts = QingliImporters.parseAiJsonReply(raw);
    renderImportDrafts(drafts, `AI 回复解析成功：共 ${drafts.length} 条课程`);
    showToast(`解析到 ${drafts.length} 条课程，请核对后导入`);
  } catch (e) {
    document.getElementById('ocr-status').textContent = 'AI 回复解析失败：' + e.message;
    showToast(e.message);
  }
}

function commitImportDrafts() {
  const picked = activeImportDrafts.filter((d) => d.selected !== false && d.name && d.name.trim());
  if (!picked.length) return showToast('请至少勾选一条课程');
  const overwrite = document.getElementById('import-overwrite').checked;
  if (overwrite) state.timetable.courses = [];

  const grouped = {};
  picked.forEach((d) => {
    const key = `${d.name.trim()}__${(d.teacher || '').trim()}`;
    if (!grouped[key]) grouped[key] = { name: d.name.trim(), teacher: (d.teacher || '').trim(), sessions: [] };
    grouped[key].sessions.push({
      id: 's' + Math.random().toString(36).slice(2, 8),
      dayOfWeek: Math.min(7, Math.max(1, parseInt(d.dayOfWeek, 10) || 1)),
      startPeriod: Math.min(14, Math.max(1, parseInt(d.startPeriod, 10) || 1)),
      endPeriod: Math.min(14, Math.max(1, parseInt(d.endPeriod, 10) || 2)),
      location: (d.location || '').trim(),
      weeks: Array.isArray(d.weeks) && d.weeks.length ? d.weeks : [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16]
    });
  });

  Object.values(grouped).forEach((g) => {
    state.timetable.courses.push({
      id: 'c' + Math.random().toString(36).slice(2, 8),
      name: g.name,
      teacher: g.teacher,
      colorIndex: state.timetable.courses.length % PALETTE.length,
      sessions: g.sessions
    });
  });

  saveState();
  closeModal('modal-import');
  renderAll();
  showToast(`已成功导入 ${Object.keys(grouped).length} 门课程`);
}

// ---------------- Share Code & Hash Import ----------------
async function handleImportShareCode() {
  try {
    const parsed = await QingliImporters.decodeShareCode(document.getElementById('share-input').value);
    if (!parsed || !Array.isArray(parsed.courses)) throw new Error('课表数据无效');
    state.timetable = Object.assign(createFreshState().timetable, parsed);
    saveState();
    currentWeek = calcCurrentWeek(state.timetable);
    closeModal('modal-share');
    renderAll();
    showToast(`已同步「${state.timetable.name}」，共 ${state.timetable.courses.length} 门课`);
  } catch (e) {
    alert('导入失败：' + e.message);
  }
}

async function handleExportShareCode() {
  try {
    const code = await QingliImporters.encodeShareCode(state.timetable);
    document.getElementById('share-input').value = code;
    await navigator.clipboard.writeText(code);
    showToast('已生成并复制分享口令');
  } catch (e) {
    alert('生成口令失败：' + e.message);
  }
}

async function handleHashImport() {
  const hash = window.location.hash || '';
  try {
    if (hash.startsWith('#import=')) {
      const code = decodeURIComponent(hash.slice('#import='.length));
      const parsed = await QingliImporters.decodeShareCode(code);
      if (parsed && Array.isArray(parsed.courses)) {
        openImportCenter();
        const drafts = [];
        parsed.courses.forEach((c) => {
          (c.sessions || [c]).forEach((s) => drafts.push({
            selected: true, name: c.name, teacher: c.teacher || '', location: s.location || '',
            dayOfWeek: s.dayOfWeek || 1, startPeriod: s.startPeriod || 1, endPeriod: s.endPeriod || 2, weeks: s.weeks
          }));
        });
        renderImportDrafts(drafts, `链接口令提取：共 ${drafts.length} 条`);
      }
      history.replaceState(null, '', window.location.pathname);
    } else if (hash.startsWith('#import_json=')) {
      const rawB64 = hash.slice('#import_json='.length);
      const parsed = await QingliImporters.decodeShareCode('QINGLI_JSON://' + rawB64);
      if (parsed && Array.isArray(parsed.courses)) {
        openImportCenter();
        const drafts = parsed.courses.map((c) => ({
          selected: true, name: c.name, teacher: c.teacher || '', location: c.location || '',
          dayOfWeek: c.dayOfWeek || 1, startPeriod: c.startPeriod || 1, endPeriod: c.endPeriod || 2, weeks: c.weeks
        }));
        renderImportDrafts(drafts, `Safari 书签抓取：共 ${drafts.length} 条课程`);
      }
      history.replaceState(null, '', window.location.pathname);
    }
  } catch (e) {
    showToast('链接导入参数解析失败');
  }
}

// ---------------- 7 Local Campus Tools (In-Place Accordion) ----------------
function toggleTool(id) {
  const item = document.getElementById('tool-item-' + id);
  if (!item) return;
  const willOpen = !item.classList.contains('open');
  document.querySelectorAll('#tab-tools .tool-item').forEach((el) => el.classList.remove('open'));
  if (!willOpen) {
    activeToolId = null;
    return;
  }
  activeToolId = id;
  item.classList.add('open');
  renderToolBody(id);
}

function renderToolBody(id) {
  const body = document.getElementById('tool-body-' + id);
  if (!body) return;

  if (id === 'stats') {
    const courses = state.timetable.courses || [];
    let totalSessions = 0, morning8 = 0;
    const dayCounts = [0,0,0,0,0,0,0];
    courses.forEach((c) => (c.sessions || []).forEach((s) => {
      totalSessions++;
      if (s.startPeriod === 1) morning8++;
      if (s.dayOfWeek >= 1 && s.dayOfWeek <= 7) dayCounts[s.dayOfWeek - 1]++;
    }));
    const busiestIdx = dayCounts.indexOf(Math.max(...dayCounts));
    body.innerHTML = `<div class="grid-3">
        <div class="glass card" style="padding:12px;"><div class="muted" style="font-size:12px;">课程总数</div><strong style="font-size:20px;">${courses.length} 门</strong></div>
        <div class="glass card" style="padding:12px;"><div class="muted" style="font-size:12px;">周排课时段</div><strong style="font-size:20px;">${totalSessions} 节次</strong></div>
        <div class="glass card" style="padding:12px;"><div class="muted" style="font-size:12px;">最忙一天 / 早八</div><strong style="font-size:17px;">周${DAYS[busiestIdx]} / ${morning8} 次</strong></div>
      </div>`;
  } else if (id === 'grade') {
    body.innerHTML = `<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:10px;">
        <div><label class="small-lbl">当前平时分</label><input id="tg-reg" type="number" value="88" /></div>
        <div><label class="small-lbl">平时分占比(%)</label><input id="tg-w" type="number" value="40" /></div>
        <div><label class="small-lbl">总评目标分</label><input id="tg-target" type="number" value="75" /></div>
      </div>
      <button class="btn btn-primary btn-sm" onclick="calcTargetScore()">立即计算期末最低所需卷面分</button>
      <div id="tg-result" style="margin-top:10px;font-weight:700;"></div>`;
    calcTargetScore();
  } else if (id === 'pomo') {
    renderPomoStage();
  } else if (id === 'water') {
    const DRINK_PRESETS = [
      { id: 'water', icon: '💧', label: '白开水', ratio: 1.0, color: '#38BDF8', sub: '#BAE6FD' },
      { id: 'lemon', icon: '🍋', label: '柠檬水', ratio: 1.05, color: '#FBBF24', sub: '#FDE68A' },
      { id: 'tea', icon: '🍵', label: '清茶', ratio: 0.90, color: '#34D399', sub: '#A7F3D0' },
      { id: 'milk', icon: '🥛', label: '温牛奶', ratio: 1.10, color: '#F472B6', sub: '#FBCFE8' },
      { id: 'coffee', icon: '☕', label: '冰美式', ratio: 0.75, color: '#A78BFA', sub: '#DDD6FE' }
    ];
    const selId = state.pet.selectedDrinkId || 'water';
    const drink = DRINK_PRESETS.find((d) => d.id === selId) || DRINK_PRESETS[0];
    const ml = state.pet.hydrationMl || 0;
    const pct = Math.min(100, Math.round((ml / 2000) * 100));
    const streak = state.pet.hydrationStreak || 0;
    const fillH = Math.round(92 * (pct / 100));
    const waveY = 104 - fillH;
    const logs = (state.pet.hydrationLog || []).slice(-3).reverse();
    body.innerHTML = `
      <div class="water-hero-box">
        <svg class="water-cup-svg" viewBox="0 0 90 118" aria-label="波浪饮水杯">
          <defs>
            <clipPath id="webCupClip">
              <path d="M16,12 L74,12 L68,104 Q67,110 60,110 L30,110 Q23,110 22,104 Z" />
            </clipPath>
          </defs>
          <path d="M16,12 L74,12 L68,104 Q67,110 60,110 L30,110 Q23,110 22,104 Z" fill="rgba(148,163,184,0.12)" stroke="rgba(148,163,184,0.45)" stroke-width="2" />
          <g clip-path="url(#webCupClip)">
            <path class="water-wave-anim" d="M0,${waveY} Q20,${waveY - 6} 40,${waveY} T80,${waveY} T120,${waveY} T160,${waveY} L160,118 L0,118 Z" fill="${drink.sub}" opacity="0.65" />
            <path class="water-wave-anim" style="animation-duration:2.0s;" d="M-20,${waveY + 2} Q0,${waveY + 8} 20,${waveY + 2} T60,${waveY + 2} T100,${waveY + 2} T140,${waveY + 2} T180,${waveY + 2} L180,118 L-20,118 Z" fill="${drink.color}" opacity="0.88" />
            ${pct > 8 ? `<circle cx="38" cy="${Math.min(102, waveY + 18)}" r="2.2" fill="#fff" opacity="0.7" /><circle cx="56" cy="${Math.min(98, waveY + 26)}" r="1.6" fill="#fff" opacity="0.6" />` : ''}
          </g>
          <text x="45" y="64" text-anchor="middle" font-size="14" font-weight="800" fill="currentColor">${pct}%</text>
        </svg>
        <div style="flex:1;min-width:170px;">
          <div style="font-size:16px;font-weight:800;">${ml} <span class="muted" style="font-size:12px;">/ 2000 ml</span></div>
          <div class="muted" style="font-size:11.5px;margin-top:3px;">当前饮品：${drink.icon} ${drink.label}（补水系数 ${Math.round(drink.ratio * 100)}%）</div>
          <div class="water-badges-row">
            <span class="water-badge-pill ${ml >= 500 ? 'done' : ''}">💧 萌芽 500ml</span>
            <span class="water-badge-pill ${ml >= 1000 ? 'done' : ''}">✨ 元气 1000ml</span>
            <span class="water-badge-pill ${ml >= 2000 ? 'done' : ''}">🏆 冠军 2000ml</span>
            <span class="water-badge-pill ${streak > 0 ? 'done' : ''}">🔥 连续 ${streak} 天</span>
          </div>
        </div>
      </div>
      <div class="drink-presets-row">
        ${DRINK_PRESETS.map((d) => `<button type="button" class="drink-chip ${d.id === drink.id ? 'active' : ''}" onclick="selectWaterDrink('${d.id}')">${d.icon} ${d.label}</button>`).join('')}
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <button class="btn btn-outline btn-sm" onclick="addWater(150)">+150ml 一小口</button>
        <button class="btn btn-primary btn-sm" onclick="addWater(250)">+250ml 一杯</button>
        <button class="btn btn-emerald btn-sm" onclick="addWater(500)">+500ml 一大瓶</button>
        <button class="btn btn-outline btn-sm" onclick="addWater(-250)">撤回</button>
      </div>
      ${logs.length ? `<div class="muted" style="font-size:11px;">最近记录：${logs.map((x) => `${escapeHtml(x)}`).join(' · ')}</div>` : ''}`;
  } else if (id === 'meal') {
    body.innerHTML = `<p class="muted" style="font-size:12px;margin-top:0;">候选池：${state.mealOptions.map(escapeHtml).join(' · ')}</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
        <button class="btn btn-primary btn-sm" onclick="spinMeal()">🎲 帮我抽一顿！</button>
        <button class="btn btn-outline btn-sm" onclick="addMealOption()">+ 添加想吃的</button>
      </div>
      <div id="meal-result" style="font-size:18px;font-weight:800;color:var(--primary);"></div>`;
  } else if (id === 'pdf') {
    body.innerHTML = `<input id="pdf-files" type="file" accept="image/*" multiple style="margin-bottom:10px;" />
      <button class="btn btn-primary btn-sm" onclick="runPdfTool()">立即合成下载 A4 PDF</button>`;
  } else if (id === 'idphoto') {
    body.innerHTML = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">
        <div><label class="small-lbl">目标体积上限 (KB)</label><input id="id-kb" type="number" value="40" min="10" max="500" /></div>
        <div><label class="small-lbl">尺寸比例</label><select id="id-ratio"><option value="orig">保持原比例</option><option value="1inch">标准一寸 (295×413)</option><option value="2inch">标准二寸 (413×579)</option></select></div>
      </div>
      <input id="id-file" type="file" accept="image/*" style="margin-bottom:10px;" />
      <button class="btn btn-primary btn-sm" onclick="runIdPhotoTool()">压缩并生成下载</button>
      <div id="id-result" style="margin-top:10px;"></div>`;
  }
}

function calcTargetScore() {
  const reg = parseFloat(document.getElementById('tg-reg').value) || 0;
  const w = Math.min(99, Math.max(1, parseFloat(document.getElementById('tg-w').value) || 40)) / 100;
  const target = parseFloat(document.getElementById('tg-target').value) || 60;
  const need = (target - reg * w) / (1 - w);
  const el = document.getElementById('tg-result');
  if (need <= 0) el.textContent = '稳了！当前平时分已足够达成目标 🎉';
  else if (need > 100) el.textContent = `期末需考 ${need.toFixed(1)} 分（超过满分 100，请适当调整目标或争取平时分）`;
  else el.textContent = `期末卷面至少需要考：${need.toFixed(1)} 分`;
}

function renderPomoStage() {
  const box = document.getElementById('tool-body-pomo');
  if (!box) return;
  const mm = String(Math.floor(pomoSeconds / 60)).padStart(2, '0');
  const ss = String(pomoSeconds % 60).padStart(2, '0');
  box.innerHTML = `<div class="muted" style="font-size:12px;">累计已完成 ${state.pomodoroDone || 0} 个专注番茄</div>
    <div style="font-size:40px;font-weight:800;letter-spacing:2px;margin:8px 0 12px;">${mm}:${ss}</div>
    <div style="display:flex;gap:8px;">
      <button class="btn btn-primary btn-sm" onclick="togglePomo()">${pomoRunning ? '暂停计时' : '开始专注'}</button>
      <button class="btn btn-outline btn-sm" onclick="resetPomo()">重置 25 分钟</button>
    </div>`;
}

function togglePomo() {
  if (pomoRunning) {
    clearInterval(pomoTimer);
    pomoRunning = false;
    if (activeToolId === 'pomo') renderPomoStage();
    return;
  }
  pomoRunning = true;
  pomoTimer = setInterval(() => {
    pomoSeconds--;
    if (pomoSeconds <= 0) {
      clearInterval(pomoTimer);
      pomoRunning = false;
      pomoSeconds = 25 * 60;
      state.pomodoroDone = (state.pomodoroDone || 0) + 1;
      saveState();
      showToast('🎉 完成一个 25 分钟番茄专注！休息一下吧');
    }
    if (activeToolId === 'pomo') renderPomoStage();
  }, 1000);
  if (activeToolId === 'pomo') renderPomoStage();
}

function resetPomo() {
  clearInterval(pomoTimer);
  pomoRunning = false;
  pomoSeconds = 25 * 60;
  if (activeToolId === 'pomo') renderPomoStage();
}

function selectWaterDrink(drinkId) {
  state.pet.selectedDrinkId = drinkId;
  saveState();
  renderToolBody('water');
}

function addWater(deltaRaw) {
  const todayStr = localIso(new Date());
  const ratios = { water: 1.0, lemon: 1.05, tea: 0.90, milk: 1.10, coffee: 0.75 };
  const labels = { water: '💧白开水', lemon: '🍋柠檬水', tea: '🍵清茶', milk: '🥛温牛奶', coffee: '☕冰美式' };
  const dId = state.pet.selectedDrinkId || 'water';
  const effectiveDelta = deltaRaw > 0 ? Math.round(deltaRaw * (ratios[dId] || 1.0)) : deltaRaw;
  const prev = state.pet.hydrationMl || 0;
  const next = Math.max(0, prev + effectiveDelta);
  state.pet.hydrationMl = next;
  if (deltaRaw > 0) {
    if (!Array.isArray(state.pet.hydrationLog)) state.pet.hydrationLog = [];
    state.pet.hydrationLog.push(`${labels[dId] || '💧白开水'} ${deltaRaw}ml`);
    if (state.pet.hydrationLog.length > 8) state.pet.hydrationLog = state.pet.hydrationLog.slice(-8);
    if (next >= 2000 && state.pet.hydrationStreakDate !== todayStr) {
      state.pet.hydrationStreakDate = todayStr;
      state.pet.hydrationStreak = (state.pet.hydrationStreak || 0) + 1;
      showToast('🏆 今日 2000ml 补水达成！连续打卡 +1 天');
    }
  }
  saveState();
  renderPet();
  renderToolBody('water');
}

function spinMeal() {
  const pool = state.mealOptions;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  document.getElementById('meal-result').textContent = `✨ 就决定是你了：${pick}！`;
}

function addMealOption() {
  const m = prompt('输入你想加进抽签池的美食名称：');
  if (m && m.trim()) {
    state.mealOptions.push(m.trim());
    saveState();
    renderToolBody('meal');
  }
}

async function runPdfTool() {
  const inp = document.getElementById('pdf-files');
  if (!inp.files || !inp.files.length) return showToast('请先选择至少一张图片');
  showToast('正在合成 A4 PDF...');
  await QingliTools.generateMultiImagePdf(inp.files);
  showToast('已生成并开始下载 PDF');
}

async function runIdPhotoTool() {
  const inp = document.getElementById('id-file');
  if (!inp.files || !inp.files[0]) return showToast('请先选择证件照原图');
  const kb = parseInt(document.getElementById('id-kb').value, 10) || 40;
  const ratio = document.getElementById('id-ratio').value;
  const res = await QingliTools.compressIdPhotoToKb(inp.files[0], kb, ratio);
  document.getElementById('id-result').innerHTML = `<div class="muted" style="font-size:12px;margin-bottom:6px;">输出尺寸 ${res.width}×${res.height} · 精确体积 ${res.kb} KB</div>
    <a class="btn btn-emerald btn-sm" href="${res.dataUrl}" download="证件照_${res.kb}KB.jpg">下载压缩后证件照 (${res.kb} KB)</a>`;
}

// ---------------- Apple Helpers, Term Settings, Backup & Clear ----------------
async function handleCopyScriptable() {
  if (!state.timetable.courses.length) return showToast('当前课表为空，建议先导入课程后再复制脚本');
  try {
    await QingliTools.copyScriptableWidget(state.timetable);
    alert('已复制 Scriptable 小组件代码！打开 iPhone 的 Scriptable App 新建脚本粘贴保存即可在桌面添加。');
  } catch (e) {
    showToast('复制失败：请允许剪贴板权限');
  }
}

function openTermModal() {
  document.getElementById('term-name').value = state.timetable.name || '';
  document.getElementById('term-start').value = state.timetable.termStartDateIso || getMondayIso();
  document.getElementById('term-weeks').value = state.timetable.totalWeeks || 20;
  document.getElementById('term-weekends').checked = state.timetable.showWeekends !== false;
}

function saveTermSettings() {
  state.timetable.name = document.getElementById('term-name').value.trim() || '我的大学课表';
  state.timetable.termStartDateIso = document.getElementById('term-start').value || getMondayIso();
  state.timetable.totalWeeks = Math.min(30, Math.max(1, parseInt(document.getElementById('term-weeks').value, 10) || 20));
  state.timetable.showWeekends = document.getElementById('term-weekends').checked;
  saveState();
  currentWeek = calcCurrentWeek(state.timetable);
  closeModal('modal-term');
  renderAll();
  showToast('已更新学期设置');
}

function exportJsonBackup() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `清璃课表备份_${localIso(new Date())}.json`;
  a.click();
}

function importJsonBackup(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (!parsed.timetable) throw new Error('无效备份格式');
      state = Object.assign(createFreshState(), parsed);
      saveState();
      currentWeek = calcCurrentWeek(state.timetable);
      renderAll();
      showToast('已成功从 JSON 恢复所有数据');
    } catch (e) {
      alert('恢复失败：' + e.message);
    }
  };
  reader.readAsText(file);
}

function clearAllCourses() {
  if (!confirm('确定要清空当前所有课程、备考和待办记录，恢复到全新空白状态吗？')) return;
  const accepted = state.legalAccepted;
  state = createFreshState();
  state.legalAccepted = accepted;
  saveState();
  currentWeek = 1;
  renderAll();
  showToast('已清空并恢复全新空白状态');
}

// ---------------- Legal & Privacy Modals ----------------
function openLegalModal(tab) {
  switchLegalTab(tab || 'privacy');
  openModal('modal-legal');
}

function switchLegalTab(tab) {
  document.getElementById('leg-tab-privacy').classList.toggle('active', tab === 'privacy');
  document.getElementById('leg-tab-disclaimer').classList.toggle('active', tab === 'disclaimer');
  document.getElementById('legal-modal-body').textContent = LEGAL_TEXTS[tab] || LEGAL_TEXTS.privacy;
}

function switchConsentTab(tab) {
  document.getElementById('con-tab-privacy').classList.toggle('active', tab === 'privacy');
  document.getElementById('con-tab-disclaimer').classList.toggle('active', tab === 'disclaimer');
  document.getElementById('consent-modal-body').textContent = LEGAL_TEXTS[tab] || LEGAL_TEXTS.privacy;
}

function acceptWebLegal() {
  state.legalAccepted = true;
  saveState();
  closeModal('modal-legal-consent');
  showToast('已确认官方隐私政策与免责声明');
  setTimeout(maybeShowAppleWelcome, 280);
}

// ---------------- Apple PWA Splash, Welcome & Live Next Card ----------------
let appleSplashTimer = null;
function dismissAppleSplash() {
  const el = document.getElementById('apple-splash');
  if (!el || el.dataset.dismissed === '1') return;
  el.dataset.dismissed = '1';
  if (appleSplashTimer) clearTimeout(appleSplashTimer);
  el.classList.add('splash-exit');
  setTimeout(() => { el.style.display = 'none'; }, 440);
}

function isStandaloneApp() {
  return Boolean(window.navigator.standalone) ||
    Boolean(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
}

function maybeShowAppleWelcome() {
  if (!state.legalAccepted || state.appleWelcomeSeen || isStandaloneApp()) return;
  openModal('modal-apple-welcome');
}

function dismissAppleWelcome(openGuide) {
  state.appleWelcomeSeen = true;
  saveState();
  closeModal('modal-apple-welcome');
  if (openGuide) openAddHomeModal();
}

function openAddHomeModal() {
  const input = document.getElementById('quick-term-start');
  if (input) input.value = state.timetable.termStartDateIso || getMondayIso();
  openModal('modal-add-home');
}

function saveQuickTermStart() {
  const input = document.getElementById('quick-term-start');
  const val = input && input.value;
  if (!val) return showToast('请选择开学第 1 周的周一日期');
  state.timetable.termStartDateIso = val;
  currentWeek = calcCurrentWeek(state.timetable);
  saveState();
  renderAll();
  showToast('已校准开学第 1 周周一日期');
}

let activeNextCardTarget = null;
function parseHhMmMinutes(hhmm, fallbackMin) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim());
  return m ? (parseInt(m[1], 10) * 60 + parseInt(m[2], 10)) : fallbackMin;
}

function formatCountdownMins(mins) {
  const m = Math.max(1, Math.round(mins));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return h > 0 ? `${h}小时${rem ? rem + '分' : ''}` : `${rem}分钟`;
}

function getSessionsForWeekDay(week, dow) {
  const slots = state.timetable.periodSlots || [];
  const res = [];
  (state.timetable.courses || []).forEach((c) => {
    (c.sessions || []).forEach((s) => {
      if (s.dayOfWeek !== dow) return;
      if (s.weeks && !s.weeks.includes(week)) return;
      if ((state.changes || []).includes(`${week}_${c.id}_${s.id}`)) return;
      const st = (slots.find((x) => x.period === s.startPeriod) || {}).startTime || '08:30';
      const et = (slots.find((x) => x.period === s.endPeriod) || {}).endTime || '09:50';
      res.push({
        course: c,
        session: s,
        st,
        et,
        stMin: parseHhMmMinutes(st, 8 * 60 + 30),
        etMin: parseHhMmMinutes(et, 9 * 60 + 50)
      });
    });
  });
  res.sort((a, b) => a.stMin - b.stMin || a.session.startPeriod - b.session.startPeriod);
  return res;
}

function renderAppleNextCard() {
  const card = document.getElementById('apple-next-card');
  if (!card) return;
  const totalCourses = (state.timetable.courses || []).length;
  if (!totalCourses) {
    activeNextCardTarget = { type: 'import' };
    card.innerHTML = `
      <div class="next-card-left">
        <span class="next-status-pill">🐼 欢迎使用清璃课表</span>
        <div class="next-course-name">还没有课表，点这里 3 秒截图 AI 导入</div>
        <div class="next-course-meta">导入后自动显示「下一节 / 正在上课」实时倒计时</div>
      </div>
      <div class="next-card-right">
        <div class="next-countdown">去导入 ›</div>
        <div class="next-period-tag">第 ${currentWeek} 周</div>
      </div>`;
    return;
  }

  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const dow = now.getDay() || 7;
  const realWeek = calcCurrentWeek(state.timetable);
  const todayList = getSessionsForWeekDay(realWeek, dow);

  const live = todayList.find((item) => item.stMin <= nowMin && nowMin < item.etMin);
  if (live) {
    activeNextCardTarget = { type: 'detail', courseId: live.course.id, sessionId: live.session.id };
    card.innerHTML = `
      <div class="next-card-left">
        <span class="next-status-pill live">🔥 正在上课</span>
        <div class="next-course-name">${escapeHtml(live.course.name)}</div>
        <div class="next-course-meta">${escapeHtml(live.session.location || '未写教室')} · ${live.st}-${live.et}</div>
      </div>
      <div class="next-card-right">
        <div class="next-countdown">距下课 ${formatCountdownMins(live.etMin - nowMin)}</div>
        <div class="next-period-tag">第${live.session.startPeriod}-${live.session.endPeriod}节</div>
      </div>`;
    return;
  }

  const upcoming = todayList.find((item) => nowMin < item.stMin);
  if (upcoming) {
    activeNextCardTarget = { type: 'detail', courseId: upcoming.course.id, sessionId: upcoming.session.id };
    card.innerHTML = `
      <div class="next-card-left">
        <span class="next-status-pill">⏰ 下一节</span>
        <div class="next-course-name">${escapeHtml(upcoming.course.name)}</div>
        <div class="next-course-meta">${escapeHtml(upcoming.session.location || '未写教室')} · ${upcoming.st}-${upcoming.et}</div>
      </div>
      <div class="next-card-right">
        <div class="next-countdown">还有 ${formatCountdownMins(upcoming.stMin - nowMin)}</div>
        <div class="next-period-tag">第${upcoming.session.startPeriod}-${upcoming.session.endPeriod}节</div>
      </div>`;
    return;
  }

  const tomDow = dow === 7 ? 1 : dow + 1;
  const tomWeek = dow === 7 ? Math.min(state.timetable.totalWeeks || 20, realWeek + 1) : realWeek;
  const tomFirst = getSessionsForWeekDay(tomWeek, tomDow)[0];
  const tomDesc = tomFirst
    ? `明天最早：${tomFirst.st} ${escapeHtml(tomFirst.course.name)} @${escapeHtml(tomFirst.session.location || '未定')}`
    : '明天也全天无课，好好休息一下 ☕';

  activeNextCardTarget = { type: 'today' };
  card.innerHTML = `
    <div class="next-card-left">
      <span class="next-status-pill rest">${todayList.length ? '🌙 今日已结课' : '☕ 今日无课'}</span>
      <div class="next-course-name">${todayList.length ? `今天 ${todayList.length} 节课已全部上完 ✨` : '今天没有排课，自由安排自习吧'}</div>
      <div class="next-course-meta">${tomDesc}</div>
    </div>
    <div class="next-card-right">
      <div class="next-countdown">看今日 ›</div>
      <div class="next-period-tag">第 ${realWeek} 周</div>
    </div>`;
}

function handleNextCardClick() {
  if (!activeNextCardTarget) return;
  if (activeNextCardTarget.type === 'import') openImportCenter();
  else if (activeNextCardTarget.type === 'detail') openCourseDetail(activeNextCardTarget.courseId, activeNextCardTarget.sessionId);
  else switchTab('today');
}

function applyTabStagger(sec) {
  if (!sec) return;
  const targets = sec.querySelectorAll('.card, .tool-item, .list-row, .next-card, .course-block');
  targets.forEach((el, idx) => {
    const customIdx = el.classList.contains('course-block') ? el.style.getPropertyValue('--stagger-i') : '';
    el.style.setProperty('--stagger-i', customIdx || String(Math.min(idx, 10)));
    el.classList.remove('app-stagger-item');
  });
  void sec.offsetWidth;
  targets.forEach((el) => el.classList.add('app-stagger-item'));
}

// ---------------- Navigation & Modals ----------------
function switchTab(tab) {
  ['week', 'today', 'tools', 'me'].forEach((t) => {
    const sec = document.getElementById('tab-' + t);
    const active = t === tab;
    sec.style.display = active ? 'block' : 'none';
    if (active) {
      sec.classList.remove('tab-enter');
      void sec.offsetWidth;
      sec.classList.add('tab-enter');
      applyTabStagger(sec);
    }
    document.getElementById('btn-tab-' + t).classList.toggle('active', active);
  });
}

function openModal(id) {
  if (id === 'modal-wallpaper') syncWallpaperSliders();
  if (id === 'modal-term') openTermModal();
  document.getElementById(id).classList.add('open');
}
function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

function copyQqGroupPwa() {
  const qq = '651959296';
  const msg = `已复制 QQ 交流群号：${qq}，快去 QQ 搜索加入吧 💬`;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(qq).then(() => showToast(msg)).catch(() => showToast(msg));
  } else {
    showToast(msg);
  }
}

function renderAll() {
  applyTheme();
  renderAppleNextCard();
  renderWeek();
  renderToday();
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
window.addEventListener('hashchange', handleHashImport);
appleSplashTimer = setTimeout(dismissAppleSplash, 1500);
setInterval(renderAppleNextCard, 30000);

renderAll();
syncIpWeather(false);
handleHashImport();
if (!state.legalAccepted) {
  switchConsentTab('privacy');
  openModal('modal-legal-consent');
} else if (!state.appleWelcomeSeen && !isStandaloneApp()) {
  setTimeout(maybeShowAppleWelcome, 1650);
}
