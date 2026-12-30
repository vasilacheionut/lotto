const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const CACHE_DIR = path.join(DATA_DIR, 'cache');
const CACHE_MAGIC = 0x4c4f5431; // 'LOT1'
const CACHE_VERSION = 2; // v2: sorted ascending by combination key (N1..Nk)
const CHUNK_SIZE = 4000;
const MAX_HEAVY_CACHE = 8; // LRU bound for k = 3, 4, 5

// Ensure persistent cache directory exists
fs.mkdirSync(CACHE_DIR, { recursive: true });

// ---------- Bootstrap: read JSON datasets ONCE at startup ----------
const STORICO_PATH = path.join(DATA_DIR, 'storico.json');
const numeriList = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'numeri_lotto.json'), 'utf8'));
const ruote = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'ruote.json'), 'utf8'));
const validRuotaCodes = new Set(ruote.map((r) => r.ruota));

const ARCHIVIO_OPTION = Object.freeze({ id: 12, ruota: 'ALL', nome: 'Archivio Completo' });
const selectableRuote = Object.freeze([...ruote, ARCHIVIO_OPTION]);

// Fast lookup table (index 1..90) instead of Map for O(1) array access
const numeriTable = new Array(91);
for (const n of numeriList) {
  numeriTable[n.nr] = n;
}

// Branchless 30-bit SWAR popcount (no allocations, JIT-friendly in V8)
function popcount30(v) {
  v = v - ((v >>> 1) & 0x55555555);
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

function buildEnrichedDraw(row, id) {
  const [, data, ruota, raw1, raw2, raw3, raw4, raw5] = row;
  // Proven 9-comparator optimal sorting network for 5 ints (verified across all 5! = 120 permutations)
  let a = raw1, b = raw2, c = raw3, d = raw4, e = raw5;
  let t;
  if (a > b) { t = a; a = b; b = t; }
  if (d > e) { t = d; d = e; e = t; }
  if (c > e) { t = c; c = e; e = t; }
  if (c > d) { t = c; c = d; d = t; }
  if (b > e) { t = b; b = e; e = t; }
  if (a > d) { t = a; a = d; d = t; }
  if (a > c) { t = a; a = c; c = t; }
  if (b > d) { t = b; b = d; d = t; }
  if (b > c) { t = b; b = c; c = t; }

  const m1 = numeriTable[a];
  const m2 = numeriTable[b];
  const m3 = numeriTable[c];
  const m4 = numeriTable[d];
  const m5 = numeriTable[e];

  const c1 = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const c2 = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  c1[m1.nr_c1]++; c2[m1.nr_c2]++;
  c1[m2.nr_c1]++; c2[m2.nr_c2]++;
  c1[m3.nr_c1]++; c2[m3.nr_c2]++;
  c1[m4.nr_c1]++; c2[m4.nr_c2]++;
  c1[m5.nr_c1]++; c2[m5.nr_c2]++;

  let pp = 0, pi = 0, ip = 0, ii = 0;
  const metas = [m1, m2, m3, m4, m5];
  for (let i = 0; i < 5; i++) {
    const p1 = (metas[i].nr_c1 & 1) === 0;
    const p2 = (metas[i].nr_c2 & 1) === 0;
    if (p1 && p2) pp++;
    else if (p1) pi++;
    else if (p2) ip++;
    else ii++;
  }

  return Object.freeze({
    id,
    ruota,
    data,
    n1: a, n2: b, n3: c, n4: d, n5: e,
    pp, pi, ip, ii,
    vn: a + b + c + d + e,
    vc: m1.nr_c1 + m1.nr_c2 + m2.nr_c1 + m2.nr_c2 + m3.nr_c1 + m3.nr_c2 + m4.nr_c1 + m4.nr_c2 + m5.nr_c1 + m5.nr_c2,
    d1: m1.distanza, d2: m2.distanza, d3: m3.distanza, d4: m4.distanza, d5: m5.distanza,
    dp: m1.dp + m2.dp + m3.dp + m4.dp + m5.dp,
    di: m1.di + m2.di + m3.di + m4.di + m5.di,
    v1: m1.valcifre, v2: m2.valcifre, v3: m3.valcifre, v4: m4.valcifre, v5: m5.valcifre,
    c1_0: c1[0], c1_1: c1[1], c1_2: c1[2], c1_3: c1[3], c1_4: c1[4], c1_5: c1[5],
    c1_6: c1[6], c1_7: c1[7], c1_8: c1[8], c1_9: c1[9],
    c2_0: c2[0], c2_1: c2[1], c2_2: c2[2], c2_3: c2[3], c2_4: c2[4],
    c2_5: c2[5], c2_6: c2[6], c2_7: c2[7], c2_8: c2[8], c2_9: c2[9],
  });
}

// ---------- Pre-compute ALL draws + 90-bit bitmasks (reusable after admin import) ----------
let TOTAL_DRAWS = 0;
let archivioDraws = [];
let allM0 = new Uint32Array(0);
let allM1 = new Uint32Array(0);
let allM2 = new Uint32Array(0);
let ruotaIndex = new Map();
let allIndex = { code: 'ALL', length: 0, indices: null, m0: allM0, m1: allM1, m2: allM2 };
let dataVersion = '0';

function computeDataVersion(count) {
  let mtime = 0;
  try {
    mtime = Math.floor(fs.statSync(STORICO_PATH).mtimeMs);
  } catch {}
  return `${count.toString(36)}-${mtime.toString(36)}`;
}

function rebuildInMemoryIndex(rawRows) {
  const total = rawRows.length;
  const draws = new Array(total);
  const m0Arr = new Uint32Array(total);
  const m1Arr = new Uint32Array(total);
  const m2Arr = new Uint32Array(total);

  const tempIndices = new Map();
  for (const r of ruote) {
    tempIndices.set(r.ruota, []);
  }

  for (let i = 0; i < total; i++) {
    const row = rawRows[i];
    const enriched = buildEnrichedDraw(row, i + 1);
    draws[i] = enriched;

    let w0 = 0, w1 = 0, w2 = 0;
    const nums = [enriched.n1, enriched.n2, enriched.n3, enriched.n4, enriched.n5];
    for (let j = 0; j < 5; j++) {
      const bit = nums[j] - 1;
      if (bit < 30) w0 |= (1 << bit);
      else if (bit < 60) w1 |= (1 << (bit - 30));
      else w2 |= (1 << (bit - 60));
    }
    m0Arr[i] = w0 >>> 0;
    m1Arr[i] = w1 >>> 0;
    m2Arr[i] = w2 >>> 0;

    const list = tempIndices.get(enriched.ruota);
    if (list) list.push(i);
  }

  const nextRuotaIndex = new Map();
  for (const [code, idxList] of tempIndices.entries()) {
    const len = idxList.length;
    const indices = new Uint32Array(len);
    const m0 = new Uint32Array(len);
    const m1 = new Uint32Array(len);
    const m2 = new Uint32Array(len);
    for (let i = 0; i < len; i++) {
      const gi = idxList[i];
      indices[i] = gi;
      m0[i] = m0Arr[gi];
      m1[i] = m1Arr[gi];
      m2[i] = m2Arr[gi];
    }
    nextRuotaIndex.set(code, { code, length: len, indices, m0, m1, m2 });
  }

  TOTAL_DRAWS = total;
  archivioDraws = draws;
  allM0 = m0Arr;
  allM1 = m1Arr;
  allM2 = m2Arr;
  ruotaIndex = nextRuotaIndex;
  allIndex = {
    code: 'ALL',
    length: total,
    indices: null,
    m0: m0Arr,
    m1: m1Arr,
    m2: m2Arr,
  };
  dataVersion = computeDataVersion(total);
}

{
  const initialRaw = JSON.parse(fs.readFileSync(STORICO_PATH, 'utf8'));
  rebuildInMemoryIndex(initialRaw);
  initialRaw.length = 0;
}

function getDataVersion() {
  return dataVersion;
}

function getIndexForCode(code) {
  return code === 'ALL' ? allIndex : (ruotaIndex.get(code) || null);
}

// ---------- Ruote & Archivio (O(1) access, zero re-enrichment) ----------
function getAllRuote() {
  return ruote;
}

function getArchivioOption() {
  return ARCHIVIO_OPTION;
}

function getSelectableRuote() {
  return selectableRuote;
}

function getRuotaById(id) {
  return selectableRuote.find((r) => r.id === Number(id)) || ruote[0];
}

function getArchivioCount() {
  return TOTAL_DRAWS;
}

function getArchivioLatest(limit = 22) {
  const count = Math.min(limit, TOTAL_DRAWS);
  const out = new Array(count);
  for (let i = 0; i < count; i++) {
    out[i] = archivioDraws[TOTAL_DRAWS - 1 - i];
  }
  return out;
}

function getArchivioPage(maxOnPage, lastId) {
  const endIdx = Math.min(TOTAL_DRAWS, Math.max(0, Math.floor(lastId)));
  const startIdx = Math.max(0, endIdx - maxOnPage);
  return archivioDraws.slice(startIdx, endIdx);
}

function getRuotaCount(code) {
  if (code === 'ALL') return TOTAL_DRAWS;
  const idx = ruotaIndex.get(code);
  return idx ? idx.length : 0;
}

function getRuotaPage(code, maxOnPage, lastId) {
  if (code === 'ALL') return getArchivioPage(maxOnPage, lastId);
  const idx = ruotaIndex.get(code);
  if (!idx) return [];
  const endPos = Math.min(idx.length, Math.max(0, Math.floor(lastId)));
  const startPos = Math.max(0, endPos - maxOnPage);
  const out = new Array(endPos - startPos);
  for (let p = startPos; p < endPos; p++) {
    const draw = archivioDraws[idx.indices[p]];
    out[p - startPos] = { ...draw, id: p + 1 };
  }
  return out;
}

// ---------- Advanced Draw Filters (ΣN, Σc, dP/dI, d, v, c1, c2, PP/PI/IP/II) ----------
function parseOptionalInt(raw, min, max) {
  if (raw === undefined || raw === null) return null;
  const s = String(raw).trim();
  if (s === '') return null;
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return Math.max(min, Math.min(max, Math.trunc(n)));
}

function parseDrawFilters(input = {}) {
  let snMin = parseOptionalInt(input.sn_min, 15, 440);
  let snMax = parseOptionalInt(input.sn_max, 15, 440);
  if (snMin !== null && snMax !== null && snMin > snMax) {
    const tmp = snMin; snMin = snMax; snMax = tmp;
  }

  let scMin = parseOptionalInt(input.sc_min, 5, 85);
  let scMax = parseOptionalInt(input.sc_max, 5, 85);
  if (scMin !== null && scMax !== null && scMin > scMax) {
    const tmp = scMin; scMin = scMax; scMax = tmp;
  }

  const dp = parseOptionalInt(input.dp, 0, 5);
  const dist = parseOptionalInt(input.dist, 0, 9);
  const val = parseOptionalInt(input.val, 1, 18);

  const c1 = parseOptionalInt(input.c1, 0, 9);
  const c1Min = c1 !== null ? (parseOptionalInt(input.c1_min, 1, 5) ?? 1) : 1;

  const c2 = parseOptionalInt(input.c2, 0, 9);
  const c2Min = c2 !== null ? (parseOptionalInt(input.c2_min, 1, 5) ?? 1) : 1;

  const rawParity = typeof input.parity === 'string' ? input.parity.trim().toUpperCase() : '';
  const parity = (rawParity === 'PP' || rawParity === 'PI' || rawParity === 'IP' || rawParity === 'II') ? rawParity : null;
  const parityMin = parity !== null ? (parseOptionalInt(input.parity_min, 1, 5) ?? 2) : 2;

  const params = new URLSearchParams();
  let activeCount = 0;
  if (snMin !== null || snMax !== null) {
    activeCount++;
    if (snMin !== null) params.set('sn_min', String(snMin));
    if (snMax !== null) params.set('sn_max', String(snMax));
  }
  if (scMin !== null || scMax !== null) {
    activeCount++;
    if (scMin !== null) params.set('sc_min', String(scMin));
    if (scMax !== null) params.set('sc_max', String(scMax));
  }
  if (dp !== null) { activeCount++; params.set('dp', String(dp)); }
  if (dist !== null) { activeCount++; params.set('dist', String(dist)); }
  if (val !== null) { activeCount++; params.set('val', String(val)); }
  if (c1 !== null) {
    activeCount++;
    params.set('c1', String(c1));
    if (c1Min > 1) params.set('c1_min', String(c1Min));
  }
  if (c2 !== null) {
    activeCount++;
    params.set('c2', String(c2));
    if (c2Min > 1) params.set('c2_min', String(c2Min));
  }
  if (parity !== null) {
    activeCount++;
    params.set('parity', parity);
    params.set('parity_min', String(parityMin));
  }

  return {
    snMin, snMax,
    scMin, scMax,
    dp,
    dist,
    val,
    c1, c1Min,
    c2, c2Min,
    parity, parityMin,
    active: activeCount > 0,
    activeCount,
    queryString: params.toString(),
  };
}

function matchesDrawFilters(d, f) {
  if (!f || !f.active) return true;
  if (f.snMin !== null && d.vn < f.snMin) return false;
  if (f.snMax !== null && d.vn > f.snMax) return false;
  if (f.scMin !== null && d.vc < f.scMin) return false;
  if (f.scMax !== null && d.vc > f.scMax) return false;
  if (f.dp !== null && d.dp !== f.dp) return false;
  if (f.dist !== null && d.d1 !== f.dist && d.d2 !== f.dist && d.d3 !== f.dist && d.d4 !== f.dist && d.d5 !== f.dist) return false;
  if (f.val !== null && d.v1 !== f.val && d.v2 !== f.val && d.v3 !== f.val && d.v4 !== f.val && d.v5 !== f.val) return false;
  if (f.c1 !== null && d['c1_' + f.c1] < f.c1Min) return false;
  if (f.c2 !== null && d['c2_' + f.c2] < f.c2Min) return false;
  if (f.parity !== null) {
    const cnt = f.parity === 'PP' ? d.pp : f.parity === 'PI' ? d.pi : f.parity === 'IP' ? d.ip : d.ii;
    if (cnt < f.parityMin) return false;
  }
  return true;
}

function getDrawsPageFiltered(code, filters, offset = 0, pageSize = 90) {
  const idx = getIndexForCode(code);
  if (!idx) return { rows: [], totalMatches: 0, elapsedMs: 0 };
  const safeOffset = Math.max(0, Math.floor(offset));
  const safeLimit = Math.max(1, Math.min(100, Math.floor(pageSize)));
  const startMs = performance.now();
  const { indices, length } = idx;
  const rows = [];
  let totalMatches = 0;

  for (let i = length - 1; i >= 0; i--) {
    const gi = indices ? indices[i] : i;
    const draw = archivioDraws[gi];
    if (!matchesDrawFilters(draw, filters)) continue;
    if (totalMatches >= safeOffset && rows.length < safeLimit) {
      rows.push(indices ? { ...draw, id: i + 1 } : draw);
    }
    totalMatches++;
  }
  const elapsedMs = Number((performance.now() - startMs).toFixed(2));
  return { rows, totalMatches, elapsedMs };
}

// ---------- Bitmask Verifica (scans 67,243 draws in ~0.5 ms) ----------
function parseTargetNumbers(inputStr) {
  const rawTokens = String(inputStr || '').split(/[\s,;]+/).filter(Boolean);
  let t0 = 0, t1 = 0, t2 = 0;
  const targetNums = [];
  for (let i = 0; i < rawTokens.length; i++) {
    const n = parseInt(rawTokens[i], 10);
    if (!Number.isInteger(n) || n < 1 || n > 90) continue;
    const bit = n - 1;
    if (bit < 30) {
      const m = 1 << bit;
      if (t0 & m) continue;
      t0 |= m;
    } else if (bit < 60) {
      const m = 1 << (bit - 30);
      if (t1 & m) continue;
      t1 |= m;
    } else {
      const m = 1 << (bit - 60);
      if (t2 & m) continue;
      t2 |= m;
    }
    targetNums.push(n);
  }
  return { numbers: targetNums, t0: t0 >>> 0, t1: t1 >>> 0, t2: t2 >>> 0 };
}

function csvCell(val) {
  const s = val == null ? '' : String(val);
  const safe = /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
  if (/[",\n\r]/.test(safe)) {
    return '"' + safe.replace(/"/g, '""') + '"';
  }
  return safe;
}

function verificaRuota(code, inputStr, min = 1, max = 5, offset = 0, pageSize = 90, filters = null) {
  const emptyStats = { ritardo: null, ultimaData: null, maxRitardo: null, mediaIntervallo: null };
  const { numbers, t0, t1, t2 } = parseTargetNumbers(inputStr);
  const useFilters = Boolean(filters && filters.active);
  if (numbers.length === 0) {
    return { rows: [], numbers: [], totalMatches: 0, elapsedMs: 0, stats: emptyStats };
  }

  const idx = getIndexForCode(code);
  if (!idx) {
    return { rows: [], numbers, totalMatches: 0, elapsedMs: 0, stats: emptyStats };
  }

  const minVal = Math.max(0, Math.min(5, Number(min) || 0));
  const maxVal = Math.max(0, Math.min(5, Number(max) || 5));
  const safeOffset = Math.max(0, Math.floor(offset));
  const safeLimit = Math.max(1, Math.min(100, Math.floor(pageSize)));

  const startMs = performance.now();
  const { m0, m1, m2, indices, length } = idx;
  const pageRows = [];
  let totalMatches = 0;
  let newestMatchIdx = -1;
  let oldestMatchIdx = -1;
  let prevMatchIdx = -1;
  let ultimaData = null;
  let maxRitardo = 0;

  // Iterate newest-first; materialize ONLY rows belonging to the requested page!
  for (let i = length - 1; i >= 0; i--) {
    const found =
      popcount30(m0[i] & t0) +
      popcount30(m1[i] & t1) +
      popcount30(m2[i] & t2);

    if (found >= minVal && found <= maxVal) {
      const gi = indices ? indices[i] : i;
      const draw = archivioDraws[gi];
      if (useFilters && !matchesDrawFilters(draw, filters)) continue;

      if (newestMatchIdx === -1) {
        newestMatchIdx = i;
        ultimaData = draw.data;
        maxRitardo = (length - 1) - i;
      } else {
        const gap = prevMatchIdx - i;
        if (gap > maxRitardo) maxRitardo = gap;
      }
      prevMatchIdx = i;
      oldestMatchIdx = i;

      if (totalMatches >= safeOffset && pageRows.length < safeLimit) {
        pageRows.push({
          ...draw,
          id: i + 1,
          Found: found,
        });
      }
      totalMatches++;
    }
  }

  const stats = totalMatches > 0
    ? {
        ritardo: (length - 1) - newestMatchIdx,
        ultimaData,
        maxRitardo,
        mediaIntervallo: totalMatches > 1
          ? Number(((newestMatchIdx - oldestMatchIdx) / (totalMatches - 1)).toFixed(1))
          : null,
      }
    : emptyStats;

  const elapsedMs = Number((performance.now() - startMs).toFixed(2));
  return { rows: pageRows, numbers, totalMatches, elapsedMs, stats };
}

function exportVerificaCsv(code, inputStr, min = 1, max = 5, maxRows = 10000, filters = null) {
  const { numbers, t0, t1, t2 } = parseTargetNumbers(inputStr);
  const idx = getIndexForCode(code);
  const useFilters = Boolean(filters && filters.active);
  const header = ['Id', 'Ruota', 'Data', 'N1', 'N2', 'N3', 'N4', 'N5', 'PP', 'PI', 'IP', 'II', 'SommaN', 'SommaCifre', 'dP', 'dI', 'Found'].join(',');
  if (numbers.length === 0 || !idx) {
    return '\uFEFF' + header + '\r\n';
  }

  const minVal = Math.max(0, Math.min(5, Number(min) || 0));
  const maxVal = Math.max(0, Math.min(5, Number(max) || 5));
  const { m0, m1, m2, indices, length } = idx;
  const lines = [header];
  let written = 0;

  for (let i = length - 1; i >= 0 && written < maxRows; i--) {
    const found =
      popcount30(m0[i] & t0) +
      popcount30(m1[i] & t1) +
      popcount30(m2[i] & t2);
    if (found < minVal || found > maxVal) continue;
    const gi = indices ? indices[i] : i;
    const d = archivioDraws[gi];
    if (useFilters && !matchesDrawFilters(d, filters)) continue;
    lines.push([
      i + 1,
      d.ruota,
      d.data,
      d.n1, d.n2, d.n3, d.n4, d.n5,
      d.pp, d.pi, d.ip, d.ii,
      d.vn, d.vc,
      d.dp, d.di,
      found,
    ].map(csvCell).join(','));
    written++;
  }
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

// ---------- Admin Import: validate, deduplicate, atomic write, live re-index ----------
function isValidIsoDate(str) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && (dt.getUTCMonth() + 1) === m && dt.getUTCDate() === d;
}

function normalizeImportedEntry(entry) {
  let data = '';
  let ruota = '';
  let nums = [];

  if (Array.isArray(entry)) {
    if (entry.length === 8) {
      data = String(entry[1] ?? '').trim();
      ruota = String(entry[2] ?? '').trim().toUpperCase();
      nums = entry.slice(3, 8);
    } else if (entry.length === 7) {
      data = String(entry[0] ?? '').trim();
      ruota = String(entry[1] ?? '').trim().toUpperCase();
      nums = entry.slice(2, 7);
    } else {
      return { error: 'Formato riga non valido (attesi 7 o 8 campi).' };
    }
  } else if (entry && typeof entry === 'object') {
    data = String(entry.data ?? entry.date ?? '').trim();
    ruota = String(entry.ruota ?? entry.wheel ?? '').trim().toUpperCase();
    if (Array.isArray(entry.numeri || entry.numbers)) {
      nums = (entry.numeri || entry.numbers).slice(0, 5);
    } else {
      nums = [entry.n1, entry.n2, entry.n3, entry.n4, entry.n5];
    }
  } else {
    return { error: 'Elemento non valido.' };
  }

  if (!isValidIsoDate(data)) {
    return { error: `Data non valida: "${data}" (usa YYYY-MM-DD).` };
  }
  if (!validRuotaCodes.has(ruota)) {
    return { error: `Ruota non valida: "${ruota}" (codici ammessi: ${Array.from(validRuotaCodes).join(', ')}).` };
  }
  if (nums.length !== 5) {
    return { error: 'Servono esattamente 5 numeri.' };
  }

  const parsed = [];
  const seen = new Set();
  for (let i = 0; i < 5; i++) {
    const raw = nums[i];
    if (raw === undefined || raw === null || String(raw).trim() === '') {
      return { error: 'Manca uno dei 5 numeri.' };
    }
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 1 || n > 90) {
      return { error: `Numero fuori intervallo 1–90: "${raw}".` };
    }
    if (seen.has(n)) {
      return { error: `Numero duplicato nella stessa estrazione: ${n}.` };
    }
    seen.add(n);
    parsed.push(n);
  }
  parsed.sort((a, b) => a - b);
  return { row: [0, data, ruota, parsed[0], parsed[1], parsed[2], parsed[3], parsed[4]], key: `${data}|${ruota}` };
}

function parseImportInput(input) {
  if (Array.isArray(input)) {
    return input.map((item, idx) => ({ line: idx + 1, item }));
  }
  const text = String(input || '').trim();
  if (!text) return [];
  if (text.startsWith('[')) {
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed)) throw new Error('Il JSON deve essere un array di estrazioni.');
    return parsed.map((item, idx) => ({ line: idx + 1, item }));
  }
  const lines = text.split(/\r?\n/);
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i].trim();
    if (!rawLine || rawLine.startsWith('#')) continue;
    const cols = rawLine.split(/[;,\t\s]+/).filter(Boolean);
    // Skip optional header row
    if (i === 0 && /^(data|date|id)$/i.test(cols[0]) && isNaN(Number(cols[cols.length - 1]))) {
      continue;
    }
    out.push({ line: i + 1, item: cols });
  }
  return out;
}

function importNewDraws(input, options = {}) {
  if (rebuildState.running) {
    throw new Error('Impossibile importare mentre è in corso la rigenerazione della cache.');
  }
  const dryRun = Boolean(options.dryRun);
  const parsedItems = parseImportInput(input);
  if (parsedItems.length === 0) {
    throw new Error('Nessuna riga da importare.');
  }
  if (parsedItems.length > 5000) {
    throw new Error('Massimo 5.000 estrazioni per singola importazione.');
  }

  const existingKeys = new Set();
  for (let i = 0; i < TOTAL_DRAWS; i++) {
    const d = archivioDraws[i];
    existingKeys.add(`${d.data}|${d.ruota}`);
  }

  const batchKeys = new Set();
  const toAdd = [];
  const errors = [];
  let skippedDuplicates = 0;

  for (const { line, item } of parsedItems) {
    const res = normalizeImportedEntry(item);
    if (res.error) {
      if (errors.length < 25) errors.push(`Riga ${line}: ${res.error}`);
      continue;
    }
    if (existingKeys.has(res.key) || batchKeys.has(res.key)) {
      skippedDuplicates++;
      continue;
    }
    batchKeys.add(res.key);
    toAdd.push(res.row);
  }

  if (toAdd.length === 0 || dryRun) {
    return {
      added: dryRun ? toAdd.length : 0,
      skippedDuplicates,
      errors,
      dryRun,
      totalDraws: TOTAL_DRAWS,
      latestDate: TOTAL_DRAWS > 0 ? archivioDraws[TOTAL_DRAWS - 1].data : null,
    };
  }

  const currentRaw = JSON.parse(fs.readFileSync(STORICO_PATH, 'utf8'));
  const merged = currentRaw.concat(toAdd);
  merged.sort((a, b) => {
    if (a[1] < b[1]) return -1;
    if (a[1] > b[1]) return 1;
    if (a[2] < b[2]) return -1;
    if (a[2] > b[2]) return 1;
    return 0;
  });
  for (let i = 0; i < merged.length; i++) {
    merged[i][0] = i + 1;
  }

  const tmpPath = `${STORICO_PATH}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(merged), 'utf8');
  fs.renameSync(tmpPath, STORICO_PATH);

  // Clear in-memory caches and rebuild indexes cleanly
  pinnedFreqCache.clear();
  heavyFreqLRU.clear();
  sortOrderLRU.clear();
  parityStatsCache.clear();
  rebuildInMemoryIndex(merged);
  rebuildState.totalDraws = TOTAL_DRAWS;

  // Remove stale disk binary freq caches (totalDraws header changed anyway, keeping disk clean)
  try {
    for (const f of fs.readdirSync(CACHE_DIR)) {
      if (f.startsWith('freq_') && f.endsWith('.bin')) {
        fs.unlinkSync(path.join(CACHE_DIR, f));
      }
    }
  } catch {}

  const latestDate = TOTAL_DRAWS > 0 ? archivioDraws[TOTAL_DRAWS - 1].data : null;
  return {
    added: toAdd.length,
    skippedDuplicates,
    errors,
    dryRun: false,
    totalDraws: TOTAL_DRAWS,
    latestDate,
    dataVersion,
  };
}

// ---------- Persistent Columnar Frequency Cache (k = 1..5) ----------
// Binary layout: [magic:u32][version:u32][k:u32][totalDraws:u32][len:u32]
// Followed by: keys (Float64Array[len]), freqs (Uint32Array[len]), lastIdx (Uint32Array[len])
const pinnedFreqCache = new Map(); // k = 1, 2 (tiny, <0.5 MB total)
const heavyFreqLRU = new Map();    // k = 3, 4, 5 (bounded LRU)
const sortOrderLRU = new Map();    // Cached Uint32Array freq_desc index permutations (bounded)
const inflightBuilds = new Map();  // Deduplicate concurrent builds for same key
const MAX_SORT_LRU = 6;

function cacheFilePath(code, k) {
  return path.join(CACHE_DIR, `freq_${code}_${k}.bin`);
}

function getFromMemoryCache(cacheKey, k) {
  if (k <= 2) return pinnedFreqCache.get(cacheKey) || null;
  const hit = heavyFreqLRU.get(cacheKey);
  if (!hit) return null;
  // Refresh LRU recency
  heavyFreqLRU.delete(cacheKey);
  heavyFreqLRU.set(cacheKey, hit);
  return hit;
}

function setInMemoryCache(cacheKey, k, table) {
  if (k <= 2) {
    pinnedFreqCache.set(cacheKey, table);
    return;
  }
  if (heavyFreqLRU.has(cacheKey)) heavyFreqLRU.delete(cacheKey);
  heavyFreqLRU.set(cacheKey, table);
  while (heavyFreqLRU.size > MAX_HEAVY_CACHE) {
    const oldestKey = heavyFreqLRU.keys().next().value;
    heavyFreqLRU.delete(oldestKey);
  }
}

function writeBinaryCache(filePath, k, table) {
  const len = table.length;
  const headerSize = 20;
  const keysBytes = len * 8;
  const freqsBytes = len * 4;
  const lastIdxBytes = len * 4;
  const buf = Buffer.allocUnsafe(headerSize + keysBytes + freqsBytes + lastIdxBytes);

  buf.writeUInt32LE(CACHE_MAGIC, 0);
  buf.writeUInt32LE(CACHE_VERSION, 4);
  buf.writeUInt32LE(k, 8);
  buf.writeUInt32LE(TOTAL_DRAWS, 12);
  buf.writeUInt32LE(len, 16);

  Buffer.from(table.keys.buffer, table.keys.byteOffset, keysBytes).copy(buf, headerSize);
  Buffer.from(table.freqs.buffer, table.freqs.byteOffset, freqsBytes).copy(buf, headerSize + keysBytes);
  Buffer.from(table.lastIdx.buffer, table.lastIdx.byteOffset, lastIdxBytes).copy(buf, headerSize + keysBytes + freqsBytes);

  const tmpPath = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, buf);
  fs.renameSync(tmpPath, filePath);
}

function readBinaryCache(filePath, expectedK) {
  try {
    if (!fs.existsSync(filePath)) return null;
    const buf = fs.readFileSync(filePath);
    if (buf.length < 20) return null;
    const magic = buf.readUInt32LE(0);
    const version = buf.readUInt32LE(4);
    const k = buf.readUInt32LE(8);
    const totalDraws = buf.readUInt32LE(12);
    const len = buf.readUInt32LE(16);

    if (magic !== CACHE_MAGIC || version !== CACHE_VERSION || k !== expectedK || totalDraws !== TOTAL_DRAWS) {
      return null;
    }
    const expectedSize = 20 + len * 16;
    if (buf.length !== expectedSize) return null;

    // Copy into properly aligned ArrayBuffers (required for Float64Array/Uint32Array)
    const keysBuf = new ArrayBuffer(len * 8);
    buf.copy(Buffer.from(keysBuf), 0, 20, 20 + len * 8);
    const keys = new Float64Array(keysBuf);

    const freqsOffset = 20 + len * 8;
    const freqsBuf = new ArrayBuffer(len * 4);
    buf.copy(Buffer.from(freqsBuf), 0, freqsOffset, freqsOffset + len * 4);
    const freqs = new Uint32Array(freqsBuf);

    const lastIdxOffset = freqsOffset + len * 4;
    const lastIdxBuf = new ArrayBuffer(len * 4);
    buf.copy(Buffer.from(lastIdxBuf), 0, lastIdxOffset, lastIdxOffset + len * 4);
    const lastIdx = new Uint32Array(lastIdxBuf);

    let maxFreq = 1;
    for (let i = 0; i < len; i++) {
      if (freqs[i] > maxFreq) maxFreq = freqs[i];
    }

    return { k, length: len, keys, freqs, lastIdx, maxFreq };
  } catch {
    return null;
  }
}

function encodeAndInsert(counts, key, gi) {
  const existing = counts.get(key);
  if (existing) {
    existing.freq += 1;
    existing.lastIdx = gi;
  } else {
    counts.set(key, { key, freq: 1, lastIdx: gi });
  }
}

function yieldEventLoop() {
  return new Promise((resolve) => setImmediate(resolve));
}

// Sparse generation: only combinations that actually occurred in historical draws
async function computeFrequenzeAsync(code, k, yieldEvery = CHUNK_SIZE) {
  const idx = getIndexForCode(code);
  if (!idx) {
    return { k, length: 0, keys: new Float64Array(0), freqs: new Uint32Array(0), lastIdx: new Uint32Array(0) };
  }

  const { indices, length } = idx;
  const counts = new Map();

  for (let i = 0; i < length; i++) {
    const gi = indices ? indices[i] : i;
    const d = archivioDraws[gi];
    const n1 = d.n1, n2 = d.n2, n3 = d.n3, n4 = d.n4, n5 = d.n5;

    if (k === 1) {
      encodeAndInsert(counts, n1, gi);
      encodeAndInsert(counts, n2, gi);
      encodeAndInsert(counts, n3, gi);
      encodeAndInsert(counts, n4, gi);
      encodeAndInsert(counts, n5, gi);
    } else if (k === 2) {
      encodeAndInsert(counts, n1 * 100 + n2, gi);
      encodeAndInsert(counts, n1 * 100 + n3, gi);
      encodeAndInsert(counts, n1 * 100 + n4, gi);
      encodeAndInsert(counts, n1 * 100 + n5, gi);
      encodeAndInsert(counts, n2 * 100 + n3, gi);
      encodeAndInsert(counts, n2 * 100 + n4, gi);
      encodeAndInsert(counts, n2 * 100 + n5, gi);
      encodeAndInsert(counts, n3 * 100 + n4, gi);
      encodeAndInsert(counts, n3 * 100 + n5, gi);
      encodeAndInsert(counts, n4 * 100 + n5, gi);
    } else if (k === 3) {
      encodeAndInsert(counts, n1 * 10000 + n2 * 100 + n3, gi);
      encodeAndInsert(counts, n1 * 10000 + n2 * 100 + n4, gi);
      encodeAndInsert(counts, n1 * 10000 + n2 * 100 + n5, gi);
      encodeAndInsert(counts, n1 * 10000 + n3 * 100 + n4, gi);
      encodeAndInsert(counts, n1 * 10000 + n3 * 100 + n5, gi);
      encodeAndInsert(counts, n1 * 10000 + n4 * 100 + n5, gi);
      encodeAndInsert(counts, n2 * 10000 + n3 * 100 + n4, gi);
      encodeAndInsert(counts, n2 * 10000 + n3 * 100 + n5, gi);
      encodeAndInsert(counts, n2 * 10000 + n4 * 100 + n5, gi);
      encodeAndInsert(counts, n3 * 10000 + n4 * 100 + n5, gi);
    } else if (k === 4) {
      encodeAndInsert(counts, ((n2 * 100 + n3) * 100 + n4) * 100 + n5, gi);
      encodeAndInsert(counts, ((n1 * 100 + n3) * 100 + n4) * 100 + n5, gi);
      encodeAndInsert(counts, ((n1 * 100 + n2) * 100 + n4) * 100 + n5, gi);
      encodeAndInsert(counts, ((n1 * 100 + n2) * 100 + n3) * 100 + n5, gi);
      encodeAndInsert(counts, ((n1 * 100 + n2) * 100 + n3) * 100 + n4, gi);
    } else {
      encodeAndInsert(counts, (((n1 * 100 + n2) * 100 + n3) * 100 + n4) * 100 + n5, gi);
    }

    if (yieldEvery > 0 && i > 0 && i % yieldEvery === 0) {
      await yieldEventLoop();
    }
  }

  // Sort strictly ascending by combination numbers (N1, N2, ..., Nk)
  // Base-100 packed keys preserve exact lexicographical ascending order for all k = 1..5.
  const entries = Array.from(counts.values());
  await yieldEventLoop();
  entries.sort((a, b) => a.key - b.key);

  const len = entries.length;
  const keys = new Float64Array(len);
  const freqs = new Uint32Array(len);
  const lastIdx = new Uint32Array(len);
  let maxFreq = 1;
  for (let i = 0; i < len; i++) {
    const e = entries[i];
    keys[i] = e.key;
    freqs[i] = e.freq;
    lastIdx[i] = e.lastIdx;
    if (e.freq > maxFreq) maxFreq = e.freq;
  }

  const table = { k, length: len, keys, freqs, lastIdx, maxFreq };
  const filePath = cacheFilePath(code, k);
  writeBinaryCache(filePath, k, table);
  return table;
}

async function getFrequenzeTableAsync(code, k) {
  const cacheKey = `${code}_${k}`;
  const memHit = getFromMemoryCache(cacheKey, k);
  if (memHit) return memHit;

  // Check persistent binary disk cache before computing
  const diskHit = readBinaryCache(cacheFilePath(code, k), k);
  if (diskHit) {
    setInMemoryCache(cacheKey, k, diskHit);
    return diskHit;
  }

  // Deduplicate concurrent builds for the exact same (code, k)
  if (inflightBuilds.has(cacheKey)) {
    return inflightBuilds.get(cacheKey);
  }

  const promise = computeFrequenzeAsync(code, k)
    .then((table) => {
      setInMemoryCache(cacheKey, k, table);
      inflightBuilds.delete(cacheKey);
      return table;
    })
    .catch((err) => {
      inflightBuilds.delete(cacheKey);
      throw err;
    });

  inflightBuilds.set(cacheKey, promise);
  return promise;
}

function getFreqDescOrder(cacheKey, table) {
  const hit = sortOrderLRU.get(cacheKey);
  if (hit && hit.length === table.length) {
    sortOrderLRU.delete(cacheKey);
    sortOrderLRU.set(cacheKey, hit);
    return hit;
  }
  const { length, freqs, lastIdx } = table;
  const order = new Uint32Array(length);
  for (let i = 0; i < length; i++) order[i] = i;
  // Sort by frequency desc, then most recent draw index desc
  order.sort((a, b) => (freqs[b] - freqs[a]) || (lastIdx[b] - lastIdx[a]));
  sortOrderLRU.set(cacheKey, order);
  while (sortOrderLRU.size > MAX_SORT_LRU) {
    const oldest = sortOrderLRU.keys().next().value;
    sortOrderLRU.delete(oldest);
  }
  return order;
}

function hydrateFreqPage(code, table, offset, pageSize, sortMode = 'key') {
  const { k, length, keys, freqs, lastIdx } = table;
  const start = Math.max(0, Math.min(length, offset));
  const end = Math.min(length, start + pageSize);
  const rows = new Array(end - start);

  let order = null;
  if (sortMode === 'freq_desc' || sortMode === 'freq_asc') {
    order = getFreqDescOrder(`${code}_${k}`, table);
  }

  for (let i = start; i < end; i++) {
    const idx = sortMode === 'freq_desc'
      ? order[i]
      : sortMode === 'freq_asc'
        ? order[length - 1 - i]
        : i;
    let val = keys[idx];
    const lastDraw = archivioDraws[lastIdx[idx]];
    const item = {
      id: i + 1,
      ruota: lastDraw ? lastDraw.ruota : code,
      data: lastDraw ? lastDraw.data : '',
      drawId: lastDraw ? lastDraw.id : 0,
      drawNums: lastDraw ? [lastDraw.n1, lastDraw.n2, lastDraw.n3, lastDraw.n4, lastDraw.n5] : [],
      frequenza: freqs[idx],
    };
    // Decode base-100 packed integer back into n1..nk
    for (let p = k; p >= 1; p--) {
      item[`n${p}`] = val % 100;
      val = Math.floor(val / 100);
    }
    rows[i - start] = item;
  }
  return rows;
}

async function getFrequenzeCountAsync(code, k) {
  const table = await getFrequenzeTableAsync(code, k);
  return table.length;
}

async function getFrequenzePageAsync(code, k, offset = 0, pageSize = 90, sortMode = 'key') {
  const safeSort = sortMode === 'freq_desc' || sortMode === 'freq_asc' ? sortMode : 'key';
  const table = await getFrequenzeTableAsync(code, k);
  const rows = hydrateFreqPage(code, table, offset, pageSize, safeSort);
  return { rows, totalCount: table.length, maxFreq: table.maxFreq || 1, sort: safeSort };
}

// ---------- Non-blocking async cache rebuild (admin only) ----------
const rebuildState = {
  running: false,
  current: 0,
  total: 0,
  currentTask: '',
  startedAt: null,
  finishedAt: null,
  totalDraws: TOTAL_DRAWS,
  wheelsCount: ruote.length,
  logs: [],
  error: null,
};

function getRebuildStatus() {
  return { ...rebuildState, logs: rebuildState.logs.slice(-60) };
}

function startRebuildAsync() {
  if (rebuildState.running) {
    return false;
  }

  const targets = [...ruote.map((r) => r.ruota), 'ALL'];
  rebuildState.running = true;
  rebuildState.current = 0;
  rebuildState.total = targets.length * 5;
  rebuildState.currentTask = 'Avvio rigenerazione...';
  rebuildState.startedAt = new Date().toISOString();
  rebuildState.finishedAt = null;
  rebuildState.logs = [];
  rebuildState.error = null;

  pinnedFreqCache.clear();
  heavyFreqLRU.clear();
  sortOrderLRU.clear();

  // Schedule asynchronously without blocking the HTTP response
  setImmediate(async () => {
    try {
      for (const code of targets) {
        const label = code === 'ALL' ? 'Archivio Completo' : code;
        rebuildState.logs.push(`Elaborazione ${label}...`);
        for (let k = 1; k <= 5; k++) {
          rebuildState.currentTask = `${label} · frequenze_${k}`;
          const t0 = performance.now();
          const table = await computeFrequenzeAsync(code, k, CHUNK_SIZE);
          if (k <= 2) {
            setInMemoryCache(`${code}_${k}`, k, table);
          }
          const ms = (performance.now() - t0).toFixed(1);
          rebuildState.current += 1;
          rebuildState.logs.push(`OK frequenze_${k} ${label}: ${table.length.toLocaleString('it-IT')} combinazioni (${ms} ms)`);
          await yieldEventLoop();
        }
      }
      rebuildState.currentTask = 'Completato';
      rebuildState.finishedAt = new Date().toISOString();
    } catch (err) {
      rebuildState.error = err?.message || 'Errore durante la rigenerazione.';
      rebuildState.currentTask = 'Errore';
      rebuildState.logs.push(`ERRORE: ${rebuildState.error}`);
    } finally {
      rebuildState.running = false;
    }
  });

  return true;
}

// Warm tiny k=1 tables in background shortly after startup (zero blocking)
setTimeout(() => {
  (async () => {
    try {
      for (const r of ruote) {
        await getFrequenzeTableAsync(r.ruota, 1);
      }
      await getFrequenzeTableAsync('ALL', 1);
    } catch {
      // Non-fatal background warm-up
    }
  })();
}, 100).unref();

// ---------- Digit Parity Classes (PP / PI / IP / II) for 1..90 ----------
// Single digits 1..9 are evaluated as 01..09 (leading digit 0 is even / Pari).
const PARITY_ORDER = Object.freeze(['PP', 'PI', 'IP', 'II']);
const PARITY_META = Object.freeze({
  PP: Object.freeze({ code: 'PP', label: 'Pari · Pari', colorName: 'Blu', ballClass: 'ball-pp' }),
  PI: Object.freeze({ code: 'PI', label: 'Pari · Dispari', colorName: 'Verde', ballClass: 'ball-pi' }),
  IP: Object.freeze({ code: 'IP', label: 'Dispari · Pari', colorName: 'Viola', ballClass: 'ball-ip' }),
  II: Object.freeze({ code: 'II', label: 'Dispari · Dispari', colorName: 'Rosso', ballClass: 'ball-ii' }),
});

const parityClassByNum = new Array(91).fill('PP');
const parityNumbersByClass = { PP: [], PI: [], IP: [], II: [] };
const distByNum = new Uint8Array(91);
const distNumbers = Array.from({ length: 10 }, () => []);
for (let n = 1; n <= 90; n++) {
  const tens = Math.floor(n / 10);
  const units = n % 10;
  const cls = (tens % 2 === 0 ? 'P' : 'I') + (units % 2 === 0 ? 'P' : 'I');
  parityClassByNum[n] = cls;
  parityNumbersByClass[cls].push(n);
  const dist = Math.abs(tens - units);
  distByNum[n] = dist;
  distNumbers[dist].push(n);
}

function getParityClass(n) {
  const v = Number(n);
  if (!Number.isInteger(v) || v < 1 || v > 90) return 'PP';
  return parityClassByNum[v];
}

function getParityBallClass(n) {
  return PARITY_META[getParityClass(n)].ballClass;
}

function getParityTitle(n) {
  const v = Number(n);
  if (!Number.isInteger(v) || v < 1 || v > 90) return '';
  const padded = String(v).padStart(2, '0');
  const cls = parityClassByNum[v];
  return `${padded} · ${cls} (${PARITY_META[cls].label}) · d=${distByNum[v]}`;
}

// Cache real occurrence counts per wheel / ALL (computed in ~1 ms once on demand)
const parityStatsCache = new Map();

function getParityLegendStats(code = 'ALL') {
  const safeCode = code === 'ALL' ? 'ALL' : (ruotaIndex.has(code) ? code : 'ALL');
  let cached = parityStatsCache.get(safeCode);
  if (!cached) {
    const idx = getIndexForCode(safeCode);
    const { indices, length } = idx;
    const counts = { PP: 0, PI: 0, IP: 0, II: 0 };
    const distCounts = new Uint32Array(10);
    for (let i = 0; i < length; i++) {
      const gi = indices ? indices[i] : i;
      const d = archivioDraws[gi];
      counts[parityClassByNum[d.n1]]++;
      counts[parityClassByNum[d.n2]]++;
      counts[parityClassByNum[d.n3]]++;
      counts[parityClassByNum[d.n4]]++;
      counts[parityClassByNum[d.n5]]++;
      distCounts[d.d1]++;
      distCounts[d.d2]++;
      distCounts[d.d3]++;
      distCounts[d.d4]++;
      distCounts[d.d5]++;
    }
    const totalOccurrences = length * 5;
    const lastGi = indices ? indices[length - 1] : (TOTAL_DRAWS - 1);
    const latestDraw = lastGi >= 0 ? archivioDraws[lastGi] : null;
    const groups = PARITY_ORDER.map((cls) => {
      const count = counts[cls];
      const pct = totalOccurrences > 0 ? ((count / totalOccurrences) * 100).toFixed(1) : '0.0';
      return {
        ...PARITY_META[cls],
        numbers: parityNumbersByClass[cls],
        numbersCount: parityNumbersByClass[cls].length,
        occurrences: count,
        pct,
      };
    });
    let maxDistPct = 0.1;
    const distanceGroups = [];
    for (let dist = 0; dist <= 9; dist++) {
      const occ = distCounts[dist];
      const pctNum = totalOccurrences > 0 ? (occ / totalOccurrences) * 100 : 0;
      if (pctNum > maxDistPct) maxDistPct = pctNum;
      distanceGroups.push({
        dist,
        numbers: distNumbers[dist],
        numbersCount: distNumbers[dist].length,
        occurrences: occ,
        pctNum,
        pct: pctNum.toFixed(1),
      });
    }
    for (const g of distanceGroups) {
      g.barPct = Math.max(2, Math.round((g.pctNum / maxDistPct) * 100));
    }
    cached = {
      code: safeCode,
      drawsCount: length,
      totalOccurrences,
      latestDraw,
      groups,
      distanceGroups,
    };
    parityStatsCache.set(safeCode, cached);
  }
  return cached;
}

module.exports = {
  getAllRuote,
  getArchivioOption,
  getSelectableRuote,
  getRuotaById,
  getArchivioCount,
  getArchivioLatest,
  getArchivioPage,
  getRuotaCount,
  getRuotaPage,
  getDrawsPageFiltered,
  parseDrawFilters,
  matchesDrawFilters,
  getDataVersion,
  verificaRuota,
  exportVerificaCsv,
  importNewDraws,
  getFrequenzeCountAsync,
  getFrequenzePageAsync,
  startRebuildAsync,
  getRebuildStatus,
  PARITY_ORDER,
  PARITY_META,
  getParityClass,
  getParityBallClass,
  getParityTitle,
  getParityLegendStats,
};
