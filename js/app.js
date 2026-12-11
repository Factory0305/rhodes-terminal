/* =========================================================
   RHODES ISLAND TERMINAL — app
   정적 사이트 전용. 서버/DB 없음.
   '매일 같은 결과'는 날짜를 시드로 한 의사난수로 만듭니다.
   ========================================================= */
(() => {
'use strict';
const CFG = Object.assign({
  SITE_TITLE: '로도스 아일랜드', SITE_SUB: 'RHODES ISLAND', YEAR: 1102,
  TIMEZONE: 'Asia/Seoul', OPERATOR_SHEET_URL: '', WHITEBOARD_SHEET_URL: '',
  SEED_SALT: 'rhodes', BIRTHDAY_ASSISTANT: false, TTS_FALLBACK: false,
  WHITEBOARD_COUNT: 12, SHOW_SPLASH: true, DATA_SHEET_ID: '',
  SHEET_TABS: {}, WB_FORM_ACTION: '', WB_FORM_ENTRIES: {}, WB_MAX_LENGTH: 60, WB_DAILY_LIMIT: 10, WB_BOARD_MAX: 40, SHEET_TIMEZONE: '',
}, window.RI_CONFIG || {});
const TABS = Object.assign({ operators: '오퍼레이터', whiteboard: '화이트보드', whiteboardResponses: '설문지 응답 시트1',
  cafeteria: '식당', events: '사건조우', ship: '함선지도', bgm: 'BGM', weather: '날씨', news: '뉴스', shop: '상점',
  fortune: '운세', slot: '슬롯', merge: '합성', dock: '정박지' }, CFG.SHEET_TABS || {});

const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2, '0');
const PLACEHOLDER = 'assets/silhouette.svg';
/* LMD 아이콘 (이 사이트용 오리지널 도안) */
const LMD_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="lmdg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4fb4ff"/><stop offset="1" stop-color="#1d58c4"/></linearGradient></defs><rect x="1.5" y="1.5" width="21" height="21" rx="5" fill="url(#lmdg)"/><rect x="3.6" y="3.6" width="16.8" height="16.8" rx="3.4" fill="none" stroke="#fff" stroke-width="1" opacity=".55"/><path d="M9 6.5v9.5h7" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="square"/><path d="M6.8 12.2l5.2-2.2" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg>';
const LMD = `<span class="lmd">${LMD_ICON}</span>`;
const DOW_EN = ['SUN','MON','TUE','WED','THU','FRI','SAT'];
const DOW_KO = ['일','월','화','수','목','금','토'];

/* ---------------- seeded random ---------------- */
function hash32(str){
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++){
    const c = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h1 ^ h2) >>> 0;
}
function rng(seed){
  let a = hash32(CFG.SEED_SALT + '|' + seed);
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (arr, r) => arr[Math.floor(r() * arr.length)];
function shuffle(arr, r){ const a = arr.slice(); for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/* ---------------- date (fixed timezone) ---------------- */
function nowTZ(){
  const f = new Intl.DateTimeFormat('en-US', { timeZone: CFG.TIMEZONE, year:'numeric', month:'2-digit', day:'2-digit',
    hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23' });
  const o = {}; f.formatToParts(new Date()).forEach(p => o[p.type] = p.value);
  const y = +o.year, m = +o.month, d = +o.day;
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return { y, m, d, dow, hh: o.hour, mi: o.minute, ss: o.second, key: `${y}-${pad(m)}-${pad(d)}` };
}
const keyOf = (y, m, d) => { const t = new Date(Date.UTC(y, m - 1, d)); return `${t.getUTCFullYear()}-${pad(t.getUTCMonth()+1)}-${pad(t.getUTCDate())}`; };
const dowOf = (y, m, d) => new Date(Date.UTC(y, m - 1, d)).getUTCDay();
const dayOfYear = (y, m, d) => Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 0)) / 864e5);
const disp = (m, d) => `${CFG.YEAR}.${pad(m)}.${pad(d)}`;
let TODAY = nowTZ();

/* ---------------- Korean josa helper ---------------- */
function hasBatchim(word){
  const ch = String(word).trim().slice(-1);
  const code = ch.charCodeAt(0);
  if (code >= 0xAC00 && code <= 0xD7A3) return (code - 0xAC00) % 28 !== 0;
  if (/[0-9]/.test(ch)) return '013678'.includes(ch);
  if (/[a-z]/i.test(ch)) return /[lmnr]/i.test(ch);
  return false;
}
function josa(word, pair){
  const [a, b] = pair.split('/');
  if (pair === '으로/로'){ const last = String(word).slice(-1).charCodeAt(0); const jong = (last - 0xAC00) % 28; return word + (hasBatchim(word) && jong !== 8 ? '으로' : '로'); }
  // 받침 있을 때 쓰는 쪽을 자동 판별 (이/가, 은/는, 을/를, 과/와, 아/야 어느 순서로 써도 OK)
  const withB = ['이','은','을','과','아'].includes(a) ? a : b;
  const noB = withB === a ? b : a;
  return word + (hasBatchim(word) ? withB : noB);
}
function fillTpl(text, vars){
  return String(text).replace(/\{(\w+)(?::([^}]+))?\}/g, (m, k, j) => {
    if (!(k in vars)) return m;
    return j ? josa(vars[k], j) : vars[k];
  });
}

/* ---------------- CSV ---------------- */
function parseCSV(text){
  text = text.replace(/^﻿/, '');
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++){
    const c = text[i];
    if (q){
      if (c === '"'){ if (text[i+1] === '"'){ f += '"'; i++; } else q = false; }
      else f += c;
    } else if (c === '"') q = true;
    else if (c === ','){ row.push(f); f = ''; }
    else if (c === '\n'){ row.push(f); rows.push(row); row = []; f = ''; }
    else if (c !== '\r') f += c;
  }
  if (f !== '' || row.length){ row.push(f); rows.push(row); }
  if (!rows.length) return [];
  const head = rows.shift().map(h => h.trim());
  return rows.filter(r => r.some(x => x.trim()))
    .map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()])));
}
const col = (row, ...names) => { for (const n of names){ for (const k in row){ if (k.toLowerCase() === n.toLowerCase() && row[k]) return row[k]; } } return ''; };
const splitBar = s => String(s || '').split('|').map(x => x.trim()).filter(Boolean);

function parseBirthday(s){
  const m = String(s || '').match(/(\d{1,2})\D+(\d{1,2})/) || String(s || '').match(/^(\d{2})(\d{2})$/);
  if (!m) return null;
  const mo = +m[1], d = +m[2];
  return (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) ? { m: mo, d } : null;
}
const PALETTE = ['#ffcf1f','#23b4e6','#e0432c','#7bd16b','#b07cff','#ff8a3d','#3fd0c0','#ff6fa8'];

/* 직군 이름 정리 (한국 서버 표기 / 이전 표기 / 영문 모두 인식) */
const JOBS = [
  ['뱅가드', ['뱅가드', '선봉', 'vanguard']], ['가드', ['가드', '근위', 'guard']], ['디펜더', ['디펜더', '중장', 'defender']],
  ['스나이퍼', ['스나이퍼', '저격', 'sniper']], ['캐스터', ['캐스터', '술사', 'caster']], ['메딕', ['메딕', '의료', 'medic']],
  ['서포터', ['서포터', '보조', 'supporter']], ['스페셜리스트', ['스페셜리스트', '특수', 'specialist']],
];
function jobOf(v){
  const t = String(v || '').toLowerCase();
  for (const [name, keys] of JOBS) if (keys.some(k => t.includes(k))) return name;
  return '';
}
/* 여러 직군 (예: '캐스터 · 가드 · 메딕') → 적힌 순서대로 모두 */
function jobsOf(v){
  const t = String(v || '').toLowerCase(), found = [];
  for (const [name, keys] of JOBS){ const at = Math.min(...keys.map(k => { const i = t.indexOf(k); return i < 0 ? 1e9 : i; })); if (at < 1e9) found.push([at, name]); }
  return found.sort((a, b) => a[0] - b[0]).map(x => x[1]);
}
function normalizeOperators(rows){
  return rows.map((r, i) => {
    const name = col(r, '이름', 'name', '코드네임');
    if (!name) return null;
    return {
      name,
      en: col(r, '영문명', 'codename', 'en', 'english') || '',
      ...(() => {
        const raw = col(r, '소속', 'affiliation');
        const jc = col(r, '직군', 'class');
        let jobs = jobsOf(jc); if (!jobs.length) jobs = jc ? [jc.trim()] : jobsOf(raw);
        const job = jobs.join(' · ');
        let fac = col(r, '진영', 'faction');
        if (!fac && raw) fac = raw.split(/[·,\/|]/).map(x => x.trim()).filter(x => x && !jobOf(x)).join(' · ');
        return { job, jobs, faction: fac, cls: [job, fac].filter(Boolean).join(' · ') || raw };
      })(),
      bday: parseBirthday(col(r, '생일', 'birthday')),
      origin: col(r, '출신', '출신지', 'origin'),
      img: col(r, '전신이미지', '이미지', 'image', 'img'),
      voices: splitBar(col(r, '보이스', 'voice', 'voices')),
      lines: splitBar(col(r, '대사', 'lines', 'line')),
      color: col(r, '색상', 'color') || PALETTE[i % PALETTE.length],
      feet: (() => { const v = col(r, '발', '발위치', 'feet').match(/[\d.]+/g); return v && v.length >= 2 ? v.slice(0, 2).map(Number) : null; })(),
      face: (() => { const v = col(r, '얼굴', '얼굴위치', 'face').match(/[\d.]+/g); return v && v.length >= 2 ? v.map(Number) : null; })(),
      rarity: (() => { const v = col(r, '성급', '레어도', 'rarity', '등급'); const st = (v.match(/[★☆]/g) || []).length; const n = st || parseInt(v, 10); return n >= 1 && n <= 6 ? n : 0; })(),
    };
  }).filter(Boolean);
}

/* ---------------- data loading ---------------- */
async function getText(url, fresh){
  const sep = url.includes('?') ? '&' : '?';
  const bust = fresh ? Math.floor(Date.now() / 60000) : TODAY.key;
  const res = await fetch(url + sep + '_=' + bust, { cache: 'no-cache' });
  if (!res.ok) throw new Error(url + ' ' + res.status);
  return res.text();
}
async function getJSON(url, fallback){ try { return JSON.parse(await getText(url)); } catch (e){ console.warn(e); return fallback; } }
async function getCSV(primary, local){
  if (primary){ try { const r = parseCSV(await getText(primary)); if (r.length) return r; } catch (e){ console.warn('시트 로드 실패, 로컬 파일 사용', e); } }
  if (!local) return [];
  try { return parseCSV(await getText(local)); } catch (e){ console.warn(e); return []; }
}
const sheetURL = (tab, id = CFG.DATA_SHEET_ID) => id
  ? `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv&headers=1&sheet=${encodeURIComponent(tab)}`
  : '';
async function getSheet(tab, fresh, id){
  const url = sheetURL(tab, id);
  if (!url) return [];
  try { return parseCSV(await getText(url, fresh)); } catch (e){ console.warn('시트 탭 로드 실패:', tab, e); return []; }
}
/* 시트 행 → 앱 데이터 */
function rowsToEvents(rows){
  return rows.map((r, i) => {
    const choices = [];
    for (let k = 1; k <= 6; k++){
      const label = col(r, '선택지' + k), result = col(r, '결과' + k);
      if (label) choices.push({ label, result });
    }
    return { id: col(r, 'ID', 'id') || 'ev' + i, title: col(r, '제목', 'title'), en: col(r, '영문', 'en'), text: col(r, '본문', 'text'), choices };
  }).filter(e => e.title && e.choices.length);
}
function rowsToShip(rows){
  const hasGame = rows.length && Object.keys(rows[0]).some(k => /^(게임|game|미니게임)$/i.test(k));
  return rows.map(r => ({ id: col(r, 'ID', 'id'), name: col(r, '이름', 'name'), en: col(r, '영문', 'en'), desc: col(r, '설명', 'desc'),
    guide: col(r, '안내', 'guide'), game: hasGame ? col(r, '게임', 'game', '미니게임') : undefined,
    link: col(r, '링크', 'link'), x: +col(r, 'x'), y: +col(r, 'y'), w: +col(r, 'w'), h: +col(r, 'h') }))
    .filter(r => r.id && r.name && r.w > 0 && r.h > 0);
}
function rowsToCafe(rows){
  const g = (...k) => rows.map(r => col(r, ...k)).filter(Boolean);
  return { mains: g('메인', 'main'), soups: g('국', 'soup'), sides: g('반찬', 'side'), desserts: g('디저트', 'dessert'), notices: g('공지', 'notice') };
}
function tzParts(ms, tz){
  const o = {}; new Intl.DateTimeFormat('en-US', { timeZone: tz, year:'numeric', month:'2-digit', day:'2-digit',
    hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23' }).formatToParts(new Date(ms)).forEach(p => o[p.type] = p.value);
  return o;
}
/* 폼 타임스탬프(시트 시간대 기준) → 사이트 시간대 기준 날짜 키 */
function parseStamp(s){
  s = String(s || '');
  let y, mo, d, h = 0, mi = 0, se = 0;
  let m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m){ [y, mo, d] = [+m[3], +m[1], +m[2]]; }
  else if ((m = s.match(/^\s*(\d{4})\D+(\d{1,2})\D+(\d{1,2})/))){ [y, mo, d] = [+m[1], +m[2], +m[3]]; }
  else return '';
  const t = s.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (t){
    h = +t[1]; mi = +t[2]; se = +(t[3] || 0);
    const pm = /오후|PM/i.test(s), am = /오전|AM/i.test(s);
    if (pm && h < 12) h += 12;
    if (am && h === 12) h = 0;
  }
  const guess = Date.UTC(y, mo - 1, d, h, mi, se);
  const p = tzParts(guess, CFG.SHEET_TIMEZONE || CFG.TIMEZONE);
  const shown = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  const real = guess - (shown - guess);
  const q = tzParts(real, CFG.TIMEZONE);
  return `${q.year}-${q.month}-${q.day}`;
}
const DB = { ops: [], wb: [], events: [], cafe: {}, ship: [], weather: [], news: [], shop: [], dock: [] };
/* 시트에 탭이 없으면 구글이 첫 번째 탭을 대신 돌려주므로, 필요한 열이 있는지 확인하고 없으면 data/ 파일 사용 */
async function getTab(tab, mustHave, local){
  const rows = await getSheet(tab);
  const need = [].concat(mustHave);
  if (rows.length && need.every(k => k in rows[0]) && !('타임스탬프' in rows[0])) return rows;
  try { return parseCSV(await getText(local)); } catch (e){ return []; }
}
let ASSIST = null;

/* ---------------- daily picks ---------------- */
function birthdayOps(m, d){ return DB.ops.filter(o => o.bday && o.bday.m === m && o.bday.d === d); }
function rawAssistant(key){
  if (!DB.ops.length) return -1;
  return Math.floor(rng('assistant|' + key)() * DB.ops.length);
}
function assistantFor(y, m, d){
  if (!DB.ops.length) return null;
  const key = keyOf(y, m, d);
  if (CFG.BIRTHDAY_ASSISTANT){
    const b = birthdayOps(m, d);
    if (b.length) return pick(b, rng('bday|' + key));
  }
  let i = rawAssistant(key);
  // 이틀 연속 같은 사람 방지
  if (DB.ops.length > 1 && i === rawAssistant(keyOf(y, m, d - 1))) i = (i + 1) % DB.ops.length;
  return DB.ops[i];
}

/* ======================= HOME ======================= */
function tickClock(){
  const t = nowTZ();
  if (t.key !== TODAY.key){ TODAY = t; renderHome(); }
  $('#dateMain').textContent = disp(t.m, t.d);
  $('#dateWeek').textContent = DOW_EN[t.dow];
  $('#clock').textContent = `${t.hh}:${t.mi}:${t.ss}`;
}

/* 얼굴 기준 맞추기: 시트 '얼굴' 칸(x%, y%, 얼굴 폭%)을 기준으로 얼굴 크기·위치를 상자마다 똑같이 맞춤.
   ax, ay = 상자 안에서 얼굴 중심이 올 위치(0~1), fw = 얼굴 폭(상자 너비 대비), fh = 얼굴 폭(상자 높이 대비, 둘 중 작은 쪽 사용) */
const FACE_DEFAULT = (CFG.FACE_DEFAULT || [55, 20, 6]);
function faceHTML(o, cls, ax, ay, fw, fh){
  const f = o && o.face ? [o.face[0], o.face[1], o.face[2] || FACE_DEFAULT[2]] : FACE_DEFAULT;
  return `<img class="ff ${cls || ''}" src="${esc((o && o.img) || PLACEHOLDER)}" alt="" data-f="${f.join(',')}"${o && o.feet ? ` data-b="${o.feet.join(',')}"` : ''} data-a="${ax},${ay},${fw},${fh || 0}" onload="RI_FACE(this)" onerror="this.onerror=null;this.src='${PLACEHOLDER}'">`;
}
function faceFit(img){
  const box = img.parentElement; if (!box || !img.naturalWidth) return;
  const W = box.clientWidth, H = box.clientHeight; if (!W || !H) return;
  if (/silhouette\.svg$/.test(img.src)) { Object.assign(img.style, { position: 'absolute', left: '0', top: '0', width: '100%', height: '100%', objectFit: 'contain', objectPosition: '50% 100%', maxWidth: 'none' }); return; }
  const [fx, fy, fs] = img.dataset.f.split(',').map(Number), [ax, ay, fw, fh] = img.dataset.a.split(',').map(Number);
  if (img.classList.contains('body-fit')) return bodyFit(img, W, H, fx, fy, fs);
  const face = Math.min(fw * W, fh ? fh * H : Infinity);           // 얼굴 폭(px)
  const iw = face / (fs / 100), ih = iw * img.naturalHeight / img.naturalWidth;
  Object.assign(img.style, { position: 'absolute', width: iw + 'px', height: ih + 'px', maxWidth: 'none', objectFit: 'fill',
    left: (ax * W - fx / 100 * iw) + 'px', top: (ay * H - fy / 100 * ih) + 'px' });
  // 세로 가운데 맞춤: 크기는 얼굴 기준 그대로, 그림(투명 배경 제외)이 칸 세로 가운데에 오게
  if (img.classList.contains('v-center')) imgBBox(img.src).then(bb => {
    if (!bb || !img.isConnected) return;
    const top = bb.y0 * ih, h = (bb.y1 - bb.y0) * ih;
    if (h <= H * .96) img.style.top = ((H - h) / 2 - top) + 'px';
    else { const t = Math.min(H * .03 - top, Math.max(H * .97 - bb.y1 * ih, ay * H - fy / 100 * ih)); img.style.top = t + 'px'; }
  });
}
/* 전신 맞춤(개인실): 머리 크기는 모두 같게, 머리끝~발끝 몸 전체가 칸 가운데에 서도록.
   얼굴 폭 fs ≈ 눈~턱 거리 × 2.15 → 머리끝 ≈ 눈 - 1.5×(눈~턱). 발 위치는 시트 '발' 칸(없으면 그림에서 추정) */
function bodyFit(img, W, H, fx, fy, fs){
  const c = fs / 2.15;                                  // 눈~턱 거리(그림 대비 %)
  const K = H * .92 / 25;                               // 칸 안에서 눈~턱 거리(px) — 모두 같음 (키 큰 체형도 칸에 다 들어오게)
  const S = K / c, iw = S * 100, ih = iw * img.naturalHeight / img.naturalWidth;
  const place = (feetX, feetY) => {
    const head = fy - 1.5 * c, bodyH = (feetY - head) * S;
    const top = bodyH <= H * .96 ? (H - bodyH) / 2 - head * S : H * .02 - head * S;
    const cx = (fx + feetX) / 2;
    Object.assign(img.style, { position: 'absolute', width: iw + 'px', height: ih + 'px', maxWidth: 'none', objectFit: 'fill', left: (W / 2 - cx * S) + 'px', top: top + 'px' });
  };
  const b = (img.dataset.b || '').split(',').map(Number);
  if (b.length === 2 && b.every(n => n > 0)) return place(b[0], b[1]);
  place(fx, Math.min(99, fy + 21 * c));                 // 임시: 보통 체형으로 추정
  imgBBox(img.src).then(bb => { if (bb && img.isConnected) place(fx, Math.min(bb.y1 * 100, fy + 26 * c)); });
}
/* 그림에서 실제로 그려진 부분(투명하지 않은 영역)의 위·아래 비율. 이미지 서버가 허용할 때만 계산, 아니면 얼굴 기준 유지 */
const BBOX = {};
function imgBBox(src){
  if (BBOX[src]) return BBOX[src];
  return BBOX[src] = new Promise(res => {
    const im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = () => { try {
      const S = 200, c = document.createElement('canvas'); c.width = S; c.height = S;
      const x = c.getContext('2d'); x.drawImage(im, 0, 0, S, S);
      const d = x.getImageData(0, 0, S, S).data; let y0 = -1, y1 = -1;
      for (let y = 0; y < S; y++){ let n = 0; for (let k = 0; k < S; k++) if (d[(y * S + k) * 4 + 3] > 40) n++; if (n >= 2){ if (y0 < 0) y0 = y; y1 = y; } }
      res(y0 < 0 ? null : { y0: y0 / S, y1: (y1 + 1) / S });
    } catch (e){ res(null); } };
    im.onerror = () => res(null);
    im.src = src;
  });
}
window.RI_FACE = faceFit;
let faceT; window.addEventListener('resize', () => { clearTimeout(faceT); faceT = setTimeout(() => document.querySelectorAll('img.ff').forEach(faceFit), 120); });

/* 전신 이미지 맞추기: 이미지 안의 기준 영역(CROP, %)이 상자 안에 잘리지 않고 꽉 차게 들어오도록 크기·위치를 계산.
   영역 밖 부분(날개, 무기 등)은 공간이 있는 만큼 함께 보이고 화면 가장자리에서 자연스럽게 잘립니다. */
const CROP = Object.assign({ x0: 29, y0: 11, x1: 82, y1: 76.4 }, CFG.IMAGE_CROP || {});
const FITTED = new Set();
function fitImg(img, guard){
  const box = img.parentElement;
  const run = () => {
    const nw = img.naturalWidth, nh = img.naturalHeight, FW = box.clientWidth;
    let FH = box.clientHeight;
    // guard(대사창 등) 위쪽까지만 캐릭터 영역으로 사용 → UI에 가려지지 않게
    if (guard && guard.offsetParent){
      const gt = guard.getBoundingClientRect().top - box.getBoundingClientRect().top - 10;
      if (gt > FH * 0.45) FH = Math.min(FH, gt);
    }
    if (!nw || !FW) return;
    const c = /silhouette\.svg$/.test(img.src) ? { x0: 0, y0: 0, x1: 100, y1: 100 } : CROP;
    const RW = (c.x1 - c.x0) / 100 * nw, RH = (c.y1 - c.y0) / 100 * nh;
    const k = Math.min(FW / RW, FH / RH);
    Object.assign(img.style, {
      position: 'absolute', maxWidth: 'none', maxHeight: 'none',
      width: nw * k + 'px', height: nh * k + 'px',
      left: ((FW - RW * k) / 2 - c.x0 / 100 * nw * k) + 'px',
      top: ((FH - RH * k) - c.y0 / 100 * nh * k) + 'px',
    });
  };
  img.onload = () => { run(); img.dispatchEvent(new Event('fitted')); };
  FITTED.add(run);
  if (img.complete) run();
}
addEventListener('resize', () => FITTED.forEach(f => f()));
function setImg(img, src){
  img.onerror = () => { img.onerror = null; img.src = PLACEHOLDER; };
  img.src = src || PLACEHOLDER;
}

function renderHome(){
  const t = TODAY;
  const dcb = $('#dataCode'); if (dcb) dcb.onclick = openSaveCode;
  renderCalTile();
  const pk = pickupOp(), gg = lget(GACHA_KEY, null);
  $('#pickTag').innerHTML = pk ? `<em>PICK UP</em>${esc(pk.name)} <i>${stars(rarityOf(pk))}</i>` : '';
  const rs = $('#recruitStatus'); const gd = gg && gg.date === TODAY.key;
  rs.textContent = gd ? '오늘 모집 완료' : '오늘 10연차 가능'; rs.classList.toggle('done', !!gd);
  const ms = MISSION.state(); const md = MISSIONS.filter(m => (ms.prog[m.id] || 0) >= m.goal).length;
  $('#loungeSub').textContent = `임무 ${md}/${MISSIONS.length}`;
  const sd = shipDuties().length; $('#mapSub').textContent = sd ? `업무 ${DUTY.count()}/${sd}` : '';
  $('#pageDate').textContent = `${disp(t.m, t.d)} ${DOW_EN[t.dow]}`;

  ASSIST = assistantFor(t.y, t.m, t.d);
  const fig = $('#assistFigure');
  if (ASSIST){
    fig.classList.add('loading');
    const img = $('#assistImg');
    setImg(img, ASSIST.img);
    fitImg(img, $('#assistLine'));
    img.addEventListener('fitted', () => fig.classList.remove('loading'), { once: true });
    img.alt = ASSIST.name;
    $('#assistName').textContent = ASSIST.name;
    $('#assistClass').textContent = ASSIST.cls || 'OPERATOR';
    $('#assistBgText').textContent = (ASSIST.en || ASSIST.name).toUpperCase();
    $('#assistLineWho').textContent = (ASSIST.en || ASSIST.name).toUpperCase();
    showLine(greeting());
  } else {
    $('#assistName').textContent = '배정 없음';
    $('#assistLineText').textContent = '오퍼레이터 목록을 불러오지 못했습니다. README의 설정 방법을 확인해 주세요.';
  }

  // news banner
  const b = birthdayOps(t.m, t.d);
  const tag = $('#newsTag'), txt = $('#newsText');
  if (b.length){
    tag.textContent = 'HAPPY BIRTHDAY'; tag.classList.remove('plain');
    txt.textContent = `오늘은 ${b.map(o => o.name).join(', ')}의 생일입니다! 🎂`;
  } else {
    const nx = nextBirthday();
    tag.textContent = 'NOTICE'; tag.classList.add('plain');
    txt.textContent = nx ? `D-${nx.days} · ${pad(nx.op.bday.m)}.${pad(nx.op.bday.d)} ${nx.op.name}의 생일` : '함선 운항 정상. 특이사항 없음.';
  }

  updateEncounterStatus();
  const todayN = DB.wb.filter(n => n.day === TODAY.key).length;
  $('#wbSub').textContent = todayN ? `오늘의 새 낙서 ${todayN}건` : (DB.wb.length ? `낙서 ${Math.min(DB.wb.length, CFG.WHITEBOARD_COUNT)}건` : '');
}

const MON_EN = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
function renderCalTile(){
  const t = TODAY;
  $('#calMon').textContent = MON_EN[t.m - 1];
  $('#calYear').textContent = CFG.YEAR;
  $('#miniDay').textContent = pad(t.d);
  $('#calDow').textContent = DOW_KO[t.dow] + '요일';
  const start = t.d - t.dow;
  $('#calWeek').innerHTML = [...Array(7).keys()].map(i => {
    const k = keyOf(t.y, t.m, start + i), [, mm, dd] = k.split('-').map(Number);
    const bd = birthdayOps(mm, dd).length;
    return `<span class="${i === t.dow ? 'on' : ''} ${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}"><small>${DOW_EN[i][0]}</small>${dd}${bd ? '<em></em>' : ''}</span>`;
  }).join('');
  const b = birthdayOps(t.m, t.d), nx = nextBirthday();
  $('#calNote').innerHTML = b.length ? `🎂 오늘 · ${esc(b.map(o => o.name).join(', '))}` : nx ? `🎂 D-${nx.days} · ${esc(nx.op.name)}` : '';
}
function nextBirthday(){
  let best = null;
  const base = Date.UTC(TODAY.y, TODAY.m - 1, TODAY.d);
  for (const op of DB.ops){
    if (!op.bday) continue;
    let tgt = Date.UTC(TODAY.y, op.bday.m - 1, op.bday.d);
    if (tgt <= base) tgt = Date.UTC(TODAY.y + 1, op.bday.m - 1, op.bday.d);
    const days = Math.round((tgt - base) / 864e5);
    if (!best || days < best.days) best = { op, days };
  }
  return best;
}

/* ---- assistant voice ---- */
let lastLine = -1, typeTimer = null;
function greeting(){
  if (!ASSIST || !ASSIST.lines.length) return { text: '……', idx: -1 };
  return { text: ASSIST.lines[0], idx: 0 };
}
function showLine({ text }){
  const p = $('#assistLineText'), box = $('#assistLine');
  clearInterval(typeTimer);
  box.classList.remove('hide');
  p.textContent = '';
  const chars = [...text]; let i = 0;
  typeTimer = setInterval(() => { p.textContent += chars[i++] ?? ''; if (i >= chars.length) clearInterval(typeTimer); }, 34);
}
function playVoice(idx){
  const a = $('#voice');
  const src = ASSIST.voices[idx] || (ASSIST.voices.length && ASSIST.lines.length <= 1 ? ASSIST.voices[0] : '');
  try { a.pause(); speechSynthesis?.cancel(); } catch (e){}
  if (src){ a.src = src; a.currentTime = 0; BGM.duck(true); a.onended = a.onpause = () => BGM.duck(false); a.play().catch(() => BGM.duck(false)); return; }
  if (CFG.TTS_FALLBACK && 'speechSynthesis' in window && ASSIST.lines[idx]){
    const u = new SpeechSynthesisUtterance(ASSIST.lines[idx]); u.lang = 'ko-KR'; speechSynthesis.speak(u);
  }
}
function talk(first){
  if (!ASSIST) return;
  const fig = $('#assistFigure');
  fig.classList.remove('bump'); void fig.offsetWidth; fig.classList.add('bump');
  const n = ASSIST.lines.length;
  let idx = 0;
  if (!first && n > 1){ do { idx = Math.floor(Math.random() * n); } while (idx === lastLine); }
  lastLine = idx;
  MISSION.track('talk');
  showLine({ text: ASSIST.lines[idx] || '……' });
  playVoice(idx);
}

/* ======================= ROUTER ======================= */
const PAGES = {
  calendar:   { ko: '캘린더',     en: 'CALENDAR',   render: renderCalendar },
  whiteboard: { ko: '화이트보드', en: 'WHITEBOARD', render: renderWhiteboard },
  encounter:  { ko: '사건 조우',  en: 'ENCOUNTER',  render: renderEncounter },
  map:        { ko: '함선 지도',  en: 'SHIP MAP',   render: renderMap },
  cafeteria:  { ko: '구내 식당',  en: 'CAFETERIA',  render: renderCafe },
  room:       { ko: '개인실',     en: 'QUARTERS',   render: renderRooms },
  shop:       { ko: '상점',       en: 'STORE',      render: renderShop },
  lounge:     { ko: '휴게실',     en: 'LOUNGE',     render: renderLounge },
  recruit:    { ko: '헤드헌팅',   en: 'HEADHUNTING', render: renderRecruit },
};
function route(){
  const id = location.hash.replace(/^#\/?/, '').split('/')[0];
  const page = $('#page');
  const def = PAGES[id];
  if (!def){ page.hidden = true; $('#pageBody').innerHTML = ''; return; }
  $('#pageTitle').textContent = def.ko;
  $('#pageEn').textContent = def.en;
  page.hidden = false;
  page.style.animation = 'none'; void page.offsetWidth; page.style.animation = '';
  const body = $('#pageBody'); body.innerHTML = ''; body.scrollTop = 0;
  def.render(body, location.hash.replace(/^#\/?/, '').split('/')[1] || '');
}

/* ======================= CALENDAR ======================= */
let calY, calM;
function renderCalendar(body){
  if (calY == null){ calY = TODAY.y; calM = TODAY.m; }
  body.innerHTML = `
  <div class="cal-wrap">
    <div>
      <div class="cal-top">
        <div class="cal-ym"><small>${CFG.YEAR}</small>${pad(calM)}<small style="margin-left:10px">${['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'][calM-1]}</small></div>
        <div class="cal-nav">
          <button data-d="-1" aria-label="이전 달">◀</button>
          <button class="today-btn" data-d="0">TODAY</button>
          <button data-d="1" aria-label="다음 달">▶</button>
        </div>
      </div>
      <div class="cal-grid" id="calGrid"></div>
    </div>
    <aside class="panel dark">
      <div class="panel-h"><b>${calM}월의 생일</b><small>BIRTHDAYS</small></div>
      <div class="bday-list" id="bdayList"></div>
      <div style="margin-top:22px" class="panel-h"><b>다가오는 생일</b><small>UPCOMING</small></div>
      <div class="bday-list" id="bdayNext"></div>
    </aside>
  </div>`;
  body.querySelectorAll('.cal-nav button').forEach(b => b.onclick = () => {
    const d = +b.dataset.d;
    if (d === 0){ calY = TODAY.y; calM = TODAY.m; }
    else { calM += d; if (calM < 1){ calM = 12; calY--; } if (calM > 12){ calM = 1; calY++; } }
    renderCalendar(body);
  });

  const grid = $('#calGrid', body);
  DOW_EN.forEach(d => grid.insertAdjacentHTML('beforeend', `<div class="cal-dow">${d}</div>`));
  const first = dowOf(calY, calM, 1);
  const days = new Date(Date.UTC(calY, calM, 0)).getUTCDate();
  const prevDays = new Date(Date.UTC(calY, calM - 1, 0)).getUTCDate();
  const total = Math.ceil((first + days) / 7) * 7;
  for (let i = 0; i < total; i++){
    const dn = i - first + 1;
    const out = dn < 1 || dn > days;
    const shown = dn < 1 ? prevDays + dn : dn > days ? dn - days : dn;
    const dow = i % 7;
    const isToday = !out && calY === TODAY.y && calM === TODAY.m && dn === TODAY.d;
    const bs = out ? [] : birthdayOps(calM, dn);
    const cls = ['cal-cell', out && 'out', dow === 0 && 'sun', dow === 6 && 'sat', isToday && 'today', bs.length && 'has'].filter(Boolean).join(' ');
    grid.insertAdjacentHTML('beforeend', `<div class="${cls}"><span class="n">${shown}</span>${bs.map(o => `<span class="bday-chip" style="--chip:${esc(o.color)}">${esc(o.name)}</span>`).join('')}</div>`);
  }

  const list = DB.ops.filter(o => o.bday && o.bday.m === calM).sort((a, b) => a.bday.d - b.bday.d);
  $('#bdayList', body).innerHTML = list.length ? list.map(o => bdayItem(o)).join('') : '<p class="empty" style="color:#888">이번 달 생일인 오퍼레이터가 없습니다.</p>';

  const base = Date.UTC(TODAY.y, TODAY.m - 1, TODAY.d);
  const up = DB.ops.filter(o => o.bday).map(o => {
    let t = Date.UTC(TODAY.y, o.bday.m - 1, o.bday.d);
    if (t < base) t = Date.UTC(TODAY.y + 1, o.bday.m - 1, o.bday.d);
    return { o, days: Math.round((t - base) / 864e5) };
  }).sort((a, b) => a.days - b.days).slice(0, 4);
  $('#bdayNext', body).innerHTML = up.length ? up.map(x => bdayItem(x.o, x.days)).join('') : '<p class="empty">—</p>';
}
function bdayItem(o, days){
  const now = o.bday.m === TODAY.m && o.bday.d === TODAY.d;
  const tail = days == null ? '' : (days === 0 ? ' · TODAY' : ` · D-${days}`);
  return `<div class="bday-item ${now ? 'now' : ''}" style="--chip:${esc(o.color)}">
    <span class="d">${pad(o.bday.m)}.${pad(o.bday.d)}</span>
    <span><span class="nm">${esc(o.name)}</span><br><span class="en">${esc(o.en)}${tail}</span></span></div>`;
}

/* ======================= WHITEBOARD ======================= */
const MARKER = { black:'#22252a', red:'#d8322a', blue:'#2459c9', green:'#1f8a4c', orange:'#e07a12', purple:'#7a3fc4', pink:'#e2558f', sky:'#2a9fd6' };
const WB_FONTS = {
  pen:    { name: '나눔펜',     css: "'Nanum Pen Script'", k: 1.15 },
  gaegu:  { name: '개구',       css: "'Gaegu'",            k: 0.95 },
  melody: { name: '하이멜로디', css: "'Hi Melody'",        k: 1.0 },
  gamja:  { name: '감자꽃',     css: "'Gamja Flower'",     k: 0.95 },
  poor:   { name: '푸어스토리', css: "'Poor Story'",       k: 0.95 },
  dokdo:  { name: '독도',       css: "'East Sea Dokdo'",   k: 1.35 },
};
const WB_SIZES = { S: 0.75, M: 1, L: 1.45 };
const NOTE_BASE = 2.0;     // cqw (보드 너비 대비 %)
const STICKER_BASE = 8.5;  // cqw
/* 스티커: 모두 이 사이트용 오리지널 도안 */
const STICKERS = {
  star:    { name: '별',       svg: '<path d="M50 6 63 35 95 38 71 60 78 92 50 75 22 92 29 60 5 38 37 35Z" fill="#ffcf1f"/><path d="M50 22 58 41 78 43 63 56 67 76 50 66" fill="#ffe680"/>' },
  heart:   { name: '하트',     svg: '<path d="M50 90C14 64 4 44 12 26 20 9 42 8 50 26 58 8 80 9 88 26 96 44 86 64 50 90Z" fill="#ff5a7a"/><ellipse cx="30" cy="30" rx="8" ry="5" fill="#ffb3c2" transform="rotate(-35 30 30)"/>' },
  cat:     { name: '고양이',   svg: '<path d="M14 30 18 6 40 22Q50 19 60 22L82 6 86 30Q96 48 88 68 74 90 50 90 26 90 12 68 4 48 14 30Z" fill="#9aa3ad"/><path d="M20 26 22 14 33 23Z M80 26 78 14 67 23Z" fill="#ffc2cf"/><circle cx="36" cy="52" r="5" fill="#22252a"/><circle cx="64" cy="52" r="5" fill="#22252a"/><path d="M46 62h8l-4 5Z" fill="#ff7f9a"/><path d="M50 67q-5 6-11 2M50 67q5 6 11 2" fill="none" stroke="#22252a" stroke-width="2.5" stroke-linecap="round"/>' },
  paw:     { name: '발바닥',   svg: '<ellipse cx="50" cy="66" rx="24" ry="20" fill="#ff9ab0"/><ellipse cx="22" cy="40" rx="9" ry="12" fill="#ff9ab0"/><ellipse cx="40" cy="24" rx="9" ry="12" fill="#ff9ab0"/><ellipse cx="60" cy="24" rx="9" ry="12" fill="#ff9ab0"/><ellipse cx="78" cy="40" rx="9" ry="12" fill="#ff9ab0"/>' },
  coffee:  { name: '커피',     svg: '<path d="M18 40h54v26q0 22-27 22T18 66Z" fill="#f3f3f2"/><path d="M72 48q18 0 16 13t-18 11" fill="none" stroke="#f3f3f2" stroke-width="8"/><path d="M22 44h46v8H22Z" fill="#7a4a2a"/><path d="M34 32q-6-8 0-14t0-14M48 32q-6-8 0-14t0-14" fill="none" stroke="#b9bcc2" stroke-width="4" stroke-linecap="round"/>' },
  cake:    { name: '케이크',   svg: '<path d="M14 54h72v34H14Z" fill="#fff2d6"/><path d="M14 54h72v10q-9 8-18 0t-18 0-18 0-18 0Z" fill="#ff8fab"/><path d="M14 74h72v6H14Z" fill="#ff8fab"/><path d="M46 30h8v24h-8Z" fill="#7ec8ff"/><path d="M50 12q8 10 0 16-8-6 0-16Z" fill="#ffb020"/>' },
  pudding: { name: '푸딩',     svg: '<path d="M26 34h48l10 46H16Z" fill="#ffd66b"/><path d="M26 34h48l2 10q-6 8-12 1-6 8-12 1-6 8-12 1-6 8-12 1-6 8-12-1Z" fill="#8a4b1f"/><path d="M10 82h80v8H10Z" fill="#dfe3e8"/><circle cx="50" cy="24" r="8" fill="#e23b3b"/>' },
  good:    { name: 'GOOD',     svg: '<circle cx="50" cy="50" r="42" fill="#fff" stroke="#e0432c" stroke-width="6"/><circle cx="50" cy="50" r="33" fill="none" stroke="#e0432c" stroke-width="2"/><text x="50" y="58" text-anchor="middle" font-family="Oswald,sans-serif" font-weight="600" font-size="24" fill="#e0432c" transform="rotate(-12 50 50)">GOOD!</text>' },
  check:   { name: '확인',     svg: '<circle cx="50" cy="50" r="42" fill="#3fbf6a"/><path d="M28 52 44 67 74 34" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>' },
  warn:    { name: '주의',     svg: '<path d="M50 8 94 86H6Z" fill="#ffcf1f" stroke="#22252a" stroke-width="5" stroke-linejoin="round"/><path d="M50 34v24" stroke="#22252a" stroke-width="9" stroke-linecap="round"/><circle cx="50" cy="72" r="5" fill="#22252a"/>' },
  bolt:    { name: '번개',     svg: '<path d="M58 4 18 56h26L36 96 82 40H56Z" fill="#ffcf1f"/><path d="M58 4 50 30h6Z" fill="#fff0a0"/>' },
  flower:  { name: '꽃',       svg: '<g fill="#ffb3d1"><circle cx="50" cy="24" r="17"/><circle cx="76" cy="42" r="17"/><circle cx="66" cy="72" r="17"/><circle cx="34" cy="72" r="17"/><circle cx="24" cy="42" r="17"/></g><circle cx="50" cy="50" r="13" fill="#ffd34d"/>' },
  music:   { name: '음표',     svg: '<path d="M38 16 82 8v56" fill="none" stroke="#2459c9" stroke-width="8" stroke-linejoin="round"/><path d="M38 16v60" stroke="#2459c9" stroke-width="8"/><ellipse cx="28" cy="78" rx="14" ry="11" fill="#2459c9" transform="rotate(-20 28 78)"/><ellipse cx="72" cy="66" rx="14" ry="11" fill="#2459c9" transform="rotate(-20 72 66)"/>' },
  moon:    { name: '쿨쿨',     svg: '<path d="M62 10A40 40 0 1 0 90 66 32 32 0 0 1 62 10Z" fill="#7a8cff"/><text x="64" y="36" font-family="Oswald,sans-serif" font-weight="600" font-size="18" fill="#22252a">z</text><text x="76" y="22" font-family="Oswald,sans-serif" font-weight="600" font-size="13" fill="#22252a">z</text>' },
  sparkle: { name: '반짝',     svg: '<path d="M50 4Q56 44 96 50 56 56 50 96 44 56 4 50 44 44 50 4Z" fill="#7fd8ff"/><path d="M80 10q2 9 10 10-8 2-10 10-2-8-10-10 8-1 10-10Z" fill="#ffcf1f"/>' },
  ribbon:  { name: '리본',     svg: '<path d="M50 46 12 24v44Z M50 46 88 24v44Z" fill="#e0432c"/><path d="M44 52 30 94l14-8 6 10 4-44Z M56 52l14 42-14-8-6 10" fill="#c4321e"/><circle cx="50" cy="46" r="11" fill="#ff6a50"/>' },
};
const stickerSVG = k => `<svg viewBox="0 0 100 100" aria-hidden="true">${(STICKERS[k] || STICKERS.star).svg}</svg>`;

/* 색상 칸에 함께 저장되는 꾸미기 정보:  v2;type=note;c=red;f=pen;s=M;x=12.3;y=40.5;r=-4  */
function parseMeta(raw){
  const s = String(raw || '').trim();
  const m = {};
  if (!/^v2;/.test(s)){ m.c = s; return m; }
  s.slice(3).split(';').forEach(kv => { const i = kv.indexOf('='); if (i > 0) m[kv.slice(0, i).trim()] = kv.slice(i + 1).trim(); });
  return m;
}
function buildMeta(o){
  return 'v2;' + Object.entries(o).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => `${k}=${v}`).join(';');
}
const clampNum = (v, lo, hi) => { const n = parseFloat(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : null; };
function safeColor(c, fallback){
  c = String(c || '').toLowerCase();
  if (MARKER[c]) return MARKER[c];
  if (/^#[0-9a-f]{6}$/.test(c)) return c;
  return fallback;
}
function normalizeNotes(rows, isResponse){
  return rows.map(r => {
    const meta = parseMeta(col(r, '색상', 'color'));
    const type = meta.type === 'sticker' && STICKERS[meta.k] ? 'sticker' : 'note';
    return {
      type,
      author: col(r, '작성자', 'author', 'name').slice(0, 12),
      text: col(r, '내용', 'text', 'content').slice(0, 200),
      color: meta.c || '',
      font: WB_FONTS[meta.f] ? meta.f : '',
      size: WB_SIZES[meta.s] ? meta.s : '',
      x: clampNum(meta.x, 0, 96), y: clampNum(meta.y, 0, 94), rot: clampNum(meta.r, -30, 30),
      k: meta.k,
      day: isResponse ? parseStamp(col(r, '타임스탬프', 'timestamp')) : '',
      user: !!isResponse,
    };
  }).filter(n => n.type === 'sticker' || n.text);
}

const DOODLES = [
  c => `<svg viewBox="0 0 60 60" width="100%"><path d="M30 4 L37 23 L57 23 L41 35 L47 55 L30 43 L13 55 L19 35 L3 23 L23 23 Z" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round"/></svg>`,
  c => `<svg viewBox="0 0 60 54" width="100%"><path d="M30 50 C6 32 2 18 12 9 C20 2 28 8 30 14 C32 8 40 2 48 9 C58 18 54 32 30 50 Z" fill="none" stroke="${c}" stroke-width="2.6"/></svg>`,
  c => `<svg viewBox="0 0 120 50" width="100%"><path d="M4 36 C30 10 60 44 104 20 M92 10 L106 19 L94 32" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/></svg>`,
  c => `<svg viewBox="0 0 60 60" width="100%"><circle cx="30" cy="30" r="25" fill="none" stroke="${c}" stroke-width="2.5"/><circle cx="21" cy="24" r="2.5" fill="${c}"/><circle cx="39" cy="24" r="2.5" fill="${c}"/><path d="M18 36 Q30 48 42 36" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/></svg>`,
  c => `<svg viewBox="0 0 70 60" width="100%"><path d="M12 22 L14 4 L26 16 Q35 13 44 16 L56 4 L58 22 Q64 34 56 46 Q35 60 14 46 Q6 34 12 22 Z" fill="none" stroke="${c}" stroke-width="2.4" stroke-linejoin="round"/><circle cx="25" cy="32" r="2.4" fill="${c}"/><circle cx="45" cy="32" r="2.4" fill="${c}"/><path d="M31 40 Q35 44 39 40" fill="none" stroke="${c}" stroke-width="2"/></svg>`,
];

/* 보드에 올라갈 항목 하나 만들기 */
function wbItem(n, r, opts = {}){
  const el = document.createElement('div');
  if (n.type === 'sticker'){
    const sz = STICKER_BASE * (WB_SIZES[n.size] || 1);
    el.className = 'wb-item wb-sticker';
    el.style.width = sz + 'cqw';
    el.innerHTML = stickerSVG(n.k) + (n.author && !opts.ghost ? `<span class="by">${esc(n.author)}</span>` : '');
  } else {
    const font = WB_FONTS[n.font] || WB_FONTS[pick(Object.keys(WB_FONTS).slice(0, 2), r)];
    const fs = NOTE_BASE * (WB_SIZES[n.size] || 1) * font.k;
    const color = safeColor(n.color, pick(Object.values(MARKER).slice(0, 4), r));
    el.className = 'wb-item wb-note';
    el.style.cssText = `font-family:${font.css};font-size:${fs}cqw;color:${color}`;
    const author = n.author || (n.user ? '익명' : (DB.ops.length ? pick(DB.ops, r).name : '익명'));
    el.innerHTML = `<span class="tx">${esc(n.text || '')}</span>${opts.ghost ? '' : `<span class="by">— ${esc(author)}</span>`}`;
  }
  if (n.fresh) el.classList.add('fresh');
  const rot = n.rot ?? (r() - .5) * 10;
  el.style.left = n.x + '%'; el.style.top = n.y + '%';
  el.style.transform = `rotate(${rot}deg)`;
  return el;
}

let wbDraw = null;
/* 낙서 옮기기·지우기: 이 브라우저에만 저장 */
const WB_EDIT_KEY = 'ri_wb_edit_v1';
function wbEdits(){ try { const s = JSON.parse(localStorage.getItem(WB_EDIT_KEY)); if (s && s.moved && s.hidden) return s; } catch (e){} return { moved: {}, hidden: {} }; }
function wbSaveEdits(s){ try { localStorage.setItem(WB_EDIT_KEY, JSON.stringify(s)); } catch (e){} }
function wbKey(n){ return (n.type === 'sticker' ? 's|' + n.k : 'n|' + (n.text || '')) + '|' + (n.author || '') + '|' + (n.day || ''); }
function wbEditMode(body, board){
  const btn = $('#wbEdit', body), reset = $('#wbReset', body), note = $('#wbNote', body);
  if (!btn) return;
  const baseNote = note.textContent;
  let on = false;
  const count = () => { const s = wbEdits(); return Object.keys(s.moved).length + Object.keys(s.hidden).length; };
  const paint = () => {
    board.classList.toggle('wb-editing', on);
    btn.textContent = on ? '✓ 편집 끝내기' : '✋ 낙서 옮기기 · 지우기';
    btn.classList.toggle('on', on);
    reset.hidden = !count();
    note.textContent = on ? '낙서를 끌어서 옮기고 ✕로 지울 수 있어요 · 내 화면에만 적용되고 다른 사람에게는 그대로 보여요' : baseNote;
    board.querySelectorAll('[data-key]').forEach(el => {
      let x = el.querySelector(':scope > .wb-del');
      if (on && !x){ x = document.createElement('button'); x.className = 'wb-del'; x.type = 'button'; x.textContent = '✕'; x.setAttribute('aria-label', '이 낙서 지우기'); el.appendChild(x); }
    });
  };
  btn.onclick = () => {
    on = !on;
    if (on){ const pen = $('#wbCanvas', board); if (pen && !pen.classList.contains('off')) $('#wbToggle', body).click(); }
    paint();
  };
  reset.onclick = () => { localStorage.removeItem(WB_EDIT_KEY); renderWhiteboard(body); };
  let drag = null;
  board.addEventListener('pointerdown', e => {
    if (!on) return;
    const el = e.target.closest('.wb-item,.wb-doodle'); if (!el || !el.dataset.key || el.classList.contains('wb-ghost')) return;
    if (e.target.closest('.wb-del')){
      e.preventDefault(); el.hidden = true;
      const s = wbEdits(); s.hidden[el.dataset.key] = 1; wbSaveEdits(s); paint(); return;
    }
    e.preventDefault();
    const b = board.getBoundingClientRect();
    drag = { el, b, dx: e.clientX - b.left - parseFloat(el.style.left) / 100 * b.width, dy: e.clientY - b.top - parseFloat(el.style.top) / 100 * b.height, id: e.pointerId };
    el.classList.add('wb-dragging'); el.setPointerCapture && el.setPointerCapture(e.pointerId);
  });
  board.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const { el, b } = drag;
    const x = Math.max(0, Math.min(96, (e.clientX - b.left - drag.dx) / b.width * 100));
    const y = Math.max(0, Math.min(94, (e.clientY - b.top - drag.dy) / b.height * 100));
    el.style.left = x + '%'; el.style.top = y + '%';
  });
  const end = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const { el } = drag; el.classList.remove('wb-dragging'); drag = null;
    const s = wbEdits(); s.moved[el.dataset.key] = [+parseFloat(el.style.left).toFixed(2), +parseFloat(el.style.top).toFixed(2)]; wbSaveEdits(s); paint();
  };
  board.addEventListener('pointerup', end); board.addEventListener('pointercancel', end);
  paint();
}
const wbState = { mode: 'note', color: 'black', font: 'pen', size: 'M', sticker: 'star', stSize: 'M', rot: 0, x: 38, y: 40 };
function renderWhiteboard(body){
  const t = TODAY;
  const canPost = !!CFG.WB_FORM_ACTION;
  body.innerHTML = `
    <div class="wb-tools">
      <button class="btn sm ghost" id="wbToggle">✎ 펜으로 그리기</button>
      <button class="btn sm ghost" id="wbClear">펜 지우기</button>
      <button class="btn sm ghost" id="wbEdit">✋ 낙서 옮기기 · 지우기</button>
      <button class="btn sm ghost" id="wbReset" hidden>원래대로</button>
      <span class="note" id="wbNote">펜 그림은 저장되지 않아요 · 붙인 낙서와 스티커는 모두에게 공개됩니다</span>
    </div>
    <div class="wb-frame"><div class="wb-scroll"><div class="wb-board" id="wbBoard">
      <div class="wb-date">${t.m}/${t.d} (${DOW_KO[t.dow]})</div>
      <canvas class="wb-canvas off" id="wbCanvas"></canvas>
    </div></div></div>
    ${canPost ? `
    <form class="wb-compose" id="wbPost" autocomplete="off">
      <div class="wb-tabs">
        <button type="button" data-mode="note" class="on">✎ 낙서</button>
        <button type="button" data-mode="sticker">★ 스티커</button>
        <span class="wb-hint">보드 위 점선 미리보기를 끌어서 위치를 정하세요</span>
      </div>
      <div class="wb-row"><label>이름</label><input id="wbAuthor" maxlength="12" placeholder="비우면 익명" value="${esc(wbState.author || '')}"></div>
      <div class="wb-pane" data-pane="note">
        <div class="wb-row"><label>내용</label><input id="wbText" maxlength="${CFG.WB_MAX_LENGTH}" placeholder="화이트보드에 쓸 말 (최대 ${CFG.WB_MAX_LENGTH}자)"></div>
        <div class="wb-row"><label>색상</label><div class="wb-opts" id="wbColors">
          ${Object.entries(MARKER).map(([k, v]) => `<button type="button" class="sw" data-c="${k}" style="background:${v}" aria-label="${k}"></button>`).join('')}
          <label class="sw sw-custom" title="직접 고르기"><input type="color" id="wbCustom" value="#3a3d43"></label>
        </div></div>
        <div class="wb-row"><label>폰트</label><div class="wb-opts" id="wbFonts">
          ${Object.entries(WB_FONTS).map(([k, f]) => `<button type="button" class="chip" data-f="${k}" style="font-family:${f.css}">${f.name}</button>`).join('')}
        </div></div>
        <div class="wb-row"><label>크기</label><div class="wb-opts" id="wbSizes">
          ${Object.keys(WB_SIZES).map(k => `<button type="button" class="chip" data-s="${k}">${{ S: '작게', M: '보통', L: '크게' }[k]}</button>`).join('')}
        </div></div>
      </div>
      <div class="wb-pane" data-pane="sticker" hidden>
        <div class="wb-row"><label>스티커</label><div class="wb-stickers" id="wbStickers">
          ${Object.entries(STICKERS).map(([k, s]) => `<button type="button" data-k="${k}" title="${s.name}">${stickerSVG(k)}</button>`).join('')}
        </div></div>
        <div class="wb-row"><label>크기</label><div class="wb-opts" id="wbStSizes">
          ${Object.keys(WB_SIZES).map(k => `<button type="button" class="chip" data-s="${k}">${{ S: '작게', M: '보통', L: '크게' }[k]}</button>`).join('')}
        </div></div>
      </div>
      <div class="wb-row"><label>기울기</label><input type="range" id="wbRot" min="-20" max="20" value="0"></div>
      <div class="wb-actions">
        <p class="wb-post-msg" id="wbMsg">다른 사람 화면에는 몇 분 뒤에 나타나요. (하루 ${CFG.WB_DAILY_LIMIT}번)</p>
        <button class="btn" type="submit" id="wbSend">붙이기</button>
      </div>
    </form>` : ''}`;

  const board = $('#wbBoard', body);
  const canvasEl = $('#wbCanvas', board);
  const add = el => board.insertBefore(el, canvasEl);
  const r = rng('wb|' + t.key);
  const items = pickNotes(r);
  const ed = wbEdits();

  // 위치가 없는 낙서는 격자에 흩뿌리기
  const loose = items.filter(n => n.x == null || n.y == null);
  const cols = 5, rows = Math.max(3, Math.ceil(loose.length / cols));
  const cells = shuffle([...Array(cols * rows).keys()], r);
  loose.forEach((n, i) => {
    const c = cells[i % cells.length], cw = 100 / cols, ch = 100 / rows;
    n.x = (c % cols) * cw + 1.5 + r() * cw * .15;
    n.y = Math.floor(c / cols) * ch + 6 + r() * ch * .2;
    n._loose = true;
  });
  items.forEach(n => {
    const key = wbKey(n);
    const el = wbItem(n, r);
    if (n.type === 'note') el.style.maxWidth = Math.min(n._loose ? 100 / cols - 3 : 30, 98 - n.x) + '%';
    el.dataset.key = key;
    if (ed.hidden[key]) el.hidden = true;
    if (ed.moved[key]){ el.style.left = ed.moved[key][0] + '%'; el.style.top = ed.moved[key][1] + '%'; }
    add(el);
  });

  const nd = 2 + Math.floor(r() * 3);
  for (let i = 0; i < nd; i++){
    const d = document.createElement('div');
    d.className = 'wb-doodle';
    d.style.cssText = `left:${4 + r() * 86}%;top:${8 + r() * 78}%;width:${5 + r() * 4}cqw;transform:rotate(${(r() - .5) * 40}deg)`;
    d.innerHTML = pick(DOODLES, r)(pick(Object.values(MARKER).slice(0, 4), r));
    const key = 'doodle|' + t.key + '|' + i; d.dataset.key = key;
    if (ed.hidden[key]) d.hidden = true;
    if (ed.moved[key]){ d.style.left = ed.moved[key][0] + '%'; d.style.top = ed.moved[key][1] + '%'; }
    add(d);
  }
  wbEditMode(body, board);

  /* ---- 펜 (저장 안 됨) ---- */
  const cv = canvasEl, ctx = cv.getContext('2d');
  let drawing = false, last = null;
  const fit = () => {
    const rc = cv.getBoundingClientRect(), dpr = devicePixelRatio || 1;
    if (!rc.width) return;
    const img = cv.width ? ctx.getImageData(0, 0, cv.width, cv.height) : null;
    cv.width = rc.width * dpr; cv.height = rc.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (img) ctx.putImageData(img, 0, 0);
  };
  fit();
  if (wbDraw) removeEventListener('resize', wbDraw);
  wbDraw = fit; addEventListener('resize', fit);
  const pos = e => { const rc = cv.getBoundingClientRect(); return { x: e.clientX - rc.left, y: e.clientY - rc.top }; };
  cv.onpointerdown = e => { drawing = true; last = pos(e); cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => {
    if (!drawing) return;
    const p = pos(e);
    ctx.strokeStyle = safeColor(wbState.color, MARKER.black); ctx.lineWidth = 3.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    last = p;
  };
  cv.onpointerup = cv.onpointercancel = () => { drawing = false; };
  $('#wbToggle', body).onclick = e => {
    const off = cv.classList.toggle('off');
    e.currentTarget.textContent = off ? '✎ 펜으로 그리기' : '✓ 펜 그리는 중 (다시 누르면 끝)';
    e.currentTarget.classList.toggle('ghost', off);
  };
  $('#wbClear', body).onclick = () => ctx.clearRect(0, 0, cv.width, cv.height);

  /* ---- 붙이기 (낙서 / 스티커) ---- */
  const form = $('#wbPost', body);
  if (!form) return;
  const S = wbState;
  let ghost = null;
  const draft = () => S.mode === 'sticker'
    ? { type: 'sticker', k: S.sticker, size: S.stSize, x: S.x, y: S.y, rot: S.rot }
    : { type: 'note', text: $('#wbText', body).value.trim() || '여기에 써져요', color: S.color, font: S.font, size: S.size, x: S.x, y: S.y, rot: S.rot };
  const drawGhost = () => {
    if (ghost) ghost.remove();
    ghost = wbItem(draft(), r, { ghost: true });
    ghost.classList.add('ghost');
    if (S.mode === 'note' && !$('#wbText', body).value.trim()) ghost.classList.add('empty');
    add(ghost);
    // 보드 밖으로 나가지 않게
    const bw = board.clientWidth, bh = board.clientHeight;
    const maxX = 100 - ghost.offsetWidth / bw * 100, maxY = 100 - ghost.offsetHeight / bh * 100;
    S.x = Math.max(0, Math.min(S.x, maxX)); S.y = Math.max(0, Math.min(S.y, maxY));
    ghost.style.left = S.x + '%'; ghost.style.top = S.y + '%';
    ghost.onpointerdown = e => {
      e.preventDefault();
      const start = { px: e.clientX, py: e.clientY, x: S.x, y: S.y };
      ghost.setPointerCapture(e.pointerId); ghost.classList.add('drag');
      ghost.onpointermove = ev => {
        S.x = Math.max(0, Math.min(maxX, start.x + (ev.clientX - start.px) / bw * 100));
        S.y = Math.max(0, Math.min(maxY, start.y + (ev.clientY - start.py) / bh * 100));
        ghost.style.left = S.x + '%'; ghost.style.top = S.y + '%';
      };
      ghost.onpointerup = ghost.onpointercancel = () => { ghost.onpointermove = null; ghost.classList.remove('drag'); };
    };
  };
  const mark = (wrap, attr, val) => wrap.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset[attr] === val));
  const sync = () => {
    form.querySelectorAll('.wb-tabs button').forEach(b => b.classList.toggle('on', b.dataset.mode === S.mode));
    form.querySelectorAll('.wb-pane').forEach(p => p.hidden = p.dataset.pane !== S.mode);
    mark($('#wbColors', body), 'c', S.color);
    $('.sw-custom', body).classList.toggle('on', /^#/.test(S.color));
    mark($('#wbFonts', body), 'f', S.font);
    mark($('#wbSizes', body), 's', S.size);
    mark($('#wbStickers', body), 'k', S.sticker);
    mark($('#wbStSizes', body), 's', S.stSize);
    $('#wbRot', body).value = S.rot;
    drawGhost();
  };
  form.querySelectorAll('.wb-tabs button').forEach(b => b.onclick = () => { S.mode = b.dataset.mode; sync(); });
  $('#wbColors', body).querySelectorAll('button').forEach(b => b.onclick = () => { S.color = b.dataset.c; sync(); });
  $('#wbCustom', body).oninput = e => { S.color = e.target.value; sync(); };
  $('#wbFonts', body).querySelectorAll('button').forEach(b => b.onclick = () => { S.font = b.dataset.f; sync(); });
  $('#wbSizes', body).querySelectorAll('button').forEach(b => b.onclick = () => { S.size = b.dataset.s; sync(); });
  $('#wbStickers', body).querySelectorAll('button').forEach(b => b.onclick = () => { S.sticker = b.dataset.k; sync(); });
  $('#wbStSizes', body).querySelectorAll('button').forEach(b => b.onclick = () => { S.stSize = b.dataset.s; sync(); });
  $('#wbRot', body).oninput = e => { S.rot = +e.target.value; drawGhost(); };
  $('#wbText', body).oninput = drawGhost;
  $('#wbAuthor', body).oninput = e => { S.author = e.target.value; };
  if (/^#/.test(S.color)) $('#wbCustom', body).value = S.color;
  sync();
  addEventListener('resize', () => { if (document.body.contains(board)) drawGhost(); });

  form.onsubmit = async e => {
    e.preventDefault();
    const msg = $('#wbMsg', body), btn = $('#wbSend', body);
    const author = $('#wbAuthor', body).value.trim().slice(0, 12) || '익명';
    const text = $('#wbText', body).value.trim().slice(0, CFG.WB_MAX_LENGTH);
    if (S.mode === 'note' && !text){ msg.textContent = '내용을 먼저 써 주세요.'; $('#wbText', body).focus(); return; }
    const log = postLog();
    if (log.n >= CFG.WB_DAILY_LIMIT){ msg.textContent = `오늘은 더 붙일 자리가 없어요. (하루 ${CFG.WB_DAILY_LIMIT}번)`; return; }
    const xy = { x: S.x.toFixed(1), y: S.y.toFixed(1), r: S.rot };
    const meta = S.mode === 'sticker'
      ? buildMeta({ type: 'sticker', k: S.sticker, s: S.stSize, ...xy })
      : buildMeta({ type: 'note', c: S.color, f: S.font, s: S.size, ...xy });
    const content = S.mode === 'sticker' ? `[스티커] ${STICKERS[S.sticker].name}` : text;
    btn.disabled = true; msg.textContent = '붙이는 중…';
    const fd = new URLSearchParams();
    fd.append(CFG.WB_FORM_ENTRIES.author, author);
    fd.append(CFG.WB_FORM_ENTRIES.text, content);
    fd.append(CFG.WB_FORM_ENTRIES.color, meta);
    try {
      await fetch(CFG.WB_FORM_ACTION, { method: 'POST', mode: 'no-cors', body: fd });
      log.n++; log.mine.push({ author, text: content, color: meta, day: TODAY.key });
      MISSION.track('whiteboard');
      savePostLog(log);
      if (S.mode === 'note') $('#wbText', body).value = '';
      S.x = Math.min(80, S.x + 4); S.y = Math.min(80, S.y + 6);
      renderWhiteboard(body);
      $('#wbMsg', body).textContent = '붙였어요! 다른 사람 화면에는 몇 분 뒤에 나타나요.';
    } catch (err){
      msg.textContent = '전송에 실패했어요. 잠시 후 다시 시도해 주세요.';
      btn.disabled = false;
    }
  };
}
/* 오늘 보드에 올릴 것 고르기: 오늘 붙인 것은 전부(최대 WB_BOARD_MAX) + 나머지는 날짜 시드로 랜덤 */
const POST_KEY = 'ri_wb_posts_v2';
function postLog(){
  try { const s = JSON.parse(localStorage.getItem(POST_KEY)); if (s && s.date === TODAY.key) return s; } catch (e){}
  return { date: TODAY.key, n: 0, mine: [] };
}
function savePostLog(s){ try { localStorage.setItem(POST_KEY, JSON.stringify(s)); } catch (e){} }
function pickNotes(r){
  const all = DB.wb.slice();
  const mineRows = postLog().mine.map(m => ({ '작성자': m.author, '내용': m.text, '색상': m.color }));
  const mine = normalizeNotes(mineRows, false).map(n => Object.assign(n, { day: TODAY.key, user: true }))
    .filter(m => !all.some(n => n.user && n.text === m.text && n.author === m.author && n.day === TODAY.key));
  const today = all.filter(n => n.day === TODAY.key).concat(mine).slice(-(CFG.WB_BOARD_MAX || 40))
    .map(n => Object.assign({}, n, { fresh: true }));
  const rest = shuffle(all.filter(n => n.day !== TODAY.key), r);
  const fill = Math.max(0, CFG.WHITEBOARD_COUNT - today.length);
  return rest.slice(0, fill).map(n => Object.assign({}, n)).concat(today);
}

/* ======================= ENCOUNTER ======================= */
const ENC_KEY = 'ri_encounter_v1';
function loadEnc(){ try { const s = JSON.parse(localStorage.getItem(ENC_KEY)); return s && s.date === TODAY.key ? s : null; } catch (e){ return null; } }
function saveEnc(s){ try { localStorage.setItem(ENC_KEY, JSON.stringify(s)); } catch (e){} }
function updateEncounterStatus(){
  const s = loadEnc(), el = $('#encStatus');
  if (!el) return;
  if (s && s.choice != null){ el.textContent = '오늘의 조우 완료'; el.classList.add('done'); }
  else { el.textContent = '오늘 1회 남음'; el.classList.remove('done'); }
}
function renderEncounter(body){
  if (!DB.events.length){ body.innerHTML = '<div class="enc"><p class="empty">사건 데이터(data/events.json)가 없습니다.</p></div>'; return; }
  let s = loadEnc();
  if (!s || !DB.events.find(e => e.id === s.id)){
    const ev = DB.events[Math.floor(Math.random() * DB.events.length)];
    const op = DB.ops.length ? DB.ops[Math.floor(Math.random() * DB.ops.length)].name : '누군가';
    s = { date: TODAY.key, id: ev.id, op, choice: null };
    saveEnc(s);
  }
  const ev = DB.events.find(e => e.id === s.id);
  const vars = { op: s.op, doctor: '박사', assistant: ASSIST ? ASSIST.name : '어시스턴트' };
  const f = x => esc(fillTpl(x, vars));

  body.innerHTML = `
  <div class="enc">
    <div class="enc-card">
      <div class="enc-art"><span class="big">${esc(ev.en || 'ENCOUNTER')}</span>
        <div class="t"><small>EVENT · ${disp(TODAY.m, TODAY.d)}</small><b>${f(ev.title)}</b></div></div>
      <div class="enc-text">${f(ev.text)}</div>
      <div id="encBottom"></div>
    </div>
    <div class="enc-foot"><span>사건 조우는 이 기기(브라우저)에서 하루에 한 번 일어납니다.</span><b id="encReset"></b></div>
  </div>`;

  const bottom = $('#encBottom', body);
  const drawResult = () => {
    const c = ev.choices[s.choice];
    bottom.innerHTML = `<div class="enc-result"><span class="picked">▶ ${f(c.label)}</span>${f(c.result)}</div>`;
  };
  if (s.choice != null) drawResult();
  else {
    bottom.innerHTML = `<div class="enc-choices">${ev.choices.map((c, i) => `<button class="enc-choice" data-i="${i}">${f(c.label)}</button>`).join('')}</div>`;
    bottom.querySelectorAll('.enc-choice').forEach(b => b.onclick = () => {
      s.choice = +b.dataset.i; saveEnc(s); drawResult(); updateEncounterStatus(); MISSION.track('encounter');
    });
  }
  const tick = () => {
    const el = $('#encReset'); if (!el) return;
    const t = nowTZ();
    const left = 86400 - (+t.hh * 3600 + +t.mi * 60 + +t.ss);
    el.textContent = `RESET ${pad(Math.floor(left / 3600))}:${pad(Math.floor(left % 3600 / 60))}:${pad(left % 60)}`;
    setTimeout(tick, 1000);
  };
  tick();
}

/* ======================= SHIP MAP ======================= */
/* ======================= SHIP MAP + 구역 업무(미니게임) ======================= */
const SHIP_GAMES = {
  signal: { name: '통신 신호 동기화', goal: '신호 순서를 기억해 6단계까지 따라 입력', reward: 20 },
  pills:  { name: '약품 분류',        goal: '30초 안에 약품 20개를 맞는 보관함에 분류', reward: 20 },
  aim:    { name: '사격 훈련',        goal: '30초 안에 표적 25개 명중', reward: 20 },
  calib:  { name: '장비 영점 조정',   goal: '10회 중 7회 이상 정비 구간에 맞추기', reward: 15 },
  serve:  { name: '배식 업무',        goal: '45초 안에 주문 6건을 정확히 배식', reward: 15 },
  pipes:  { name: '동력 회로 복구',   goal: '회로를 돌려 동력원과 엔진을 연결', reward: 20 },
  relay:  { name: '수기 신호 전달',   goal: '40초 안에 신호 10개를 정확히 전달', reward: 15 },
  docs:   { name: '서류 결재',        goal: '45초 안에 규칙대로 서류 12건 처리', reward: 15 },
  slide:  { name: '다과 정리',        goal: '타일을 밀어 1~8 순서대로 정리', reward: 20 },
  schulte:{ name: '보고서 순서 찾기', goal: '40초 안에 1~16번을 순서대로 누르기', reward: 15 },
  trade:  { name: '거래 판단',        goal: '40초 안에 더 싼 거래 12번 고르기', reward: 15 },
  crate:  { name: '주문 수량 맞추기', goal: '60초 안에 상자를 골라 주문 5건 맞추기', reward: 15 },
  power:  { name: '출력 안정화',      goal: '30초 안에 출력을 안정 구간에 15초 유지', reward: 20 },
};
const SHIP_DEFAULT_GAME = { command: 'signal', control: 'signal', clinical: 'pills', clinic: 'pills', medical: 'pills', training: 'aim', armory: 'calib',
  cafeteria: 'serve', cafe: 'serve', engineering: 'pipes', engine: 'pipes', eng: 'pipes', deck: 'relay', office: 'docs', reception: 'slide',
  dept: 'schulte', trade: 'trade', factory: 'crate', power: 'power' };
const DUTY_COUNT = CFG.DUTY_COUNT || 5;
const isElevator = rm => /^ev/i.test(rm.id) || /엘리베이터/.test(rm.name);
const DUTY_BONUS = 40;
const gameOf = rm => isElevator(rm) ? '' : (rm.game && SHIP_GAMES[rm.game]) ? rm.game : (rm.game === undefined ? SHIP_DEFAULT_GAME[rm.id] || '' : '');
/* 시설마다 미니게임은 하나씩(중복 없이), 오늘의 일일 업무는 그중 매일 다르게 골라진 몇 개 */
const shipGames = () => { const seen = new Set(); return DB.ship.map(rm => ({ rm, g: gameOf(rm) })).filter(x => x.g && !seen.has(x.g) && seen.add(x.g)); };
const shipDuties = () => { const all = shipGames(); return shuffle(all.slice(), rng('duty|' + TODAY.key)).slice(0, Math.min(DUTY_COUNT, all.length)); };
const isDutyToday = g => shipDuties().some(d => d.g === g);

const DUTY = (() => {
  const KEY = 'ri_ship_duty_v1';
  const load = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.date === TODAY.key) return s; } catch (e){} return { date: TODAY.key, done: {}, best: {}, bonus: false }; };
  const save = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e){} };
  return {
    state: load,
    count(){ const s = load(); return shipDuties().filter(d => s.done[d.g]).length; },
    complete(g){
      const s = load(), gm = SHIP_GAMES[g]; if (!gm || s.done[g] || !isDutyToday(g)) return false;
      s.done[g] = true; save(s); WALLET.add(gm.reward, gm.name);
      const all = shipDuties();
      if (!s.bonus && all.length && all.every(d => s.done[d.g])){ s.bonus = true; save(s); setTimeout(() => WALLET.add(DUTY_BONUS, '함선 일일 업무 전부 완료'), 700); }
      return true;
    },
  };
})();

function blip(f, dur = .15, type = 'triangle', vol = .14){
  const ac = SFX.ensure(); if (!ac) return;
  const t0 = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0);
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + .01); g.gain.exponentialRampToValueAtTime(.0008, t0 + dur);
  o.connect(g).connect(ac.destination); o.start(t0); o.stop(t0 + dur + .05);
}

function guideChip(name){
  const op = DB.ops.find(o => o.name === name);
  return `<div class="guide">${op ? `<span class="gd-face">${faceHTML(op, '', .5, .5, .5)}</span>` : `<span class="gd-face gd-none">${esc((name || '?').slice(0, 1))}</span>`}
    <span><small>GUIDE</small><b>${esc(name || '안내 담당')}</b></span></div>`;
}

/* ======================= 기록 저장 코드 ======================= */
const SAVE_SKIP = ['ri_started'];
const b64u = {
  enc: u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  dec: str => { const s = atob(str.replace(/-/g, '+').replace(/_/g, '/')); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; },
};
async function zip(u8, mode){
  if (!window.CompressionStream) return null;
  const S = mode === 'c' ? new CompressionStream('deflate-raw') : new DecompressionStream('deflate-raw');
  return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(S)).arrayBuffer());
}
async function makeSaveCode(){
  const data = {};
  for (let i = 0; i < localStorage.length; i++){ const k = localStorage.key(i); if (k.startsWith('ri_') && !SAVE_SKIP.includes(k)) data[k] = localStorage.getItem(k); }
  const raw = new TextEncoder().encode(JSON.stringify({ v: 1, t: Date.now(), d: data }));
  const z = await zip(raw, 'c').catch(() => null);
  return z ? 'RI1-' + b64u.enc(z) : 'RI0-' + b64u.enc(raw);
}
async function readSaveCode(code){
  code = (code || '').replace(/\s+/g, '');
  const m = code.match(/^RI([01])-([A-Za-z0-9_-]+)$/); if (!m) throw new Error('코드 형식이 맞지 않아요.');
  let u = b64u.dec(m[2]);
  if (m[1] === '1'){ u = await zip(u, 'd'); if (!u) throw new Error('이 브라우저는 압축 코드를 풀 수 없어요.'); }
  const o = JSON.parse(new TextDecoder().decode(u));
  if (!o || typeof o.d !== 'object') throw new Error('코드 내용이 비어 있어요.');
  return o;
}
/* 불러오기 병합: 하루 한 번 기록(사건 조우·헤드헌팅·운세·임무·업무·상점 재고·낙서 횟수·일일 LMD)은
   지금 브라우저에 오늘 기록이 있으면 그것을 유지 → 예전 코드로 오늘 횟수를 되살릴 수 없음 */
function mergeSaveData(inc){
  const J = v => { try { return JSON.parse(v); } catch (e){ return null; } };
  const out = {};
  Object.keys(inc).filter(k => k.startsWith('ri_') && !SAVE_SKIP.includes(k)).forEach(k => out[k] = String(inc[k]));
  for (let i = 0; i < localStorage.length; i++){
    const k = localStorage.key(i); if (!k.startsWith('ri_') || SAVE_SKIP.includes(k)) continue;
    const curRaw = localStorage.getItem(k), cur = J(curRaw), imp = J(out[k]);
    if (cur && cur.date === TODAY.key) out[k] = curRaw;                       // 오늘 쓴 기록은 그대로
    else if ((k === 'ri_wallet_v1' || k === COL_KEY) && cur && !imp) out[k] = curRaw;   // 코드에 없으면 지금 것 유지
    else if (k === 'ri_wallet_v1' && cur && imp){                              // LMD는 코드 값, 오늘 용돈은 한 번만
      if (cur.bonusDay === TODAY.key) imp.bonusDay = TODAY.key;
      out[k] = JSON.stringify(imp);
    } else if (k === COL_KEY && cur && imp){                                   // 보유 오퍼레이터는 합치기
      Object.entries(cur).forEach(([n, c]) => { imp[n] = Math.max(imp[n] || 0, c); });
      out[k] = JSON.stringify(imp);
    }
  }
  return out;
}
function openSaveCode(){
  const ov = document.createElement('div'); ov.className = 'sg dc';
  ov.innerHTML = `<div class="sg-box">
    <div class="sg-h"><div><small>LOCAL DATA · SAVE CODE</small><b>기록 저장 · 불러오기</b><span>LMD, 임무·업무, 헤드헌팅 보유 기록, 상점 가방, 게임 최고 기록, 화이트보드 편집 등</span></div><button class="sg-x" aria-label="닫기">✕</button></div>
    <div class="sg-stage dc-body">
      <p class="dc-warn">이 사이트는 서버에 아무것도 저장하지 않아요. 모든 기록은 지금 쓰는 브라우저의 캐시(로컬 저장소)에만 남기 때문에, 캐시를 지우거나 다른 기기·브라우저로 들어오면 보이지 않아요. 저장 코드를 복사해 두면 어디서든 불러올 수 있어요.</p>
      <section><h4>1. 저장 코드 만들기</h4>
        <textarea id="dcOut" readonly placeholder="만드는 중…"></textarea>
        <div class="dc-row"><button class="btn" id="dcCopy">코드 복사</button><span id="dcInfo"></span></div></section>
      <section><h4>2. 코드로 불러오기</h4>
        <textarea id="dcIn" placeholder="RI1- 로 시작하는 코드를 붙여 넣으세요"></textarea>
        <div class="dc-row"><button class="btn dark" id="dcLoad">불러오기</button><span id="dcMsg">불러오면 지금 기록이 코드 내용으로 바뀌어요. 단, 오늘 이미 쓴 하루 한 번 기록(헤드헌팅·사건 조우·운세·임무·업무 등)은 되살아나지 않아요.</span></div></section>
    </div></div>`;
  document.body.appendChild(ov);
  const close = () => ov.remove();
  $('.sg-x', ov).onclick = close; ov.onclick = e => { if (e.target === ov) close(); };
  const out = $('#dcOut', ov);
  makeSaveCode().then(c => { out.value = c; $('#dcInfo', ov).textContent = `${c.length.toLocaleString()}자 · ${new Date().toLocaleString('ko-KR')} 기준`; });
  $('#dcCopy', ov).onclick = async () => {
    out.select();
    try { await navigator.clipboard.writeText(out.value); } catch (e){ document.execCommand('copy'); }
    $('#dcInfo', ov).textContent = '복사했어요. 메모장 같은 곳에 보관해 두세요.';
  };
  $('#dcLoad', ov).onclick = async () => {
    const msg = $('#dcMsg', ov);
    try {
      const o = await readSaveCode($('#dcIn', ov).value);
      const keys = Object.keys(o.d).filter(k => k.startsWith('ri_'));
      const when = o.t ? new Date(o.t).toLocaleString('ko-KR') : '알 수 없음';
      if (!confirm(`${when}에 만든 코드예요. 기록 ${keys.length}개로 지금 기록을 바꿀까요?`)) return;
      const merged = mergeSaveData(o.d);
      for (let i = localStorage.length - 1; i >= 0; i--){ const k = localStorage.key(i); if (k.startsWith('ri_') && !SAVE_SKIP.includes(k)) localStorage.removeItem(k); }
      Object.entries(merged).forEach(([k, v]) => localStorage.setItem(k, v));
      msg.textContent = '불러왔어요. 새로고침합니다…';
      setTimeout(() => location.reload(), 600);
    } catch (e){ msg.textContent = '불러오지 못했어요: ' + (e.message || '코드를 확인해 주세요.'); msg.classList.add('err'); }
  };
}

function renderMap(body){
  const rooms = DB.ship;
  body.innerHTML = `
  <div class="map-wrap">
    <div class="map-main">
      <div class="map-stage">
        <div class="map-legend"><span>LANDSHIP · SIDE SCHEMATIC</span><span>SCALE 1:400</span></div>
        <svg viewBox="40 20 940 420" id="shipSvg">
          <g fill="none" stroke="#3d6f86" stroke-width="2">
            <path d="M100 90 L880 90 L950 180 L920 302 L100 302 L70 200 Z" fill="rgba(35,180,230,.04)"/>
            <path d="M655 90 L668 42 L852 42 L866 90" fill="rgba(35,180,230,.04)"/>
            <path d="M104 52 H646 M104 52 V90 M646 52 V90" stroke-dasharray="2 5" opacity=".7"/>
            <path d="M100 159 H935 M90 225 H942" stroke-dasharray="4 6" opacity=".5"/>
            <path d="M337 92 V300 M647 92 V300" stroke-dasharray="2 4" opacity=".55"/>
          </g>
          <g fill="#5fa9c8" font-family="Oswald" font-size="9" letter-spacing="1.5" opacity=".8">
            <text x="944" y="130" text-anchor="end">A</text><text x="958" y="196" text-anchor="end">B</text><text x="950" y="266" text-anchor="end">C</text>
          </g>
          <g fill="none" stroke="#3d6f86" stroke-width="2">
            ${[90, 330, 570].map(x => `<rect x="${x}" y="330" width="${x === 570 ? 330 : 220}" height="70" rx="35"/>` + [0,1,2,3,4].filter(k => x === 570 ? true : k < 4).map(k => `<circle cx="${x + 35 + k * (x === 570 ? 65 : 50)}" cy="365" r="20"/>`).join('')).join('')}
          </g>
          <g fill="#3d6f86" font-family="Oswald" font-size="10" letter-spacing="2">
            <text x="70" y="430">FORE ◀</text><text x="880" y="430">▶ AFT</text>
          </g>
          ${rooms.map(rm => isElevator(rm) ? `
            <g class="room ev" data-id="${esc(rm.id)}">
              <rect x="${rm.x}" y="${rm.y}" width="${rm.w}" height="${rm.h}"/>
              <path d="M${rm.x + rm.w / 2} ${rm.y + rm.h / 2 - 12} l-5 7 h10 Z M${rm.x + rm.w / 2} ${rm.y + rm.h / 2 + 12} l-5 -7 h10 Z"/>
            </g>` : `
            <g class="room" data-id="${esc(rm.id)}">
              <rect x="${rm.x}" y="${rm.y}" width="${rm.w}" height="${rm.h}"/>
              <text x="${rm.x + 10}" y="${rm.y + (rm.h > 45 ? 26 : 19)}">${esc(rm.name)}</text>
              ${rm.h > 45 ? `<text class="en" x="${rm.x + 10}" y="${rm.y + 42}">${esc(rm.en || '')}</text>` : rm.w > 300 ? `<text class="en" x="${rm.x + 60}" y="${rm.y + 18}">${esc(rm.en || '')}</text>` : ''}
              ${isDutyToday(gameOf(rm)) ? `<g class="duty-dot" data-g="${gameOf(rm)}"><circle cx="${rm.x + rm.w - 12}" cy="${rm.y + 12}" r="5.5"/></g>` : ''}
            </g>`).join('')}
        </svg>
      </div>
      <div class="panel duty-panel" id="dutyPanel"></div>
    </div>
    <aside class="panel dark map-info" id="mapInfo"></aside>
  </div>`;
  const info = $('#mapInfo', body);
  let cur = null;
  const paintDuty = () => {
    const s = DUTY.state(), list = shipDuties(), n = list.filter(d => s.done[d.g]).length;
    body.querySelectorAll('.duty-dot').forEach(d => d.classList.toggle('done', !!s.done[d.dataset.g]));
    $('#dutyPanel', body).innerHTML = `
      <div class="panel-h"><b>함선 일일 업무</b><small>DAILY DUTIES · ${n}/${list.length}</small><span class="wallet-mini">${LMD} <b class="js-lmd">${WALLET.get().toLocaleString()}</b></span></div>
      <div class="duty-list">${list.map(d => `
        <button class="duty ${s.done[d.g] ? 'done' : ''}" data-id="${esc(d.rm.id)}">
          <span class="dt-zone">${esc(d.rm.name)}</span>
          <b>${esc(SHIP_GAMES[d.g].name)}</b>
          <small>${esc(SHIP_GAMES[d.g].goal)}</small>
          <em>${s.done[d.g] ? '완료' : `${LMD} ${SHIP_GAMES[d.g].reward}`}</em>
        </button>`).join('')}</div>
      <p class="duty-foot">${s.bonus ? '오늘의 업무를 모두 마쳤어요. 수고했어요, 박사님.' : `오늘의 업무는 매일 다른 시설에서 ${list.length}개가 배정돼요. 전부 완료하면 보너스 ${DUTY_BONUS} LMD · 다른 시설의 미니게임은 연습으로 자유롭게 할 수 있어요.`}</p>`;
    body.querySelectorAll('.duty').forEach(b => b.onclick = () => { select(b.dataset.id); const rm = rooms.find(r => r.id === b.dataset.id); if (rm) openShipGame(gameOf(rm), rm, () => { paintDuty(); select(cur); }); });
  };
  const select = id => {
    const rm = rooms.find(r => r.id === id) || rooms[0];
    if (!rm) return; cur = rm.id;
    body.querySelectorAll('.room').forEach(g => g.classList.toggle('on', g.dataset.id === rm.id));
    const g = gameOf(rm), done = g && DUTY.state().done[g], duty = g && isDutyToday(g);
    const links = (rm.link || '').split(/[\s,]+/).filter(Boolean).map(l => {
      const k = (l.match(/^#\/([a-z]+)/) || [])[1]; return `<a class="btn" href="${esc(l)}">${esc(PAGES[k] ? PAGES[k].ko : '이동하기')} ▶</a>`; }).join('');
    info.innerHTML = `
      <div class="tag">${esc(rm.en || '')}</div>
      <h3>${esc(rm.name)}</h3>
      ${g ? `<div class="zone-duty ${done ? 'done' : duty ? '' : 'free'}"><small>${duty ? '오늘의 일일 업무' : '시설 미니게임 · 연습'}</small><b>${esc(SHIP_GAMES[g].name)}</b><span>${esc(SHIP_GAMES[g].goal)}</span>
        <button class="btn" id="zoneGo">${done ? '다시 하기 (보상 받음)' : duty ? `업무 시작 · ${SHIP_GAMES[g].reward} LMD` : '연습하기 (보상 없음)'}</button></div>` : isElevator(rm) ? '<p class="ev-note">엘리베이터에는 업무가 없어요.</p>' : ''}
      ${links ? `<div class="map-links">${links}</div>` : ''}
      <div class="map-list">${rooms.filter(r => !isElevator(r)).map(r => `<button data-id="${esc(r.id)}" class="${r.id === rm.id ? 'on' : ''}">${esc(r.name)}</button>`).join('')}</div>`;
    info.querySelectorAll('.map-list button').forEach(b => b.onclick = () => select(b.dataset.id));
    const go = $('#zoneGo', info); if (go) go.onclick = () => openShipGame(g, rm, () => { paintDuty(); select(rm.id); });
  };
  body.querySelectorAll('.room').forEach(gr => gr.onclick = () => { select(gr.dataset.id); if (matchMedia('(max-width:980px)').matches) info.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  paintDuty();
  select((rooms.find(r => r.id === 'command') || rooms.find(r => r.id === 'control') || rooms[0] || {}).id);
}

function openShipGame(g, rm, after){
  const gm = SHIP_GAMES[g]; if (!gm) return;
  SFX.ensure();
  const ov = document.createElement('div'); ov.className = 'sg';
  ov.innerHTML = `<div class="sg-box">
    <div class="sg-h"><div><small>${esc(rm.name)} · ${esc(rm.en || '')}</small><b>${esc(gm.name)}</b><span>${esc(gm.goal)}</span></div><button class="sg-x" aria-label="닫기">✕</button></div>
    <div class="sg-stage"></div></div>`;
  document.body.appendChild(ov);
  let stop = null;
  const close = () => { if (stop) stop(); ov.remove(); after && after(); };
  $('.sg-x', ov).onclick = close;
  const stage = $('.sg-stage', ov);
  const run = () => {
    stage.innerHTML = ''; stage.className = 'sg-stage sg-' + g;
    stop = SHIP_RUN[g](stage, (ok, msg) => {
      stop = null;
      const first = ok && DUTY.complete(g);
      if (ok) blip(880, .2, 'sine'), setTimeout(() => blip(1320, .3, 'sine'), 120); else blip(180, .3, 'sawtooth', .08);
      const r = document.createElement('div'); r.className = 'sg-res ' + (ok ? 'ok' : 'ng');
      r.innerHTML = `<b>${ok ? '업무 완료' : '업무 실패'}</b><p>${esc(msg)}</p>
        ${first ? `<p class="sg-pay">${LMD} ${gm.reward} LMD 지급</p>` : ok ? `<p class="sg-pay dim">${isDutyToday(g) ? '오늘 보상은 이미 받았어요' : '오늘의 업무가 아니라 연습으로 기록됐어요'}</p>` : ''}
        <div class="sg-btns"><button class="btn" data-a="again">다시 하기</button><button class="btn dark" data-a="close">닫기</button></div>`;
      stage.appendChild(r);
      r.querySelector('[data-a=again]').onclick = run;
      r.querySelector('[data-a=close]').onclick = close;
    });
  };
  run();
}

const rpick = a => a[Math.floor(Math.random() * a.length)];
const SHIP_RUN = {
  /* 통제 시설: 신호 순서 기억 */
  signal(el, end){
    const PADS = [['동력', '#ffcf1f', 330], ['항법', '#23b4e6', 392], ['통신', '#7be08a', 494], ['방어', '#e0432c', 587]];
    const GOAL = 6;
    el.innerHTML = `<div class="sig-top"><span id="sgLv">단계 1 / ${GOAL}</span><span id="sgMsg">신호를 잘 보세요</span></div>
      <div class="sig-pads">${PADS.map((p, i) => `<button class="sig-pad" data-i="${i}" style="--c:${p[1]}"><b>${p[0]}</b></button>`).join('')}</div>`;
    const pads = [...el.querySelectorAll('.sig-pad')];
    const seq = []; let pos = 0, lock = true, alive = true; const timers = [];
    const flash = (i, ms = 380) => { pads[i].classList.add('lit'); blip(PADS[i][2], ms / 1000 + .05); timers.push(setTimeout(() => pads[i].classList.remove('lit'), ms)); };
    const next = () => {
      seq.push(Math.floor(Math.random() * 4)); pos = 0; lock = true;
      $('#sgLv', el).textContent = `단계 ${seq.length} / ${GOAL}`; $('#sgMsg', el).textContent = '신호 수신 중…';
      const gap = Math.max(330, 620 - seq.length * 45);
      seq.forEach((v, k) => timers.push(setTimeout(() => alive && flash(v, gap * .65), 500 + k * gap)));
      timers.push(setTimeout(() => { if (!alive) return; lock = false; $('#sgMsg', el).textContent = '같은 순서로 입력하세요'; }, 500 + seq.length * gap));
    };
    pads.forEach(p => p.onclick = () => {
      if (lock || !alive) return;
      const i = +p.dataset.i; flash(i, 200);
      if (i !== seq[pos]){ alive = false; lock = true; p.classList.add('bad'); return setTimeout(() => end(false, `${seq.length - 1}단계까지 성공했어요. 목표는 ${GOAL}단계.`), 500); }
      pos++;
      if (pos === seq.length){
        lock = true;
        if (seq.length >= GOAL){ alive = false; return setTimeout(() => end(true, `${GOAL}단계 신호를 모두 동기화했어요.`), 400); }
        $('#sgMsg', el).textContent = '정확해요!'; timers.push(setTimeout(next, 700));
      }
    });
    next();
    return () => { alive = false; timers.forEach(clearTimeout); };
  },

  /* 임상 구역: 약품 분류 */
  pills(el, end){
    const KINDS = [['억제제', '#23b4e6'], ['진통제', '#e0432c'], ['영양제', '#ffcf1f']];
    const GOAL = 20, TIME = 30;
    let order = [0, 1, 2], cur = 0, score = 0, miss = 0, t0 = performance.now(), alive = true, lockT = 0, raf;
    el.innerHTML = `<div class="sg-hud"><span>분류 <b id="plS">0</b> / ${GOAL}</span><span class="sg-bar"><i id="plT"></i></span><span>실수 <b id="plM">0</b></span></div>
      <div class="pill-wrap"><div class="pill" id="pill"><i></i><span></span></div></div>
      <div class="pill-bins" id="bins"></div><p class="sg-tip">키보드 1 · 2 · 3 으로도 분류할 수 있어요. 보관함 순서는 가끔 바뀌어요.</p>`;
    const bins = $('#bins', el);
    const paintBins = () => { bins.innerHTML = order.map((k, i) => `<button class="bin" data-k="${k}" style="--c:${KINDS[k][1]}"><small>${i + 1}</small><b>${KINDS[k][0]}</b></button>`).join(''); bins.querySelectorAll('.bin').forEach(b => b.onclick = () => put(+b.dataset.k)); };
    const newPill = () => { cur = Math.floor(Math.random() * 3); const p = $('#pill', el); p.style.setProperty('--c', KINDS[cur][1]); p.querySelector('span').textContent = KINDS[cur][0]; p.classList.remove('pop'); void p.offsetWidth; p.classList.add('pop'); };
    const put = k => {
      if (!alive || performance.now() < lockT) return;
      if (k === cur){ score++; blip(520 + score * 12, .08); if (score % 6 === 0){ order.sort(() => Math.random() - .5); paintBins(); } newPill(); }
      else { miss++; score = Math.max(0, score - 1); blip(160, .2, 'sawtooth', .08); lockT = performance.now() + 450; $('#pill', el).classList.add('shake'); setTimeout(() => $('#pill', el) && $('#pill', el).classList.remove('shake'), 400); }
      $('#plS', el).textContent = score; $('#plM', el).textContent = miss;
    };
    const key = e => { const n = +e.key; if (n >= 1 && n <= 3) put(order[n - 1]); };
    document.addEventListener('keydown', key);
    const tick = () => {
      if (!alive) return;
      const left = TIME - (performance.now() - t0) / 1000;
      $('#plT', el).style.width = Math.max(0, left / TIME * 100) + '%';
      if (left <= 0){ alive = false; document.removeEventListener('keydown', key); return end(score >= GOAL, `${score}개 분류 · 실수 ${miss}회`); }
      raf = requestAnimationFrame(tick);
    };
    paintBins(); newPill(); tick();
    return () => { alive = false; cancelAnimationFrame(raf); document.removeEventListener('keydown', key); };
  },

  /* 훈련실: 사격 훈련 */
  aim(el, end){
    const GOAL = 25, TIME = 30;
    el.innerHTML = `<div class="sg-hud"><span>명중 <b id="amS">0</b> / ${GOAL}</span><span class="sg-bar"><i id="amT"></i></span><span>빗나감 <b id="amM">0</b></span></div>
      <div class="aim-field" id="field"></div><p class="sg-tip">표적이 사라지기 전에 누르세요. 시간이 지날수록 빨라져요.</p>`;
    const field = $('#field', el);
    let hit = 0, miss = 0, alive = true, t0 = performance.now(), last = 0, raf;
    field.onpointerdown = e => { if (e.target === field && alive){ miss++; $('#amM', el).textContent = miss; blip(140, .08, 'square', .05); } };
    const spawn = el2 => {
      const t = document.createElement('button'); t.className = 'target';
      const s = 54 - Math.min(18, hit * .6);
      t.style.cssText = `width:${s}px;height:${s}px;left:${6 + Math.random() * 88}%;top:${8 + Math.random() * 84}%;--life:${Math.max(.75, 1.5 - hit * .03)}s`;
      t.onpointerdown = e => { e.stopPropagation(); if (!alive) return; hit++; $('#amS', el).textContent = hit; blip(700 + hit * 10, .07, 'square', .06); t.classList.add('hit'); setTimeout(() => t.remove(), 180); };
      t.addEventListener('animationend', () => t.remove());
      field.appendChild(t);
    };
    const tick = now => {
      if (!alive) return;
      const el2 = (now - t0) / 1000, left = TIME - el2;
      $('#amT', el).style.width = Math.max(0, left / TIME * 100) + '%';
      if (left <= 0){ alive = false; field.innerHTML = ''; return end(hit >= GOAL, `명중 ${hit}발 · 빗나감 ${miss}발`); }
      if (now - last > Math.max(360, 760 - el2 * 14) && field.querySelectorAll('.target:not(.hit)').length < 3){ last = now; spawn(); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { alive = false; cancelAnimationFrame(raf); };
  },

  /* 보급 무기: 영점 조정 (타이밍) */
  calib(el, end){
    const TRIES = 10, GOAL = 7;
    el.innerHTML = `<div class="sg-hud"><span>성공 <b id="cbS">0</b> / ${GOAL}</span><span>남은 기회 <b id="cbL">${TRIES}</b></span></div>
      <div class="calib"><div class="cb-zone" id="zone"></div><div class="cb-needle" id="needle"></div><div class="cb-ticks"></div></div>
      <button class="btn cb-go" id="cbGo">조정 (Space)</button><p class="sg-tip">바늘이 노란 구간 안에 있을 때 멈추세요. 맞출수록 구간이 좁아지고 바늘이 빨라져요.</p>`;
    let ok = 0, tries = 0, alive = true, x = 0, dir = 1, speed = 55, zs = 0, zw = 22, raf, prev = performance.now(), pause = 0;
    const zone = $('#zone', el), needle = $('#needle', el);
    const newZone = () => { zw = Math.max(8, 22 - ok * 2); zs = 5 + Math.random() * (90 - zw); zone.style.left = zs + '%'; zone.style.width = zw + '%'; };
    const press = () => {
      if (!alive || pause) return;
      tries++; const good = x >= zs && x <= zs + zw;
      if (good){ ok++; blip(660 + ok * 40, .12, 'sine'); zone.classList.add('good'); } else { blip(170, .18, 'sawtooth', .07); zone.classList.add('bad'); }
      $('#cbS', el).textContent = ok; $('#cbL', el).textContent = TRIES - tries;
      pause = 1; setTimeout(() => { if (!alive) return; zone.classList.remove('good', 'bad'); pause = 0;
        if (ok >= GOAL || tries >= TRIES || TRIES - tries + ok < GOAL){ alive = false; return end(ok >= GOAL, `${tries}회 중 ${ok}회 성공`); }
        speed = 55 + ok * 9; newZone(); }, 500);
    };
    $('#cbGo', el).onclick = press;
    const key = e => { if (e.code === 'Space'){ e.preventDefault(); press(); } };
    document.addEventListener('keydown', key);
    const tick = now => {
      if (!alive) return;
      const dt = Math.min(.05, (now - prev) / 1000); prev = now;
      if (!pause){ x += dir * speed * dt; if (x > 100){ x = 100; dir = -1; } if (x < 0){ x = 0; dir = 1; } needle.style.left = x + '%'; }
      raf = requestAnimationFrame(tick);
    };
    newZone(); raf = requestAnimationFrame(tick);
    return () => { alive = false; cancelAnimationFrame(raf); document.removeEventListener('keydown', key); };
  },

  /* 식당: 배식 (주문 기억) */
  serve(el, end){
    const GOAL = 6, TIME = 45;
    const pick3 = (a, d) => { const s = [...new Set((a && a.length >= 3 ? a : d))].sort(() => Math.random() - .5).slice(0, 3); return s.length >= 3 ? s : d; };
    const C = DB.cafe || {};
    const CATS = [['MAIN', pick3(C.mains, ['카레', '볶음밥', '정식'])], ['SOUP', pick3(C.soups, ['미역국', '어묵탕', '된장국'])], ['SIDE', pick3(C.sides, ['계란말이', '샐러드', '김치'])]];
    el.innerHTML = `<div class="sg-hud"><span>배식 <b id="svS">0</b> / ${GOAL}</span><span class="sg-bar"><i id="svT"></i></span><span>오배식 <b id="svM">0</b></span></div>
      <div class="ticket" id="ticket"></div>
      <div class="tray">${CATS.map(([k, opts], ci) => `<div class="tray-row"><small>${k}</small>${opts.map((o, oi) => `<button data-c="${ci}" data-o="${oi}">${esc(o)}</button>`).join('')}</div>`).join('')}</div>
      <button class="btn sv-go" id="svGo">배식하기</button><p class="sg-tip">주문표는 잠깐만 보여요. 기억해서 식판을 채운 뒤 배식하세요.</p>`;
    let want = [], sel = [-1, -1, -1], ok = 0, bad = 0, alive = true, t0 = performance.now(), raf, hideT;
    const tk = $('#ticket', el);
    const order = () => {
      want = CATS.map(() => Math.floor(Math.random() * 3)); sel = [-1, -1, -1];
      el.querySelectorAll('.tray button').forEach(b => b.classList.remove('on'));
      tk.classList.remove('hide'); tk.innerHTML = `<small>ORDER #${String(ok + bad + 1).padStart(3, '0')}</small>${want.map((w, i) => `<b>${esc(CATS[i][1][w])}</b>`).join('')}`;
      clearTimeout(hideT); hideT = setTimeout(() => { tk.classList.add('hide'); tk.innerHTML = '<small>주문표를 떠올려 보세요</small><b>？</b><b>？</b><b>？</b>'; }, Math.max(1100, 2000 - ok * 150));
    };
    el.querySelectorAll('.tray button').forEach(b => b.onclick = () => {
      const c = +b.dataset.c; sel[c] = +b.dataset.o; blip(480 + c * 80, .06);
      el.querySelectorAll(`.tray button[data-c="${c}"]`).forEach(x => x.classList.toggle('on', x === b));
    });
    $('#svGo', el).onclick = () => {
      if (!alive || sel.includes(-1)) return;
      if (sel.every((v, i) => v === want[i])){ ok++; blip(784, .12, 'sine'); setTimeout(() => blip(1046, .15, 'sine'), 90); }
      else { bad++; blip(170, .25, 'sawtooth', .07); }
      $('#svS', el).textContent = ok; $('#svM', el).textContent = bad;
      if (ok >= GOAL){ alive = false; clearTimeout(hideT); return end(true, `주문 ${ok}건 배식 완료 · 오배식 ${bad}건`); }
      order();
    };
    const tick = now => {
      if (!alive) return;
      const left = TIME - (now - t0) / 1000;
      $('#svT', el).style.width = Math.max(0, left / TIME * 100) + '%';
      if (left <= 0){ alive = false; clearTimeout(hideT); return end(false, `시간 종료 · 배식 ${ok}건 / 목표 ${GOAL}건`); }
      raf = requestAnimationFrame(tick);
    };
    order(); raf = requestAnimationFrame(tick);
    return () => { alive = false; cancelAnimationFrame(raf); clearTimeout(hideT); };
  },

  /* 엔지니어링 부서: 회로(파이프) 회전 퍼즐 */
  pipes(el, end){
    const N = 5, NN = 1, E = 2, S = 4, W = 8;
    const D = [[0, -1, NN, S], [1, 0, E, W], [0, 1, S, NN], [-1, 0, W, E]];
    const rot = m => ((m << 1) | (m >> 3)) & 15;
    // 왼쪽 동력원 → 오른쪽 엔진: 열마다 세로로 움직인 뒤 오른쪽으로 한 칸 (항상 겹치지 않는 경로 = 반드시 풀 수 있음)
    const r0 = Math.floor(Math.random() * N);
    let path;
    do {
      path = []; let y = r0;
      for (let x = 0; x < N; x++){
        const ty = Math.floor(Math.random() * N);
        path.push([x, y]);
        while (y !== ty){ y += ty > y ? 1 : -1; path.push([x, y]); }
      }
    } while (path.length < 9);
    const r1 = path[path.length - 1][1];
    const grid = Array(N * N).fill(0);
    path.forEach(([x, y], i) => {
      let m = 0;
      const link = (p, q) => { if (!q) return 0; const d = D.find(([dx, dy]) => p[0] + dx === q[0] && p[1] + dy === q[1]); return d ? d[2] : 0; };
      m |= i === 0 ? W : link(path[i], path[i - 1]);
      m |= i === path.length - 1 ? E : link(path[i], path[i + 1]);
      grid[y * N + x] = m;
    });
    for (let i = 0; i < N * N; i++) if (!grid[i]) grid[i] = [NN | S, E | W, NN | E, E | S, NN | E | S][Math.floor(Math.random() * 5)];
    const sol = grid.slice();
    const reach = g2 => { const on = new Set(), st = []; if (g2[r0 * N] & W){ on.add(r0 * N); st.push(r0 * N); }
      while (st.length){ const i = st.pop(), x = i % N, y = (i / N) | 0;
        for (const [dx, dy, b, ob] of D){ if (!(g2[i] & b)) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue; const j = ny * N + nx; if (!on.has(j) && (g2[j] & ob)){ on.add(j); st.push(j); } } }
      return on.has(r1 * N + N - 1) && (g2[r1 * N + N - 1] & E); };
    if (!reach(sol)) return SHIP_RUN.pipes(el, end);   // 안전장치: 풀 수 없는 판은 버리고 다시 생성
    for (let i = 0; i < N * N; i++){ let k = Math.floor(Math.random() * 4); if (i === path[0][1] * N + path[0][0] && k === 0) k = 1; for (let j = 0; j < k; j++) grid[i] = rot(grid[i]); }
    let moves = 0, alive = true;
    el.innerHTML = `<div class="sg-hud"><span>회전 <b id="ppM">0</b></span><span id="ppMsg">동력이 끊겼어요</span></div>
      <div class="pipes-wrap"><span class="pp-src" style="top:${(r0 + .5) / N * 100}%">⚡</span>
      <div class="pipes" id="pipes" style="--n:${N}">${grid.map((_, i) => `<button data-i="${i}"></button>`).join('')}</div>
      <span class="pp-dst" style="top:${(r1 + .5) / N * 100}%">⚙</span></div>
      <p class="sg-tip">칸을 누르면 시계 방향으로 90° 돌아가요. 왼쪽 동력원에서 오른쪽 엔진까지 이어 주세요.</p>`;
    const cells = [...el.querySelectorAll('#pipes button')];
    const svg = m => `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="4.5"/>${D.map(([dx, dy, b]) => m & b ? `<line x1="20" y1="20" x2="${20 + dx * 20}" y2="${20 + dy * 20}"/>` : '').join('')}</svg>`;
    const flow = () => {
      const on = new Set(); const st = [];
      const s0 = r0 * N; if (grid[s0] & W){ on.add(s0); st.push(s0); }
      while (st.length){ const i = st.pop(), x = i % N, y = (i / N) | 0;
        for (const [dx, dy, b, ob] of D){ if (!(grid[i] & b)) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue; const j = ny * N + nx; if (!on.has(j) && (grid[j] & ob)){ on.add(j); st.push(j); } } }
      return on;
    };
    const paint = () => {
      const on = flow(); cells.forEach((c, i) => { c.innerHTML = svg(grid[i]); c.classList.toggle('on', on.has(i)); });
      const done = on.has(r1 * N + N - 1) && (grid[r1 * N + N - 1] & E);
      $('#ppMsg', el).textContent = done ? '동력 연결 완료!' : `동력 흐름 ${on.size}칸`;
      return done;
    };
    cells.forEach(c => c.onclick = () => {
      if (!alive) return; const i = +c.dataset.i; grid[i] = rot(grid[i]); moves++; $('#ppM', el).textContent = moves; blip(300 + Math.random() * 60, .05, 'square', .04);
      if (paint()){ alive = false; el.querySelector('.pipes-wrap').classList.add('solved'); setTimeout(() => end(true, `${moves}번 회전해서 회로를 복구했어요.`), 700); }
    });
    if (paint()){ grid[r0 * N] = rot(grid[r0 * N]); paint(); }
    el._dbg = { grid, sol };
    return () => { alive = false; };
  },

  /* 갑판: 수기 신호 전달 (보이는 화살표를 빠르게 입력) */
  relay(el, end){
    const GOAL = 10, TIME = 40, AR = { U: '↑', R: '→', D: '↓', L: '←' }, KEYS = { ArrowUp: 'U', ArrowRight: 'R', ArrowDown: 'D', ArrowLeft: 'L' };
    el.innerHTML = `<div class="sg-hud"><span>전달 <b id="rlS">0</b> / ${GOAL}</span><span class="sg-bar"><i id="rlT"></i></span><span>실수 <b id="rlM">0</b></span></div>
      <div class="relay-seq" id="rlSeq"></div>
      <div class="relay-pad">${['U', 'L', 'D', 'R'].map(k => `<button data-k="${k}" class="rp-${k}">${AR[k]}</button>`).join('')}</div>
      <p class="sg-tip">보이는 신호를 왼쪽부터 순서대로 입력하세요. 키보드 방향키도 돼요. 틀리면 그 신호를 처음부터 다시.</p>`;
    let seq = [], pos = 0, ok = 0, bad = 0, alive = true, t0 = performance.now(), raf;
    const paint = () => { $('#rlSeq', el).innerHTML = seq.map((k, i) => `<span class="${i < pos ? 'ok' : i === pos ? 'cur' : ''}">${AR[k]}</span>`).join(''); };
    const next = () => { const n = Math.min(6, 3 + Math.floor(ok / 3)); seq = [...Array(n)].map(() => 'URDL'[Math.floor(Math.random() * 4)]); pos = 0; paint(); };
    const hit = k => {
      if (!alive) return;
      if (k === seq[pos]){ pos++; blip(500 + pos * 70, .06); if (pos === seq.length){ ok++; $('#rlS', el).textContent = ok; blip(1040, .14, 'sine');
        if (ok >= GOAL){ alive = false; return end(true, `신호 ${ok}개 전달 · 실수 ${bad}회`); } next(); } else paint(); }
      else { bad++; $('#rlM', el).textContent = bad; pos = 0; paint(); blip(160, .2, 'sawtooth', .07); $('#rlSeq', el).classList.remove('shake'); void el.offsetWidth; $('#rlSeq', el).classList.add('shake'); }
    };
    el.querySelectorAll('.relay-pad button').forEach(b => b.onclick = () => hit(b.dataset.k));
    const key = e => { if (KEYS[e.key]){ e.preventDefault(); hit(KEYS[e.key]); } };
    document.addEventListener('keydown', key);
    const tick = now => { if (!alive) return; const left = TIME - (now - t0) / 1000; $('#rlT', el).style.width = Math.max(0, left / TIME * 100) + '%';
      if (left <= 0){ alive = false; document.removeEventListener('keydown', key); return end(false, `시간 종료 · 신호 ${ok}개 / 목표 ${GOAL}개`); } raf = requestAnimationFrame(tick); };
    next(); raf = requestAnimationFrame(tick);
    return () => { alive = false; cancelAnimationFrame(raf); document.removeEventListener('keydown', key); };
  },

  /* 사무소: 서류 결재 (규칙: 서명 있음 + 기한 남음 → 승인) */
  docs(el, end){
    const GOAL = 12, TIME = 45, NAMES = DB.ops.length ? DB.ops.map(o => o.name) : ['하늘빛', '노바', '에코', '바크'], DEPS = ['의료부', '공학부', '후방 지원', '인사부', '작전부', '구매부'];
    el.innerHTML = `<div class="sg-hud"><span>처리 <b id="dcS">0</b> / ${GOAL}</span><span class="sg-bar"><i id="dcT"></i></span><span>오처리 <b id="dcM">0</b></span></div>
      <div class="doc-rule">규칙 · <b>서명이 있고</b> <b>기한이 남은</b> 서류만 승인</div>
      <div class="doc-card" id="doc"></div>
      <div class="doc-btns"><button class="btn dark" data-a="0">✕ 반려 (←)</button><button class="btn" data-a="1">✔ 승인 (→)</button></div>`;
    let cur, ok = 0, bad = 0, alive = true, t0 = performance.now(), raf, lockT = 0;
    const next = () => {
      const sign = Math.random() < .7, due = Math.random() < .72;
      cur = { sign, due, good: sign && due };
      const d = $('#doc', el);
      d.innerHTML = `<small>No.${String(1000 + Math.floor(Math.random() * 9000))}</small><b>${rpick([ '장비 구매 요청서', '휴가 신청서', '외근 보고서', '예산 집행서', '시설 수리 요청', '연구 협조 요청' ])}</b>
        <dl><dt>신청</dt><dd>${esc(rpick(NAMES))} · ${rpick(DEPS)}</dd><dt>기한</dt><dd class="${due ? '' : 'bad'}">${due ? 'D-' + (1 + Math.floor(Math.random() * 9)) : '기한 만료'}</dd>
        <dt>서명</dt><dd class="${sign ? '' : 'bad'}">${sign ? '<span class="sig">' + esc(rpick(NAMES)) + '</span>' : '— 없음 —'}</dd></dl>`;
      d.classList.remove('pop'); void d.offsetWidth; d.classList.add('pop');
    };
    const act = a => {
      if (!alive || performance.now() < lockT) return;
      if ((a === 1) === cur.good){ ok++; blip(a ? 760 : 520, .08); $('#dcS', el).textContent = ok; if (ok >= GOAL){ alive = false; return end(true, `서류 ${ok}건 처리 · 오처리 ${bad}건`); } next(); }
      else { bad++; ok = Math.max(0, ok - 1); $('#dcS', el).textContent = ok; $('#dcM', el).textContent = bad; blip(160, .22, 'sawtooth', .07); lockT = performance.now() + 500; $('#doc', el).classList.add('shake'); setTimeout(() => { const d = $('#doc', el); d && d.classList.remove('shake'); next(); }, 420); }
    };
    el.querySelectorAll('.doc-btns button').forEach(b => b.onclick = () => act(+b.dataset.a));
    const key = e => { if (e.key === 'ArrowLeft') act(0); if (e.key === 'ArrowRight') act(1); };
    document.addEventListener('keydown', key);
    const tick = now => { if (!alive) return; const left = TIME - (now - t0) / 1000; $('#dcT', el).style.width = Math.max(0, left / TIME * 100) + '%';
      if (left <= 0){ alive = false; document.removeEventListener('keydown', key); return end(false, `시간 종료 · ${ok}건 / 목표 ${GOAL}건`); } raf = requestAnimationFrame(tick); };
    next(); raf = requestAnimationFrame(tick);
    return () => { alive = false; cancelAnimationFrame(raf); document.removeEventListener('keydown', key); };
  },

  /* 응접실: 8퍼즐 (완성 상태에서 무작위로 밀어 섞음 → 항상 풀 수 있음) */
  slide(el, end){
    const N = 3, goal = [1, 2, 3, 4, 5, 6, 7, 8, 0];
    let b = goal.slice(), moves = 0, alive = true, last = -1;
    const nb = i => [i - N, i + N, i % N ? i - 1 : -1, i % N < N - 1 ? i + 1 : -1].filter(j => j >= 0 && j < N * N);
    do { b = goal.slice(); last = -1; for (let k = 0; k < 60; k++){ const z = b.indexOf(0), opts = nb(z).filter(j => j !== last), j = opts[Math.floor(Math.random() * opts.length)]; [b[z], b[j]] = [b[j], b[z]]; last = z; } }
    while (b.every((v, i) => v === goal[i]));
    const TEA = ['☕', '🍵', '🍰', '🍪', '🥐', '🍮', '🧁', '🍩'];
    el.innerHTML = `<div class="sg-hud"><span>이동 <b id="slM">0</b></span><span id="slMsg">빈칸 옆 타일을 눌러 밀어요</span></div>
      <div class="slide" id="slide"></div><p class="sg-tip">왼쪽 위부터 1 → 8 순서로, 오른쪽 아래가 빈칸이 되게 정리하세요.</p>`;
    const paint = () => {
      $('#slide', el).innerHTML = b.map((v, i) => v ? `<button data-i="${i}" class="${v === goal[i] ? 'ok' : ''}"><i>${TEA[v - 1]}</i><b>${v}</b></button>` : '<span></span>').join('');
      el.querySelectorAll('#slide button').forEach(t => t.onclick = () => {
        if (!alive) return; const i = +t.dataset.i, z = b.indexOf(0); if (!nb(z).includes(i)) return;
        [b[z], b[i]] = [b[i], b[z]]; moves++; $('#slM', el).textContent = moves; blip(420 + b[z] * 30, .05); paint();
        if (b.every((v, k) => v === goal[k])){ alive = false; $('#slide', el).classList.add('solved'); setTimeout(() => end(true, `${moves}번 움직여 다과를 정리했어요.`), 600); }
      });
    };
    paint();
    return () => { alive = false; };
  },

  /* 부서 사무소: 1~16 순서대로 찾기 */
  schulte(el, end){
    const N = 16, TIME = 40;
    const nums = shuffle([...Array(N).keys()].map(i => i + 1), Math.random);
    let want = 1, alive = true, t0 = performance.now(), raf, miss = 0;
    el.innerHTML = `<div class="sg-hud"><span>다음 <b id="scN">1</b></span><span class="sg-bar"><i id="scT"></i></span><span>잘못 누름 <b id="scM">0</b></span></div>
      <div class="schulte">${nums.map(n => `<button data-n="${n}" style="--r:${(Math.random() - .5) * 8}deg">${n}</button>`).join('')}</div><p class="sg-tip">흩어진 보고서 번호를 1부터 16까지 순서대로 누르세요.</p>`;
    el.querySelectorAll('.schulte button').forEach(bt => bt.onclick = () => {
      if (!alive) return; const n = +bt.dataset.n;
      if (n === want){ bt.classList.add('done'); blip(400 + n * 25, .06); want++; $('#scN', el).textContent = Math.min(N, want);
        if (want > N){ alive = false; return end(true, `${((performance.now() - t0) / 1000).toFixed(1)}초 만에 정리 · 잘못 누름 ${miss}회`); } }
      else if (!bt.classList.contains('done')){ miss++; $('#scM', el).textContent = miss; blip(160, .15, 'sawtooth', .06); bt.classList.add('bad'); setTimeout(() => bt.classList.remove('bad'), 300); }
    });
    const tick = now => { if (!alive) return; const left = TIME - (now - t0) / 1000; $('#scT', el).style.width = Math.max(0, left / TIME * 100) + '%';
      if (left <= 0){ alive = false; return end(false, `시간 종료 · ${want - 1}번까지 찾았어요`); } raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => { alive = false; cancelAnimationFrame(raf); };
  },

  /* 무역소: 개당 가격이 더 싼 거래 고르기 */
  trade(el, end){
    const GOAL = 12, TIME = 40, GOODS = DB.shop.filter(x => x.name).map(x => x.name);
    el.innerHTML = `<div class="sg-hud"><span>성공 <b id="trS">0</b> / ${GOAL}</span><span class="sg-bar"><i id="trT"></i></span><span>실수 <b id="trM">0</b></span></div>
      <div class="trade-q" id="trQ"></div><div class="trade-offers" id="trO"></div><p class="sg-tip">같은 물건을 살 때 개당 가격이 더 싼 쪽을 고르세요. 키보드 ← → 도 돼요.</p>`;
    let ok = 0, bad = 0, alive = true, t0 = performance.now(), raf, best = 0, lockT = 0;
    const next = () => {
      const unit = 3 + Math.floor(Math.random() * 18), qa = 2 + Math.floor(Math.random() * 9);
      let qb; do { qb = 2 + Math.floor(Math.random() * 9); } while (qb === qa);
      const cheap = unit, dear = Math.round(unit * (1.15 + Math.random() * .35) * 10) / 10;
      best = Math.random() < .5 ? 0 : 1;
      const offers = [0, 1].map(i => { const q = i ? qb : qa, u = i === best ? cheap : dear; return { q, t: Math.round(q * u) }; });
      // 반올림 뒤에도 더 싼 쪽이 확실한지 확인
      if (offers[best].t / offers[best].q >= offers[1 - best].t / offers[1 - best].q) return next();
      $('#trQ', el).textContent = (GOODS.length ? rpick(GOODS) : '원석 조각') + ' 구매';
      $('#trO', el).innerHTML = offers.map((o, i) => `<button data-i="${i}"><small>${i ? '거래처 B' : '거래처 A'}</small><b>${o.q}개</b><span>${LMD}${o.t.toLocaleString()}</span></button>`).join('');
      el.querySelectorAll('#trO button').forEach(bt => bt.onclick = () => choose(+bt.dataset.i));
    };
    const choose = i => {
      if (!alive || performance.now() < lockT) return;
      if (i === best){ ok++; blip(700, .08); $('#trS', el).textContent = ok; if (ok >= GOAL){ alive = false; return end(true, `좋은 거래 ${ok}건 · 실수 ${bad}건`); } next(); }
      else { bad++; ok = Math.max(0, ok - 1); $('#trS', el).textContent = ok; $('#trM', el).textContent = bad; blip(160, .2, 'sawtooth', .07); lockT = performance.now() + 450; setTimeout(next, 420); }
    };
    const key = e => { if (e.key === 'ArrowLeft') choose(0); if (e.key === 'ArrowRight') choose(1); };
    document.addEventListener('keydown', key);
    const tick = now => { if (!alive) return; const left = TIME - (now - t0) / 1000; $('#trT', el).style.width = Math.max(0, left / TIME * 100) + '%';
      if (left <= 0){ alive = false; document.removeEventListener('keydown', key); return end(false, `시간 종료 · ${ok}건 / 목표 ${GOAL}건`); } raf = requestAnimationFrame(tick); };
    next(); raf = requestAnimationFrame(tick);
    return () => { alive = false; cancelAnimationFrame(raf); document.removeEventListener('keydown', key); };
  },

  /* 제조소: 상자 골라 주문 수량 정확히 맞추기 (정답 조합을 먼저 만들고 문제를 냄 → 항상 풀 수 있음) */
  crate(el, end){
    const GOAL = 5, TIME = 60;
    el.innerHTML = `<div class="sg-hud"><span>완료 <b id="crS">0</b> / ${GOAL}</span><span class="sg-bar"><i id="crT"></i></span></div>
      <div class="crate-target"><small>주문 수량</small><b id="crG"></b><span>선택 <em id="crC">0</em></span></div>
      <div class="crates" id="crB"></div><div class="crate-act"><button class="btn dark" id="crR">선택 비우기</button><button class="btn" id="crGo">출고</button></div>
      <p class="sg-tip">상자 여러 개를 골라 숫자 합이 주문 수량과 딱 맞게 출고하세요.</p>`;
    let ok = 0, alive = true, t0 = performance.now(), raf, target = 0, boxes = [], sel = new Set();
    const next = () => {
      boxes = [...Array(7)].map(() => 2 + Math.floor(Math.random() * 14));
      const k = 2 + Math.floor(Math.random() * 2), idx = shuffle([...boxes.keys()], Math.random).slice(0, k);
      target = idx.reduce((a, i) => a + boxes[i], 0); sel = new Set();
      $('#crG', el).textContent = target; paint();
    };
    const paint = () => {
      $('#crC', el).textContent = [...sel].reduce((a, i) => a + boxes[i], 0);
      $('#crB', el).innerHTML = boxes.map((v, i) => `<button data-i="${i}" class="${sel.has(i) ? 'on' : ''}"><span>📦</span><b>${v}</b></button>`).join('');
      el.querySelectorAll('#crB button').forEach(bt => bt.onclick = () => { const i = +bt.dataset.i; sel.has(i) ? sel.delete(i) : sel.add(i); blip(380 + boxes[i] * 20, .05); paint(); });
    };
    $('#crR', el).onclick = () => { sel = new Set(); paint(); };
    $('#crGo', el).onclick = () => {
      if (!alive) return;
      const sum = [...sel].reduce((a, i) => a + boxes[i], 0);
      if (sum === target){ ok++; $('#crS', el).textContent = ok; blip(784, .1, 'sine'); setTimeout(() => blip(1046, .14, 'sine'), 80); if (ok >= GOAL){ alive = false; return end(true, `주문 ${ok}건 출고 완료`); } next(); }
      else { blip(160, .2, 'sawtooth', .07); const c = $('.crate-target', el); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); }
    };
    const tick = now => { if (!alive) return; const left = TIME - (now - t0) / 1000; $('#crT', el).style.width = Math.max(0, left / TIME * 100) + '%';
      if (left <= 0){ alive = false; return end(false, `시간 종료 · ${ok}건 / 목표 ${GOAL}건`); } raf = requestAnimationFrame(tick); };
    next(); raf = requestAnimationFrame(tick);
    return () => { alive = false; cancelAnimationFrame(raf); };
  },

  /* 발전소: 누르고 있으면 출력이 오르고, 떼면 내려감. 안정 구간에 머문 시간 누적 */
  power(el, end){
    const NEED = 15, TIME = 30;
    el.innerHTML = `<div class="sg-hud"><span>안정 유지 <b id="pwK">0.0</b> / ${NEED}초</span><span class="sg-bar"><i id="pwT"></i></span></div>
      <div class="power"><div class="pw-gauge"><div class="pw-zone" id="pwZ"></div><div class="pw-fill" id="pwF"></div><span class="pw-val" id="pwV"></span></div>
      <button class="btn pw-btn" id="pwB">누르고 있으면 출력 ↑</button></div>
      <p class="sg-tip">버튼(또는 Space)을 누르고 있으면 출력이 올라가고, 떼면 내려가요. 노란 안정 구간은 조금씩 움직여요.</p>`;
    let v = 30, vel = 0, hold = false, keep = 0, alive = true, t0 = performance.now(), prev = t0, raf, zc = 55, zt = 55, zw = 18;
    const b = $('#pwB', el);
    const on = e => { e && e.preventDefault(); hold = true; b.classList.add('on'); }, off = () => { hold = false; b.classList.remove('on'); };
    b.addEventListener('pointerdown', on); addEventListener('pointerup', off); b.addEventListener('pointerleave', off);
    const kd = e => { if (e.code === 'Space'){ e.preventDefault(); on(); } }, ku = e => { if (e.code === 'Space') off(); };
    document.addEventListener('keydown', kd); document.addEventListener('keyup', ku);
    const tick = now => {
      if (!alive) return;
      const dt = Math.min(.05, (now - prev) / 1000); prev = now;
      const el2 = (now - t0) / 1000, left = TIME - el2;
      vel += (hold ? 70 : -55) * dt + (Math.random() - .5) * 40 * dt; vel *= Math.pow(.25, dt); v = Math.max(0, Math.min(100, v + vel * dt * 3));
      if (Math.random() < dt * .6) zt = 25 + Math.random() * 55; zc += (zt - zc) * dt * .8;
      const inZone = Math.abs(v - zc) <= zw / 2; if (inZone) keep += dt;
      $('#pwZ', el).style.bottom = (zc - zw / 2) + '%'; $('#pwZ', el).style.height = zw + '%';
      $('#pwF', el).style.height = v + '%'; $('#pwF', el).classList.toggle('in', inZone);
      $('#pwV', el).textContent = Math.round(v) + '%'; $('#pwK', el).textContent = keep.toFixed(1);
      $('#pwT', el).style.width = Math.max(0, left / TIME * 100) + '%';
      if (keep >= NEED){ cleanup(); return end(true, `${el2.toFixed(1)}초 만에 출력을 안정시켰어요.`); }
      if (left <= 0){ cleanup(); return end(false, `안정 유지 ${keep.toFixed(1)}초 / 목표 ${NEED}초`); }
      raf = requestAnimationFrame(tick);
    };
    const cleanup = () => { alive = false; cancelAnimationFrame(raf); removeEventListener('pointerup', off); document.removeEventListener('keydown', kd); document.removeEventListener('keyup', ku); };
    raf = requestAnimationFrame(tick);
    return cleanup;
  },
};

/* ======================= CAFETERIA ======================= */
function mealFor(key){
  const c = DB.cafe, r = rng('cafe|' + key);
  const p = a => (a && a.length) ? pick(a, r) : '—';
  return { main: p(c.mains), side: p(c.sides), soup: p(c.soups), dessert: p(c.desserts), note: p(c.notices),
           chef: DB.ops.length ? pick(DB.ops, r).name : '조리 담당' };
}
function renderCafe(body){
  const t = TODAY, m = mealFor(t.key);
  const mon = t.d - ((t.dow + 6) % 7);
  const week = [...Array(7).keys()].map(i => {
    const k = keyOf(t.y, t.m, mon + i), [yy, mm, dd] = k.split('-').map(Number);
    return { k, mm, dd, dow: dowOf(yy, mm, dd), meal: mealFor(k) };
  });
  body.innerHTML = `
  <div class="cafe">
    <div class="menu-board">
      <h2>오늘의 메뉴 <small>${t.m}/${t.d} (${DOW_KO[t.dow]})</small></h2>
      <div class="menu-row"><span class="k">MAIN</span><span class="v">${esc(m.main)}</span></div>
      <div class="menu-row"><span class="k">SOUP</span><span class="v">${esc(m.soup)}</span></div>
      <div class="menu-row"><span class="k">SIDE</span><span class="v">${esc(m.side)}</span></div>
      <div class="menu-row"><span class="k">DESSERT</span><span class="v">${esc(m.dessert)}</span></div>
      <div class="menu-note">※ ${esc(m.note)}</div>
      <div class="menu-chef">오늘의 조리 담당 · ${esc(m.chef)}</div>
    </div>
    <div class="panel">
      <div class="panel-h"><b>주간 식단표</b><small>WEEKLY MENU</small></div>
      <div class="week">${week.map(w => `
        <div class="week-row ${w.k === t.key ? 'today' : ''}">
          <span class="dd">${pad(w.mm)}.${pad(w.dd)}<small>${DOW_EN[w.dow]}</small></span>
          <span class="mm">${esc(w.meal.main)} <span>· ${esc(w.meal.soup)} · ${esc(w.meal.dessert)}</span></span>
        </div>`).join('')}</div>
    </div>
  </div>`;
}

/* ======================= QUARTERS ======================= */
const STATUSES = [
  { t: '재실', c: '#7bd16b' }, { t: '재실', c: '#7bd16b' }, { t: '외출 중', c: '#c9ccd0' },
  { t: '임무 중', c: '#e0432c' }, { t: '수면 중', c: '#7a8cff' }, { t: '방해 금지', c: '#ff8a3d' },
  { t: '훈련실에 있음', c: '#23b4e6' }, { t: '식당에 있음', c: '#ffcf1f' },
];
function statusOf(op, i){
  if (ASSIST && op.name === ASSIST.name) return { t: '어시스턴트 근무 중', c: '#ffcf1f' };
  if (op.bday && op.bday.m === TODAY.m && op.bday.d === TODAY.d) return { t: '생일 파티 중 🎂', c: '#ff6fa8' };
  return pick(STATUSES, rng(`room|${TODAY.key}|${op.name}|${i}`));
}
let roomView = { by: 'job', pick: '' };
function renderRooms(body){
  if (!DB.ops.length){ body.innerHTML = '<p class="empty">오퍼레이터 목록이 비어 있습니다.</p>'; return; }
  const key = roomView.by === 'job' ? 'job' : 'faction';
  const NONE = roomView.by === 'job' ? '직군 미정' : '진영 미정';
  const order = roomView.by === 'job' ? JOBS.map(j => j[0]) : [];
  const groups = {};
  // 직군이 여럿이면 해당하는 직군 칸마다 모두 나옴
  DB.ops.forEach((o, i) => { const gs = key === 'job' ? (o.jobs && o.jobs.length ? o.jobs : [NONE]) : [o[key] || NONE]; gs.forEach(g => (groups[g] = groups[g] || []).push(i)); });
  const names = Object.keys(groups).sort((x, y) => {
    if (x === NONE) return 1; if (y === NONE) return -1;
    const ix = order.indexOf(x), iy = order.indexOf(y);
    if (ix > -1 || iy > -1) return (ix < 0 ? 99 : ix) - (iy < 0 ? 99 : iy);
    return x.localeCompare(y, 'ko');
  });
  if (roomView.pick && !groups[roomView.pick]) roomView.pick = '';
  const shown = roomView.pick ? [roomView.pick] : names;
  const door = i => {
    const o = DB.ops[i], s = statusOf(o, i);
    const no = `${String.fromCharCode(65 + Math.floor(i / 12))}-${pad(i % 12 + 1)}`;
    return `<button class="door ${ASSIST && o.name === ASSIST.name ? 'assistant' : ''}" data-i="${i}" style="--chip:${esc(o.color)}">
      <span class="no">ROOM ${no}</span>
      <span class="plate">${esc(o.name)}</span>
      <span class="tag2">${esc(roomView.by === 'job' ? (o.faction || '') : (o.job || ''))}</span>
      <span class="st" style="--c:${s.c}"><i></i>${esc(s.t)}</span>
    </button>`;
  };
  body.innerHTML = `
  <div class="room-filter">
    <div class="rf-by"><button data-by="job" class="${roomView.by === 'job' ? 'on' : ''}">직군별</button><button data-by="faction" class="${roomView.by === 'faction' ? 'on' : ''}">소속(진영)별</button></div>
    <div class="rf-chips"><button data-p="" class="${!roomView.pick ? 'on' : ''}">전체 <i>${DB.ops.length}</i></button>${names.map(n => `<button data-p="${esc(n)}" class="${roomView.pick === n ? 'on' : ''}">${esc(n)} <i>${groups[n].length}</i></button>`).join('')}</div>
  </div>
  ${shown.map(n => `<section class="room-group"><h3><b>${esc(n)}</b><small>${groups[n].length}명</small></h3><div class="rooms">${groups[n].map(door).join('')}</div></section>`).join('')}`;
  body.querySelectorAll('.rf-by button').forEach(b => b.onclick = () => { roomView = { by: b.dataset.by, pick: '' }; renderRooms(body); });
  body.querySelectorAll('.rf-chips button').forEach(b => b.onclick = () => { roomView.pick = b.dataset.p; renderRooms(body); });
  body.querySelectorAll('.door').forEach(d => d.onclick = () => openRoom(+d.dataset.i));
}
function openRoom(i){
  const o = DB.ops[i], s = statusOf(o, i);
  const line = o.lines.length ? pick(o.lines, rng(`roomline|${TODAY.key}|${o.name}`)) : '';
  const m = document.createElement('div');
  m.className = 'room-modal';
  m.innerHTML = `
    <div class="room-card">
      <div class="pic room-pic">${faceHTML(o, 'body-fit', 0.5, 0.15, 0.3, 0.075)}</div>
      <div class="info">
        <small>${esc(o.en || 'OPERATOR')}</small>
        <h3>${esc(o.name)}</h3>
        <div class="cls">${esc(o.cls || '')}${o.origin ? ` · 출신 ${esc(o.origin)}` : ''}${o.bday ? ` · 생일 ${o.bday.m}월 ${o.bday.d}일` : ''}</div>
        <div class="stline">현재 상태 · ${esc(s.t)}</div>
        ${line ? `<blockquote>${esc(line)}</blockquote>` : ''}
      </div>
      <button class="x" aria-label="닫기">✕</button>
    </div>`;
  const close = () => { m.remove(); removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  m.onclick = e => { if (e.target === m || e.target.closest('.x')) close(); };
  addEventListener('keydown', onKey);
  document.body.appendChild(m);
  const fi = $('img.ff', m); if (fi && fi.complete && fi.naturalWidth) faceFit(fi);
}

/* ======================= BGM ======================= */
const BGM = (() => {
  const KEY = 'ri_bgm_v1';
  let tracks = [], idx = 0, playing = false, ducked = false, yt = null, ytReady = null, audio = new Audio();
  let st = { idx: 0, vol: CFG.BGM_VOLUME };
  try { Object.assign(st, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e){}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ idx, vol: st.vol })); } catch (e){} };
  const el = () => $('#bgm');
  const ytId = url => { const m = String(url).match(/(?:youtu\.be\/|v=|\/embed\/|\/shorts\/)([\w-]{11})/); return m ? m[1] : null; };
  const isYT = t => !!ytId(t.url);
  const vol = () => (ducked ? st.vol * 0.25 : st.vol);

  function loadYT(){
    if (ytReady) return ytReady;
    ytReady = new Promise(res => {
      window.onYouTubeIframeAPIReady = () => {
        yt = new YT.Player('bgmYT', { width: 1, height: 1, playerVars: { playsinline: 1, controls: 0 },
          events: { onReady: () => res(yt), onStateChange: e => { if (e.data === 0) next(); } } });
      };
      const sc = document.createElement('script'); sc.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(sc);
    });
    return ytReady;
  }
  function applyVol(){
    audio.volume = vol() / 100;
    if (yt && yt.setVolume) yt.setVolume(vol());
  }
  function setTitle(){
    const t = tracks[idx], span = $('#bgmTitle');
    if (!span) return;
    const name = t ? (t.title || '이름 없는 곡') : 'BGM 없음';
    span.textContent = name; span.classList.remove('scroll');
    if (name.length > 12){ span.textContent = name + '   ·   ' + name; span.classList.add('scroll'); }
    span.parentElement.title = name;
  }
  function ui(){ const b = el(); if (b){ b.classList.toggle('playing', playing); b.classList.toggle('empty', !tracks.length); } }
  function stopAll(){ audio.pause(); if (yt && yt.pauseVideo) yt.pauseVideo(); }
  async function play(){
    if (!tracks.length) return;
    const t = tracks[idx];
    stopAll(); playing = true; ui(); setTitle();
    if (isYT(t)){
      const p = await loadYT();
      if (!playing || tracks[idx] !== t) return;
      applyVol();
      p.loadVideoById(ytId(t.url));
    } else {
      if (audio.dataset.src !== t.url){ audio.src = t.url; audio.dataset.src = t.url; }
      applyVol();
      audio.play().catch(() => { playing = false; ui(); });
    }
  }
  function pause(){ playing = false; stopAll(); ui(); }
  function go(d){
    if (!tracks.length) return;
    idx = CFG.BGM_SHUFFLE && tracks.length > 2 && d > 0
      ? (idx + 1 + Math.floor(Math.random() * (tracks.length - 1))) % tracks.length
      : (idx + d + tracks.length) % tracks.length;
    save(); setTitle();
    if (playing) play();
  }
  function next(){ go(1); }
  audio.addEventListener('ended', () => { tracks.length === 1 ? (audio.currentTime = 0, audio.play().catch(() => {})) : next(); });
  audio.addEventListener('error', () => { if (playing && tracks.length > 1) setTimeout(next, 800); else { playing = false; ui(); } });

  return {
    init(list){
      tracks = list; idx = Math.min(st.idx || 0, Math.max(0, tracks.length - 1));
      setTitle(); ui();
      const v = $('#bgmVol'); if (v){ v.value = st.vol; v.oninput = () => { st.vol = +v.value; applyVol(); save(); }; }
      $('#bgmPlay') && ($('#bgmPlay').onclick = () => (playing ? pause() : play()));
      $('#bgmNext') && ($('#bgmNext').onclick = () => go(1));
      $('#bgmPrev') && ($('#bgmPrev').onclick = () => go(-1));
      if (tracks.some(isYT)) loadYT();
    },
    play, pause,
    duck(on){ ducked = on; applyVol(); },
  };
})();

/* ======================= WEATHER ======================= */
const W_ICONS = {
  sun: '<circle cx="24" cy="24" r="8" fill="currentColor"/><g stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M24 4v6M24 38v6M4 24h6M38 24h6M10 10l4 4M34 34l4 4M10 38l4-4M34 14l4-4"/></g>',
  cloudsun: '<circle cx="17" cy="17" r="7" fill="currentColor"/><g stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M17 3v4M3 17h4M7 7l3 3M27 7l-3 3"/></g><path d="M15 38h22a8 8 0 0 0 0-16 11 11 0 0 0-21 4 6 6 0 0 0-1 12Z" fill="#cfd3d9"/>',
  cloud: '<path d="M12 36h26a9 9 0 0 0 0-18 12 12 0 0 0-23 4 7 7 0 0 0-3 14Z" fill="#cfd3d9"/>',
  rain: '<path d="M12 28h26a9 9 0 0 0 0-18 12 12 0 0 0-23 4 7 7 0 0 0-3 14Z" fill="#cfd3d9"/><g stroke="#23b4e6" stroke-width="3" stroke-linecap="round"><path d="M16 34l-3 7M26 34l-3 7M36 34l-3 7"/></g>',
  storm: '<path d="M12 26h26a9 9 0 0 0 0-18 12 12 0 0 0-23 4 7 7 0 0 0-3 14Z" fill="#9aa0a8"/><path d="M25 26l-6 10h6l-4 10 11-14h-6l4-6Z" fill="currentColor"/>',
  snow: '<g stroke="#fff" stroke-width="2.6" stroke-linecap="round"><path d="M24 6v36M8.4 15l31.2 18M8.4 33l31.2-18M20 9l4 4 4-4M20 39l4-4 4 4"/></g>',
  fog: '<g stroke="#cfd3d9" stroke-width="3.4" stroke-linecap="round"><path d="M8 16h32M4 24h36M10 32h30M14 40h22"/></g>',
  sand: '<g stroke="currentColor" stroke-width="3" stroke-linecap="round" fill="none"><path d="M4 16h26a5 5 0 1 0-5-5M4 26h34a5 5 0 1 1-5 5M8 36h16"/></g><g fill="#d79b12"><circle cx="40" cy="14" r="1.6"/><circle cx="12" cy="42" r="1.6"/><circle cx="34" cy="40" r="1.6"/></g>',
  wind: '<g stroke="#cfd3d9" stroke-width="3" stroke-linecap="round" fill="none"><path d="M4 18h28a6 6 0 1 0-6-6M4 26h36a6 6 0 1 1-6 6M4 34h16"/></g>',
  warning: '<path d="M24 4 45 42H3Z" fill="#e0432c"/><path d="M24 17v12" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle cx="24" cy="35" r="2.4" fill="#fff"/>',
  aurora: '<path d="M4 30c8-14 14 6 20-8s14 2 20-10" fill="none" stroke="#3fd0c0" stroke-width="4" stroke-linecap="round"/><path d="M4 38c8-10 14 4 20-6s14 2 20-8" fill="none" stroke="#b07cff" stroke-width="3" stroke-linecap="round" opacity=".8"/><circle cx="38" cy="8" r="2" fill="#fff"/><circle cx="12" cy="10" r="1.5" fill="#fff"/>',
};
function todayWeather(){
  if (!DB.weather.length) return null;
  const r = rng('weather|' + TODAY.key);
  const w = pick(DB.weather, r);
  let temp = null;
  if (Number.isFinite(w.lo) && Number.isFinite(w.hi)) temp = Math.round(w.lo + r() * (w.hi - w.lo));
  return Object.assign({}, w, { temp });
}
/* 정박 구역: 달마다 바뀜 (시트 '정박지' 탭). 현재 = 이번 달, 다음 = 다음 달. 연속 두 달이 같은 곳이 되지 않게 기준 달부터 차례로 계산 */
function dockIndex(y, m){
  const L = DB.dock.length; if (!L) return -1;
  const raw = (yy, mm) => Math.floor(rng('dock|' + yy + '-' + mm)() * L);
  let yy = 2026, mm = 1, prev = -1, cur = -1;
  const target = y * 12 + m;
  if (target < yy * 12 + mm){ yy = y; mm = m; }
  while (yy * 12 + mm <= target){
    cur = raw(yy, mm); if (L > 1 && cur === prev) cur = (cur + 1) % L;
    prev = cur; mm++; if (mm > 12){ mm = 1; yy++; }
  }
  return cur;
}
function renderDock(){
  const el = $('#dock'); if (!el) return;
  const L = DB.dock; if (!L.length){ el.hidden = true; return; }
  const y = TODAY.y, m = TODAY.m, ny = m === 12 ? y + 1 : y, nm = m === 12 ? 1 : m + 1;
  const now = L[dockIndex(y, m)], next = L[dockIndex(ny, nm)];
  const lastDay = new Date(y, m, 0).getDate(), Y = CFG.YEAR || 1102;
  el.hidden = false;
  el.innerHTML = `<span class="dk-ico"><svg viewBox="0 0 24 24"><path d="M12 3v15M8 7h8M5 13a7 7 0 0 0 14 0M5 13l-2 2M19 13l2 2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="4" r="1.6" fill="currentColor"/></svg></span>
    <div class="dk-cur"><span class="dk-k"><small>NOW DOCKED</small>현재 정박 구역</span>
      <b>${esc(now.name)}</b>${now.en ? `<i>${esc(now.en)}</i>` : ''}<span class="dk-d">${esc(now.desc || '')}</span>
      <span class="dk-p">~${Y}.${String(m).padStart(2, '0')}.${lastDay}</span></div>
    <div class="dk-next"><span class="dk-k"><small>NEXT PORT</small>다음 정박 구역</span>
      <b>${esc(next.name)}</b>${next.en ? `<i>${esc(next.en)}</i>` : ''}
      <span class="dk-p">${ny === y ? Y : Y + 1}.${String(nm).padStart(2, '0')}.01 출항 예정</span></div>`;
}

function renderWeather(){
  const el = $('#weather'), w = todayWeather();
  if (!el) return;
  if (!w){ el.hidden = true; return; }
  const svg = W_ICONS[w.icon];
  $('#wIco').innerHTML = svg ? `<svg viewBox="0 0 48 48">${svg}</svg>` : `<span style="font-size:24px;line-height:30px">${esc(w.icon || '')}</span>`;
  $('#wName').textContent = w.name;
  $('#wTemp').textContent = w.temp == null ? '' : `${w.temp}°`;
  $('#wPop').innerHTML = `<b style="color:#fff">${esc(w.name)}${w.temp == null ? '' : ` · ${w.temp}°C`}</b><br>${esc(w.desc || '')}`;
  el.onclick = () => el.classList.toggle('open');
}

/* ======================= NEWS TICKER ======================= */
function renderTicker(){
  const track = $('#tickerTrack'), bar = $('#ticker');
  if (!track) return;
  if (!DB.news.length){ bar.hidden = true; return; }
  const items = shuffle(DB.news, rng('news|' + TODAY.key)).slice(0, CFG.NEWS_COUNT || 6);
  const html = items.map(n => `<span>${n.cat ? `<b>${esc(n.cat)}</b>` : '<b></b>'}${esc(n.text)}</span>`).join('');
  track.innerHTML = html + html;   // 끊김 없이 이어지도록 두 번
  requestAnimationFrame(() => { track.style.setProperty('--dur', Math.max(20, track.scrollWidth / 2 / 60) + 's'); });
}

/* ======================= WALLET · MISSIONS ======================= */
/* LMD 지갑: 브라우저에 저장. 하루 한 번 출근 보너스, 휴게실 임무·게임으로 더 벌 수 있음 */
const WALLET = (() => {
  const KEY = 'ri_wallet_v1';
  let st = null;
  const load = () => {
    if (st) return st;
    try { st = JSON.parse(localStorage.getItem(KEY)); } catch (e){}
    if (!st || typeof st.lmd !== 'number') st = { lmd: 0, bonusDay: '' };
    if (st.bonusDay !== TODAY.key){ st.lmd += (CFG.SHOP_DAILY_LMD ?? 100); st.bonusDay = TODAY.key; save(); }
    return st;
  };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e){} document.querySelectorAll('.js-lmd').forEach(el => el.textContent = st.lmd.toLocaleString()); };
  return {
    get(){ return load().lmd; },
    add(n, why){ load(); st.lmd += n; save(); if (why) toast(`${why} +${n.toLocaleString()} LMD`); },
    spend(n){ load(); if (st.lmd < n) return false; st.lmd -= n; save(); return true; },
  };
})();
function toast(text){
  const n = document.querySelectorAll('.shop-toast').length;
  const t = document.createElement('div'); t.className = 'shop-toast'; t.innerHTML = `${LMD} <span>${esc(text)}</span>`;
  t.style.bottom = (40 + n * 58) + 'px';
  document.body.appendChild(t); setTimeout(() => t.remove(), 2600);
}
const MISSIONS = [
  { id: 'talk',       name: '어시스턴트와 대화하기',        goal: 3, reward: 5 },
  { id: 'fortune',    name: '오늘의 운세 뽑기',             goal: 1, reward: 10 },
  { id: 'slot',       name: '슬롯머신 5번 돌리기',          goal: 5, reward: 15 },
  { id: 'reaction',   name: '반응 속도 350ms 이하 기록',     goal: 1, reward: 20 },
  { id: 'merge',      name: '합성 실험 800점 달성',          goal: 1, reward: 30 },
  { id: 'memory',     name: '짝맞추기 클리어',              goal: 1, reward: 20 },
  { id: 'updown',     name: '코드 해독(업다운) 성공',        goal: 1, reward: 15 },
  { id: 'whiteboard', name: '화이트보드에 낙서·스티커 붙이기', goal: 1, reward: 10 },
  { id: 'encounter',  name: '사건 조우 해결',               goal: 1, reward: 10 },
  { id: 'shop',       name: '상점에서 물건 사기',            goal: 1, reward: 10 },
  { id: 'recruit',    name: '헤드헌팅 10연차 진행',           goal: 1, reward: 10 },
];
const MISSION_BONUS = 50;
const MISSION = (() => {
  const KEY = 'ri_missions_v1';
  const load = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.date === TODAY.key) return s; } catch (e){} return { date: TODAY.key, prog: {}, claimed: {} }; };
  const save = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e){} };
  return {
    state: load,
    track(id, n = 1){ const s = load(); const m = MISSIONS.find(x => x.id === id); if (!m) return; const before = s.prog[id] || 0; s.prog[id] = Math.min(m.goal, before + n); save(s); if (before < m.goal && s.prog[id] >= m.goal) toast(`임무 달성: ${m.name} — 휴게실에서 보상을 받으세요`); },
    claim(id){ const s = load(); const m = MISSIONS.find(x => x.id === id); if (!m || s.claimed[id] || (s.prog[id] || 0) < m.goal) return false; s.claimed[id] = true; save(s); WALLET.add(m.reward, m.name); return true; },
    claimBonus(){ const s = load(); if (s.claimed._all || !MISSIONS.every(m => s.claimed[m.id])) return false; s.claimed._all = true; save(s); WALLET.add(MISSION_BONUS, '일일 임무 전부 완료'); return true; },
  };
})();

/* ======================= SHOP ======================= */
function parsePrice(t){
  const m = String(t || '').replace(/,/g, '').match(/^\s*(\d+(?:\.\d+)?)\s*(LMD)?\s*$/i);
  return m ? +m[1] : null;
}
const SHOP_KEY = 'ri_shop_v1';
const SHOP_CATS = [
  { k: '추천', en: 'TODAY' }, { k: '식사', en: 'MEAL' }, { k: '간식', en: 'SNACK' }, { k: '음료', en: 'DRINK' },
  { k: '식재료', en: 'GROCERY' }, { k: '생활용품', en: 'DAILY' }, { k: '기타', en: 'ETC' },
];
function shopState(){
  try { const s = JSON.parse(localStorage.getItem(SHOP_KEY)); if (s && s.date === TODAY.key) return s; } catch (e){}
  return { date: TODAY.key, bag: [] };
}
function saveShop(s){ try { localStorage.setItem(SHOP_KEY, JSON.stringify(s)); } catch (e){} }
function shopDaily(){
  const r = rng('shop|' + TODAY.key);
  const buyable = DB.shop.filter(x => x.price != null && x.price >= 3 && x.price <= 500);
  const picks = shuffle(buyable, r).slice(0, 3);
  const sale = {};
  picks.forEach(x => { sale[x.id] = Math.min(x.price - 1, Math.max(1, Math.round(x.price * (0.5 + Math.floor(r() * 4) * 0.1)))); });
  const stock = {};
  DB.shop.forEach(x => { const v = r(); stock[x.id] = v < 0.06 ? 0 : 1 + Math.floor(v * 30); });
  return { picks, sale, stock };
}
let shopCat = '추천';
/* ---- 장바구니 ---- */
const CART_KEY = 'ri_cart_v1';
const cartGet = () => { const c = lget(CART_KEY, {}); return c && typeof c === 'object' ? c : {}; };
const cartSet = c => lset(CART_KEY, c);
const cartCount = () => Object.values(cartGet()).reduce((a, b) => a + b, 0);
function shopCtx(){
  const S = shopState(), D = shopDaily();
  const priceOf = x => x.price == null ? null : (D.sale[x.id] ?? x.price);
  const left = x => Math.max(0, D.stock[x.id] - S.bag.filter(b => b.id === x.id).length);
  return { S, D, priceOf, left };
}
function cartAdd(id, n){
  const x = DB.shop.find(i => i.id === id); const { priceOf, left } = shopCtx();
  if (!x || priceOf(x) == null) return false;
  const c = cartGet(); const q = Math.min(left(x), (c[id] || 0) + n);
  if (q <= 0){ delete c[id]; } else c[id] = q;
  cartSet(c); paintCartBtn(); return true;
}
function paintCartBtn(){
  const n = cartCount();
  document.querySelectorAll('.js-cart-n').forEach(el => { el.textContent = n; el.hidden = !n; });
}
function renderShop(body){
  const { S, D, priceOf, left } = shopCtx();
  const cart = cartGet();
  const card = x => {
    const sold = x.price != null && left(x) === 0;
    const isSale = D.sale[x.id] != null;
    const priceHTML = x.price == null
      ? `<span class="txt">${esc(x.priceText || '문의')}</span>`
      : `${LMD}${isSale ? `<span class="old">${x.price}</span>` : ''}${priceOf(x).toLocaleString()}`;
    return `<button class="card ${isSale ? 'is-sale' : ''} ${sold ? 'soldout' : ''}" data-id="${x.id}">
      <span class="sale">-${Math.round((1 - priceOf(x) / x.price) * 100)}%</span>
      <span class="nm">${esc(x.name)}</span>
      <span class="stock">${x.price == null ? '상담 필요' : `재고 ${left(x)}`}${cart[x.id] ? ` · <em>담음 ${cart[x.id]}</em>` : ''}</span>
      <span class="pic"><img src="${esc(x.img)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'"></span>
      <span class="price">${priceHTML}${x.price != null && !sold ? '<span class="qa" title="장바구니에 1개 담기">＋</span>' : ''}</span>
    </button>`;
  };
  const list = shopCat === '추천' ? DB.shop : DB.shop.filter(x => x.cat === shopCat);
  body.innerHTML = `
  <div class="shop">
    <div class="shop-head">
      <div class="shop-title"><span class="seal">상시<br>영업</span><div><b>${esc(CFG.SHOP_NAME || '클로저의 상시 편의점')}</b><small>CLOSURE'S 24H STORE</small></div></div>
      <p class="shop-note">${esc(CFG.SHOP_NOTE || '1 LMD = 700원을 상정했으며, 지역 및 운송 과정의 차이 때문에 지구의 물가와는 약간의 차이가 있음을 고지드립니다.')}<br class="sn-br">${esc(CFG.SHOP_IMAGE_NOTE || '모든 이미지는 무료/유료 배포되는 이미지를 사용했습니다.')}</p>
      <button class="cart-btn inv-btn" id="invOpen"><span class="ci">📦</span>창고<b class="js-inv-n">${INV.count() || ''}</b></button>
      <button class="cart-btn" id="cartOpen"><span class="ci">🛒</span>장바구니<b class="js-cart-n"></b></button>
      <div class="shop-wallet">${LMD}<div><small>보유 LMD</small><b class="js-lmd">${WALLET.get().toLocaleString()}</b></div></div>
    </div>
    <nav class="shop-tabs">${SHOP_CATS.map(c => `<button data-c="${c.k}" class="${c.k === shopCat ? 'on' : ''}">${c.k === '추천' ? '전체' : c.k}<small>${c.k === '추천' ? 'ALL' : c.en}</small></button>`).join('')}</nav>
    <div class="shop-body">
      <aside class="shop-feature">
        <h3>오늘의 특가</h3><p>매일 바뀌는 할인 상품 · ${TODAY.m}/${TODAY.d}</p>
        <div class="list">${D.picks.map(card).join('')}</div>
      </aside>
      <div>
        <div class="shop-grid">${list.map(card).join('') || '<p class="empty">상품이 없습니다.</p>'}</div>
        ${S.bag.length ? `<div class="shop-bag panel"><div class="panel-h"><b>오늘 산 물건</b><small>MY BAG</small></div><div class="shop-bag-list">${Object.entries(S.bag.reduce((m, b) => (m[b.id] = (m[b.id] || 0) + 1, m), {})).map(([id, n]) => { const x = DB.shop.find(i => i.id === +id); return x ? `<span><img src="${esc(x.img)}" alt="">${esc(x.name)}${n > 1 ? ` ×${n}` : ''}</span>` : ''; }).join('')}</div></div>` : ''}
      </div>
    </div>
  </div>`;
  paintCartBtn();
  body.querySelectorAll('.shop-tabs button').forEach(b => b.onclick = () => { shopCat = b.dataset.c; renderShop(body); });
  body.querySelectorAll('.card').forEach(c => c.onclick = e => {
    const id = +c.dataset.id;
    if (e.target.closest('.qa')){ e.stopPropagation(); if (cartAdd(id, 1)){ toast(`${DB.shop.find(i => i.id === id).name} 1개를 장바구니에 담았어요`); renderShop(body); } return; }
    openItem(id, body);
  });
  $('#cartOpen', body).onclick = () => openCart(body);
  $('#invOpen', body).onclick = () => openStorage(body);
}
function stepper(max, val = 1){
  return `<span class="qty"><button type="button" data-d="-1">−</button><input type="number" min="1" max="${max}" value="${val}"><button type="button" data-d="1">＋</button></span>`;
}
function bindStepper(root, onChange){
  root.querySelectorAll('.qty').forEach(q => {
    const inp = $('input', q), max = +inp.max;
    const set = v => { inp.value = Math.max(1, Math.min(max, v | 0 || 1)); onChange && onChange(q, +inp.value); };
    q.querySelectorAll('button').forEach(b => b.onclick = () => set(+inp.value + +b.dataset.d));
    inp.onchange = () => set(+inp.value);
  });
}
function openItem(id, body){
  const x = DB.shop.find(i => i.id === id); if (!x) return;
  const { D, priceOf, left } = shopCtx();
  const price = priceOf(x), stock = left(x), inCart = cartGet()[id] || 0;
  const buyable = price != null && stock > 0;
  const why = price == null ? (x.priceText || '판매 문의') : stock === 0 ? '품절' : '';
  const m = document.createElement('div');
  m.className = 'room-modal shop-modal';
  m.innerHTML = `<div class="room-card">
    <div class="pic"><img src="${esc(x.img)}" alt=""></div>
    <div class="info">
      <small>${esc(x.cat)}</small>
      <h3>${esc(x.name)}</h3>
      <div class="cls">${price == null ? '' : `재고 ${stock}${inCart ? ` · 장바구니에 ${inCart}개` : ''}`}</div>
      ${x.desc ? `<blockquote style="margin-top:12px">${esc(x.desc)}</blockquote>` : ''}
      <div class="bigprice">${price == null ? `<span style="font-family:var(--f-ko);font-size:18px;font-weight:700">${esc(x.priceText || '문의')}</span>` : `${LMD}${price.toLocaleString()}${D.sale[x.id] != null ? ` <small style="font-size:14px;color:#999;text-decoration:line-through">${x.price}</small>` : ''}`}</div>
      ${buyable ? `<div class="buyrow">${stepper(stock)}<span class="sum">합계 <b id="itSum">${price.toLocaleString()}</b> LMD</span></div>` : ''}
      <div class="buy">
        ${buyable ? `<button class="btn ghost" id="itCart">장바구니 담기</button><button class="btn" id="itBuy">바로 구매</button>` : `<button class="btn" disabled>${esc(why)}</button>`}
        <span style="font-size:12px;color:#888">보유 ${WALLET.get().toLocaleString()} LMD</span>
      </div>
    </div>
    <button class="x" aria-label="닫기">✕</button>
  </div>`;
  const close = () => { m.remove(); removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  m.onclick = e => { if (e.target === m || e.target.closest('.x')) close(); };
  addEventListener('keydown', onKey);
  document.body.appendChild(m);
  if (!buyable) return;
  let qty = 1;
  bindStepper(m, (q, v) => { qty = v; $('#itSum', m).textContent = (price * v).toLocaleString(); });
  $('#itCart', m).onclick = () => { cartAdd(id, qty); close(); renderShop(body); toast(`${x.name} ${qty}개를 장바구니에 담았어요`); };
  $('#itBuy', m).onclick = () => {
    if (!WALLET.spend(price * qty)){ toast('LMD가 부족해요. 휴게실 임무로 벌어 오세요!'); return; }
    const S = shopState(); for (let i = 0; i < qty; i++) S.bag.push({ id }); saveShop(S); INV.add(x.name, qty);
    close(); renderShop(body); toast(`${x.name} ${qty}개 구매 완료! 남은 LMD ${WALLET.get().toLocaleString()}`); MISSION.track('shop');
  };
}
/* ======================= 창고 (산 물건 보관, 이 브라우저에만) ======================= */
const GIFT_NAME = CFG.GIFT_ITEM || '오늘의 선물';
const INV = (() => {
  const KEY = 'ri_inv_v1';
  const load = () => {
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.items) return s; } catch (e){}
    // 처음: 오늘 산 물건을 창고로 옮겨 오기
    const s = { items: {}, log: [] };
    try { const b = shopState().bag; b.forEach(({ id }) => { const x = DB.shop.find(i => i.id === id); if (x) s.items[x.name] = (s.items[x.name] || 0) + 1; }); } catch (e){}
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e){}
    return s;
  };
  const save = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e){} document.querySelectorAll('.js-inv-n').forEach(el => el.textContent = Object.values(s.items).reduce((a, b) => a + b, 0) || ''); };
  return {
    all(){ return load().items; },
    count(){ return Object.values(load().items).reduce((a, b) => a + b, 0); },
    add(name, n = 1){ const s = load(); s.items[name] = (s.items[name] || 0) + n; s.log.unshift({ t: Date.now(), name, n }); s.log = s.log.slice(0, 30); save(s); },
    take(name, n = 1){ const s = load(); if ((s.items[name] || 0) < n) return false; s.items[name] -= n; if (!s.items[name]) delete s.items[name]; save(s); return true; },
    log(){ return load().log; },
  };
})();
/* 선물 상자: 편의점 상품 중 하나. 가격이 비쌀수록 덜 나옴 (가중치 = 1 / 가격) */
function giftPool(){
  return DB.shop.filter(x => x.name !== GIFT_NAME && x.price != null && x.price > 0).map(x => ({ x, w: 1 / Math.pow(x.price, CFG.GIFT_PRICE_POWER || 1) }));
}
function rollGift(){
  const pool = giftPool(); if (!pool.length) return null;
  let r = Math.random() * pool.reduce((a, p) => a + p.w, 0);
  for (const p of pool){ r -= p.w; if (r <= 0) return p.x; }
  return pool[pool.length - 1].x;
}
function openStorage(body){
  const m = document.createElement('div'); m.className = 'cart-wrap';
  let filter = '전체';
  const draw = () => {
    const items = INV.all(), names = Object.keys(items);
    const info = n => DB.shop.find(x => x.name === n) || { name: n, img: '', cat: '기타' };
    const cats = ['전체', ...new Set(names.map(n => info(n).cat || '기타'))];
    const list = names.filter(n => filter === '전체' || (info(n).cat || '기타') === filter).sort((a, b) => (b === GIFT_NAME) - (a === GIFT_NAME) || a.localeCompare(b, 'ko'));
    m.innerHTML = `<aside class="cart storage">
      <div class="cart-h"><b>창고</b><small>STORAGE · ${INV.count()}개</small><button class="x" aria-label="닫기">✕</button></div>
      ${names.length ? `<div class="inv-cats">${cats.map(c => `<button data-c="${esc(c)}" class="${c === filter ? 'on' : ''}">${esc(c)}</button>`).join('')}</div>` : ''}
      <div class="inv-grid">${list.length ? list.map(n => { const x = info(n); return `
        <div class="inv-item ${n === GIFT_NAME ? 'gift' : ''}">
          <span class="ii-pic">${x.img ? `<img src="${esc(x.img)}" alt="">` : '📦'}</span>
          <b>${esc(n)}</b><em>×${items[n]}</em>
          ${n === GIFT_NAME ? '<button class="btn sm" data-open="1">열어 보기</button>' : ''}
        </div>`; }).join('') : '<p class="empty" style="padding:30px 0;text-align:center;grid-column:1/-1">창고가 비어 있어요.<br>편의점에서 산 물건이 여기에 보관돼요.</p>'}</div>
      <div class="inv-foot">구매한 물건과 선물에서 나온 물건이 쌓여요. 창고는 이 브라우저에만 저장돼요(저장 코드로 옮길 수 있어요).</div>
    </aside>`;
    $('.x', m).onclick = close;
    m.querySelectorAll('.inv-cats button').forEach(b => b.onclick = () => { filter = b.dataset.c; draw(); });
    const ob = m.querySelector('[data-open]'); if (ob) ob.onclick = () => openGiftBox(() => draw());
  };
  const close = () => { m.remove(); removeEventListener('keydown', onKey); if (body) renderShop(body); };
  const onKey = e => { if (e.key === 'Escape' && !document.querySelector('.gift-ov')) close(); };
  m.onclick = e => { if (e.target === m) close(); };
  addEventListener('keydown', onKey);
  document.body.appendChild(m); draw();
}
function openGiftBox(after){
  if (!INV.take(GIFT_NAME)) return;
  const got = rollGift();
  if (got) INV.add(got.name, 1); else INV.add(GIFT_NAME, 1);
  const ov = document.createElement('div'); ov.className = 'gift-ov';
  const rare = got && got.price >= 50 ? 'rare' : got && got.price >= 20 ? 'mid' : '';
  ov.innerHTML = `<div class="gift-stage">
    <div class="gift-box" id="gbox"><span class="gb-lid"></span><span class="gb-body"></span><span class="gb-rib"></span></div>
    <p class="gift-hint">상자를 눌러 열어 보세요</p>
    <div class="gift-got ${rare}" hidden>${got ? `<span class="gg-pic">${got.img ? `<img src="${esc(got.img)}" alt="">` : '📦'}</span><small>${esc(got.cat || '')}</small><b>${esc(got.name)}</b><span class="gg-price">${LMD} ${got.price} LMD 상당</span>` : '<b>선물이 비어 있어요</b>'}
      <button class="btn" id="gOk2">창고에 넣기</button></div></div>`;
  document.body.appendChild(ov);
  const box = $('#gbox', ov);
  const open = () => {
    if (box.classList.contains('open')) return; box.classList.add('open'); $('.gift-hint', ov).hidden = true;
    blip(523, .12, 'sine'); setTimeout(() => blip(784, .16, 'sine'), 120); if (rare) setTimeout(() => blip(1175, .3, 'sine'), 260);
    setTimeout(() => { $('.gift-got', ov).hidden = false; }, 650);
  };
  box.onclick = open; setTimeout(() => box.classList.add('shake'), 400);
  $('#gOk2', ov).onclick = () => { ov.remove(); after && after(); };
}

function openCart(body){
  const { priceOf, left } = shopCtx();
  const c = cartGet();
  // 품절·가격 변동 정리
  Object.keys(c).forEach(id => { const x = DB.shop.find(i => i.id === +id); if (!x || priceOf(x) == null || left(x) <= 0) delete c[id]; else c[id] = Math.min(c[id], left(x)); });
  cartSet(c);
  const m = document.createElement('div');
  m.className = 'cart-wrap';
  const draw = () => {
    const cc = cartGet(), rows = Object.entries(cc).map(([id, q]) => ({ x: DB.shop.find(i => i.id === +id), q }));
    const total = rows.reduce((a, r) => a + priceOf(r.x) * r.q, 0), have = WALLET.get();
    m.innerHTML = `<aside class="cart">
      <div class="cart-h"><b>장바구니</b><small>CART · ${rows.reduce((a, r) => a + r.q, 0)}개</small><button class="x" aria-label="닫기">✕</button></div>
      <div class="cart-list">${rows.length ? rows.map(({ x, q }) => `
        <div class="cart-row" data-id="${x.id}">
          <img src="${esc(x.img)}" alt="">
          <div class="cr-info"><b>${esc(x.name)}</b><span>${LMD}${priceOf(x).toLocaleString()} · 재고 ${left(x)}</span>${stepper(left(x), q)}</div>
          <div class="cr-sum">${(priceOf(x) * q).toLocaleString()}<button class="cr-del" title="빼기">삭제</button></div>
        </div>`).join('') : '<p class="empty" style="padding:30px 0;text-align:center">장바구니가 비어 있어요.<br>상품 카드의 ＋ 버튼으로 담을 수 있어요.</p>'}</div>
      <div class="cart-foot">
        <div><span>합계</span><b>${LMD}${total.toLocaleString()}</b></div>
        <div><span>보유</span><span>${have.toLocaleString()} LMD</span></div>
        <div><span>결제 후</span><span class="${have - total < 0 ? 'neg' : ''}">${(have - total).toLocaleString()} LMD</span></div>
        <div class="cart-act"><button class="btn ghost sm" id="cartClear" ${rows.length ? '' : 'disabled'}>비우기</button><button class="btn" id="cartPay" ${rows.length && have >= total ? '' : 'disabled'}>${have < total ? 'LMD 부족' : '한 번에 결제'}</button></div>
      </div>
    </aside>`;
    bindStepper(m, (q, v) => { const id = +q.closest('.cart-row').dataset.id; const cc2 = cartGet(); cc2[id] = v; cartSet(cc2); draw(); paintCartBtn(); });
    m.querySelectorAll('.cr-del').forEach(b => b.onclick = () => { const id = +b.closest('.cart-row').dataset.id; const cc2 = cartGet(); delete cc2[id]; cartSet(cc2); draw(); paintCartBtn(); });
    $('.x', m).onclick = close;
    $('#cartClear', m).onclick = () => { cartSet({}); draw(); paintCartBtn(); };
    $('#cartPay', m).onclick = () => {
      if (!rows.length || !WALLET.spend(total)) return;
      const S = shopState(); rows.forEach(({ x, q }) => { for (let i = 0; i < q; i++) S.bag.push({ id: x.id }); INV.add(x.name, q); }); saveShop(S);
      cartSet({}); close(); renderShop(body); MISSION.track('shop');
      toast(`${rows.length}종 ${rows.reduce((a, r) => a + r.q, 0)}개 결제 완료! 남은 LMD ${WALLET.get().toLocaleString()}`);
    };
  };
  const close = () => { m.remove(); removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  m.onclick = e => { if (e.target === m) close(); };
  addEventListener('keydown', onKey);
  draw(); document.body.appendChild(m);
}

/* ======================= LOUNGE (휴게실) ======================= */
/* 슬롯·짝맞추기 그림: 나중에 data/slot.csv(또는 시트 '슬롯' 탭)에 이미지를 넣으면 교체됩니다 */
const DEFAULT_SLOT = [
  { name: '고양이', emoji: '🐱' }, { name: '강아지', emoji: '🐶' }, { name: '토끼', emoji: '🐰' }, { name: '여우', emoji: '🦊' },
  { name: '곰', emoji: '🐻' }, { name: '판다', emoji: '🐼' }, { name: '개구리', emoji: '🐸' }, { name: '펭귄', emoji: '🐧' },
];
/* 합성 실험 단계: 나중에 data/merge.csv(또는 시트 '합성' 탭)에 이미지를 넣으면 교체됩니다 */
const DEFAULT_MERGE = [
  { name: '원석 조각', color: '#8e6bd8', shape: 'diamond' },
  { name: '원암',     color: '#7a7f88', shape: 'rock' },
  { name: '에스터',   color: '#e8c27a', shape: 'drop' },
  { name: '이철',     color: '#a9b4c2', shape: 'square' },
  { name: '케톤',     color: '#f08a5d', shape: 'hex' },
  { name: '당',       color: '#f5d0e0', shape: 'cube' },
  { name: '장치',     color: '#5cc8e8', shape: 'gear' },
  { name: '결정 회로', color: '#3fd0a0', shape: 'chip' },
  { name: 'D32강',    color: '#4a5260', shape: 'ingot' },
  { name: '오리지늄 칩', color: '#ffcf1f', shape: 'star' },
  { name: '랜드쉽',   color: '#e0432c', shape: 'ship' },
];
const LOUNGE_GAMES = [
  { id: 'fortune',  name: '오늘의 운세',   en: 'FORTUNE',  icon: '🔮', desc: '하루 한 번, 오늘의 운세와 행운의 아이템' },
  { id: 'slot',     name: '슬롯머신',      en: 'SLOT',     icon: '🎰', desc: '같은 그림 3개면 대박! 1회 5 LMD' },
  { id: 'reaction', name: '반응 속도 테스트', en: 'REACTION', icon: '⚡', desc: '초록색이 되는 순간 클릭' },
  { id: 'merge',    name: '합성 실험',     en: 'SYNTHESIS', icon: '⚗', desc: '같은 재료를 부딪쳐 더 큰 재료로' },
  { id: 'memory',   name: '짝맞추기',      en: 'MEMORY',   icon: '🃏', desc: '같은 그림 카드 8쌍 찾기' },
  { id: 'updown',   name: '코드 해독',     en: 'UP & DOWN', icon: '🔐', desc: '1~100 사이 비밀 코드를 7번 안에' },
];
const LDB = { fortune: [], slot: DEFAULT_SLOT, merge: DEFAULT_MERGE };
const symHTML = (s, cls = '') => s.img ? `<img class="${cls}" src="${esc(s.img)}" alt="${esc(s.name)}">` : `<span class="emo ${cls}">${s.emoji || '❔'}</span>`;
const lget = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch (e){ return d; } };
const lset = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e){} };

function renderLounge(body, sub){
  const game = LOUNGE_GAMES.find(g => g.id === sub);
  if (game){ renderGame(body, game); return; }
  const M = MISSION.state();
  const done = MISSIONS.filter(m => M.claimed[m.id]).length;
  body.innerHTML = `
  <div class="lounge">
    <div class="lounge-head">
      <div><b>휴게실</b><small>LOUNGE · 임무를 마치고 LMD를 받아 가세요</small></div>
      <div class="shop-wallet">${LMD}<div><small>보유 LMD</small><b class="js-lmd">${WALLET.get().toLocaleString()}</b></div></div>
    </div>
    <div class="lounge-body">
      <section class="panel dark missions">
        <div class="panel-h"><b>오늘의 임무</b><small>DAILY MISSIONS · ${done}/${MISSIONS.length}</small></div>
        <ul>${MISSIONS.map(m => {
          const p = Math.min(m.goal, M.prog[m.id] || 0), ok = p >= m.goal, got = M.claimed[m.id];
          return `<li class="${got ? 'got' : ok ? 'ok' : ''}">
            <div class="mi"><span>${esc(m.name)}</span><i style="--p:${p / m.goal * 100}%"></i></div>
            <span class="mp">${p}/${m.goal}</span>
            <button class="mc" data-id="${m.id}" ${ok && !got ? '' : 'disabled'}>${got ? '완료' : `${LMD} ${m.reward}`}</button>
          </li>`;
        }).join('')}</ul>
        <button class="btn bonus" id="mBonus" ${done === MISSIONS.length && !M.claimed._all ? '' : 'disabled'}>${M.claimed._all ? '오늘의 임무 끝! 내일 또 만나요' : `전부 완료 보너스 ${MISSION_BONUS} LMD`}</button>
        <p class="mnote">임무는 매일 자정에 초기화돼요. 기록은 이 브라우저에만 남습니다.</p>
      </section>
      <section class="games">${LOUNGE_GAMES.map(g => `
        <a class="game-card" href="#/lounge/${g.id}">
          <span class="gi">${g.icon}</span>
          <span class="gn">${g.name}</span><span class="ge">${g.en}</span>
          <span class="gd">${g.desc}</span>
        </a>`).join('')}
      </section>
    </div>
  </div>`;
  body.querySelectorAll('.mc').forEach(b => b.onclick = () => { if (MISSION.claim(b.dataset.id)) renderLounge(body); });
  $('#mBonus', body).onclick = () => { if (MISSION.claimBonus()) renderLounge(body); };
}

function renderGame(body, g){
  body.innerHTML = `
  <div class="lounge">
    <div class="lounge-head">
      <a class="btn sm ghost" href="#/lounge">◀ 휴게실</a>
      <div><b>${g.name}</b><small>${g.en}</small></div>
      <div class="shop-wallet">${LMD}<div><small>보유 LMD</small><b class="js-lmd">${WALLET.get().toLocaleString()}</b></div></div>
    </div>
    <div class="game-stage" id="gameStage"></div>
  </div>`;
  const st = $('#gameStage', body);
  ({ fortune: gFortune, slot: gSlot, reaction: gReaction, merge: gMerge, memory: gMemory, updown: gUpdown })[g.id](st);
}

/* ---- 운세 ---- */
function gFortune(st){
  const K = 'ri_fortune_v1';
  let f = lget(K, null);
  const list = LDB.fortune;
  const draw = () => {
    const r = Math.random;
    const pickW = list.length ? list[Math.floor(r() * list.length)] : { grade: '길', text: '무난한 하루.' };
    const items = DB.shop.filter(x => x.img);
    f = { date: TODAY.key, f: pickW, item: items.length ? items[Math.floor(r() * items.length)].id : null,
      op: DB.ops.length ? DB.ops[Math.floor(r() * DB.ops.length)].name : '', num: 1 + Math.floor(r() * 99),
      color: pick(['빨강', '주황', '노랑', '초록', '하늘', '파랑', '보라', '분홍', '하양', '검정'], r) };
    lset(K, f); MISSION.track('fortune');
  };
  const show = (anim) => {
    const it = DB.shop.find(x => x.id === f.item);
    st.innerHTML = `<div class="fortune ${anim ? 'flip' : ''}">
      <div class="fc">
        <small>${TODAY.m}월 ${TODAY.d}일의 운세</small>
        <b class="fg">${esc(f.f.grade)}</b>
        <p>${esc(f.f.text)}</p>
        <div class="fl">
          ${it ? `<div><small>행운의 아이템</small><span><img src="${esc(it.img)}" alt="">${esc(it.name)}</span></div>` : ''}
          ${f.op ? `<div><small>행운의 오퍼레이터</small><span>${esc(f.op)}</span></div>` : ''}
          <div><small>행운의 숫자</small><span>${f.num}</span></div>
          <div><small>행운의 색</small><span>${f.color}</span></div>
        </div>
      </div>
      <p class="gnote">운세는 하루에 한 번 뽑을 수 있어요. 내일 다시 오세요!</p>
    </div>`;
  };
  if (f && f.date === TODAY.key){ show(false); return; }
  st.innerHTML = `<div class="fortune"><button class="fdeck" id="fDraw"><span>🔮</span><b>카드를 눌러 오늘의 운세 뽑기</b></button></div>`;
  $('#fDraw', st).onclick = () => { draw(); show(true); };
}

/* ---- 슬롯머신 ---- */
function gSlot(st){
  const S = LDB.slot.length >= 3 ? LDB.slot : DEFAULT_SLOT;
  const COST = 5;
  st.innerHTML = `<div class="slot">
    <div class="slot-machine">
      <div class="slot-top">✦ R.I. LUCKY SLOT ✦</div>
      <div class="reels">${[0, 1, 2].map(i => `<div class="reel" id="reel${i}">${symHTML(S[i])}</div>`).join('')}</div>
      <div class="slot-msg" id="slotMsg">한 번에 ${COST} LMD · 3개 일치 ${COST * 12} LMD · 2개 일치 ${COST * 2} LMD</div>
      <button class="btn slot-btn" id="slotGo">돌리기 (${COST} LMD)</button>
    </div>
    <div class="slot-pay">${S.map(s => `<span>${symHTML(s)}${symHTML(s)}${symHTML(s)}<b>${COST * 12}</b></span>`).join('')}</div>
  </div>`;
  let busy = false;
  $('#slotGo', st).onclick = () => {
    if (busy) return;
    if (!WALLET.spend(COST)){ $('#slotMsg', st).textContent = 'LMD가 부족해요. 휴게실 임무로 벌어 오세요!'; return; }
    busy = true; MISSION.track('slot');
    const res = [0, 1, 2].map(() => Math.floor(Math.random() * S.length));
    if (Math.random() < 0.08){ res[1] = res[0]; res[2] = res[0]; }   // 가끔은 터지게
    $('#slotMsg', st).textContent = '두근두근…';
    [0, 1, 2].forEach(i => {
      const el = $('#reel' + i, st); el.classList.add('spin');
      const iv = setInterval(() => { el.innerHTML = symHTML(S[Math.floor(Math.random() * S.length)]); }, 70);
      setTimeout(() => {
        clearInterval(iv); el.classList.remove('spin'); el.innerHTML = symHTML(S[res[i]]);
        if (i === 2){
          const same = res[0] === res[1] && res[1] === res[2] ? 3 : (res[0] === res[1] || res[1] === res[2] || res[0] === res[2]) ? 2 : 0;
          const win = same === 3 ? COST * 12 : same === 2 ? COST * 2 : 0;
          if (win){ WALLET.add(win); }
          $('#slotMsg', st).innerHTML = same === 3 ? `🎉 대박! ${S[res[0]].name} 3개! +${win} LMD` : same === 2 ? `2개 일치! +${win} LMD` : '아쉬워요… 한 번 더?';
          st.querySelector('.slot-machine').classList.toggle('jackpot', same === 3);
          busy = false;
        }
      }, 700 + i * 350);
    });
  };
}

/* ---- 반응 속도 ---- */
function gReaction(st){
  const K = 'ri_reaction_best';
  let best = lget(K, null), state = 'idle', t0 = 0, timer = null;
  st.innerHTML = `<div class="react"><button class="react-pad idle" id="rPad"><b>클릭해서 시작</b><small>화면이 초록색으로 바뀌는 순간 클릭하세요</small></button>
    <p class="gnote">최고 기록 <b id="rBest">${best ? best + 'ms' : '—'}</b> · 350ms 이하면 임무 달성</p></div>`;
  const pad = $('#rPad', st);
  const set = (cls, title, sub) => { pad.className = 'react-pad ' + cls; pad.innerHTML = `<b>${title}</b><small>${sub}</small>`; };
  pad.onpointerdown = () => {
    if (state === 'idle' || state === 'done'){
      state = 'wait'; set('wait', '기다리세요…', '초록색이 되면 클릭!');
      timer = setTimeout(() => { state = 'go'; t0 = performance.now(); set('go', '지금!', ''); }, 1200 + Math.random() * 2800);
    } else if (state === 'wait'){
      clearTimeout(timer); state = 'done'; set('early', '너무 빨라요!', '다시 하려면 클릭');
    } else if (state === 'go'){
      const ms = Math.round(performance.now() - t0); state = 'done';
      if (!best || ms < best){ best = ms; lset(K, ms); $('#rBest', st).textContent = ms + 'ms'; }
      if (ms <= 350) MISSION.track('reaction');
      set('result', `${ms} ms`, ms < 220 ? '번개 같은 반사신경!' : ms < 300 ? '훌륭해요!' : ms <= 350 ? '좋아요!' : '조금 더 빠르게! 다시 하려면 클릭');
    }
  };
}

/* ---- 합성 실험 (수박게임 방식) ---- */
function mergeArt(ctx, t, x, y, r, item){
  if (item.imgEl && item.imgEl.complete && item.imgEl.naturalWidth){
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
    ctx.drawImage(item.imgEl, x - r, y - r, r * 2, r * 2); ctx.restore(); return;
  }
  const c = item.color || '#888';
  const g = ctx.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(.25, c); g.addColorStop(1, shade(c, -35));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = Math.max(1.5, r * .06); ctx.strokeStyle = 'rgba(20,21,24,.55)'; ctx.stroke();
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.strokeStyle = 'rgba(20,21,24,.6)'; ctx.lineWidth = Math.max(1, r * .05);
  const s = r * .5, P = pts => { ctx.beginPath(); pts.forEach(([a, b], i) => i ? ctx.lineTo(a * s, b * s) : ctx.moveTo(a * s, b * s)); ctx.closePath(); ctx.fill(); ctx.stroke(); };
  const sh = item.shape;
  if (sh === 'diamond') P([[0, -1], [.6, 0], [0, 1], [-.6, 0]]);
  else if (sh === 'rock') P([[-.8, .3], [-.5, -.6], [.2, -.8], [.8, -.2], [.6, .6], [-.2, .8]]);
  else if (sh === 'drop'){ ctx.beginPath(); ctx.moveTo(0, -s); ctx.quadraticCurveTo(s * .9, s * .2, 0, s * .8); ctx.quadraticCurveTo(-s * .9, s * .2, 0, -s); ctx.fill(); ctx.stroke(); }
  else if (sh === 'square') P([[-.7, -.7], [.7, -.7], [.7, .7], [-.7, .7]]);
  else if (sh === 'hex') P([...Array(6)].map((_, i) => [Math.cos(i * Math.PI / 3), Math.sin(i * Math.PI / 3)]));
  else if (sh === 'cube'){ P([[0, -.9], [.8, -.45], [0, 0], [-.8, -.45]]); P([[-.8, -.45], [0, 0], [0, .9], [-.8, .45]]); P([[.8, -.45], [0, 0], [0, .9], [.8, .45]]); }
  else if (sh === 'gear'){ ctx.beginPath(); for (let i = 0; i < 16; i++){ const a = i * Math.PI / 8, rr = (i % 2 ? .65 : .95) * s; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, s * .3, 0, 7); ctx.fillStyle = shade(c, -20); ctx.fill(); }
  else if (sh === 'chip'){ P([[-.6, -.6], [.6, -.6], [.6, .6], [-.6, .6]]); ctx.beginPath(); for (let i = -1; i <= 1; i++){ ctx.moveTo(i * s * .4, -s * .6); ctx.lineTo(i * s * .4, -s); ctx.moveTo(i * s * .4, s * .6); ctx.lineTo(i * s * .4, s); } ctx.stroke(); }
  else if (sh === 'ingot') P([[-.9, .4], [-.6, -.4], [.6, -.4], [.9, .4]]);
  else if (sh === 'star'){ ctx.beginPath(); for (let i = 0; i < 10; i++){ const a = -Math.PI / 2 + i * Math.PI / 5, rr = (i % 2 ? .45 : 1) * s; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); ctx.stroke(); }
  else if (sh === 'ship') P([[-1, .2], [-.6, -.2], [.1, -.2], [.25, -.7], [.7, -.7], [.8, -.2], [1, .2], [.8, .6], [-.8, .6]]);
  ctx.restore();
  if (r > 34){ ctx.fillStyle = 'rgba(20,21,24,.8)'; ctx.font = `700 ${Math.round(r * .22)}px 'Noto Sans KR'`; ctx.textAlign = 'center'; ctx.fillText(item.name, x, y + r * .78); }
}
function shade(hex, p){
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = v => Math.max(0, Math.min(255, Math.round(v + v * p / 100)));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
/* ---- 효과음 (Web Audio로 직접 합성, 외부 파일 없음) ---- */
const SFX = (() => {
  let ac = null;
  const ensure = () => { try { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e){} return ac; };
  const tone = (f, t0, dur, type = 'triangle', vol = .18) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + .012); g.gain.exponentialRampToValueAtTime(.0008, t0 + dur);
    o.connect(g).connect(ac.destination); o.start(t0); o.stop(t0 + dur + .05);
  };
  return {
    ensure,
    merge(t, N){
      if (!ensure()) return;
      const now = ac.currentTime, base = 392 * Math.pow(2, (t - 5) / 4);   // 높은 단계일수록 음이 올라감
      const chord = [1, 1.26, 1.5, 2];
      const n = t >= N ? 6 : t >= N - 2 ? 5 : t >= 7 ? 4 : 3;
      for (let i = 0; i < n; i++) tone(base * chord[i % 4] * (i >= 4 ? 2 : 1), now + i * .07, .45 + i * .05, i % 2 ? 'sine' : 'triangle', .14);
      if (t >= 8) for (let i = 0; i < 6; i++) tone(base * 4 * (1 + i * .12), now + .25 + i * .045, .25, 'sine', .05);   // 반짝임
      if (t >= N){ [1, 1.26, 1.5, 2, 2.52, 3].forEach((k, i) => tone(base * k, now + .5 + i * .09, .8, 'square', .05)); }   // 최종 단계 팡파레
    },
  };
})();

function gMerge(st){
  const ITEMS = (LDB.merge.length >= 5 ? LDB.merge : DEFAULT_MERGE).slice(0, 11);
  ITEMS.forEach(it => { if (it.img && !it.imgEl){ it.imgEl = new Image(); it.imgEl.src = it.img; } });
  const N = ITEMS.length, W = 340, H = 560, LINE = 96;
  // 단계가 오를수록 빠르게 커져서 좁은 상자에 금방 차오름 (난이도 ↑)
  const RAD = [...Array(N)].map((_, i) => Math.round(16 + Math.pow(i / (N - 1), 1.15) * (104 - 16)));
  const PTS = [...Array(N)].map((_, i) => (i + 1) * (i + 2) / 2);
  const BEST_K = 'ri_merge_best';
  st.innerHTML = `<div class="merge">
    <div class="merge-side">
      <div class="panel"><div class="panel-h"><b>점수</b><small>SCORE</small></div><div class="mscore" id="mScore">0</div><div class="mbest">최고 <b id="mBest">${lget(BEST_K, 0)}</b></div></div>
      <div class="panel"><div class="panel-h"><b>다음</b><small>NEXT</small></div><canvas id="mNext" width="80" height="80"></canvas></div>
      <button class="btn sm ghost msound" id="mSound"></button>
      <div class="panel mchain"><div class="panel-h"><b>합성 순서</b><small>CHAIN</small></div><div id="mChain"></div></div>
    </div>
    <div class="merge-box"><canvas id="mCv" width="${W}" height="${H}"></canvas>
      <div class="merge-over" id="mOver" hidden></div></div>
  </div>
  <p class="gnote">같은 재료끼리 부딪히면 다음 단계로 합성돼요. 연달아 합성하면 콤보 보너스! 위쪽 점선을 넘겨 쌓이면 실험 종료. 100점마다 1 LMD.</p>`;
  const SND_K = 'ri_merge_sound';
  let soundOn = lget(SND_K, true);
  const sbtn = $('#mSound', st);
  const paintS = () => { sbtn.textContent = soundOn ? '🔊 효과음 켜짐' : '🔇 효과음 꺼짐'; };
  paintS(); sbtn.onclick = () => { soundOn = !soundOn; lset(SND_K, soundOn); paintS(); if (soundOn) SFX.ensure(); };
  const cv = $('#mCv', st), ctx = cv.getContext('2d'), nx = $('#mNext', st).getContext('2d');
  $('#mChain', st).innerHTML = ITEMS.map((it, i) => `<span><canvas width="34" height="34" data-i="${i}"></canvas>${esc(it.name)}</span>`).join('');
  st.querySelectorAll('#mChain canvas').forEach(c => { const k = c.getContext('2d'); const i = +c.dataset.i; const draw = () => { k.clearRect(0, 0, 34, 34); mergeArt(k, i, 17, 17, 15, ITEMS[i]); }; draw(); if (ITEMS[i].imgEl) ITEMS[i].imgEl.addEventListener('load', draw); });
  let bodies = [], score = 0, cur = 0, next = 0, aimX = W / 2, canDrop = true, over = false, overT = 0, uid = 0, raf;
  // 기본은 1~5단계 중 무작위, 가끔(7%) 6단계가 떨어져 판이 흔들림
  const rnd = () => Math.random() < .07 ? Math.min(5, N - 1) : Math.floor(Math.random() * Math.min(5, N));
  let combo = 0, comboT = 0, comboMsg = '', comboShow = 0;
  cur = rnd(); next = rnd();
  const drawNext = () => { nx.clearRect(0, 0, 80, 80); mergeArt(nx, next, 40, 40, Math.min(34, RAD[next]), ITEMS[next]); };
  drawNext();
  const setScore = () => { $('#mScore', st).textContent = score; };
  const pos = e => { const r = cv.getBoundingClientRect(); return (e.clientX - r.left) / r.width * W; };
  cv.onpointermove = e => { aimX = pos(e); };
  cv.onpointerdown = e => {
    aimX = pos(e);
    if (!canDrop || over) return;
    const r = RAD[cur], x = Math.max(r, Math.min(W - r, aimX));
    bodies.push({ x, y: r + 4, vx: (Math.random() - .5) * .8, vy: 0, r, t: cur, id: uid++, born: performance.now() });
    if (soundOn) SFX.ensure();
    cur = next; next = rnd(); drawNext(); canDrop = false; setTimeout(() => canDrop = true, 380);
  };
  const step = () => {
    const G = .32;
    for (const b of bodies){ b.vy += G; b.vx *= .995; b.vy *= .995; b.x += b.vx; b.y += b.vy;
      if (b.x < b.r){ b.x = b.r; b.vx *= -.3; } if (b.x > W - b.r){ b.x = W - b.r; b.vx *= -.3; }
      if (b.y > H - b.r){ b.y = H - b.r; b.vy *= -.15; b.vx *= .92; } }
    for (let it = 0; it < 4; it++){
      for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++){
        const a = bodies[i], b = bodies[j]; if (a.dead || b.dead) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .01, min = a.r + b.r;
        if (d >= min) continue;
        if (a.t === b.t){
          a.dead = b.dead = true;
          const now2 = performance.now();
          combo = now2 - comboT < 1300 ? combo + 1 : 1; comboT = now2;
          const mult = combo >= 2 ? 1 + (combo - 1) * .5 : 1;
          if (a.t < N - 1){
            const t = a.t + 1;
            bodies.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, vx: (a.vx + b.vx) / 2, vy: (a.vy + b.vy) / 2 - 1.5, r: RAD[t], t, id: uid++, born: now2, pop: 1 });
            score += Math.round(PTS[t] * mult);
            if (soundOn && t >= 5) SFX.merge(t, N);
          } else { score += Math.round(PTS[N - 1] * 2 * mult); if (soundOn) SFX.merge(N, N); }
          if (combo >= 2){ comboMsg = `COMBO ×${combo}`; comboShow = 90; }
          setScore(); continue;
        }
        const nxv = dx / d, nyv = dy / d, ov = min - d, ma = a.r * a.r, mb = b.r * b.r, tot = ma + mb;
        a.x -= nxv * ov * mb / tot; a.y -= nyv * ov * mb / tot; b.x += nxv * ov * ma / tot; b.y += nyv * ov * ma / tot;
        const rv = (b.vx - a.vx) * nxv + (b.vy - a.vy) * nyv;
        if (rv < 0){ const imp = -(1.28) * rv / (1 / ma + 1 / mb); a.vx -= imp * nxv / ma; a.vy -= imp * nyv / ma; b.vx += imp * nxv / mb; b.vy += imp * nyv / mb; }
      }
      bodies = bodies.filter(b => !b.dead);
    }
    const now = performance.now();
    const danger = bodies.some(b => now - b.born > 1500 && b.y - b.r < LINE && Math.abs(b.vy) < 1.5);
    overT = danger ? overT + 1 : 0;
    if (overT > 130) end();
  };
  const render = () => {
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(224,67,44,.6)'; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.moveTo(0, LINE); ctx.lineTo(W, LINE); ctx.stroke(); ctx.setLineDash([]);
    if (!over){
      const r = RAD[cur], x = Math.max(r, Math.min(W - r, aimX));
      ctx.strokeStyle = 'rgba(35,180,230,.35)'; ctx.beginPath(); ctx.moveTo(x, r + 4); ctx.lineTo(x, H); ctx.stroke();
      ctx.globalAlpha = canDrop ? 1 : .4; mergeArt(ctx, cur, x, r + 4, r, ITEMS[cur]); ctx.globalAlpha = 1;
    }
    for (const b of bodies){ let r = b.r; if (b.pop){ r *= 1 + .25 * b.pop; b.pop = Math.max(0, b.pop - .08); } mergeArt(ctx, b.t, b.x, b.y, r, ITEMS[b.t]); }
    if (overT > 0){ ctx.fillStyle = `rgba(224,67,44,${Math.min(.3, overT / 260)})`; ctx.fillRect(0, 0, W, LINE); }
    if (comboShow > 0){ comboShow--; ctx.save(); ctx.globalAlpha = Math.min(1, comboShow / 30); ctx.fillStyle = '#e0432c'; ctx.font = "600 26px Oswald, sans-serif"; ctx.textAlign = 'center'; ctx.fillText(comboMsg, W / 2, LINE + 40); ctx.restore(); }
  };
  let last = performance.now(), acc = 0;
  const loop = () => {
    if (!document.body.contains(cv)){ cancelAnimationFrame(raf); return; }
    const now = performance.now(); acc += Math.min(1000, now - last); last = now;
    let n = 0;
    while (acc >= 8.33 && n < 240){ if (!over) step(); acc -= 8.33; n++; }   // 120 steps/s, 화면 주사율과 무관
    render(); raf = requestAnimationFrame(loop);
  };
  function end(){
    over = true;
    const best = Math.max(score, lget(BEST_K, 0)); lset(BEST_K, best); $('#mBest', st).textContent = best;
    const coin = Math.floor(score / 100);
    if (coin) WALLET.add(coin, '합성 실험 보상');
    if (score >= 800) MISSION.track('merge');
    const o = $('#mOver', st); o.hidden = false;
    o.innerHTML = `<b>실험 종료</b><p>점수 ${score}${coin ? ` · +${coin} LMD` : ''}</p><button class="btn" id="mAgain">다시 하기</button>`;
    $('#mAgain', st).onclick = () => gMerge(st);
  }
  loop();
}

/* ---- 짝맞추기 ---- */
function gMemory(st){
  const S = (LDB.slot.length >= 8 ? LDB.slot : DEFAULT_SLOT).slice(0, 8);
  const deck = shuffle([...S.keys(), ...S.keys()], Math.random);
  let open = [], matched = 0, moves = 0, lock = false, t0 = 0;
  st.innerHTML = `<div class="memory"><div class="mem-info">시도 <b id="memMoves">0</b> · 찾은 짝 <b id="memPairs">0</b>/8</div>
    <div class="mem-grid">${deck.map((k, i) => `<button class="mem" data-i="${i}"><span class="back">R.I.</span><span class="face">${symHTML(S[k])}</span></button>`).join('')}</div></div>`;
  st.querySelectorAll('.mem').forEach(c => c.onclick = () => {
    if (lock || c.classList.contains('open') || c.classList.contains('done')) return;
    if (!t0) t0 = performance.now();
    c.classList.add('open'); open.push(c);
    if (open.length < 2) return;
    moves++; $('#memMoves', st).textContent = moves;
    const [a, b] = open;
    if (deck[a.dataset.i] === deck[b.dataset.i]){
      a.classList.add('done'); b.classList.add('done'); open = []; matched++; $('#memPairs', st).textContent = matched;
      if (matched === 8){
        const sec = Math.round((performance.now() - t0) / 1000);
        MISSION.track('memory');
        const coin = moves <= 12 ? 10 : moves <= 18 ? 5 : 2; WALLET.add(coin, '짝맞추기 클리어');
        st.insertAdjacentHTML('beforeend', `<div class="gresult">클리어! ${moves}번 시도 · ${sec}초 <button class="btn sm" id="memAgain">다시 하기</button></div>`);
        $('#memAgain', st).onclick = () => gMemory(st);
      }
    } else { lock = true; setTimeout(() => { a.classList.remove('open'); b.classList.remove('open'); open = []; lock = false; }, 750); }
  });
}

/* ---- 코드 해독 (업다운) ---- */
function gUpdown(st){
  const ans = 1 + Math.floor(Math.random() * 100), MAX = 7;
  let tries = 0, lo = 1, hi = 100, done = false;
  st.innerHTML = `<div class="updown">
    <div class="ud-screen"><small>SECURITY LOCK</small><b id="udMsg">1 ~ 100 사이의 코드를 입력하세요</b><div class="ud-range" id="udRange">1 — 100</div></div>
    <form id="udForm"><input id="udIn" type="number" min="1" max="100" inputmode="numeric" placeholder="숫자" required><button class="btn">입력</button></form>
    <div class="ud-tries" id="udTries">${'<i></i>'.repeat(MAX)}</div>
    <div class="ud-log" id="udLog"></div></div>`;
  $('#udForm', st).onsubmit = e => {
    e.preventDefault(); if (done) return;
    const v = +$('#udIn', st).value; if (!(v >= 1 && v <= 100)) return;
    tries++; st.querySelectorAll('#udTries i')[tries - 1].classList.add('used');
    let msg;
    if (v === ans){ done = true; msg = `해독 성공! 코드는 ${ans} (${tries}번 만에)`; MISSION.track('updown'); WALLET.add(Math.max(2, (MAX - tries + 1) * 2), '코드 해독 성공'); }
    else if (v < ans){ lo = Math.max(lo, v + 1); msg = `${v}보다 커요 ▲`; }
    else { hi = Math.min(hi, v - 1); msg = `${v}보다 작아요 ▼`; }
    if (!done && tries >= MAX){ done = true; msg = `잠금! 정답은 ${ans}였어요`; }
    $('#udMsg', st).textContent = msg; $('#udRange', st).textContent = `${lo} — ${hi}`;
    $('#udLog', st).insertAdjacentHTML('afterbegin', `<span>${v}</span>`);
    $('#udIn', st).value = ''; $('#udIn', st).focus();
    if (done) st.querySelector('.updown').insertAdjacentHTML('beforeend', `<button class="btn sm" id="udAgain">다시 하기</button>`), $('#udAgain', st).onclick = () => gUpdown(st);
  };
}

/* ======================= HEADHUNTING (헤드헌팅) ======================= */
const RATES = Object.assign({ 6: 2, 5: 8, 4: 50, 3: 40 }, CFG.GACHA_RATES || {});
const GACHA_KEY = 'ri_gacha_v1', COL_KEY = 'ri_gacha_col_v1';
const rarityOf = o => o.rarity || CFG.GACHA_DEFAULT_RARITY || 4;
function weekStart(){ const t = TODAY; return keyOf(t.y, t.m, t.d - ((t.dow + 6) % 7)); }   // 이번 주 월요일
function weekEnd(){ const [y, m, d] = weekStart().split('-').map(Number); return keyOf(y, m, d + 6); }
function pickupOp(){
  if (!DB.ops.length) return null;
  return DB.ops[Math.floor(rng('pickup|' + weekStart())() * DB.ops.length)];
}
function gachaRoll(r){
  const pick = pickupOp();
  const pool = {};
  DB.ops.forEach(o => { const k = rarityOf(o); (pool[k] = pool[k] || []).push(o); });
  const avail = Object.keys(RATES).map(Number).filter(k => pool[k]);
  const tot = avail.reduce((a, k) => a + RATES[k], 0);
  let x = r() * tot, rar = avail[avail.length - 1];
  for (const k of avail.sort((a, b) => b - a)){ if ((x -= RATES[k]) < 0){ rar = k; break; } }
  const cands = pool[rar];
  const w = cands.map(o => (pick && o.name === pick.name ? 2 : 1));   // 픽업은 확률 2배
  let y = r() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < cands.length; i++){ if ((y -= w[i]) < 0) return cands[i]; }
  return cands[0];
}
const stars = n => '★'.repeat(n);
function renderRecruit(body){
  const op = pickupOp();
  const g = lget(GACHA_KEY, null), done = g && g.date === TODAY.key;
  const col = lget(COL_KEY, {});
  const [, em, ed] = weekEnd().split('-').map(Number);
  const owned = DB.ops.filter(o => col[o.name]).length;
  body.innerHTML = `
  <div class="recruit">
    <div class="banner">
      ${op ? `<div class="bn-art">${faceHTML(op, '', 0.5, 0.25, 0.2, 0.15)}</div>` : ''}
      <div class="bn-shade"></div>
      <div class="bn-text">
        <small>HEADHUNTING · PICK UP</small>
        <h2>정기 인사 모집</h2>
        <p class="bn-quote">${esc(op && op.lines[0] ? op.lines[0] : '새로운 동료가 로도스 아일랜드를 기다립니다.')}</p>
        ${op ? `<div class="bn-up"><span class="st">${stars(rarityOf(op))}</span><b>${esc(op.name)}</b><em>획득 확률 UP</em></div>
        <div class="bn-meta">${esc(op.job || '')}${op.faction ? ' · ' + esc(op.faction) : ''}</div>` : ''}
        <div class="bn-period">${em}월 ${ed}일 23:59에 종료됩니다 · 픽업은 매주 월요일에 바뀌어요</div>
      </div>
      <div class="bn-act">
        <div class="bn-rate"><span>6★ ${RATES[6]}%</span><span>5★ ${RATES[5]}%</span><span>4★ ${RATES[4]}%</span><span>3★ ${RATES[3]}%</span></div>
        ${done ? `<button class="btn bn-go done" id="rcView">오늘의 결과 다시 보기</button><small>10연차는 하루 한 번 · 내일 다시 오세요</small>`
               : `<button class="btn bn-go" id="rcGo"><b>10회 진행</b><span>오늘 1회 무료</span></button>`}
      </div>
    </div>
    <div class="rc-col panel">
      <div class="panel-h"><b>보유 오퍼레이터</b><small>COLLECTION · ${owned}/${DB.ops.length}</small></div>
      <div class="rc-grid">${DB.ops.slice().sort((a, b) => rarityOf(b) - rarityOf(a)).map(o => `
        <div class="rc-item r${rarityOf(o)} ${col[o.name] ? 'have' : ''}">
          <span class="ri-img">${faceHTML(o, '', 0.5, 0.46, 0.5)}</span>
          <span class="ri-st">${stars(rarityOf(o))}</span><b>${esc(o.name)}</b>
          <small>${col[o.name] ? `${col[o.name]}회 획득` : '미획득'}</small>
        </div>`).join('')}</div>
    </div>
  </div>`;
  if (done) $('#rcView', body).onclick = () => gachaShow(g.results.map(n => DB.ops.find(o => o.name === n)).filter(Boolean), body, true, g.isNew || []);
  else $('#rcGo', body).onclick = () => {
    if (!DB.ops.length) return;
    const res = [...Array(10)].map(() => gachaRoll(Math.random));
    const c = lget(COL_KEY, {});
    const isNew = res.map(o => { const n = !c[o.name]; c[o.name] = (c[o.name] || 0) + 1; return n; });   // 같은 10연차 안의 중복은 첫 번째만 NEW
    lset(COL_KEY, c); lset(GACHA_KEY, { date: TODAY.key, results: res.map(o => o.name), isNew });
    MISSION.track('recruit');
    gachaShow(res, body, false, isNew);
  };
}
function bagSVG(){
  return `<svg viewBox="0 0 600 320" class="bag-svg" aria-hidden="true">
    <defs>
      <linearGradient id="bgB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b3d42"/><stop offset=".45" stop-color="#1c1d20"/><stop offset="1" stop-color="#0c0c0e"/></linearGradient>
      <radialGradient id="bgH" cx=".35" cy=".25" r=".6"><stop offset="0" stop-color="rgba(255,255,255,.22)"/><stop offset="1" stop-color="rgba(255,255,255,0)"/></radialGradient>
    </defs>
    <path d="M200 70 Q300 -10 400 70" fill="none" stroke="#151518" stroke-width="22" stroke-linecap="round"/>
    <path d="M230 78 Q300 20 370 78" fill="none" stroke="#2a2b2f" stroke-width="10" stroke-linecap="round"/>
    <rect x="40" y="70" width="520" height="230" rx="110" fill="url(#bgB)"/>
    <rect x="40" y="70" width="520" height="230" rx="110" fill="url(#bgH)"/>
    <path d="M70 140 Q300 116 530 140" fill="none" stroke="#0a0a0b" stroke-width="16" stroke-linecap="round"/>
    <path d="M70 140 Q300 116 530 140" fill="none" stroke="#9aa0a8" stroke-width="3" stroke-dasharray="6 5" class="zip-teeth"/>
    <path d="M120 100 v190 M480 100 v190" stroke="#101012" stroke-width="18"/>
    <rect x="350" y="190" width="130" height="44" rx="4" fill="#e8e8e6"/>
    <text x="415" y="212" text-anchor="middle" font-family="Oswald,sans-serif" font-weight="600" font-size="17" fill="#141518" letter-spacing="2">RECRUIT</text>
    <text x="415" y="228" text-anchor="middle" font-family="Oswald,sans-serif" font-size="9" fill="#141518" letter-spacing="3">R.I. PERSONNEL</text>
  </svg>`;
}
function gachaShow(res, body, replay, isNew = []){
  const maxR = Math.max(...res.map(rarityOf));
  const glow = maxR >= 6 ? 'rainbow' : maxR === 5 ? 'gold' : 'blue';
  const ov = document.createElement('div');
  ov.className = 'gacha';
  ov.innerHTML = `
    <button class="g-skip" id="gSkip">▶ SKIP</button>
    <div class="g-stage" id="gStage">
      <div class="g-bag" id="gBag">${bagSVG()}
        <div class="g-zip" id="gZip" title="끌어서 열기"><i></i></div>
        <div class="g-beam ${glow}"></div>
      </div>
      <p class="g-hint" id="gHint">지퍼를 오른쪽으로 끌어서 가방을 여세요</p>
    </div>
    <div class="g-flash ${glow}" id="gFlash"></div>`;
  document.body.appendChild(ov);
  const bag = $('#gBag', ov), zip = $('#gZip', ov);
  let opened = false;
  const showResult = () => {
    ov.innerHTML = `<div class="g-result">
      <div class="g-cards">${res.map((o, i) => `
        <div class="g-card r${rarityOf(o)}" style="--d:${i * 0.08}s">
          <div class="gc-glow"></div>
          <div class="gc-art">${faceHTML(o, '', 0.5, 0.15, 0.3)}</div>
          <div class="gc-st">${stars(rarityOf(o))}</div>
          ${isNew[i] ? '<div class="gc-new">NEW</div>' : ''}
          <div class="gc-bot"><b>${esc(o.name)}</b><small>${esc(o.job || 'OPERATOR')}</small></div>
        </div>`).join('')}</div>
      <div class="g-sum">${[6, 5, 4, 3].map(k => { const n = res.filter(o => rarityOf(o) === k).length; return n ? `<span class="r${k}">${stars(k)} × ${n}</span>` : ''; }).join('')}</div>
      <button class="btn g-ok" id="gOk">확인</button>
    </div>`;
    $('#gOk', ov).onclick = () => { ov.remove(); renderRecruit(body); };
  };
  const open = () => {
    if (opened) return; opened = true;
    bag.classList.add('open'); $('#gHint', ov).textContent = '';
    setTimeout(() => $('#gFlash', ov).classList.add('on'), 900);
    setTimeout(showResult, 1700);
  };
  $('#gSkip', ov).onclick = () => { opened = true; showResult(); };
  // 지퍼 끌기 (가방을 그냥 눌러도 열림)
  let drag = null;
  zip.onpointerdown = e => { e.stopPropagation(); drag = { x: e.clientX, w: bag.clientWidth }; zip.setPointerCapture(e.pointerId); };
  zip.onpointermove = e => {
    if (!drag || opened) return;
    const p = Math.max(0, Math.min(1, (e.clientX - drag.x) / (drag.w * .7)));
    bag.style.setProperty('--zp', p);
    if (p > .85) open();
  };
  zip.onpointerup = () => { drag = null; if (!opened) bag.style.setProperty('--zp', 0); };
  bag.onclick = e => { if (e.target === zip || zip.contains(e.target)) return; open(); };
  if (replay) $('#gHint', ov).textContent = '오늘의 결과 다시 보기 — 지퍼를 끌거나 SKIP';
}

/* ======================= BOOT ======================= */
async function boot(){
  document.title = `${CFG.SITE_TITLE} · TERMINAL`;
  $('#splashTitle').textContent = CFG.SPLASH_TITLE || CFG.SITE_TITLE;
  $('#splashSub').textContent = CFG.SITE_SUB;
  $('#siteTitle').textContent = CFG.SITE_TITLE;

  const startBtn = $('#startBtn');
  startBtn.disabled = true;

  const [ops, wb, wbRes, evRows, cafeRows, shipRows, bgmRows, wRows, nRows, sRows, fRows, slRows, mgRows, dkRows] = await Promise.all([
    getCSV(sheetURL(TABS.operators) || CFG.OPERATOR_SHEET_URL, 'data/operators.csv'),
    getCSV(sheetURL(TABS.whiteboard) || CFG.WHITEBOARD_SHEET_URL, 'data/whiteboard.csv'),
    getSheet(TABS.whiteboardResponses, true),
    getSheet(TABS.events), getSheet(TABS.cafeteria), getSheet(TABS.ship),
    getSheet(TABS.bgm, false, CFG.BGM_SHEET_ID || CFG.DATA_SHEET_ID),
    getTab(TABS.weather, ['날씨', '아이콘'], 'data/weather.csv'),
    getTab(TABS.news, ['분류', '내용'], 'data/news.csv'),
    getTab(TABS.shop, ['이름', '가격', '이미지'], 'data/shop.csv'),
    getTab(TABS.fortune, ['등급', '내용'], 'data/fortune.csv'),
    getTab(TABS.slot, ['이름', '이미지'], 'data/slot.csv'),
    getTab(TABS.merge, ['단계', '이름'], 'data/merge.csv'),
    getTab(TABS.dock, ['지역'], 'data/dock.csv'),
  ]);
  LDB.fortune = fRows.map(r => ({ grade: col(r, '등급'), text: col(r, '내용') })).filter(x => x.grade && x.text);
  const sl = slRows.map(r => ({ name: col(r, '이름'), img: col(r, '이미지') })).filter(x => x.img);
  if (sl.length >= 3) LDB.slot = sl;
  const mg = mgRows.map((r, i) => Object.assign({}, DEFAULT_MERGE[i] || DEFAULT_MERGE[DEFAULT_MERGE.length - 1], { name: col(r, '이름') || (DEFAULT_MERGE[i] || {}).name, img: col(r, '이미지') }))
    .filter(x => x.name);
  if (mg.length >= 5) LDB.merge = mg;
  const toTracks = rows => rows.map(r => ({ title: col(r, '제목', 'title', '곡명'), url: col(r, '주소', 'url', '링크', 'link') })).filter(t => t.url);
  let tracks = toTracks(bgmRows);
  if (!tracks.length){ try { tracks = toTracks(parseCSV(await getText('data/bgm.csv'))); } catch (e){} }
  BGM.init(tracks);
  DB.weather = wRows.map(r => ({ name: col(r, '날씨'), icon: col(r, '아이콘', 'icon'), desc: col(r, '설명'),
    lo: parseFloat(col(r, '최저')), hi: parseFloat(col(r, '최고')) })).filter(w => w.name);
  DB.dock = dkRows.map(r => ({ name: col(r, '지역', 'name'), en: col(r, '영문', 'en'), desc: col(r, '설명', 'desc') })).filter(d => d.name);
  DB.news = nRows.map(r => ({ cat: col(r, '분류'), text: col(r, '내용') })).filter(n => n.text);
  DB.shop = sRows.map((r, i) => ({ id: i, name: col(r, '이름', 'name'), priceText: col(r, '가격', 'price'), img: col(r, '이미지', 'image'),
    cat: col(r, '분류', 'category') || '기타', desc: col(r, '설명') })).filter(x => x.name)
    .map(x => Object.assign(x, { price: parsePrice(x.priceText) }));
  DB.ops = normalizeOperators(ops);
  DB.wb = normalizeNotes(wb, false).concat(normalizeNotes(wbRes, true));
  const ev = rowsToEvents(evRows), sh = rowsToShip(shipRows), cf = rowsToCafe(cafeRows);
  DB.events = ev.length ? ev : await getJSON('data/events.json', []);
  DB.ship = sh.length ? sh : await getJSON('data/ship.json', []);
  DB.cafe = cf.mains.length ? cf : await getJSON('data/cafeteria.json', {});

  if (!DB.ops.length && location.protocol === 'file:'){
    $('#splashLoad').textContent = '파일을 직접 열면 데이터를 못 읽어요 · GitHub Pages나 로컬 서버로 열어 주세요';
  } else {
    $('#splashLoad').textContent = `${DB.ops.length} OPERATORS ONBOARD`;
  }

  const enter = (withVoice) => {
    $('#app').hidden = false;
    tickClock(); setInterval(tickClock, 1000);
    renderHome();
    renderWeather(); renderTicker(); renderDock(); INV.count();
    route();
    if (withVoice && CFG.BGM_AUTOPLAY) BGM.play();
    if (withVoice && ASSIST) playVoice(0);
  };

  let skip = !CFG.SHOW_SPLASH;
  try { if (sessionStorage.getItem('ri_started')) skip = true; } catch (e){}
  if (location.hash.length > 2) skip = true;

  if (skip){ $('#splash').remove(); enter(false); }
  else {
    startBtn.disabled = false;
    startBtn.onclick = () => {
      try { sessionStorage.setItem('ri_started', '1'); } catch (e){}
      const sp = $('#splash'); sp.classList.add('out');
      setTimeout(() => sp.remove(), 700);
      enter(true);
    };
  }

  const fig = $('#assistFigure');
  fig.onclick = () => talk(false);
  fig.onkeydown = e => { if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); talk(false); } };
  addEventListener('hashchange', route);
}
boot();
})();
