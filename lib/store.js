const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = path.join(__dirname, '..', 'data');

// Load extracted datasets from the original SQL dumps
const numeriList = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'numeri_lotto.json'), 'utf8'));
const ruote = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'ruote.json'), 'utf8'));
const storicoRaw = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'storico.json'), 'utf8'));

// Index numeri_lotto by number (1..90)
const numeriMap = new Map();
for (const n of numeriList) {
  numeriMap.set(n.nr, n);
}

const ARCHIVIO_OPTION = { id: 12, ruota: 'ALL', nome: 'Archivio completo' };
const selectableRuote = [...ruote, ARCHIVIO_OPTION];

// Per-wheel draw arrays with sequential wheel-local ids
const ruotaDraws = new Map();
for (const r of ruote) {
  ruotaDraws.set(r.ruota, []);
}
for (const row of storicoRaw) {
  const list = ruotaDraws.get(row[2]);
  if (list) {
    list.push([list.length + 1, row[1], row[2], row[3], row[4], row[5], row[6], row[7]]);
  }
}

function nowFormatted() {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

function sha256(str) {
  return crypto.createHash('sha256').update(String(str)).digest('hex');
}

function enrichDraw(row) {
  const [id, data, ruota, raw1, raw2, raw3, raw4, raw5] = row;
  // Sort the 5 drawn numbers ascending so N1..N5 and positional filters (d1..d5, v1..v5) stay aligned
  const nums = [raw1, raw2, raw3, raw4, raw5].sort((a, b) => a - b);
  const meta = nums.map((n) => numeriMap.get(n) || { nr_c1: Math.floor(n / 10), nr_c2: n % 10, valcifre: Math.floor(n / 10) + (n % 10), distanza: Math.abs(Math.floor(n / 10) - (n % 10)), dp: Math.abs(Math.floor(n / 10) - (n % 10)) % 2 === 0 ? 1 : 0, di: Math.abs(Math.floor(n / 10) - (n % 10)) % 2 === 1 ? 1 : 0 });

  const c1 = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const c2 = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  let vn = 0;
  let vc = 0;
  let dp = 0;
  let di = 0;

  for (let i = 0; i < 5; i++) {
    const n = nums[i];
    const m = meta[i];
    vn += n;
    vc += m.nr_c1 + m.nr_c2;
    dp += m.dp;
    di += m.di;
    if (m.nr_c1 >= 0 && m.nr_c1 <= 9) c1[m.nr_c1]++;
    if (m.nr_c2 >= 0 && m.nr_c2 <= 9) c2[m.nr_c2]++;
  }

  return {
    id,
    ruota,
    data,
    n1: nums[0],
    n2: nums[1],
    n3: nums[2],
    n4: nums[3],
    n5: nums[4],
    vn,
    vc,
    d1: meta[0].distanza,
    d2: meta[1].distanza,
    d3: meta[2].distanza,
    d4: meta[3].distanza,
    d5: meta[4].distanza,
    dp,
    di,
    v1: meta[0].valcifre,
    v2: meta[1].valcifre,
    v3: meta[2].valcifre,
    v4: meta[3].valcifre,
    v5: meta[4].valcifre,
    c1_1: c1[1], c1_2: c1[2], c1_3: c1[3], c1_4: c1[4], c1_5: c1[5],
    c1_6: c1[6], c1_7: c1[7], c1_8: c1[8], c1_9: c1[9],
    c2_0: c2[0], c2_1: c2[1], c2_2: c2[2], c2_3: c2[3], c2_4: c2[4],
    c2_5: c2[5], c2_6: c2[6], c2_7: c2[7], c2_8: c2[8], c2_9: c2[9],
  };
}

// ---------- Ruote & Archivio ----------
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
  return storicoRaw.length;
}

function getArchivioLatest(limit = 11) {
  const start = Math.max(0, storicoRaw.length - limit);
  return storicoRaw.slice(start).reverse().map(enrichDraw);
}

function getArchivioPage(maxOnPage, lastId) {
  const endIdx = Math.min(storicoRaw.length, Math.max(0, Math.floor(lastId)));
  const startIdx = Math.max(0, endIdx - maxOnPage);
  return storicoRaw.slice(startIdx, endIdx).map(enrichDraw);
}

function getRuotaCount(code) {
  if (code === 'ALL') return storicoRaw.length;
  const list = ruotaDraws.get(code);
  return list ? list.length : 0;
}

function getRuotaPage(code, maxOnPage, lastId) {
  if (code === 'ALL') return getArchivioPage(maxOnPage, lastId);
  const list = ruotaDraws.get(code) || [];
  const endIdx = Math.min(list.length, Math.max(0, Math.floor(lastId)));
  const startIdx = Math.max(0, endIdx - maxOnPage);
  return list.slice(startIdx, endIdx).map(enrichDraw);
}

function verificaRuota(code, inputStr, min = 3, max = 5) {
  const rawTokens = String(inputStr || '').split(/[\s,;]+/).filter(Boolean);
  const targetNums = Array.from(new Set(
    rawTokens
      .map((t) => parseInt(t, 10))
      .filter((n) => Number.isInteger(n) && n >= 1 && n <= 90)
  ));

  if (targetNums.length === 0) {
    return { rows: [], numbers: [] };
  }

  const targetSet = new Set(targetNums);
  const list = code === 'ALL' ? storicoRaw : (ruotaDraws.get(code) || []);
  const minVal = Math.max(0, Math.min(5, Number(min) || 0));
  const maxVal = Math.max(0, Math.min(5, Number(max) || 5));

  const matched = [];
  for (let i = list.length - 1; i >= 0; i--) {
    const row = list[i];
    let found = 0;
    if (targetSet.has(row[3])) found++;
    if (targetSet.has(row[4])) found++;
    if (targetSet.has(row[5])) found++;
    if (targetSet.has(row[6])) found++;
    if (targetSet.has(row[7])) found++;

    if (found >= minVal && found <= maxVal) {
      const enriched = enrichDraw(row);
      enriched.Found = found;
      matched.push(enriched);
    }
  }

  return { rows: matched, numbers: targetNums };
}

// ---------- Frequenze (1..5 combinations) with lazy cache ----------
const freqCache = new Map();

function encodeCombo(nums, k) {
  if (k === 1) return nums[0];
  if (k === 2) return nums[0] * 100 + nums[1];
  if (k === 3) return nums[0] * 10000 + nums[1] * 100 + nums[2];
  if (k === 4) return ((nums[0] * 100 + nums[1]) * 100 + nums[2]) * 100 + nums[3];
  return (((nums[0] * 100 + nums[1]) * 100 + nums[2]) * 100 + nums[3]) * 100 + nums[4];
}

function getCombinations(sortedNums, k) {
  const res = [];
  if (k === 1) {
    for (let i = 0; i < 5; i++) res.push([sortedNums[i]]);
  } else if (k === 2) {
    for (let i = 0; i < 4; i++)
      for (let j = i + 1; j < 5; j++) res.push([sortedNums[i], sortedNums[j]]);
  } else if (k === 3) {
    for (let i = 0; i < 3; i++)
      for (let j = i + 1; j < 4; j++)
        for (let l = j + 1; l < 5; l++) res.push([sortedNums[i], sortedNums[j], sortedNums[l]]);
  } else if (k === 4) {
    for (let i = 0; i < 5; i++) {
      const quad = [];
      for (let j = 0; j < 5; j++) if (j !== i) quad.push(sortedNums[j]);
      res.push(quad);
    }
  } else if (k === 5) {
    res.push([sortedNums[0], sortedNums[1], sortedNums[2], sortedNums[3], sortedNums[4]]);
  }
  return res;
}

function buildFrequenze(code, k) {
  const cacheKey = `${code}_${k}`;
  if (freqCache.has(cacheKey)) {
    return freqCache.get(cacheKey);
  }

  const list = code === 'ALL' ? storicoRaw : (ruotaDraws.get(code) || []);
  const counts = new Map();

  for (const row of list) {
    const data = row[1];
    const sorted = [row[3], row[4], row[5], row[6], row[7]].sort((a, b) => a - b);
    const combos = getCombinations(sorted, k);
    for (const c of combos) {
      const key = encodeCombo(c, k);
      const existing = counts.get(key);
      if (existing) {
        existing.frequenza += 1;
        existing.data = data;
      } else {
        counts.set(key, { nums: c, data, frequenza: 1 });
      }
    }
  }

  const rows = [];
  for (const val of counts.values()) {
    const item = {
      ruota: code,
      data: val.data,
      frequenza: val.frequenza,
    };
    for (let i = 0; i < k; i++) {
      item[`n${i + 1}`] = val.nums[i];
    }
    rows.push(item);
  }

  rows.sort((a, b) => b.frequenza - a.frequenza || b.data.localeCompare(a.data));
  for (let i = 0; i < rows.length; i++) {
    rows[i].id = i + 1;
  }

  freqCache.set(cacheKey, rows);
  return rows;
}

function rebuildAllTables() {
  freqCache.clear();
  const logs = [];
  for (const r of ruote) {
    logs.push(`Created Ruota ${r.ruota} ${r.nome}`);
    for (let k = 5; k >= 1; k--) {
      buildFrequenze(r.ruota, k);
      logs.push(`Created frequenze_${k} ${r.ruota} ${r.nome}`);
    }
  }
  return logs;
}

// ---------- Users & Ruota Selezionata (in-memory seeded from model/usersapp.sql) ----------
let nextUserId = 3;
const users = [
  {
    id: 1,
    firstname: 'Root',
    lastname: 'Admin',
    email: 'rootadmin@gmail.com',
    password: '799824ba3560d3955f302c392de50e2232991ffaeca6f24200cf46571b523489',
    displayname: 'Root Admin',
    registered: '2022-02-02 18:40:11',
    image: 'profiles/vasilacheionut.jpeg',
    role: 2,
    updated: '2022-02-02 18:40:11',
  },
  {
    id: 2,
    firstname: 'Vasilache',
    lastname: 'Ionut',
    email: 'vasilacheorionut@gmail.com',
    password: '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92',
    displayname: 'Vasilache Ionut',
    registered: '2022-02-02 18:41:56',
    image: 'profiles/vasilacheionut.jpeg',
    role: 1,
    updated: '2022-02-02 18:41:56',
  },
];

let nextSelectionId = 2;
const ruotaSelections = [
  {
    id: 1,
    user_id: 1,
    ruote_id: 1,
    ultimo_aggiornamento: nowFormatted(),
  },
];

function getSelectionForUser(userId) {
  let sel = ruotaSelections.find((s) => s.user_id === Number(userId));
  if (!sel) {
    sel = ruotaSelections.find((s) => s.user_id === 1);
  }
  return sel;
}

function setSelectionForUser(userId, ruoteId) {
  const uid = Number(userId);
  const rid = Number(ruoteId);
  const validRuota = getRuotaById(rid);
  let sel = ruotaSelections.find((s) => s.user_id === uid);
  if (!sel) {
    sel = {
      id: nextSelectionId++,
      user_id: uid,
      ruote_id: validRuota.id,
      ultimo_aggiornamento: nowFormatted(),
    };
    ruotaSelections.push(sel);
  } else {
    sel.ruote_id = validRuota.id;
    sel.ultimo_aggiornamento = nowFormatted();
  }
  return sel;
}

function findUserById(id) {
  return users.find((u) => u.id === Number(id)) || null;
}

function findAllUsers() {
  return users;
}

function authenticateUser(email, password) {
  const cleanEmail = String(email || '').trim();
  const hash = sha256(password);
  return users.find((u) => u.email === cleanEmail && u.password === hash) || null;
}

function registerUser(firstname, lastname, email, password) {
  const fn = String(firstname || '').trim();
  const ln = String(lastname || '').trim();
  const em = String(email || '').trim();
  const dn = `${fn} ${ln}`;

  if (!fn || !ln || !em || !password) return false;
  const exists = users.some(
    (u) => u.email.toLowerCase() === em.toLowerCase() || u.displayname.toLowerCase() === dn.toLowerCase()
  );
  if (exists) return false;

  const id = nextUserId++;
  const now = nowFormatted();
  users.push({
    id,
    firstname: fn,
    lastname: ln,
    email: em,
    password: sha256(password),
    displayname: dn,
    registered: now,
    image: 'profiles/no-image-available.png',
    role: 1,
    updated: now,
  });
  return true;
}

function updateUserPassword(id, oldPassword, newPassword) {
  const u = findUserById(id);
  if (!u || !newPassword) return false;
  if (u.password !== sha256(oldPassword)) return false;
  u.password = sha256(newPassword);
  u.updated = nowFormatted();
  return true;
}

function updateUserImage(id, filename) {
  const u = findUserById(id);
  if (!u) return false;
  const allowed = ['no-image-available.png', 'vasilacheionut.jpeg'];
  const base = path.basename(String(filename || ''));
  u.image = allowed.includes(base) ? `profiles/${base}` : 'profiles/no-image-available.png';
  u.updated = nowFormatted();
  return true;
}

function deleteUser(id) {
  const idx = users.findIndex((u) => u.id === Number(id));
  if (idx === -1) return false;
  users.splice(idx, 1);
  return true;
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
  buildFrequenze,
  rebuildAllTables,
  getSelectionForUser,
  setSelectionForUser,
  findUserById,
  findAllUsers,
  authenticateUser,
  registerUser,
  updateUserPassword,
  updateUserImage,
  deleteUser,
};
