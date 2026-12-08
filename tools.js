// 清璃校园 Web Tools & Apple Desktop Widget Suite (v1.2.0)
(function (global) {
  'use strict';

  const DAYS = ['一', '二', '三', '四', '五', '六', '日'];
  const PALETTE = [
    ['#E0F2FE', '#0369A1'],
    ['#D1FAE5', '#047857'],
    ['#FCE7F3', '#BE185D'],
    ['#FEF3C7', '#B45309'],
    ['#EDE9FE', '#6D28D9'],
    ['#FFEDD5', '#C2410C']
  ];

  function parseLocalIso(iso) {
    const parts = (iso || '').split('-').map(Number);
    if (parts.length !== 3 || !parts[0]) return new Date();
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function formatLocalYmd(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}${m}${d}`;
  }

  // ---------------- Apple 3-Piece Desktop Widget Suite ----------------
  function exportIcs(timetable) {
    if (!timetable.courses || !timetable.courses.length) {
      return alert('当前课表暂无课程，请先导入或添加课程后再导出日历');
    }
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//QingliCampus//Timetable//CN',
      'X-WR-CALNAME:' + (timetable.name || '清璃课表')
    ];
    const baseMonday = parseLocalIso(timetable.termStartDateIso);
    timetable.courses.forEach((c) => {
      (c.sessions || []).forEach((s) => {
        const stSlot = (timetable.periodSlots || []).find((x) => x.period === s.startPeriod);
        const etSlot = (timetable.periodSlots || []).find((x) => x.period === s.endPeriod);
        const st = (stSlot && stSlot.startTime) || '08:30';
        const et = (etSlot && etSlot.endTime) || '09:50';
        (s.weeks || [1]).forEach((w) => {
          const d = new Date(baseMonday.getFullYear(), baseMonday.getMonth(), baseMonday.getDate() + (w - 1) * 7 + (s.dayOfWeek - 1));
          const ymd = formatLocalYmd(d);
          lines.push('BEGIN:VEVENT');
          lines.push(`UID:qingli-${c.id}-${s.id}-w${w}@qingli.campus`);
          lines.push(`DTSTART;TZID=Asia/Shanghai:${ymd}T${st.replace(':', '')}00`);
          lines.push(`DTEND;TZID=Asia/Shanghai:${ymd}T${et.replace(':', '')}00`);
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
    a.download = `${timetable.name || '清璃课表'}.ics`;
    a.click();
  }

  async function copyScriptableWidget(timetable) {
    const compactCourses = (timetable.courses || []).map((c) => ({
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
const head = w.addText("清璃课表 · " + names[dow - 1]);
head.font = Font.boldSystemFont(14);
head.textColor = new Color("#0369A1");
w.addSpacer(6);
let list = [];
COURSES.forEach(c => c.s.forEach(ss => { if (ss.d === dow) list.push({n:c.n, p:ss.p, l:ss.l}); }));
list.sort((a,b) => parseInt(a.p, 10) - parseInt(b.p, 10));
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
  }

  function exportLockscreenWallpaperPng(timetable, currentWeek) {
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

    ctx.fillStyle = 'rgba(255,255,255,0.84)';
    ctx.beginPath();
    ctx.roundRect(64, 620, 1042, 1680, 52);
    ctx.fill();

    ctx.fillStyle = '#0369A1';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText(`${timetable.name || '清璃课表'} · 第 ${currentWeek} 周`, 110, 700);

    const colW = (1042 - 90) / 7;
    const startX = 110;
    const startY = 760;
    const rowH = 120;

    ctx.font = 'bold 26px sans-serif';
    DAYS.forEach((d, idx) => {
      ctx.fillStyle = '#334155';
      ctx.fillText('周' + d, startX + idx * colW + 32, startY);
    });

    (timetable.courses || []).forEach((c) => {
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

  // ---------------- Pure Client-Side Multi-Image -> Binary A4 PDF ----------------
  function readImageFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = reader.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function dataUrlToUint8(dataUrl) {
    const base64 = dataUrl.split(',')[1];
    const bin = atob(base64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function generateMultiImagePdf(files) {
    const pages = [];
    for (let i = 0; i < files.length; i++) {
      const img = await readImageFile(files[i]);
      const maxW = 1240, maxH = 1754;
      const scale = Math.min(1, maxW / img.width, maxH / img.height);
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const jpegBytes = dataUrlToUint8(canvas.toDataURL('image/jpeg', 0.88));
      pages.push({ w, h, jpegBytes });
    }

    // Assemble minimalist valid PDF 1.4 with DCTDecode XObjects on A4 (595 x 842 pt)
    const chunks = [];
    const offsets = [];
    let byteLen = 0;
    const enc = new TextEncoder();

    function pushBytes(arr) {
      chunks.push(arr);
      byteLen += arr.length;
    }
    function pushStr(str) {
      pushBytes(enc.encode(str));
    }

    pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

    // Obj 1: Catalog, Obj 2: Pages
    const pageObjIds = [];
    let nextId = 3;
    pages.forEach(() => {
      pageObjIds.push({ pageId: nextId++, resId: nextId++, imgId: nextId++, contentId: nextId++ });
    });

    offsets[1] = byteLen;
    pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

    offsets[2] = byteLen;
    pushStr(`2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((p) => `${p.pageId} 0 R`).join(' ')}] /Count ${pages.length} >>\nendobj\n`);

    const a4W = 595, a4H = 842, margin = 24;
    pages.forEach((pg, idx) => {
      const ids = pageObjIds[idx];
      const fitScale = Math.min((a4W - margin * 2) / pg.w, (a4H - margin * 2) / pg.h);
      const drawW = (pg.w * fitScale).toFixed(2);
      const drawH = (pg.h * fitScale).toFixed(2);
      const drawX = ((a4W - parseFloat(drawW)) / 2).toFixed(2);
      const drawY = ((a4H - parseFloat(drawH)) / 2).toFixed(2);

      offsets[ids.pageId] = byteLen;
      pushStr(`${ids.pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${a4W} ${a4H}] /Resources ${ids.resId} 0 R /Contents ${ids.contentId} 0 R >>\nendobj\n`);

      offsets[ids.resId] = byteLen;
      pushStr(`${ids.resId} 0 obj\n<< /XObject << /Im0 ${ids.imgId} 0 R >> >>\nendobj\n`);

      offsets[ids.imgId] = byteLen;
      pushStr(`${ids.imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pg.w} /Height ${pg.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.jpegBytes.length} >>\nstream\n`);
      pushBytes(pg.jpegBytes);
      pushStr('\nendstream\nendobj\n');

      const streamStr = `q\n${drawW} 0 0 ${drawH} ${drawX} ${drawY} cm\n/Im0 Do\nQ\n`;
      offsets[ids.contentId] = byteLen;
      pushStr(`${ids.contentId} 0 obj\n<< /Length ${streamStr.length} >>\nstream\n${streamStr}endstream\nendobj\n`);
    });

    const xrefPos = byteLen;
    pushStr(`xref\n0 ${nextId}\n0000000000 65535 f \n`);
    for (let id = 1; id < nextId; id++) {
      pushStr(String(offsets[id]).padStart(10, '0') + ' 00000 n \n');
    }
    pushStr(`trailer\n<< /Size ${nextId} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);

    const blob = new Blob(chunks, { type: 'application/pdf' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `清璃校园扫描_${formatLocalYmd(new Date())}.pdf`;
    a.click();
  }

  // ---------------- ID Photo Binary-Search KB Compressor ----------------
  async function compressIdPhotoToKb(file, targetKb, ratioMode) {
    const img = await readImageFile(file);
    let sx = 0, sy = 0, sw = img.width, sh = img.height;
    let outW = sw, outH = sh;

    if (ratioMode === '1inch') { // 295x413 ratio
      const targetRatio = 295 / 413;
      const curRatio = sw / sh;
      if (curRatio > targetRatio) {
        sw = Math.round(sh * targetRatio);
        sx = Math.round((img.width - sw) / 2);
      } else {
        sh = Math.round(sw / targetRatio);
        sy = Math.round((img.height - sh) / 2);
      }
      outW = Math.min(sw, 590);
      outH = Math.round(outW / targetRatio);
    } else if (ratioMode === '2inch') { // 413x579 ratio
      const targetRatio = 413 / 579;
      const curRatio = sw / sh;
      if (curRatio > targetRatio) {
        sw = Math.round(sh * targetRatio);
        sx = Math.round((img.width - sw) / 2);
      } else {
        sh = Math.round(sw / targetRatio);
        sy = Math.round((img.height - sh) / 2);
      }
      outW = Math.min(sw, 826);
      outH = Math.round(outW / targetRatio);
    } else if (outW > 1200) {
      const s = 1200 / outW;
      outW = 1200;
      outH = Math.round(outH * s);
    }

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

    const maxBytes = targetKb * 1024;
    let lo = 0.08, hi = 0.96, bestUrl = canvas.toDataURL('image/jpeg', 0.6);
    for (let step = 0; step < 9; step++) {
      const mid = (lo + hi) / 2;
      const url = canvas.toDataURL('image/jpeg', mid);
      const size = Math.ceil((url.length - 'data:image/jpeg;base64,'.length) * 0.75);
      if (size <= maxBytes) {
        bestUrl = url;
        lo = mid;
      } else {
        hi = mid;
      }
    }
    const finalBytes = Math.ceil((bestUrl.length - 'data:image/jpeg;base64,'.length) * 0.75);
    return { dataUrl: bestUrl, kb: (finalBytes / 1024).toFixed(1), width: outW, height: outH };
  }

  global.QingliTools = {
    exportIcs,
    copyScriptableWidget,
    exportLockscreenWallpaperPng,
    generateMultiImagePdf,
    compressIdPhotoToKb
  };
})(window);
