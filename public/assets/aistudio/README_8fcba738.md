# Eurojackpot Registru

Aplicație web full-stack (**React + TypeScript + Vite + Express + Firebase Firestore + Google Auth**) construită ca **server principal independent** pentru administrarea, validarea și actualizarea automată a extragerilor Eurojackpot (2012–prezent), fără Python, fără Playwright/Chromium și fără dependență de GitHub Actions.

---

## Funcționalități principale

1. **Bază de date Firebase Firestore**
   - Colecția `draws`, unde fiecare document are ID-ul în format ISO `YYYY-MM-DD` (prevenire automată a duplicatelor și sortare rapidă).
   - Câmpuri stricte per document:
     - `year`: `number` (ex. `2026`)
     - `date`: `string` în format `DD.MM.YYYY` (ex. `"25.12.2026"`)
     - `mainNumbers`: `number[5]` (5 numere unice între `1` și `50`, sortate crescător)
     - `euroNumbers`: `number[2]` (2 numere unice între `1` și `12`, sortate crescător)
     - `source`: `"auto" | "manual" | "import"`
     - `updatedAt`: `serverTimestamp`

2. **Securitate și autentificare (Admin unic)**
   - Autentificare cu **Google (Firebase Auth)**.
   - **Vizitatorii neautentificați** văd doar ecranul de **Autentificare Google**.
   - **Orice alt cont Google autentificat** vede dashboard-ul în modul **doar citire și export** (toate acțiunile de scriere, editare, ștergere, import și sincronizare rămân blocate).
   - **Citire publică API** pe colecția `draws` și pe rutele `/api/draws.json` / `/api/years-dates.json` (necesară aplicației principale `eurojackpot-tsx`).
   - **Scriere, editare, ștergere și sincronizare** permise **exclusiv** contului verificat `writecenter.info@gmail.com`.
   - Protecția este impusă în **ambele locuri**:
     - în **`firestore.rules`** (la nivelul bazei de date Firestore),
     - în **`server.ts`** (`POST /api/sync-draws` verifică semnătura criptografică a token-ului Firebase cu `verifyIdToken`).

3. **Backend Express (`server.ts`) — fără Playwright / Chromium**
   - **`POST /api/sync-draws`** (rută protejată cu `Authorization: Bearer <idToken>`):
     - Sursă principală JSON: `https://media.lottoland.com/api/drawings/euroJackpot`
     - Surse de rezervă HTML static (parsează cu `cheerio`):
       - `https://www.euro-jackpot.net/results`
       - `https://www.euro-jackpot.net/results-archive-<AN>` (anul curent în modul `current`, sau toți anii `2012–2026` în modul `all`).
     - Timeout de 10s per cerere, `User-Agent` standard, zero date fictive.
     - Raport detaliat pe fiecare sursă și pe fiecare an (`addedCount`, `skippedExistingCount`, `yearStats`).
   - **`GET /api/draws.json`** (publică, CORS `*`, `Cache-Control: public, max-age=60`):
     ```json
     {
       "draws": [
         {
           "year": 2026,
           "date": "25.12.2026",
           "mainNumbers": [8, 29, 34, 44, 49],
           "euroNumbers": [2, 6]
         }
       ]
     }
     ```
   - **`GET /api/years-dates.json`** (publică, CORS `*`, `Cache-Control: public, max-age=60`):
     ```json
     {
       "years": [
         {
           "year": 2012,
           "dates": ["23.03.2012", "30.03.2012"]
         }
       ]
     }
     ```

4. **Interfață de administrare (limba română, desktop & mobil)**
   - Statistici sus: total extrageri, prima și ultima extragere, verificare integritate (duplicate, format `5/50 + 2/12`, numere repetate consecutiv).
   - Butoane pentru sincronizare rapidă (anul curent) și sincronizare completă (`2012–2026`).
   - Formular de adăugare manuală, editare și ștergere (cu confirmare în modal și validare strictă).
   - Import în loturi Firestore (`writeBatch`, max 400 documente/lot) din fișier `draws.json` (suportă 1.000+ extrageri fără duplicate).
   - Export 1-click pentru `draws.json` și `years-dates.json`.
   - Tabel paginat (50 rânduri/pagină) cu filtrare după an și căutare după dată.

---

## Structura proiectului

```text
├── server.ts                          # Backend Express + API public + sincronizare HTTP
├── firestore.rules                    # Reguli de securitate Firestore (citire publică, scriere doar admin)
├── firebase-blueprint.json            # Blueprint descriptiv al schemei de date
├── firebase-applet-config.json        # Configurația publică a proiectului Firebase
├── security_spec.md                   # Specificația invarianților de securitate
├── eslint.config.mjs                  # ESLint pentru validarea regulilor Firestore
├── README.md                          # Această prezentare generală
├── STUDIAZA.md                        # Ghid complet pas cu pas pentru examen (linie cu linie)
├── index.html                         # Punctul de intrare HTML + fonturi Google
└── src/
    ├── main.tsx                       # Montarea aplicației în React + ErrorBoundary
    ├── index.css                      # Tailwind CSS v4 + tema tipografică
    ├── App.tsx                        # Interfața principală, KPI-uri, tabel, filtrare, Auth
    ├── lib/
    │   ├── firebase.ts                # Inițializarea Firebase Auth & Firestore + error handler
    │   └── drawValidation.ts          # Validare strictă 5/50 + 2/12, formate JSON, integritate
    ├── services/
    │   └── drawsService.ts            # Operații CRUD Firestore, import batch, apel /api/sync-draws
    └── components/
        ├── DrawBalls.tsx              # Componenta vizuală pentru cele 5+2 bile Eurojackpot
        ├── DrawFormModal.tsx          # Modal adăugare / editare manuală cu previzualizare
        ├── SyncReportPanel.tsx        # Raport per sursă și per an după sincronizare
        ├── ImportExportSection.tsx    # Import/Export JSON + URL-uri API public
        └── ErrorBoundary.tsx          # Capturarea erorilor neprevăzute în React
```

---

## Comenzi utile

```bash
# Instalare dependențe
npm install

# Pornire server full-stack (Express + Vite în modul development)
npm run dev

# Verificare tipuri TypeScript
npm run lint

# Build de producție pentru frontend
npm run build

# Validare reguli de securitate Firestore cu ESLint
npx eslint firestore.rules
```

---

## Documentație pentru examen

Pentru a înțelege fiecare decizie tehnică, fiecare conexiune la baza de date și fiecare bucată de cod ca să poți reconstrui aplicația live, citește **[`STUDIAZA.md`](./STUDIAZA.md)**.
