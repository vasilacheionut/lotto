const path = require('path');
const express = require('express');
const session = require('express-session');
const store = require('./lib/store');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('trust proxy', 1);

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'lotto-90-italia-session-secret',
    resave: false,
    saveUninitialized: false,
    proxy: true,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 1000 * 60 * 60 * 24,
    },
  })
);

// Support cross-site session cookies when served over HTTPS inside preview iframe
app.use((req, res, next) => {
  if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
    req.session.cookie.secure = true;
    req.session.cookie.sameSite = 'none';
  }
  next();
});

// Avoid 404 noise for favicon requests
app.get('/favicon.ico', (req, res) => res.status(204).end());

// Static assets preserved from original repo
app.use('/assets', express.static(path.join(__dirname, 'assets')));
app.use('/profiles', express.static(path.join(__dirname, 'profiles')));

// Shared template locals mirroring header.php behavior
app.use((req, res, next) => {
  const sessionUser = req.session.userId ? store.findUserById(req.session.userId) : null;
  const selection = store.getSelectionForUser(sessionUser ? sessionUser.id : 1);
  const selectedRuota = store.getRuotaById(selection ? selection.ruote_id : 1);

  res.locals.user = sessionUser;
  res.locals.selection = selection;
  res.locals.ruota = selectedRuota.ruota;
  res.locals.nome = selectedRuota.nome;
  res.locals.verifica = '';
  res.locals.verifica_min = 3;
  res.locals.verifica_max = 5;
  next();
});

function computePagination(query, totalCount, maxOnPage = 1000) {
  const exactMaxPages = totalCount / maxOnPage;
  const maxPages = Math.max(1, Math.ceil(exactMaxPages));
  let page = query.page !== undefined ? parseFloat(query.page) : maxPages;
  if (Number.isNaN(page)) page = maxPages;

  if (query.page !== undefined && query.previous !== undefined) {
    page = Math.trunc(page) - 1;
  }
  if (query.page !== undefined && query.next !== undefined) {
    page = Math.trunc(page) + 1;
  }
  if (query.first !== undefined) page = 1;
  if (query.last !== undefined) page = maxPages;

  if (page < 1) page = 1;
  if (page > maxPages) page = maxPages;

  const pagesNr = 4;
  let start = Math.trunc(page);
  let stop = start + pagesNr;
  if (stop >= maxPages) {
    stop = maxPages;
    start = Math.max(1, stop - pagesNr);
  }
  if (Math.trunc(page) <= 1) {
    start = 1;
    stop = Math.min(maxPages, start + pagesNr);
  }

  return {
    page: Math.trunc(page),
    maxPages,
    start,
    stop,
    selectedEnd: Math.min(totalCount, Math.trunc(page) * maxOnPage),
  };
}

// ---------- Home ----------
function handleHome(req, res) {
  const rows = store.getArchivioLatest(11);
  res.render('index', { title: 'Home', rows });
}
app.get('/', handleHome);
app.get('/index.php', handleHome);

// ---------- Archivio ----------
function handleArchivio(req, res) {
  const maxOnPage = 1000;
  const totalCount = store.getArchivioCount();
  const pagination = computePagination(req.query, totalCount, maxOnPage);
  const rows = store.getArchivioPage(maxOnPage, pagination.selectedEnd);
  res.render('archivio', { title: 'Archivio', rows, pagination });
}
app.get('/archivio', handleArchivio);
app.get('/archivio.php', handleArchivio);

// ---------- Ruota ----------
function handleRuota(req, res) {
  const maxOnPage = 1000;
  const totalCount = store.getRuotaCount(res.locals.ruota);
  const pagination = computePagination(req.query, totalCount, maxOnPage);
  const rows = store.getRuotaPage(res.locals.ruota, maxOnPage, pagination.selectedEnd);
  res.render('ruota', { title: 'Ruota', rows, pagination });
}
app.get('/ruota', handleRuota);
app.get('/ruota.php', handleRuota);

// ---------- Frequenze 1..5 ----------
for (let k = 1; k <= 5; k++) {
  const handler = (req, res) => {
    const allRows = store.buildFrequenze(res.locals.ruota, k);
    const maxOnPage = 1000;
    const totalCount = allRows.length;
    const maxPages = Math.max(1, Math.ceil(totalCount / maxOnPage));
    let page = req.query.page !== undefined ? parseInt(req.query.page, 10) : 1;
    if (Number.isNaN(page) || page < 1) page = 1;
    if (req.query.previous !== undefined) page = Math.max(1, page - 1);
    if (req.query.next !== undefined) page = Math.min(maxPages, page + 1);
    if (req.query.first !== undefined) page = 1;
    if (req.query.last !== undefined) page = maxPages;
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

    const offset = (page - 1) * maxOnPage;
    const rows = allRows.slice(offset, offset + maxOnPage);

    res.render('frequenze', {
      title: `Frequenze ${k}`,
      k,
      rows,
      totalCount,
      pagination: { page, maxPages, start, stop },
    });
  };
  app.get(`/frequenze${k}`, handler);
  app.get(`/frequenze${k}.php`, handler);
}

// ---------- Verifica ----------
function handleVerifica(req, res) {
  const input = req.method === 'POST' ? req.body : req.query;
  const verifica = String(input.verifica || '');
  const verifica_min = input.verifica_min !== undefined ? Number(input.verifica_min) : 3;
  const verifica_max = input.verifica_max !== undefined ? Number(input.verifica_max) : 5;

  const { rows } = store.verificaRuota(res.locals.ruota, verifica, verifica_min, verifica_max);
  res.render('verifica', {
    title: 'Verifica',
    rows,
    verifica,
    verifica_min,
    verifica_max,
  });
}
app.all('/verifica', handleVerifica);
app.all('/verifica.php', handleVerifica);

// ---------- Configura Ruota ----------
function handleConfiguraGet(req, res) {
  if (!res.locals.user) {
    return res.redirect('/login.php');
  }
  const ruote = store.getAllRuote();
  res.render('configura', { title: 'Configura', ruote });
}
function handleConfiguraPost(req, res) {
  if (!res.locals.user) {
    return res.redirect('/login.php');
  }
  const ruoteId = req.body.ruota_id;
  if (ruoteId) {
    store.setSelectionForUser(res.locals.user.id, ruoteId);
  }
  res.redirect('/configura.php');
}
app.get('/configura', handleConfiguraGet);
app.get('/configura.php', handleConfiguraGet);
app.post('/configura', handleConfiguraPost);
app.post('/configura.php', handleConfiguraPost);

// ---------- Auth: Login / Register / Logout ----------
function handleLoginGet(req, res) {
  if (res.locals.user) return res.redirect('/index.php');
  res.render('login', { title: 'Login', username: '', loginError: '' });
}
function handleLoginPost(req, res) {
  const username = String(req.body.username || '').trim();
  const password = String(req.body.password || '');
  const authUser = store.authenticateUser(username, password);
  if (authUser) {
    req.session.userId = authUser.id;
    return res.redirect('/index.php');
  }
  res.render('login', {
    title: 'Login',
    username,
    loginError: 'Incorrect username or password.',
  });
}
app.get('/login', handleLoginGet);
app.get('/login.php', handleLoginGet);
app.post('/login', handleLoginPost);
app.post('/login.php', handleLoginPost);

function handleRegisterGet(req, res) {
  if (res.locals.user) return res.redirect('/index.php');
  res.render('register', {
    title: 'register',
    firstname: '',
    lastname: '',
    email: '',
    validFirstname: '',
    validLastname: '',
    validEmail: '',
    validPassword: '',
    registerError: '',
  });
}
function handleRegisterPost(req, res) {
  const firstname = String(req.body.firstname || '').trim();
  const lastname = String(req.body.lastname || '').trim();
  const email = String(req.body.email || '').trim();
  const password = String(req.body.password || '');

  const ok = store.registerUser(firstname, lastname, email, password);
  if (ok) {
    return res.redirect('/login.php');
  }
  res.render('register', {
    title: 'register',
    firstname,
    lastname,
    email,
    validFirstname: firstname ? 'is-valid' : 'is-invalid',
    validLastname: lastname ? 'is-valid' : 'is-invalid',
    validEmail: email ? 'is-valid' : 'is-invalid',
    validPassword: password ? 'is-valid' : 'is-invalid',
    registerError: 'User exists...',
  });
}
app.get('/register', handleRegisterGet);
app.get('/register.php', handleRegisterGet);
app.get('/registrati.php', handleRegisterGet);
app.post('/register', handleRegisterPost);
app.post('/register.php', handleRegisterPost);
app.post('/registrati.php', handleRegisterPost);

function handleLogout(req, res) {
  req.session.destroy(() => {
    res.redirect('/login.php');
  });
}
app.get('/logout', handleLogout);
app.get('/logout.php', handleLogout);

// ---------- Profilo ----------
function handleProfiloGet(req, res) {
  if (!res.locals.user) return res.redirect('/login.php');
  res.render('profilo', { title: 'profilo', message: '' });
}
function handleProfiloPost(req, res) {
  if (!res.locals.user) return res.redirect('/login.php');
  let message = '';
  if (req.body.update_image !== undefined) {
    store.updateUserImage(res.locals.user.id, req.body.file);
    message = 'Immagine aggiornata.';
  } else if (req.body.save_user !== undefined) {
    const ok = store.updateUserPassword(res.locals.user.id, req.body.oldPassword, req.body.newPassword);
    message = ok ? 'Password aggiornata.' : 'Vecchia password non corretta.';
  }
  res.locals.user = store.findUserById(res.locals.user.id);
  res.render('profilo', { title: 'profilo', message });
}
app.get('/profilo', handleProfiloGet);
app.get('/profilo.php', handleProfiloGet);
app.post('/profilo', handleProfiloPost);
app.post('/profilo.php', handleProfiloPost);

// ---------- Users Admin ----------
function handleUsers(req, res) {
  if (!res.locals.user || res.locals.user.role !== 2) {
    return res.redirect('/login.php');
  }
  const rows = req.query.id
    ? [store.findUserById(req.query.id)].filter(Boolean)
    : store.findAllUsers();
  res.render('users', { title: 'Users', rows });
}
app.get('/users', handleUsers);
app.get('/users.php', handleUsers);

function handleUsersUpdate(req, res) {
  if (!res.locals.user || res.locals.user.role !== 2) {
    return res.redirect('/index.php');
  }
  res.render('users_update', { title: 'Update User' });
}
app.get('/users_update', handleUsersUpdate);
app.get('/users_update.php', handleUsersUpdate);

function handleUsersDelete(req, res) {
  if (!res.locals.user || res.locals.user.role !== 2) {
    return res.redirect('/index.php');
  }
  const id = req.query.id;
  if (id && Number(id) !== res.locals.user.id) {
    store.deleteUser(id);
  }
  res.redirect('/users.php');
}
app.get('/users_delete', handleUsersDelete);
app.get('/users_delete.php', handleUsersDelete);

// ---------- Update (Rebuild derived frequency tables) ----------
function handleUpdateGet(req, res) {
  res.render('update', { title: 'Update', logs: null });
}
function handleUpdatePost(req, res) {
  if (!res.locals.user || res.locals.user.role !== 2) {
    return res.redirect('/index.php');
  }
  const logs = store.rebuildAllTables();
  res.render('update', { title: 'Update', logs });
}
app.get('/update', handleUpdateGet);
app.get('/update.php', handleUpdateGet);
app.post('/update', handleUpdatePost);
app.post('/update.php', handleUpdatePost);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  if (res.headersSent) return next(err);
  res.status(500).send('Internal Server Error');
});

const server = app.listen(PORT, HOST, () => {
  console.log(`Server ready at http://localhost:${PORT} (bound to http://${HOST}:${PORT})`);
  console.log(`Loaded ${store.getArchivioCount()} historical draws across ${store.getAllRuote().length} ruote.`);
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
