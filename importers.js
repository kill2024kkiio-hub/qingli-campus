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
      .replace(/[|｜│┃┆丨]+/g, '')
      .replace(/\s+/g, '')
      .replace(/[教敦数救牧敢枚][学字][楼搂機樓栋校模检桃株]/g, '教学楼')
      .replace(/[综给绘台][合台][楼搂機樓栋校模]/g, '综合楼')
      .replace(/[实买][验脸检][楼搂機樓栋校模]/g, '实验楼')
      .replace(/教教学楼/g, '教学楼')
      .replace(/台楼1综/g, '综合楼1')
      .replace(/美音教育/g, '美育教育')
      .replace(/\(-\)/g, '（一）')
      .replace(/（-）/g, '（一）')
      .replace(/\(一\)/g, '（一）')
      .trim();
    s = s.replace(/(教学楼|综合楼|实验楼)(\d)教(\d{2})/g, '$1$2$3');
    if (s.endsWith('(-') || s.endsWith('（-')) {
      s = s.slice(0, -2) + '（一）';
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

  async function runLocalTesseractOcr(imageDataUrl, onStatus) {
    if (onStatus) onStatus('正在加载浏览器离线中文 OCR 引擎...');
    const T = await loadTesseractJs();
    if (onStatus) onStatus('正在识别课表文字与网格坐标（首次需缓存中文模型，请稍候）...');
    const worker = await T.createWorker('chi_sim+eng', 1, {
      logger: (m) => {
        if (onStatus && m && m.status) {
          const pct = m.progress ? ` ${Math.round(m.progress * 100)}%` : '';
          onStatus(`OCR 识别：${m.status}${pct}`);
        }
      }
    });
    try {
      const { data } = await worker.recognize(imageDataUrl);
      const img = await new Promise((res) => {
        const im = new Image();
        im.onload = () => res(im);
        im.src = imageDataUrl;
      });
      const W = img.width || 1080;
      const H = img.height || 1920;

      // Extract word tokens
      const tokens = [];
      (data.words || []).forEach((w) => {
        const txt = (w.text || '').trim();
        if (!txt || !w.bbox) return;
        const { x0, y0, x1, y1 } = w.bbox;
        tokens.push({ text: txt, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, left: x0, top: y0, right: x1, bottom: y1 });
      });

      // Detect weekday headers
      const dayRegex = /(?:星期|周)([一二三四五六日天])/;
      const dayMap = { '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '日': 7, '天': 7 };
      const headers = {};
      let headerBottom = H * 0.25;
      tokens.forEach((t) => {
        const m = t.text.match(dayRegex);
        if (m && t.cy < H * 0.45) {
          headers[dayMap[m[1]]] = t.cx;
          if (t.bottom > headerBottom) headerBottom = t.bottom;
        }
      });

      let gridLeft = W * 0.14;
      let colWidth = (W * 0.84) / 7;
      const hKeys = Object.keys(headers).map(Number).sort((a, b) => a - b);
      if (hKeys.length >= 3) {
        const diffs = [];
        for (let i = 1; i < hKeys.length; i++) {
          const span = hKeys[i] - hKeys[i - 1];
          if (span > 0) diffs.push((headers[hKeys[i]] - headers[hKeys[i - 1]]) / span);
        }
        if (diffs.length) colWidth = diffs.reduce((a, b) => a + b, 0) / diffs.length;
        gridLeft = headers[hKeys[0]] - (hKeys[0] - 0.5) * colWidth;
      }

      const gridTop = headerBottom;
      const gridHeight = Math.max(H * 0.45, H * 0.78 - gridTop);
      const bandCount = 6; // 1-2, 3-4, 5-6, 7-8, 9-10, 11-12
      const bandH = gridHeight / bandCount;

      const cells = {};
      tokens.forEach((t) => {
        if (t.cy <= gridTop || t.cy >= gridTop + gridHeight) return;
        const dayIdx = Math.floor((t.cx - gridLeft) / colWidth) + 1;
        if (dayIdx < 1 || dayIdx > 7) return;
        const bandIdx = Math.min(bandCount - 1, Math.max(0, Math.floor((t.cy - gridTop) / bandH)));
        const key = `${dayIdx}_${bandIdx}`;
        if (!cells[key]) cells[key] = [];
        cells[key].push(t);
      });

      const drafts = [];
      Object.keys(cells).forEach((key) => {
        const [dStr, bStr] = key.split('_');
        const dayOfWeek = parseInt(dStr, 10);
        const bandIdx = parseInt(bStr, 10);
        const cellTokens = cells[key].sort((a, b) => (Math.abs(a.cy - b.cy) < 18 ? a.left - b.left : a.cy - b.cy));
        const joined = cellTokens.map((t) => t.text).join('');
        if (joined.replace(/[^\u4e00-\u9fa5A-Za-z0-9]/g, '').length < 2) return;
        const sp = splitInlineCourseAndLoc(joined);
        if (!sp.name || /^\d+$/.test(sp.name)) return;
        const startPeriod = bandIdx * 2 + 1;
        drafts.push({
          selected: true,
          name: sp.name,
          teacher: '',
          location: sp.location,
          dayOfWeek,
          startPeriod,
          endPeriod: startPeriod + 1,
          weeks: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16]
        });
      });

      return {
        drafts,
        summary: `检测到 ${hKeys.length} 个星期列头 · 提取 ${drafts.length} 条课程`
      };
    } finally {
      await worker.terminate();
    }
  }

  async function runVisionAiImport(imageDataUrl, cfg) {
    if (!cfg || !cfg.baseUrl || !cfg.apiKey) {
      throw new Error('请先填写 HTTPS API Base URL 与 API Key');
    }
    const cleanBase = cfg.baseUrl.replace(/\/+$/, '');
    const prompt = '请识别这张大学课程表图片中的每一门课程，只返回 JSON 数组（不要 Markdown），每项字段：{"name":"课程名","location":"教室","teacher":"老师","dayOfWeek":1,"startPeriod":1,"endPeriod":2,"weeks":[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16]}。';
    const resp = await fetch(`${cleanBase}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${cfg.apiKey}`
      },
      body: JSON.stringify({
        model: cfg.model || 'gpt-4o-mini',
        temperature: 0.1,
        messages: [{
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            { type: 'image_url', image_url: { url: imageDataUrl } }
          ]
        }]
      })
    });
    if (!resp.ok) throw new Error(`API 请求失败 (${resp.status})`);
    const json = await resp.json();
    const content = (json.choices && json.choices[0] && json.choices[0].message && json.choices[0].message.content) || '';
    const match = content.match(/\[[\s\S]*\]/);
    if (!match) throw new Error('模型未返回有效 JSON 数组');
    const arr = JSON.parse(match[0]);
    return arr.map((c) => ({
      selected: true,
      name: String(c.name || '').trim(),
      location: String(c.location || '').trim(),
      teacher: String(c.teacher || '').trim(),
      dayOfWeek: Math.min(7, Math.max(1, parseInt(c.dayOfWeek, 10) || 1)),
      startPeriod: Math.min(14, Math.max(1, parseInt(c.startPeriod, 10) || 1)),
      endPeriod: Math.min(14, Math.max(1, parseInt(c.endPeriod, 10) || 2)),
      weeks: Array.isArray(c.weeks) && c.weeks.length ? c.weeks : [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16]
    })).filter((c) => c.name);
  }

  global.QingliImporters = {
    decodeShareCode,
    encodeShareCode,
    extractGroupNotices,
    parseEduHtmlOrText,
    buildSafariBookmarklet,
    runLocalTesseractOcr,
    runVisionAiImport,
    sanitizeOcrText
  };
})(window);
