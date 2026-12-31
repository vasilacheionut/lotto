const path = require('path');
const fs = require('fs');
const express = require('express');
const compression = require('compression');
const store = require('./lib/store');
const { requireAdmin } = require('./lib/auth-verify');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const PAGE_SIZE = 90; // Server-side pagination: 90 rows/page (all 90 numbers on Frequenze 1)

// Compute static asset version once at startup for safe long-term caching
function getAssetVersion() {
  let maxMtime = 0;
  for (const rel of [
    'assets/app.css',
    'assets/firebase-client.js',
    'assets/pwa.js',
    'assets/offline-engine.js',
    'assets/matrice.js',
    'assets/verifica.js',
    'assets/table-controls.js',
    'assets/i18n.js',
  ]) {
    try {
      const st = fs.statSync(path.join(__dirname, rel));
      if (st.mtimeMs > maxMtime) maxMtime = st.mtimeMs;
    } catch {
      // Ignore missing build output during early boot
    }
  }
  return Math.floor(maxMtime || Date.now()).toString(36);
}
const assetVersion = getAssetVersion();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('view cache', true);
app.set('etag', 'strong');
app.set('trust proxy', 1);
app.disable('x-powered-by');

// Defensive security headers (intentionally omitting X-Frame-Options for iframe embedding)
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Gzip/Deflate compression for HTML, CSS, JS, and JSON responses
app.use(compression({ threshold: 512, level: 6 }));
const jsonParserSmall = express.json({ limit: '16kb' });
const jsonParserImport = express.json({ limit: '512kb' });
app.use(express.urlencoded({ extended: true, limit: '16kb' }));
app.use((req, res, next) => {
  if (req.path === '/api/draws/import') return next();
  return jsonParserSmall(req, res, next);
});

// Serve favicon with long cache
app.get('/favicon.ico', (req, res) => {
  const icoPath = path.join(__dirname, 'public', 'favicon.ico');
  if (fs.existsSync(icoPath)) {
    res.setHeader('Cache-Control', 'public, max-age=604800');
    return res.sendFile(icoPath);
  }
  return res.status(204).end();
});

// PWA manifest, service worker, offline page, and root icons
app.get(['/manifest.webmanifest', '/manifest.json'], (req, res) => {
  const manifestPath = path.join(__dirname, 'public', 'manifest.webmanifest');
  if (!fs.existsSync(manifestPath)) return res.status(404).end();
  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  return res.sendFile(manifestPath);
});

const swTemplatePath = path.join(__dirname, 'public', 'sw.js');
const swTemplate = fs.existsSync(swTemplatePath) ? fs.readFileSync(swTemplatePath, 'utf8') : null;

app.get('/sw.js', (req, res) => {
  if (swTemplate === null && !fs.existsSync(swTemplatePath)) return res.status(404).end();
  const raw = swTemplate !== null ? swTemplate : fs.readFileSync(swTemplatePath, 'utf8');
  const swVersion = `lotto90-${assetVersion}-${store.getDataVersion()}`;
  const rendered = raw.replace(/const CACHE_VERSION = '[^']+';/, `const CACHE_VERSION = '${swVersion}';`);
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, must-revalidate');
  res.setHeader('Service-Worker-Allowed', '/');
  return res.send(rendered);
});

app.get('/offline.html', (req, res) => {
  const offlinePath = path.join(__dirname, 'public', 'offline.html');
  if (!fs.existsSync(offlinePath)) return res.status(404).end();
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  return res.sendFile(offlinePath);
});

for (const iconFile of [
  'icon.svg',
  'pwa-192x192.png',
  'pwa-512x512.png',
  'pwa-maskable-512x512.png',
  'apple-touch-icon.png',
]) {
  app.get(`/${iconFile}`, (req, res) => {
    const filePath = path.join(__dirname, 'public', iconFile);
    if (!fs.existsSync(filePath)) return res.status(404).end();
    res.setHeader('Cache-Control', 'public, max-age=604800');
    return res.sendFile(filePath);
  });
}

// Serve static Lotto 90 datasets for full offline PWA support (gzipped ~756 KB total)
for (const dataFile of ['storico.json', 'numeri_lotto.json', 'ruote.json']) {
  app.get(`/data/${dataFile}`, (req, res) => {
    const filePath = path.join(__dirname, 'data', dataFile);
    if (!fs.existsSync(filePath)) return res.status(404).end();
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.sendFile(filePath);
  });
}

// Serve public Firebase web config with ETag + moderate cache
app.get('/firebase-applet-config.json', (req, res) => {
  const cfgPath = path.join(__dirname, 'firebase-applet-config.json');
  if (!fs.existsSync(cfgPath)) {
    return res.status(404).json({ error: 'Firebase configuration missing' });
  }
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.sendFile(cfgPath);
});

// Static assets with strong ETag + Cache-Control
app.use('/assets', express.static(path.join(__dirname, 'assets'), {
  maxAge: '7d',
  etag: true,
  lastModified: true,
  setHeaders(res, filePath) {
    if (filePath.endsWith('.css')) {
      res.setHeader('Cache-Control', 'public, max-age=604800');
    } else if (filePath.endsWith('.js')) {
      res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    }
  },
}));
app.use('/profiles', express.static(path.join(__dirname, 'profiles'), {
  maxAge: '7d',
  etag: true,
  lastModified: true,
}));

function parseCookies(cookieHeader) {
  const map = {};
  if (!cookieHeader) return map;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      map[key] = decodeURIComponent(val);
    } catch {
      map[key] = val;
    }
  }
  return map;
}

function isHttpsRequest(req) {
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  return req.secure || proto === 'https';
}

function buildRuotaCookieHeader(req, code) {
  const base = `lotto_ruota=${encodeURIComponent(code)}; Path=/; Max-Age=${60 * 60 * 24 * 365}`;
  return isHttpsRequest(req) ? `${base}; SameSite=None; Secure` : `${base}; SameSite=Lax`;
}

function buildTempRuotaCookieHeader(req, active = true) {
  const base = active ? 'lotto_ruota_temp=1; Path=/' : 'lotto_ruota_temp=; Path=/; Max-Age=0';
  return isHttpsRequest(req) ? `${base}; SameSite=None; Secure` : `${base}; SameSite=Lax`;
}

const allRuote = store.getAllRuote();
const archivioOption = store.getArchivioOption();
const selectableRuote = store.getSelectableRuote();
const ruotaByCode = new Map(allRuote.map((r) => [r.ruota, r]));

// Shared template locals (preferred wheel is always one of the 11 real wheels BA-VE)
app.use((req, res, next) => {
  const cookies = parseCookies(req.headers.cookie);
  const queryCode = typeof req.query.ruota === 'string' ? req.query.ruota.toUpperCase() : null;
  const bodyCode = req.body && typeof req.body.ruota === 'string' ? req.body.ruota.toUpperCase() : null;
  const cookieCode = typeof cookies.lotto_ruota === 'string' ? cookies.lotto_ruota.toUpperCase() : null;

  let activeCode = 'BA';
  const explicitCode = queryCode && ruotaByCode.has(queryCode)
    ? queryCode
    : bodyCode && ruotaByCode.has(bodyCode)
      ? bodyCode
      : null;

  if (explicitCode) {
    activeCode = explicitCode;
    res.setHeader('Set-Cookie', [
      buildRuotaCookieHeader(req, activeCode),
      buildTempRuotaCookieHeader(req, true),
    ]);
  } else if (cookieCode && ruotaByCode.has(cookieCode)) {
    activeCode = cookieCode;
  }

  const selectedRuota = ruotaByCode.get(activeCode) || allRuote[0];
  const latestDraw = store.getArchivioLatest(1)[0];

  res.locals.assetVersion = assetVersion;
  res.locals.allRuote = allRuote;
  res.locals.archivioOption = archivioOption;
  res.locals.selectableRuote = selectableRuote;
  res.locals.totalDraws = store.getArchivioCount();
  res.locals.latestDate = latestDraw ? latestDraw.data : '—';
  res.locals.selectedRuotaCount = store.getRuotaCount(selectedRuota.ruota);
  res.locals.ruota = selectedRuota.ruota;
  res.locals.nome = selectedRuota.nome;
  res.locals.ruotaId = selectedRuota.id;
  res.locals.filterRuota = selectedRuota.ruota;
  res.locals.filterNome = selectedRuota.nome;
  res.locals.activePath = req.path;
  res.locals.verifica = '';
  res.locals.verifica_min = 1;
  res.locals.verifica_max = 5;
  res.locals.viewportLock = false;
  res.locals.parityOrder = store.PARITY_ORDER;
  res.locals.parityMeta = store.PARITY_META;
  res.locals.parityClass = store.getParityClass;
  res.locals.parityBallClass = store.getParityBallClass;
  res.locals.parityTitle = store.getParityTitle;
  if (!req.path.startsWith('/api/')) {
    res.setHeader('Cache-Control', 'private, no-cache');
  }
  next();
});

function computePagination(query, totalCount, maxOnPage = PAGE_SIZE, defaultLast = true) {
  const maxPages = Math.max(1, Math.ceil(totalCount / maxOnPage));
  let page = query.page !== undefined ? parseInt(query.page, 10) : defaultLast ? maxPages : 1;
  if (Number.isNaN(page)) page = defaultLast ? maxPages : 1;

  if (query.previous !== undefined) page -= 1;
  if (query.next !== undefined) page += 1;
  if (query.first !== undefined) page = 1;
  if (query.last !== undefined) page = maxPages;

  if (page < 1) page = 1;
  if (page > maxPages) page = maxPages;

  const pagesNr = 4;
  let start = page;
  let stop = start + pagesNr;
  if (stop >= maxPages) {
    stop = maxPages;
    start = Math.max(1, stop - pagesNr);
  }
  if (page <= 1) {
    start = 1;
    stop = Math.min(maxPages, start + pagesNr);
  }

  return {
    page,
    maxPages,
    start,
    stop,
    totalCount,
    selectedEnd: Math.min(totalCount, page * maxOnPage),
  };
}

function redirectPhp(targetPath, status = 301) {
  return (req, res) => {
    const qIdx = req.originalUrl.indexOf('?');
    const qs = qIdx !== -1 ? req.originalUrl.slice(qIdx) : '';
    return res.redirect(status, targetPath + qs);
  };
}

// ---------- Home ----------
function handleHome(req, res) {
  const rows = store.getArchivioLatest(22);
  res.render('index', { title: 'Home', rows, viewportLock: true });
}
app.get('/', handleHome);
app.get('/index.php', redirectPhp('/'));

// ---------- Archivio (unified: follows active wheel by default; ?ruota=ALL shows Archivio Completo) ----------
function handleArchivio(req, res) {
  const queryCode = typeof req.query.ruota === 'string' ? req.query.ruota.toUpperCase() : '';
  const isAll = queryCode === 'ALL';
  const filterRuota = isAll ? 'ALL' : (ruotaByCode.has(queryCode) ? queryCode : res.locals.ruota);
  const filterNome = isAll ? archivioOption.nome : (ruotaByCode.get(filterRuota)?.nome || res.locals.nome);
  const filters = store.parseDrawFilters(req.query);

  let pagination;
  let rows;
  let elapsedMs = null;

  if (filters.active) {
    let result = store.getDrawsPageFiltered(filterRuota, filters, 0, PAGE_SIZE);
    pagination = computePagination(req.query, result.totalMatches, PAGE_SIZE, false);
    const finalOffset = (pagination.page - 1) * PAGE_SIZE;
    if (finalOffset !== 0 && result.totalMatches > 0) {
      result = store.getDrawsPageFiltered(filterRuota, filters, finalOffset, PAGE_SIZE);
    }
    rows = result.rows;
    elapsedMs = result.elapsedMs;
  } else {
    const totalCount = store.getRuotaCount(filterRuota);
    pagination = computePagination(req.query, totalCount, PAGE_SIZE, true);
    rows = store.getRuotaPage(filterRuota, PAGE_SIZE, pagination.selectedEnd);
  }

  res.render('archivio', {
    title: isAll ? 'Archivio Completo' : `Archivio — ${filterNome}`,
    rows,
    pagination,
    filterRuota,
    filterNome,
    filters,
    elapsedMs,
    viewportLock: true,
  });
}
app.get('/archivio', handleArchivio);
app.get('/archivio.php', redirectPhp('/archivio'));

// ---------- Legacy /ruota route: unified into /archivio?ruota=XX ----------
function handleRuota(req, res) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(req.query || {})) {
    if (typeof v === 'string') params.set(k, v);
  }
  const reqCode = typeof req.query.ruota === 'string' ? req.query.ruota.toUpperCase() : '';
  const targetCode = reqCode === 'ALL' || ruotaByCode.has(reqCode) ? reqCode : res.locals.ruota;
  params.set('ruota', targetCode);
  return res.redirect(301, `/archivio?${params.toString()}`);
}
app.get('/ruota', handleRuota);
app.get('/ruota.php', handleRuota);

// ---------- Frequenze 1..5 (async persistent binary cache + LRU) ----------
for (let k = 1; k <= 5; k++) {
  const handler = async (req, res, next) => {
    try {
      const queryCode = typeof req.query.ruota === 'string' ? req.query.ruota.toUpperCase() : null;
      const isAll = queryCode === 'ALL';
      const filterRuota = isAll ? 'ALL' : res.locals.ruota;
      const filterNome = isAll ? archivioOption.nome : res.locals.nome;
      const rawSort = typeof req.query.sort === 'string' ? req.query.sort.toLowerCase() : 'key';
      const sort = rawSort === 'freq_desc' || rawSort === 'freq_asc' ? rawSort : 'key';

      const isDefaultFirstPage =
        req.query.page === undefined &&
        req.query.previous === undefined &&
        req.query.next === undefined &&
        req.query.last === undefined;

      let pagination;
      let rows;
      let totalCount;
      let maxFreq;
      if (isDefaultFirstPage) {
        const pageData = await store.getFrequenzePageAsync(filterRuota, k, 0, PAGE_SIZE, sort);
        rows = pageData.rows;
        totalCount = pageData.totalCount;
        maxFreq = pageData.maxFreq;
        pagination = computePagination({ page: '1' }, totalCount, PAGE_SIZE, false);
      } else {
        const knownCount = await store.getFrequenzeCountAsync(filterRuota, k);
        pagination = computePagination(req.query, knownCount, PAGE_SIZE, false);
        const offset = (pagination.page - 1) * PAGE_SIZE;
        const pageData = await store.getFrequenzePageAsync(filterRuota, k, offset, PAGE_SIZE, sort);
        rows = pageData.rows;
        totalCount = pageData.totalCount;
        maxFreq = pageData.maxFreq;
      }

      res.render('frequenze', {
        title: `Frequenze ${k}`,
        k,
        rows,
        filterRuota,
        filterNome,
        totalCount,
        maxFreq,
        sort,
        pagination,
        pageSize: PAGE_SIZE,
        viewportLock: true,
      });
    } catch (err) {
      next(err);
    }
  };
  app.get(`/frequenze${k}`, handler);
  app.get(`/frequenze${k}.php`, redirectPhp(`/frequenze${k}`));
}

// ---------- Verifica (90-bit bitmask scan, paginated 90 rows/page) ----------
function handleVerifica(req, res) {
  const input = req.method === 'POST' ? req.body : req.query;
  const reqRuota = typeof input.ruota === 'string' ? input.ruota.toUpperCase() : null;
  const isAll = reqRuota === 'ALL';
  const filterRuota = isAll ? 'ALL' : res.locals.ruota;
  const filterNome = isAll ? archivioOption.nome : res.locals.nome;

  const verifica = String(input.verifica || '').trim().slice(0, 128);
  const parsedMin = input.verifica_min !== undefined && input.verifica_min !== '' ? Number(input.verifica_min) : 1;
  const parsedMax = input.verifica_max !== undefined && input.verifica_max !== '' ? Number(input.verifica_max) : 5;
  let verifica_min = Number.isNaN(parsedMin) ? 1 : Math.max(0, Math.min(5, Math.trunc(parsedMin)));
  let verifica_max = Number.isNaN(parsedMax) ? 5 : Math.max(0, Math.min(5, Math.trunc(parsedMax)));
  if (verifica_min > verifica_max) {
    const tmp = verifica_min;
    verifica_min = verifica_max;
    verifica_max = tmp;
  }

  const filters = store.parseDrawFilters(input);

  // First pass counts total matches + fetches page 1 in ~0.5 ms
  let requestedPage = req.query.page !== undefined ? parseInt(req.query.page, 10) : 1;
  if (Number.isNaN(requestedPage) || requestedPage < 1) requestedPage = 1;
  if (req.query.previous !== undefined) requestedPage = Math.max(1, requestedPage - 1);
  if (req.query.next !== undefined) requestedPage += 1;
  if (req.query.first !== undefined) requestedPage = 1;

  let offset = (requestedPage - 1) * PAGE_SIZE;
  let result = store.verificaRuota(filterRuota, verifica, verifica_min, verifica_max, offset, PAGE_SIZE, filters);
  let adjustedNotice = '';

  if (result.numbers.length > 0 && verifica_min > result.numbers.length) {
    const prevMin = verifica_min;
    verifica_min = result.numbers.length;
    if (verifica_max < verifica_min) verifica_max = Math.min(5, result.numbers.length);
    result = store.verificaRuota(filterRuota, verifica, verifica_min, verifica_max, 0, PAGE_SIZE, filters);
    requestedPage = 1;
    adjustedNotice = `Minimo regolato automaticamente da ${prevMin} a ${verifica_min} perché hai inserito ${result.numbers.length} ${result.numbers.length === 1 ? 'numero' : 'numeri'}.`;
  }

  const pagination = computePagination(
    req.query.last !== undefined ? { last: '1' } : { page: String(requestedPage) },
    result.totalMatches,
    PAGE_SIZE,
    false
  );

  // If page was clamped or ?last was requested, fetch the exact clamped slice (<1 ms)
  const finalOffset = (pagination.page - 1) * PAGE_SIZE;
  if (finalOffset !== offset && result.totalMatches > 0) {
    result = store.verificaRuota(filterRuota, verifica, verifica_min, verifica_max, finalOffset, PAGE_SIZE, filters);
  }

  res.render('verifica', {
    title: 'Verifica',
    rows: result.rows,
    numbers: result.numbers,
    filterRuota,
    filterNome,
    verifica,
    verifica_min,
    verifica_max,
    filters,
    totalMatches: result.totalMatches,
    verificaStats: result.stats,
    elapsedMs: result.elapsedMs,
    adjustedNotice,
    pagination,
    viewportLock: true,
  });
}
app.all('/verifica', handleVerifica);
app.get('/verifica.php', redirectPhp('/verifica', 301));
app.post('/verifica.php', redirectPhp('/verifica', 307));

// ---------- Legenda PP / PI / IP / II (1..90) ----------
function handleLegenda(req, res) {
  const queryCode = typeof req.query.ruota === 'string' ? req.query.ruota.toUpperCase() : null;
  const isAll = queryCode === 'ALL';
  const filterRuota = isAll ? 'ALL' : res.locals.ruota;
  const filterNome = isAll ? archivioOption.nome : res.locals.nome;
  const legendStats = store.getParityLegendStats(filterRuota);
  res.render('legenda', {
    title: 'Legenda PP / PI / IP / II',
    filterRuota,
    filterNome,
    legendStats,
  });
}
app.get('/legenda', handleLegenda);
app.get('/legenda.php', redirectPhp('/legenda'));

// ---------- Matrice avanzata (1..90, ML1-ML4, VA 1-9, Cifre L4, Margini, Tipare) ----------
function handleMatrice(req, res) {
  const queryCode = typeof req.query.ruota === 'string' ? req.query.ruota.toUpperCase() : null;
  const isAll = queryCode === 'ALL';
  const filterRuota = isAll ? 'ALL' : res.locals.ruota;
  const filterNome = isAll ? archivioOption.nome : res.locals.nome;
  res.render('matrice', {
    title: 'Matrice',
    filterRuota,
    filterNome,
  });
}
app.get('/matrice', handleMatrice);
app.get('/matrice.php', redirectPhp('/matrice'));

// ---------- Configura Ruota (persisted in Firestore) ----------
function handleConfigura(req, res) {
  res.render('configura', { title: 'Configura Ruota' });
}
app.get('/configura', handleConfigura);
app.get('/configura.php', redirectPhp('/configura'));

// ---------- Auth views (Firebase Auth) ----------
function handleLogin(req, res) {
  res.render('login', { title: 'Accedi' });
}
app.get('/login', handleLogin);
app.get('/login.php', redirectPhp('/login'));

function handleRegister(req, res) {
  res.render('register', { title: 'Registrazione' });
}
app.get('/register', handleRegister);
app.get('/register.php', redirectPhp('/register'));
app.get('/registrati.php', redirectPhp('/register'));

app.get('/logout', (req, res) => res.redirect('/login'));
app.get('/logout.php', redirectPhp('/login'));

// ---------- Profilo (Firestore) ----------
function handleProfilo(req, res) {
  res.render('profilo', { title: 'Mio profilo' });
}
app.get('/profilo', handleProfilo);
app.get('/profilo.php', redirectPhp('/profilo'));

// ---------- Admin: Users (Firestore) ----------
function handleUsers(req, res) {
  res.render('users', { title: 'Gestione utenti' });
}
app.get('/users', handleUsers);
app.get('/users.php', redirectPhp('/users'));

function handleUsersUpdate(req, res) {
  const targetUid = typeof req.query.id === 'string' ? req.query.id : '';
  res.render('users_update', { title: 'Modifica utente', targetUid });
}
app.get('/users_update', handleUsersUpdate);
app.get('/users_update.php', redirectPhp('/users_update'));

// ---------- Admin: Update / Non-blocking async cache rebuild ----------
function handleUpdate(req, res) {
  res.render('update', { title: 'Aggiorna cache' });
}
app.get('/update', handleUpdate);
app.get('/update.php', redirectPhp('/update'));

// ---------- Export CSV for Verifica (formula-injection safe, max 10,000 rows) ----------
app.get('/api/export/verifica', (req, res) => {
  const reqRuota = typeof req.query.ruota === 'string' ? req.query.ruota.toUpperCase() : '';
  const filterRuota = reqRuota === 'ALL'
    ? 'ALL'
    : (ruotaByCode.has(reqRuota) ? reqRuota : res.locals.ruota);
  const verifica = String(req.query.verifica || '').trim().slice(0, 128);
  const parsedMin = req.query.verifica_min !== undefined && req.query.verifica_min !== '' ? Number(req.query.verifica_min) : 1;
  const parsedMax = req.query.verifica_max !== undefined && req.query.verifica_max !== '' ? Number(req.query.verifica_max) : 5;
  let verificaMin = Number.isNaN(parsedMin) ? 1 : Math.max(0, Math.min(5, Math.trunc(parsedMin)));
  let verificaMax = Number.isNaN(parsedMax) ? 5 : Math.max(0, Math.min(5, Math.trunc(parsedMax)));
  if (verificaMin > verificaMax) {
    const tmp = verificaMin;
    verificaMin = verificaMax;
    verificaMax = tmp;
  }

  const filters = store.parseDrawFilters(req.query);
  const csv = store.exportVerificaCsv(filterRuota, verifica, verificaMin, verificaMax, 10000, filters);
  const safeCode = filterRuota.replace(/[^A-Z0-9]/g, '');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="verifica_${safeCode}.csv"`);
  res.setHeader('Cache-Control', 'no-store');
  return res.send(csv);
});

let lastRebuildMs = 0;
app.post('/api/rebuild', requireAdmin, (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const now = Date.now();
  if (now - lastRebuildMs < 3000) {
    return res.status(429).json({ error: 'Attendi qualche secondo prima di rigenerare di nuovo.' });
  }
  const started = store.startRebuildAsync();
  if (!started) {
    return res.status(409).json({ error: 'Una rigenerazione è già in corso.', status: store.getRebuildStatus() });
  }
  lastRebuildMs = now;
  res.status(202).json({ ok: true, status: store.getRebuildStatus() });
});

app.get('/api/rebuild/status', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(store.getRebuildStatus());
});

// ---------- Admin: Import new historical draws (post-2022) ----------
app.post('/api/draws/import', jsonParserImport, requireAdmin, (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const payload = req.body && (req.body.data !== undefined ? req.body.data : req.body.draws);
  if (payload === undefined || payload === null || (typeof payload === 'string' && !payload.trim())) {
    return res.status(400).json({ error: 'Inserisci almeno una riga CSV o un array JSON di estrazioni.' });
  }
  const dryRun = Boolean(req.body && req.body.dryRun);
  try {
    const result = store.importNewDraws(payload, { dryRun });
    const statusCode = !dryRun && result.added > 0 ? 201 : 200;
    return res.status(statusCode).json(result);
  } catch (err) {
    const msg = err && err.message ? err.message : 'Errore durante l\'importazione.';
    const statusCode = msg.toLowerCase().includes('rigenerazione') ? 409 : 400;
    return res.status(statusCode).json({ error: msg });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  if (res.headersSent) return next(err);
  res.status(500).send('Internal Server Error');
});

const server = app.listen(PORT, HOST, () => {
  console.log(`Server ready at http://localhost:${PORT} (bound to http://${HOST}:${PORT})`);
  console.log(`Indexed ${store.getArchivioCount()} historical draws across ${allRuote.length} ruote with 90-bit bitmasks.`);
});

server.on('error', (err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 2000).unref();
  });
}
