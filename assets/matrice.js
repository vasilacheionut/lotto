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
  var PARITY_THEO = { PP: 24, PI: 25, IP: 21, II: 20 }; // 90 = IP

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

  var state = loadState();
  var dataset = null;
  var statsMemo = new Map();
  var scrollObserver = null;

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
    var parityByNum = new Array(91);
    var numeriByDist = [[], [], [], [], [], [], [], [], [], []];
    var numeriByParity = { PP: [], PI: [], IP: [], II: [] };

    for (var i = 0; i < numeri.length; i++) {
      var nr = numeri[i].nr;
      distByNum[nr] = numeri[i].distanza;
      numeriByDist[numeri[i].distanza].push(nr);
      var p = getParityClass(nr);
      parityByNum[nr] = p;
      numeriByParity[p].push(nr);
    }

    var draws = new Array(storico.length);
    var byRuota = {};
    for (var r = 0; r < ruote.length; r++) byRuota[ruote[r].ruota] = [];

    for (var i = 0; i < storico.length; i++) {
      var row = storico[i];
      var s = sort5(row[3], row[4], row[5], row[6], row[7]);
      var rec = {
        id: i + 1,
        data: row[1],
        ruota: row[2],
        n: s,
        dm: naturalDigitsMask(s),
      };
      draws[i] = rec;
      if (byRuota[rec.ruota]) byRuota[rec.ruota].push(rec);
    }

    dataset = {
      ruote: ruote,
      selectableRuote: ruote.concat([{ id: 12, ruota: 'ALL', nome: 'Archivio completo' }]),
      draws: draws,
      byRuota: byRuota,
      distByNum: distByNum,
      parityByNum: parityByNum,
      numeriByDist: numeriByDist,
      numeriByParity: numeriByParity,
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
    var l3Buckets = [0, 0, 0]; // 0-2 Mici, 3-5 Medii, 6-9 Mari
    var l3Sum = 0;

    var l2Buckets = [0, 0, 0, 0, 0]; // 1-5, 6-10, 11-20, 21-35, 36+
    var l2TotalSteps = 0;
    var l2Lipite = 0;
    var l2Min = Infinity, l2Max = 0;
    var posSums = [0, 0, 0, 0, 0];

    for (var i = 0; i < count; i++) {
      var dr = draws[i];
      var ns = dr.n;
      var pDraw = { PP: 0, PI: 0, IP: 0, II: 0 };
      var vaMask = 0;
      var evenCount = 0;
      var lowCount = 0;

      for (var j = 0; j < 5; j++) {
        var v = ns[j];
        numFreq[v]++;
        numLast[v] = i;
        posSums[j] += v;

        if ((v & 1) === 0) evenCount++;
        if (v <= 45) lowCount++;

        var va = vaOf(v);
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
        l3Sum += dist;
        if (dist <= 2) l3Buckets[0]++;
        else if (dist <= 5) l3Buckets[1]++;
        else l3Buckets[2]++;
      }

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
      l3Buckets: l3Buckets,
      l3AvgPerDraw: count ? (l3Sum / count) : 0,
      l2Buckets: l2Buckets,
      l2TotalSteps: l2TotalSteps,
      l2Lipite: l2Lipite,
      l2Min: l2Min === Infinity ? 0 : l2Min,
      l2Max: l2Max,
      avgPos: avgPos,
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
      ? '<span class="px-1 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold">Acum</span>'
      : (item.never ? '<span class="text-slate-400">–</span>' : '<span class="text-slate-500 dark:text-slate-400">−' + item.gap + '</span>');
    var cellBg = isHit ? 'm-cell-hit' : (extraCellCls || 'bg-slate-50/70 dark:bg-[#161c28] border-slate-200/80 dark:border-slate-800');
    return '<button type="button" data-ball="' + n + '" class="m-ball-btn flex flex-col items-center justify-center gap-1 rounded-xl border p-2 transition hover:border-red-500/70 cursor-pointer ' + cellBg + '" title="' + (n < 10 ? '0' + n : n) + ' · ' + PARITY_META[getParityClass(n)].label + ' · ' + item.freq + '× · ' + (item.gap === 0 && !item.never ? 'Acum' : 'gap ' + item.gap) + '">' +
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
      '<div><h2 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white">Extragerea următoare reală</h2>' +
      '<p class="text-xs text-slate-600 dark:text-slate-400">După cutoff <span class="font-mono font-semibold">' + esc(sliceInfo.cutoffDraw ? sliceInfo.cutoffDraw.data : '') + '</span> · simulare descriptivă</p></div>' +
      '<button type="button" id="m-toggle-reveal" class="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap">' +
      (revealed ? 'Ascunde comparația' : 'Arată & Compară') + '</button></div>' +
      (revealed
        ? '<div class="mt-4 pt-4 border-t border-emerald-500/25 space-y-4">' +
          '<div class="flex flex-wrap items-center gap-3"><span class="font-mono text-xs font-semibold text-slate-700 dark:text-slate-200">' + esc(next.ruota) + ' · ' + esc(next.data) + ' (#' + next.id + ')</span><div class="flex flex-wrap items-center gap-2.5">' + ballsHtml + '</div></div>' +
          '<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">' +
          '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#121721] p-3"><p class="text-slate-500">Lovituri Top 10 Fierbinți</p><p class="mt-1 font-mono text-base font-bold text-emerald-700 dark:text-emerald-400">' + hotHits.length + '/10</p><p class="mt-0.5 font-mono text-[11px] text-slate-600 dark:text-slate-400">' + (hotHits.length ? hotHits.join(', ') : '–') + '</p></div>' +
          '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#121721] p-3"><p class="text-slate-500">Lovituri Top 10 Absente</p><p class="mt-1 font-mono text-base font-bold text-emerald-700 dark:text-emerald-400">' + coldHits.length + '/10</p><p class="mt-0.5 font-mono text-[11px] text-slate-600 dark:text-slate-400">' + (coldHits.length ? coldHits.join(', ') : '–') + '</p></div>' +
          '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#121721] p-3"><p class="text-slate-500">Top 3 Cifre L4 Fierbinți</p><p class="mt-1 font-mono text-base font-bold text-emerald-700 dark:text-emerald-400">' + hotDigHits.length + '/3</p><p class="mt-0.5 font-mono text-[11px] text-slate-600 dark:text-slate-400">' + (hotDigHits.length ? hotDigHits.join(', ') : '–') + '</p></div>' +
          '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#121721] p-3"><p class="text-slate-500">Top 3 Cifre L4 Absente</p><p class="mt-1 font-mono text-base font-bold text-emerald-700 dark:text-emerald-400">' + coldDigHits.length + '/3</p><p class="mt-0.5 font-mono text-[11px] text-slate-600 dark:text-slate-400">' + (coldDigHits.length ? coldDigHits.join(', ') : '–') + '</p></div>' +
          '</div></div>'
        : '') +
      '</section>';
  }

  function renderGeneratorCart() {
    if (!state.selectedForGen.length && state.interactionMode !== 'gen') return '';
    var list = state.selectedForGen.slice().sort(function (a, b) { return a - b; });
    var chips = list.map(function (n) {
      return '<button type="button" data-ball="' + n + '" class="m-ball-btn inline-flex items-center justify-center w-8 h-8 rounded-full font-mono text-xs font-bold tabular-nums ' + ballCls(n) + ' m-ring-gen cursor-pointer" title="Elimină ' + n + '">' + n + '</button>';
    }).join('');
    var verificaHref = list.length ? '/verifica?ruota=' + encodeURIComponent(state.ruota) + '&verifica=' + encodeURIComponent(list.join(',')) : '/verifica';
    return '<div class="rounded-xl border border-yellow-500/40 bg-yellow-50/50 dark:bg-yellow-950/20 px-4 py-3 flex flex-wrap items-center justify-between gap-3">' +
      '<div class="flex flex-wrap items-center gap-2.5">' +
      '<span class="text-xs font-semibold text-yellow-900 dark:text-yellow-300">Coș Generator (' + list.length + '):</span>' +
      (chips || '<span class="text-xs text-slate-500">Click pe bile în modul „Pt. Generator” pentru a le marca.</span>') +
      '</div>' +
      '<div class="flex items-center gap-2">' +
      (list.length ? '<a href="' + verificaHref + '" class="h-8 px-3 inline-flex items-center rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap">Verifică în istoric</a>' : '') +
      (list.length ? '<button type="button" id="m-copy-gen" class="h-8 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121721] text-xs font-medium cursor-pointer">Copiază</button>' : '') +
      (list.length ? '<button type="button" id="m-clear-gen" class="h-8 px-3 rounded-lg border border-red-300 dark:border-red-900 text-red-700 dark:text-red-400 text-xs font-medium cursor-pointer">Golește</button>' : '') +
      '</div></div>';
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
      ['freq', 'Dese'],
      ['gap', 'Absente'],
    ].map(function (p) {
      var act = state.mainSortMode === p[0];
      return '<button type="button" data-main-sort="' + p[0] + '" class="h-7 px-2.5 rounded-md text-xs font-medium cursor-pointer ' + (act ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400') + '">' + p[1] + '</button>';
    }).join('');

    var hlBtns = [
      ['normal', 'Normal'],
      ['hot10', 'Top 10 Fierbinți'],
      ['cold10', 'Top 10 Absente'],
    ].map(function (p) {
      var act = state.highlightMode === p[0];
      return '<button type="button" data-main-hl="' + p[0] + '" class="h-7 px-2.5 rounded-md text-xs font-medium cursor-pointer ' + (act ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400') + '">' + p[1] + '</button>';
    }).join('');

    return '<section id="sec-matrix" class="rounded-2xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#121721] p-4 sm:p-5">' +
      '<div class="mb-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">' +
      '<div><h2 class="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">Matricea 1–90</h2>' +
      '<p class="text-xs text-slate-500 dark:text-slate-400 tabular-nums">' + fmt(stats.count) + ' extrageri analizate' + (stats.latestDraw ? ' · Ultima: <strong class="font-mono">' + esc(stats.latestDraw.ruota) + ' ' + esc(stats.latestDraw.data) + '</strong> (' + stats.latestDraw.n.join(', ') + ')' : '') + '</p></div>' +
      '<div class="flex flex-wrap items-center gap-2">' +
      '<div class="inline-flex items-center p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 gap-0.5">' + sortBtns + '</div>' +
      '<div class="inline-flex items-center p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 gap-0.5">' + hlBtns + '</div>' +
      '</div></div>' +
      '<div class="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-9 lg:grid-cols-10 gap-2">' + grid + '</div></section>';
  }

  function renderHalvesAndML(stats, genSet, hitSet, filterSet) {
    var latestNums = stats.latestDraw ? stats.latestDraw.n : [];
    var lines = [
      { id: 'ML1', label: 'ML1 · Pare (1–45)', nums: [], poolSize: 22, half: 1, parity: 0 },
      { id: 'ML2', label: 'ML2 · Impare (1–45)', nums: [], poolSize: 23, half: 1, parity: 1 },
      { id: 'ML3', label: 'ML3 · Pare (46–90)', nums: [], poolSize: 23, half: 2, parity: 0 },
      { id: 'ML4', label: 'ML4 · Impare (46–90)', nums: [], poolSize: 22, half: 2, parity: 1 },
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
    if (state.halfOrParityMode === 'halves') {
      contentHtml =
        '<div class="space-y-4">' +
        '<div><h3 class="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">ML1 · Pare (1–45) — 22 bile</h3><div class="grid grid-cols-5 sm:grid-cols-8 lg:grid-cols-11 gap-1.5">' + renderGroupBalls(lines[0].nums) + '</div></div>' +
        '<div><h3 class="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">ML2 · Impare (1–45) — 23 bile</h3><div class="grid grid-cols-5 sm:grid-cols-8 lg:grid-cols-12 gap-1.5">' + renderGroupBalls(lines[1].nums) + '</div></div>' +
        '<div class="m-amber-divider pt-4"><h3 class="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">ML3 · Pare (46–90) — 23 bile</h3><div class="grid grid-cols-5 sm:grid-cols-8 lg:grid-cols-12 gap-1.5">' + renderGroupBalls(lines[2].nums) + '</div></div>' +
        '<div><h3 class="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">ML4 · Impare (46–90) — 22 bile</h3><div class="grid grid-cols-5 sm:grid-cols-8 lg:grid-cols-11 gap-1.5">' + renderGroupBalls(lines[3].nums) + '</div></div>' +
        '</div>';
    } else {
      var evens = lines[0].nums.concat(lines[2].nums).sort(function (a, b) { return a - b; });
      var odds = lines[1].nums.concat(lines[3].nums).sort(function (a, b) { return a - b; });
      contentHtml =
        '<div class="space-y-4">' +
        '<div><h3 class="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">Pare (P) — 45 bile (22 în 1–45 · 23 în 46–90)</h3><div class="grid grid-cols-5 sm:grid-cols-9 lg:grid-cols-15 gap-1.5">' + renderGroupBalls(evens) + '</div></div>' +
        '<div class="m-amber-divider pt-4"><h3 class="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">Impare (I) — 45 bile (23 în 1–45 · 22 în 46–90)</h3><div class="grid grid-cols-5 sm:grid-cols-9 lg:grid-cols-15 gap-1.5">' + renderGroupBalls(odds) + '</div></div>' +
        '</div>';
    }

    return '<section id="sec-halves" class="rounded-2xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#121721] p-4 sm:p-5">' +
      '<div class="mb-4 flex flex-wrap items-center justify-between gap-3">' +
      '<div><h2 class="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">1–45 / 46–90 &amp; Pare / Impare <span class="font-mono text-sm font-semibold text-amber-600 dark:text-amber-400">(ML1–ML4)</span></h2>' +
      '<p class="text-xs text-slate-500 dark:text-slate-400">Separator amber 2px între jumătatea 1–45 și 46–90 · combinații exacte C(pool, k)</p></div>' +
      '<div class="inline-flex items-center p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 gap-0.5">' +
      '<button type="button" data-hp-mode="halves" class="h-7 px-3 rounded-md text-xs font-medium cursor-pointer ' + (state.halfOrParityMode === 'halves' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400') + '">Jumătăți</button>' +
      '<button type="button" data-hp-mode="parity" class="h-7 px-3 rounded-md text-xs font-medium cursor-pointer ' + (state.halfOrParityMode === 'parity' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400') + '">Paritate</button>' +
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
        ? '<span class="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold">Acum</span>'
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
      '<div class="mb-4"><h2 class="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">Valoare absolută (1–9) <span class="font-mono text-xs font-normal text-slate-500">((n − 1) % 9) + 1</span></h2>' +
      '<p class="text-xs text-slate-500 dark:text-slate-400">Reducere teosofică: exact 10 bile per grup (9 × 10 = 90)</p></div>' +
      '<div class="mb-4 grid grid-cols-1 sm:grid-cols-3 gap-3">' +
      '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] px-4 py-3"><p class="text-xs text-slate-500">Lider istoric</p><p class="mt-1 font-mono text-lg font-bold text-red-700 dark:text-red-400">VA ' + stats.vaLeader.va + ' <span class="text-xs font-normal text-slate-500">(' + fmt(stats.vaLeader.freq) + '×)</span></p></div>' +
      '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] px-4 py-3"><p class="text-xs text-slate-500">Cea mai absentă VA</p><p class="mt-1 font-mono text-lg font-bold text-sky-700 dark:text-sky-400">VA ' + stats.vaMostAbsent.va + ' <span class="text-xs font-normal text-slate-500">(gap ' + stats.vaMostAbsent.gap + ')</span></p></div>' +
      '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] px-4 py-3"><p class="text-xs text-slate-500">Medie distincte per extragere</p><p class="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-white">' + stats.vaAvgDistinct.toFixed(2) + ' <span class="text-xs font-normal text-slate-500">/ 9</span></p></div></div>' +
      '<div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">' + cards.join('') + '</div></section>';
  }

  function renderDigitsL4(stats, sliceInfo) {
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
        ? '<span class="text-emerald-600 dark:text-emerald-400 font-semibold">Acum</span>'
        : (it.never ? '–' : '−' + it.gap);
      var pct = stats.count ? ((it.freq / stats.count) * 100).toFixed(1) : '0.0';

      return '<button type="button" data-digit-click="' + it.d + '" class="flex flex-col items-center justify-center gap-1 rounded-xl border p-3 cursor-pointer ' + cls + (isHit ? ' m-ring-hit' : '') + '" title="Click ciclic: Normal → Obligatorie (+) → Exclusă (×)">' +
        '<div class="flex items-center gap-1.5"><span class="font-mono text-xl font-extrabold text-slate-900 dark:text-white">' + it.d + '</span>' + badge + '</div>' +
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

    var sortBtns = [['num', '0–9'], ['freq', 'Dese'], ['gap', 'Absente']].map(function (p) {
      var act = state.digitSortMode === p[0];
      return '<button type="button" data-dig-sort="' + p[0] + '" class="h-7 px-2.5 rounded-md text-xs font-medium cursor-pointer ' + (act ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400') + '">' + p[1] + '</button>';
    }).join('');
    var hlBtns = [['normal', 'Normal'], ['hot3', 'Top 3 Fierbinți'], ['cold3', 'Top 3 Absente']].map(function (p) {
      var act = state.digitHighlightMode === p[0];
      return '<button type="button" data-dig-hl="' + p[0] + '" class="h-7 px-2.5 rounded-md text-xs font-medium cursor-pointer ' + (act ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400') + '">' + p[1] + '</button>';
    }).join('');

    return '<section id="sec-digits" class="rounded-2xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#121721] p-4 sm:p-5">' +
      '<div class="mb-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">' +
      '<div><h2 class="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">Matrice Cifre 0–9 <span class="font-mono text-sm font-normal text-slate-500">(Linia 4)</span></h2>' +
      '<p class="text-xs text-slate-500 dark:text-slate-400">Cifre naturale (fără zero în față pentru 1–9) · Click ciclic: Normal → <strong>+</strong> Obligatorie → <strong>&times;</strong> Exclusă</p></div>' +
      '<div class="flex flex-wrap items-center gap-2">' +
      '<div class="inline-flex items-center p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 gap-0.5">' + sortBtns + '</div>' +
      '<div class="inline-flex items-center p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 gap-0.5">' + hlBtns + '</div>' +
      '</div></div>' +
      '<div class="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2 mb-4">' + grid + '</div>' +
      '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-4">' +
      '<p class="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2.5">Distribuție cifre distincte per extragere · Medie: <span class="font-mono">' + stats.digAvgDistinct.toFixed(2) + ' / 10</span></p>' +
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
      balls += '<circle cx="' + bx.toFixed(1) + '" cy="28" r="14" fill="' + fill + '"/>';
      labels += '<text x="' + bx.toFixed(1) + '" y="32" text-anchor="middle" fill="#ffffff" font-family="JetBrains Mono, monospace" font-size="11" font-weight="700">' + (isInteger ? nd.val : nd.val.toFixed(0)) + '</text>';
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
      '<div class="mb-4"><h2 class="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">Margini &amp; Anvergură (1–90)</h2>' +
      '<p class="text-xs text-slate-500 dark:text-slate-400">Rigle orizontale aliniate · marcaj median vertical 2px la <strong>45 | 46</strong></p></div>' +
      '<div class="space-y-4 mb-4">' +
      renderRulerSvg('Media pozițiilor B1–B5 (' + stats.avgPos.map(function (x) { return x.toFixed(1); }).join(' · ') + ')', stats.avgPos, false, ['#475569', '#475569', '#475569', '#475569', '#475569']) +
      (ld ? renderRulerSvg('Ultima extragere: ' + esc(ld.ruota) + ' ' + esc(ld.data) + ' (' + ld.n.join(' · ') + ')', ld.n, true, latestColors) : '') +
      '</div>' +
      '<div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">' +
      '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-3"><p class="text-slate-500">leftGap (B1−1)</p><p class="mt-1 font-mono text-base font-bold text-slate-900 dark:text-white">' + leftGap + '</p></div>' +
      '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-3"><p class="text-slate-500">rightGap (90−B5)</p><p class="mt-1 font-mono text-base font-bold text-slate-900 dark:text-white">' + rightGap + '</p></div>' +
      '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-3"><p class="text-slate-500">Anvergură (B5−B1)</p><p class="mt-1 font-mono text-base font-bold text-red-700 dark:text-red-400">' + span + ' <span class="text-[10px] font-normal text-slate-500">/ 89</span></p></div>' +
      '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-3"><p class="text-slate-500">Pași adiacenți (L2)</p><p class="mt-1 font-mono text-sm font-bold text-slate-900 dark:text-white">' + l2Steps.join(' · ') + '</p></div>' +
      '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-3"><p class="text-slate-500">Rată bile lipite (L2=1)</p><p class="mt-1 font-mono text-base font-bold text-sky-700 dark:text-sky-400">' + lipitePct + '%</p></div>' +
      '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-3"><p class="text-slate-500">Gap L2 min / max</p><p class="mt-1 font-mono text-base font-bold text-slate-900 dark:text-white">' + stats.l2Min + ' / ' + stats.l2Max + '</p></div>' +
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

  function renderPatterns(stats) {
    var collapsed = !!state.collapsedSections.patterns;

    var parityPairs = [];
    for (var p = 0; p <= 5; p++) parityPairs.push({ label: p + 'P / ' + (5 - p) + 'I', val: stats.evenDist[p] });
    var halfPairs = [];
    for (var h = 0; h <= 5; h++) halfPairs.push({ label: h + ' / ' + (5 - h), val: stats.lowHalfDist[h] });
    var colorDist = [];
    for (var c = 1; c <= 4; c++) colorDist.push({ label: c + ' / 4 culori', val: stats.distinctColorBuckets[c] });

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

    var l2Labels = ['1–5', '6–10', '11–20', '21–35', '36+'];
    var l2Items = l2Labels.map(function (lb, i) { return { label: lb, val: stats.l2Buckets[i], cls: 'bg-sky-500' }; });
    var l3Items = [
      { label: '0–2 Mici', val: stats.l3Buckets[0], cls: 'bg-emerald-500' },
      { label: '3–5 Medii', val: stats.l3Buckets[1], cls: 'bg-amber-500' },
      { label: '6–9 Mari', val: stats.l3Buckets[2], cls: 'bg-rose-500' },
    ];
    var l4Items = stats.digItems.map(function (d) { return { label: 'Cifra ' + d.d, val: d.freq, cls: 'bg-violet-500' }; });

    return '<section id="sec-patterns" class="rounded-2xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#121721] p-4 sm:p-5">' +
      '<div class="flex items-center justify-between gap-3">' +
      '<div><h2 class="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">Distribuția Tiparelor în Istoric</h2>' +
      '<p class="text-xs text-slate-500 dark:text-slate-400">Oglindă statistică 1:1 pentru extrageri 5/90 (fără Euro)</p></div>' +
      '<button type="button" data-collapse="patterns" class="h-8 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#161c28] text-xs font-semibold cursor-pointer whitespace-nowrap">' + (collapsed ? 'Afișează' : 'Ascunde') + '</button></div>' +
      (collapsed ? '' :
        '<div class="mt-4 space-y-4">' +
        '<div class="grid grid-cols-1 lg:grid-cols-3 gap-4">' +
        '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-4"><h3 class="text-xs font-bold mb-3">Paritate (P · I)</h3><div class="space-y-1.5">' + renderDistBarRows(parityPairs, Math.max.apply(null, Array.from(stats.evenDist)), stats.count, 'bg-blue-600') + '</div></div>' +
        '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-4"><h3 class="text-xs font-bold mb-3">Jumătăți (1–45 · 46–90)</h3><div class="space-y-1.5">' + renderDistBarRows(halfPairs, Math.max.apply(null, Array.from(stats.lowHalfDist)), stats.count, 'bg-amber-500') + '</div></div>' +
        '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-4"><h3 class="text-xs font-bold mb-3">Culori distincte (X/4)</h3><div class="space-y-1.5">' + renderDistBarRows(colorDist, Math.max.apply(null, Array.from(stats.distinctColorBuckets)), stats.count, 'bg-emerald-600') + '</div></div></div>' +

        '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-4">' +
        '<h3 class="text-xs font-bold mb-3">Matrice Clase PP / PI / IP / II pe extragere (0×–5×)</h3>' +
        '<div class="overflow-x-auto table-scroll"><table class="w-full text-xs text-center font-mono tabular-nums min-w-[420px]">' +
        '<thead><tr class="text-slate-500"><th class="px-3 py-1.5 text-left">Clasă</th><th>0×</th><th>1×</th><th>2×</th><th>3×</th><th>4×</th><th>5×</th><th>Total</th></tr></thead>' +
        '<tbody>' + matrixRows + '</tbody></table></div></div>' +

        '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-4">' +
        '<h3 class="text-xs font-bold mb-2.5">Combinații exacte PP · PI · IP · II (Top 12 din ' + stats.exactSigs.length + ')</h3>' +
        '<div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">' + topSigs + '</div></div>' +

        '<div class="grid grid-cols-1 lg:grid-cols-3 gap-4">' +
        '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-4"><h3 class="text-xs font-bold mb-3">Linia 2 · Pași |nᵢ₊₁ − nᵢ|</h3><div class="space-y-1.5">' + renderDistBarRows(l2Items, Math.max.apply(null, stats.l2Buckets), stats.l2TotalSteps, 'bg-sky-500') + '</div></div>' +
        '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-4"><h3 class="text-xs font-bold mb-1">Linia 3 · Tranziții |c2 − c1|</h3><p class="text-[11px] text-slate-500 mb-2.5">Medie sumă pe extragere: <strong class="font-mono">' + stats.l3AvgPerDraw.toFixed(1) + '</strong></p><div class="space-y-1.5">' + renderDistBarRows(l3Items, Math.max.apply(null, stats.l3Buckets), stats.totalBalls) + '</div></div>' +
        '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-4"><h3 class="text-xs font-bold mb-3">Linia 4 · Cifre 0–9 (Prezente %)</h3><div class="space-y-1.5">' + renderDistBarRows(l4Items, stats.count, stats.count, 'bg-violet-500') + '</div></div></div>' +
        '</div>') +
      '</section>';
  }

  function renderParityAndL1(ds, stats) {
    var collapsed = !!state.collapsedSections.parityL1;

    var parityCards = PARITY_ORDER.map(function (cls) {
      var meta = PARITY_META[cls];
      var occ = stats.parityOcc[cls];
      var pct = stats.totalBalls ? ((occ / stats.totalBalls) * 100).toFixed(1) : '0.0';
      var theoNum = PARITY_THEO[cls];
      var theoPct = ((theoNum / 90) * 100).toFixed(1);
      var gap = stats.parityGap[cls];
      var gapTxt = gap === 0 && stats.count > 0 ? '<span class="text-emerald-600 dark:text-emerald-400 font-semibold">Acum</span>' : '−' + gap;
      return '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-4">' +
        '<div class="flex items-center justify-between gap-2 mb-2">' +
        '<span class="inline-flex items-center gap-2 font-mono text-sm font-bold"><span class="w-3 h-3 rounded-[3px] ' + meta.ballClass + '"></span>' + cls + ' · ' + meta.colorName + '</span>' +
        '<span class="font-mono text-xs text-slate-500">Gap ' + gapTxt + '</span></div>' +
        '<div class="flex items-baseline justify-between font-mono tabular-nums">' +
        '<span class="text-xl font-bold text-slate-900 dark:text-white">' + pct + '%</span>' +
        '<span class="text-xs text-slate-500">Teoretic: ' + theoNum + '/90 (' + theoPct + '%)</span></div>' +
        '<p class="mt-1 font-mono text-[11px] text-slate-500">' + fmt(occ) + ' apariții' + (cls === 'IP' ? ' · include 90 = IP' : '') + '</p>' +
        '<div class="mt-2 h-2 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden"><div class="h-full rounded-full ' + meta.ballClass + '" style="width:' + Math.min(100, Math.round(parseFloat(pct) * 2.5)) + '%"></div></div></div>';
    }).join('');

    var maxDOcc = Math.max.apply(null, Array.from(stats.distOcc)) || 1;
    var distRows = '';
    for (var d = 0; d <= 9; d++) {
      var occ = stats.distOcc[d];
      var pct = stats.totalBalls ? ((occ / stats.totalBalls) * 100).toFixed(1) : '0.0';
      var cnt = ds.numeriByDist[d].length;
      var theoPct = ((cnt / 90) * 100).toFixed(1);
      var gap = stats.distGap[d];
      var gapTxt = gap === 0 && stats.count > 0 ? '<span class="text-emerald-600 dark:text-emerald-400 font-semibold">Acum</span>' : '−' + gap;
      var w = Math.max(2, Math.round((occ / maxDOcc) * 100));
      distRows += '<div class="rounded-lg border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] px-3 py-2">' +
        '<div class="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">' +
        '<span class="font-bold text-sky-700 dark:text-sky-400">L1 = ' + d + ' <span class="font-normal text-slate-500">(' + cnt + '/90 · teoretic ' + theoPct + '%)</span></span>' +
        '<span><strong>' + pct + '%</strong> · ' + fmt(occ) + '× · Gap ' + gapTxt + '</span></div>' +
        '<div class="mt-1.5 h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden"><div class="h-full rounded-full bg-sky-500" style="width:' + w + '%"></div></div></div>';
    }

    return '<section id="sec-parity-l1" class="rounded-2xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#121721] p-4 sm:p-5">' +
      '<div class="flex items-center justify-between gap-3">' +
      '<div><h2 class="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">Paritate PP / PI / IP / II &amp; Linia 1 (L1)</h2>' +
      '<p class="text-xs text-slate-500 dark:text-slate-400">Conectate la fereastra activă · așteptare teoretică 1–90 (90 = IP)</p></div>' +
      '<button type="button" data-collapse="parityL1" class="h-8 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#161c28] text-xs font-semibold cursor-pointer whitespace-nowrap">' + (collapsed ? 'Afișează' : 'Ascunde') + '</button></div>' +
      (collapsed ? '' :
        '<div class="mt-4 space-y-5">' +
        '<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">' + parityCards + '</div>' +
        '<div id="sec-l1" class="space-y-2"><h3 class="text-sm font-bold text-slate-900 dark:text-white">Linia 1 · |c1 − c2| (0–9) — fereastră activă</h3>' + distRows + '</div>' +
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

    var clearBtn = document.getElementById('m-clear-filters-btn');
    if (clearBtn) clearBtn.classList.toggle('hidden', !hasF);

    var sub = document.getElementById('matrice-subtitle');
    if (sub) {
      var rInfo = ds.selectableRuote.find(function (r) { return r.ruota === state.ruota; });
      sub.textContent = (rInfo ? rInfo.nome : state.ruota) + ' · ' + fmt(sliceInfo.windowDraws.length) + ' extrageri în fereastră' + (sliceInfo.useFilter ? ' (filtrat)' : '') + ' · statistică descriptivă';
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
    syncToolbar(dataset, sliceInfo);

    var genSet = new Set(state.selectedForGen);
    var filterSet = new Set(state.activeBallFilters);
    var hitSet = (state.revealTarget && sliceInfo.nextDraw) ? new Set(sliceInfo.nextDraw.n) : new Set();

    root.innerHTML =
      renderGeneratorCart() +
      renderCutoffCard(sliceInfo, stats) +
      renderMainMatrix(stats, genSet, hitSet, filterSet) +
      renderHalvesAndML(stats, genSet, hitSet, filterSet) +
      renderVA(stats, genSet, hitSet, filterSet) +
      renderDigitsL4(stats, sliceInfo) +
      renderMargins(stats) +
      renderPatterns(stats) +
      renderParityAndL1(dataset, stats);

    setupScrollSpy();
  }

  function toggleInArray(arr, val) {
    var idx = arr.indexOf(val);
    if (idx === -1) arr.push(val);
    else arr.splice(idx, 1);
  }

  function bindEvents() {
    document.getElementById('m-ruota-select')?.addEventListener('change', function (e) {
      state.ruota = e.target.value;
      state.revealTarget = false;
      render();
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

    // Delegated clicks inside #matrice-root
    document.getElementById('matrice-root')?.addEventListener('click', function (e) {
      var target = e.target.closest('button');
      if (!target) return;

      if (target.dataset.ball) {
        var n = parseInt(target.dataset.ball, 10);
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
            target.textContent = 'Copiat!';
            setTimeout(function () { target.textContent = 'Copiază'; }, 1200);
          }).catch(function () {});
        }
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
        '<p class="text-sm font-semibold text-slate-900 dark:text-white">Nu s-a putut încărca arhiva locală</p>' +
        '<p class="mt-1 text-xs text-slate-500">Conectează-te o dată la internet pentru a salva datele offline.</p></div>';
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
