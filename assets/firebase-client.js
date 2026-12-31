import { initializeApp, getApps, getApp } from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
  signOut,
  updateProfile,
  sendEmailVerification,
} from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-auth.js';
import {
  getFirestore,
  doc,
  getDoc,
  getDocs,
  getDocFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  collection,
  query,
  where,
  limit,
  orderBy,
  writeBatch,
  serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-firestore.js';

const ADMIN_BOOTSTRAP_EMAIL = 'writecenter.info@gmail.com';
const RUOTE_LIST = [
  { id: 1, ruota: 'BA', nome: 'Bari' },
  { id: 2, ruota: 'CA', nome: 'Cagliari' },
  { id: 3, ruota: 'FI', nome: 'Firenze' },
  { id: 4, ruota: 'GE', nome: 'Genova' },
  { id: 5, ruota: 'MI', nome: 'Milano' },
  { id: 6, ruota: 'NA', nome: 'Napoli' },
  { id: 7, ruota: 'RN', nome: 'Nazionale' },
  { id: 8, ruota: 'PA', nome: 'Palermo' },
  { id: 9, ruota: 'RM', nome: 'Roma' },
  { id: 10, ruota: 'TO', nome: 'Torino' },
  { id: 11, ruota: 'VE', nome: 'Venezia' },
];

const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
};

let db = null;
let auth = null;
const googleProvider = new GoogleAuthProvider();
let initPromise = null;

function handleFirestoreError(error, operationType, path) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid ?? null,
      email: auth?.currentUser?.email ?? null,
      emailVerified: auth?.currentUser?.emailVerified ?? null,
      isAnonymous: auth?.currentUser?.isAnonymous ?? null,
      tenantId: auth?.currentUser?.tenantId ?? null,
      providerInfo:
        auth?.currentUser?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

const UI_CACHE_KEY = 'lotto_ui_cache';
const SESSION_PROFILE_KEY = 'lotto_session_profile';
const SESSION_META_KEY = 'lotto_session_meta';
const SESSION_CHECKS_KEY = 'lotto_session_checks';
const SESSION_CONN_KEY = 'lotto_conn_ok';
const RUOTA_SYNC_UID_KEY = 'lotto_ruota_synced_uid';
const PROFILE_TTL_MS = 10 * 60 * 1000; // 10 min
const META_TTL_MS = 5 * 60 * 1000;     // 5 min
const CHECKS_TTL_MS = 5 * 60 * 1000;   // 5 min

const WHEEL_PATHS = new Set([
  '/', '/index.php',
  '/archivio', '/archivio.php',
  '/frequenze1', '/frequenze1.php',
  '/frequenze2', '/frequenze2.php',
  '/frequenze3', '/frequenze3.php',
  '/frequenze4', '/frequenze4.php',
  '/frequenze5', '/frequenze5.php',
  '/verifica', '/verifica.php',
  '/legenda', '/legenda.php',
  '/matrice', '/matrice.php',
]);

function readSessionCache(key, maxAgeMs) {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.ts !== 'number') return null;
    if (Date.now() - parsed.ts > maxAgeMs) {
      sessionStorage.removeItem(key);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

function writeSessionCache(key, data) {
  try {
    sessionStorage.setItem(key, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    // Ignore storage quota/partition errors
  }
}

function removeSessionCache(key) {
  try {
    sessionStorage.removeItem(key);
  } catch {}
}

async function testConnection() {
  try {
    // Only ping Firestore server once per browser session to save daily read quota
    if (sessionStorage.getItem(SESSION_CONN_KEY) === '1') return;
    await getDocFromServer(doc(db, 'app_meta', 'status'));
    sessionStorage.setItem(SESSION_CONN_KEY, '1');
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

function ensureReady() {
  if (!initPromise) {
    initPromise = (async () => {
      const cfg = await fetch('/firebase-applet-config.json').then((r) => r.json());
      const app = getApps().length ? getApp() : initializeApp(cfg);
      // CRITICAL: Always pass cfg.firestoreDatabaseId explicitly
      db = getFirestore(app, cfg.firestoreDatabaseId);
      auth = getAuth(app);
      testConnection();
      attachAuthListener();
    })().catch((err) => {
      console.error('Firebase init failed:', err);
      currentState = { authReady: true, user: null, profile: null, isAdmin: false };
      notifyListeners();
    });
  }
  return initPromise;
}

function setRuotaCookie(code) {
  if (!code) return;
  const base = `lotto_ruota=${encodeURIComponent(code)}; path=/; max-age=${60 * 60 * 24 * 365}`;
  document.cookie = location.protocol === 'https:' ? `${base}; SameSite=None; Secure` : `${base}; SameSite=Lax`;
}

function setTempRuotaFlag() {
  const base = 'lotto_ruota_temp=1; path=/';
  document.cookie = location.protocol === 'https:' ? `${base}; SameSite=None; Secure` : `${base}; SameSite=Lax`;
}

function clearTempRuotaFlag() {
  const base = 'lotto_ruota_temp=; path=/; max-age=0';
  document.cookie = location.protocol === 'https:' ? `${base}; SameSite=None; Secure` : `${base}; SameSite=Lax`;
}

function setLangCookie(lang) {
  if (lang !== 'it' && lang !== 'ro') return;
  const base = `lotto_lang=${encodeURIComponent(lang)}; path=/; max-age=${60 * 60 * 24 * 365}`;
  document.cookie = location.protocol === 'https:' ? `${base}; SameSite=None; Secure` : `${base}; SameSite=Lax`;
}

function applyProfileLangIfDefault(profile) {
  const pref = profile?.preferredLang;
  if (pref !== 'it' && pref !== 'ro') return;
  if (window.LottoI18n?.hasSessionOverride?.()) return;
  if (window.LottoI18n?.getLang?.() === pref) return;
  if (window.LottoI18n?.setLang) {
    window.LottoI18n.setLang(pref, { clearOverride: false });
  } else {
    try { localStorage.setItem('lotto_lang', pref); } catch {}
    setLangCookie(pref);
    document.documentElement.lang = pref;
    document.documentElement.dataset.lang = pref;
  }
}

function getCookie(name) {
  const match = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
  return match ? decodeURIComponent(match[1]) : null;
}

function getRuotaByCode(code) {
  return RUOTE_LIST.find((r) => r.ruota === code) || null;
}

function saveUiCache(user, profile, isAdmin) {
  if (!user) return;
  try {
    const ruotaCode = profile?.selectedRuotaCode || 'BA';
    const found = getRuotaByCode(ruotaCode);
    const displayName = profile?.displayName || user.displayName || user.email || 'Profilo';
    localStorage.setItem(
      UI_CACHE_KEY,
      JSON.stringify({
        signedIn: true,
        uid: user.uid,
        displayName,
        isAdmin: Boolean(isAdmin),
        selectedRuotaCode: found ? found.ruota : 'BA',
        selectedRuotaNome: found ? found.nome : 'Bari',
        preferredLang: profile?.preferredLang === 'ro' ? 'ro' : (profile?.preferredLang === 'it' ? 'it' : undefined),
      })
    );
  } catch {
    // Ignore storage errors (private mode / partitioned iframe)
  }
}

function clearUiCache() {
  try {
    localStorage.removeItem(UI_CACHE_KEY);
    sessionStorage.removeItem(RUOTA_SYNC_UID_KEY);
    sessionStorage.removeItem(SESSION_PROFILE_KEY);
    sessionStorage.removeItem(SESSION_CHECKS_KEY);
  } catch {
    // Ignore storage errors
  }
}

function clearRuotaSyncGuards() {
  try {
    sessionStorage.removeItem(RUOTA_SYNC_UID_KEY);
    const toDelete = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith('lotto_ruota_redir_')) toDelete.push(k);
    }
    toDelete.forEach((k) => sessionStorage.removeItem(k));
  } catch {
    // Ignore storage errors
  }
}

function appendActiveRuotaToNavLinks(code, force = false) {
  if (!code || !getRuotaByCode(code)) return;
  const selector = force
    ? '#app-sidebar a[href], header a[href], footer a[href]'
    : '#app-sidebar a[href], header a[href], footer a[href], main a[href="/archivio"], main a[href="/verifica"], main a[href="/frequenze1"], main a[href="/archivio.php"], main a[href="/verifica.php"], main a[href="/frequenze1.php"]';
  const links = document.querySelectorAll(selector);
  for (const a of links) {
    const rawHref = a.getAttribute('href');
    if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('http')) continue;
    try {
      const u = new URL(rawHref, window.location.origin);
      if (!WHEEL_PATHS.has(u.pathname)) continue;
      if (!force && u.searchParams.has('ruota')) continue;
      u.searchParams.set('ruota', code);
      a.setAttribute('href', u.pathname + u.search + u.hash);
    } catch {
      // Skip malformed links
    }
  }
}

function syncRuotaForPage(preferredCode, uid) {
  const cleanCode = getRuotaByCode(preferredCode) ? preferredCode : null;
  const url = new URL(window.location.href);
  const ssrRuota = document.body?.dataset?.ssrRuota || '';
  const hasTempOverride = getCookie('lotto_ruota_temp') === '1';

  if (url.searchParams.has('ruota')) {
    const explicit = url.searchParams.get('ruota').toUpperCase();
    if (getRuotaByCode(explicit)) {
      setRuotaCookie(explicit);
      setTempRuotaFlag();
      appendActiveRuotaToNavLinks(explicit);
    }
    try {
      if (uid) sessionStorage.setItem(RUOTA_SYNC_UID_KEY, uid);
    } catch {}
    return false;
  }

  // Respect active temporary session wheel across ALL pages until user changes it or clicks Reset
  if (hasTempOverride) {
    const active = getRuotaByCode(ssrRuota) ? ssrRuota : (getRuotaByCode(getCookie('lotto_ruota')) ? getCookie('lotto_ruota') : cleanCode);
    if (active) {
      setWheelLabels(active);
      appendActiveRuotaToNavLinks(active);
    }
    try {
      if (uid) sessionStorage.setItem(RUOTA_SYNC_UID_KEY, uid);
    } catch {}
    return false;
  }

  // Always repair missing/stale cookie on non-wheel pages when no session override is active
  if (!WHEEL_PATHS.has(url.pathname) && cleanCode) {
    if (getCookie('lotto_ruota') !== cleanCode) {
      setRuotaCookie(cleanCode);
    }
    try {
      if (uid) sessionStorage.setItem(RUOTA_SYNC_UID_KEY, uid);
    } catch {}
    setWheelLabels(cleanCode);
    appendActiveRuotaToNavLinks(cleanCode);
    return false;
  }

  if (WHEEL_PATHS.has(url.pathname) && cleanCode && ssrRuota && ssrRuota !== cleanCode) {
    let alreadySynced = false;
    try {
      alreadySynced = Boolean(uid && sessionStorage.getItem(RUOTA_SYNC_UID_KEY) === uid);
    } catch {}

    if (!alreadySynced) {
      setRuotaCookie(cleanCode);
      const guardKey = `lotto_ruota_redir_${url.pathname}_${cleanCode}`;
      let guarded = false;
      try {
        guarded = Boolean(sessionStorage.getItem(guardKey));
        if (uid) sessionStorage.setItem(RUOTA_SYNC_UID_KEY, uid);
        if (!guarded) sessionStorage.setItem(guardKey, '1');
      } catch {}

      if (!guarded) {
        url.searchParams.set('ruota', cleanCode);
        window.location.replace(url.toString());
        return true;
      }
    }
  } else {
    try {
      if (uid) sessionStorage.setItem(RUOTA_SYNC_UID_KEY, uid);
    } catch {}
  }

  if (WHEEL_PATHS.has(url.pathname) && ssrRuota) {
    appendActiveRuotaToNavLinks(ssrRuota);
  } else if (cleanCode) {
    appendActiveRuotaToNavLinks(cleanCode);
  }
  return false;
}

function splitDisplayName(displayName, email) {
  const raw = String(displayName || '').trim();
  if (raw) {
    const parts = raw.split(/\s+/);
    const firstname = parts[0].slice(0, 80);
    const lastname = parts.slice(1).join(' ').slice(0, 80);
    return { firstname, lastname, displayName: `${firstname}${lastname ? ' ' + lastname : ''}`.slice(0, 160) };
  }
  const fallback = String(email || 'Utente').split('@')[0].slice(0, 80) || 'Utente';
  return { firstname: fallback, lastname: '', displayName: fallback };
}

function isVerifiedAdminToken(user) {
  return Boolean(
    user &&
      user.email &&
      user.email.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL &&
      user.emailVerified === true
  );
}

let currentState = {
  authReady: false,
  user: null,
  profile: null,
  isAdmin: false,
};

const listeners = new Set();

function notifyListeners() {
  for (const fn of listeners) {
    try {
      fn({ ...currentState });
    } catch (e) {
      console.error(e);
    }
  }
  updateNavbarUI();
}

async function ensureUserDocuments(fbUser, overrides = {}) {
  const uid = fbUser.uid;
  const userRef = doc(db, 'users', uid);
  const privateRef = doc(db, 'users', uid, 'private', 'info');

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }

  if (snap.exists()) {
    return snap.data();
  }

  const parsed = splitDisplayName(
    overrides.displayName || fbUser.displayName,
    fbUser.email
  );
  const firstname = String(overrides.firstname || parsed.firstname).trim().slice(0, 80) || 'Utente';
  const lastname = String(overrides.lastname ?? parsed.lastname).trim().slice(0, 80);
  const displayName = `${firstname}${lastname ? ' ' + lastname : ''}`.slice(0, 160);
  const email = String(fbUser.email || '').trim().slice(0, 254);
  const photoURL = String(fbUser.photoURL || '/profiles/no-image-available.png').slice(0, 512);

  const batch = writeBatch(db);
  batch.set(userRef, {
    uid,
    firstname,
    lastname,
    displayName,
    photoURL,
    selectedRuotaId: 1,
    selectedRuotaCode: 'BA',
    role: 'user',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(privateRef, {
    uid,
    email,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }

  try {
    const fresh = await getDoc(userRef);
    return fresh.exists() ? fresh.data() : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }
}

async function checkIsAdmin(fbUser, profile) {
  if (!fbUser) return false;
  if (isVerifiedAdminToken(fbUser)) return true;
  if (profile && profile.role === 'admin') return true;
  try {
    const adminSnap = await getDoc(doc(db, 'admins', fbUser.uid));
    return adminSnap.exists();
  } catch {
    return false;
  }
}

let globalMenuListenersAttached = false;

function setAccountMenuOpen(open) {
  const btn = document.getElementById('account-menu-btn');
  const panel = document.getElementById('account-menu-panel');
  if (panel) panel.classList.toggle('hidden', !open);
  if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
}

function attachGlobalMenuListeners() {
  if (globalMenuListenersAttached) return;
  globalMenuListenersAttached = true;

  document.addEventListener('click', (e) => {
    const target = e.target;
    const resetBtn = target.closest?.('#topbar-ruota-reset');
    if (resetBtn) {
      const prefCode = currentState.profile?.selectedRuotaCode;
      if (!prefCode || !getRuotaByCode(prefCode)) return;
      clearTempRuotaFlag();
      setRuotaCookie(prefCode);
      clearRuotaSyncGuards();
      const u = new URL(window.location.href);
      if (u.searchParams.has('ruota') && u.searchParams.get('ruota').toUpperCase() !== 'ALL') {
        u.searchParams.set('ruota', prefCode);
        window.location.href = u.pathname + u.search + u.hash;
      } else {
        window.location.reload();
      }
      return;
    }
    const menuBtn = target.closest?.('#account-menu-btn');
    if (menuBtn) {
      e.stopPropagation();
      const panel = document.getElementById('account-menu-panel');
      setAccountMenuOpen(Boolean(panel && panel.classList.contains('hidden')));
      return;
    }
    const logoutBtn = target.closest?.('#account-logout-btn');
    if (logoutBtn) {
      e.preventDefault();
      LottoApp.logout();
      return;
    }
    if (!target.closest?.('#account-menu-wrap')) {
      setAccountMenuOpen(false);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      setAccountMenuOpen(false);
    }
  });
}

function setWheelLabels(code) {
  const found = getRuotaByCode(code);
  if (!found) return;
  const activeWheelEl = document.getElementById('nav-ruota-name');
  const mobileWheelWrap = document.getElementById('mobile-ruota-name');
  if (activeWheelEl) activeWheelEl.textContent = found.nome;
  if (mobileWheelWrap) {
    const inner = mobileWheelWrap.querySelector('span.text-red-700') || mobileWheelWrap.lastElementChild;
    if (inner) inner.textContent = found.nome;
    else mobileWheelWrap.textContent = found.nome;
  }
}

function syncResetRuotaButton(activeCode, preferredCode) {
  const btn = document.getElementById('topbar-ruota-reset');
  const codeSpan = document.getElementById('topbar-ruota-reset-code');
  if (!btn) return;
  const pref = getRuotaByCode(preferredCode);
  const show = Boolean(pref && activeCode && activeCode !== pref.ruota);
  btn.classList.toggle('hidden', !show);
  if (show) {
    if (codeSpan) codeSpan.textContent = pref.ruota;
    const titleText = window.LottoI18n?.t
      ? window.LottoI18n.t('topbarRuotaResetTitle', { nome: pref.nome })
      : `Torna a ${pref.nome}`;
    btn.title = titleText;
    btn.setAttribute('aria-label', titleText);
  }
}

function getActiveWheelCode() {
  const ssrRuota = document.body?.dataset?.ssrRuota;
  const cookieRuota = getCookie('lotto_ruota');
  if (getCookie('lotto_ruota_temp') === '1' && getRuotaByCode(cookieRuota)) return cookieRuota;
  if (getRuotaByCode(ssrRuota)) return ssrRuota;
  if (getRuotaByCode(cookieRuota)) return cookieRuota;
  return currentState.profile?.selectedRuotaCode || 'BA';
}

function updateNavbarUI() {
  const { authReady, user, profile, isAdmin } = currentState;
  const authSlot = document.getElementById('nav-auth-slot');
  const usersNav = document.getElementById('nav-users-link');
  const updateNav = document.getElementById('nav-update-link');
  const adminUpdateLink = document.getElementById('menu-update-link');

  if (usersNav) {
    usersNav.classList.toggle('hidden', !isAdmin);
    usersNav.classList.toggle('flex', Boolean(isAdmin));
  }
  if (updateNav) {
    updateNav.classList.toggle('hidden', !isAdmin);
    updateNav.classList.toggle('flex', Boolean(isAdmin));
  }
  if (adminUpdateLink) {
    adminUpdateLink.classList.toggle('hidden', !isAdmin);
  }

  // Always show the active session wheel in the topbar across ALL pages, with Reset button when overriding preferred wheel
  const activeCode = getActiveWheelCode();
  if (activeCode) setWheelLabels(activeCode);
  syncResetRuotaButton(activeCode, profile?.selectedRuotaCode);

  if (!authSlot) return;
  if (!authReady) return;

  attachGlobalMenuListeners();

  const tr = (k, fb) => (window.LottoI18n?.t ? window.LottoI18n.t(k) : fb);

  if (user) {
    const name = profile?.displayName || user.displayName || user.email || tr('navProfileFallback', 'Profilo');
    const safeName = name.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    authSlot.innerHTML = `
      <div class="relative" id="account-menu-wrap">
        <button id="account-menu-btn" type="button" aria-haspopup="menu" aria-expanded="false" aria-controls="account-menu-panel" class="inline-flex items-center gap-2 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700/90 bg-white dark:bg-[#181f2c] text-sm font-medium text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer">
          <span class="truncate max-w-[120px] sm:max-w-[150px]">${safeName}</span>
          <svg class="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path fill-rule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clip-rule="evenodd" />
          </svg>
        </button>
        <div id="account-menu-panel" role="menu" class="hidden absolute right-0 mt-2 w-52 rounded-xl border border-slate-200 dark:border-slate-700/90 bg-white dark:bg-[#181f2c] shadow-lg shadow-slate-900/10 dark:shadow-black/40 py-1.5 z-50">
          <a href="/configura" role="menuitem" class="block px-4 py-2 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800">${tr('navConfigura', 'Configura Ruota')}</a>
          <a href="/profilo" role="menuitem" class="block px-4 py-2 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800">${tr('navProfilo', 'Mio profilo')}</a>
          <a id="menu-update-link" href="/update" role="menuitem" class="${isAdmin ? '' : 'hidden'} block px-4 py-2 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800">${tr('navUpdate', 'Aggiorna cache')}</a>
          <div class="my-1 border-t border-slate-100 dark:border-slate-800"></div>
          <button id="account-logout-btn" type="button" role="menuitem" class="w-full text-left px-4 py-2 text-sm font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 cursor-pointer">${tr('navLogout', 'Esci')}</button>
        </div>
      </div>
    `;
  } else {
    authSlot.innerHTML = `
      <a href="/login" class="inline-flex items-center justify-center h-9 px-4 rounded-lg bg-red-700 dark:bg-red-600 text-white text-sm font-semibold hover:bg-red-800 dark:hover:bg-red-500 whitespace-nowrap shrink-0">${tr('navLogin', 'Accedi')}</a>
    `;
  }
}

function attachAuthListener() {
  onAuthStateChanged(auth, async (fbUser) => {
    if (!fbUser) {
      clearUiCache();
      currentState = { authReady: true, user: null, profile: null, isAdmin: false };
      const ssrRuota = document.body?.dataset?.ssrRuota;
      if (WHEEL_PATHS.has(window.location.pathname) && ssrRuota) {
        appendActiveRuotaToNavLinks(ssrRuota);
      }
      notifyListeners();
      return;
    }

    try {
      // Reuse session-cached profile/admin state to avoid Firestore reads on every page/filter change
      const cachedSession = readSessionCache(SESSION_PROFILE_KEY, PROFILE_TTL_MS);
      let profile;
      let isAdmin;
      if (cachedSession && cachedSession.uid === fbUser.uid && cachedSession.profile) {
        profile = cachedSession.profile;
        isAdmin = Boolean(cachedSession.isAdmin);
      } else {
        profile = await ensureUserDocuments(fbUser);
        isAdmin = await checkIsAdmin(fbUser, profile);
        writeSessionCache(SESSION_PROFILE_KEY, { uid: fbUser.uid, profile, isAdmin });
      }
      currentState = { authReady: true, user: fbUser, profile, isAdmin };
      saveUiCache(fbUser, profile, isAdmin);
      applyProfileLangIfDefault(profile);

      if (syncRuotaForPage(profile?.selectedRuotaCode, fbUser.uid)) {
        return;
      }
    } catch (err) {
      console.error('Auth initialization error:', err);
      const fallbackAdmin = isVerifiedAdminToken(fbUser);
      currentState = { authReady: true, user: fbUser, profile: null, isAdmin: fallbackAdmin };
      saveUiCache(fbUser, null, fallbackAdmin);
    }
    notifyListeners();
  });
}

const LottoApp = {
  ruote: RUOTE_LIST,
  onReady(fn) {
    listeners.add(fn);
    if (currentState.authReady) {
      fn({ ...currentState });
    }
    return () => listeners.delete(fn);
  },
  getState() {
    return { ...currentState };
  },
  async getIdToken(forceRefresh = false) {
    await ensureReady();
    if (!currentState.user) return null;
    try {
      return await currentState.user.getIdToken(Boolean(forceRefresh));
    } catch {
      return null;
    }
  },
  formatAuthError(err) {
    const tr = (k, fb) => (window.LottoI18n?.t ? window.LottoI18n.t(k) : fb);
    const code = err?.code || '';
    if (code === 'auth/operation-not-allowed') {
      return tr('errAuthNotAllowed', 'Provider Email/Password non ancora attivato nella console Firebase. Usa "Continua con Google" oppure attivalo in Firebase Console > Authentication > Sign-in method.');
    }
    if (code === 'auth/email-already-in-use') return tr('errAuthEmailInUse', 'Questa email è già registrata.');
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return tr('errAuthInvalidCred', 'Email o password non corretti.');
    }
    if (code === 'auth/weak-password') return tr('errAuthWeakPw', 'La password deve avere almeno 6 caratteri.');
    if (code === 'auth/invalid-email') return tr('errAuthInvalidEmail', 'Indirizzo email non valido.');
    if (code === 'auth/popup-closed-by-user') return tr('errAuthPopupClosed', 'Finestra di accesso chiusa prima del completamento.');
    return err?.message || tr('errAuthGeneric', 'Errore di autenticazione.');
  },
  async signInWithGoogle() {
    await ensureReady();
    const cred = await signInWithPopup(auth, googleProvider);
    const profile = await ensureUserDocuments(cred.user);
    const isAdmin = await checkIsAdmin(cred.user, profile);
    clearRuotaSyncGuards();
    saveUiCache(cred.user, profile, isAdmin);
    if (profile?.selectedRuotaCode) setRuotaCookie(profile.selectedRuotaCode);
    return { user: cred.user, profile };
  },
  async registerWithEmail(firstname, lastname, email, password) {
    await ensureReady();
    const cleanFirst = String(firstname || '').trim().slice(0, 80);
    const cleanLast = String(lastname || '').trim().slice(0, 80);
    const cleanEmail = String(email || '').trim();
    if (!cleanFirst || !cleanLast || !cleanEmail || !password) {
      throw new Error(window.LottoI18n?.t ? window.LottoI18n.t('errFillFields') : 'Compila tutti i campi richiesti.');
    }
    const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
    const displayName = `${cleanFirst} ${cleanLast}`.slice(0, 160);
    await updateProfile(cred.user, { displayName });
    const profile = await ensureUserDocuments(cred.user, { firstname: cleanFirst, lastname: cleanLast, displayName });
    sendEmailVerification(cred.user).catch(() => {});
    clearRuotaSyncGuards();
    saveUiCache(cred.user, profile, false);
    setRuotaCookie('BA');
    return { user: cred.user, profile };
  },
  async loginWithEmail(email, password) {
    await ensureReady();
    const cred = await signInWithEmailAndPassword(auth, String(email || '').trim(), password);
    const profile = await ensureUserDocuments(cred.user);
    const isAdmin = await checkIsAdmin(cred.user, profile);
    clearRuotaSyncGuards();
    saveUiCache(cred.user, profile, isAdmin);
    if (profile?.selectedRuotaCode) setRuotaCookie(profile.selectedRuotaCode);
    return { user: cred.user, profile };
  },
  setActiveSessionRuota(code) {
    const clean = String(code || '').toUpperCase();
    if (!getRuotaByCode(clean)) return;
    setRuotaCookie(clean);
    setTempRuotaFlag();
    if (document.body) document.body.dataset.ssrRuota = clean;
    setWheelLabels(clean);
    appendActiveRuotaToNavLinks(clean, true);
    syncResetRuotaButton(clean, currentState.profile?.selectedRuotaCode);
  },
  async logout() {
    await ensureReady();
    clearUiCache();
    clearRuotaSyncGuards();
    clearTempRuotaFlag();
    await signOut(auth);
    window.location.href = '/login';
  },
  async updatePreferredRuota(ruotaId, ruotaCode) {
    if (!currentState.user) throw new Error(window.LottoI18n?.t ? window.LottoI18n.t('errLoginRequired') : 'Devi accedere per salvare la ruota.');
    const uid = currentState.user.uid;
    const nextId = Number(ruotaId);
    const nextCode = String(ruotaCode);
    // Skip no-op Firestore write when user clicks Save on already-selected wheel
    if (currentState.profile?.selectedRuotaId === nextId && currentState.profile?.selectedRuotaCode === nextCode) {
      clearTempRuotaFlag();
      setRuotaCookie(nextCode);
      setWheelLabels(nextCode);
      syncResetRuotaButton(nextCode, nextCode);
      appendActiveRuotaToNavLinks(nextCode, true);
      return;
    }
    const ref = doc(db, 'users', uid);
    try {
      await updateDoc(ref, {
        selectedRuotaId: nextId,
        selectedRuotaCode: nextCode,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
    }
    clearTempRuotaFlag();
    setRuotaCookie(nextCode);
    clearRuotaSyncGuards();
    currentState.profile = {
      ...currentState.profile,
      selectedRuotaId: nextId,
      selectedRuotaCode: nextCode,
    };
    writeSessionCache(SESSION_PROFILE_KEY, { uid, profile: currentState.profile, isAdmin: currentState.isAdmin });
    saveUiCache(currentState.user, currentState.profile, currentState.isAdmin);
    setWheelLabels(nextCode);
    syncResetRuotaButton(nextCode, nextCode);
    appendActiveRuotaToNavLinks(nextCode, true);
    notifyListeners();
  },
  async updateProfileInfo(firstname, lastname) {
    if (!currentState.user) throw new Error(window.LottoI18n?.t ? window.LottoI18n.t('errNotAuth') : 'Non autenticato.');
    const uid = currentState.user.uid;
    const fn = String(firstname || '').trim().slice(0, 80);
    const ln = String(lastname || '').trim().slice(0, 80);
    if (!fn) throw new Error(window.LottoI18n?.t ? window.LottoI18n.t('errNameRequired') : 'Il nome è obbligatorio.');
    const displayName = `${fn}${ln ? ' ' + ln : ''}`.slice(0, 160);
    try {
      await updateDoc(doc(db, 'users', uid), {
        firstname: fn,
        lastname: ln,
        displayName,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
    }
    currentState.profile = { ...currentState.profile, firstname: fn, lastname: ln, displayName };
    writeSessionCache(SESSION_PROFILE_KEY, { uid, profile: currentState.profile, isAdmin: currentState.isAdmin });
    saveUiCache(currentState.user, currentState.profile, currentState.isAdmin);
    notifyListeners();
  },
  async updateAvatar(photoURL) {
    if (!currentState.user) throw new Error(window.LottoI18n?.t ? window.LottoI18n.t('errNotAuth') : 'Non autenticato.');
    const uid = currentState.user.uid;
    const safeUrl = String(photoURL || '/profiles/no-image-available.png').slice(0, 512);
    try {
      await updateDoc(doc(db, 'users', uid), {
        photoURL: safeUrl,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
    }
    currentState.profile = { ...currentState.profile, photoURL: safeUrl };
    writeSessionCache(SESSION_PROFILE_KEY, { uid, profile: currentState.profile, isAdmin: currentState.isAdmin });
    notifyListeners();
  },
  async updatePreferredLang(lang) {
    const next = lang === 'ro' ? 'ro' : 'it';
    // Always apply locally immediately (cookie + localStorage + live UI)
    if (window.LottoI18n?.setLang) {
      window.LottoI18n.setLang(next, { clearOverride: true });
    } else {
      try {
        localStorage.setItem('lotto_lang', next);
        sessionStorage.removeItem('lotto_lang_override');
      } catch {}
      setLangCookie(next);
    }
    if (!currentState.user) return { savedRemote: false, reason: 'unauthenticated' };
    const uid = currentState.user.uid;
    if (currentState.profile?.preferredLang === next) {
      return { savedRemote: true };
    }
    try {
      await updateDoc(doc(db, 'users', uid), {
        preferredLang: next,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('Missing or insufficient permissions') || error?.code === 'permission-denied') {
        // Keep local preference updated without breaking UX if rules aren't deployed yet
        currentState.profile = { ...currentState.profile, preferredLang: next };
        writeSessionCache(SESSION_PROFILE_KEY, { uid, profile: currentState.profile, isAdmin: currentState.isAdmin });
        saveUiCache(currentState.user, currentState.profile, currentState.isAdmin);
        return { savedRemote: false, reason: 'permission-denied' };
      }
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
    }
    currentState.profile = { ...currentState.profile, preferredLang: next };
    writeSessionCache(SESSION_PROFILE_KEY, { uid, profile: currentState.profile, isAdmin: currentState.isAdmin });
    saveUiCache(currentState.user, currentState.profile, currentState.isAdmin);
    notifyListeners();
    return { savedRemote: true };
  },
  async changePassword(oldPassword, newPassword) {
    const user = currentState.user;
    if (!user || !user.email) throw new Error(window.LottoI18n?.t ? window.LottoI18n.t('errNotAuth') : 'Non autenticato.');
    const isPasswordProvider = user.providerData?.some((p) => p.providerId === 'password');
    if (!isPasswordProvider) {
      throw new Error(window.LottoI18n?.t ? window.LottoI18n.t('errGooglePw') : 'Questo account utilizza Google Sign-In. Gestisci la password dal tuo account Google.');
    }
    const cred = EmailAuthProvider.credential(user.email, oldPassword);
    await reauthenticateWithCredential(user, cred);
    await updatePassword(user, newPassword);
  },
  async saveCheck(ruotaCode, numbersText, numbers, minMatch, maxMatch, matchCount) {
    if (!currentState.user) throw new Error(window.LottoI18n?.t ? window.LottoI18n.t('errLoginSaveCheck') : 'Accedi per salvare la verifica.');
    const uid = currentState.user.uid;
    const boundedNums = numbers.slice(0, 10).map((n) => parseInt(n, 10)).filter((n) => n >= 1 && n <= 90);
    if (boundedNums.length === 0) throw new Error(window.LottoI18n?.t ? window.LottoI18n.t('errMinOneNum') : 'Inserisci almeno un numero tra 1 e 90.');
    const path = `users/${uid}/saved_checks`;
    try {
      await addDoc(collection(db, path), {
        userId: uid,
        ruotaCode: String(ruotaCode),
        numbersText: String(numbersText).slice(0, 64),
        numbers: boundedNums,
        minMatch: Math.max(0, Math.min(5, Number(minMatch))),
        maxMatch: Math.max(0, Math.min(5, Number(maxMatch))),
        matchCount: Math.max(0, Number(matchCount) || 0),
        createdAt: serverTimestamp(),
      });
      removeSessionCache(SESSION_CHECKS_KEY);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },
  async listSavedChecks(forceRefresh = false) {
    if (!currentState.user) return [];
    const uid = currentState.user.uid;
    if (!forceRefresh) {
      const cached = readSessionCache(SESSION_CHECKS_KEY, CHECKS_TTL_MS);
      if (cached && cached.uid === uid && Array.isArray(cached.items)) {
        return cached.items;
      }
    }
    const path = `users/${uid}/saved_checks`;
    try {
      const q = query(
        collection(db, path),
        where('userId', '==', uid),
        orderBy('createdAt', 'desc'),
        limit(25)
      );
      const snap = await getDocs(q);
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      writeSessionCache(SESSION_CHECKS_KEY, { uid, items });
      return items;
    } catch (error) {
      // Fallback without orderBy if composite index is not created yet
      try {
        const q2 = query(collection(db, path), where('userId', '==', uid), limit(25));
        const snap = await getDocs(q2);
        const items = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => {
            const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : (a.createdAt?.seconds ? a.createdAt.seconds * 1000 : 0);
            const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : (b.createdAt?.seconds ? b.createdAt.seconds * 1000 : 0);
            return tb - ta;
          });
        writeSessionCache(SESSION_CHECKS_KEY, { uid, items });
        return items;
      } catch (innerErr) {
        handleFirestoreError(innerErr, OperationType.LIST, path);
      }
    }
  },
  async deleteSavedCheck(checkId) {
    if (!currentState.user) return;
    const uid = currentState.user.uid;
    const path = `users/${uid}/saved_checks/${checkId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'saved_checks', checkId));
      removeSessionCache(SESSION_CHECKS_KEY);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },
  async listUsersForAdmin() {
    if (!currentState.isAdmin) throw new Error(window.LottoI18n?.t ? window.LottoI18n.t('errAdminOnly') : 'Accesso riservato agli amministratori.');
    let snap;
    try {
      snap = await getDocs(query(collection(db, 'users'), limit(100)));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'users');
    }
    const docs = snap.docs;
    const items = new Array(docs.length);
    const BATCH_SIZE = 10;
    for (let i = 0; i < docs.length; i += BATCH_SIZE) {
      const slice = docs.slice(i, i + BATCH_SIZE);
      const batchResults = await Promise.all(
        slice.map(async (d) => {
          const data = d.data();
          let email = '—';
          try {
            const priv = await getDoc(doc(db, 'users', d.id, 'private', 'info'));
            if (priv.exists()) email = priv.data().email || '—';
          } catch {
            email = '—';
          }
          return { id: d.id, ...data, email };
        })
      );
      for (let j = 0; j < batchResults.length; j++) {
        items[i + j] = batchResults[j];
      }
    }
    return items;
  },
  async updateUserAdmin(uid, updates) {
    if (!currentState.isAdmin) throw new Error(window.LottoI18n?.t ? window.LottoI18n.t('errAdminOnly') : 'Accesso riservato agli amministratori.');
    const payload = { updatedAt: serverTimestamp() };
    if (updates.firstname !== undefined) payload.firstname = String(updates.firstname).trim().slice(0, 80);
    if (updates.lastname !== undefined) payload.lastname = String(updates.lastname).trim().slice(0, 80);
    if (updates.displayName !== undefined) payload.displayName = String(updates.displayName).trim().slice(0, 160);
    if (updates.selectedRuotaId !== undefined) payload.selectedRuotaId = Number(updates.selectedRuotaId);
    if (updates.selectedRuotaCode !== undefined) payload.selectedRuotaCode = String(updates.selectedRuotaCode);
    if (updates.role !== undefined) payload.role = updates.role === 'admin' ? 'admin' : 'user';
    try {
      await updateDoc(doc(db, 'users', uid), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
    }
  },
  async deleteUserAdmin(uid) {
    if (!currentState.isAdmin) throw new Error(window.LottoI18n?.t ? window.LottoI18n.t('errAdminOnly') : 'Accesso riservato agli amministratori.');
    try {
      await deleteDoc(doc(db, 'users', uid, 'private', 'info')).catch(() => {});
      await deleteDoc(doc(db, 'users', uid));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
    }
  },
  async getAppMeta(forceRefresh = false) {
    if (!forceRefresh) {
      const cached = readSessionCache(SESSION_META_KEY, META_TTL_MS);
      if (cached && cached.lastRebuildIso) {
        return {
          ...cached,
          lastRebuildAt: { toDate: () => new Date(cached.lastRebuildIso) },
        };
      }
    }
    await ensureReady();
    if (!db) return null;
    try {
      const snap = await getDoc(doc(db, 'app_meta', 'status'));
      if (!snap.exists()) return null;
      const data = snap.data();
      const iso = data?.lastRebuildAt?.toDate ? data.lastRebuildAt.toDate().toISOString() : null;
      if (iso) {
        writeSessionCache(SESSION_META_KEY, {
          lastRebuildIso: iso,
          totalDraws: data.totalDraws,
          wheelsCount: data.wheelsCount,
        });
      }
      return data;
    } catch {
      return null;
    }
  },
  async updateAppMeta(totalDraws, wheelsCount) {
    await ensureReady();
    if (!currentState.user || !currentState.isAdmin) {
      throw new Error(window.LottoI18n?.t ? window.LottoI18n.t('errAdminOnly') : 'Accesso riservato agli amministratori.');
    }
    try {
      await setDoc(doc(db, 'app_meta', 'status'), {
        lastRebuildAt: serverTimestamp(),
        lastRebuildBy: currentState.user.uid,
        totalDraws: Number(totalDraws),
        wheelsCount: Number(wheelsCount),
      });
      writeSessionCache(SESSION_META_KEY, {
        lastRebuildIso: new Date().toISOString(),
        totalDraws: Number(totalDraws),
        wheelsCount: Number(wheelsCount),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'app_meta/status');
    }
  },
};

// Attach delegated listeners immediately so cached navbar button works right away
attachGlobalMenuListeners();
if (WHEEL_PATHS.has(window.location.pathname) && document.body?.dataset?.ssrRuota) {
  appendActiveRuotaToNavLinks(document.body.dataset.ssrRuota);
}

window.addEventListener('lotto:langchange', () => {
  updateNavbarUI();
});

ensureReady();
window.LottoApp = LottoApp;
export default LottoApp;
