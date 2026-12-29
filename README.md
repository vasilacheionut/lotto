# Lotto 90 Italia

Aplicație web **Node.js + Express + EJS + Tailwind CSS v4** cu autentificare și persistență prin **Firebase (Auth & Firestore)** pentru consultarea și analiza istoricului extragerilor Lotteria 90 Italia (1939–2022).

> Proiectul are scop strict informativ și statistic. Nu oferă garanții sau predicții pentru jocurile de noroc.

## Funcționalități

- **Interfață complet responsivă + Temă Dark / Light automată**: sidebar fix pe desktop (`≥1024px`), drawer lateral glisant pe mobil și tabletă (`<1024px`), selector de temă `Auto / Chiaro / Scuro` sincronizat cu preferința sistemului (`prefers-color-scheme`) fără flash vizual la încărcare.
- **Dashboard (`Home`)**: KPI-uri reale (total extrageri, ruota preferată, număr extrageri pe ruota selectată, data ultimei extrageri), căutare rapidă `Verifica`, ultimele 22 de extrageri și comutator de densitate tabel (`Compatta / Tutte le colonne`).
- **Arhivă completă (`Archivio completo`)**: 67.243 de extrageri istorice cu paginare strictă pe server (`50` rânduri/pagină), coloană `Ruota` fixă (`sticky`) și evidențierea ruotei preferate.
- **Sortare crescătoare și indicatori derivați**: pentru fiecare extragere, numerele `N1–N5` sunt sortate crescător printr-o rețea optimă de 9 comparatori verificată pe toate cele 120 de permutări și toate cele 67.243 de extrageri (`vn`, `vc`, `d1–d5`, `dp`/`di`, `v1–v5`, `c1_1–c1_9`, `c2_0–c2_9`).
- **Vizualizare pe ruotă (`Ruota`)**: cele 11 ruote reale — Bari (`BA`), Cagliari (`CA`), Firenze (`FI`), Genova (`GE`), Milano (`MI`), Napoli (`NA`), Nazionale (`RN`), Palermo (`PA`), Roma (`RM`), Torino (`TO`) și Venezia (`VE`).
- **Analiza frecvențelor (`Frequenze 1–5`)**: combinații unice de 1, 2, 3, 4 și 5 numere ordonate după frecvență și ultima apariție, cu bare vizuale proporționale, filtru per ruotă sau `Archivio completo` (`ALL`).
- **Verificator de combinații (`Verifica`)**: caută aparițiile numerelor introduse într-un interval configurabil (`min`–`max`) în câteva milisecunde (afișează timpul real de scanare în `ms`), cu validare debounced (`250 ms`), evidențierea numerelor potrivite și salvare/ștergere în Firestore pentru ruotele individuale.
- **Configurare ruotă preferată (`Configura Ruota`)**: selectarea uneia dintre cele 11 ruote reale (`BA–VE`), sincronizată între Firestore, cookie (`lotto_ruota`) și `localStorage` (`lotto_ui_cache`) pentru a evita salturile vizuale.
- **Cont utilizator & administrare**: autentificare Google sau Email/Password prin Firebase Auth, editare profil, schimbare parolă, gestionare utilizatori (`Users` cu confirmare inline în 2 clicuri) și regenerare asincronă a cache-ului (`Aggiorna`).

## Performanță și arhitectură

- **Încărcare unică în memorie (`lib/store.js`)**: `storico.json`, `ruote.json` și `numeri_lotto.json` sunt citite o singură dată la pornirea serverului; extragerile sunt pre-calculate (obiecte `Object.freeze`) și indexate pe ruotă în `Map<code, { indices, m0, m1, m2 }>`.
- **Verificare rapidă pe 90 de biți**: fiecare extragere este reprezentată prin 3 măști `Uint32Array` de 30 de biți (`popcount30` branchless SWAR). Scanarea pe toate cele 67.243 de extrageri durează câteva milisecunde și materializează doar pagina curentă (`50` rânduri).
- **Cache binar columnar persistent pentru frecvențe**: salvat atomic pe disc în `data/cache/freq_<code>_<k>.bin` (`Float64Array` chei + `Uint32Array` frecvențe + `Uint32Array` ultima apariție, cu header magic/versiune). `k=1..2` sunt păstrate în RAM, iar `k=3..5` folosesc cache LRU limitat (`MAX_HEAVY_CACHE = 8`).
- **Regenerare asincronă neblocantă**: `POST /api/rebuild` (`202 Accepted`) cedează event loop-ul prin `setImmediate()` la fiecare `4.000` de extrageri; progresul live este expus la `GET /api/rebuild/status` cu bară de progres și jurnal în `/update`.
- **HTTP & caching**: compresie `gzip` (`compression`), `ETag: strong`, `view cache`, `Cache-Control` pe 7 zile pentru CSS versionat (`?v=`), `1h, must-revalidate` pentru `firebase-client.js` (păstrând un singur modul ES singleton), și `private, no-cache` pentru HTML dinamic.
- **Cache client Firebase**: `assets/firebase-client.js` folosește `sessionStorage` cu TTL pentru profil/admin (`10 min`), `app_meta/status` (`5 min`), verificări salvate (`5 min`), evită scrierile no-op în `updatePreferredRuota` și execută `testConnection()` o singură dată per sesiune.

## Tehnologii

- **Backend**: Node.js, Express 4, EJS, `compression`
- **Stiluri**: Tailwind CSS v4 CLI (`@tailwindcss/cli`, `tailwindcss`) cu `@custom-variant dark`
- **Tipografie**: `Manrope` (titluri), `Plus Jakarta Sans` (interfață), `JetBrains Mono` (date și coduri numerice)
- **Date istorice**: JSON local (`data/storico.json`, `data/ruote.json`, `data/numeri_lotto.json`) + cache binar (`data/cache/*.bin`)
- **Autentificare & DB**: Firebase Web SDK v11.4.0 (CDN ESM) — Firebase Authentication și Cloud Firestore
- **Calitate cod**: `node --check` și ESLint (`@firebase/eslint-plugin-security-rules`) pentru `firestore.rules`

## Instalare și pornire

```bash
# 1. Instalează dependențele
npm install

# 2. Configurează portul (opțional, implicit 3000)
cp .env.example .env

# 3. Compilează CSS-ul Tailwind și verifică sintaxa
npm run build

# 4. Pornește serverul
npm start
```

Deschide apoi `http://localhost:3000`.

### Scripturi disponibile

| Comandă | Descriere |
| --- | --- |
| `npm run dev` | Pornește serverul Express (`node server.js`). |
| `npm start` | Pornește serverul în mod producție (`node server.js`). |
| `npm run build:css` | Compilează `./assets/style.css` în `./assets/app.css` (minificat). |
| `npm run build` | Rulează `build:css` și verifică sintaxa fișierelor JS principale. |
| `npm run lint` | Verifică sintaxa JS și validează `firestore.rules` cu ESLint. |

## Configurare mediu și Firebase

### Variabile de mediu (`.env.example`)

```env
PORT=3000
```

### Firebase (`firebase-applet-config.json`)

Clientul web încarcă configurația publică de la `/firebase-applet-config.json` și se conectează explicit la baza Firestore specificată în `firestoreDatabaseId`.

Colecțiile utilizate în Firestore (definite în `firebase-blueprint.json` și protejate de `firestore.rules`):

- `users/{uid}` — profilul utilizatorului (`firstname`, `lastname`, `displayName`, `photoURL`, `selectedRuotaId` `1–11`, `selectedRuotaCode` `BA–VE`, `role`).
- `users/{uid}/private/info` — date private (adresa de email).
- `users/{uid}/saved_checks/{checkId}` — verificările salvate pentru ruotele individuale (`BA–VE`).
- `admins/{uid}` — documente de rol pentru administratori.
- `app_meta/status` — data ultimei regenerări a tabelelor de frecvență (`lastRebuildAt`, `totalDraws`, `wheelsCount`).

## Rute principale

Toate paginile folosesc rute curate; alias-urile `.php` din versiunea anterioară sunt păstrate în `server.js` pentru compatibilitate.

| Rută | Alias compatibilitate | Descriere |
| --- | --- | --- |
| `/` | `/index.php` | Dashboard cu KPI-uri, ultimele 22 de extrageri și `Verifica` rapid. |
| `/archivio` | `/archivio.php` | Arhiva completă paginată (`50` rânduri/pagină, 67.243 extrageri). |
| `/ruota` | `/ruota.php` | Extragerile pentru ruota selectată (`?ruota=BA..VE`). |
| `/frequenze1` – `/frequenze5` | `/frequenze*.php` | Frecvențe pentru combinații de 1–5 numere (`?ruota=BA..VE\|ALL`). |
| `/verifica` | `/verifica.php` | Verificarea numerelor (`GET`/`POST`, suportă `ALL`, timp în `ms`). |
| `/configura` | `/configura.php` | Alegerea ruotei preferate (`BA–VE`). |
| `/profilo` | `/profilo.php` | Profilul utilizatorului și schimbarea parolei. |
| `/login` | `/login.php` | Autentificare Google / Email. |
| `/register` | `/register.php`, `/registrati.php` | Creare cont nou. |
| `/users` | `/users.php` | Administrare utilizatori (rol `admin`). |
| `/users_update` | `/users_update.php` | Editare utilizator (rol `admin`). |
| `/update` | `/update.php` | Regenerare asincronă cache frecvențe (rol `admin`). |
| `POST /api/rebuild` | — | Pornește regenerarea asincronă a cache-ului (`202 Accepted`). |
| `GET /api/rebuild/status` | — | Returnează progresul și jurnalul regenerării curente. |

## Structura proiectului

```text
lotto/
├── assets/
│   ├── style.css              # Sursa Tailwind CSS v4, @custom-variant dark și reguli layout
│   ├── app.css                # CSS compilat (generat prin npm run build:css)
│   └── firebase-client.js     # Client Firebase Auth/Firestore + cache sessionStorage
├── data/
│   ├── cache/                 # Cache binar columnar generat pentru frecvențe (freq_*.bin)
│   ├── numeri_lotto.json      # Metadata pentru numerele 1–90 (cifre, distanță, valoare)
│   ├── ruote.json             # Lista celor 11 ruote reale (BA–VE)
│   └── storico.json           # Arhiva istorică (67.243 extrageri, 1939–2022)
├── lib/
│   └── store.js               # Motor in-memory, sorting network, bitmasks 90-bit și cache binar
├── profiles/                  # Imagini locale pentru profil
├── public/                    # Resurse statice (favicon)
├── views/
│   ├── partials/              # Header (sidebar/drawer + temă), footer, tabel, paginare
│   └── *.ejs                  # Template-urile paginilor
├── .env.example               # Exemplu variabile de mediu
├── eslint.config.mjs          # Configurare ESLint pentru regulile Firestore
├── firebase-applet-config.json
├── firebase-blueprint.json    # Schema colecțiilor Firestore
├── firestore.rules            # Regulile de securitate Firestore
├── package.json
└── server.js                  # Server Express + compresie + rute SSR + /api/rebuild*
```

## Note tehnice și verificare date

- Cookie-ul `lotto_ruota` folosește `SameSite=None; Secure` pe HTTPS pentru a funcționa corect și în iframe-uri.
- Modul `Compatta / Tutte le colonne` este memorat în `localStorage` (`lotto_table_density`) și se setează implicit pe `compact` pe ecranele sub `1024px`.
- Preferința de temă (`auto` / `light` / `dark`) este memorată în `localStorage` (`lotto_theme`) și aplicată sincron înainte de randare pentru a evita flash-ul vizual.
- `Archivio completo` (`ALL`) este disponibil doar ca filtru de analiză în `Frequenze` și `Verifica`; ruota preferată salvată în cont rămâne una dintre cele 11 ruote reale (`BA–VE`), aliniat cu regulile Firestore.
- Dataset-ul istoric acoperă **Gioco del Lotto (5/90)** între **1939 și 2022**. Referința `lotteria-nazionale.com/lotto/estrazioni/archivio-1939` privește același joc, în timp ce `10elotto/estrazioni/archivio-2026` aparține jocului **10eLotto (20/90)** și nu poate fi folosit pentru validarea extragerilor Lotto 5/90. Pentru actualizări viitoare de date, înlocuiește `data/storico.json` și rulează regenerarea cache-ului din pagina `/update`.
