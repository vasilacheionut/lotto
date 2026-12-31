(function () {
  var LS_KEY = 'lotto_matrice_state';
  var META = window.__MATRICE_META || {
    parityOrder: ['PP', 'PI', 'IP', 'II'],
    parityMeta: {
      PP: { code: 'PP', label: 'Pari · Pari', colorName: 'Blu', ballClass: 'ball-pp' },
      PI: { code: 'PI', label: 'Pari · Dispari', colorName: 'Verde', ballClass: 'ball-pi' },
      IP: { code: 'IP', label: 'Dispari · Pari', colorName: 'Viola', ballClass: 'ball-ip' },
      II: { code: 'II', label: 'Dispari · Dispari', colorName: 'Rosso', ballClass: 'ball-ii' },
    },
    defaultRuota: 'ALL',
    allRuote: [],
    selectableRuote: [],
  };

  var PARITY_ORDER = META.parityOrder;
  var PARITY_META = META.parityMeta;
  // Theoretical expectations for uniform 5/90 draws (computed dynamically from numeri_lotto.json on load)
  var PARITY_THEO = { PP: 24, PI: 25, IP: 21, II: 20 }; // 90 = IP
  var THEO_B_POS = [15.1667, 30.3333, 45.5, 60.6667, 75.8333]; // k * 91 / 6
  var THEO_LEFT_GAP = 91 / 6 - 1; // 14.17
  var THEO_RIGHT_GAP = 91 / 6 - 1; // 14.17
  var THEO_SPAN = (4 * 91) / 6; // 60.67
  var THEO_VN_AVG = 227.5; // 5 * 45.5
  var L2_THEO_MAX = 86; // max adjacent step in 1..90 (e.g. 1,2,3,4,90)

  var DEFAULT_STATE = {
    windowSize: 'all', // 'all' | '100' | '50' | '25' | '10'
    filterScope: 'all', // 'all' | 'filtered'
    interactionMode: 'filter', // 'filter' | 'gen'
    highlightMode: 'normal', // 'normal' | 'hot10' | 'cold10'
    mainSortMode: 'num', // 'num' | 'freq' | 'gap'
    halfOrParityMode: 'halves', // 'halves' | 'parity'
    selectedForGen: [],
    activeBallFilters: [],
    digitHighlightMode: 'normal', // 'normal' | 'hot3' | 'cold3'
    digitSortMode: 'num', // 'num' | 'freq' | 'gap'
    digitModes: {}, // { '0'..'9': 'req' | 'exc' }
    collapsedSections: { patterns: false, parityL1: false },
    ruota: META.defaultRuota || 'ALL',
    cutoffDate: '',
    revealTarget: false,
  };

  var LANG_KEY = 'lotto_lang';
  var I18N = {
    it: {
      legendNow: 'Ora (gap 0)',
      legendGen: 'Selezionato',
      legendHit: 'Colpo target',
      winAll: 'Tutte',
      scopeAll: 'Tutto lo storico',
      scopeFiltered: 'Filtrate',
      intFilter: 'Filtra',
      intGen: 'Per Verifica',
      cutoffReset: 'Ultima',
      cutoffPrevTitle: "Indietro di un'estrazione",
      cutoffDateTitle: 'Data cutoff per simulazione storica',
      jumpHalves: 'Metà',
      jumpDigits: 'Cifre c1/c2',
      jumpMargins: 'Margini',
      jumpPatterns: 'Pattern',
      jumpParity: 'Parità',
      jumpL1: 'Distanze d',
      selectNow: 'Seleziona Ora',
      resetFilters: 'Azzera filtri',
      loadingTitle: 'Caricamento matrice 1–90...',
      loadingSub: "Calcolo istantaneo dall'archivio storico (funziona anche offline)",
      nowBadge: 'Ora',
      subtitleDraws: 'estrazioni in finestra',
      subtitleFiltered: ' (filtrate)',
      subtitleDesc: 'statistica descrittiva',
      emptyTitle: 'Nessuna estrazione 1–90 corrisponde ai filtri attivi',
      emptySub: 'Rimuovi uno dei numeri o delle cifre filtrate per vedere le statistiche.',
      nextDrawTitle: 'Prossima estrazione reale',
      afterCutoff: 'Dopo cutoff',
      simDesc: 'simulazione descrittiva',
      hideCompare: 'Nascondi confronto',
      showCompare: 'Mostra & Confronta',
      hitHot10: 'Colpi Top 10 Caldi',
      hitCold10: 'Colpi Top 10 Ritardatari',
      hitHotDig: 'Top 3 Cifre Calde',
      hitColdDig: 'Top 3 Cifre Ritard.',
      cartTitle: 'Selezione Verifica',
      cartEmpty: 'Clicca sui numeri in modalità "Per Verifica" per selezionarli.',
      verifyHistory: 'Verifica nello storico',
      saveVerifica: 'Salva in Verifica',
      saving: 'Salvataggio...',
      savedOk: 'Salvata!',
      loginToSave: 'Accedi prima',
      copy: 'Copia',
      copied: 'Copiato!',
      clear: 'Svuota',
      activeFilters: 'Filtri attivi:',
      digitLabel: 'Cifra',
      filterActiveNote: 'Attivo sulla finestra',
      filterPausedNote: '(in pausa — modalità "Tutto lo storico")',
      matrixTitle: 'Matrice 1–90',
      drawsAnalyzed: 'estrazioni analizzate',
      latestLabel: 'Ultima:',
      sortFreq: 'Frequenti',
      sortGap: 'Ritardatari',
      hlHot10: 'Top 10 Caldi',
      hlCold10: 'Top 10 Ritardatari',
      halvesTitle: '1–45 / 46–90 &amp; Pari / Dispari',
      halvesSub: 'Separatore ambra 2px tra la metà 1–45 e 46–90 · combinazioni esatte C(pool, k)',
      paritySub: 'Separatore ambra 2px tra Pari (45 numeri) e Dispari (45 numeri) · combinazioni esatte C(pool, k)',
      tabHalves: 'Metà',
      tabParity: 'Parità',
      ml1: 'ML1 · Pari (1–45)',
      ml2: 'ML2 · Dispari (1–45)',
      ml3: 'ML3 · Pari (46–90)',
      ml4: 'ML4 · Dispari (46–90)',
      ballsWord: 'numeri',
      evensHead: 'Pari (P) — 45 numeri (22 in 1–45 · 23 in 46–90)',
      oddsHead: 'Dispari (I) — 45 numeri (23 in 1–45 · 22 in 46–90)',
      vaTitle: 'Valore assoluto (1–9)',
      vaSub: 'Riduzione teosofica: esattamente 10 numeri per gruppo (9 × 10 = 90)',
      vaLeader: 'Leader storico',
      vaAbsent: 'Più ritardatario VA',
      vaAvg: 'Media distinti per estrazione',
      digitsTitle: 'Matrice Cifre 0–9',
      digitsSub: 'In 1–90 le cifre naturali sono asimmetriche: <strong>0</strong> = 9/90, <strong>1–8</strong> = 18/90, <strong>9</strong> = 10/90 (non esistono 91–99) · Click ciclico: Normale → <strong>+</strong> → <strong>&times;</strong>',
      hlHot3: 'Top 3 Calde',
      hlCold3: 'Top 3 Ritard.',
      digitsDistTitle: 'Distribuzione cifre distinte per estrazione · Media:',
      marginsTitle: 'Margini &amp; Ampiezza (1–90)',
      marginsSub: 'Righelli orizzontali allineati · tacca mediana verticale 2px su <strong>45 | 46</strong> · teorico 5/90:',
      avgPosTitle: 'Media posizioni B1–B5',
      latestDrawTitle: 'Ultima estrazione:',
      avgWord: 'media',
      theoWord: 'teo',
      spanTitle: 'Ampiezza (B5−B1)',
      adjStepsTitle: 'Passi adiacenti |ΔN|',
      consecRateTitle: 'Tasso consecutivi (|ΔN|=1)',
      theoMaxWord: 'max teorico',
      patternsTitle: 'Distribuzione Pattern nello Storico',
      patternsSub: 'Specchio statistico per estrazioni Lotto 90 (5 numeri su 1–90)',
      showBtn: 'Mostra',
      hideBtn: 'Nascondi',
      parityPI: 'Parità (P · I)',
      halvesCard: 'Metà (1–45 · 46–90)',
      distinctColors: 'Colori distinti (X/4)',
      colorsWord: 'colori',
      parityMatrixTitle: 'Matrice Classi PP / PI / IP / II per estrazione (0×–5×)',
      classCol: 'Classe',
      exactCombosTitle: 'Combinazioni esatte PP · PI · IP · II',
      ofWord: 'su',
      vnTitle: 'Somma numeri ΣN (vn: 15–440)',
      dpTitle: 'Distanze pari / dispari (dP · dI)',
      dpAvgLabel: 'Media dP/estrazione:',
      l2StepsTitle: 'Passi adiacenti (|nᵢ₊₁ − nᵢ|)',
      l1GroupsTitle: 'Gruppi Distanze d (|c1 − c2|)',
      l4DigitsTitle: 'Cifre naturali 0–9 (X/90)',
      parityL1Title: 'Parità PP / PI / IP / II &amp; Distanze |c1−c2|',
      parityL1Sub: 'Collegate alla finestra attiva · la tacca verticale segna il valore teorico 1–90 (90 = IP)',
      theoLabel: 'Teorico:',
      l1DistTitle: 'Distanze |c1 − c2| (0–9) — scala 0–25% con riferimento teorico',
      errTitle: "Impossibile caricare l'archivio locale",
      errSub: 'Collegati una volta a Internet per salvare i dati offline.',
    },
    ro: {
      legendNow: 'Acum (gap 0)',
      legendGen: 'Selectat',
      legendHit: 'Lovitură țintă',
      winAll: 'Toate',
      scopeAll: 'Tot istoricul',
      scopeFiltered: 'Filtrate',
      intFilter: 'Filtrează',
      intGen: 'Pt. Verificare',
      cutoffReset: 'Ultima',
      cutoffPrevTitle: 'Cu o extragere înapoi',
      cutoffDateTitle: 'Data cutoff pentru simulare pe dată trecută',
      jumpHalves: 'Jumătăți',
      jumpDigits: 'Cifre c1/c2',
      jumpMargins: 'Margini',
      jumpPatterns: 'Tipare',
      jumpParity: 'Paritate',
      jumpL1: 'Distanțe d',
      selectNow: 'Selectează Acum',
      resetFilters: 'Resetează filtre',
      loadingTitle: 'Se încarcă matricea 1–90...',
      loadingSub: 'Calcule instant din arhiva istorică (funcționează și offline)',
      nowBadge: 'Acum',
      subtitleDraws: 'extrageri în fereastră',
      subtitleFiltered: ' (filtrat)',
      subtitleDesc: 'statistică descriptivă',
      emptyTitle: 'Nicio extragere 1–90 nu corespunde filtrelor active',
      emptySub: 'Elimină una dintre bilele sau cifrele filtrate pentru a vedea statistica.',
      nextDrawTitle: 'Extragerea următoare reală',
      afterCutoff: 'După cutoff',
      simDesc: 'simulare descriptivă',
      hideCompare: 'Ascunde comparația',
      showCompare: 'Arată & Compară',
      hitHot10: 'Lovituri Top 10 Fierbinți',
      hitCold10: 'Lovituri Top 10 Absente',
      hitHotDig: 'Top 3 Cifre Fierbinți',
      hitColdDig: 'Top 3 Cifre Absente',
      cartTitle: 'Selecție Verificare',
      cartEmpty: 'Click pe numere în modul „Pt. Verificare” pentru a le selecta.',
      verifyHistory: 'Verifică în istoric',
      saveVerifica: 'Salvează în Verifica',
      saving: 'Se salvează...',
      savedOk: 'Salvat!',
      loginToSave: 'Autentifică-te întâi',
      copy: 'Copiază',
      copied: 'Copiat!',
      clear: 'Golește',
      activeFilters: 'Filtre active:',
      digitLabel: 'Cifra',
      filterActiveNote: 'Activ pe fereastră',
      filterPausedNote: '(pauză — mod „Tot istoricul”)',
      matrixTitle: 'Matricea 1–90',
      drawsAnalyzed: 'extrageri analizate',
      latestLabel: 'Ultima:',
      sortFreq: 'Dese',
      sortGap: 'Absente',
      hlHot10: 'Top 10 Fierbinți',
      hlCold10: 'Top 10 Absente',
      halvesTitle: '1–45 / 46–90 &amp; Pare / Impare',
      halvesSub: 'Separator amber 2px între jumătatea 1–45 și 46–90 · combinații exacte C(pool, k)',
      paritySub: 'Separator amber 2px între Pare (45 bile) și Impare (45 bile) · combinații exacte C(pool, k)',
      tabHalves: 'Jumătăți',
      tabParity: 'Paritate',
      ml1: 'ML1 · Pare (1–45)',
      ml2: 'ML2 · Impare (1–45)',
      ml3: 'ML3 · Pare (46–90)',
      ml4: 'ML4 · Impare (46–90)',
      ballsWord: 'bile',
      evensHead: 'Pare (P) — 45 bile (22 în 1–45 · 23 în 46–90)',
      oddsHead: 'Impare (I) — 45 bile (23 în 1–45 · 22 în 46–90)',
      vaTitle: 'Valoare absolută (1–9)',
      vaSub: 'Reducere teosofică: exact 10 bile per grup (9 × 10 = 90)',
      vaLeader: 'Lider istoric',
      vaAbsent: 'Cea mai absentă VA',
      vaAvg: 'Medie distincte per extragere',
      digitsTitle: 'Matrice Cifre 0–9',
      digitsSub: 'În 1–90 cifrele naturale sunt asimetrice: <strong>0</strong> = 9/90, <strong>1–8</strong> = 18/90, <strong>9</strong> = 10/90 (nu există 91–99) · Click ciclic: Normal → <strong>+</strong> → <strong>&times;</strong>',
      hlHot3: 'Top 3 Fierbinți',
      hlCold3: 'Top 3 Absente',
      digitsDistTitle: 'Distribuție cifre distincte per extragere · Medie:',
      marginsTitle: 'Margini &amp; Anvergură (1–90)',
      marginsSub: 'Rigle orizontale aliniate · marcaj median vertical 2px la <strong>45 | 46</strong> · teoretic 5/90:',
      avgPosTitle: 'Media pozițiilor B1–B5',
      latestDrawTitle: 'Ultima extragere:',
      avgWord: 'medie',
      theoWord: 'teo',
      spanTitle: 'Anvergură (B5−B1)',
      adjStepsTitle: 'Pași adiacenți |ΔN|',
      consecRateTitle: 'Rată consecutive (|ΔN|=1)',
      theoMaxWord: 'max teoretic',
      patternsTitle: 'Distribuția Tiparelor în Istoric',
      patternsSub: 'Oglindă statistică pentru extrageri Lotto 90 (5 numere din 1–90)',
      showBtn: 'Afișează',
      hideBtn: 'Ascunde',
      parityPI: 'Paritate (P · I)',
      halvesCard: 'Jumătăți (1–45 · 46–90)',
      distinctColors: 'Culori distincte (X/4)',
      colorsWord: 'culori',
      parityMatrixTitle: 'Matrice Clase PP / PI / IP / II pe extragere (0×–5×)',
      classCol: 'Clasă',
      exactCombosTitle: 'Combinații exacte PP · PI · IP · II',
      ofWord: 'din',
      vnTitle: 'Sumă numere ΣN (vn: 15–440)',
      dpTitle: 'Distanțe pare / impare (dP · dI)',
      dpAvgLabel: 'Medie dP/extragere:',
      l2StepsTitle: 'Pași adiacenți (|nᵢ₊₁ − nᵢ|)',
      l1GroupsTitle: 'Grupe Distanțe d (|c1 − c2|)',
      l4DigitsTitle: 'Cifre naturale 0–9 (X/90)',
      parityL1Title: 'Paritate PP / PI / IP / II &amp; Distanțe |c1−c2|',
      parityL1Sub: 'Conectate la fereastra activă · liniuța verticală marchează așteptarea teoretică 1–90 (90 = IP)',
      theoLabel: 'Teoretic:',
      l1DistTitle: 'Distanțe |c1 − c2| (0–9) — scară 0–25% cu reper teoretic',
      errTitle: 'Nu s-a putut încărca arhiva locală',
      errSub: 'Conectează-te o dată la internet pentru a salva datele offline.',
    },
  };

  function loadLang() {
    try {
      var l = localStorage.getItem(LANG_KEY);
      if (l === 'ro' || l === 'it') return l;
    } catch {}
    return 'it';
  }

  var lang = loadLang();
  function t(key) {
    var dict = I18N[lang] || I18N.it;
    return dict[key] !== undefined ? dict[key] : (I18N.it[key] || key);
  }

  var state = loadState();
  var dataset = null;
  var statsMemo = new Map();
  var scrollObserver = null;
  var lastRenderedStats = null;

  function loadState() {
    var out = JSON.parse(JSON.stringify(DEFAULT_STATE));
    try {
      var saved = JSON.parse(localStorage.getItem(LS_KEY) || 'null');
      if (saved && typeof saved === 'object') {
        if (['all', '100', '50', '25', '10'].indexOf(saved.windowSize) !== -1) out.windowSize = saved.windowSize;
        if (saved.interactionMode === 'gen' || saved.interactionMode === 'filter') out.interactionMode = saved.interactionMode;
        if (['normal', 'hot10', 'cold10'].indexOf(saved.highlightMode) !== -1) out.highlightMode = saved.highlightMode;
        if (['num', 'freq', 'gap'].indexOf(saved.mainSortMode) !== -1) out.mainSortMode = saved.mainSortMode;
        if (saved.halfOrParityMode === 'parity' || saved.halfOrParityMode === 'halves') out.halfOrParityMode = saved.halfOrParityMode;
        if (['normal', 'hot3', 'cold3'].indexOf(saved.digitHighlightMode) !== -1) out.digitHighlightMode = saved.digitHighlightMode;
        if (['num', 'freq', 'gap'].indexOf(saved.digitSortMode) !== -1) out.digitSortMode = saved.digitSortMode;
        if (Array.isArray(saved.selectedForGen)) {
          out.selectedForGen = saved.selectedForGen.filter(function (n) { return Number.isInteger(n) && n >= 1 && n <= 90; });
        }
        if (saved.digitModes && typeof saved.digitModes === 'object') {
          var cleanDM = {};
          for (var d = 0; d <= 9; d++) {
            var v = saved.digitModes[String(d)];
            if (v === 'req' || v === 'exc') cleanDM[String(d)] = v;
          }
          out.digitModes = cleanDM;
        }
        if (saved.collapsedSections && typeof saved.collapsedSections === 'object') {
          out.collapsedSections = {
            patterns: !!saved.collapsedSections.patterns,
            parityL1: !!saved.collapsedSections.parityL1,
          };
        }
      }
      var qRuota = (new URLSearchParams(window.location.search).get('ruota') || '').toUpperCase();
      if (qRuota) out.ruota = qRuota;
    } catch {}
    return out;
  }

  function saveState() {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify({
        windowSize: state.windowSize,
        interactionMode: state.interactionMode,
        highlightMode: state.highlightMode,
        mainSortMode: state.mainSortMode,
        halfOrParityMode: state.halfOrParityMode,
        selectedForGen: state.selectedForGen,
        digitHighlightMode: state.digitHighlightMode,
        digitSortMode: state.digitSortMode,
        digitModes: state.digitModes,
        collapsedSections: state.collapsedSections,
      }));
    } catch {}
  }

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function fmt(n) {
    return Number(n || 0).toLocaleString('it-IT');
  }

  function comb(n, k) {
    if (k < 0 || k > n) return 0;
    if (k === 0 || k === n) return 1;
    var r = Math.min(k, n - k);
    var num = 1;
    for (var i = 1; i <= r; i++) {
      num = (num * (n - r + i)) / i;
    }
    return Math.round(num);
  }

  function sort5(a, b, c, d, e) {
    var arr = [a, b, c, d, e];
    arr.sort(function (x, y) { return x - y; });
    return arr;
  }

  function getParityClass(n) {
    var c1 = Math.floor(n / 10);
    var c2 = n % 10;
    return (c1 % 2 === 0 ? 'P' : 'I') + (c2 % 2 === 0 ? 'P' : 'I');
  }

  function ballCls(n) {
    return PARITY_META[getParityClass(n)].ballClass;
  }

  function vaOf(n) {
    return ((n - 1) % 9) + 1;
  }

  function naturalDigitsMask(nums) {
    var mask = 0;
    for (var i = 0; i < nums.length; i++) {
      var n = nums[i];
      if (n < 10) {
        mask |= (1 << n);
      } else {
        mask |= (1 << Math.floor(n / 10));
        mask |= (1 << (n % 10));
      }
    }
    return mask;
  }

  function popcount10(mask) {
    var c = 0;
    for (var d = 0; d <= 9; d++) if (mask & (1 << d)) c++;
    return c;
  }

  async function fetchJsonCached(url) {
    if ('caches' in window) {
      try {
        var cached = await caches.match(url);
        if (cached) return await cached.json();
      } catch {}
    }
    var res = await fetch(url, { credentials: 'same-origin' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  }

  async function loadDataset() {
    if (dataset) return dataset;
    var results = await Promise.all([
      fetchJsonCached('/data/ruote.json'),
      fetchJsonCached('/data/numeri_lotto.json'),
      fetchJsonCached('/data/storico.json'),
    ]);
    var ruote = results[0];
    var numeri = results[1];
    var storico = results[2];

    var distByNum = new Uint8Array(91);
    var dpByNum = new Uint8Array(91);
    var vaByNum = new Uint8Array(91);
    var vcByNum = new Uint8Array(91);
    var parityByNum = new Array(91);
    var numeriByDist = [[], [], [], [], [], [], [], [], [], []];
    var numeriByParity = { PP: [], PI: [], IP: [], II: [] };
    var natDigitPool = new Uint8Array(10); // count of numbers 1..90 containing natural digit d
    var l1GroupPool = [0, 0, 0]; // 0-2, 3-5, 6-9

    for (var i = 0; i < numeri.length; i++) {
      var m = numeri[i];
      var nr = m.nr;
      if (!Number.isInteger(nr) || nr < 1 || nr > 90) continue;
      distByNum[nr] = m.distanza;
      dpByNum[nr] = m.dp ? 1 : 0;
      vaByNum[nr] = m.valore;
      vcByNum[nr] = m.valcifre;
      numeriByDist[m.distanza].push(nr);
      if (m.distanza <= 2) l1GroupPool[0]++;
      else if (m.distanza <= 5) l1GroupPool[1]++;
      else l1GroupPool[2]++;
      var p = ((m.nr_c1 & 1) === 0 ? 'P' : 'I') + ((m.nr_c2 & 1) === 0 ? 'P' : 'I');
      parityByNum[nr] = p;
      numeriByParity[p].push(nr);

      var dmSingle = naturalDigitsMask([nr]);
      for (var d = 0; d <= 9; d++) {
        if (dmSingle & (1 << d)) natDigitPool[d]++;
      }
    }

    // Derive PARITY_THEO directly from numeri_lotto.json (single source of truth)
    for (var pi = 0; pi < PARITY_ORDER.length; pi++) {
      var pCode = PARITY_ORDER[pi];
      PARITY_THEO[pCode] = numeriByParity[pCode].length;
    }

    var selectableRuote = [{ id: 12, ruota: 'ALL', nome: 'Archivio Completo' }].concat(ruote);
    var validRuotaCodes = new Set(selectableRuote.map(function (r) { return r.ruota; }));
    if (!validRuotaCodes.has(state.ruota)) {
      state.ruota = validRuotaCodes.has(META.defaultRuota) ? META.defaultRuota : 'ALL';
    }

    var draws = [];
    var byRuota = {};
    for (var r = 0; r < ruote.length; r++) byRuota[ruote[r].ruota] = [];

    for (var i = 0; i < storico.length; i++) {
      var row = storico[i];
      var s = sort5(row[3], row[4], row[5], row[6], row[7]);
      if (s[0] < 1 || s[4] > 90) continue;
      var rec = {
        id: row[0] || (i + 1),
        data: row[1],
        ruota: row[2],
        n: s,
        dm: naturalDigitsMask(s),
      };
      draws.push(rec);
      if (byRuota[rec.ruota]) byRuota[rec.ruota].push(rec);
    }

    dataset = {
      ruote: ruote,
      selectableRuote: selectableRuote,
      draws: draws,
      byRuota: byRuota,
      distByNum: distByNum,
      dpByNum: dpByNum,
      vaByNum: vaByNum,
      vcByNum: vcByNum,
      parityByNum: parityByNum,
      numeriByDist: numeriByDist,
      numeriByParity: numeriByParity,
      natDigitPool: natDigitPool,
      l1GroupPool: l1GroupPool,
    };
    return dataset;
  }

  function hasActiveFilters() {
    if (state.activeBallFilters.length > 0) return true;
    for (var d = 0; d <= 9; d++) {
      if (state.digitModes[String(d)]) return true;
    }
    return false;
  }

  function getFilteredAndWindowed(ds) {
    var baseList = state.ruota === 'ALL' ? ds.draws : (ds.byRuota[state.ruota] || []);
    if (!baseList.length) return { pool: [], windowDraws: [], nextDraw: null, cutoffIdx: -1, baseLen: 0 };

    var cutoffIdx = baseList.length - 1;
    if (state.cutoffDate) {
      var found = -1;
      for (var i = baseList.length - 1; i >= 0; i--) {
        if (baseList[i].data <= state.cutoffDate) {
          found = i;
          break;
        }
      }
      cutoffIdx = found >= 0 ? found : 0;
    }

    var nextDraw = cutoffIdx < baseList.length - 1 ? baseList[cutoffIdx + 1] : null;
    var upToCutoff = baseList.slice(0, cutoffIdx + 1);

    var reqMask = 0, excMask = 0;
    for (var d = 0; d <= 9; d++) {
      var mode = state.digitModes[String(d)];
      if (mode === 'req') reqMask |= (1 << d);
      else if (mode === 'exc') excMask |= (1 << d);
    }
    var ballFilters = state.activeBallFilters;
    var useFilter = state.filterScope === 'filtered' && (reqMask !== 0 || excMask !== 0 || ballFilters.length > 0);

    var pool = upToCutoff;
    if (useFilter) {
      pool = upToCutoff.filter(function (dr) {
        if (reqMask && (dr.dm & reqMask) !== reqMask) return false;
        if (excMask && (dr.dm & excMask) !== 0) return false;
        for (var b = 0; b < ballFilters.length; b++) {
          var target = ballFilters[b];
          if (dr.n[0] !== target && dr.n[1] !== target && dr.n[2] !== target && dr.n[3] !== target && dr.n[4] !== target) {
            return false;
          }
        }
        return true;
      });
    }

    var winLimit = state.windowSize === 'all' ? pool.length : parseInt(state.windowSize, 10);
    var windowDraws = winLimit < pool.length ? pool.slice(pool.length - winLimit) : pool;

    return {
      pool: pool,
      windowDraws: windowDraws,
      nextDraw: nextDraw,
      cutoffIdx: cutoffIdx,
      baseList: baseList,
      cutoffDraw: upToCutoff[upToCutoff.length - 1] || null,
      useFilter: useFilter,
    };
  }

  // Memoized full statistics computation over the active window
  function computeStats(ds, sliceInfo) {
    var reqKey = Object.keys(state.digitModes).sort().map(function (k) { return k + ':' + state.digitModes[k]; }).join(',');
    var memoKey = [
      state.ruota,
      state.windowSize,
      sliceInfo.cutoffIdx,
      state.filterScope,
      state.activeBallFilters.slice().sort(function (a, b) { return a - b; }).join(','),
      reqKey,
    ].join('|');

    if (statsMemo.has(memoKey)) return statsMemo.get(memoKey);

    var draws = sliceInfo.windowDraws;
    var count = draws.length;
    var totalBalls = count * 5;

    var numFreq = new Uint32Array(91);
    var numLast = new Int32Array(91).fill(-1);

    var vaFreq = new Uint32Array(10);
    var vaLast = new Int32Array(10).fill(-1);
    var vaDistinctSum = 0;

    var digFreq = new Uint32Array(10); // counts draws where natural digit appears
    var digLast = new Int32Array(10).fill(-1);
    var digDistinctBuckets = [0, 0, 0, 0, 0]; // <=4, 5, 6, 7, 8+
    var digPresentTotal = 0;

    var parityOcc = { PP: 0, PI: 0, IP: 0, II: 0 };
    var parityLast = { PP: -1, PI: -1, IP: -1, II: -1 };
    var parityMatrix = {
      PP: new Uint32Array(6),
      PI: new Uint32Array(6),
      IP: new Uint32Array(6),
      II: new Uint32Array(6),
    };
    var exactSigMap = new Map();
    var distinctColorBuckets = new Uint32Array(5); // 0..4

    var evenDist = new Uint32Array(6); // 0P/5I .. 5P/0I
    var lowHalfDist = new Uint32Array(6); // 0/5 .. 5/0 (1-45)

    var distOcc = new Uint32Array(10); // L1 |c1-c2|
    var distLast = new Int32Array(10).fill(-1);
    var dpDrawDist = new Uint32Array(6); // 0..5 even-distance numbers per draw
    var dpSum = 0;
    var l1GroupBuckets = [0, 0, 0]; // 0-2 Mici, 3-5 Medii, 6-9 Mari

    var vnSum = 0, vnMin = Infinity, vnMax = 0;
    var vnBuckets = [0, 0, 0, 0, 0]; // 15-150, 151-200, 201-250, 251-300, 301-440
    var vcSum = 0, vcMin = Infinity, vcMax = 0;

    var l2Buckets = [0, 0, 0, 0, 0]; // 1-5, 6-10, 11-20, 21-35, 36-86
    var l2TotalSteps = 0;
    var l2Lipite = 0;
    var l2Min = Infinity, l2Max = 0;
    var posSums = [0, 0, 0, 0, 0];
    var leftGapSum = 0, rightGapSum = 0, spanSum = 0;

    for (var i = 0; i < count; i++) {
      var dr = draws[i];
      var ns = dr.n;
      var pDraw = { PP: 0, PI: 0, IP: 0, II: 0 };
      var vaMask = 0;
      var evenCount = 0;
      var lowCount = 0;
      var dpCount = 0;
      var drawVn = 0;
      var drawVc = 0;

      for (var j = 0; j < 5; j++) {
        var v = ns[j];
        numFreq[v]++;
        numLast[v] = i;
        posSums[j] += v;
        drawVn += v;
        drawVc += ds.vcByNum[v];

        if ((v & 1) === 0) evenCount++;
        if (v <= 45) lowCount++;

        var va = ds.vaByNum[v] || vaOf(v);
        vaFreq[va]++;
        vaLast[va] = i;
        vaMask |= (1 << va);

        var pCls = ds.parityByNum[v];
        pDraw[pCls]++;
        parityOcc[pCls]++;
        parityLast[pCls] = i;

        var dist = ds.distByNum[v];
        distOcc[dist]++;
        distLast[dist] = i;
        if (ds.dpByNum[v]) dpCount++;
        if (dist <= 2) l1GroupBuckets[0]++;
        else if (dist <= 5) l1GroupBuckets[1]++;
        else l1GroupBuckets[2]++;
      }

      leftGapSum += (ns[0] - 1);
      rightGapSum += (90 - ns[4]);
      spanSum += (ns[4] - ns[0]);

      vnSum += drawVn;
      if (drawVn < vnMin) vnMin = drawVn;
      if (drawVn > vnMax) vnMax = drawVn;
      if (drawVn <= 150) vnBuckets[0]++;
      else if (drawVn <= 200) vnBuckets[1]++;
      else if (drawVn <= 250) vnBuckets[2]++;
      else if (drawVn <= 300) vnBuckets[3]++;
      else vnBuckets[4]++;

      vcSum += drawVc;
      if (drawVc < vcMin) vcMin = drawVc;
      if (drawVc > vcMax) vcMax = drawVc;

      dpDrawDist[dpCount]++;
      dpSum += dpCount;
      evenDist[evenCount]++;
      lowHalfDist[lowCount]++;

      for (var va = 1; va <= 9; va++) if (vaMask & (1 << va)) vaDistinctSum++;

      var dMask = dr.dm;
      var dDistinct = 0;
      for (var d = 0; d <= 9; d++) {
        if (dMask & (1 << d)) {
          digFreq[d]++;
          digLast[d] = i;
          dDistinct++;
        }
      }
      digPresentTotal += dDistinct;
      if (dDistinct <= 4) digDistinctBuckets[0]++;
      else if (dDistinct === 5) digDistinctBuckets[1]++;
      else if (dDistinct === 6) digDistinctBuckets[2]++;
      else if (dDistinct === 7) digDistinctBuckets[3]++;
      else digDistinctBuckets[4]++;

      var colors = 0;
      for (var pIdx = 0; pIdx < 4; pIdx++) {
        var pc = PARITY_ORDER[pIdx];
        parityMatrix[pc][pDraw[pc]]++;
        if (pDraw[pc] > 0) colors++;
      }
      distinctColorBuckets[colors]++;
      var sig = pDraw.PP + '-' + pDraw.PI + '-' + pDraw.IP + '-' + pDraw.II;
      exactSigMap.set(sig, (exactSigMap.get(sig) || 0) + 1);

      for (var sIdx = 0; sIdx < 4; sIdx++) {
        var step = ns[sIdx + 1] - ns[sIdx];
        l2TotalSteps++;
        if (step === 1) l2Lipite++;
        if (step < l2Min) l2Min = step;
        if (step > l2Max) l2Max = step;
        if (step <= 5) l2Buckets[0]++;
        else if (step <= 10) l2Buckets[1]++;
        else if (step <= 20) l2Buckets[2]++;
        else if (step <= 35) l2Buckets[3]++;
        else l2Buckets[4]++;
      }
    }

    var latestIdx = count - 1;
    var latestDraw = latestIdx >= 0 ? draws[latestIdx] : null;
    var latestSet = latestDraw ? new Set(latestDraw.n) : new Set();

    var numItems = [];
    for (var n = 1; n <= 90; n++) {
      numItems.push({
        n: n,
        freq: numFreq[n],
        gap: numLast[n] >= 0 ? (latestIdx - numLast[n]) : count,
        never: numLast[n] < 0,
      });
    }
    var hot10 = numItems.slice().sort(function (a, b) { return b.freq - a.freq || a.gap - b.gap || a.n - b.n; }).slice(0, 10).map(function (x) { return x.n; });
    var cold10 = numItems.slice().sort(function (a, b) { return b.gap - a.gap || a.freq - b.freq || a.n - b.n; }).slice(0, 10).map(function (x) { return x.n; });

    var digItems = [];
    for (var d = 0; d <= 9; d++) {
      digItems.push({
        d: d,
        freq: digFreq[d],
        gap: digLast[d] >= 0 ? (latestIdx - digLast[d]) : count,
        never: digLast[d] < 0,
      });
    }
    var hot3Dig = digItems.slice().sort(function (a, b) { return b.freq - a.freq || a.gap - b.gap || a.d - b.d; }).slice(0, 3).map(function (x) { return x.d; });
    var cold3Dig = digItems.slice().sort(function (a, b) { return b.gap - a.gap || a.freq - b.freq || a.d - b.d; }).slice(0, 3).map(function (x) { return x.d; });

    var vaItems = [];
    for (var va = 1; va <= 9; va++) {
      vaItems.push({
        va: va,
        freq: vaFreq[va],
        gap: vaLast[va] >= 0 ? (latestIdx - vaLast[va]) : count,
        never: vaLast[va] < 0,
      });
    }
    var vaLeader = vaItems.slice().sort(function (a, b) { return b.freq - a.freq || a.va - b.va; })[0];
    var vaMostAbsent = vaItems.slice().sort(function (a, b) { return b.gap - a.gap || a.va - b.va; })[0];

    var exactSigs = Array.from(exactSigMap.entries())
      .map(function (e) { return { sig: e[0], count: e[1], pct: count ? (e[1] / count) * 100 : 0 }; })
      .sort(function (a, b) { return b.count - a.count; });

    var avgPos = count ? posSums.map(function (sum) { return sum / count; }) : [15, 30, 45, 60, 75];

    var result = {
      count: count,
      totalBalls: totalBalls,
      latestDraw: latestDraw,
      latestSet: latestSet,
      numItems: numItems,
      numByN: numItems,
      hot10: hot10,
      hot10Set: new Set(hot10),
      cold10: cold10,
      cold10Set: new Set(cold10),
      digItems: digItems,
      hot3Dig: hot3Dig,
      hot3DigSet: new Set(hot3Dig),
      cold3Dig: cold3Dig,
      cold3DigSet: new Set(cold3Dig),
      digDistinctBuckets: digDistinctBuckets,
      digAvgDistinct: count ? (digPresentTotal / count) : 0,
      vaItems: vaItems,
      vaLeader: vaLeader,
      vaMostAbsent: vaMostAbsent,
      vaAvgDistinct: count ? (vaDistinctSum / count) : 0,
      parityOcc: parityOcc,
      parityGap: {
        PP: parityLast.PP >= 0 ? latestIdx - parityLast.PP : count,
        PI: parityLast.PI >= 0 ? latestIdx - parityLast.PI : count,
        IP: parityLast.IP >= 0 ? latestIdx - parityLast.IP : count,
        II: parityLast.II >= 0 ? latestIdx - parityLast.II : count,
      },
      parityMatrix: parityMatrix,
      distinctColorBuckets: distinctColorBuckets,
      exactSigs: exactSigs,
      evenDist: evenDist,
      lowHalfDist: lowHalfDist,
      distOcc: distOcc,
      distGap: Array.from(distLast).map(function (l) { return l >= 0 ? latestIdx - l : count; }),
      dpDrawDist: dpDrawDist,
      dpAvgPerDraw: count ? (dpSum / count) : 0,
      l1GroupBuckets: l1GroupBuckets,
      vnAvg: count ? (vnSum / count) : 0,
      vnMin: vnMin === Infinity ? 0 : vnMin,
      vnMax: vnMax,
      vnBuckets: vnBuckets,
      vcAvg: count ? (vcSum / count) : 0,
      vcMin: vcMin === Infinity ? 0 : vcMin,
      vcMax: vcMax,
      l2Buckets: l2Buckets,
      l2TotalSteps: l2TotalSteps,
      l2Lipite: l2Lipite,
      l2Min: l2Min === Infinity ? 0 : l2Min,
      l2Max: l2Max,
      avgPos: avgPos,
      avgLeftGap: count ? (leftGapSum / count) : 0,
      avgRightGap: count ? (rightGapSum / count) : 0,
      avgSpan: count ? (spanSum / count) : 0,
    };

    if (statsMemo.size > 24) {
      var firstKey = statsMemo.keys().next().value;
      statsMemo.delete(firstKey);
    }
    statsMemo.set(memoKey, result);
    return result;
  }

  function getBallRingClass(n, latestSet, genSet, hitSet, filterSet) {
    var cls = [];
    if (hitSet && hitSet.has(n)) cls.push('m-ring-hit');
    if (genSet.has(n)) cls.push('m-ring-gen');
    else if (latestSet.has(n) && !(hitSet && hitSet.has(n))) cls.push('m-ring-now');
    if (filterSet.has(n)) cls.push('m-ring-filter');
    return cls.join(' ');
  }

  function renderBallChip(n, item, latestSet, genSet, hitSet, filterSet, extraCellCls) {
    var rings = getBallRingClass(n, latestSet, genSet, hitSet, filterSet);
    var isHit = hitSet && hitSet.has(n);
    var gapBadge = item.gap === 0 && !item.never
      ? '<span class="px-1 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold">' + t('nowBadge') + '</span>'
      : (item.never ? '<span class="text-slate-400">–</span>' : '<span class="text-slate-500 dark:text-slate-400">−' + item.gap + '</span>');
    var cellBg = isHit ? 'm-cell-hit' : (extraCellCls || 'bg-slate-50/70 dark:bg-[#161c28] border-slate-200/80 dark:border-slate-800');
    return '<button type="button" data-ball="' + n + '" class="m-ball-btn flex flex-col items-center justify-center gap-1 rounded-xl border p-2 transition hover:border-red-500/70 cursor-pointer ' + cellBg + '" title="' + (n < 10 ? '0' + n : n) + ' · ' + PARITY_META[getParityClass(n)].label + ' · ' + item.freq + '× · ' + (item.gap === 0 && !item.never ? t('nowBadge') : 'gap ' + item.gap) + '">' +
      '<span class="inline-flex items-center justify-center w-8 h-8 rounded-full font-mono text-xs font-bold tabular-nums ' + ballCls(n) + ' ' + rings + '">' + n + '</span>' +
      '<span class="flex items-center gap-1 font-mono text-[10px] leading-none tabular-nums"><span class="font-semibold text-slate-700 dark:text-slate-200">' + item.freq + '×</span>' + gapBadge + '</span>' +
      '</button>';
  }

  function renderCutoffCard(sliceInfo, stats) {
    if (!sliceInfo.nextDraw) return '';
    var next = sliceInfo.nextDraw;
    var targetSet = new Set(next.n);
    var revealed = !!state.revealTarget;

    var hotHits = stats.hot10.filter(function (n) { return targetSet.has(n); });
    var coldHits = stats.cold10.filter(function (n) { return targetSet.has(n); });
    var nextDigMask = next.dm;
    var hotDigHits = stats.hot3Dig.filter(function (d) { return (nextDigMask & (1 << d)) !== 0; });
    var coldDigHits = stats.cold3Dig.filter(function (d) { return (nextDigMask & (1 << d)) !== 0; });

    var ballsHtml = next.n.map(function (n) {
      return '<span class="inline-flex items-center justify-center w-9 h-9 rounded-full font-mono text-sm font-bold tabular-nums ' + ballCls(n) + ' m-ring-hit">' + n + '</span>';
    }).join('');

    return '<section class="rounded-2xl border border-emerald-500/40 dark:border-emerald-500/35 bg-emerald-50/40 dark:bg-emerald-950/20 p-4 sm:p-5">' +
      '<div class="flex flex-wrap items-center justify-between gap-3">' +
      '<div><h2 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white">' + t('nextDrawTitle') + '</h2>' +
      '<p class="text-xs text-slate-600 dark:text-slate-400">' + t('afterCutoff') + ' <span class="font-mono font-semibold">' + esc(sliceInfo.cutoffDraw ? sliceInfo.cutoffDraw.data : '') + '</span> · ' + t('simDesc') + '</p></div>' +
      '<button type="button" id="m-toggle-reveal" class="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap">' +
      (revealed ? t('hideCompare') : t('showCompare')) + '</button></div>' +
      (revealed
        ? '<div class="mt-4 pt-4 border-t border-emerald-500/25 space-y-4">' +
          '<div class="flex flex-wrap items-center gap-3"><span class="font-mono text-xs font-semibold text-slate-700 dark:text-slate-200">' + esc(next.ruota) + ' · ' + esc(next.data) + ' (#' + next.id + ')</span><div class="flex flex-wrap items-center gap-2.5">' + ballsHtml + '</div></div>' +
          '<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">' +
          '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#121721] p-3"><p class="text-slate-500">' + t('hitHot10') + '</p><p class="mt-1 font-mono text-base font-bold text-emerald-700 dark:text-emerald-400">' + hotHits.length + '/10</p><p class="mt-0.5 font-mono text-[11px] text-slate-600 dark:text-slate-400">' + (hotHits.length ? hotHits.join(', ') : '–') + '</p></div>' +
          '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#121721] p-3"><p class="text-slate-500">' + t('hitCold10') + '</p><p class="mt-1 font-mono text-base font-bold text-emerald-700 dark:text-emerald-400">' + coldHits.length + '/10</p><p class="mt-0.5 font-mono text-[11px] text-slate-600 dark:text-slate-400">' + (coldHits.length ? coldHits.join(', ') : '–') + '</p></div>' +
          '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#121721] p-3"><p class="text-slate-500">' + t('hitHotDig') + '</p><p class="mt-1 font-mono text-base font-bold text-emerald-700 dark:text-emerald-400">' + hotDigHits.length + '/3</p><p class="mt-0.5 font-mono text-[11px] text-slate-600 dark:text-slate-400">' + (hotDigHits.length ? hotDigHits.join(', ') : '–') + '</p></div>' +
          '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#121721] p-3"><p class="text-slate-500">' + t('hitColdDig') + '</p><p class="mt-1 font-mono text-base font-bold text-emerald-700 dark:text-emerald-400">' + coldDigHits.length + '/3</p><p class="mt-0.5 font-mono text-[11px] text-slate-600 dark:text-slate-400">' + (coldDigHits.length ? coldDigHits.join(', ') : '–') + '</p></div>' +
          '</div></div>'
        : '') +
      '</section>';
  }

  function renderVerificaSelection() {
    if (!state.selectedForGen.length && state.interactionMode !== 'gen') return '';
    var list = state.selectedForGen.slice().sort(function (a, b) { return a - b; });
    var chips = list.map(function (n) {
      return '<button type="button" data-ball="' + n + '" class="m-ball-btn inline-flex items-center justify-center w-8 h-8 rounded-full font-mono text-xs font-bold tabular-nums ' + ballCls(n) + ' m-ring-gen cursor-pointer" title="' + n + '">' + n + '</button>';
    }).join('');
    var verificaHref = list.length ? '/verifica?ruota=' + encodeURIComponent(state.ruota) + '&verifica=' + encodeURIComponent(list.join(',')) : '/verifica';
    return '<div class="rounded-xl border border-yellow-500/40 bg-yellow-50/50 dark:bg-yellow-950/20 px-4 py-3 flex flex-wrap items-center justify-between gap-3">' +
      '<div class="flex flex-wrap items-center gap-2.5">' +
      '<span class="text-xs font-semibold text-yellow-900 dark:text-yellow-300">' + t('cartTitle') + ' (' + list.length + '):</span>' +
      (chips || '<span class="text-xs text-slate-500">' + t('cartEmpty') + '</span>') +
      '</div>' +
      '<div class="flex flex-wrap items-center gap-2">' +
      (list.length ? '<a href="' + verificaHref + '" class="h-8 px-3 inline-flex items-center rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap">' + t('verifyHistory') + '</a>' : '') +
      (list.length ? '<button type="button" id="m-save-gen" class="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap cursor-pointer">' + t('saveVerifica') + '</button>' : '') +
      (list.length ? '<button type="button" id="m-copy-gen" class="h-8 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121721] text-xs font-medium cursor-pointer">' + t('copy') + '</button>' : '') +
      (list.length ? '<button type="button" id="m-clear-gen" class="h-8 px-3 rounded-lg border border-red-300 dark:border-red-900 text-red-700 dark:text-red-400 text-xs font-medium cursor-pointer">' + t('clear') + '</button>' : '') +
      '</div></div>';
  }

  function renderActiveFiltersBar() {
    var balls = state.activeBallFilters.slice().sort(function (a, b) { return a - b; });
    var digEntries = [];
    for (var d = 0; d <= 9; d++) {
      var mode = state.digitModes[String(d)];
      if (mode === 'req' || mode === 'exc') digEntries.push({ d: d, mode: mode });
    }
    if (!balls.length && !digEntries.length) return '';

    var ballChips = balls.map(function (n) {
      return '<button type="button" data-remove-ball-filter="' + n + '" class="inline-flex items-center gap-1 h-7 pl-1 pr-2 rounded-full border border-sky-400/60 bg-sky-50 dark:bg-sky-950/40 text-xs font-mono font-bold text-sky-800 dark:text-sky-200 cursor-pointer" title="Elimină filtrul">' +
        '<span class="inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] ' + ballCls(n) + '">' + n + '</span>&times;</button>';
    }).join('');

    var digChips = digEntries.map(function (it) {
      var isReq = it.mode === 'req';
      return '<button type="button" data-remove-digit-filter="' + it.d + '" class="inline-flex items-center gap-1 h-7 px-2.5 rounded-full border text-xs font-mono font-bold cursor-pointer ' +
        (isReq ? 'border-emerald-500/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200' : 'border-red-500/60 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200') + '">' +
        t('digitLabel') + ' ' + it.d + ' (' + (isReq ? '+' : '&times;') + ') &times;</button>';
    }).join('');

    var scopeNote = state.filterScope === 'filtered'
      ? '<span class="text-[11px] font-medium text-sky-700 dark:text-sky-300">' + t('filterActiveNote') + '</span>'
      : '<span class="text-[11px] text-slate-500">' + t('filterPausedNote') + '</span>';

    return '<div class="rounded-xl border border-sky-500/35 bg-sky-50/40 dark:bg-sky-950/20 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">' +
      '<div class="flex flex-wrap items-center gap-2">' +
      '<span class="text-xs font-semibold text-sky-900 dark:text-sky-200">' + t('activeFilters') + '</span>' +
      ballChips + digChips + scopeNote + '</div></div>';
  }

  function renderMainMatrix(stats, genSet, hitSet, filterSet) {
    var items = stats.numItems.slice();
    if (state.mainSortMode === 'freq') items.sort(function (a, b) { return b.freq - a.freq || a.gap - b.gap || a.n - b.n; });
    else if (state.mainSortMode === 'gap') items.sort(function (a, b) { return b.gap - a.gap || a.freq - b.freq || a.n - b.n; });

    var grid = items.map(function (it) {
      var extra = '';
      if (state.highlightMode === 'hot10' && stats.hot10Set.has(it.n)) extra = 'm-cell-hot';
      else if (state.highlightMode === 'cold10' && stats.cold10Set.has(it.n)) extra = 'm-cell-cold';
      else if (state.highlightMode !== 'normal' && !hitSet.has(it.n)) extra = 'opacity-50 bg-slate-50/40 dark:bg-[#161c28]/40 border-slate-200/60 dark:border-slate-800/60';
      return renderBallChip(it.n, it, stats.latestSet, genSet, hitSet, filterSet, extra);
    }).join('');

    var sortBtns = [
      ['num', '1–90'],
      ['freq', t('sortFreq')],
      ['gap', t('sortGap')],
    ].map(function (p) {
      var act = state.mainSortMode === p[0];
      return '<button type="button" data-main-sort="' + p[0] + '" class="h-7 px-2.5 rounded-md text-xs font-medium cursor-pointer ' + (act ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400') + '">' + p[1] + '</button>';
    }).join('');

    var hlBtns = [
      ['normal', 'Normal'],
      ['hot10', t('hlHot10')],
      ['cold10', t('hlCold10')],
    ].map(function (p) {
      var act = state.highlightMode === p[0];
      return '<button type="button" data-main-hl="' + p[0] + '" class="h-7 px-2.5 rounded-md text-xs font-medium cursor-pointer ' + (act ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400') + '">' + p[1] + '</button>';
    }).join('');

    return '<section id="sec-matrix" class="rounded-2xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#121721] p-4 sm:p-5">' +
      '<div class="mb-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">' +
      '<div><h2 class="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">' + t('matrixTitle') + '</h2>' +
      '<p class="text-xs text-slate-500 dark:text-slate-400 tabular-nums">' + fmt(stats.count) + ' ' + t('drawsAnalyzed') + (stats.latestDraw ? ' · ' + t('latestLabel') + ' <strong class="font-mono">' + esc(stats.latestDraw.ruota) + ' ' + esc(stats.latestDraw.data) + '</strong> (' + stats.latestDraw.n.join(', ') + ')' : '') + '</p></div>' +
      '<div class="flex flex-wrap items-center gap-2">' +
      '<div class="inline-flex items-center p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 gap-0.5">' + sortBtns + '</div>' +
      '<div class="inline-flex items-center p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 gap-0.5">' + hlBtns + '</div>' +
      '<button type="button" id="m-export-csv" class="h-8 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#161c28] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer">CSV</button>' +
      '</div></div>' +
      '<div class="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-9 lg:grid-cols-10 gap-2">' + grid + '</div></section>';
  }

  function renderHalvesAndML(stats, genSet, hitSet, filterSet) {
    var latestNums = stats.latestDraw ? stats.latestDraw.n : [];
    var lines = [
      { id: 'ML1', label: t('ml1'), nums: [], poolSize: 22, half: 1, parity: 0 },
      { id: 'ML2', label: t('ml2'), nums: [], poolSize: 23, half: 1, parity: 1 },
      { id: 'ML3', label: t('ml3'), nums: [], poolSize: 23, half: 2, parity: 0 },
      { id: 'ML4', label: t('ml4'), nums: [], poolSize: 22, half: 2, parity: 1 },
    ];
    for (var n = 1; n <= 90; n++) {
      if (n <= 45 && n % 2 === 0) lines[0].nums.push(n);
      else if (n <= 45 && n % 2 === 1) lines[1].nums.push(n);
      else if (n > 45 && n % 2 === 0) lines[2].nums.push(n);
      else lines[3].nums.push(n);
    }

    var summaryCards = lines.map(function (ln) {
      var k = latestNums.filter(function (x) { return ln.nums.indexOf(x) !== -1; }).length;
      var cVal = comb(ln.poolSize, k);
      return '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-3">' +
        '<p class="text-[11px] font-semibold text-slate-500 dark:text-slate-400">' + ln.label + '</p>' +
        '<div class="mt-1 flex items-baseline justify-between gap-2 font-mono tabular-nums">' +
        '<span class="text-lg font-bold text-slate-900 dark:text-white">' + k + '/' + ln.poolSize + '</span>' +
        '<span class="text-[11px] text-amber-700 dark:text-amber-400">C(' + ln.poolSize + ',' + k + ') = ' + fmt(cVal) + '</span></div></div>';
    }).join('');

    function renderGroupBalls(nums) {
      return nums.map(function (n) {
        var it = stats.numItems[n - 1];
        return renderBallChip(n, it, stats.latestSet, genSet, hitSet, filterSet);
      }).join('');
    }

    var contentHtml = '';
    var dividerSubtitle = '';
    if (state.halfOrParityMode === 'halves') {
      dividerSubtitle = t('halvesSub');
      contentHtml =
        '<div class="space-y-4">' +
        '<div><h3 class="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">' + t('ml1') + ' — 22 ' + t('ballsWord') + '</h3><div class="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 xl:grid-cols-11 gap-1.5">' + renderGroupBalls(lines[0].nums) + '</div></div>' +
        '<div><h3 class="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">' + t('ml2') + ' — 23 ' + t('ballsWord') + '</h3><div class="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 xl:grid-cols-12 gap-1.5">' + renderGroupBalls(lines[1].nums) + '</div></div>' +
        '<div class="m-amber-divider pt-4"><h3 class="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">' + t('ml3') + ' — 23 ' + t('ballsWord') + '</h3><div class="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 xl:grid-cols-12 gap-1.5">' + renderGroupBalls(lines[2].nums) + '</div></div>' +
        '<div><h3 class="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">' + t('ml4') + ' — 22 ' + t('ballsWord') + '</h3><div class="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 xl:grid-cols-11 gap-1.5">' + renderGroupBalls(lines[3].nums) + '</div></div>' +
        '</div>';
    } else {
      dividerSubtitle = t('paritySub');
      var evens = lines[0].nums.concat(lines[2].nums).sort(function (a, b) { return a - b; });
      var odds = lines[1].nums.concat(lines[3].nums).sort(function (a, b) { return a - b; });
      contentHtml =
        '<div class="space-y-4">' +
        '<div><h3 class="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">' + t('evensHead') + '</h3><div class="grid grid-cols-5 sm:grid-cols-9 gap-1.5">' + renderGroupBalls(evens) + '</div></div>' +
        '<div class="m-amber-divider pt-4"><h3 class="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">' + t('oddsHead') + '</h3><div class="grid grid-cols-5 sm:grid-cols-9 gap-1.5">' + renderGroupBalls(odds) + '</div></div>' +
        '</div>';
    }

    return '<section id="sec-halves" class="rounded-2xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#121721] p-4 sm:p-5">' +
      '<div class="mb-4 flex flex-wrap items-center justify-between gap-3">' +
      '<div><h2 class="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">' + t('halvesTitle') + ' <span class="font-mono text-sm font-semibold text-amber-600 dark:text-amber-400">(ML1–ML4)</span></h2>' +
      '<p class="text-xs text-slate-500 dark:text-slate-400">' + dividerSubtitle + '</p></div>' +
      '<div class="inline-flex items-center p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 gap-0.5">' +
      '<button type="button" data-hp-mode="halves" class="h-7 px-3 rounded-md text-xs font-medium cursor-pointer ' + (state.halfOrParityMode === 'halves' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400') + '">' + t('tabHalves') + '</button>' +
      '<button type="button" data-hp-mode="parity" class="h-7 px-3 rounded-md text-xs font-medium cursor-pointer ' + (state.halfOrParityMode === 'parity' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400') + '">' + t('tabParity') + '</button>' +
      '</div></div>' +
      '<div class="mb-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">' + summaryCards + '</div>' +
      contentHtml + '</section>';
  }

  function renderVA(stats, genSet, hitSet, filterSet) {
    var groups = Array.from({ length: 10 }, function () { return []; });
    for (var n = 1; n <= 90; n++) groups[vaOf(n)].push(n);

    var cards = [];
    for (var va = 1; va <= 9; va++) {
      var info = stats.vaItems[va - 1];
      var gapTxt = info.gap === 0 && !info.never
        ? '<span class="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold">' + t('nowBadge') + '</span>'
        : (info.never ? '–' : '−' + info.gap);
      var balls = groups[va].map(function (n) {
        var r = getBallRingClass(n, stats.latestSet, genSet, hitSet, filterSet);
        return '<button type="button" data-ball="' + n + '" class="m-ball-btn inline-flex items-center justify-center w-8 h-8 rounded-full font-mono text-xs font-bold tabular-nums ' + ballCls(n) + ' ' + r + ' cursor-pointer" title="' + n + ' · VA ' + va + '">' + n + '</button>';
      }).join('');
      cards.push('<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-3.5">' +
        '<div class="mb-2.5 flex items-center justify-between gap-2">' +
        '<span class="font-mono text-sm font-bold text-slate-900 dark:text-white">VA ' + va + '</span>' +
        '<span class="font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-300"><strong>' + fmt(info.freq) + '×</strong> · ' + gapTxt + '</span></div>' +
        '<div class="flex flex-wrap gap-1.5">' + balls + '</div></div>');
    }

    return '<section id="sec-va" class="rounded-2xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#121721] p-4 sm:p-5">' +
      '<div class="mb-4"><h2 class="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">' + t('vaTitle') + ' <span class="font-mono text-xs font-normal text-slate-500">((n − 1) % 9) + 1</span></h2>' +
      '<p class="text-xs text-slate-500 dark:text-slate-400">' + t('vaSub') + '</p></div>' +
      '<div class="mb-4 grid grid-cols-1 sm:grid-cols-3 gap-3">' +
      '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] px-4 py-3"><p class="text-xs text-slate-500">' + t('vaLeader') + '</p><p class="mt-1 font-mono text-lg font-bold text-red-700 dark:text-red-400">VA ' + stats.vaLeader.va + ' <span class="text-xs font-normal text-slate-500">(' + fmt(stats.vaLeader.freq) + '×)</span></p></div>' +
      '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] px-4 py-3"><p class="text-xs text-slate-500">' + t('vaAbsent') + '</p><p class="mt-1 font-mono text-lg font-bold text-sky-700 dark:text-sky-400">VA ' + stats.vaMostAbsent.va + ' <span class="text-xs font-normal text-slate-500">(gap ' + stats.vaMostAbsent.gap + ')</span></p></div>' +
      '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] px-4 py-3"><p class="text-xs text-slate-500">' + t('vaAvg') + '</p><p class="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-white">' + stats.vaAvgDistinct.toFixed(2) + ' <span class="text-xs font-normal text-slate-500">/ 9</span></p></div></div>' +
      '<div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">' + cards.join('') + '</div></section>';
  }

  function renderDigitsL4(ds, stats, sliceInfo) {
    var items = stats.digItems.slice();
    if (state.digitSortMode === 'freq') items.sort(function (a, b) { return b.freq - a.freq || a.gap - b.gap || a.d - b.d; });
    else if (state.digitSortMode === 'gap') items.sort(function (a, b) { return b.gap - a.gap || a.freq - b.freq || a.d - b.d; });

    var targetMask = (state.revealTarget && sliceInfo.nextDraw) ? sliceInfo.nextDraw.dm : 0;

    var grid = items.map(function (it) {
      var mode = state.digitModes[String(it.d)] || 'normal';
      var isHit = targetMask && (targetMask & (1 << it.d)) !== 0;
      var cls = 'bg-slate-50/70 dark:bg-[#161c28] border-slate-200/80 dark:border-slate-800';
      if (mode === 'req') cls = 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500';
      else if (mode === 'exc') cls = 'bg-red-50 dark:bg-red-950/40 border-red-500';
      else if (state.digitHighlightMode === 'hot3' && stats.hot3DigSet.has(it.d)) cls = 'm-cell-hot';
      else if (state.digitHighlightMode === 'cold3' && stats.cold3DigSet.has(it.d)) cls = 'm-cell-cold';

      var badge = mode === 'req'
        ? '<span class="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold">+</span>'
        : (mode === 'exc'
          ? '<span class="px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold">&times;</span>'
          : (isHit ? '<span class="px-1 rounded bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">HIT</span>' : ''));

      var gapTxt = it.gap === 0 && !it.never
        ? '<span class="text-emerald-600 dark:text-emerald-400 font-semibold">' + t('nowBadge') + '</span>'
        : (it.never ? '–' : '−' + it.gap);
      var pct = stats.count ? ((it.freq / stats.count) * 100).toFixed(1) : '0.0';
      var poolCnt = ds.natDigitPool[it.d];

      return '<button type="button" data-digit-click="' + it.d + '" class="flex flex-col items-center justify-center gap-0.5 rounded-xl border p-2.5 cursor-pointer ' + cls + (isHit ? ' m-ring-hit' : '') + '" title="' + t('digitLabel') + ' ' + it.d + ' (' + poolCnt + '/90)">' +
        '<div class="flex items-center gap-1.5"><span class="font-mono text-xl font-extrabold text-slate-900 dark:text-white">' + it.d + '</span>' + badge + '</div>' +
        '<span class="font-mono text-[10px] text-slate-500 dark:text-slate-400">' + poolCnt + '/90 nr.</span>' +
        '<span class="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-200">' + fmt(it.freq) + '× (' + pct + '%)</span>' +
        '<span class="font-mono text-[10px] text-slate-500">' + gapTxt + '</span></button>';
    }).join('');

    var labels = ['≤4', '5', '6', '7', '8+'];
    var maxB = Math.max.apply(null, stats.digDistinctBuckets) || 1;
    var distHtml = labels.map(function (lb, idx) {
      var val = stats.digDistinctBuckets[idx];
      var pct = stats.count ? ((val / stats.count) * 100).toFixed(1) : '0.0';
      var w = Math.max(2, Math.round((val / maxB) * 100));
      return '<div class="flex items-center gap-2 text-xs font-mono tabular-nums">' +
        '<span class="w-8 font-bold text-slate-700 dark:text-slate-300">' + lb + '</span>' +
        '<div class="flex-1 h-2 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden"><div class="h-full rounded-full bg-sky-500" style="width:' + w + '%"></div></div>' +
        '<span class="w-24 text-right text-slate-600 dark:text-slate-300">' + fmt(val) + ' (' + pct + '%)</span></div>';
    }).join('');

    var sortBtns = [['num', '0–9'], ['freq', t('sortFreq')], ['gap', t('sortGap')]].map(function (p) {
      var act = state.digitSortMode === p[0];
      return '<button type="button" data-dig-sort="' + p[0] + '" class="h-7 px-2.5 rounded-md text-xs font-medium cursor-pointer ' + (act ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400') + '">' + p[1] + '</button>';
    }).join('');
    var hlBtns = [['normal', 'Normal'], ['hot3', t('hlHot3')], ['cold3', t('hlCold3')]].map(function (p) {
      var act = state.digitHighlightMode === p[0];
      return '<button type="button" data-dig-hl="' + p[0] + '" class="h-7 px-2.5 rounded-md text-xs font-medium cursor-pointer ' + (act ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400') + '">' + p[1] + '</button>';
    }).join('');

    return '<section id="sec-digits" class="rounded-2xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#121721] p-4 sm:p-5">' +
      '<div class="mb-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">' +
      '<div><h2 class="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">' + t('digitsTitle') + ' <span class="font-mono text-sm font-normal text-slate-500">(c1/c2)</span></h2>' +
      '<p class="text-xs text-slate-500 dark:text-slate-400">' + t('digitsSub') + '</p></div>' +
      '<div class="flex flex-wrap items-center gap-2">' +
      '<div class="inline-flex items-center p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 gap-0.5">' + sortBtns + '</div>' +
      '<div class="inline-flex items-center p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 gap-0.5">' + hlBtns + '</div>' +
      '</div></div>' +
      '<div class="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2 mb-4">' + grid + '</div>' +
      '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-4">' +
      '<p class="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2.5">' + t('digitsDistTitle') + ' <span class="font-mono">' + stats.digAvgDistinct.toFixed(2) + ' / 10</span></p>' +
      '<div class="space-y-1.5">' + distHtml + '</div></div></section>';
  }

  function layoutNoOverlap(values, minGap) {
    var nodes = values.map(function (v, idx) {
      return { idx: idx, val: v, x: ((v - 1) / 89) * 100, dx: ((v - 1) / 89) * 100 };
    });
    for (var pass = 0; pass < 16; pass++) {
      for (var i = 0; i < nodes.length - 1; i++) {
        var diff = nodes[i + 1].dx - nodes[i].dx;
        if (diff < minGap) {
          var push = (minGap - diff) / 2;
          nodes[i].dx -= push;
          nodes[i + 1].dx += push;
        }
      }
      if (nodes[0].dx < 2) nodes[0].dx = 2;
      if (nodes[nodes.length - 1].dx > 98) nodes[nodes.length - 1].dx = 98;
    }
    return nodes;
  }

  function renderRulerSvg(title, values, isInteger, colorMap) {
    var W = 900, H = 96;
    var nodes = layoutNoOverlap(values, 4.8);
    var midX = ((45.5 - 1) / 89) * W;
    var lines = '';
    var balls = '';
    var labels = '';
    for (var i = 0; i < nodes.length; i++) {
      var nd = nodes[i];
      var tx = (nd.x / 100) * W;
      var bx = (nd.dx / 100) * W;
      var fill = colorMap ? colorMap[i] : '#b91c1c';
      lines += '<line x1="' + bx.toFixed(1) + '" y1="42" x2="' + tx.toFixed(1) + '" y2="72" stroke="#94a3b8" stroke-width="1.2"/>';
      lines += '<circle cx="' + tx.toFixed(1) + '" cy="74" r="3" fill="' + fill + '"/>';
      balls += '<circle cx="' + bx.toFixed(1) + '" cy="28" r="15" fill="' + fill + '"/>';
      labels += '<text x="' + bx.toFixed(1) + '" y="32" text-anchor="middle" fill="#ffffff" font-family="JetBrains Mono, monospace" font-size="' + (isInteger ? '11' : '9.5') + '" font-weight="700">' + (isInteger ? nd.val : nd.val.toFixed(1)) + '</text>';
    }
    return '<div><p class="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">' + title + '</p>' +
      '<div class="overflow-x-auto table-scroll"><svg viewBox="0 0 ' + W + ' ' + H + '" class="w-full min-w-[560px] h-auto block">' +
      '<rect x="10" y="72" width="' + (W - 20) + '" height="4" rx="2" fill="currentColor" class="text-slate-200 dark:text-slate-800"/>' +
      '<line x1="' + midX.toFixed(1) + '" y1="6" x2="' + midX.toFixed(1) + '" y2="86" stroke="#f59e0b" stroke-width="2" stroke-dasharray="4 3"/>' +
      '<text x="' + midX.toFixed(1) + '" y="94" text-anchor="middle" fill="#d97706" font-family="JetBrains Mono, monospace" font-size="9" font-weight="700">45 | 46</text>' +
      '<text x="10" y="92" fill="#94a3b8" font-family="JetBrains Mono, monospace" font-size="9">1</text>' +
      '<text x="' + (W - 10) + '" y="92" text-anchor="end" fill="#94a3b8" font-family="JetBrains Mono, monospace" font-size="9">90</text>' +
      lines + balls + labels + '</svg></div></div>';
  }

  function renderMargins(stats) {
    var ld = stats.latestDraw;
    var hexMap = { PP: '#1d4ed8', PI: '#047857', IP: '#7c3aed', II: '#dc2626' };
    var latestColors = ld ? ld.n.map(function (v) { return hexMap[getParityClass(v)]; }) : null;
    var leftGap = ld ? (ld.n[0] - 1) : 0;
    var rightGap = ld ? (90 - ld.n[4]) : 0;
    var span = ld ? (ld.n[4] - ld.n[0]) : 0;
    var l2Steps = ld ? [ld.n[1] - ld.n[0], ld.n[2] - ld.n[1], ld.n[3] - ld.n[2], ld.n[4] - ld.n[3]] : [0, 0, 0, 0];
    var lipitePct = stats.l2TotalSteps ? ((stats.l2Lipite / stats.l2TotalSteps) * 100).toFixed(1) : '0.0';

    return '<section id="sec-margins" class="rounded-2xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#121721] p-4 sm:p-5">' +
      '<div class="mb-4"><h2 class="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">' + t('marginsTitle') + '</h2>' +
      '<p class="text-xs text-slate-500 dark:text-slate-400">' + t('marginsSub') + ' <span class="font-mono">' + THEO_B_POS.map(function (x) { return x.toFixed(1); }).join(' · ') + '</span></p></div>' +
      '<div class="space-y-4 mb-4">' +
      renderRulerSvg(t('avgPosTitle') + ' (' + stats.avgPos.map(function (x) { return x.toFixed(1); }).join(' · ') + ')', stats.avgPos, false, ['#475569', '#475569', '#475569', '#475569', '#475569']) +
      (ld ? renderRulerSvg(t('latestDrawTitle') + ' ' + esc(ld.ruota) + ' ' + esc(ld.data) + ' (' + ld.n.join(' · ') + ')', ld.n, true, latestColors) : '') +
      '</div>' +
      '<div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">' +
      '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-3"><p class="text-slate-500">leftGap (B1−1)</p><p class="mt-1 font-mono text-base font-bold text-slate-900 dark:text-white">' + leftGap + '</p><p class="font-mono text-[10px] text-slate-500">' + t('avgWord') + ' ' + stats.avgLeftGap.toFixed(1) + ' · ' + t('theoWord') + ' ' + THEO_LEFT_GAP.toFixed(1) + '</p></div>' +
      '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-3"><p class="text-slate-500">rightGap (90−B5)</p><p class="mt-1 font-mono text-base font-bold text-slate-900 dark:text-white">' + rightGap + '</p><p class="font-mono text-[10px] text-slate-500">' + t('avgWord') + ' ' + stats.avgRightGap.toFixed(1) + ' · ' + t('theoWord') + ' ' + THEO_RIGHT_GAP.toFixed(1) + '</p></div>' +
      '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-3"><p class="text-slate-500">' + t('spanTitle') + '</p><p class="mt-1 font-mono text-base font-bold text-red-700 dark:text-red-400">' + span + ' <span class="text-[10px] font-normal text-slate-500">/ 89</span></p><p class="font-mono text-[10px] text-slate-500">' + t('avgWord') + ' ' + stats.avgSpan.toFixed(1) + ' · ' + t('theoWord') + ' ' + THEO_SPAN.toFixed(1) + '</p></div>' +
      '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-3"><p class="text-slate-500">' + t('adjStepsTitle') + '</p><p class="mt-1 font-mono text-sm font-bold text-slate-900 dark:text-white">' + l2Steps.join(' · ') + '</p></div>' +
      '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-3"><p class="text-slate-500">' + t('consecRateTitle') + '</p><p class="mt-1 font-mono text-base font-bold text-sky-700 dark:text-sky-400">' + lipitePct + '%</p></div>' +
      '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-3"><p class="text-slate-500">Gap |ΔN| min / max</p><p class="mt-1 font-mono text-base font-bold text-slate-900 dark:text-white">' + stats.l2Min + ' / ' + stats.l2Max + '</p><p class="font-mono text-[10px] text-slate-500">' + t('theoMaxWord') + ' ' + L2_THEO_MAX + '</p></div>' +
      '</div></section>';
  }

  function renderDistBarRows(items, maxVal, totalVal, barColor) {
    return items.map(function (it) {
      var pct = totalVal ? ((it.val / totalVal) * 100).toFixed(1) : '0.0';
      var w = maxVal ? Math.max(2, Math.round((it.val / maxVal) * 100)) : 2;
      return '<div class="flex items-center gap-2.5 text-xs font-mono tabular-nums">' +
        '<span class="w-24 text-slate-700 dark:text-slate-300 truncate font-semibold">' + it.label + '</span>' +
        '<div class="flex-1 h-2 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden"><div class="h-full rounded-full ' + (it.cls || barColor || 'bg-red-700') + '" style="width:' + w + '%"></div></div>' +
        '<span class="w-28 text-right text-slate-600 dark:text-slate-300">' + fmt(it.val) + ' (' + pct + '%)</span></div>';
    }).join('');
  }

  function renderPatterns(ds, stats) {
    var collapsed = !!state.collapsedSections.patterns;

    var parityPairs = [];
    for (var p = 0; p <= 5; p++) parityPairs.push({ label: p + 'P / ' + (5 - p) + 'I', val: stats.evenDist[p] });
    var halfPairs = [];
    for (var h = 0; h <= 5; h++) halfPairs.push({ label: h + ' / ' + (5 - h), val: stats.lowHalfDist[h] });
    var colorDist = [];
    for (var c = 1; c <= 4; c++) colorDist.push({ label: c + ' / 4 ' + t('colorsWord'), val: stats.distinctColorBuckets[c] });

    var matrixRows = PARITY_ORDER.map(function (cls) {
      var cells = '';
      for (var k = 0; k <= 5; k++) {
        var val = stats.parityMatrix[cls][k];
        var pct = stats.count ? ((val / stats.count) * 100).toFixed(1) : '0.0';
        cells += '<td class="px-2 py-2 border-l border-slate-200/60 dark:border-slate-800">' + pct + '%</td>';
      }
      return '<tr class="border-t border-slate-200/70 dark:border-slate-800"><td class="px-3 py-2 text-left font-bold"><span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm ' + PARITY_META[cls].ballClass + '"></span>' + cls + '</span></td>' + cells + '<td class="px-2 py-2 font-bold border-l border-slate-200/60 dark:border-slate-800">100%</td></tr>';
    }).join('');

    var topSigs = stats.exactSigs.slice(0, 12).map(function (s) {
      return '<div class="flex items-center justify-between gap-2 rounded-lg border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-[#121721] px-2.5 py-1.5 text-xs font-mono">' +
        '<span class="font-bold text-slate-800 dark:text-slate-100">' + s.sig + '</span>' +
        '<span class="text-slate-500">' + fmt(s.count) + ' (' + s.pct.toFixed(1) + '%)</span></div>';
    }).join('');

    var l2Labels = ['1–5', '6–10', '11–20', '21–35', '36–86'];
    var l2Items = l2Labels.map(function (lb, i) { return { label: lb, val: stats.l2Buckets[i], cls: 'bg-sky-500' }; });
    var dpItems = [];
    for (var dpc = 0; dpc <= 5; dpc++) {
      dpItems.push({ label: dpc + ' dp / ' + (5 - dpc) + ' di', val: stats.dpDrawDist[dpc], cls: 'bg-emerald-500' });
    }
    var vnLabels = ['15–150', '151–200', '201–250', '251–300', '301–440'];
    var vnItems = vnLabels.map(function (lb, i) { return { label: lb, val: stats.vnBuckets[i], cls: 'bg-amber-500' }; });
    var l1GroupItems = [
      { label: '0–2 (' + ds.l1GroupPool[0] + '/90)', val: stats.l1GroupBuckets[0], cls: 'bg-emerald-500' },
      { label: '3–5 (' + ds.l1GroupPool[1] + '/90)', val: stats.l1GroupBuckets[1], cls: 'bg-amber-500' },
      { label: '6–9 (' + ds.l1GroupPool[2] + '/90)', val: stats.l1GroupBuckets[2], cls: 'bg-rose-500' },
    ];
    var l4Items = stats.digItems.map(function (d) { return { label: t('digitLabel') + ' ' + d.d + ' (' + ds.natDigitPool[d.d] + ')', val: d.freq, cls: 'bg-violet-500' }; });

    return '<section id="sec-patterns" class="rounded-2xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#121721] p-4 sm:p-5">' +
      '<div class="flex items-center justify-between gap-3">' +
      '<div><h2 class="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">' + t('patternsTitle') + '</h2>' +
      '<p class="text-xs text-slate-500 dark:text-slate-400">' + t('patternsSub') + '</p></div>' +
      '<button type="button" data-collapse="patterns" class="h-8 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#161c28] text-xs font-semibold cursor-pointer whitespace-nowrap">' + (collapsed ? t('showBtn') : t('hideBtn')) + '</button></div>' +
      (collapsed ? '' :
        '<div class="mt-4 space-y-4">' +
        '<div class="grid grid-cols-1 lg:grid-cols-3 gap-4">' +
        '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-4"><h3 class="text-xs font-bold mb-3">' + t('parityPI') + '</h3><div class="space-y-1.5">' + renderDistBarRows(parityPairs, Math.max.apply(null, Array.from(stats.evenDist)), stats.count, 'bg-blue-600') + '</div></div>' +
        '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-4"><h3 class="text-xs font-bold mb-3">' + t('halvesCard') + '</h3><div class="space-y-1.5">' + renderDistBarRows(halfPairs, Math.max.apply(null, Array.from(stats.lowHalfDist)), stats.count, 'bg-amber-500') + '</div></div>' +
        '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-4"><h3 class="text-xs font-bold mb-3">' + t('distinctColors') + '</h3><div class="space-y-1.5">' + renderDistBarRows(colorDist, Math.max.apply(null, Array.from(stats.distinctColorBuckets)), stats.count, 'bg-emerald-600') + '</div></div></div>' +

        '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-4">' +
        '<h3 class="text-xs font-bold mb-3">' + t('parityMatrixTitle') + '</h3>' +
        '<div class="overflow-x-auto table-scroll"><table class="w-full text-xs text-center font-mono tabular-nums min-w-[420px]">' +
        '<thead><tr class="text-slate-500"><th class="px-3 py-1.5 text-left">' + t('classCol') + '</th><th>0×</th><th>1×</th><th>2×</th><th>3×</th><th>4×</th><th>5×</th><th>Total</th></tr></thead>' +
        '<tbody>' + matrixRows + '</tbody></table></div></div>' +

        '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-4">' +
        '<h3 class="text-xs font-bold mb-2.5">' + t('exactCombosTitle') + ' (Top 12 ' + t('ofWord') + ' ' + stats.exactSigs.length + ')</h3>' +
        '<div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">' + topSigs + '</div></div>' +

        '<div class="grid grid-cols-1 lg:grid-cols-2 gap-4">' +
        '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-4"><h3 class="text-xs font-bold mb-1">' + t('vnTitle') + '</h3><p class="text-[11px] text-slate-500 mb-2.5 font-mono">' + t('avgWord') + ': <strong>' + stats.vnAvg.toFixed(1) + '</strong> · ' + t('theoWord') + ' ' + THEO_VN_AVG.toFixed(1) + ' · ' + stats.vnMin + '–' + stats.vnMax + '</p><div class="space-y-1.5">' + renderDistBarRows(vnItems, Math.max.apply(null, stats.vnBuckets), stats.count, 'bg-amber-500') + '</div></div>' +
        '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-4"><h3 class="text-xs font-bold mb-1">' + t('dpTitle') + '</h3><p class="text-[11px] text-slate-500 mb-2.5 font-mono">' + t('dpAvgLabel') + ' <strong>' + stats.dpAvgPerDraw.toFixed(2) + '</strong> · Σc ' + t('avgWord') + ': <strong>' + stats.vcAvg.toFixed(1) + '</strong> (' + stats.vcMin + '–' + stats.vcMax + ')</p><div class="space-y-1.5">' + renderDistBarRows(dpItems, Math.max.apply(null, Array.from(stats.dpDrawDist)), stats.count, 'bg-emerald-500') + '</div></div></div>' +

        '<div class="grid grid-cols-1 lg:grid-cols-3 gap-4">' +
        '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-4"><h3 class="text-xs font-bold mb-3">' + t('l2StepsTitle') + '</h3><div class="space-y-1.5">' + renderDistBarRows(l2Items, Math.max.apply(null, stats.l2Buckets), stats.l2TotalSteps, 'bg-sky-500') + '</div></div>' +
        '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-4"><h3 class="text-xs font-bold mb-3">' + t('l1GroupsTitle') + '</h3><div class="space-y-1.5">' + renderDistBarRows(l1GroupItems, Math.max.apply(null, stats.l1GroupBuckets), stats.totalBalls) + '</div></div>' +
        '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-4"><h3 class="text-xs font-bold mb-3">' + t('l4DigitsTitle') + '</h3><div class="space-y-1.5">' + renderDistBarRows(l4Items, stats.count, stats.count, 'bg-violet-500') + '</div></div></div>' +
        '</div>') +
      '</section>';
  }

  function renderParityAndL1(ds, stats, genSet, hitSet, filterSet) {
    var collapsed = !!state.collapsedSections.parityL1;

    var parityCards = PARITY_ORDER.map(function (cls) {
      var meta = PARITY_META[cls];
      var occ = stats.parityOcc[cls];
      var pctVal = stats.totalBalls ? (occ / stats.totalBalls) * 100 : 0;
      var pct = pctVal.toFixed(1);
      var theoNum = PARITY_THEO[cls];
      var theoVal = (theoNum / 90) * 100;
      var theoPct = theoVal.toFixed(1);
      var delta = pctVal - theoVal;
      var deltaTxt = (delta >= 0 ? '+' : '') + delta.toFixed(1) + ' pp';
      var deltaCls = Math.abs(delta) < 0.3 ? 'text-slate-500' : (delta > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400');
      var gap = stats.parityGap[cls];
      var gapTxt = gap === 0 && stats.count > 0 ? '<span class="text-emerald-600 dark:text-emerald-400 font-semibold">' + t('nowBadge') + '</span>' : '−' + gap;
      var barW = Math.min(100, Math.round((pctVal / 40) * 100));
      var tickLeft = Math.min(100, Math.round((theoVal / 40) * 100));
      var classBalls = (ds.numeriByParity[cls] || []).map(function (n) {
        var r = getBallRingClass(n, stats.latestSet, genSet, hitSet, filterSet);
        return '<button type="button" data-ball="' + n + '" class="m-ball-btn inline-flex items-center justify-center w-8 h-8 rounded-full font-mono text-xs font-bold tabular-nums ' + meta.ballClass + ' ' + r + ' cursor-pointer" title="' + n + ' · ' + cls + '">' + n + '</button>';
      }).join('');
      return '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-4">' +
        '<div class="flex items-center justify-between gap-2 mb-2">' +
        '<span class="inline-flex items-center gap-2 font-mono text-sm font-bold"><span class="w-3 h-3 rounded-[3px] ' + meta.ballClass + '"></span>' + cls + ' · ' + (lang === 'ro' ? ({ Blu: 'Albastru', Verde: 'Verde', Viola: 'Violet', Rosso: 'Roșu' }[meta.colorName] || meta.colorName) : meta.colorName) + '</span>' +
        '<span class="font-mono text-xs text-slate-500">Gap ' + gapTxt + '</span></div>' +
        '<div class="flex items-baseline justify-between font-mono tabular-nums">' +
        '<span class="text-xl font-bold text-slate-900 dark:text-white">' + pct + '%</span>' +
        '<span class="text-xs font-semibold ' + deltaCls + '">' + deltaTxt + '</span></div>' +
        '<p class="mt-0.5 font-mono text-[11px] text-slate-500">' + fmt(occ) + '× · ' + t('theoLabel') + ' ' + theoNum + '/90 (' + theoPct + '%)' + (cls === 'IP' ? ' · 90=IP' : '') + '</p>' +
        '<div class="relative mt-2 h-2 rounded-full bg-slate-200/80 dark:bg-slate-800">' +
        '<div class="h-full rounded-full ' + meta.ballClass + '" style="width:' + barW + '%"></div>' +
        '<span class="absolute -top-0.5 bottom-[-2px] w-0.5 bg-slate-700 dark:bg-slate-200" style="left:' + tickLeft + '%" title="' + t('theoLabel') + ' ' + theoPct + '%"></span></div>' +
        '<div class="mt-3.5 pt-3 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap gap-1.5">' + classBalls + '</div></div>';
    }).join('');

    var distRows = '';
    for (var d = 0; d <= 9; d++) {
      var occ = stats.distOcc[d];
      var pctVal = stats.totalBalls ? (occ / stats.totalBalls) * 100 : 0;
      var pct = pctVal.toFixed(1);
      var cnt = ds.numeriByDist[d].length;
      var theoVal = (cnt / 90) * 100;
      var theoPct = theoVal.toFixed(1);
      var delta = pctVal - theoVal;
      var deltaTxt = (delta >= 0 ? '+' : '') + delta.toFixed(1) + ' pp';
      var deltaCls = Math.abs(delta) < 0.3 ? 'text-slate-500' : (delta > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400');
      var gap = stats.distGap[d];
      var gapTxt = gap === 0 && stats.count > 0 ? '<span class="text-emerald-600 dark:text-emerald-400 font-semibold">' + t('nowBadge') + '</span>' : '−' + gap;
      var scaleMax = 25;
      var w = Math.min(100, Math.max(2, Math.round((pctVal / scaleMax) * 100)));
      var tickLeft = Math.min(100, Math.round((theoVal / scaleMax) * 100));
      var distBalls = (ds.numeriByDist[d] || []).map(function (n) {
        var r = getBallRingClass(n, stats.latestSet, genSet, hitSet, filterSet);
        return '<button type="button" data-ball="' + n + '" class="m-ball-btn inline-flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-full font-mono text-xs font-bold tabular-nums ' + ballCls(n) + ' ' + r + ' cursor-pointer" title="' + n + ' · d=' + d + '">' + n + '</button>';
      }).join('');
      distRows += '<div class="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] px-3.5 py-2.5">' +
        '<div class="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">' +
        '<span class="font-bold text-sky-700 dark:text-sky-400">d = ' + d + ' <span class="font-normal text-slate-500">(' + cnt + '/90 · ' + t('theoWord') + ' ' + theoPct + '%)</span></span>' +
        '<span><strong>' + pct + '%</strong> <span class="' + deltaCls + '">(' + deltaTxt + ')</span> · ' + fmt(occ) + '× · Gap ' + gapTxt + '</span></div>' +
        '<div class="mt-2 flex flex-wrap gap-1.5">' + distBalls + '</div>' +
        '<div class="relative mt-2 h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-800">' +
        '<div class="h-full rounded-full bg-sky-500" style="width:' + w + '%"></div>' +
        '<span class="absolute -top-0.5 bottom-[-2px] w-0.5 bg-slate-700 dark:bg-slate-200" style="left:' + tickLeft + '%" title="' + t('theoLabel') + ' ' + theoPct + '%"></span></div></div>';
    }

    return '<section id="sec-parity-l1" class="rounded-2xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#121721] p-4 sm:p-5">' +
      '<div class="flex items-center justify-between gap-3">' +
      '<div><h2 class="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">' + t('parityL1Title') + '</h2>' +
      '<p class="text-xs text-slate-500 dark:text-slate-400">' + t('parityL1Sub') + '</p></div>' +
      '<button type="button" data-collapse="parityL1" class="h-8 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#161c28] text-xs font-semibold cursor-pointer whitespace-nowrap">' + (collapsed ? t('showBtn') : t('hideBtn')) + '</button></div>' +
      (collapsed ? '' :
        '<div class="mt-4 space-y-5">' +
        '<div class="grid grid-cols-1 lg:grid-cols-2 gap-3.5">' + parityCards + '</div>' +
        '<div id="sec-l1" class="space-y-2.5"><h3 class="text-sm font-bold text-slate-900 dark:text-white">' + t('l1DistTitle') + '</h3>' + distRows + '</div>' +
        '</div>') +
      '</section>';
  }

  function syncToolbar(ds, sliceInfo) {
    var sel = document.getElementById('m-ruota-select');
    if (sel && sel.options.length === 0) {
      ds.selectableRuote.forEach(function (r) {
        var opt = document.createElement('option');
        opt.value = r.ruota;
        opt.textContent = r.nome;
        sel.appendChild(opt);
      });
    }
    if (sel) sel.value = state.ruota;

    document.querySelectorAll('.m-win-btn').forEach(function (b) {
      var act = b.dataset.win === state.windowSize;
      b.className = 'm-win-btn h-7 px-2.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ' + (act ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400');
    });

    var hasF = hasActiveFilters();
    document.querySelectorAll('.m-scope-btn').forEach(function (b) {
      var act = b.dataset.scope === state.filterScope;
      var disabled = b.dataset.scope === 'filtered' && !hasF;
      b.disabled = disabled;
      b.className = 'm-scope-btn h-7 px-2.5 rounded-md text-xs font-medium whitespace-nowrap ' +
        (disabled ? 'text-slate-400/70 dark:text-slate-600 cursor-not-allowed' : (act ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm cursor-pointer' : 'text-slate-600 dark:text-slate-400 cursor-pointer'));
    });

    document.querySelectorAll('.m-int-btn').forEach(function (b) {
      var act = b.dataset.interact === state.interactionMode;
      b.className = 'm-int-btn h-7 px-2.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ' + (act ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400');
    });

    var dateInput = document.getElementById('m-cutoff-date');
    if (dateInput && sliceInfo.cutoffDraw) {
      dateInput.value = sliceInfo.cutoffDraw.data;
      dateInput.min = sliceInfo.baseList[0] ? sliceInfo.baseList[0].data : '';
      dateInput.max = sliceInfo.baseList[sliceInfo.baseList.length - 1] ? sliceInfo.baseList[sliceInfo.baseList.length - 1].data : '';
    }

    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var k = el.dataset.i18n;
      var dict = I18N[lang] || I18N.it;
      if (dict[k] !== undefined || I18N.it[k] !== undefined) {
        el.textContent = t(k);
      }
    });
    var prevBtn = document.getElementById('m-cutoff-prev');
    if (prevBtn) prevBtn.title = t('cutoffPrevTitle');
    if (dateInput) dateInput.title = t('cutoffDateTitle');

    var ruotaSel = document.getElementById('m-ruota-select');
    if (ruotaSel) {
      var allOpt = ruotaSel.querySelector('option[value="ALL"]');
      if (allOpt) allOpt.textContent = lang === 'ro' ? 'Arhiva Completă' : 'Archivio Completo';
    }

    var clearBtn = document.getElementById('m-clear-filters-btn');
    if (clearBtn) clearBtn.classList.toggle('hidden', !hasF);

    var rInfo = ds.selectableRuote.find(function (r) { return r.ruota === state.ruota; });
    var rLabel = state.ruota === 'ALL' ? (lang === 'ro' ? 'Arhiva Completă' : 'Archivio Completo') : (rInfo ? rInfo.nome : state.ruota);

    var titleWheel = document.getElementById('m-active-ruota-name');
    if (titleWheel) titleWheel.textContent = rLabel;

    document.querySelectorAll('.m-ruota-chip').forEach(function (chip) {
      var act = chip.dataset.ruotaChip === state.ruota;
      chip.className = 'm-ruota-chip px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border cursor-pointer ' +
        (act
          ? 'border-red-700 dark:border-red-500 bg-red-700 dark:bg-red-600 text-white'
          : 'border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#121721] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800');
      if (chip.dataset.ruotaChip === 'ALL') {
        chip.textContent = lang === 'ro' ? 'Arhiva Completă' : 'Archivio Completo';
      }
    });

    var sub = document.getElementById('matrice-subtitle');
    if (sub) {
      sub.textContent = rLabel + ' · ' + fmt(sliceInfo.windowDraws.length) + ' ' + t('subtitleDraws') + (sliceInfo.useFilter ? t('subtitleFiltered') : '') + ' · ' + t('subtitleDesc');
    }
  }

  function setupScrollSpy() {
    if (scrollObserver) scrollObserver.disconnect();
    if (!('IntersectionObserver' in window)) return;
    var links = document.querySelectorAll('.m-jump-link');
    var linkMap = {};
    links.forEach(function (l) { linkMap[l.dataset.jump] = l; });

    scrollObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        links.forEach(function (l) { l.classList.remove('m-jump-active'); });
        var target = linkMap[entry.target.id];
        if (target) target.classList.add('m-jump-active');
      });
    }, { rootMargin: '-180px 0px -60% 0px', threshold: 0.01 });

    Object.keys(linkMap).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) scrollObserver.observe(el);
    });
  }

  function render() {
    var root = document.getElementById('matrice-root');
    if (!root || !dataset) return;
    var sliceInfo = getFilteredAndWindowed(dataset);
    var stats = computeStats(dataset, sliceInfo);
    lastRenderedStats = stats;
    syncToolbar(dataset, sliceInfo);

    var genSet = new Set(state.selectedForGen);
    var filterSet = new Set(state.activeBallFilters);
    var hitSet = (state.revealTarget && sliceInfo.nextDraw) ? new Set(sliceInfo.nextDraw.n) : new Set();

    if (stats.count === 0) {
      root.innerHTML =
        renderActiveFiltersBar() +
        renderVerificaSelection() +
        '<div class="rounded-2xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#121721] p-10 text-center space-y-3">' +
        '<p class="text-base font-bold text-slate-900 dark:text-white">' + t('emptyTitle') + '</p>' +
        '<p class="text-xs text-slate-500 dark:text-slate-400">' + t('emptySub') + '</p>' +
        '<button type="button" id="m-empty-reset-filters" class="h-9 px-4 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer">' + t('resetFilters') + '</button></div>';
      return;
    }

    root.innerHTML =
      renderActiveFiltersBar() +
      renderVerificaSelection() +
      renderCutoffCard(sliceInfo, stats) +
      renderMainMatrix(stats, genSet, hitSet, filterSet) +
      renderHalvesAndML(stats, genSet, hitSet, filterSet) +
      renderVA(stats, genSet, hitSet, filterSet) +
      renderDigitsL4(dataset, stats, sliceInfo) +
      renderMargins(stats) +
      renderPatterns(dataset, stats) +
      renderParityAndL1(dataset, stats, genSet, hitSet, filterSet);

    setupScrollSpy();
  }

  function toggleInArray(arr, val) {
    var idx = arr.indexOf(val);
    if (idx === -1) arr.push(val);
    else arr.splice(idx, 1);
  }

  function selectRuota(code) {
    if (!code || code === state.ruota) return;
    state.ruota = code;
    state.revealTarget = false;
    try {
      var u = new URL(window.location.href);
      u.searchParams.set('ruota', code);
      window.history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch {}
    if (code !== 'ALL') {
      if (window.LottoApp && typeof window.LottoApp.setActiveSessionRuota === 'function') {
        window.LottoApp.setActiveSessionRuota(code);
      } else {
        var suffix = location.protocol === 'https:' ? '; SameSite=None; Secure' : '; SameSite=Lax';
        document.cookie = 'lotto_ruota=' + encodeURIComponent(code) + '; path=/; max-age=' + (60 * 60 * 24 * 365) + suffix;
        document.cookie = 'lotto_ruota_temp=1; path=/' + suffix;
      }
    }
    render();
  }

  function bindEvents() {
    document.getElementById('m-ruota-select')?.addEventListener('change', function (e) {
      selectRuota(e.target.value);
    });
    document.querySelectorAll('.m-ruota-chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        selectRuota(chip.dataset.ruotaChip);
      });
    });
    document.querySelectorAll('.m-win-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        state.windowSize = b.dataset.win;
        saveState();
        render();
      });
    });
    document.querySelectorAll('.m-scope-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.disabled) return;
        state.filterScope = b.dataset.scope;
        render();
      });
    });
    document.querySelectorAll('.m-int-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        state.interactionMode = b.dataset.interact;
        saveState();
        render();
      });
    });
    window.addEventListener('lotto:langchange', function (ev) {
      var next = ev && ev.detail && ev.detail.lang === 'ro' ? 'ro' : 'it';
      if (lang === next) return;
      lang = next;
      if (dataset) render();
    });
    document.getElementById('m-cutoff-date')?.addEventListener('change', function (e) {
      state.cutoffDate = e.target.value || '';
      state.revealTarget = false;
      render();
    });
    document.getElementById('m-cutoff-prev')?.addEventListener('click', function () {
      if (!dataset) return;
      var info = getFilteredAndWindowed(dataset);
      if (info.cutoffIdx > 0) {
        state.cutoffDate = info.baseList[info.cutoffIdx - 1].data;
        state.revealTarget = false;
        render();
      }
    });
    document.getElementById('m-cutoff-reset')?.addEventListener('click', function () {
      state.cutoffDate = '';
      state.revealTarget = false;
      render();
    });
    document.getElementById('m-select-now-btn')?.addEventListener('click', function () {
      if (!dataset) return;
      var info = getFilteredAndWindowed(dataset);
      var stats = computeStats(dataset, info);
      if (!stats.latestDraw) return;
      var nowNums = stats.latestDraw.n;
      var allSelected = nowNums.every(function (n) { return state.selectedForGen.indexOf(n) !== -1; });
      if (allSelected) {
        state.selectedForGen = state.selectedForGen.filter(function (n) { return nowNums.indexOf(n) === -1; });
      } else {
        nowNums.forEach(function (n) {
          if (state.selectedForGen.indexOf(n) === -1) state.selectedForGen.push(n);
        });
      }
      saveState();
      render();
    });
    document.getElementById('m-clear-filters-btn')?.addEventListener('click', function () {
      state.activeBallFilters = [];
      state.digitModes = {};
      state.filterScope = 'all';
      saveState();
      render();
    });

    // Auto-expand collapsed target section when clicking jump link
    document.querySelectorAll('.m-jump-link').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var id = a.dataset.jump;
        if (id === 'sec-l1' && state.collapsedSections.parityL1) {
          e.preventDefault();
          state.collapsedSections.parityL1 = false;
          saveState();
          render();
          document.getElementById('sec-l1')?.scrollIntoView({ behavior: 'smooth' });
        } else if (id === 'sec-patterns' && state.collapsedSections.patterns) {
          e.preventDefault();
          state.collapsedSections.patterns = false;
          saveState();
          render();
          document.getElementById('sec-patterns')?.scrollIntoView({ behavior: 'smooth' });
        }
      });
    });

    // Delegated clicks inside #matrice-root
    document.getElementById('matrice-root')?.addEventListener('click', function (e) {
      var target = e.target.closest('button');
      if (!target) return;

      if (target.id === 'm-empty-reset-filters') {
        state.activeBallFilters = [];
        state.digitModes = {};
        state.filterScope = 'all';
        saveState();
        render();
        return;
      }
      if (target.dataset.removeBallFilter) {
        var rn = parseInt(target.dataset.removeBallFilter, 10);
        state.activeBallFilters = state.activeBallFilters.filter(function (x) { return x !== rn; });
        if (!hasActiveFilters()) state.filterScope = 'all';
        render();
        return;
      }
      if (target.dataset.removeDigitFilter !== undefined) {
        delete state.digitModes[String(target.dataset.removeDigitFilter)];
        if (!hasActiveFilters()) state.filterScope = 'all';
        saveState();
        render();
        return;
      }
      if (target.dataset.ball) {
        var n = parseInt(target.dataset.ball, 10);
        if (!Number.isInteger(n) || n < 1 || n > 90) return;
        if (state.interactionMode === 'gen') {
          toggleInArray(state.selectedForGen, n);
          saveState();
        } else {
          toggleInArray(state.activeBallFilters, n);
          if (state.activeBallFilters.length > 0) state.filterScope = 'filtered';
          else if (!hasActiveFilters()) state.filterScope = 'all';
        }
        render();
        return;
      }
      if (target.dataset.mainSort) {
        state.mainSortMode = target.dataset.mainSort;
        saveState();
        render();
        return;
      }
      if (target.dataset.mainHl) {
        state.highlightMode = target.dataset.mainHl;
        saveState();
        render();
        return;
      }
      if (target.dataset.hpMode) {
        state.halfOrParityMode = target.dataset.hpMode;
        saveState();
        render();
        return;
      }
      if (target.dataset.digSort) {
        state.digitSortMode = target.dataset.digSort;
        saveState();
        render();
        return;
      }
      if (target.dataset.digHl) {
        state.digitHighlightMode = target.dataset.digHl;
        saveState();
        render();
        return;
      }
      if (target.dataset.digitClick !== undefined) {
        var dKey = String(target.dataset.digitClick);
        var cur = state.digitModes[dKey];
        if (!cur) state.digitModes[dKey] = 'req';
        else if (cur === 'req') state.digitModes[dKey] = 'exc';
        else delete state.digitModes[dKey];
        if (hasActiveFilters()) state.filterScope = 'filtered';
        else state.filterScope = 'all';
        saveState();
        render();
        return;
      }
      if (target.dataset.collapse) {
        var sec = target.dataset.collapse;
        state.collapsedSections[sec] = !state.collapsedSections[sec];
        saveState();
        render();
        return;
      }
      if (target.id === 'm-toggle-reveal') {
        state.revealTarget = !state.revealTarget;
        render();
        return;
      }
      if (target.id === 'm-clear-gen') {
        state.selectedForGen = [];
        saveState();
        render();
        return;
      }
      if (target.id === 'm-copy-gen') {
        var txt = state.selectedForGen.slice().sort(function (a, b) { return a - b; }).join(', ');
        if (navigator.clipboard && txt) {
          navigator.clipboard.writeText(txt).then(function () {
            target.textContent = t('copied');
            setTimeout(function () { target.textContent = t('copy'); }, 1200);
          }).catch(function () {});
        }
        return;
      }
      if (target.id === 'm-save-gen') {
        var list = state.selectedForGen.slice().sort(function (a, b) { return a - b; });
        if (!list.length) return;
        if (!window.LottoApp || !window.LottoApp.getState || !window.LottoApp.getState().user) {
          target.textContent = t('loginToSave');
          setTimeout(function () { target.textContent = t('saveVerifica'); }, 1600);
          return;
        }
        target.disabled = true;
        target.textContent = t('saving');
        window.LottoApp.saveCheck(state.ruota, list.join(', '), list, 1, Math.min(5, list.length), 0)
          .then(function () {
            target.textContent = t('savedOk');
            setTimeout(function () { target.textContent = t('saveVerifica'); target.disabled = false; }, 1400);
          })
          .catch(function () {
            target.textContent = t('loginToSave');
            setTimeout(function () { target.textContent = t('saveVerifica'); target.disabled = false; }, 1600);
          });
        return;
      }
      if (target.id === 'm-export-csv' && lastRenderedStats) {
        function cell(v) {
          var s = v == null ? '' : String(v);
          if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
          return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
        }
        var items = lastRenderedStats.numItems.slice();
        if (state.mainSortMode === 'freq') items.sort(function (a, b) { return b.freq - a.freq || a.gap - b.gap || a.n - b.n; });
        else if (state.mainSortMode === 'gap') items.sort(function (a, b) { return b.gap - a.gap || a.freq - b.freq || a.n - b.n; });
        var lines = ['Numero,ClasseParita,Frequenza,Gap,VA'];
        for (var i = 0; i < items.length; i++) {
          var it = items[i];
          lines.push([it.n, getParityClass(it.n), it.freq, it.never ? '' : it.gap, vaOf(it.n)].map(cell).join(','));
        }
        var blob = new Blob(['\uFEFF' + lines.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8;' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'matrice_1_90_' + state.ruota + '_' + state.windowSize + '.csv';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      }
    });
  }

  async function init() {
    var root = document.getElementById('matrice-root');
    if (!root) return;
    bindEvents();
    try {
      await loadDataset();
      render();
    } catch {
      root.innerHTML =
        '<div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121721] p-8 text-center">' +
        '<p class="text-sm font-semibold text-slate-900 dark:text-white">' + t('errTitle') + '</p>' +
        '<p class="mt-1 text-xs text-slate-500">' + t('errSub') + '</p></div>';
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
