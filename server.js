const path = require('path');
const fs = require('fs');
const express = require('express');
const store = require('./lib/store');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('trust proxy', 1);

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Serve favicon if present to avoid 404 noise
app.get('/favicon.ico', (req, res) => {
  const icoPath = path.join(__dirname, 'public', 'favicon.ico');
  if (fs.existsSync(icoPath)) {
    return res.sendFile(icoPath);
  }
  return res.status(204).end();
});

// Serve public Firebase web config for the browser SDK
app.get('/firebase-applet-config.json', (req, res) => {
  const cfgPath = path.join(__dirname, 'firebase-applet-config.json');
  if (!fs.existsSync(cfgPath)) {
    return res.status(404).json({ error: 'Firebase configuration missing' });
  }
  res.setHeader('Content-Type', 'application/json');
  res.sendFile(cfgPath);
});

// Static assets
app.use('/assets', express.static(path.join(__dirname, 'assets')));
app.use('/profiles', express.static(path.join(__dirname, 'profiles')));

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

const allRuote = store.getAllRuote();
const archivioOption = store.getArchivioOption();
const selectableRuote = store.getSelectableRuote();
const validRuotaCodes = new Set(allRuote.map((r) => r.ruota));

// Shared template locals (preferred wheel is always one of the 11 real wheels BA-VE)
app.use((req, res, next) => {
  const cookies = parseCookies(req.headers.cookie);
  const queryCode = typeof req.query.ruota === 'string' ? req.query.ruota.toUpperCase() : null;
  const bodyCode = req.body && typeof req.body.ruota === 'string' ? req.body.ruota.toUpperCase() : null;
  const cookieCode = typeof cookies.lotto_ruota === 'string' ? cookies.lotto_ruota.toUpperCase() : null;

  let activeCode = 'BA';
  const explicitCode = queryCode && validRuotaCodes.has(queryCode)
    ? queryCode
    : bodyCode && validRuotaCodes.has(bodyCode)
      ? bodyCode
      : null;

  if (explicitCode) {
    activeCode = explicitCode;
    res.setHeader('Set-Cookie', buildRuotaCookieHeader(req, activeCode));
  } else if (cookieCode && validRuotaCodes.has(cookieCode)) {
    activeCode = cookieCode;
  }

  const selectedRuota = allRuote.find((r) => r.ruota === activeCode) || allRuote[0];

  res.locals.allRuote = allRuote;
  res.locals.archivioOption = archivioOption;
  res.locals.selectableRuote = selectableRuote;
  res.locals.totalDraws = store.getArchivioCount();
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
  next();
});

function computePagination(query, totalCount, maxOnPage = 1000, defaultLast = true) {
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

// ---------- Home ----------
function handleHome(req, res) {
  const rows = store.getArchivioLatest(22);
  res.render('index', { title: 'Home', rows, viewportLock: true });
}
app.get('/', handleHome);
app.get('/index.php', handleHome);

// ---------- Archivio ----------
function handleArchivio(req, res) {
  const maxOnPage = 100;
  const totalCount = store.getArchivioCount();
  const pagination = computePagination(req.query, totalCount, maxOnPage, true);
  const rows = store.getArchivioPage(maxOnPage, pagination.selectedEnd);
  res.render('archivio', { title: 'Archivio completo', rows, pagination, viewportLock: true });
}
app.get('/archivio', handleArchivio);
app.get('/archivio.php', handleArchivio);

// ---------- Ruota ----------
function handleRuota(req, res) {
  const maxOnPage = 100;
  const totalCount = store.getRuotaCount(res.locals.ruota);
  const pagination = computePagination(req.query, totalCount, maxOnPage, true);
  const rows = store.getRuotaPage(res.locals.ruota, maxOnPage, pagination.selectedEnd);
  res.render('ruota', { title: `Ruota ${res.locals.nome}`, rows, pagination, viewportLock: true });
}
app.get('/ruota', handleRuota);
app.get('/ruota.php', handleRuota);

// ---------- Frequenze 1..5 ----------
for (let k = 1; k <= 5; k++) {
  const handler = (req, res) => {
    const queryCode = typeof req.query.ruota === 'string' ? req.query.ruota.toUpperCase() : null;
    const isAll = queryCode === 'ALL';
    const filterRuota = isAll ? 'ALL' : res.locals.ruota;
    const filterNome = isAll ? archivioOption.nome : res.locals.nome;

    const allRows = store.buildFrequenze(filterRuota, k);
    const maxOnPage = 100;
    const pagination = computePagination(req.query, allRows.length, maxOnPage, false);
    const offset = (pagination.page - 1) * maxOnPage;
    const rows = allRows.slice(offset, offset + maxOnPage);

    res.render('frequenze', {
      title: `Frequenze ${k}`,
      k,
      rows,
      filterRuota,
      filterNome,
      totalCount: allRows.length,
      pagination,
      viewportLock: true,
    });
  };
  app.get(`/frequenze${k}`, handler);
  app.get(`/frequenze${k}.php`, handler);
}

// ---------- Verifica ----------
function handleVerifica(req, res) {
  const input = req.method === 'POST' ? req.body : req.query;
  const reqRuota = typeof input.ruota === 'string' ? input.ruota.toUpperCase() : null;
  const isAll = reqRuota === 'ALL';
  const filterRuota = isAll ? 'ALL' : res.locals.ruota;
  const filterNome = isAll ? archivioOption.nome : res.locals.nome;

  const verifica = String(input.verifica || '').trim();
  const parsedMin = input.verifica_min !== undefined && input.verifica_min !== '' ? Number(input.verifica_min) : 1;
  const parsedMax = input.verifica_max !== undefined && input.verifica_max !== '' ? Number(input.verifica_max) : 5;
  let verifica_min = Number.isNaN(parsedMin) ? 1 : Math.max(0, Math.min(5, Math.trunc(parsedMin)));
  let verifica_max = Number.isNaN(parsedMax) ? 5 : Math.max(0, Math.min(5, Math.trunc(parsedMax)));
  if (verifica_min > verifica_max) {
    const tmp = verifica_min;
    verifica_min = verifica_max;
    verifica_max = tmp;
  }

  let { rows, numbers } = store.verificaRuota(filterRuota, verifica, verifica_min, verifica_max);
  let adjustedNotice = '';

  if (numbers.length > 0 && verifica_min > numbers.length) {
    const prevMin = verifica_min;
    verifica_min = numbers.length;
    if (verifica_max < verifica_min) verifica_max = Math.min(5, numbers.length);
    const retry = store.verificaRuota(filterRuota, verifica, verifica_min, verifica_max);
    rows = retry.rows;
    adjustedNotice = `Minimo regolato automaticamente da ${prevMin} a ${verifica_min} perché hai inserito ${numbers.length} ${numbers.length === 1 ? 'numero' : 'numeri'}.`;
  }

  const maxOnPage = 100;
  const pagination = computePagination(req.query, rows.length, maxOnPage, false);
  const offset = (pagination.page - 1) * maxOnPage;
  const pagedRows = rows.slice(offset, offset + maxOnPage);

  res.render('verifica', {
    title: 'Verifica',
    rows: pagedRows,
    numbers,
    filterRuota,
    filterNome,
    verifica,
    verifica_min,
    verifica_max,
    totalMatches: rows.length,
    adjustedNotice,
    pagination,
    viewportLock: true,
  });
}
app.all('/verifica', handleVerifica);
app.all('/verifica.php', handleVerifica);

// ---------- Configura Ruota (persisted in Firestore) ----------
function handleConfigura(req, res) {
  res.render('configura', { title: 'Configura Ruota' });
}
app.get('/configura', handleConfigura);
app.get('/configura.php', handleConfigura);

// ---------- Auth views (Firebase Auth) ----------
function handleLogin(req, res) {
  res.render('login', { title: 'Accedi' });
}
app.get('/login', handleLogin);
app.get('/login.php', handleLogin);

function handleRegister(req, res) {
  res.render('register', { title: 'Registrazione' });
}
app.get('/register', handleRegister);
app.get('/register.php', handleRegister);
app.get('/registrati.php', handleRegister);

app.get('/logout', (req, res) => res.redirect('/login.php'));
app.get('/logout.php', (req, res) => res.redirect('/login.php'));

// ---------- Profilo (Firestore) ----------
function handleProfilo(req, res) {
  res.render('profilo', { title: 'Mio Profilo' });
}
app.get('/profilo', handleProfilo);
app.get('/profilo.php', handleProfilo);

// ---------- Admin: Users (Firestore) ----------
function handleUsers(req, res) {
  res.render('users', { title: 'Users' });
}
app.get('/users', handleUsers);
app.get('/users.php', handleUsers);

function handleUsersUpdate(req, res) {
  const targetUid = typeof req.query.id === 'string' ? req.query.id : '';
  res.render('users_update', { title: 'Modifica Utente', targetUid });
}
app.get('/users_update', handleUsersUpdate);
app.get('/users_update.php', handleUsersUpdate);

// ---------- Admin: Update / Rebuild derived frequency tables ----------
function handleUpdate(req, res) {
  res.render('update', { title: 'Aggiorna' });
}
app.get('/update', handleUpdate);
app.get('/update.php', handleUpdate);

let lastRebuildMs = 0;
app.post('/api/rebuild', (req, res) => {
  const now = Date.now();
  if (now - lastRebuildMs < 3000) {
    return res.status(429).json({ error: 'Attendi qualche secondo prima di rigenerare di nuovo.' });
  }
  lastRebuildMs = now;
  const logs = store.rebuildAllTables();
  res.json({
    ok: true,
    totalDraws: store.getArchivioCount(),
    wheelsCount: allRuote.length,
    logs,
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  if (res.headersSent) return next(err);
  res.status(500).send('Internal Server Error');
});

const server = app.listen(PORT, HOST, () => {
  console.log(`Server ready at http://localhost:${PORT} (bound to http://${HOST}:${PORT})`);
  console.log(`Loaded ${store.getArchivioCount()} historical draws across ${allRuote.length} ruote.`);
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
