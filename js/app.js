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
  SHEET_TABS: {}, WB_FORM_ACTION: '', WB_FORM_ENTRIES: {}, WB_MAX_LENGTH: 60, WB_DAILY_LIMIT: 5, SHEET_TIMEZONE: '',
}, window.RI_CONFIG || {});
const TABS = Object.assign({ operators: '오퍼레이터', whiteboard: '화이트보드', whiteboardResponses: '설문지 응답 시트1',
  cafeteria: '식당', events: '사건조우', ship: '함선지도' }, CFG.SHEET_TABS || {});

const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2, '0');
const PLACEHOLDER = 'assets/silhouette.svg';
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

function normalizeOperators(rows){
  return rows.map((r, i) => {
    const name = col(r, '이름', 'name', '코드네임');
    if (!name) return null;
    return {
      name,
      en: col(r, '영문명', 'codename', 'en', 'english') || '',
      cls: col(r, '소속', '직군', 'class', 'affiliation'),
      bday: parseBirthday(col(r, '생일', 'birthday')),
      img: col(r, '전신이미지', '이미지', 'image', 'img'),
      voices: splitBar(col(r, '보이스', 'voice', 'voices')),
      lines: splitBar(col(r, '대사', 'lines', 'line')),
      color: col(r, '색상', 'color') || PALETTE[i % PALETTE.length],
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
const sheetURL = tab => CFG.DATA_SHEET_ID
  ? `https://docs.google.com/spreadsheets/d/${CFG.DATA_SHEET_ID}/gviz/tq?tqx=out:csv&headers=1&sheet=${encodeURIComponent(tab)}`
  : '';
async function getSheet(tab, fresh){
  const url = sheetURL(tab);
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
  return rows.map(r => ({ id: col(r, 'ID', 'id'), name: col(r, '이름', 'name'), en: col(r, '영문', 'en'), desc: col(r, '설명', 'desc'),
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
function normalizeNotes(rows, isResponse){
  return rows.map(r => ({
    author: col(r, '작성자', 'author', 'name'),
    text: col(r, '내용', 'text', 'content').slice(0, 200),
    color: col(r, '색상', 'color'),
    day: isResponse ? parseStamp(col(r, '타임스탬프', 'timestamp')) : '',
    user: !!isResponse,
  })).filter(n => n.text);
}

const DB = { ops: [], wb: [], events: [], cafe: {}, ship: [] };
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

function setImg(img, src){
  img.onerror = () => { img.onerror = null; img.src = PLACEHOLDER; };
  img.src = src || PLACEHOLDER;
}

function renderHome(){
  const t = TODAY;
  $('#statOnboard').textContent = DB.ops.length;
  $('#statDay').textContent = dayOfYear(t.y, t.m, t.d);
  $('#miniMonth').textContent = pad(t.m);
  $('#miniDay').textContent = pad(t.d);
  $('#pageDate').textContent = `${disp(t.m, t.d)} ${DOW_EN[t.dow]}`;

  ASSIST = assistantFor(t.y, t.m, t.d);
  const fig = $('#assistFigure');
  if (ASSIST){
    fig.classList.add('loading');
    const img = $('#assistImg');
    img.onload = () => fig.classList.remove('loading');
    setImg(img, ASSIST.img);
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
  if (src){ a.src = src; a.currentTime = 0; a.play().catch(() => {}); return; }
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
  def.render(body);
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
const MARKER = { black:'#22252a', red:'#d8322a', blue:'#2459c9', green:'#1f8a4c', orange:'#e07a12', purple:'#7a3fc4' };
const DOODLES = [
  // star, heart, arrow, circle, smiley, cat, spiral, exclamation
  c => `<svg viewBox="0 0 60 60" width="60"><path d="M30 4 L37 23 L57 23 L41 35 L47 55 L30 43 L13 55 L19 35 L3 23 L23 23 Z" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round"/></svg>`,
  c => `<svg viewBox="0 0 60 54" width="54"><path d="M30 50 C6 32 2 18 12 9 C20 2 28 8 30 14 C32 8 40 2 48 9 C58 18 54 32 30 50 Z" fill="none" stroke="${c}" stroke-width="2.6"/></svg>`,
  c => `<svg viewBox="0 0 120 50" width="110"><path d="M4 36 C30 10 60 44 104 20 M92 10 L106 19 L94 32" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/></svg>`,
  c => `<svg viewBox="0 0 120 70" width="120"><path d="M14 38 C10 14 98 4 108 30 C116 56 30 70 16 46 C10 36 30 22 50 20" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  c => `<svg viewBox="0 0 60 60" width="56"><circle cx="30" cy="30" r="25" fill="none" stroke="${c}" stroke-width="2.5"/><circle cx="21" cy="24" r="2.5" fill="${c}"/><circle cx="39" cy="24" r="2.5" fill="${c}"/><path d="M18 36 Q30 48 42 36" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/></svg>`,
  c => `<svg viewBox="0 0 70 60" width="64"><path d="M12 22 L14 4 L26 16 Q35 13 44 16 L56 4 L58 22 Q64 34 56 46 Q35 60 14 46 Q6 34 12 22 Z" fill="none" stroke="${c}" stroke-width="2.4" stroke-linejoin="round"/><circle cx="25" cy="32" r="2.4" fill="${c}"/><circle cx="45" cy="32" r="2.4" fill="${c}"/><path d="M31 40 Q35 44 39 40 M2 34 H16 M2 40 H16 M54 34 H68 M54 40 H68" fill="none" stroke="${c}" stroke-width="2"/></svg>`,
  c => `<svg viewBox="0 0 60 60" width="50"><path d="M30 30 m0 -3 a3 3 0 1 1 -3 3 a7 7 0 1 1 7 7 a11 11 0 1 1 -11 -11 a16 16 0 1 1 16 16" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  c => `<svg viewBox="0 0 40 70" width="26"><path d="M20 6 L18 46" stroke="${c}" stroke-width="5" stroke-linecap="round"/><circle cx="18" cy="60" r="4" fill="${c}"/></svg>`,
];
let wbDraw = null;
function renderWhiteboard(body){
  const t = TODAY;
  body.innerHTML = `
    <div class="wb-tools">
      <button class="btn sm" id="wbToggle">✎ 낙서하기</button>
      ${Object.entries(MARKER).map(([k, v], i) => `<button class="sw ${i === 0 ? 'on' : ''}" data-c="${v}" style="background:${v}" aria-label="${k}"></button>`).join('')}
      <button class="btn sm ghost" id="wbClear">지우기</button>
      <span class="note">펜 낙서는 저장되지 않아요 · 글로 남긴 낙서는 모두에게 공개됩니다</span>
    </div>
    <div class="wb-frame"><div class="wb-board" id="wbBoard">
      <div class="wb-date">${t.m}/${t.d} (${DOW_KO[t.dow]})</div>
      <canvas class="wb-canvas off" id="wbCanvas"></canvas>
    </div></div>
    ${CFG.WB_FORM_ACTION ? `
    <form class="wb-post" id="wbPost" autocomplete="off">
      <div class="wb-post-h"><b>낙서 남기기</b><small>LEAVE A NOTE</small></div>
      <input id="wbAuthor" maxlength="12" placeholder="이름 (비우면 익명)">
      <input id="wbText" maxlength="${CFG.WB_MAX_LENGTH}" placeholder="화이트보드에 쓸 말 (최대 ${CFG.WB_MAX_LENGTH}자)" required>
      <button class="btn" type="submit" id="wbSend">붙이기 ✎</button>
      <p class="wb-post-msg" id="wbMsg">선택한 마커 색으로 써집니다. 다른 사람 화면에는 몇 분 뒤에 나타나요.</p>
    </form>` : ''}`;

  const board = $('#wbBoard', body);
  const r = rng('wb|' + t.key);
  const notes = pickNotes(r);
  const narrow = matchMedia('(max-width:520px)').matches;
  const cols = narrow ? 2 : 4, rows = Math.max(2, Math.ceil(notes.length / cols));
  const cells = shuffle([...Array(cols * rows).keys()], r);
  const fonts = ["'Nanum Pen Script'", "'Gaegu'"];

  notes.forEach((n, i) => {
    const cell = cells[i];
    const cx = cell % cols, cy = Math.floor(cell / cols);
    const cw = 100 / cols, ch = 100 / rows;
    const x = cx * cw + 1 + r() * cw * .12;
    const y = cy * ch + 4 + r() * ch * .22;
    const rot = (r() - .5) * 12;
    const author = n.author || (n.user ? '익명' : (DB.ops.length ? pick(DB.ops, r).name : '익명'));
    const text = n.text;
    const colorKey = (n.color || '').toLowerCase();
    const color = MARKER[colorKey] || (/^#[0-9a-f]{3,8}$/.test(colorKey) ? colorKey : pick(Object.values(MARKER).slice(0, 4), r));
    const sticky = !n.fresh && r() < .22;
    const el = document.createElement('div');
    el.className = 'wb-note' + (sticky ? ' sticky ' + pick(['', 'pink', 'blue'], r) : '') + (n.fresh ? ' fresh' : '');
    el.style.cssText = `left:${x}%;top:${y}%;max-width:${cw - 4}%;transform:rotate(${rot}deg);color:${color};font-family:${pick(fonts, r)}`;
    el.innerHTML = `${esc(text)}<span class="by">— ${esc(author)}</span>`;
    board.insertBefore(el, $('#wbCanvas', board));
  });

  const nd = 3 + Math.floor(r() * 4);
  for (let i = 0; i < nd; i++){
    const d = document.createElement('div');
    d.className = 'wb-doodle';
    d.style.cssText = `left:${4 + r() * 86}%;top:${8 + r() * 78}%;transform:rotate(${(r() - .5) * 40}deg) scale(${.7 + r() * .7})`;
    d.innerHTML = pick(DOODLES, r)(pick(Object.values(MARKER).slice(0, 4), r));
    board.insertBefore(d, $('#wbCanvas', board));
  }

  // local doodle canvas (not saved)
  const cv = $('#wbCanvas', body), ctx = cv.getContext('2d');
  let color = MARKER.black, drawing = false, last = null;
  const fit = () => {
    const rc = cv.getBoundingClientRect(), dpr = devicePixelRatio || 1;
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
    ctx.strokeStyle = color; ctx.lineWidth = 3.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    last = p;
  };
  cv.onpointerup = cv.onpointercancel = () => { drawing = false; };
  $('#wbToggle', body).onclick = e => {
    const on = cv.classList.toggle('off');
    e.currentTarget.textContent = on ? '✎ 낙서하기' : '✓ 낙서 중';
    board.style.cursor = on ? '' : 'crosshair';
  };
  body.querySelectorAll('.sw').forEach(s => s.onclick = () => {
    body.querySelectorAll('.sw').forEach(x => x.classList.remove('on'));
    s.classList.add('on'); color = s.dataset.c;
  });
  $('#wbClear', body).onclick = () => ctx.clearRect(0, 0, cv.width, cv.height);

  const form = $('#wbPost', body);
  if (form){
    let markerKey = 'black';
    body.querySelectorAll('.sw').forEach(s => s.addEventListener('click', () => {
      markerKey = Object.keys(MARKER).find(k => MARKER[k] === s.dataset.c) || 'black';
    }));
    form.onsubmit = async e => {
      e.preventDefault();
      const msg = $('#wbMsg', body), btn = $('#wbSend', body);
      const text = $('#wbText', body).value.trim().slice(0, CFG.WB_MAX_LENGTH);
      const author = $('#wbAuthor', body).value.trim().slice(0, 12) || '익명';
      if (!text) return;
      const log = postLog();
      if (log.n >= CFG.WB_DAILY_LIMIT){ msg.textContent = `오늘은 더 붙일 자리가 없어요. (하루 ${CFG.WB_DAILY_LIMIT}개)`; return; }
      btn.disabled = true; msg.textContent = '붙이는 중…';
      const fd = new URLSearchParams();
      fd.append(CFG.WB_FORM_ENTRIES.author, author);
      fd.append(CFG.WB_FORM_ENTRIES.text, text);
      fd.append(CFG.WB_FORM_ENTRIES.color, markerKey);
      try {
        await fetch(CFG.WB_FORM_ACTION, { method: 'POST', mode: 'no-cors', body: fd });
        log.n++; log.mine.push({ author, text, color: markerKey, day: TODAY.key, user: true });
        savePostLog(log);
        $('#wbText', body).value = '';
        msg.textContent = '화이트보드에 붙였어요! 다른 사람 화면에는 몇 분 뒤에 나타나요.';
        renderWhiteboard(body);
        $('#wbMsg', body).textContent = '화이트보드에 붙였어요! 다른 사람 화면에는 몇 분 뒤에 나타나요.';
      } catch (err){
        msg.textContent = '전송에 실패했어요. 잠시 후 다시 시도해 주세요.';
        btn.disabled = false;
      }
    };
  }
}
/* 오늘 보드에 올릴 낙서 고르기: 오늘 쓰인 글 우선 + 나머지는 날짜 시드로 랜덤 */
const POST_KEY = 'ri_wb_posts_v1';
function postLog(){
  try { const s = JSON.parse(localStorage.getItem(POST_KEY)); if (s && s.date === TODAY.key) return s; } catch (e){}
  return { date: TODAY.key, n: 0, mine: [] };
}
function savePostLog(s){ try { localStorage.setItem(POST_KEY, JSON.stringify(s)); } catch (e){} }
function pickNotes(r){
  const all = DB.wb.slice();
  // 내가 방금 쓴 글 중 아직 시트에 안 보이는 것은 로컬에서 바로 붙여 보여 줌
  const mine = postLog().mine.filter(m => !all.some(n => n.user && n.text === m.text && n.author === m.author));
  const today = all.filter(n => n.day === TODAY.key).concat(mine).reverse();
  const rest = shuffle(all.filter(n => n.day !== TODAY.key), r);
  const max = CFG.WHITEBOARD_COUNT;
  const fresh = today.slice(0, Math.max(1, Math.ceil(max / 2))).map(n => Object.assign({}, n, { fresh: true }));
  return shuffle(fresh.concat(rest.slice(0, max - fresh.length)), r);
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
      s.choice = +b.dataset.i; saveEnc(s); drawResult(); updateEncounterStatus();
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
function renderMap(body){
  const rooms = DB.ship;
  body.innerHTML = `
  <div class="map-wrap">
    <div class="map-stage">
      <div class="map-legend"><span>LANDSHIP · SIDE SCHEMATIC</span><span>SCALE 1:400</span></div>
      <svg viewBox="40 20 940 420" id="shipSvg">
        <g fill="none" stroke="#3d6f86" stroke-width="2">
          <path d="M100 90 L640 90 L660 40 L860 40 L880 120 L950 200 L910 320 L100 320 L70 210 Z" fill="rgba(35,180,230,.04)"/>
          <path d="M100 140 H860 M100 222 H880 M100 304 H900" stroke-dasharray="4 6" opacity=".5"/>
        </g>
        <g fill="none" stroke="#3d6f86" stroke-width="2">
          ${[90, 330, 570].map(x => `<rect x="${x}" y="330" width="${x === 570 ? 330 : 220}" height="70" rx="35"/>` + [0,1,2,3,4].filter(k => x === 570 ? true : k < 4).map(k => `<circle cx="${x + 35 + k * (x === 570 ? 65 : 50)}" cy="365" r="20"/>`).join('')).join('')}
        </g>
        <g fill="#3d6f86" font-family="Oswald" font-size="10" letter-spacing="2">
          <text x="70" y="430">FORE ◀</text><text x="880" y="430">▶ AFT</text>
        </g>
        ${rooms.map(rm => `
          <g class="room" data-id="${esc(rm.id)}">
            <rect x="${rm.x}" y="${rm.y}" width="${rm.w}" height="${rm.h}"/>
            <text x="${rm.x + 10}" y="${rm.y + (rm.h > 45 ? 26 : 24)}">${esc(rm.name)}</text>
            ${rm.h > 45 ? `<text class="en" x="${rm.x + 10}" y="${rm.y + 42}">${esc(rm.en || '')}</text>` : ''}
          </g>`).join('')}
      </svg>
    </div>
    <aside class="panel dark map-info" id="mapInfo"></aside>
  </div>`;
  const info = $('#mapInfo', body);
  const select = id => {
    const rm = rooms.find(r => r.id === id) || rooms[0];
    if (!rm) return;
    body.querySelectorAll('.room').forEach(g => g.classList.toggle('on', g.dataset.id === rm.id));
    info.innerHTML = `
      <div class="tag">${esc(rm.en || '')}</div>
      <h3>${esc(rm.name)}</h3>
      <p>${esc(rm.desc || '')}</p>
      ${rm.link ? `<a class="btn" href="${esc(rm.link)}">이동하기 ▶</a>` : ''}
      <div class="map-list">${rooms.map(r => `<button data-id="${esc(r.id)}" class="${r.id === rm.id ? 'on' : ''}">${esc(r.name)}</button>`).join('')}</div>`;
    info.querySelectorAll('.map-list button').forEach(b => b.onclick = () => select(b.dataset.id));
  };
  body.querySelectorAll('.room').forEach(g => g.onclick = () => select(g.dataset.id));
  select((rooms.find(r => r.id === 'control') || rooms[0] || {}).id);
}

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
function renderRooms(body){
  if (!DB.ops.length){ body.innerHTML = '<p class="empty">오퍼레이터 목록이 비어 있습니다.</p>'; return; }
  body.innerHTML = `<div class="rooms">${DB.ops.map((o, i) => {
    const s = statusOf(o, i);
    const no = `${String.fromCharCode(65 + Math.floor(i / 12))}-${pad(i % 12 + 1)}`;
    return `<button class="door ${ASSIST && o.name === ASSIST.name ? 'assistant' : ''}" data-i="${i}" style="--chip:${esc(o.color)}">
      <span class="no">ROOM ${no}</span>
      <span class="plate">${esc(o.name)}</span>
      <span class="st" style="--c:${s.c}"><i></i>${esc(s.t)}</span>
    </button>`;
  }).join('')}</div>`;
  body.querySelectorAll('.door').forEach(d => d.onclick = () => openRoom(+d.dataset.i));
}
function openRoom(i){
  const o = DB.ops[i], s = statusOf(o, i);
  const line = o.lines.length ? pick(o.lines, rng(`roomline|${TODAY.key}|${o.name}`)) : '';
  const m = document.createElement('div');
  m.className = 'room-modal';
  m.innerHTML = `
    <div class="room-card">
      <div class="pic"><img alt=""></div>
      <div class="info">
        <small>${esc(o.en || 'OPERATOR')}</small>
        <h3>${esc(o.name)}</h3>
        <div class="cls">${esc(o.cls || '')}${o.bday ? ` · 생일 ${o.bday.m}월 ${o.bday.d}일` : ''}</div>
        <div class="stline">현재 상태 · ${esc(s.t)}</div>
        ${line ? `<blockquote>${esc(line)}</blockquote>` : ''}
      </div>
      <button class="x" aria-label="닫기">✕</button>
    </div>`;
  setImg($('img', m), o.img);
  const close = () => { m.remove(); removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  m.onclick = e => { if (e.target === m || e.target.closest('.x')) close(); };
  addEventListener('keydown', onKey);
  document.body.appendChild(m);
}

/* ======================= BOOT ======================= */
async function boot(){
  document.title = `${CFG.SITE_TITLE} · TERMINAL`;
  $('#splashTitle').textContent = CFG.SITE_TITLE;
  $('#splashSub').textContent = CFG.SITE_SUB;
  $('#siteTitle').textContent = CFG.SITE_TITLE;

  const startBtn = $('#startBtn');
  startBtn.disabled = true;

  const [ops, wb, wbRes, evRows, cafeRows, shipRows] = await Promise.all([
    getCSV(sheetURL(TABS.operators) || CFG.OPERATOR_SHEET_URL, 'data/operators.csv'),
    getCSV(sheetURL(TABS.whiteboard) || CFG.WHITEBOARD_SHEET_URL, 'data/whiteboard.csv'),
    getSheet(TABS.whiteboardResponses, true),
    getSheet(TABS.events), getSheet(TABS.cafeteria), getSheet(TABS.ship),
  ]);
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
    route();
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
