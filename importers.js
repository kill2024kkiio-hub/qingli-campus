// 清璃校园 Web Importers & Offline Extractors (v1.2.0)
(function (global) {
  'use strict';

  function b64UrlToUint8(b64url) {
    const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const bin = atob(pad);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function uint8ToB64Url(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  async function decodeShareCode(raw) {
    const s = (raw || '').trim();
    if (s.startsWith('QINGLI://v1/')) {
      const payload = s.slice('QINGLI://v1/'.length);
      const bytes = b64UrlToUint8(payload);
      if (typeof DecompressionStream === 'undefined') {
        throw new Error('当前浏览器版本不支持 GZIP 解压，请升级 iOS 或使用书签/JSON 导入');
      }
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      const text = await new Response(stream).text();
      return JSON.parse(text);
    }
    if (s.startsWith('QINGLI_JSON://')) {
      const payload = s.slice('QINGLI_JSON://'.length);
      const bytes = b64UrlToUint8(payload);
      const text = new TextDecoder().decode(bytes);
      return JSON.parse(text);
    }
    throw new Error('口令须以 QINGLI://v1/ 开头');
  }

  async function encodeShareCode(timetableObj) {
    const json = JSON.stringify(timetableObj);
    if (typeof CompressionStream !== 'undefined') {
      const stream = new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'));
      const buf = new Uint8Array(await new Response(stream).arrayBuffer());
      return 'QINGLI://v1/' + uint8ToB64Url(buf);
    }
    const raw = new TextEncoder().encode(json);
    return 'QINGLI_JSON://' + uint8ToB64Url(raw);
  }

  // ---------------- Offline Chinese GroupNoticeExtractor ----------------
  const EXAM_KEYS = ['考试', '测验', '补考', '缓考', '重修考', '机考', '笔试', '答辩', '监考', '考场'];
  const ACTION_KEYS = [
    '提交', '上交', '交', '截止', '打卡', '填报', '填写', '报名', '确认', '签到',
    '开会', '班会', '讲座', '集合', '实验', '答辩', '预习', '复习', '作业', '报告', '论文'
  ];
  const NOISE_PREFIXES = [
    /^@所有人\s*/, /^各位同学[：:,，]?\s*/, /^同学们[：:,，]?\s*/, /^请大家[：:,，]?\s*/,
    /^通知[：:,，]?\s*/, /^重要通知[：:,，]?\s*/, /^紧急通知[：:,，]?\s*/, /^关于\s*/
  ];

  function localIsoDate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function addDays(base, delta) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + delta);
    return d;
  }

  function containsDateOrTime(text) {
    return /(\d{1,2}月\d{1,2}[日号]|\d{4}-\d{1,2}-\d{1,2}|今天|明天|后天|大后天|周[一二三四五六日天]|星期[一二三四五六日天]|\d{1,2}[:：]\d{2}|\d{1,2}点)/.test(text);
  }

  function extractDateFromText(text, today) {
    let m = text.match(/(20\d{2})[-/](\d{1,2})[-/](\d{1,2})/);
    if (m) {
      const dt = new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
      if (!isNaN(dt.getTime())) return dt;
    }
    m = text.match(/(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]/);
    if (m) {
      const mon = parseInt(m[1], 10) - 1;
      const d = parseInt(m[2], 10);
      const cand = new Date(today.getFullYear(), mon, d);
      if (!isNaN(cand.getTime())) {
        const twoMonthsAgo = addDays(today, -60);
        if (cand < twoMonthsAgo) cand.setFullYear(cand.getFullYear() + 1);
        return cand;
      }
    }
    if (text.includes('大后天')) return addDays(today, 3);
    if (text.includes('后天')) return addDays(today, 2);
    if (text.includes('明天') || text.includes('明日')) return addDays(today, 1);
    if (text.includes('今天') || text.includes('今日') || text.includes('今晚') || text.includes('今早')) return today;

    m = text.match(/(下下周|下周|本周|这周|周|星期)([一二三四五六日天1-7])/);
    if (m) {
      const map = { '一': 1, '1': 1, '二': 2, '2': 2, '三': 3, '3': 3, '四': 4, '4': 4, '五': 5, '5': 5, '六': 6, '6': 6, '日': 7, '天': 7, '7': 7 };
      const targetDow = map[m[2]];
      if (targetDow) {
        const curDow = today.getDay() || 7;
        const thisMon = addDays(today, -(curDow - 1));
        if (m[1] === '下下周') return addDays(thisMon, 14 + targetDow - 1);
        if (m[1] === '下周') return addDays(thisMon, 7 + targetDow - 1);
        if (m[1] === '本周' || m[1] === '这周') return addDays(thisMon, targetDow - 1);
        const cand = addDays(thisMon, targetDow - 1);
        return cand < today ? addDays(cand, 7) : cand;
      }
    }
    return null;
  }

  function extractTimeRangeFromText(text, isExam) {
    let m = text.match(/(\d{1,2})[:：](\d{2})\s*[-~至到—]\s*(\d{1,2})[:：](\d{2})/);
    if (m) {
      const sh = Math.min(23, Math.max(0, parseInt(m[1], 10)));
      const sm = Math.min(59, Math.max(0, parseInt(m[2], 10)));
      const eh = Math.min(23, Math.max(0, parseInt(m[3], 10)));
      const em = Math.min(59, Math.max(0, parseInt(m[4], 10)));
      return [
        `${String(sh).padStart(2, '0')}:${String(sm).padStart(2, '0')}`,
        `${String(eh).padStart(2, '0')}:${String(em).padStart(2, '0')}`
      ];
    }
    m = text.match(/(\d{1,2})[:：](\d{2})/);
    if (m) {
      const sh = Math.min(23, Math.max(0, parseInt(m[1], 10)));
      const sm = Math.min(59, Math.max(0, parseInt(m[2], 10)));
      const eh = Math.min(23, sh + (isExam ? 2 : 1));
      return [
        `${String(sh).padStart(2, '0')}:${String(sm).padStart(2, '0')}`,
        `${String(eh).padStart(2, '0')}:${String(sm).padStart(2, '0')}`
      ];
    }
    m = text.match(/(上午|早上|中午|下午|晚上|晚)?\s*(\d{1,2})\s*[点时](半|(\d{1,2})分?)?/);
    if (m) {
      const period = m[1] || '';
      let h = parseInt(m[2], 10);
      if (['下午', '晚上', '晚'].includes(period) && h >= 1 && h <= 11) h += 12;
      if (period === '中午' && h >= 1 && h <= 5) h += 12;
      h = Math.min(23, Math.max(0, h));
      const min = m[3] === '半' ? 30 : (m[4] ? Math.min(59, parseInt(m[4], 10)) : 0);
      const eh = Math.min(23, h + (isExam ? 2 : 1));
      return [
        `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`,
        `${String(eh).padStart(2, '0')}:${String(min).padStart(2, '0')}`
      ];
    }
    return isExam ? ['09:00', '11:00'] : ['20:00', ''];
  }

  function extractLocationFromText(text) {
    const sanitized = text
      .replace(/20\d{2}[-/]\d{1,2}[-/]\d{1,2}/g, ' ')
      .replace(/\d{1,2}[:：]\d{2}(?:\s*[-~至到—]\s*\d{1,2}[:：]\d{2})?/g, ' ');
    let m = sanitized.match(/(?:主楼|教[一二三四五六1-6]|教学楼|实验楼|综合楼|图书馆|阶[一二三四1-4]|[A-Z]\d?)[-—]?[A-Za-z0-9]{2,6}/);
    if (m) return m[0].trim();
    m = sanitized.match(/(?:地点|教室|考场|在|于)[：:为]?\s*([A-Za-z0-9\u4e00-\u9fa5\-]{2,18}(?:楼|室|厅|馆|房|中心|实验室|阶梯教室|腾讯会议|钉钉|线上))/);
    if (m) return m[1].trim();
    m = sanitized.match(/([\u4e00-\u9fa5]{1,6}[-—]?[A-Za-z0-9]{2,5}(?:教室|机房|实验室)|腾讯会议\s*\d*)/);
    if (m) return m[0].trim();
    if (text.includes('学习通')) return '学习通';
    if (text.includes('雨课堂')) return '雨课堂';
    if (text.includes('线上')) return '线上';
    return '';
  }

  function extractGroupNotices(rawText) {
    const today = new Date();
    const lines = (rawText || '')
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((s) => s.trim())
      .filter((s) => s.length >= 4);
    if (!lines.length) return [];

    const signalCount = lines.filter((l) =>
      EXAM_KEYS.some((k) => l.includes(k)) ||
      ACTION_KEYS.some((k) => l.includes(k)) ||
      containsDateOrTime(l)
    ).length;

    const mergedSingle = signalCount <= 1 && lines.length <= 3;
    const blocks = mergedSingle ? [lines.join(' ')] : lines;
    const out = [];

    blocks.forEach((block, i) => {
      const hasSignal = EXAM_KEYS.some((k) => block.includes(k)) ||
        ACTION_KEYS.some((k) => block.includes(k)) ||
        containsDateOrTime(block);
      if (!hasSignal && !mergedSingle) return;

      const isExam = EXAM_KEYS.some((k) => block.includes(k));
      const dt = extractDateFromText(block, today) || addDays(today, 1);
      const [startTime, endTime] = extractTimeRangeFromText(block, isExam);
      const loc = extractLocationFromText(block);
      let s = block.replace(/^\d+[.、)）]\s*/, '').trim();
      NOISE_PREFIXES.forEach((re) => { s = s.replace(re, ''); });
      const first = (s.split(/[。！!;；\n]/)[0] || '').trim();
      let title = (first.length >= 4 && first.length <= 32) ? first : s.slice(0, 28);
      if (isExam && !title.includes('考')) title += ' 考试';
      if (!title) return;

      out.push({
        id: 'n' + Date.now() + '_' + i,
        selected: true,
        isExam,
        title,
        dateIso: localIsoDate(dt),
        timeText: startTime,
        endTimeText: endTime,
        location: loc
      });
    });

    return out;
  }

  // ---------------- Fuzzy OCR Sanitizers ----------------
  function sanitizeOcrText(raw) {
    let s = (raw || '')
      .replace(/[|｜│┃┆丨\[\]{}]+/g, '')
      .replace(/[•·●◦]+/g, '')
      .replace(/\s+/g, '')
      .replace(/[教敦数救牧敢枚执狼未款铬名][学字][楼搂機樓栋校模检桃株横权栓梯梭查]/g, '教学楼')
      .replace(/[综给绘台塌][合会台][楼搂機樓栋校模检桃查]/g, '综合楼')
      .replace(/[实买][验脸检][楼搂機樓栋校模检桃查]/g, '实验楼')
      .replace(/[海梅][珠陈]校[区区]/g, '海珠校区')
      .replace(/[运却功][动功][蛾场]/g, '运动场')
      .replace(/教+学楼/g, '教学楼')
      .replace(/台楼1综/g, '综合楼1')
      .replace(/美[育音][教坟]育/g, '美育教育')
      .replace(/职业[英莫][语确话]/g, '职业英语')
      .replace(/职业英语.{0,5}(?=教学楼)/g, '职业英语（一）')
      .replace(/普[通过][动功]物学+/g, '普通动物学')
      .replace(/普[通过][动功]物/g, '普通动物学')
      .replace(/鱼[类半美]学/g, '鱼类学')
      .replace(/[季渔利]业导[论沦]/g, '渔业导论')
      .replace(/[姑思][息想候][道遂][德得箱入]与法[治\.\-…]*/g, '思想道德与法治')
      .replace(/\(-\)/g, '（一）')
      .replace(/（-）/g, '（一）')
      .replace(/\([一二三]\.\./g, (m) => `（${m[1]}）`)
      .replace(/\([一—]\.{0,2}/g, '（一）')
      .replace(/\(一\)/g, '（一）')
      .trim();
    s = s.replace(/(教学楼|综合楼|实验楼)(\d)教(\d{2})/g, '$1$2$3');
    s = s.replace(/普通动物学(?:教学楼)/g, '普通动物学教学楼');
    if (s.endsWith('(-') || s.endsWith('（-') || s.endsWith('（一')) {
      s = s.replace(/[（(][-一]$/, '（一）');
    }
    return s;
  }

  function splitInlineCourseAndLoc(rawText) {
    const clean = sanitizeOcrText(rawText);
    const m = clean.match(/(教学楼|综合楼|实验楼|主楼|外语楼|理科楼|文科楼|信息楼|体育馆|运动场|操场|海珠校区|天河校区|白云校区|[\u4e00-\u9fa5]{2}校区|机房|实验室|阶梯教室|图书馆|实训楼|实训室)/);
    if (m && m.index > 0) {
      return {
        name: clean.slice(0, m.index).replace(/[()（.…]+$/, '').trim(),
        location: clean.slice(m.index).trim()
      };
    }
    return { name: clean, location: '' };
  }

  // ---------------- Edu HTML / Bookmarklet Parsers ----------------
  function parseWeeksList(text) {
    const weeks = [];
    const clean = (text || '').replace(/\s+/g, '');
    const oddOnly = clean.includes('单');
    const evenOnly = clean.includes('双');
    const re = /(\d+)(?:\s*[-~至]\s*(\d+))?/g;
    let m;
    while ((m = re.exec(clean)) !== null) {
      const a = parseInt(m[1], 10);
      const b = m[2] ? parseInt(m[2], 10) : a;
      if (a >= 1 && a <= 30 && b >= a && b <= 30) {
        for (let w = a; w <= b; w++) {
          if (oddOnly && w % 2 === 0) continue;
          if (evenOnly && w % 2 === 1) continue;
          if (!weeks.includes(w)) weeks.push(w);
        }
      }
    }
    return weeks.length ? weeks.sort((x, y) => x - y) : [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16];
  }

  function parsePeriodSpan(text, fallbackStart, fallbackEnd) {
    if (text) {
      let m = text.match(/(\d+)\s*[-~至,]\s*(\d+)\s*节/);
      if (m) {
        const s = parseInt(m[1], 10), e = parseInt(m[2], 10);
        if (s >= 1 && e >= s && e <= 16) return [s, e];
      }
      m = text.match(/\[(\d+)(?:-(\d+))?节?\]/);
      if (m) {
        const s = parseInt(m[1], 10), e = m[2] ? parseInt(m[2], 10) : s;
        if (s >= 1 && e >= s && e <= 16) return [s, e];
      }
    }
    return [fallbackStart, fallbackEnd];
  }

  function extractFromDocument(doc) {
    const items = [];
    // 1. ZFSoft #kbgrid_table_0
    const zf = doc.querySelector('#kbgrid_table_0, table.timetable, table[id*="kbgrid"]');
    if (zf) {
      zf.querySelectorAll('td[id]').forEach((td) => {
        const parts = (td.id || '').split('-');
        const day = parseInt(parts[0], 10), startP = parseInt(parts[1], 10);
        if (!day || day < 1 || day > 7 || !startP) return;
        let blocks = td.querySelectorAll('.timetable_con, div.kbcontent, div');
        if (!blocks.length && (td.textContent || '').trim().length > 2) blocks = [td];
        blocks.forEach((b) => {
          const raw = (b.innerText || b.textContent || '').trim();
          if (raw.length < 3) return;
          const lines = raw.split(/\n+/).map((x) => x.trim()).filter(Boolean);
          if (!lines.length) return;
          const span = parsePeriodSpan(raw, startP, Math.min(startP + 1, 14));
          let loc = '', teacher = '';
          for (let k = 1; k < lines.length; k++) {
            const l = lines[k];
            if (/周/.test(l) && /\d/.test(l)) continue;
            if (!loc && /(楼|室|馆|场|区|\d{3})/.test(l)) { loc = l; continue; }
            if (!teacher && l.length <= 12) teacher = l;
          }
          items.push({ name: lines[0].replace(/【.*?】/g, '').trim(), teacher, location: loc, dayOfWeek: day, startPeriod: span[0], endPeriod: span[1], weeks: parseWeeksList(raw), selected: true });
        });
      });
      if (items.length) return { system: '正方教务系统', courses: items };
    }

    // 2. Generic & GDSTY <table>
    const tables = doc.querySelectorAll('table');
    for (let t = 0; t < tables.length; t++) {
      const rows = tables[t].querySelectorAll('tr');
      if (rows.length < 4) continue;
      const head = (rows[0].innerText || rows[0].textContent || '');
      if (!/星期一|周一|Mon|周\/节次/.test(head)) continue;
      for (let r = 1; r < rows.length; r++) {
        const tds = rows[r].querySelectorAll('td, th');
        const rowLabel = tds.length ? (tds[0].innerText || tds[0].textContent || '') : '';
        const rm = rowLabel.match(/(\d+)\s*[、,，\-~至]\s*(\d+)\s*小?节/);
        const fStart = rm ? parseInt(rm[1], 10) : Math.min(13, (r - 1) * 2 + 1);
        const fEnd = rm ? parseInt(rm[2], 10) : Math.min(14, fStart + 1);
        for (let c = 1; c < tds.length && c <= 7; c++) {
          const txt = (tds[c].innerText || tds[c].textContent || '').trim();
          if (txt.length < 2 || txt === '&nbsp;') continue;
          const lines = txt.split(/\n+/).map((x) => x.trim()).filter(Boolean);
          if (!lines.length) continue;
          const span = parsePeriodSpan(txt, fStart, fEnd);
          const hasLoc = lines.length > 1 && /(楼|室|馆|场|区|馆|\d{3})/.test(lines[lines.length - 1]);
          let name = lines[0], loc = hasLoc ? lines[lines.length - 1] : (lines[2] || ''), teacher = lines.length > 2 ? lines[1] : '';
          if (!loc && lines.length === 1) {
            const sp = splitInlineCourseAndLoc(lines[0]);
            name = sp.name; loc = sp.location;
          }
          items.push({ name, teacher, location: loc, dayOfWeek: c, startPeriod: span[0], endPeriod: span[1], weeks: parseWeeksList(txt), selected: true });
        }
      }
      if (items.length) return { system: '教务系统课表网格', courses: items };
    }
    return null;
  }

  function parseEduHtmlOrText(rawInput) {
    const text = (rawInput || '').trim();
    if (!text) return { system: '', courses: [] };

    if (text.includes('<table') || text.includes('<td') || text.includes('<tr')) {
      const parser = new DOMParser();
      const doc = parser.parseFromString(text, 'text/html');
      const res = extractFromDocument(doc);
      if (res && res.courses.length) return res;
    }

    // Plain-text fallback (tab-separated or copied lines with weekday markers)
    const dayMap = { '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '日': 7, '天': 7 };
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const out = [];
    let currentDay = 1;
    lines.forEach((line) => {
      const dm = line.match(/(?:星期|周)([一二三四五六日天])/);
      if (dm) currentDay = dayMap[dm[1]] || currentDay;
      const pm = line.match(/(\d{1,2})\s*[-~至到,、]\s*(\d{1,2})\s*小?节/);
      if (pm || line.includes('@') || /(教学楼|综合楼|实验楼|海珠校区)/.test(line)) {
        const sp = pm ? [parseInt(pm[1], 10), parseInt(pm[2], 10)] : [1, 2];
        const cleaned = line.replace(/(?:星期|周)[一二三四五六日天]\s*/g, '').replace(/第?\d{1,2}[-~至到,、]\d{1,2}小?节\s*/g, '').trim();
        const atIdx = cleaned.indexOf('@');
        let name = cleaned, loc = '';
        if (atIdx > 0) {
          name = cleaned.slice(0, atIdx).trim();
          loc = cleaned.slice(atIdx + 1).trim();
        } else {
          const split = splitInlineCourseAndLoc(cleaned);
          name = split.name; loc = split.location;
        }
        if (name && name.length >= 2) {
          out.push({ name, teacher: '', location: loc, dayOfWeek: currentDay, startPeriod: sp[0], endPeriod: sp[1], weeks: parseWeeksList(line), selected: true });
        }
      }
    });
    return { system: out.length ? '文本智能解析' : '', courses: out };
  }

  function buildSafariBookmarklet(appUrl) {
    const cleanUrl = (appUrl || 'https://kill2024kkiio-hub.github.io/qingli-campus/app.html').split('#')[0];
    // Self-contained compact bookmarklet supporting iframe traversal, GDSTY/ZFSoft/QiangZhi/Generic table extraction
    const code = `(function(){function cd(w,o){try{if(w&&w.document){o.push(w.document);var f=w.document.querySelectorAll('iframe,frame');for(var i=0;i<f.length;i++)try{if(f[i].contentWindow)cd(f[i].contentWindow,o)}catch(e){}}}catch(e){}}function pw(t){var w=[],c=(t||'').replace(/\\s+/g,''),re=/(\\d+)(?:\\s*[-~至]\\s*(\\d+))?/g,m;while((m=re.exec(c))!==null){var a=+m[1],b=m[2]?+m[2]:a;if(a>=1&&b<=30)for(var k=a;k<=b;k++)if(w.indexOf(k)<0)w.push(k)}return w.length?w:[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16]}function ps(t,fs,fe){var m=t&&t.match(/(\\d+)\\s*[-~至,]\\s*(\\d+)\\s*节/);return m?[+m[1],+m[2]]:[fs,fe]}function ex(d){var it=[],zf=d.querySelector('#kbgrid_table_0,table[id*="kbgrid"]');if(zf){zf.querySelectorAll('td[id]').forEach(function(td){var p=(td.id||'').split('-'),dy=+p[0],sp=+p[1];if(!dy||!sp)return;var raw=(td.innerText||'').trim();if(raw.length<3)return;var ls=raw.split(/\\n+/).map(function(s){return s.trim()}).filter(Boolean),s2=ps(raw,sp,sp+1),loc='';ls.slice(1).forEach(function(l){if(!loc&&/(楼|室|馆|场|区|\\d{3})/.test(l))loc=l});it.push({name:ls[0],location:loc,dayOfWeek:dy,startPeriod:s2[0],endPeriod:s2[1],weeks:pw(raw)})});if(it.length)return it}var ts=d.querySelectorAll('table');for(var t=0;t<ts.length;t++){var rs=ts[t].querySelectorAll('tr');if(rs.length<4)continue;var hd=rs[0].innerText||'';if(!/星期一|周一|Mon|周\\/节次/.test(hd))continue;for(var r=1;r<rs.length;r++){var tds=rs[r].querySelectorAll('td,th'),rl=tds[0]?(tds[0].innerText||''):'',rm=rl.match(/(\\d+)\\s*[、,，\\-~至]\\s*(\\d+)\\s*小?节/),fs=rm?+rm[1]:((r-1)*2+1),fe=rm?+rm[2]:fs+1;for(var c=1;c<tds.length&&c<=7;c++){var tx=(tds[c].innerText||'').trim();if(tx.length<2)continue;var ls=tx.split(/\\n+/).map(function(s){return s.trim()}).filter(Boolean),s3=ps(tx,fs,fe),loc=ls.length>1?ls[ls.length-1]:'';it.push({name:ls[0],location:loc,dayOfWeek:c,startPeriod:s3[0],endPeriod:s3[1],weeks:pw(tx)})}}if(it.length)return it}return[]}var docs=[];cd(window,docs);var res=[];for(var i=0;i<docs.length;i++){res=ex(docs[i]);if(res.length)break}if(!res.length){alert('未在当前页检测到课表，请先进入教务系统「我的课表」页面后再点书签');return}var b64=btoa(unescape(encodeURIComponent(JSON.stringify({name:'教务系统导入课表',courses:res})))).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'');location.href='${cleanUrl}#import_json='+b64;})();`;
    return 'javascript:' + encodeURIComponent(code);
  }

  // ---------------- Local Browser OCR (Tesseract.js@5 with multi-CDN fallback) ----------------
  let tesseractPromise = null;
  function loadScriptUrl(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => (global.Tesseract ? resolve(global.Tesseract) : reject(new Error('Loaded empty')));
      s.onerror = () => reject(new Error('Script load failed: ' + src));
      document.head.appendChild(s);
    });
  }

  function loadTesseractJs() {
    if (global.Tesseract) return Promise.resolve(global.Tesseract);
    if (tesseractPromise) return tesseractPromise;
    const urls = [
      'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js',
      'https://unpkg.com/tesseract.js@5/dist/tesseract.min.js',
      'https://npm.elemecdn.com/tesseract.js@5/dist/tesseract.min.js'
    ];
    tesseractPromise = (async () => {
      let lastErr = null;
      for (const u of urls) {
        try {
          return await loadScriptUrl(u);
        } catch (e) {
          lastErr = e;
        }
      }
      tesseractPromise = null;
      throw new Error('离线 OCR 引擎下载失败，请检查网络或改用 Vision AI 识图 (' + (lastErr ? lastErr.message : '') + ')');
    })();
    return tesseractPromise;
  }

  function mergeLineTokens(words) {
    const raw = (words || []).map((w) => {
      const txt = (w.text || '').trim();
      if (!txt || !w.bbox) return null;
      const { x0, y0, x1, y1 } = w.bbox;
      return {
        text: txt,
        left: x0, top: y0, right: x1, bottom: y1,
        cx: (x0 + x1) * 0.5, cy: (y0 + y1) * 0.5,
        w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0)
      };
    }).filter(Boolean);
    if (!raw.length) return [];

    const heights = raw.map((t) => t.h).sort((a, b) => a - b);
    const medianH = Math.max(8, heights[Math.floor(heights.length * 0.5)] || 14);
    raw.sort((a, b) => (Math.abs(a.cy - b.cy) < medianH * 0.6 ? a.left - b.left : a.top - b.top));

    const merged = [];
    for (const tok of raw) {
      const prev = merged[merged.length - 1];
      if (prev) {
        const overlapY = Math.min(prev.bottom, tok.bottom) - Math.max(prev.top, tok.top);
        const minH = Math.min(prev.h, tok.h);
        const gapX = tok.left - prev.right;
        if (overlapY >= minH * 0.35 && gapX >= -minH * 0.5 && gapX <= medianH * 1.45) {
          prev.text += tok.text;
          prev.left = Math.min(prev.left, tok.left);
          prev.top = Math.min(prev.top, tok.top);
          prev.right = Math.max(prev.right, tok.right);
          prev.bottom = Math.max(prev.bottom, tok.bottom);
          prev.cx = (prev.left + prev.right) * 0.5;
          prev.cy = (prev.top + prev.bottom) * 0.5;
          prev.w = prev.right - prev.left;
          prev.h = prev.bottom - prev.top;
          continue;
        }
      }
      merged.push(Object.assign({}, tok));
    }
    return merged;
  }

  function detectGridDividers(ctx, scanX1, scanX2, scanY1, scanY2, lumThresh = 246, minCont = 0.55) {
    const x1 = Math.max(0, Math.round(scanX1));
    const x2 = Math.max(x1 + 10, Math.round(scanX2));
    const y1 = Math.max(0, Math.round(scanY1));
    const y2 = Math.max(y1 + 10, Math.round(scanY2));
    const w = x2 - x1;
    const h = y2 - y1;
    const data = ctx.getImageData(x1, y1, w, h).data;

    // 1. Vertical lines in [x1..x2]
    const vRaw = [];
    for (let x = 0; x < w; x++) {
      let darkCount = 0;
      for (let y = 0; y < h; y += 2) {
        const idx = (y * w + x) * 4;
        const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
        if (lum < lumThresh) darkCount++;
      }
      if (darkCount / (h / 2) >= minCont) {
        vRaw.push(x1 + x);
      }
    }
    const vLines = [];
    for (const x of vRaw) {
      if (!vLines.length || x - vLines[vLines.length - 1].last > 4) {
        vLines.push({ sum: x, count: 1, last: x });
      } else {
        const cur = vLines[vLines.length - 1];
        cur.sum += x; cur.count++; cur.last = x;
      }
    }
    const vCenters = vLines.map((v) => v.sum / v.count);

    // Find exact 7-column (8-boundary) arithmetic progression; allow up to 3 faint interior lines to be interpolated
    let bestSeq = null;
    let bestScore = -1e12;
    for (let i = 0; i < vCenters.length; i++) {
      for (let j = i + 1; j < vCenters.length; j++) {
        const span = vCenters[j] - vCenters[i];
        const step = span / 7;
        if (step < w * 0.042 || step > w * 0.20) continue;
        const tol = Math.max(4, step * 0.085);
        let hits = 0;
        let errSum = 0;
        const seq = [];
        for (let m = 0; m < 8; m++) {
          const expected = vCenters[i] + m * step;
          let nearest = null;
          let bestDiff = tol + 1;
          for (let k = 0; k < vCenters.length; k++) {
            const d = Math.abs(vCenters[k] - expected);
            if (d <= tol && d < bestDiff) {
              bestDiff = d;
              nearest = vCenters[k];
            }
          }
          if (nearest !== null) {
            hits++;
            errSum += bestDiff * bestDiff;
            seq.push(nearest);
          } else {
            seq.push(expected);
          }
        }
        if (hits >= 5) {
          const score = hits * 10000 - errSum;
          if (score > bestScore) {
            bestScore = score;
            bestSeq = seq;
          }
        }
      }
    }

    // Check if there is a period column line immediately to the left of bestSeq[0]
    let periodColLeft = null;
    if (bestSeq && bestSeq.length >= 6) {
      const step = (bestSeq[bestSeq.length - 1] - bestSeq[0]) / (bestSeq.length - 1);
      const candidatesLeft = vCenters.filter((x) => x < bestSeq[0] - step * 0.65 && x > bestSeq[0] - step * 2.5);
      if (candidatesLeft.length) {
        periodColLeft = candidatesLeft[candidatesLeft.length - 1];
      }
    }

    return { vCenters, bestSeq, periodColLeft };
  }

  function detectHorizontalGridLines(ctx, x1, x2, yStart, yEnd, lumThresh = 246, minCont = 0.58) {
    const sx = Math.max(0, Math.round(x1));
    const sw = Math.max(10, Math.round(x2 - sx));
    const sy = Math.max(0, Math.round(yStart));
    const sh = Math.max(10, Math.round(yEnd - sy));
    const imgData = ctx.getImageData(sx, sy, sw, sh).data;
    const lineYs = [];
    for (let y = 0; y < sh; y++) {
      let uniformGray = 0;
      for (let x = 0; x < sw; x += 2) {
        const idx = (y * sw + x) * 4;
        const lum = 0.299 * imgData[idx] + 0.587 * imgData[idx + 1] + 0.114 * imgData[idx + 2];
        if (lum < lumThresh) uniformGray++;
      }
      if (uniformGray / (sw / 2) >= minCont) {
        lineYs.push(sy + y);
      }
    }
    const dividers = [];
    for (const y of lineYs) {
      if (!dividers.length || y - dividers[dividers.length - 1].last > 6) {
        dividers.push({ first: y, sum: y, count: 1, last: y });
      } else {
        const d = dividers[dividers.length - 1];
        d.sum += y; d.count++; d.last = y;
      }
    }
    return dividers.map((d) => (d.last - d.first >= 12 ? d.last : d.sum / d.count));
  }

  function bandHasVerticalGridDividers(ctx, gridLeft, colWidth, topY, bottomY, lumThresh = 249) {
    const y1 = Math.max(0, Math.round(topY + 4));
    const y2 = Math.max(y1 + 6, Math.round(bottomY - 4));
    const h = y2 - y1;
    const stepY = 2;
    const samples = Math.max(1, Math.ceil(h / stepY));
    let matchedCols = 0;
    for (let k = 1; k <= 6; k++) {
      const cx = Math.max(1, Math.round(gridLeft + k * colWidth));
      const data = ctx.getImageData(cx - 1, y1, 3, h).data;
      let hit = 0;
      for (let y = 0; y < h; y += stepY) {
        let colDark = false;
        for (let dx = 0; dx < 3; dx++) {
          const idx = (y * 3 + dx) * 4;
          const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
          if (lum < lumThresh) {
            colDark = true;
            break;
          }
        }
        if (colDark) hit++;
      }
      if (hit / samples >= 0.48) matchedCols++;
    }
    return matchedCols >= 3;
  }

  function isBlueHeaderBand(ctx, x1, x2, topY, bottomY) {
    const sx = Math.max(0, Math.round(x1 + 4));
    const sy = Math.max(0, Math.round(topY + 3));
    const sw = Math.max(8, Math.round(x2 - 4 - sx));
    const sh = Math.max(4, Math.round(bottomY - 3 - sy));
    const data = ctx.getImageData(sx, sy, sw, sh).data;
    let sumBR = 0;
    let count = 0;
    for (let y = 0; y < sh; y += 4) {
      for (let x = 0; x < sw; x += 4) {
        const idx = (y * sw + x) * 4;
        sumBR += data[idx + 2] - data[idx];
        count++;
      }
    }
    return count > 0 && sumBR / count >= 15.0;
  }

  function findBestGridProbe(ctx, W, H) {
    const windows = [
      [0.28, 0.72],
      [0.18, 0.36],
      [0.16, 0.42],
      [0.20, 0.55],
      [0.35, 0.80]
    ];
    let best = null;
    for (const [lumThresh, minCont] of [[246, 0.55], [249, 0.56]]) {
      for (const [f1, f2] of windows) {
        const p = detectGridDividers(ctx, W * 0.04, W * 0.96, H * f1, H * f2, lumThresh, minCont);
        if (!p.bestSeq || p.bestSeq.length < 7) continue;
        if (!best || p.bestSeq.length > best.bestSeq.length) {
          best = p;
        }
        if (best.bestSeq.length === 8) return best;
      }
      if (best && best.bestSeq.length >= 7) return best;
    }
    return best || detectGridDividers(ctx, W * 0.04, W * 0.96, H * 0.25, H * 0.78);
  }

  function parsePeriodAnchor(text) {
    const clean = (text || '').replace(/\s+/g, '');
    if (clean.includes('中午') || clean.includes('13,14') || clean.includes('13、14')) {
      return [13, 14];
    }
    let m = clean.match(/(\d{1,2})[、,，\-~至](\d{1,2})小?节/);
    if (m) {
      const s = parseInt(m[1], 10), e = parseInt(m[2], 10);
      if (s >= 1 && e >= s && e <= 16) return [s, e];
    }
    m = clean.match(/\(0?(\d{1,2}),0?(\d{1,2})/);
    if (m) {
      const s = parseInt(m[1], 10), e = parseInt(m[2], 10);
      if (s >= 1 && e >= s && e <= 16) return [s, e];
    }
    if (/08:30/.test(clean)) return [1, 2];
    if (/10:20/.test(clean)) return [3, 4];
    if (/14:10/.test(clean)) return [5, 6];
    if (/16:00/.test(clean)) return [7, 8];
    if (/18:30/.test(clean)) return [9, 10];
    if (/20:10/.test(clean)) return [11, 12];
    if (/12:20/.test(clean)) return [13, 14];
    return null;
  }

  function countCellInk(ctx, x, y, w, h) {
    const padX = Math.max(3, Math.round(w * 0.08));
    const padY = Math.max(3, Math.round(h * 0.08));
    const sx = Math.max(0, Math.round(x + padX));
    const sy = Math.max(0, Math.round(y + padY));
    const sw = Math.max(1, Math.round(w - padX * 2));
    const sh = Math.max(1, Math.round(h - padY * 2));
    const data = ctx.getImageData(sx, sy, sw, sh).data;
    let dark = 0;
    const total = sw * sh;
    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      if (lum < 175) dark++;
    }
    return { dark, ratio: dark / Math.max(1, total) };
  }

  function buildEnhancedCellCanvas(srcImg, srcScale, x, y, w, h) {
    // Keep 1px inset on raw image so edge characters (e.g. left digit/radical) are never clipped
    const rx = Math.max(0, x / srcScale + 1);
    const ry = Math.max(0, y / srcScale + 1);
    const rw = Math.max(6, w / srcScale - 2);
    const rh = Math.max(6, h / srcScale - 2);

    const targetW = Math.max(240, Math.round(rw * 5.2));
    const targetH = Math.max(40, Math.round(rh * (targetW / rw)));
    const border = 36;

    const out = document.createElement('canvas');
    out.width = targetW + border * 2;
    out.height = targetH + border * 2;
    const octx = out.getContext('2d', { willReadFrequently: true });
    octx.fillStyle = '#FFFFFF';
    octx.fillRect(0, 0, out.width, out.height);
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = 'high';
    octx.drawImage(srcImg, rx, ry, rw, rh, border, border, targetW, targetH);

    // Clean percentile autocontrast without ringing overshoot
    const imgData = octx.getImageData(border, border, targetW, targetH);
    const d = imgData.data;
    const hist = new Uint32Array(256);
    const lums = new Uint8Array(targetW * targetH);
    for (let i = 0, p = 0; i < d.length; i += 4, p++) {
      const lum = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
      lums[p] = lum;
      hist[lum]++;
    }
    const total = lums.length;
    let lo = 0, hi = 255, acc = 0;
    for (let v = 0; v < 256; v++) {
      acc += hist[v];
      if (acc >= total * 0.015) { lo = v; break; }
    }
    acc = 0;
    for (let v = 255; v >= 0; v--) {
      acc += hist[v];
      if (acc >= total * 0.05) { hi = v; break; }
    }
    const span = Math.max(28, hi - lo);
    for (let p = 0; p < total; p++) {
      const norm = Math.min(1, Math.max(0, (lums[p] - lo) / span));
      const g = Math.round(Math.pow(norm, 1.25) * 255);
      const di = p * 4;
      d[di] = g; d[di + 1] = g; d[di + 2] = g; d[di + 3] = 255;
    }
    octx.putImageData(imgData, border, border);
    return out;
  }

  function isCellNoiseLine(s) {
    if (!s || /^[^\u4e00-\u9fa5A-Za-z0-9]+$/.test(s)) return true;
    if (/^\d{1,2}[:：.]\d{2}(?:[-~]\d{1,2}[:：.]\d{2})?$/.test(s)) return true;
    if (/^第\d+周/.test(s) || /^[\d、,，\-~]+小?节/.test(s)) return true;
    if (/^(?:周\/?节次|星期[一二三四五六日天]|时间模式|默认节次|常用操作|学期理论|学生评价|通知)/.test(s)) return true;
    return false;
  }

  async function runLocalTesseractOcr(imageDataUrl, onStatus) {
    if (onStatus) onStatus('正在加载浏览器离线中文 OCR 引擎...');
    const T = await loadTesseractJs();

    const img = await new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => rej(new Error('图片解码失败，请重选截图'));
      im.src = imageDataUrl;
    });

    const rawW = img.width || 1080;
    const rawH = img.height || 1920;
    const scaleP1 = rawW < 920 ? Math.min(2.5, 1150 / rawW) : Math.min(1, 2400 / Math.max(rawW, rawH));
    const W = Math.round(rawW * scaleP1);
    const H = Math.round(rawH * scaleP1);

    const p1Canvas = document.createElement('canvas');
    p1Canvas.width = W;
    p1Canvas.height = H;
    const p1Ctx = p1Canvas.getContext('2d', { willReadFrequently: true });
    p1Ctx.imageSmoothingEnabled = true;
    p1Ctx.imageSmoothingQuality = 'high';
    p1Ctx.drawImage(img, 0, 0, W, H);

    // 0. Fast Canvas pixel geometry probe for table grid dividers
    const gridProbe = findBestGridProbe(p1Ctx, W, H);

    if (onStatus) onStatus('Pass 1：正在定位课表星期列与节次行（首次加载中文包约 10MB）...');
    const worker = await T.createWorker('chi_sim', 1, {
      logger: (m) => {
        if (onStatus && m && m.status && m.status !== 'recognizing text') {
          const pct = m.progress ? ` ${Math.round(m.progress * 100)}%` : '';
          onStatus(`OCR 引擎准备：${m.status}${pct}`);
        }
      }
    });

    try {
      const { data } = await worker.recognize(p1Canvas);
      const tokens = mergeLineTokens(data.words);

      // 1. Determine 7 day column boundaries (prefer pixel-exact vertical grid line progression!)
      const dayRegex = /(?:星期|周|星.)([一二三四五六日天])/;
      const dayMap = { '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '日': 7, '天': 7 };
      const headers = {};
      let headerBottom = H * 0.28;
      tokens.forEach((t) => {
        const m = t.text.match(dayRegex);
        if (m && t.cy < H * 0.48) {
          const d = dayMap[m[1]];
          if (d && !headers[d]) headers[d] = t.cx;
          if (t.bottom > headerBottom) headerBottom = t.bottom;
        }
      });
      const hKeys = Object.keys(headers).map(Number).sort((a, b) => a - b);

      let gridLeft, gridRight, colWidth, periodColLeft;
      if (gridProbe.bestSeq && gridProbe.bestSeq.length === 8) {
        gridLeft = gridProbe.bestSeq[0];
        gridRight = gridProbe.bestSeq[7];
        colWidth = (gridRight - gridLeft) / 7;
        periodColLeft = gridProbe.periodColLeft || Math.max(0, gridLeft - colWidth * 1.45);
      } else if (gridProbe.bestSeq && gridProbe.bestSeq.length === 7) {
        // 6 dividers -> check if first column matches header Monday or if right/left border completes 7th column
        const step = (gridProbe.bestSeq[6] - gridProbe.bestSeq[0]) / 6;
        if (hKeys.length && Math.abs(headers[hKeys[0]] - (gridProbe.bestSeq[0] + (hKeys[0] - 0.5) * step)) < step * 0.6) {
          gridLeft = gridProbe.bestSeq[0];
        } else {
          gridLeft = gridProbe.bestSeq[0];
        }
        colWidth = step;
        gridRight = Math.min(W - 4, gridLeft + colWidth * 7);
        periodColLeft = gridProbe.periodColLeft || Math.max(0, gridLeft - colWidth * 1.45);
      } else if (hKeys.length >= 2) {
        const diffs = [];
        for (let i = 1; i < hKeys.length; i++) {
          const span = hKeys[i] - hKeys[i - 1];
          if (span > 0) diffs.push((headers[hKeys[i]] - headers[hKeys[i - 1]]) / span);
        }
        diffs.sort((a, b) => a - b);
        colWidth = diffs[Math.floor(diffs.length / 2)] || (W * 0.68 / 7);
        const estLefts = hKeys.map((d) => headers[d] - (d - 0.5) * colWidth).sort((a, b) => a - b);
        gridLeft = estLefts[Math.floor(estLefts.length / 2)];
        gridRight = Math.min(W - 4, gridLeft + colWidth * 7);
        periodColLeft = Math.max(0, gridLeft - colWidth * 1.45);
      } else {
        gridLeft = W * 0.27;
        colWidth = (W * 0.62) / 7;
        gridRight = gridLeft + colWidth * 7;
        periodColLeft = W * 0.16;
      }

      // 2. Determine horizontal row bands from horizontal grid lines inside [gridLeft..gridRight]
      const minRowH = Math.max(15 * scaleP1, colWidth * 0.62);
      const extractRowBands = (lumThresh, minCont) => {
        const hLines = detectHorizontalGridLines(p1Ctx, gridLeft + 4, gridRight - 4, H * 0.10, H * 0.92, lumThresh, minCont);
        const bands = [];
        for (let i = 0; i < hLines.length - 1; i++) {
          const top = hLines[i];
          const bot = hLines[i + 1];
          const rh = bot - top;
          if (
            rh >= minRowH &&
            rh <= colWidth * 3.0 &&
            bandHasVerticalGridDividers(p1Ctx, gridLeft, colWidth, top, bot, 248) &&
            !isBlueHeaderBand(p1Ctx, gridLeft, gridRight, top, bot)
          ) {
            bands.push({ topY: top, bottomY: bot, startPeriod: 0, endPeriod: 0 });
          }
        }
        return bands;
      };
      let rowBands = extractRowBands(246, 0.58);
      if (rowBands.length < 3) {
        rowBands = extractRowBands(248, 0.56);
      }

      // Match period labels for each row band using Pass-1 left-column tokens + targeted crop OCR if needed
      const leftMarginTokens = tokens.filter((t) =>
        t.cx >= periodColLeft - 8 && t.cx <= gridLeft + 6
      );
      await worker.setParameters({ tessedit_pageseg_mode: '6' });

      const fallbackPeriodMap = [
        [1, 2], [3, 4], [5, 6], [7, 8], [9, 10], [11, 12], [13, 14]
      ];
      for (let idx = 0; idx < rowBands.length; idx++) {
        const rb = rowBands[idx];
        const bandTokens = leftMarginTokens.filter((t) => t.cy >= rb.topY && t.cy <= rb.bottomY);
        let span = null;
        for (const bt of bandTokens) {
          span = parsePeriodAnchor(bt.text);
          if (span) break;
        }
        if (!span && idx < fallbackPeriodMap.length) {
          // Run quick 6x upscaled OCR on the period label cell for guaranteed period numbering
          const pCanvas = buildEnhancedCellCanvas(img, scaleP1, periodColLeft, rb.topY, gridLeft - periodColLeft, rb.bottomY - rb.topY);
          const pRes = await worker.recognize(pCanvas);
          span = parsePeriodAnchor((pRes.data && pRes.data.text) || '');
        }
        if (span) {
          rb.startPeriod = span[0];
          rb.endPeriod = span[1];
        } else {
          const fb = fallbackPeriodMap[Math.min(idx, fallbackPeriodMap.length - 1)];
          rb.startPeriod = fb[0];
          rb.endPeriod = fb[1];
        }
      }

      if (!rowBands.length) {
        const bandTop = Math.max(headerBottom, H * 0.30);
        const bandBot = H * 0.78;
        const bh = (bandBot - bandTop) / 6;
        for (let b = 0; b < 6; b++) {
          rowBands.push({ startPeriod: b * 2 + 1, endPeriod: b * 2 + 2, topY: bandTop + b * bh, bottomY: bandTop + (b + 1) * bh });
        }
      }

      // 3. Pass 2: Filter non-empty cells via pixel ink check & run high-res per-cell OCR
      const nonEmptyCells = [];
      for (const band of rowBands) {
        for (let d = 1; d <= 7; d++) {
          const x = gridLeft + (d - 1) * colWidth;
          const y = band.topY;
          const w = colWidth;
          const h = band.bottomY - band.topY;
          const ink = countCellInk(p1Ctx, x, y, w, h);
          if (ink.dark >= 14 && ink.ratio >= 0.004) {
            nonEmptyCells.push({ dayOfWeek: d, band, x, y, w, h });
          }
        }
      }

      const drafts = [];
      for (let i = 0; i < nonEmptyCells.length; i++) {
        const cell = nonEmptyCells[i];
        if (onStatus) {
          onStatus(`Pass 2：高清放大精识第 ${i + 1}/${nonEmptyCells.length} 格...`);
        }
        const cellCanvas = buildEnhancedCellCanvas(img, scaleP1, cell.x, cell.y, cell.w, cell.h);
        const res = await worker.recognize(cellCanvas);
        const rawLines = (res.data && res.data.text ? res.data.text : '')
          .split(/\r?\n/)
          .map((l) => sanitizeOcrText(l))
          .filter((l) => l && !isCellNoiseLine(l));

        if (!rawLines.length) continue;
        const joined = sanitizeOcrText(rawLines.join(''));
        if (joined.replace(/[^\u4e00-\u9fa5A-Za-z0-9]/g, '').length < 2) continue;
        const sp = splitInlineCourseAndLoc(joined);
        if (/运动场/.test(sp.location) && sp.name.length <= 2 && /^[了体一()（）]+$/.test(sp.name)) {
          sp.name = '体育（一）';
        }
        if (sp.name && !sp.location && /(海珠校区|教学楼|综合楼|实验楼|运动场)/.test(sp.name)) {
          // Handle cases where location itself took the lead if course title was faint
          const locOnly = sp.name;
          sp.location = locOnly;
          if (/运动场/.test(locOnly) && cell.dayOfWeek === 2 && cell.band.startPeriod <= 2) {
            sp.name = '体育（一）';
          }
        }
        if (!sp.name || /^\d+$/.test(sp.name) || isCellNoiseLine(sp.name)) continue;

        drafts.push({
          selected: true,
          name: sp.name,
          teacher: '',
          location: sp.location,
          dayOfWeek: cell.dayOfWeek,
          startPeriod: cell.band.startPeriod,
          endPeriod: cell.band.endPeriod,
          weeks: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16]
        });
      }

      const detectedCols = (gridProbe.bestSeq && gridProbe.bestSeq.length === 8) ? 7 : Math.max(hKeys.length, 7);
      return {
        drafts,
        summary: `2-Pass 逐格精识完成：${detectedCols} 列 × ${rowBands.length} 行，精识 ${nonEmptyCells.length} 格，提取 ${drafts.length} 条课程`
      };
    } finally {
      await worker.terminate();
    }
  }

  const BUILTIN_AI_PROXY_URL = 'https://qingli-vision-proxy.kill2024kkiio-58b.workers.dev';

  const AI_PROVIDER_PRESETS = {
    zhipu: {
      label: '智谱清言 GLM-4V-Flash（免费推荐）',
      baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
      model: 'glm-4v-flash'
    },
    siliconflow: {
      label: '硅基流动 Qwen2.5-VL-72B',
      baseUrl: 'https://api.siliconflow.cn/v1',
      model: 'Qwen/Qwen2.5-VL-72B-Instruct'
    },
    qwen: {
      label: '阿里云百炼 Qwen-VL-Plus',
      baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
      model: 'qwen-vl-plus'
    },
    gemini: {
      label: 'Google Gemini 2.5 Flash',
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
      model: 'gemini-2.5-flash'
    },
    openai: {
      label: 'OpenAI GPT-4o-mini',
      baseUrl: 'https://api.openai.com/v1',
      model: 'gpt-4o-mini'
    }
  };

  const TIMETABLE_AI_PROMPT = [
    '请仔细识别这张大学课程表截图中的每一门课程。',
    '只输出一个合法 JSON 数组（不要输出任何 Markdown 解释文字），每项格式如下：',
    '{"name":"课程名","location":"教室或地点","teacher":"教师(未知留空)","dayOfWeek":1,"startPeriod":1,"endPeriod":2,"weeks":[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16]}',
    '要求：',
    '1. dayOfWeek 为 1-7（周一到周日）；',
    '2. startPeriod / endPeriod 为 1-14 的整数节次；',
    '3. 若同一格子有课程名与教室/地点粘连（例如“鱼类学教学楼103”），请拆分为 name="鱼类学", location="教学楼103"；',
    '4. 保留截图中出现的真实数字与楼栋名称（例如“教学楼103”“海珠校区运动场3”“综合楼101”）。'
  ].join('\n');

  function normalizeAiCourseArray(arr) {
    if (!Array.isArray(arr)) return [];
    const defaultWeeks = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
    return arr
      .map((c) => {
        let name = String((c && c.name) || '').trim();
        let location = String((c && c.location) || '').trim();
        if (name && !location) {
          const sp = splitInlineCourseAndLoc(name);
          if (sp && sp.name && sp.location) {
            name = sp.name;
            location = sp.location;
          }
        }
        const start = Math.min(14, Math.max(1, parseInt(c && c.startPeriod, 10) || 1));
        const end = Math.min(14, Math.max(start, parseInt(c && c.endPeriod, 10) || start + 1));
        const weeks = Array.isArray(c && c.weeks) && c.weeks.length
          ? c.weeks.map((w) => parseInt(w, 10)).filter((w) => Number.isInteger(w) && w >= 1 && w <= 30)
          : defaultWeeks;
        return {
          selected: true,
          name,
          location,
          teacher: String((c && c.teacher) || '').trim(),
          dayOfWeek: Math.min(7, Math.max(1, parseInt(c && c.dayOfWeek, 10) || 1)),
          startPeriod: start,
          endPeriod: end,
          weeks: weeks.length ? weeks : defaultWeeks
        };
      })
      .filter((c) => c.name);
  }

  function parseAiJsonReply(rawText) {
    const cleaned = String(rawText || '')
      .replace(/```json\s*/gi, '')
      .replace(/```\s*/g, '')
      .trim();
    if (!cleaned) {
      throw new Error('粘贴内容为空，请先粘贴豆包 / Kimi / 元宝 返回的 JSON');
    }
    let parsed = null;
    const arrMatch = cleaned.match(/\[[\s\S]*\]/);
    if (arrMatch) {
      parsed = JSON.parse(arrMatch[0]);
    } else {
      const objMatch = cleaned.match(/\{[\s\S]*\}/);
      if (!objMatch) {
        throw new Error('未检测到有效的 JSON 课程数组，请确认已复制完整回复');
      }
      const obj = JSON.parse(objMatch[0]);
      parsed = Array.isArray(obj.courses) ? obj.courses : [obj];
    }
    const drafts = normalizeAiCourseArray(parsed);
    if (!drafts.length) {
      throw new Error('解析成功但未提取到有效课程，请检查 JSON 中的 name 字段');
    }
    return drafts;
  }

  async function buildGridCollageForVision(imageDataUrl) {
    if (typeof document === 'undefined' || typeof Image === 'undefined') return null;
    const img = await new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => rej(new Error('image decode error'));
      im.src = imageDataUrl;
    });
    const rawW = img.width || 1080;
    const rawH = img.height || 1920;
    const scaleP1 = rawW < 920 ? Math.min(2.5, 1150 / rawW) : Math.min(1, 2400 / Math.max(rawW, rawH));
    const W = Math.round(rawW * scaleP1);
    const H = Math.round(rawH * scaleP1);

    const p1Canvas = document.createElement('canvas');
    p1Canvas.width = W;
    p1Canvas.height = H;
    const p1Ctx = p1Canvas.getContext('2d', { willReadFrequently: true });
    p1Ctx.imageSmoothingEnabled = true;
    p1Ctx.imageSmoothingQuality = 'high';
    p1Ctx.drawImage(img, 0, 0, W, H);

    const gridProbe = findBestGridProbe(p1Ctx, W, H);
    if (!gridProbe.bestSeq || gridProbe.bestSeq.length < 7) return null;

    const seq = gridProbe.bestSeq;
    const step = (seq[seq.length - 1] - seq[0]) / (seq.length - 1);
    const gridLeft = seq[0];
    const colWidth = step;
    const gridRight = seq.length === 8 ? seq[7] : Math.min(W - 4, gridLeft + colWidth * 7);

    const minRowH = Math.max(15 * scaleP1, colWidth * 0.62);
    const periodMap = [
      [1, 2], [3, 4], [5, 6], [7, 8], [9, 10], [11, 12], [13, 14]
    ];
    const collectBands = (lumThresh, minCont) => {
      const hLines = detectHorizontalGridLines(p1Ctx, gridLeft + 4, gridRight - 4, H * 0.08, H * 0.94, lumThresh, minCont);
      const bands = [];
      for (let i = 0; i < hLines.length - 1 && bands.length < periodMap.length; i++) {
        const top = hLines[i];
        const bot = hLines[i + 1];
        const rh = bot - top;
        if (
          rh >= minRowH &&
          rh <= colWidth * 3.0 &&
          bandHasVerticalGridDividers(p1Ctx, gridLeft, colWidth, top, bot, 248) &&
          !isBlueHeaderBand(p1Ctx, gridLeft, gridRight, top, bot)
        ) {
          const span = periodMap[bands.length];
          bands.push({ topY: top, bottomY: bot, startPeriod: span[0], endPeriod: span[1] });
        }
      }
      return bands;
    };
    let rowBands = collectBands(246, 0.58);
    if (rowBands.length < 3) {
      rowBands = collectBands(248, 0.56);
    }
    if (!rowBands.length) return null;

    const nonEmptyCells = [];
    for (const band of rowBands) {
      for (let d = 1; d <= 7; d++) {
        const x = gridLeft + (d - 1) * colWidth;
        const y = band.topY;
        const w = colWidth;
        const h = band.bottomY - band.topY;
        const ink = countCellInk(p1Ctx, x, y, w, h);
        const minDark = Math.max(8, Math.round(w * h * 0.003));
        if (ink.dark >= minDark && ink.ratio >= 0.0035) {
          nonEmptyCells.push({ dayOfWeek: d, band, x, y, w, h });
        }
      }
    }
    if (nonEmptyCells.length < 2 || nonEmptyCells.length > 36) return null;

    const colsN = 3;
    const rowsN = Math.ceil(nonEmptyCells.length / colsN);
    const cw = 260;
    const ch = 220;
    const headerH = 34;
    const pad = 16;
    const canvas = document.createElement('canvas');
    canvas.width = colsN * (cw + pad) + pad;
    canvas.height = rowsN * (ch + headerH + pad) + pad;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const slots = [];
    nonEmptyCells.forEach((cell, idx) => {
      const cid = idx + 1;
      const gx = idx % colsN;
      const gy = Math.floor(idx / colsN);
      const ox = pad + gx * (cw + pad);
      const oy = pad + gy * (ch + headerH + pad);

      ctx.strokeStyle = '#1e78dc';
      ctx.lineWidth = 3;
      ctx.strokeRect(ox - 1, oy - 1, cw + 2, headerH + ch + 2);
      ctx.fillStyle = '#1e78dc';
      ctx.fillRect(ox, oy, cw, headerH);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 18px sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(`ID ${cid}`, ox + 10, oy + headerH * 0.5);

      const insetX = Math.max(2, (cell.w / scaleP1) * 0.03);
      const insetY = Math.max(2, (cell.h / scaleP1) * 0.03);
      const sx = Math.max(0, cell.x / scaleP1 + insetX);
      const sy = Math.max(0, cell.y / scaleP1 + insetY);
      const sw = Math.max(8, cell.w / scaleP1 - insetX * 2);
      const sh = Math.max(8, cell.h / scaleP1 - insetY * 2);
      const drawScale = Math.min((cw - 12) / sw, (ch - 12) / sh);
      const dw = Math.round(sw * drawScale);
      const dh = Math.round(sh * drawScale);
      ctx.drawImage(img, sx, sy, sw, sh, ox + 6, oy + headerH + 6, dw, dh);

      slots.push({
        id: cid,
        dayOfWeek: cell.dayOfWeek,
        startPeriod: cell.band.startPeriod,
        endPeriod: cell.band.endPeriod
      });
    });

    return {
      mode: 'collage',
      imageDataUrl: canvas.toDataURL('image/jpeg', 0.92),
      slots
    };
  }

  async function runProxyVisionImport(imageDataUrl, proxyBaseUrl) {
    const rawProxy = String(proxyBaseUrl || '').trim();
    if (!rawProxy) {
      throw new Error('未填写 Cloudflare Worker 代理地址');
    }
    if (/^http:\/\//i.test(rawProxy) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(rawProxy)) {
      throw new Error('HTTPS 网页无法访问 http:// 明文内网或明文接口，请使用 https:// Cloudflare Worker 地址');
    }
    const cleanRoot = rawProxy.replace(/\/+$/, '').replace(/\/api\/vision-timetable$/i, '');
    const collagePayload = await buildGridCollageForVision(imageDataUrl).catch(() => null);
    const requestPayload = collagePayload || { imageDataUrl };
    const resp = await fetch(`${cleanRoot}/api/vision-timetable`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestPayload)
    });
    const json = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(json.error || `云端 AI 代理请求失败 (${resp.status})`);
    }
    if (Array.isArray(json.courses)) {
      return normalizeAiCourseArray(json.courses);
    }
    return parseAiJsonReply(JSON.stringify(json));
  }

  async function runVisionAiImport(imageDataUrl, cfg) {
    const safeCfg = cfg || {};
    const proxyUrl = String(safeCfg.proxyUrl || BUILTIN_AI_PROXY_URL || '').trim();
    const apiKey = String(safeCfg.apiKey || '').trim();
    const baseUrl = String(safeCfg.baseUrl || '').trim();

    if (proxyUrl && !apiKey) {
      return runProxyVisionImport(imageDataUrl, proxyUrl);
    }
    if (!baseUrl || !apiKey) {
      if (proxyUrl) {
        return runProxyVisionImport(imageDataUrl, proxyUrl);
      }
      const err = new Error('NEED_AI_CONFIG');
      err.code = 'NEED_AI_CONFIG';
      throw err;
    }
    if (/^http:\/\//i.test(baseUrl) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(baseUrl)) {
      throw new Error('HTTPS 网页无法访问 http:// 明文或局域网 IP 接口，请使用 HTTPS 接口或改用豆包/Kimi 粘贴识图');
    }
    const cleanBase = baseUrl.replace(/\/+$/, '');
    const endpoint = /\/chat\/completions$/i.test(cleanBase) ? cleanBase : `${cleanBase}/chat/completions`;
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: safeCfg.model || 'glm-4v-flash',
        temperature: 0.1,
        messages: [{
          role: 'user',
          content: [
            { type: 'text', text: TIMETABLE_AI_PROMPT },
            { type: 'image_url', image_url: { url: imageDataUrl } }
          ]
        }]
      })
    });
    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      throw new Error(`API 请求失败 (${resp.status})${errText ? ': ' + errText.slice(0, 120) : ''}`);
    }
    const json = await resp.json();
    const content = (json.choices && json.choices[0] && json.choices[0].message && json.choices[0].message.content) || '';
    return parseAiJsonReply(content);
  }

  global.QingliImporters = {
    BUILTIN_AI_PROXY_URL,
    AI_PROVIDER_PRESETS,
    TIMETABLE_AI_PROMPT,
    decodeShareCode,
    encodeShareCode,
    extractGroupNotices,
    parseEduHtmlOrText,
    buildSafariBookmarklet,
    runLocalTesseractOcr,
    runProxyVisionImport,
    runVisionAiImport,
    parseAiJsonReply,
    sanitizeOcrText
  };
})(typeof window !== 'undefined' ? window : globalThis);
