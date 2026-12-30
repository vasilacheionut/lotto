const https = require('https');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const CERTS_URL = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const ADMIN_EMAILS = new Set(
  String(process.env.ADMIN_EMAILS || 'writecenter.info@gmail.com')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
);

let projectId = process.env.FIREBASE_PROJECT_ID || '';
if (!projectId) {
  try {
    const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'firebase-applet-config.json'), 'utf8'));
    projectId = String(cfg.projectId || '');
  } catch {
    projectId = '';
  }
}

const MAX_CERTS_BYTES = 64 * 1024;
let cachedCerts = null;
let certsExpireAt = 0;
let inflightCertsPromise = null;

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { timeout: 5000 }, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`Cert fetch HTTP ${res.statusCode}`));
      }
      const chunks = [];
      let totalBytes = 0;
      let aborted = false;
      res.on('data', (chunk) => {
        totalBytes += chunk.length;
        if (totalBytes > MAX_CERTS_BYTES) {
          aborted = true;
          req.destroy(new Error('Cert response too large'));
          return;
        }
        chunks.push(chunk);
      });
      res.on('end', () => {
        if (aborted) return;
        try {
          const data = Buffer.concat(chunks).toString('utf8');
          const cc = String(res.headers['cache-control'] || '');
          const m = cc.match(/max-age=(\d+)/i);
          const maxAgeSec = m ? Math.max(60, Math.min(86400, parseInt(m[1], 10))) : 3600;
          resolve({ body: JSON.parse(data), maxAgeSec });
        } catch (e) {
          reject(e);
        }
      });
    });
    req.on('error', reject);
    req.on('timeout', () => req.destroy(new Error('Cert fetch timeout')));
  });
}

async function getGoogleCerts(forceRefresh = false) {
  if (!forceRefresh && cachedCerts && Date.now() < certsExpireAt) {
    return cachedCerts;
  }
  if (!forceRefresh && inflightCertsPromise) {
    return inflightCertsPromise;
  }
  const promise = fetchJson(CERTS_URL)
    .then(({ body, maxAgeSec }) => {
      cachedCerts = body;
      certsExpireAt = Date.now() + maxAgeSec * 1000;
      return cachedCerts;
    })
    .finally(() => {
      if (inflightCertsPromise === promise) inflightCertsPromise = null;
    });
  inflightCertsPromise = promise;
  return promise;
}

function b64urlDecode(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(padded, 'base64');
}

async function verifyFirebaseIdToken(token) {
  if (!token || typeof token !== 'string') throw new Error('Missing token');
  if (!projectId) throw new Error('Firebase projectId not configured');

  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Malformed token');

  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(b64urlDecode(headerB64).toString('utf8'));
  const payload = JSON.parse(b64urlDecode(payloadB64).toString('utf8'));

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Invalid token algorithm');
  }

  let certs = await getGoogleCerts(false);
  let certPem = certs[header.kid];
  if (!certPem) {
    certs = await getGoogleCerts(true);
    certPem = certs[header.kid];
  }
  if (!certPem) {
    throw new Error('Unknown signing key');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signature = b64urlDecode(sigB64);
  if (!verifier.verify(certPem, signature)) {
    throw new Error('Invalid token signature');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIss = `https://securetoken.google.com/${projectId}`;
  if (payload.iss !== expectedIss) throw new Error('Invalid issuer');
  if (payload.aud !== projectId) throw new Error('Invalid audience');
  if (typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 128) {
    throw new Error('Invalid subject');
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    throw new Error('Token expired');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    throw new Error('Invalid issued-at');
  }

  return payload;
}

function extractBearerToken(req) {
  const auth = String(req.headers.authorization || '');
  if (!auth.startsWith('Bearer ')) return '';
  return auth.slice(7).trim();
}

function isAdminPayload(payload) {
  if (!payload) return false;
  if (payload.admin === true) return true;
  const email = typeof payload.email === 'string' ? payload.email.toLowerCase() : '';
  return Boolean(email && payload.email_verified === true && ADMIN_EMAILS.has(email));
}

async function requireAdmin(req, res, next) {
  const token = extractBearerToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Autenticazione richiesta (admin).' });
  }
  try {
    const payload = await verifyFirebaseIdToken(token);
    if (!isAdminPayload(payload)) {
      return res.status(403).json({ error: 'Accesso riservato agli amministratori.' });
    }
    req.authUser = {
      uid: payload.sub,
      email: payload.email || '',
    };
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Token non valido o scaduto.' });
  }
}

module.exports = {
  verifyFirebaseIdToken,
  isAdminPayload,
  requireAdmin,
};
