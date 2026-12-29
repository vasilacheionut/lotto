# Lotto 90 Italia

Aplicație web **Node.js + Express + EJS + Tailwind CSS v4** cu autentificare și persistență prin **Firebase (Auth & Firestore)** pentru consultarea și analiza istoricului extragerilor Lotteria 90 Italia (1939–2022).

> Proiectul are scop strict informativ și statistic. Nu oferă garanții sau predicții pentru jocurile de noroc.

## Funcționalități

- **Arhivă completă (`Archivio completo`)**: 67.243 de extrageri istorice cu paginare în partea superioară a tabelului și evidențierea ruotei preferate.
- **Sortare crescătoare și indicatori derivați**: pentru fiecare extragere, numerele `N1–N5` sunt sortate crescător înainte de calcularea coloanelor derivate (`vn`, `vc`, `d1–d5`, `dp`/`di`, `v1–v5`, `c1_1–c1_9`, `c2_0–c2_9`).
- **Vizualizare pe ruotă (`Ruota`)**: cele 11 ruote reale — Bari (`BA`), Cagliari (`CA`), Firenze (`FI`), Genova (`GE`), Milano (`MI`), Napoli (`NA`), Nazionale (`RN`), Palermo (`PA`), Roma (`RM`), Torino (`TO`) și Venezia (`VE`).
- **Analiza frecvențelor (`Frequenze 1–5`)**: combinații unice de 1, 2, 3, 4 și 5 numere ordonate după frecvență și ultima apariție, cu filtru per ruotă sau pentru `Archivio completo` (`ALL`).
- **Verificator de combinații (`Verifica`)**: caută aparițiile numerelor introduse într-un interval configurabil (`min`–`max`), atât pe fiecare ruotă reală, cât și pe `Archivio completo`. Pentru ruotele individuale, utilizatorii autentificați își pot salva și șterge verificările în Firestore.
- **Configurare ruotă preferată (`Configura Ruota`)**: selectarea uneia dintre cele 11 ruote reale (`BA`–`VE`), sincronizată între Firestore, cookie (`lotto_ruota`) și cache-ul local al interfeței pentru a evita salturile vizuale la încărcare.
- **Cont utilizator & administrare**: autentificare Google sau Email/Password prin Firebase Auth, editare profil, schimbare parolă, gestionare utilizatori (`Users`) și regenerarea cache-ului tabelelor de frecvență (`Aggiorna`).
- **Interfață fără scroll vertical extern pe desktop**: paginile cu tabele folosesc `viewportLock`, cu antet de tabel lipit sus (`sticky`) și scroll intern doar în interiorul tabelului.

## Tehnologii

- **Backend**: Node.js, Express 4, EJS
- **Stiluri**: Tailwind CSS v4 CLI (`@tailwindcss/cli`, `tailwindcss`)
- **Date istorice**: seturi JSON locale (`data/storico.json`, `data/ruote.json`, `data/numeri_lotto.json`) procesate în memorie cu cache leneș (`lazy cache`) pentru frecvențe
- **Autentificare & DB**: Firebase Web SDK v11.4.0 (CDN ESM) — Firebase Authentication și Cloud Firestore
- **Calitate cod**: `node --check` și ESLint (`@firebase/eslint-plugin-security-rules`) pentru `firestore.rules`

## Cerințe

- Node.js 18+ (sau Bun)
- Un proiect Firebase cu Authentication și Cloud Firestore configurate (datele publice ale aplicației web se află în `firebase-applet-config.json`).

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

Toate paginile au rute curate; alias-urile `.php` din versiunea anterioară sunt păstrate în `server.js` pentru compatibilitate cu bookmark-urile vechi.

| Rută | Alias compatibilitate | Descriere |
| --- | --- | --- |
| `/` | `/index.php` | Ultimele 22 de extrageri + căutare rapidă `Verifica`. |
| `/archivio` | `/archivio.php` | Arhiva completă paginată (67.243 extrageri). |
| `/ruota` | `/ruota.php` | Extragerile pentru ruota selectată (`?ruota=BA..VE`). |
| `/frequenze1` – `/frequenze5` | `/frequenze*.php` | Frecvențe pentru combinații de 1–5 numere (`?ruota=BA..VE\|ALL`). |
| `/verifica` | `/verifica.php` | Verificarea numerelor (`GET`/`POST`, suportă `ALL`). |
| `/configura` | `/configura.php` | Alegerea ruotei preferate (`BA–VE`). |
| `/profilo` | `/profilo.php` | Profilul utilizatorului și schimbarea parolei. |
| `/login` | `/login.php` | Autentificare Google / Email. |
| `/register` | `/register.php`, `/registrati.php` | Creare cont nou. |
| `/users` | `/users.php` | Administrare utilizatori (rol `admin`). |
| `/users_update` | `/users_update.php` | Editare utilizator (rol `admin`). |
| `/update` | `/update.php` | Regenerare cache frecvențe (rol `admin`). |
| `POST /api/rebuild` | — | Endpoint cu limită de rată care reconstruiește cache-ul de frecvențe. |

## Structura proiectului

```text
lotto/
├── assets/
│   ├── style.css              # Sursa Tailwind CSS v4 și reguli pentru scrollbar
│   ├── app.css                # CSS compilat (generat prin npm run build:css)
│   └── firebase-client.js     # Client Firebase Auth/Firestore + sincronizare ruotă
├── data/
│   ├── numeri_lotto.json      # Metadata pentru numerele 1–90 (cifre, distanță, valoare)
│   ├── ruote.json             # Lista celor 11 ruote reale (BA–VE)
│   └── storico.json           # Arhiva istorică (67.243 extrageri, 1939–2022)
├── lib/
│   └── store.js               # Încărcare JSON, enrichDraw, verificare și cache frecvențe
├── profiles/                  # Imagini locale pentru profil
├── public/                    # Resurse statice (favicon)
├── views/
│   ├── partials/              # Header, footer, tabel extrageri, paginare
│   └── *.ejs                  # Template-urile paginilor
├── .env.example               # Exemplu variabile de mediu
├── eslint.config.mjs          # Configurare ESLint pentru regulile Firestore
├── firebase-applet-config.json
├── firebase-blueprint.json    # Schema colecțiilor Firestore
├── firestore.rules            # Regulile de securitate Firestore
├── package.json
└── server.js                  # Server Express + rute SSR + /api/rebuild
```

## Note tehnice

- Cookie-ul `lotto_ruota` folosește `SameSite=None; Secure` pe HTTPS pentru a funcționa corect și în iframe-uri.
- Paginile non-tabel (`/configura`, `/profilo`, `/users`, `/update`) hidratează eticheta ruotei și radio button-ul preferat sincron din `localStorage` (`lotto_ui_cache`) și repară automat cookie-ul `lotto_ruota` după autentificare.
- `Archivio completo` (`ALL`) este disponibil doar ca filtru de analiză locală în `Frequenze` și `Verifica`; ruota preferată salvată în cont rămâne una dintre cele 11 ruote reale (`BA–VE`), aliniat cu regulile Firestore.
- Dataset-ul istoric este static (1939–2022). Pentru actualizări viitoare de date, înlocuiește `data/storico.json` și execută regenerarea cache-ului din pagina `/update`.
