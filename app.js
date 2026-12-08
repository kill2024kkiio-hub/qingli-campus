const STORAGE_KEY = 'qingli_web_timetable_v1';
const DAYS = ['一', '二', '三', '四', '五', '六', '日'];
const PALETTE = [
  ['#E0F2FE', '#0369A1'],
  ['#D1FAE5', '#047857'],
  ['#FCE7F3', '#BE185D'],
  ['#FEF3C7', '#B45309'],
  ['#EDE9FE', '#6D28D9'],
  ['#FFEDD5', '#C2410C']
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

function getMondayIso() {
  const d = new Date();
  const day = d.getDay() || 7;
  d.setDate(d.getDate() - (day - 1));
  return d.toISOString().slice(0, 10);
}

function defaultTimetable() {
  return {
    id: 'web-default',
    name: '广生态 2026 课表',
    termStartDateIso: getMondayIso(),
    totalWeeks: 20,
    showWeekends: true,
    periodSlots: GDSTY_SLOTS,
    courses: [
      { id: '1', name: '鱼类学', teacher: '', colorIndex: 0, sessions: [{ id: 's1', dayOfWeek: 1, startPeriod: 1, endPeriod: 2, location: '教学楼103', weeks: Array.from({length:16},(_,i)=>i+1) }] },
      { id: '2', name: '体育（一）', teacher: '', colorIndex: 1, sessions: [{ id: 's2', dayOfWeek: 2, startPeriod: 1, endPeriod: 2, location: '海珠校区运动场3', weeks: Array.from({length:16},(_,i)=>i+1) }] },
      { id: '3', name: '普通动物学', teacher: '', colorIndex: 2, sessions: [{ id: 's3', dayOfWeek: 2, startPeriod: 3, endPeriod: 4, location: '教学楼305', weeks: Array.from({length:16},(_,i)=>i+1) }, { id: 's3b', dayOfWeek: 5, startPeriod: 1, endPeriod: 2, location: '教学楼303', weeks: Array.from({length:16},(_,i)=>i+1) }] },
      { id: '4', name: '美育教育', teacher: '', colorIndex: 4, sessions: [{ id: 's4', dayOfWeek: 3, startPeriod: 3, endPeriod: 4, location: '教学楼603', weeks: Array.from({length:16},(_,i)=>i+1) }] },
      { id: '5', name: '渔业导论', teacher: '', colorIndex: 5, sessions: [{ id: 's5', dayOfWeek: 3, startPeriod: 5, endPeriod: 6, location: '教学楼305', weeks: Array.from({length:16},(_,i)=>i+1) }] },
      { id: '6', name: '思想道德与法治', teacher: '', colorIndex: 3, sessions: [{ id: 's6', dayOfWeek: 4, startPeriod: 1, endPeriod: 2, location: '综合楼101', weeks: Array.from({length:16},(_,i)=>i+1) }] },
      { id: '7', name: '职业英语（一）', teacher: '', colorIndex: 0, sessions: [{ id: 's7', dayOfWeek: 5, startPeriod: 3, endPeriod: 4, location: '教学楼406', weeks: Array.from({length:16},(_,i)=>i+1) }] }
    ]
  };
}

let state = loadState();
let currentWeek = calcCurrentWeek(state);

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  const init = defaultTimetable();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(init));
  return init;
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function calcCurrentWeek(t) {
  const start = new Date(t.termStartDateIso);
  const now = new Date();
  const days = Math.floor((now - start) / 86400000);
  if (isNaN(days) || days < 0) return 1;
  return Math.min(Math.max(Math.floor(days / 7) + 1, 1), t.totalWeeks || 20);
}

function shiftWeek(delta) {
  currentWeek = Math.min(Math.max(currentWeek + delta, 1), state.totalWeeks || 20);
  renderWeek();
}

function loadGdstyDemo() {
  state = defaultTimetable();
  saveState();
  currentWeek = 1;
  renderAll();
  alert('已载入广东生态工程职业学院示例课表');
}

function renderWeek() {
  document.getElementById('week-label').textContent = `第 ${currentWeek} 周`;
  document.getElementById('header-sub').textContent = `第 ${currentWeek} 周 · ${state.name}`;
  const table = document.getElementById('week-grid');
  const maxPeriod = 12;

  let html = '<thead><tr><th style="width:40px;">节次</th>';
  for (let d = 1; d <= 7; d++) {
    html += `<th>周${DAYS[d - 1]}</th>`;
  }
  html += '</tr></thead><tbody>';

  for (let p = 1; p <= maxPeriod; p += 2) {
    const slot = state.periodSlots.find((s) => s.period === p) || { startTime: '' };
    html += `<tr><td style="text-align:center;color:var(--muted);"><b>${p}-${p + 1}</b><br><span style="font-size:9px;">${slot.startTime}</span></td>`;
    for (let d = 1; d <= 7; d++) {
      html += '<td>';
      state.courses.forEach((c) => {
        (c.sessions || []).forEach((s) => {
          const active = !s.weeks || s.weeks.includes(currentWeek);
          if (active && s.dayOfWeek === d && s.startPeriod >= p && s.startPeriod <= p + 1) {
            const [bg, fg] = PALETTE[(c.colorIndex || 0) % PALETTE.length];
            html += `<div class="course-chip" style="background:${bg};color:${fg};" onclick="deleteCoursePrompt('${c.id}')">${c.name}<br><span style="font-size:10px;opacity:.85;">@${s.location || '待定'}</span></div>`;
          }
        });
      });
      html += '</td>';
    }
    html += '</tr>';
  }
  html += '</tbody>';
  table.innerHTML = html;
}

function deleteCoursePrompt(id) {
  const c = state.courses.find((x) => x.id === id);
  if (!c) return;
  if (confirm(`是否删除课程「${c.name}」？`)) {
    state.courses = state.courses.filter((x) => x.id !== id);
    saveState();
    renderAll();
  }
}

function renderToday() {
  const now = new Date();
  const dow = now.getDay() || 7;
  document.getElementById('today-title').textContent = `${now.getMonth() + 1}月${now.getDate()}日 周${DAYS[dow - 1]} · 第 ${currentWeek} 周`;

  const listEl = document.getElementById('today-list');
  const todayItems = [];
  state.courses.forEach((c) => {
    (c.sessions || []).forEach((s) => {
      if (s.dayOfWeek === dow && (!s.weeks || s.weeks.includes(currentWeek))) {
        todayItems.push({ course: c, session: s });
      }
    });
  });
  todayItems.sort((a, b) => a.session.startPeriod - b.session.startPeriod);

  if (!todayItems.length) {
    listEl.innerHTML = '<div class="glass card">今天没有排课，好好休息或去自习吧 ☕</div>';
    return;
  }

  listEl.innerHTML = todayItems.map(({ course, session }) => {
    const st = (state.periodSlots.find((x) => x.period === session.startPeriod) || {}).startTime || '08:30';
    const et = (state.periodSlots.find((x) => x.period === session.endPeriod) || {}).endTime || '09:50';
    return `<div class="glass card" style="padding:14px;display:flex;justify-content:space-between;align-items:center;">
      <div><strong>${course.name}</strong><div class="muted" style="font-size:12px;">第${session.startPeriod}-${session.endPeriod}节 (${st}-${et}) · ${session.location || '未写教室'}</div></div>
      <span class="badge">${st}</span>
    </div>`;
  }).join('');
}

async function syncIpWeather() {
  const el = document.getElementById('today-weather');
  try {
    const ipRes = await fetch('https://ipwho.is/?lang=zh-CN').then((r) => r.json());
    const lat = ipRes.latitude || 23.1291;
    const lon = ipRes.longitude || 113.2644;
    const city = ipRes.city || '广州';
    const w = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m`).then((r) => r.json());
    const temp = Math.round(w.current.temperature_2m);
    el.textContent = `当前城市：${city} · 实时气温 ${temp}°C`;
  } catch (e) {
    el.textContent = '免定位天气：广州（点击右侧刷新）';
  }
}

function saveNewCourse() {
  const name = document.getElementById('c-name').value.trim();
  if (!name) return alert('请填写课程名称');
  const loc = document.getElementById('c-loc').value.trim();
  const day = parseInt(document.getElementById('c-day').value, 10);
  const start = parseInt(document.getElementById('c-start').value, 10) || 1;
  const end = Math.max(start, parseInt(document.getElementById('c-end').value, 10) || start);
  state.courses.push({
    id: String(Date.now()),
    name,
    teacher: '',
    colorIndex: state.courses.length % PALETTE.length,
    sessions: [{ id: 's' + Date.now(), dayOfWeek: day, startPeriod: start, endPeriod: end, location: loc, weeks: Array.from({length:16},(_,i)=>i+1) }]
  });
  saveState();
  closeModal('modal-course');
  renderAll();
}

// QINGLI://v1/ GZIP + Base64URL codec (100% compatible with Android ScheduleShareCodec)
async function importShareCode() {
  const raw = document.getElementById('share-input').value.trim();
  if (!raw.startsWith('QINGLI://v1/')) return alert('口令须以 QINGLI://v1/ 开头');
  try {
    const b64 = raw.replace('QINGLI://v1/', '').replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    const text = await new Response(stream).text();
    const parsed = JSON.parse(text);
    if (!parsed || !Array.isArray(parsed.courses)) throw new Error('格式无效');
    state = parsed;
    saveState();
    currentWeek = calcCurrentWeek(state);
    closeModal('modal-share');
    renderAll();
    alert(`已成功导入「${state.name}」，共 ${state.courses.length} 门课程！`);
  } catch (e) {
    alert('口令解析失败：' + e.message);
  }
}

async function exportShareCode() {
  try {
    const stream = new Blob([JSON.stringify(state)]).stream().pipeThrough(new CompressionStream('gzip'));
    const buf = new Uint8Array(await new Response(stream).arrayBuffer());
    let bin = '';
    buf.forEach((b) => { bin += String.fromCharCode(b); });
    const b64url = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const code = 'QINGLI://v1/' + b64url;
    document.getElementById('share-input').value = code;
    await navigator.clipboard.writeText(code);
    alert('已生成并复制 QINGLI:// 分享口令');
  } catch (e) {
    alert('生成口令失败：' + e.message);
  }
}

// Apple Calendar .ics export for native iOS Calendar Home Screen Widget
function exportIcs() {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//QingliCampus//Timetable//CN',
    'X-WR-CALNAME:' + state.name
  ];
  const baseMonday = new Date(state.termStartDateIso + 'T00:00:00');
  state.courses.forEach((c) => {
    (c.sessions || []).forEach((s) => {
      const st = (state.periodSlots.find((x) => x.period === s.startPeriod) || {}).startTime || '08:30';
      const et = (state.periodSlots.find((x) => x.period === s.endPeriod) || {}).endTime || '09:50';
      (s.weeks || [1]).forEach((w) => {
        const d = new Date(baseMonday);
        d.setDate(d.getDate() + (w - 1) * 7 + (s.dayOfWeek - 1));
        const ymd = d.toISOString().slice(0, 10).replace(/-/g, '');
        const dtStart = ymd + 'T' + st.replace(':', '') + '00';
        const dtEnd = ymd + 'T' + et.replace(':', '') + '00';
        lines.push('BEGIN:VEVENT');
        lines.push(`UID:qingli-${c.id}-${s.id}-w${w}@qingli.campus`);
        lines.push(`DTSTART;TZID=Asia/Shanghai:${dtStart}`);
        lines.push(`DTEND;TZID=Asia/Shanghai:${dtEnd}`);
        lines.push(`SUMMARY:${c.name}`);
        if (s.location) lines.push(`LOCATION:${s.location}`);
        lines.push('BEGIN:VALARM\nTRIGGER:-PT15M\nACTION:DISPLAY\nDESCRIPTION:即将上课\nEND:VALARM');
        lines.push('END:VEVENT');
      });
    });
  });
  lines.push('END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${state.name}.ics`;
  a.click();
}

// iOS Scriptable Liquid Glass Home Screen Widget Generator
async function copyScriptableWidget() {
  const compactCourses = state.courses.map((c) => ({
    n: c.name,
    s: (c.sessions || []).map((x) => ({ d: x.dayOfWeek, p: `${x.startPeriod}-${x.endPeriod}`, l: x.location || '' }))
  }));
  const script = `// 清璃校园 · iPhone Scriptable 粉彩桌面小组件
const COURSES = ${JSON.stringify(compactCourses)};
const w = new ListWidget();
const grad = new LinearGradient();
grad.colors = [new Color("#E0F2FE"), new Color("#F8FAFC")];
grad.locations = [0, 1];
w.backgroundGradient = grad;
w.setPadding(12, 14, 12, 14);
const now = new Date();
const dow = now.getDay() || 7;
const names = ["周一","周二","周三","周四","周五","周六","周日"];
const head = w.addText("清璃课表 · " + names[dow-1]);
head.font = Font.boldSystemFont(14);
head.textColor = new Color("#0369A1");
w.addSpacer(6);
let list = [];
COURSES.forEach(c => c.s.forEach(ss => { if (ss.d === dow) list.push({n:c.n, p:ss.p, l:ss.l}); }));
list.sort((a,b) => parseInt(a.p) - parseInt(b.p));
if (!list.length) {
  const empty = w.addText("今天没有课程 ✨");
  empty.font = Font.systemFont(12);
  empty.textColor = new Color("#475569");
} else {
  list.slice(0, 4).forEach(it => {
    const row = w.addText(\`第\${it.p}节 \${it.n} @\${it.l}\`);
    row.font = Font.mediumSystemFont(12);
    row.textColor = new Color("#0F172A");
    w.addSpacer(3);
  });
}
Script.setWidget(w);
Script.complete();`;
  await navigator.clipboard.writeText(script);
  alert('已复制 Scriptable 小组件代码！打开 iPhone 上的 Scriptable App 新建脚本粘贴保存，再到桌面添加 Scriptable 小组件即可。');
}

// High-res iPhone Lock Screen Timetable PNG Generator
function exportWallpaperPng() {
  const canvas = document.createElement('canvas');
  canvas.width = 1170;
  canvas.height = 2532;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 1170, 2532);
  grad.addColorStop(0, '#BAE6FD');
  grad.addColorStop(0.5, '#EFF6FF');
  grad.addColorStop(1, '#CCFBF1');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1170, 2532);

  // Frosted timetable card placed below iOS Lock Screen clock
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.beginPath();
  ctx.roundRect(64, 620, 1042, 1680, 52);
  ctx.fill();

  ctx.fillStyle = '#0369A1';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText(`${state.name} · 第 ${currentWeek} 周`, 110, 700);

  const colW = (1042 - 90) / 7;
  const startX = 110;
  const startY = 760;
  const rowH = 120;

  ctx.font = 'bold 26px sans-serif';
  DAYS.forEach((d, idx) => {
    ctx.fillStyle = '#334155';
    ctx.fillText('周' + d, startX + idx * colW + 32, startY);
  });

  state.courses.forEach((c) => {
    (c.sessions || []).forEach((s) => {
      if (s.weeks && !s.weeks.includes(currentWeek)) return;
      const [bg, fg] = PALETTE[(c.colorIndex || 0) % PALETTE.length];
      const x = startX + (s.dayOfWeek - 1) * colW + 6;
      const y = startY + 34 + (s.startPeriod - 1) * rowH;
      const h = (s.endPeriod - s.startPeriod + 1) * rowH - 12;
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(x, y, colW - 12, h, 20);
      ctx.fill();
      ctx.fillStyle = fg;
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(c.name.slice(0, 5), x + 10, y + 36);
      ctx.font = '18px sans-serif';
      ctx.fillText((s.location || '').slice(0, 6), x + 10, y + 68);
    });
  });

  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = `清璃锁屏课表_第${currentWeek}周.png`;
  a.click();
}

function switchTab(tab) {
  ['week', 'today', 'apple'].forEach((t) => {
    document.getElementById('tab-' + t).style.display = t === tab ? 'block' : 'none';
    document.getElementById('btn-tab-' + t).classList.toggle('active', t === tab);
  });
}

function openModal(id) { document.getElementById(id).style.display = 'flex'; }
function closeModal(id) { document.getElementById(id).style.display = 'none'; }

function renderAll() {
  renderWeek();
  renderToday();
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
renderAll();
syncIpWeather();
