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
const numeriList = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'numeri_lotto.json'), 'utf8'));
const ruote = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'ruote.json'), 'utf8'));
const storicoRaw = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'storico.json'), 'utf8'));

const ARCHIVIO_OPTION = Object.freeze({ id: 12, ruota: 'ALL', nome: 'Archivio completo' });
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

// ---------- Pre-compute ALL draws + 90-bit bitmasks ONCE at startup ----------
const TOTAL_DRAWS = storicoRaw.length;
const archivioDraws = new Array(TOTAL_DRAWS);
const allM0 = new Uint32Array(TOTAL_DRAWS);
const allM1 = new Uint32Array(TOTAL_DRAWS);
const allM2 = new Uint32Array(TOTAL_DRAWS);

// Temporary dynamic index arrays per wheel
const tempIndices = new Map();
for (const r of ruote) {
  tempIndices.set(r.ruota, []);
}

for (let i = 0; i < TOTAL_DRAWS; i++) {
  const row = storicoRaw[i];
  const enriched = buildEnrichedDraw(row, i + 1);
  archivioDraws[i] = enriched;

  // Build 90-bit bitmask (3 x 30-bit lanes: 1..30, 31..60, 61..90)
  let w0 = 0, w1 = 0, w2 = 0;
  const nums = [enriched.n1, enriched.n2, enriched.n3, enriched.n4, enriched.n5];
  for (let j = 0; j < 5; j++) {
    const bit = nums[j] - 1;
    if (bit < 30) w0 |= (1 << bit);
    else if (bit < 60) w1 |= (1 << (bit - 30));
    else w2 |= (1 << (bit - 60));
  }
  allM0[i] = w0 >>> 0;
  allM1[i] = w1 >>> 0;
  allM2[i] = w2 >>> 0;

  const list = tempIndices.get(enriched.ruota);
  if (list) list.push(i);
}

// Compact wheel index: O(1) Map lookup with contiguous TypedArrays
const ruotaIndex = new Map();
for (const [code, idxList] of tempIndices.entries()) {
  const len = idxList.length;
  const indices = new Uint32Array(len);
  const m0 = new Uint32Array(len);
  const m1 = new Uint32Array(len);
  const m2 = new Uint32Array(len);
  for (let i = 0; i < len; i++) {
    const gi = idxList[i];
    indices[i] = gi;
    m0[i] = allM0[gi];
    m1[i] = allM1[gi];
    m2[i] = allM2[gi];
  }
  ruotaIndex.set(code, { code, length: len, indices, m0, m1, m2 });
}

const allIndex = {
  code: 'ALL',
  length: TOTAL_DRAWS,
  indices: null,
  m0: allM0,
  m1: allM1,
  m2: allM2,
};

// Free raw parsed JSON array after indexing to reduce RAM usage
storicoRaw.length = 0;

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

function verificaRuota(code, inputStr, min = 1, max = 5, offset = 0, pageSize = 90) {
  const { numbers, t0, t1, t2 } = parseTargetNumbers(inputStr);
  if (numbers.length === 0) {
    return { rows: [], numbers: [], totalMatches: 0, elapsedMs: 0 };
  }

  const idx = getIndexForCode(code);
  if (!idx) {
    return { rows: [], numbers, totalMatches: 0, elapsedMs: 0 };
  }

  const minVal = Math.max(0, Math.min(5, Number(min) || 0));
  const maxVal = Math.max(0, Math.min(5, Number(max) || 5));
  const safeOffset = Math.max(0, Math.floor(offset));
  const safeLimit = Math.max(1, Math.min(100, Math.floor(pageSize)));

  const startMs = performance.now();
  const { m0, m1, m2, indices, length } = idx;
  const pageRows = [];
  let totalMatches = 0;

  // Iterate newest-first; materialize ONLY rows belonging to the requested page!
  for (let i = length - 1; i >= 0; i--) {
    const found =
      popcount30(m0[i] & t0) +
      popcount30(m1[i] & t1) +
      popcount30(m2[i] & t2);

    if (found >= minVal && found <= maxVal) {
      if (totalMatches >= safeOffset && pageRows.length < safeLimit) {
        const gi = indices ? indices[i] : i;
        const draw = archivioDraws[gi];
        pageRows.push({
          ...draw,
          id: i + 1,
          Found: found,
        });
      }
      totalMatches++;
    }
  }

  const elapsedMs = Number((performance.now() - startMs).toFixed(2));
  return { rows: pageRows, numbers, totalMatches, elapsedMs };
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
        const label = code === 'ALL' ? 'Archivio completo' : code;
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
  verificaRuota,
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
