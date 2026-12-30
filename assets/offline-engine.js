(function () {
  var PAGE_SIZE = 90;
  var PARITY_ORDER = ['PP', 'PI', 'IP', 'II'];
  var PARITY_META = {
    PP: { code: 'PP', colorName: 'Blu', label: 'Pari · Pari', ballClass: 'ball-pp' },
    PI: { code: 'PI', colorName: 'Verde', label: 'Pari · Dispari', ballClass: 'ball-pi' },
    IP: { code: 'IP', colorName: 'Viola', label: 'Dispari · Pari', ballClass: 'ball-ip' },
    II: { code: 'II', colorName: 'Rosso', label: 'Dispari · Dispari', ballClass: 'ball-ii' },
  };
  var ARCHIVIO_OPTION = { id: 12, ruota: 'ALL', nome: 'Archivio Completo' };
  function ti(key, vars) {
    return window.LottoI18n ? window.LottoI18n.t(key, vars) : key;
  }
  function getArchivioLabel() {
    return window.LottoI18n ? window.LottoI18n.t('archivioCompleto') : 'Archivio Completo';
  }
  function getLocale() {
    return window.LottoI18n ? window.LottoI18n.getLocale() : 'it-IT';
  }

  var dataPromise = null;
  var store = null;

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function fmtInt(n) {
    return Number(n || 0).toLocaleString(getLocale());
  }

  function popcount30(v) {
    v = v - ((v >>> 1) & 0x55555555);
    v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
    return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
  }

  function getParityClass(num) {
    var n = Number(num);
    if (!Number.isInteger(n) || n < 1 || n > 90) return 'PP';
    var c1 = Math.floor(n / 10);
    var c2 = n % 10;
    return (c1 % 2 === 0 ? 'P' : 'I') + (c2 % 2 === 0 ? 'P' : 'I');
  }

  function getParityBallClass(num) {
    return PARITY_META[getParityClass(num)].ballClass;
  }

  function getParityTitle(num) {
    var n = Number(num);
    var code = getParityClass(n);
    var padded = n < 10 ? '0' + n : String(n);
    return padded + ' · ' + code + ' (' + PARITY_META[code].colorName + ')';
  }

  function readCookie(name) {
    var parts = (document.cookie || '').split(';');
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i].trim();
      var idx = p.indexOf('=');
      if (idx === -1) continue;
      if (p.slice(0, idx).trim() === name) {
        try { return decodeURIComponent(p.slice(idx + 1).trim()); } catch { return p.slice(idx + 1).trim(); }
      }
    }
    return null;
  }

  function writeRuotaCookie(code) {
    try {
      document.cookie = 'lotto_ruota=' + encodeURIComponent(code) + '; Path=/; Max-Age=' + (60 * 60 * 24 * 365) + '; SameSite=Lax';
      localStorage.setItem('lotto_offline_ruota', code);
    } catch {}
  }

  function getPreferredRuotaCode(ruotaByCode, fallback) {
    var sp = new URLSearchParams(window.location.search);
    var q = (sp.get('ruota') || '').toUpperCase();
    if (q && ruotaByCode[q]) {
      writeRuotaCookie(q);
      return q;
    }
    var stored = null;
    try { stored = (localStorage.getItem('lotto_offline_ruota') || '').toUpperCase(); } catch {}
    if (stored && ruotaByCode[stored]) return stored;
    var ck = (readCookie('lotto_ruota') || '').toUpperCase();
    if (ck && ruotaByCode[ck]) return ck;
    try {
      var ui = JSON.parse(localStorage.getItem('lotto_ui_cache') || 'null');
      if (ui && ui.selectedRuotaCode && ruotaByCode[ui.selectedRuotaCode]) {
        return ui.selectedRuotaCode;
      }
    } catch {}
    return fallback || 'BA';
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

  function sort5(a, b, c, d, e) {
    var t;
    if (a > b) { t = a; a = b; b = t; }
    if (d > e) { t = d; d = e; e = t; }
    if (c > e) { t = c; c = e; e = t; }
    if (c > d) { t = c; c = d; d = t; }
    if (b > e) { t = b; b = e; e = t; }
    if (a > d) { t = a; a = d; d = t; }
    if (a > c) { t = a; a = c; c = t; }
    if (b > d) { t = b; b = d; d = t; }
    if (b > c) { t = b; b = c; c = t; }
    return [a, b, c, d, e];
  }

  function ensureStore() {
    if (store) return Promise.resolve(store);
    if (dataPromise) return dataPromise;

    dataPromise = Promise.all([
      fetchJsonCached('/data/ruote.json'),
      fetchJsonCached('/data/numeri_lotto.json'),
      fetchJsonCached('/data/storico.json'),
    ]).then(function (results) {
      var ruote = results[0];
      var numeriList = results[1];
      var storico = results[2];

      var numeriTable = new Array(91);
      for (var i = 0; i < numeriList.length; i++) {
        numeriTable[numeriList[i].nr] = numeriList[i];
      }

      var ruotaByCode = {};
      var tempIdx = {};
      for (var r = 0; r < ruote.length; r++) {
        ruotaByCode[ruote[r].ruota] = ruote[r];
        tempIdx[ruote[r].ruota] = [];
      }

      var total = storico.length;
      var draws = new Array(total);
      var allM0 = new Uint32Array(total);
      var allM1 = new Uint32Array(total);
      var allM2 = new Uint32Array(total);

      for (var i = 0; i < total; i++) {
        var row = storico[i];
        var s = sort5(row[3], row[4], row[5], row[6], row[7]);
        var rec = {
          id: i + 1,
          data: row[1],
          ruota: row[2],
          n1: s[0],
          n2: s[1],
          n3: s[2],
          n4: s[3],
          n5: s[4],
        };
        draws[i] = rec;

        var w0 = 0, w1 = 0, w2 = 0;
        for (var j = 0; j < 5; j++) {
          var bit = s[j] - 1;
          if (bit < 30) w0 |= (1 << bit);
          else if (bit < 60) w1 |= (1 << (bit - 30));
          else w2 |= (1 << (bit - 60));
        }
        allM0[i] = w0 >>> 0;
        allM1[i] = w1 >>> 0;
        allM2[i] = w2 >>> 0;

        if (tempIdx[rec.ruota]) tempIdx[rec.ruota].push(i);
      }

      var ruotaIndex = {};
      for (var r = 0; r < ruote.length; r++) {
        var code = ruote[r].ruota;
        var list = tempIdx[code];
        var len = list.length;
        var idxArr = new Uint32Array(len);
        var m0 = new Uint32Array(len);
        var m1 = new Uint32Array(len);
        var m2 = new Uint32Array(len);
        for (var k = 0; k < len; k++) {
          var gi = list[k];
          idxArr[k] = gi;
          m0[k] = allM0[gi];
          m1[k] = allM1[gi];
          m2[k] = allM2[gi];
        }
        ruotaIndex[code] = { code: code, length: len, indices: idxArr, m0: m0, m1: m1, m2: m2 };
      }

      store = {
        ruote: ruote,
        selectableRuote: ruote.concat([ARCHIVIO_OPTION]),
        ruotaByCode: ruotaByCode,
        numeriTable: numeriTable,
        draws: draws,
        total: total,
        allIndex: { code: 'ALL', length: total, indices: null, m0: allM0, m1: allM1, m2: allM2 },
        ruotaIndex: ruotaIndex,
        freqCache: {},
      };
      return store;
    });
    return dataPromise;
  }

  function enrichDraw(s, raw, found) {
    var m1 = s.numeriTable[raw.n1];
    var m2 = s.numeriTable[raw.n2];
    var m3 = s.numeriTable[raw.n3];
    var m4 = s.numeriTable[raw.n4];
    var m5 = s.numeriTable[raw.n5];
    var c1 = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    var c2 = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    c1[m1.nr_c1]++; c2[m1.nr_c2]++;
    c1[m2.nr_c1]++; c2[m2.nr_c2]++;
    c1[m3.nr_c1]++; c2[m3.nr_c2]++;
    c1[m4.nr_c1]++; c2[m4.nr_c2]++;
    c1[m5.nr_c1]++; c2[m5.nr_c2]++;
    var pp = 0, pi = 0, ip = 0, ii = 0;
    var metas = [m1, m2, m3, m4, m5];
    for (var i = 0; i < 5; i++) {
      var p1 = (metas[i].nr_c1 & 1) === 0;
      var p2 = (metas[i].nr_c2 & 1) === 0;
      if (p1 && p2) pp++;
      else if (p1) pi++;
      else if (p2) ip++;
      else ii++;
    }
    var out = {
      id: raw.id,
      ruota: raw.ruota,
      data: raw.data,
      n1: raw.n1, n2: raw.n2, n3: raw.n3, n4: raw.n4, n5: raw.n5,
      pp: pp, pi: pi, ip: ip, ii: ii,
      vn: raw.n1 + raw.n2 + raw.n3 + raw.n4 + raw.n5,
      vc: m1.nr_c1 + m1.nr_c2 + m2.nr_c1 + m2.nr_c2 + m3.nr_c1 + m3.nr_c2 + m4.nr_c1 + m4.nr_c2 + m5.nr_c1 + m5.nr_c2,
      d1: m1.distanza, d2: m2.distanza, d3: m3.distanza, d4: m4.distanza, d5: m5.distanza,
      dp: m1.dp + m2.dp + m3.dp + m4.dp + m5.dp,
      di: m1.di + m2.di + m3.di + m4.di + m5.di,
      v1: m1.valcifre, v2: m2.valcifre, v3: m3.valcifre, v4: m4.valcifre, v5: m5.valcifre,
      c1: c1,
      c2: c2,
    };
    if (found !== undefined) out.Found = found;
    return out;
  }

  function computePagination(sp, totalCount, maxOnPage, defaultLast) {
    var maxPages = Math.max(1, Math.ceil(totalCount / maxOnPage));
    var pageRaw = sp.get('page');
    var page = pageRaw !== null ? parseInt(pageRaw, 10) : (defaultLast ? maxPages : 1);
    if (Number.isNaN(page)) page = defaultLast ? maxPages : 1;
    if (sp.has('previous')) page -= 1;
    if (sp.has('next')) page += 1;
    if (sp.has('first')) page = 1;
    if (sp.has('last')) page = maxPages;
    if (page < 1) page = 1;
    if (page > maxPages) page = maxPages;

    var pagesNr = 4;
    var start = page;
    var stop = start + pagesNr;
    if (stop >= maxPages) {
      stop = maxPages;
      start = Math.max(1, stop - pagesNr);
    }
    if (page <= 1) {
      start = 1;
      stop = Math.min(maxPages, start + pagesNr);
    }
    return {
      page: page,
      maxPages: maxPages,
      start: start,
      stop: stop,
      totalCount: totalCount,
      selectedEnd: Math.min(totalCount, page * maxOnPage),
    };
  }

  function renderParityStrip() {
    var parts = PARITY_ORDER.map(function (code) {
      var m = PARITY_META[code];
      return '<span class="inline-flex items-center gap-1.5 whitespace-nowrap">' +
        '<span class="w-2.5 h-2.5 rounded-sm shrink-0 ' + m.ballClass + '" aria-hidden="true"></span>' +
        '<span class="font-mono font-semibold text-slate-800 dark:text-slate-200">' + m.code + '</span>' +
        '<span class="hidden sm:inline" data-i18n="color' + m.colorName + '">' + m.colorName + '</span></span>';
    }).join('');
    return '<div class="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400">' +
      parts +
      '<a href="/legenda" class="font-medium text-red-700 dark:text-red-400 hover:underline whitespace-nowrap" data-i18n="parityLegendaLink">Legenda 1–90 →</a>' +
      '</div>';
  }

  function renderPagination(pagination, extraQuery, position) {
    var qs = extraQuery ? '&' + extraQuery : '';
    var spacing = position === 'top' ? 'mb-3' : 'mt-4';
    var isFirst = pagination.page <= 1;
    var isLast = pagination.page >= pagination.maxPages;
    var disabledCls = 'inline-flex items-center justify-center h-8 px-2.5 rounded-lg border border-slate-200/70 dark:border-slate-800 bg-white/60 dark:bg-[#121721]/60 text-slate-300 dark:text-slate-600 text-xs font-medium cursor-not-allowed select-none';
    var btnCls = 'inline-flex items-center justify-center h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#121721] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium';

    var html = '<div class="' + spacing + ' shrink-0 flex flex-col sm:flex-row items-center justify-between gap-2.5 text-sm">';
    html += '<p class="text-xs text-slate-500 dark:text-slate-400 tabular-nums"><span data-i18n="pagPage">Pagina</span> <span class="font-semibold text-slate-800 dark:text-slate-200">' + pagination.page + '</span> <span data-i18n="pagOf">di</span> <span class="font-semibold text-slate-800 dark:text-slate-200">' + pagination.maxPages + '</span>';
    html += ' <span aria-hidden="true">·</span> <span>' + fmtInt(pagination.totalCount) + ' <span data-i18n="pagRecords">record</span></span></p>';
    html += '<nav class="inline-flex items-center gap-1 flex-wrap justify-center" aria-label="Paginazione" data-i18n-aria-label="pagAria">';
    if (isFirst) {
      html += '<span class="' + disabledCls + '" aria-disabled="true">&laquo;</span><span class="' + disabledCls + '" aria-disabled="true" data-i18n="pagPrev">Prec.</span>';
    } else {
      html += '<a href="?first' + qs + '" class="' + btnCls + '" aria-label="Prima pagina" data-i18n-aria-label="pagFirstAria">&laquo;</a>';
      html += '<a href="?page=' + pagination.page + '&previous' + qs + '" class="' + btnCls + '" data-i18n="pagPrev">Prec.</a>';
    }
    for (var i = pagination.start; i <= pagination.stop; i++) {
      var act = pagination.page === i;
      html += '<a href="?page=' + i + qs + '" ' + (act ? 'aria-current="page"' : '') + ' class="inline-flex items-center justify-center h-8 min-w-[32px] px-2 rounded-lg border text-xs font-medium tabular-nums ' +
        (act ? 'border-red-700 dark:border-red-500 bg-red-700 dark:bg-red-600 text-white shadow-sm' : 'border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#121721] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800') +
        '">' + i + '</a>';
    }
    if (isLast) {
      html += '<span class="' + disabledCls + '" aria-disabled="true" data-i18n="pagNext">Succ.</span><span class="' + disabledCls + '" aria-disabled="true">&raquo;</span>';
    } else {
      html += '<a href="?page=' + pagination.page + '&next' + qs + '" class="' + btnCls + '" data-i18n="pagNext">Succ.</a>';
      html += '<a href="?last' + qs + '" class="' + btnCls + '" aria-label="Ultima pagina" data-i18n-aria-label="pagLastAria">&raquo;</a>';
    }
    html += '</nav></div>';
    return html;
  }

  function renderDrawTable(rows, opts) {
    if (!rows.length) {
      return '<div class="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121721] px-6 py-12 text-center">' +
        '<p class="text-sm font-medium text-slate-800 dark:text-slate-200" data-i18n="tblEmptyTitle">Nessun risultato trovato per i criteri selezionati.</p>' +
        '<p class="mt-1 text-xs text-slate-500 dark:text-slate-400" data-i18n="tblEmptySub">Prova a ridurre il minimo di numeri estratti o ad inserire altri numeri compresi tra 1 e 90.</p></div>';
    }
    var showId = !!opts.showId;
    var showFound = !!opts.showFound;
    var highlightRuota = !!opts.highlightRuota;
    var accentRuotaText = !!opts.accentRuotaText;
    var ruotaCode = opts.ruotaCode;
    var hlSet = opts.highlightNums && opts.highlightNums.length ? new Set(opts.highlightNums) : null;

    var c1Head = '', c2Head = '';
    for (var d = 0; d <= 9; d++) {
      c1Head += '<th class="col-grp-c1 px-1.5 py-1.5 font-medium text-violet-700/80 dark:text-violet-400/80 bg-violet-500/[0.03] ' + (d === 9 ? 'tbl-grp-sep' : '') + '">' + d + '</th>';
    }
    for (var d = 0; d <= 9; d++) {
      c2Head += '<th class="col-grp-c2 px-1.5 py-1.5 font-medium text-amber-700/80 dark:text-amber-400/80 bg-amber-500/[0.03]">' + d + '</th>';
    }

    var body = '';
    for (var i = 0; i < rows.length; i++) {
      var k = rows[i];
      var isSel = highlightRuota && k.ruota === ruotaCode;
      var isRed = isSel || accentRuotaText;
      var rowCls = isSel ? 'draw-row-selected' : (i % 2 === 0 ? 'draw-row-odd' : 'draw-row-even');
      body += '<tr class="' + rowCls + '">';
      if (showId) body += '<td class="px-2.5 py-2 text-slate-400 dark:text-slate-500 border-r border-slate-100 dark:border-slate-800/70">' + k.id + '</td>';
      body += '<td class="sticky left-0 z-10 sticky-ruota px-2.5 py-2 font-semibold border-r border-slate-200/70 dark:border-slate-800/80 sticky-col-shadow ' + (isRed ? 'text-red-700 dark:text-red-400' : 'text-slate-900 dark:text-slate-100') + '">' + esc(k.ruota) + '</td>';
      body += '<td class="px-3 py-2 text-slate-600 dark:text-slate-400 tbl-grp-sep">' + esc(k.data) + '</td>';
      var ns = [k.n1, k.n2, k.n3, k.n4, k.n5];
      for (var j = 0; j < 5; j++) {
        var v = ns[j];
        body += '<td class="px-2 py-1.5' + (j === 4 ? ' tbl-grp-sep' : '') + '"><span class="inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold tabular-nums ' + getParityBallClass(v) + (hlSet && hlSet.has(v) ? ' ball-match-ring' : '') + '" title="' + getParityTitle(v) + '">' + v + '</span></td>';
      }
      body += '<td class="col-grp-parita px-1.5 py-1.5"><span class="' + (k.pp >= 3 ? 'parity-hi-pp' : (k.pp === 0 ? 'digit-zero' : 'digit-one')) + '">' + k.pp + '</span></td>';
      body += '<td class="col-grp-parita px-1.5 py-1.5"><span class="' + (k.pi >= 3 ? 'parity-hi-pi' : (k.pi === 0 ? 'digit-zero' : 'digit-one')) + '">' + k.pi + '</span></td>';
      body += '<td class="col-grp-parita px-1.5 py-1.5"><span class="' + (k.ip >= 3 ? 'parity-hi-ip' : (k.ip === 0 ? 'digit-zero' : 'digit-one')) + '">' + k.ip + '</span></td>';
      body += '<td class="col-grp-parita px-1.5 py-1.5 tbl-grp-sep"><span class="' + (k.ii >= 3 ? 'parity-hi-ii' : (k.ii === 0 ? 'digit-zero' : 'digit-one')) + '">' + k.ii + '</span></td>';
      body += '<td class="px-2 py-2 font-medium text-slate-800 dark:text-slate-200">' + k.vn + '</td>';
      body += '<td class="px-2 py-2 font-medium text-slate-700 dark:text-slate-300 tbl-grp-sep">' + k.vc + '</td>';
      body += '<td class="col-grp-dist px-1.5 py-2 text-slate-600 dark:text-slate-400">' + k.d1 + '</td>';
      body += '<td class="col-grp-dist px-1.5 py-2 text-slate-600 dark:text-slate-400">' + k.d2 + '</td>';
      body += '<td class="col-grp-dist px-1.5 py-2 text-slate-600 dark:text-slate-400">' + k.d3 + '</td>';
      body += '<td class="col-grp-dist px-1.5 py-2 text-slate-600 dark:text-slate-400">' + k.d4 + '</td>';
      body += '<td class="col-grp-dist px-1.5 py-2 text-slate-600 dark:text-slate-400 border-r border-sky-100 dark:border-sky-900/50">' + k.d5 + '</td>';
      body += '<td class="col-grp-dist px-1.5 py-2 ' + (k.dp >= 4 ? 'font-bold text-sky-700 dark:text-sky-300' : 'text-slate-700 dark:text-slate-300') + '">' + k.dp + '</td>';
      body += '<td class="col-grp-dist px-1.5 py-2 tbl-grp-sep ' + (k.di >= 4 ? 'font-bold text-sky-700 dark:text-sky-300' : 'text-slate-700 dark:text-slate-300') + '">' + k.di + '</td>';
      body += '<td class="col-grp-val px-1.5 py-2 text-slate-600 dark:text-slate-400">' + k.v1 + '</td>';
      body += '<td class="col-grp-val px-1.5 py-2 text-slate-600 dark:text-slate-400">' + k.v2 + '</td>';
      body += '<td class="col-grp-val px-1.5 py-2 text-slate-600 dark:text-slate-400">' + k.v3 + '</td>';
      body += '<td class="col-grp-val px-1.5 py-2 text-slate-600 dark:text-slate-400">' + k.v4 + '</td>';
      body += '<td class="col-grp-val px-1.5 py-2 text-slate-600 dark:text-slate-400 tbl-grp-sep">' + k.v5 + '</td>';
      for (var d = 0; d <= 9; d++) {
        var val = k.c1[d];
        body += '<td class="col-grp-c1 px-1 py-1.5 ' + (d === 9 ? 'tbl-grp-sep' : '') + '"><span class="' + (val >= 2 ? 'digit-repeat' : (val === 1 ? 'digit-one' : 'digit-zero')) + '">' + val + '</span></td>';
      }
      for (var d = 0; d <= 9; d++) {
        var val = k.c2[d];
        body += '<td class="col-grp-c2 px-1 py-1.5"><span class="' + (val >= 2 ? 'digit-repeat' : (val === 1 ? 'digit-one' : 'digit-zero')) + '">' + val + '</span></td>';
      }
      if (showFound) body += '<td class="px-2.5 py-2 font-bold text-red-700 dark:text-red-400 border-l border-slate-200/70 dark:border-slate-800/80">' + k.Found + '</td>';
      body += '</tr>';
    }

    return '<div class="js-draw-table-wrap rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#121721] overflow-hidden flex flex-col lg:min-h-0 shadow-sm shadow-slate-200/40 dark:shadow-none">' +
      '<div class="overflow-auto table-scroll lg:min-h-0">' +
      '<table class="w-full text-xs text-center whitespace-nowrap border-collapse">' +
      '<thead class="bg-slate-100/95 dark:bg-[#181f2c]/95 text-slate-600 dark:text-slate-300 sticky top-0 z-20 backdrop-blur border-b border-slate-200 dark:border-slate-700/80">' +
      '<tr class="border-b border-slate-200/70 dark:border-slate-800/90">' +
      (showId ? '<th rowspan="2" class="px-2.5 py-2 font-semibold border-r border-slate-200/80 dark:border-slate-800/80 align-middle">#</th>' : '') +
      '<th rowspan="2" class="sticky left-0 z-30 bg-slate-100 dark:bg-[#181f2c] px-2.5 py-2 font-semibold border-r border-slate-200/80 dark:border-slate-800/80 sticky-col-shadow align-middle" data-i18n="tblColRuota">Ruota</th>' +
      '<th rowspan="2" class="px-3 py-2 font-semibold tbl-grp-sep align-middle" data-i18n="tblColData">Data</th>' +
      '<th colspan="5" class="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 tbl-grp-sep" data-i18n="tblColNumeri">Numeri</th>' +
      '<th colspan="4" class="col-grp-parita px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-400 tbl-grp-sep bg-rose-500/[0.04]" data-i18n="tblColParita">Parità cifre</th>' +
      '<th colspan="2" class="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 tbl-grp-sep" data-i18n="tblColSomme">Somme</th>' +
      '<th colspan="7" class="col-grp-dist px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-400 tbl-grp-sep bg-sky-500/[0.05]"><span data-i18n="tblGrpDist">Distanze</span> <span class="normal-case">|c1−c2|</span></th>' +
      '<th colspan="5" class="col-grp-val px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 tbl-grp-sep bg-emerald-500/[0.05]" data-i18n="tblColValore">Valore cifre</th>' +
      '<th colspan="10" class="col-grp-c1 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-violet-700 dark:text-violet-400 tbl-grp-sep bg-violet-500/[0.05]"><span data-i18n="tblGrpDecine">Decine</span> <span class="normal-case">(c1)</span></th>' +
      '<th colspan="10" class="col-grp-c2 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400 bg-amber-500/[0.05]"><span data-i18n="tblGrpUnita">Unità</span> <span class="normal-case">(c2)</span></th>' +
      (showFound ? '<th rowspan="2" class="px-2.5 py-2 font-semibold border-l border-slate-200/80 dark:border-slate-800/80 text-red-700 dark:text-red-400 align-middle" data-i18n="tblColFound">Trovati</th>' : '') +
      '</tr><tr>' +
      '<th class="px-2 py-1.5 font-semibold text-slate-900 dark:text-white">N1</th>' +
      '<th class="px-2 py-1.5 font-semibold text-slate-900 dark:text-white">N2</th>' +
      '<th class="px-2 py-1.5 font-semibold text-slate-900 dark:text-white">N3</th>' +
      '<th class="px-2 py-1.5 font-semibold text-slate-900 dark:text-white">N4</th>' +
      '<th class="px-2 py-1.5 font-semibold text-slate-900 dark:text-white tbl-grp-sep">N5</th>' +
      '<th class="col-grp-parita px-1.5 py-1.5 font-semibold text-blue-700 dark:text-blue-400 bg-rose-500/[0.02]">PP</th>' +
      '<th class="col-grp-parita px-1.5 py-1.5 font-semibold text-emerald-700 dark:text-emerald-400 bg-rose-500/[0.02]">PI</th>' +
      '<th class="col-grp-parita px-1.5 py-1.5 font-semibold text-violet-700 dark:text-violet-400 bg-rose-500/[0.02]">IP</th>' +
      '<th class="col-grp-parita px-1.5 py-1.5 font-semibold text-red-700 dark:text-red-400 bg-rose-500/[0.02] tbl-grp-sep">II</th>' +
      '<th class="px-2 py-1.5 font-medium">&Sigma;N</th>' +
      '<th class="px-2 py-1.5 font-medium tbl-grp-sep">&Sigma;c</th>' +
      '<th class="col-grp-dist px-1.5 py-1.5 font-medium text-sky-700/80 dark:text-sky-400/80 bg-sky-500/[0.03]">d1</th>' +
      '<th class="col-grp-dist px-1.5 py-1.5 font-medium text-sky-700/80 dark:text-sky-400/80 bg-sky-500/[0.03]">d2</th>' +
      '<th class="col-grp-dist px-1.5 py-1.5 font-medium text-sky-700/80 dark:text-sky-400/80 bg-sky-500/[0.03]">d3</th>' +
      '<th class="col-grp-dist px-1.5 py-1.5 font-medium text-sky-700/80 dark:text-sky-400/80 bg-sky-500/[0.03]">d4</th>' +
      '<th class="col-grp-dist px-1.5 py-1.5 font-medium text-sky-700/80 dark:text-sky-400/80 bg-sky-500/[0.03] border-r border-sky-200/70 dark:border-sky-900/60">d5</th>' +
      '<th class="col-grp-dist px-1.5 py-1.5 font-semibold text-sky-700 dark:text-sky-300 bg-sky-500/[0.06]">dP</th>' +
      '<th class="col-grp-dist px-1.5 py-1.5 font-semibold text-sky-700 dark:text-sky-300 bg-sky-500/[0.06] tbl-grp-sep">dI</th>' +
      '<th class="col-grp-val px-1.5 py-1.5 font-medium text-emerald-700/80 dark:text-emerald-400/80 bg-emerald-500/[0.03]">v1</th>' +
      '<th class="col-grp-val px-1.5 py-1.5 font-medium text-emerald-700/80 dark:text-emerald-400/80 bg-emerald-500/[0.03]">v2</th>' +
      '<th class="col-grp-val px-1.5 py-1.5 font-medium text-emerald-700/80 dark:text-emerald-400/80 bg-emerald-500/[0.03]">v3</th>' +
      '<th class="col-grp-val px-1.5 py-1.5 font-medium text-emerald-700/80 dark:text-emerald-400/80 bg-emerald-500/[0.03]">v4</th>' +
      '<th class="col-grp-val px-1.5 py-1.5 font-medium text-emerald-700/80 dark:text-emerald-400/80 bg-emerald-500/[0.03] tbl-grp-sep">v5</th>' +
      c1Head + c2Head +
      '</tr></thead><tbody class="divide-y divide-slate-100 dark:divide-slate-800/70 font-mono tabular-nums">' + body + '</tbody></table></div></div>';
  }

  function densityControls() {
    return '<div class="flex flex-wrap items-center gap-1.5" role="group" aria-label="Controlli colonne tabella" data-i18n-aria-label="tblCtrlAria">' +
      '<div class="inline-flex items-center p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 gap-1" role="group" aria-label="Densità colonne" data-i18n-aria-label="tblDensityAria">' +
      '<button type="button" data-density-set="compact" aria-pressed="false" data-i18n="tblCompact" class="px-2.5 py-1 rounded-md text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white whitespace-nowrap cursor-pointer">Compatta</button>' +
      '<button type="button" data-density-set="full" aria-pressed="false" data-i18n="tblFull" class="px-2.5 py-1 rounded-md text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white whitespace-nowrap cursor-pointer">Tutte</button></div>' +
      '<div class="inline-flex items-center gap-1 overflow-x-auto max-w-full table-scroll" role="group" aria-label="Gruppi di colonne" data-i18n-aria-label="tblGroupsAria">' +
      '<button type="button" data-grp-toggle="parita" aria-pressed="true" data-i18n="tblGrpParita" class="grp-chip h-7 px-2 rounded-md border text-[11px] font-medium whitespace-nowrap cursor-pointer">Parità</button>' +
      '<button type="button" data-grp-toggle="dist" aria-pressed="true" data-i18n="tblGrpDist" class="grp-chip h-7 px-2 rounded-md border text-[11px] font-medium whitespace-nowrap cursor-pointer">Distanze</button>' +
      '<button type="button" data-grp-toggle="val" aria-pressed="true" data-i18n="tblGrpVal" class="grp-chip h-7 px-2 rounded-md border text-[11px] font-medium whitespace-nowrap cursor-pointer">Valore</button>' +
      '<button type="button" data-grp-toggle="c1" aria-pressed="true" data-i18n="tblGrpDecine" class="grp-chip h-7 px-2 rounded-md border text-[11px] font-medium whitespace-nowrap cursor-pointer">Decine</button>' +
      '<button type="button" data-grp-toggle="c2" aria-pressed="true" data-i18n="tblGrpUnita" class="grp-chip h-7 px-2 rounded-md border text-[11px] font-medium whitespace-nowrap cursor-pointer">Unità</button></div></div>';
  }

  function wireDensity() {
    if (typeof window.__wireTableControls === 'function') {
      window.__wireTableControls();
    }
  }

  function syncSidebar(cleanPath, title, ruotaNome) {
    document.title = 'Lotto 90 Italia — ' + title;
    var navRuota = document.getElementById('nav-ruota-name');
    if (navRuota) navRuota.textContent = ruotaNome;
    var mobRuota = document.getElementById('mobile-ruota-name');
    if (mobRuota) {
      var sp = mobRuota.querySelector('span.text-red-700') || mobRuota.lastElementChild;
      if (sp) sp.textContent = ruotaNome;
    }
    document.querySelectorAll('#app-sidebar nav a').forEach(function (a) {
      var href = a.getAttribute('href') || '';
      var act = (cleanPath === href) || (href === '/frequenze1' && cleanPath.indexOf('/frequenze') === 0);
      a.classList.toggle('nav-active-pill', act);
      a.classList.toggle('bg-slate-100', act);
      a.classList.toggle('dark:bg-slate-800/90', act);
      a.classList.toggle('text-slate-900', act);
      a.classList.toggle('dark:text-white', act);
      a.classList.toggle('text-slate-600', !act);
      a.classList.toggle('dark:text-slate-400', !act);
    });
  }

  function renderHomeOffline(main, s, sp) {
    var code = getPreferredRuotaCode(s.ruotaByCode, 'BA');
    var info = s.ruotaByCode[code];
    var latest = s.draws[s.total - 1];
    var rows = [];
    for (var i = Math.max(0, s.total - 22); i < s.total; i++) rows.push(enrichDraw(s, s.draws[i]));
    rows.reverse();

    var chips = s.ruote.map(function (r) {
      var act = r.ruota === code;
      return '<a href="/?ruota=' + encodeURIComponent(r.ruota) + '" class="px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border ' +
        (act ? 'border-red-700 dark:border-red-500 bg-red-700 dark:bg-red-600 text-white' : 'border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#121721] text-slate-600 dark:text-slate-300') + '">' + esc(r.nome) + '</a>';
    }).join('');

    main.innerHTML =
      '<div class="mb-4 shrink-0 flex flex-col xl:flex-row xl:items-end justify-between gap-4">' +
      '<div><h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Ultime estrazioni</h1>' +
      '<p class="mt-0.5 text-sm text-slate-500 dark:text-slate-400 tabular-nums">Archivio storico Lotto 90 · Ruota evidenziata: <span class="font-semibold text-red-700 dark:text-red-400">' + esc(info.nome) + ' (' + esc(code) + ')</span></p></div>' +
      densityControls('Tutte le colonne') + '</div>' +
      '<div class="mb-4 shrink-0 grid grid-cols-2 lg:grid-cols-4 gap-3">' +
      '<div class="rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#121721] px-4 py-3"><p class="text-xs text-slate-500 dark:text-slate-400">Estrazioni totali</p><p class="mt-1 font-mono text-lg font-semibold text-slate-900 dark:text-white tabular-nums">' + fmtInt(s.total) + '</p></div>' +
      '<div class="rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#121721] px-4 py-3"><p class="text-xs text-slate-500 dark:text-slate-400">Ruota preferita</p><p class="mt-1 text-lg font-semibold text-red-700 dark:text-red-400 truncate">' + esc(info.nome) + ' <span class="font-mono text-xs font-medium text-slate-500 dark:text-slate-400">' + esc(code) + '</span></p></div>' +
      '<div class="rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#121721] px-4 py-3"><p class="text-xs text-slate-500 dark:text-slate-400">Estrazioni ' + esc(code) + '</p><p class="mt-1 font-mono text-lg font-semibold text-slate-900 dark:text-white tabular-nums">' + fmtInt(s.ruotaIndex[code].length) + '</p></div>' +
      '<div class="rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#121721] px-4 py-3"><p class="text-xs text-slate-500 dark:text-slate-400">Ultima estrazione</p><p class="mt-1 font-mono text-lg font-semibold text-slate-900 dark:text-white tabular-nums">' + esc(latest ? latest.data : '—') + '</p></div></div>' +
      '<div class="mb-3 shrink-0 flex flex-col lg:flex-row lg:items-center justify-between gap-3">' +
      '<div class="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 table-scroll">' + chips + '</div>' +
      '<form id="home-verifica-form" action="/verifica" method="get" class="flex items-center gap-2 shrink-0">' +
      '<input type="hidden" name="ruota" value="' + esc(code) + '">' +
      '<input type="hidden" name="verifica_min" value="1"><input type="hidden" name="verifica_max" value="5">' +
      '<input type="text" id="verifica" name="verifica" placeholder="Verifica es. 9, 11, 27 (' + esc(code) + ')" class="h-9 w-full sm:w-56 rounded-lg border border-slate-300 dark:border-slate-700/90 bg-white dark:bg-[#0b0e14] px-3 text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:font-sans placeholder:text-slate-400">' +
      '<button type="submit" class="h-9 px-4 rounded-lg bg-slate-900 dark:bg-slate-800 dark:border dark:border-slate-700/90 text-white text-xs font-semibold whitespace-nowrap cursor-pointer">Verifica</button></form></div>' +
      renderDrawTable(rows, { showId: false, showFound: false, highlightRuota: true, ruotaCode: code }) +
      '<div class="mt-3 shrink-0 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">' + renderParityStrip() +
      '<a href="/archivio" class="font-medium text-red-700 dark:text-red-400 hover:underline whitespace-nowrap" data-i18n="openArchivioLink">Apri Archivio Completo →</a></div>';
    syncSidebar('/', 'Home', info.nome);
    wireDensity();
  }

  function renderArchivioOffline(main, s, sp) {
    var code = getPreferredRuotaCode(s.ruotaByCode, 'BA');
    var info = s.ruotaByCode[code];
    var pag = computePagination(sp, s.total, PAGE_SIZE, true);
    var start = Math.max(0, pag.selectedEnd - PAGE_SIZE);
    var rows = [];
    for (var i = start; i < pag.selectedEnd; i++) rows.push(enrichDraw(s, s.draws[i]));

    var archQuickVerifica =
      '<div class="mb-3 shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2">' +
      '<p class="text-xs text-slate-500 dark:text-slate-400">Verifica rapida su tutto l\'archivio (11 ruote) o apri le ricerche salvate:</p>' +
      '<form id="archivio-verifica-form" data-quick-verifica="1" action="/verifica" method="get" class="flex items-center gap-1.5 shrink-0 w-full sm:w-auto">' +
      '<input type="hidden" name="ruota" value="ALL"><input type="hidden" name="verifica_min" value="1"><input type="hidden" name="verifica_max" value="5">' +
      '<input type="text" name="verifica" placeholder="Verifica es. 9, 11, 27 (Tutte)" class="h-9 flex-1 sm:flex-none sm:w-52 rounded-lg border border-slate-300 dark:border-slate-700/90 bg-white dark:bg-[#0b0e14] px-3 text-xs sm:text-sm font-mono text-slate-900 dark:text-slate-100">' +
      '<button type="submit" class="h-9 px-3.5 rounded-lg bg-slate-900 dark:bg-slate-800 dark:border dark:border-slate-700/90 text-white text-xs font-semibold whitespace-nowrap cursor-pointer">Verifica</button>' +
      '<a href="/verifica?ruota=ALL#saved-checks-section" class="h-9 px-2.5 inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#121721] text-[11px] font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">Salvati</a>' +
      '</form></div>';

    main.innerHTML =
      '<div class="mb-4 shrink-0 flex flex-col sm:flex-row sm:items-end justify-between gap-3">' +
      '<div><h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white"><span data-i18n="archivioWord">Archivio</span> <span class="text-red-700 dark:text-red-400" data-i18n="archivioCompletoShort">Completo</span></h1>' +
      '<p class="mt-0.5 text-sm text-slate-500 dark:text-slate-400 tabular-nums"><span data-i18n="archSubtitleAll">Tutte le ruote · Evidenziata:</span> <span class="font-semibold text-red-700 dark:text-red-400">' + esc(info.nome) + ' (' + esc(code) + ')</span> · ' + fmtInt(s.total) + ' <span data-i18n="archDrawsSuffix">estrazioni</span></p></div>' +
      '<div class="flex flex-wrap items-center gap-2">' + densityControls('Tutte') +
      '<a href="/ruota" class="h-9 px-3.5 inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#121721] text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">' + esc(ti('archOnlyWheel', { nome: info.nome })) + '</a></div></div>' +
      archQuickVerifica +
      renderPagination(pag, '', 'top') +
      renderDrawTable(rows, { showId: true, showFound: false, highlightRuota: true, ruotaCode: code }) +
      '<div class="mt-2.5 shrink-0">' + renderParityStrip() + '</div>';
    syncSidebar('/archivio', getArchivioLabel(), info.nome);
    wireDensity();
  }

  function renderRuotaOffline(main, s, sp) {
    var code = getPreferredRuotaCode(s.ruotaByCode, 'BA');
    var info = s.ruotaByCode[code];
    var idx = s.ruotaIndex[code];
    var pag = computePagination(sp, idx.length, PAGE_SIZE, true);
    var start = Math.max(0, pag.selectedEnd - PAGE_SIZE);
    var rows = [];
    for (var i = start; i < pag.selectedEnd; i++) rows.push(enrichDraw(s, s.draws[idx.indices[i]]));

    var chips = s.ruote.map(function (r) {
      var act = r.ruota === code;
      return '<a href="/ruota?ruota=' + encodeURIComponent(r.ruota) + '" class="px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border ' +
        (act ? 'border-red-700 dark:border-red-500 bg-red-700 dark:bg-red-600 text-white' : 'border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#121721] text-slate-600 dark:text-slate-300') + '">' + esc(r.nome) + '</a>';
    }).join('');

    var ruotaQuickVerifica =
      '<form id="ruota-verifica-form" data-quick-verifica="1" action="/verifica" method="get" class="flex items-center gap-1.5 shrink-0 w-full sm:w-auto">' +
      '<input type="hidden" name="ruota" value="' + esc(code) + '"><input type="hidden" name="verifica_min" value="1"><input type="hidden" name="verifica_max" value="5">' +
      '<input type="text" name="verifica" placeholder="Verifica es. 9, 11, 27 (' + esc(code) + ')" class="h-9 flex-1 sm:flex-none sm:w-52 rounded-lg border border-slate-300 dark:border-slate-700/90 bg-white dark:bg-[#0b0e14] px-3 text-xs sm:text-sm font-mono text-slate-900 dark:text-slate-100">' +
      '<button type="submit" class="h-9 px-3.5 rounded-lg bg-slate-900 dark:bg-slate-800 dark:border dark:border-slate-700/90 text-white text-xs font-semibold whitespace-nowrap cursor-pointer">Verifica</button>' +
      '<a href="/verifica?ruota=' + encodeURIComponent(code) + '#saved-checks-section" class="h-9 px-2.5 inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#121721] text-[11px] font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">Salvati</a>' +
      '</form>';

    main.innerHTML =
      '<div class="mb-4 shrink-0 flex flex-col sm:flex-row sm:items-end justify-between gap-3">' +
      '<div><h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Ruota <span class="text-red-700 dark:text-red-400">' + esc(info.nome) + '</span></h1>' +
      '<p class="mt-0.5 text-sm text-slate-500 dark:text-slate-400 tabular-nums">Codice <span class="font-mono font-semibold text-slate-800 dark:text-slate-200">' + esc(code) + '</span> · ' + fmtInt(idx.length) + ' estrazioni archiviate</p></div>' +
      '<div class="flex flex-wrap items-center gap-2">' + densityControls('Tutte') +
      '<a href="/frequenze1?ruota=' + encodeURIComponent(code) + '" class="h-9 px-3.5 inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#121721] text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">Frequenze</a>' +
      '<a href="/configura" class="h-9 px-3.5 inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#121721] text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">Cambia ruota</a></div></div>' +
      '<div class="mb-3 shrink-0 flex flex-col lg:flex-row lg:items-center justify-between gap-3">' +
      '<div class="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 table-scroll">' + chips + '</div>' +
      ruotaQuickVerifica + '</div>' +
      renderPagination(pag, 'ruota=' + encodeURIComponent(code), 'top') +
      renderDrawTable(rows, { showId: true, showFound: false, highlightRuota: false, accentRuotaText: true, ruotaCode: code }) +
      '<div class="mt-2.5 shrink-0">' + renderParityStrip() + '</div>';
    syncSidebar('/ruota', 'Ruota ' + info.nome, info.nome);
    wireDensity();
  }

  function computeFreqOffline(s, filterCode, k) {
    var cacheKey = filterCode + ':' + k;
    if (s.freqCache[cacheKey]) return s.freqCache[cacheKey];

    var idxObj = filterCode === 'ALL' ? s.allIndex : s.ruotaIndex[filterCode];
    var len = idxObj.length;
    var indices = idxObj.indices;
    var map = new Map();
    var maxFreq = 0;

    function addCombo(key, gi) {
      var prev = map.get(key);
      if (prev) {
        prev.freq += 1;
        prev.lastIdx = gi;
        if (prev.freq > maxFreq) maxFreq = prev.freq;
      } else {
        map.set(key, { key: key, freq: 1, lastIdx: gi });
        if (1 > maxFreq) maxFreq = 1;
      }
    }

    for (var i = 0; i < len; i++) {
      var gi = indices ? indices[i] : i;
      var d = s.draws[gi];
      var a = [d.n1, d.n2, d.n3, d.n4, d.n5];
      if (k === 1) {
        addCombo(a[0], gi); addCombo(a[1], gi); addCombo(a[2], gi); addCombo(a[3], gi); addCombo(a[4], gi);
      } else if (k === 2) {
        for (var p = 0; p < 4; p++) {
          for (var q = p + 1; q < 5; q++) addCombo(a[p] * 100 + a[q], gi);
        }
      } else if (k === 3) {
        for (var p = 0; p < 3; p++) {
          for (var q = p + 1; q < 4; q++) {
            for (var t = q + 1; t < 5; t++) addCombo(a[p] * 10000 + a[q] * 100 + a[t], gi);
          }
        }
      }
    }

    var arr = Array.from(map.values());
    arr.sort(function (x, y) { return x.key - y.key; });
    var res = { rows: arr, totalCount: arr.length, maxFreq: maxFreq || 1 };
    if (k <= 2) s.freqCache[cacheKey] = res;
    return res;
  }

  function unpackKey(key, k) {
    var nums = new Array(k);
    var v = key;
    for (var i = k - 1; i >= 0; i--) {
      nums[i] = v % 100;
      v = Math.floor(v / 100);
    }
    return nums;
  }

  function renderFrequenzeOffline(main, s, sp, k) {
    var prefCode = getPreferredRuotaCode(s.ruotaByCode, 'BA');
    var qCode = (sp.get('ruota') || '').toUpperCase();
    var isAll = qCode === 'ALL';
    var filterRuota = isAll ? 'ALL' : (s.ruotaByCode[qCode] ? qCode : prefCode);
    var filterNome = isAll ? ARCHIVIO_OPTION.nome : s.ruotaByCode[filterRuota].nome;
    var rawSort = (sp.get('sort') || 'key').toLowerCase();
    var sort = rawSort === 'freq_desc' || rawSort === 'freq_asc' ? rawSort : 'key';
    var sortSuffix = sort !== 'key' ? '&sort=' + encodeURIComponent(sort) : '';
    var nextFreqSort = sort === 'freq_desc' ? 'freq_asc' : (sort === 'freq_asc' ? 'key' : 'freq_desc');

    var tabs = '';
    for (var i = 1; i <= 5; i++) {
      tabs += '<a href="/frequenze' + i + '?ruota=' + encodeURIComponent(filterRuota) + sortSuffix + '" class="px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ' +
        (k === i ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400') + '">' + i + ' ' + (i === 1 ? 'numero' : 'num.') + '</a>';
    }
    var chips = s.selectableRuote.map(function (r) {
      var act = r.ruota === filterRuota;
      return '<a href="/frequenze' + k + '?ruota=' + encodeURIComponent(r.ruota) + sortSuffix + '" class="px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border ' +
        (act ? 'border-red-700 dark:border-red-500 bg-red-700 dark:bg-red-600 text-white' : 'border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#121721] text-slate-600 dark:text-slate-300') + '">' + esc(r.nome) + '</a>';
    }).join('');

    var heading = isAll
      ? '<span data-i18n="freqHeadingPrefix" data-i18n-vars=\'{"k":' + k + '}\'>Frequenze ' + k + ' —</span> <span data-i18n="archivioWord">Archivio</span> <span class="text-red-700 dark:text-red-400" data-i18n="archivioCompletoShort">Completo</span>'
      : '<span data-i18n="freqHeadingPrefix" data-i18n-vars=\'{"k":' + k + '}\'>Frequenze ' + k + ' —</span> <span class="text-red-700 dark:text-red-400">' + esc(filterNome) + '</span>';

    if (k >= 4 || (k === 3 && isAll)) {
      main.innerHTML =
        '<div class="mb-4 shrink-0 flex flex-col sm:flex-row sm:items-end justify-between gap-4">' +
        '<div><h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">' + heading + '</h1>' +
        '<p class="mt-0.5 text-sm text-slate-500 dark:text-slate-400">Modalità offline attiva</p></div>' +
        '<div class="inline-flex max-w-full shrink-0 items-center p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 gap-1 overflow-x-auto table-scroll">' + tabs + '</div></div>' +
        '<div class="mb-3 shrink-0 flex items-center gap-1.5 overflow-x-auto pb-1 table-scroll">' + chips + '</div>' +
        '<div class="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121721] p-6 text-center">' +
        '<p class="text-sm font-semibold text-slate-900 dark:text-white">Combinazioni molto grandi non calcolate offline</p>' +
        '<p class="mt-1 text-xs text-slate-500 dark:text-slate-400">In modalità offline sono disponibili istantaneamente <strong>Frequenze 1</strong>, <strong>Frequenze 2</strong> (tutte le ruote) e <strong>Frequenze 3</strong> (singola ruota). Per questa vista ricollegati a Internet.</p></div>';
      syncSidebar('/frequenze' + k, 'Frequenze ' + k, s.ruotaByCode[prefCode].nome);
      return;
    }

    var computed = computeFreqOffline(s, filterRuota, k);
    var ordered = computed.rows.slice();
    if (sort === 'freq_desc') {
      ordered.sort(function (x, y) { return y.freq - x.freq || x.key - y.key; });
    } else if (sort === 'freq_asc') {
      ordered.sort(function (x, y) { return x.freq - y.freq || x.key - y.key; });
    }

    var pag = computePagination(sp, ordered.length, PAGE_SIZE, false);
    var offset = (pag.page - 1) * PAGE_SIZE;
    var slice = ordered.slice(offset, offset + PAGE_SIZE);
    var nCols = '';
    for (var i = 1; i <= k; i++) {
      if (i === 1) {
        nCols += '<th class="px-4 py-2.5 text-xs font-semibold text-slate-900 dark:text-white"><a href="/frequenze' + k + '?ruota=' + encodeURIComponent(filterRuota) + '" class="inline-flex items-center gap-1 hover:text-red-700 dark:hover:text-red-400"><span>N1</span>' + (sort === 'key' ? '<span class="text-red-700 dark:text-red-400">↑</span>' : '') + '</a></th>';
      } else {
        nCols += '<th class="px-4 py-2.5 text-xs font-semibold text-slate-900 dark:text-white">N' + i + '</th>';
      }
    }

    var tbody = '';
    for (var rIdx = 0; rIdx < slice.length; rIdx++) {
      var item = slice[rIdx];
      var lastDraw = s.draws[item.lastIdx];
      var nums = unpackKey(item.key, k);
      var comboSet = new Set(nums);
      var isPref = isAll && lastDraw.ruota === prefCode;
      var isRed = isPref || !isAll;
      var rowCls = isPref ? 'draw-row-selected' : (rIdx % 2 === 0 ? 'draw-row-odd' : 'draw-row-even');
      var pct = Math.max(4, Math.round((item.freq / computed.maxFreq) * 100));
      var drawPage = Math.ceil(lastDraw.id / PAGE_SIZE);

      tbody += '<tr class="' + rowCls + '">' +
        '<td class="px-4 py-2 text-slate-400 dark:text-slate-500 border-r border-slate-100 dark:border-slate-800/70">' + (offset + rIdx + 1) + '</td>' +
        '<td class="px-4 py-2 font-semibold border-r border-slate-100 dark:border-slate-800/70 ' + (isRed ? 'text-red-700 dark:text-red-400' : 'text-slate-900 dark:text-slate-100') + '">' + esc(lastDraw.ruota) + '</td>' +
        '<td class="px-4 py-2 text-slate-600 dark:text-slate-400 border-r border-slate-100 dark:border-slate-800/70">' + esc(lastDraw.data) + '</td>';
      for (var c = 0; c < k; c++) {
        tbody += '<td class="px-3 py-1.5"><span class="inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold tabular-nums ' + getParityBallClass(nums[c]) + '" title="' + getParityTitle(nums[c]) + '">' + nums[c] + '</span></td>';
      }
      var dn = [lastDraw.n1, lastDraw.n2, lastDraw.n3, lastDraw.n4, lastDraw.n5];
      var balls = dn.map(function (num) {
        return '<span class="inline-flex items-center justify-center w-6 h-6 rounded-full text-[11px] font-bold tabular-nums ' + getParityBallClass(num) + ' ' + (comboSet.has(num) ? 'ball-match-ring' : 'opacity-65') + '">' + num + '</span>';
      }).join('');
      tbody += '<td class="px-4 py-1.5 border-l border-slate-100 dark:border-slate-800/70"><div class="inline-flex items-center justify-center gap-2">' +
        '<a href="/archivio?page=' + drawPage + '" class="text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-red-700 underline decoration-slate-300 underline-offset-2">#' + lastDraw.id + '</a>' +
        '<span class="inline-flex items-center gap-1.5">' + balls + '</span></div></td>' +
        '<td class="px-4 py-2 border-l border-slate-100 dark:border-slate-800/70"><div class="flex items-center justify-end gap-2.5">' +
        '<div class="hidden sm:block w-24 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"><div class="h-full rounded-full bg-red-700/85 dark:bg-red-500/85" style="width:' + pct + '%"></div></div>' +
        '<span class="font-bold text-red-700 dark:text-red-400 min-w-[2.5rem] text-right">' + item.freq + '</span></div></td></tr>';
    }

    var sortArrow = sort === 'freq_desc' ? '↓' : (sort === 'freq_asc' ? '↑' : '↕');
    main.innerHTML =
      '<div class="mb-4 shrink-0 flex flex-col sm:flex-row sm:items-end justify-between gap-4">' +
      '<div><h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">' + heading + '</h1>' +
      '<p class="mt-0.5 text-sm text-slate-500 dark:text-slate-400 tabular-nums">Combinazioni di ' + k + ' ' + (k === 1 ? 'numero' : 'numeri') + ' · ' + fmtInt(computed.totalCount) + ' combinazioni uniche' + (isAll ? ' · Frequenza sommata su 11 ruote' : '') + '</p></div>' +
      '<div class="inline-flex max-w-full shrink-0 items-center p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 gap-1 overflow-x-auto table-scroll self-start sm:self-auto">' + tabs + '</div></div>' +
      '<div class="mb-3 shrink-0 flex items-center gap-1.5 overflow-x-auto pb-1 table-scroll">' + chips + '</div>' +
      (pag.maxPages > 1 ? renderPagination(pag, 'ruota=' + encodeURIComponent(filterRuota) + sortSuffix, 'top') : '') +
      '<div class="rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#121721] overflow-hidden flex flex-col lg:min-h-0 shadow-sm shadow-slate-200/40 dark:shadow-none">' +
      '<div class="overflow-auto table-scroll lg:min-h-0"><table class="w-full text-sm text-center whitespace-nowrap border-collapse">' +
      '<thead class="bg-slate-100/95 dark:bg-[#181f2c]/95 text-slate-600 dark:text-slate-300 sticky top-0 z-10 backdrop-blur border-b border-slate-200 dark:border-slate-700/80"><tr>' +
      '<th class="px-4 py-2.5 text-xs font-semibold border-r border-slate-200/80 dark:border-slate-800/80">#</th>' +
      '<th class="px-4 py-2.5 text-xs font-semibold border-r border-slate-200/80 dark:border-slate-800/80">' + (isAll ? 'Ruota Tutte' : 'Ruota') + '</th>' +
      '<th class="px-4 py-2.5 text-xs font-semibold border-r border-slate-200/80 dark:border-slate-800/80">Ultima data</th>' +
      nCols +
      '<th class="px-4 py-2.5 text-xs font-semibold border-l border-slate-200/80 dark:border-slate-800/80">Ultima estrazione</th>' +
      '<th class="px-4 py-2.5 text-xs font-semibold border-l border-slate-200/80 dark:border-slate-800/80 text-right w-48">' +
      '<a href="/frequenze' + k + '?ruota=' + encodeURIComponent(filterRuota) + '&sort=' + nextFreqSort + '" class="inline-flex items-center justify-end gap-1.5 hover:text-red-700 ' + (sort !== 'key' ? 'text-red-700 dark:text-red-400' : '') + '">' +
      '<span>' + (isAll ? 'Frequenza totale' : 'Frequenza') + '</span><span class="font-mono text-xs ' + (sort === 'key' ? 'opacity-50' : '') + '">' + sortArrow + '</span></a></th>' +
      '</tr></thead><tbody class="divide-y divide-slate-100 dark:divide-slate-800/70 font-mono tabular-nums text-xs sm:text-sm">' + tbody + '</tbody></table></div></div>' +
      '<div class="mt-2.5 shrink-0">' + renderParityStrip() + '</div>';
    syncSidebar('/frequenze' + k, 'Frequenze ' + k, s.ruotaByCode[prefCode].nome);
  }

  function renderVerificaOffline(main, s, sp) {
    var prefCode = getPreferredRuotaCode(s.ruotaByCode, 'BA');
    var qCode = (sp.get('ruota') || '').toUpperCase();
    var isAll = qCode === 'ALL';
    var filterRuota = isAll ? 'ALL' : (s.ruotaByCode[qCode] ? qCode : prefCode);
    var filterNome = isAll ? ARCHIVIO_OPTION.nome : s.ruotaByCode[filterRuota].nome;
    var verifica = (sp.get('verifica') || '').trim().slice(0, 128);
    var minV = sp.get('verifica_min') !== null && sp.get('verifica_min') !== '' ? Math.max(0, Math.min(5, parseInt(sp.get('verifica_min'), 10) || 0)) : 1;
    var maxV = sp.get('verifica_max') !== null && sp.get('verifica_max') !== '' ? Math.max(0, Math.min(5, parseInt(sp.get('verifica_max'), 10) || 5)) : 5;
    if (minV > maxV) { var tmp = minV; minV = maxV; maxV = tmp; }

    var tokens = verifica.split(/[\s,;]+/).filter(Boolean);
    var seen = new Set();
    var numbers = [];
    for (var i = 0; i < tokens.length; i++) {
      var n = parseInt(tokens[i], 10);
      if (Number.isInteger(n) && n >= 1 && n <= 90 && !seen.has(n)) {
        seen.add(n);
        numbers.push(n);
      }
    }
    var adjustedNotice = '';
    if (numbers.length > 0 && minV > numbers.length) {
      adjustedNotice = 'Minimo regolato automaticamente da ' + minV + ' a ' + numbers.length + ' perché hai inserito ' + numbers.length + ' ' + (numbers.length === 1 ? 'numero' : 'numeri') + '.';
      minV = numbers.length;
      if (maxV < minV) maxV = Math.min(5, numbers.length);
    }

    var t0 = performance.now();
    var matchedIdx = [];
    var matchedHits = [];
    if (numbers.length > 0) {
      var q0 = 0, q1 = 0, q2 = 0;
      for (var i = 0; i < numbers.length; i++) {
        var b = numbers[i] - 1;
        if (b < 30) q0 |= (1 << b);
        else if (b < 60) q1 |= (1 << (b - 30));
        else q2 |= (1 << (b - 60));
      }
      q0 >>>= 0; q1 >>>= 0; q2 >>>= 0;
      var idxObj = isAll ? s.allIndex : s.ruotaIndex[filterRuota];
      for (var i = 0; i < idxObj.length; i++) {
        var hits = popcount30(idxObj.m0[i] & q0) + popcount30(idxObj.m1[i] & q1) + popcount30(idxObj.m2[i] & q2);
        if (hits >= minV && hits <= maxV) {
          matchedIdx.push(idxObj.indices ? idxObj.indices[i] : i);
          matchedHits.push(hits);
        }
      }
    }
    var elapsedMs = Math.round((performance.now() - t0) * 10) / 10;
    var pag = computePagination(sp, matchedIdx.length, PAGE_SIZE, false);
    var offset = (pag.page - 1) * PAGE_SIZE;
    var rows = [];
    for (var i = offset; i < Math.min(matchedIdx.length, offset + PAGE_SIZE); i++) {
      rows.push(enrichDraw(s, s.draws[matchedIdx[i]], matchedHits[i]));
    }

    var chips = s.selectableRuote.map(function (r) {
      var act = r.ruota === filterRuota;
      return '<a href="/verifica?ruota=' + encodeURIComponent(r.ruota) + '&verifica=' + encodeURIComponent(verifica) + '&verifica_min=' + minV + '&verifica_max=' + maxV + '" class="px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 border ' +
        (act ? 'border-red-700 dark:border-red-500 bg-red-700 dark:bg-red-600 text-white' : 'border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0b0e14] text-slate-600 dark:text-slate-300') + '">' + esc(r.nome) + '</a>';
    }).join('');

    main.innerHTML =
      '<div class="mb-4 shrink-0 flex flex-col sm:flex-row sm:items-end justify-between gap-3">' +
      '<div><h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">' + (isAll ? '<span data-i18n="verHeadingPrefix">Verifica —</span> <span data-i18n="archivioWord">Archivio</span> <span class="text-red-700 dark:text-red-400" data-i18n="archivioCompletoShort">Completo</span>' : '<span data-i18n="verHeadingPrefix">Verifica —</span> <span class="text-red-700 dark:text-red-400">' + esc(filterNome) + '</span>') + '</h1>' +
      '<p class="mt-0.5 text-sm text-slate-500 dark:text-slate-400 tabular-nums"><span data-i18n="verSubtitlePrefix">Cerca quante volte compaiono i tuoi numeri su</span> <span class="font-semibold text-red-700 dark:text-red-400">' + esc(isAll ? getArchivioLabel() : filterNome) + '</span>' +
      (verifica ? ' · <span class="font-semibold text-slate-900 dark:text-white">' + fmtInt(matchedIdx.length) + ' estrazioni trovate</span> <span class="text-slate-400">(' + elapsedMs + ' ms)</span>' : '') + '</p></div>' +
      densityControls('Tutte') + '</div>' +
      '<div class="mb-4 shrink-0 rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#121721] p-4 sm:p-5">' +
      '<form id="verifica-form" action="/verifica" method="get" class="flex flex-col md:flex-row md:items-end gap-3">' +
      '<input type="hidden" name="ruota" value="' + esc(filterRuota) + '">' +
      '<div class="flex items-end gap-3"><div><label for="verifica_min" class="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Minimo</label>' +
      '<input type="number" id="verifica_min" name="verifica_min" value="' + minV + '" min="0" max="5" class="h-10 w-20 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0b0e14] px-3 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"></div>' +
      '<div><label for="verifica_max" class="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Massimo</label>' +
      '<input type="number" id="verifica_max" name="verifica_max" value="' + maxV + '" min="0" max="5" class="h-10 w-20 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0b0e14] px-3 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"></div></div>' +
      '<div class="flex-1"><label for="verifica" class="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Numeri da verificare (1–90, separati da virgola)</label>' +
      '<input type="text" id="verifica" name="verifica" value="' + esc(verifica) + '" placeholder="Es. 58, 22, 47, 49, 69" class="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0b0e14] px-3 text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:font-sans placeholder:text-slate-400"></div>' +
      '<div class="flex items-center gap-2 shrink-0"><button type="submit" class="h-10 px-5 rounded-lg bg-red-700 dark:bg-red-600 text-white text-sm font-semibold whitespace-nowrap cursor-pointer">Verifica</button></div></form>' +
      (adjustedNotice ? '<p class="mt-3 rounded-lg border border-amber-200 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">' + esc(adjustedNotice) + '</p>' : '') +
      '<div class="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto table-scroll">' + chips + '</div></div>' +
      (pag.maxPages > 1 ? renderPagination(pag, 'ruota=' + encodeURIComponent(filterRuota) + '&verifica=' + encodeURIComponent(verifica) + '&verifica_min=' + minV + '&verifica_max=' + maxV, 'top') : '') +
      renderDrawTable(rows, { showId: true, showFound: true, highlightRuota: isAll, accentRuotaText: !isAll, ruotaCode: prefCode, highlightNums: numbers }) +
      '<div class="mt-2.5 shrink-0">' + renderParityStrip() + '</div>';
    syncSidebar('/verifica', 'Verifica', s.ruotaByCode[prefCode].nome);
    wireDensity();
  }

  function renderLegendaOffline(main, s, sp) {
    var prefCode = getPreferredRuotaCode(s.ruotaByCode, 'BA');
    var qCode = (sp.get('ruota') || '').toUpperCase();
    var isAll = qCode === 'ALL';
    var filterRuota = isAll ? 'ALL' : (s.ruotaByCode[qCode] ? qCode : prefCode);
    var filterNome = isAll ? ARCHIVIO_OPTION.nome : s.ruotaByCode[filterRuota].nome;

    var idxObj = isAll ? s.allIndex : s.ruotaIndex[filterRuota];
    var pOcc = { PP: 0, PI: 0, IP: 0, II: 0 };
    var dOcc = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (var i = 0; i < idxObj.length; i++) {
      var dr = s.draws[idxObj.indices ? idxObj.indices[i] : i];
      var ns = [dr.n1, dr.n2, dr.n3, dr.n4, dr.n5];
      for (var j = 0; j < 5; j++) {
        pOcc[getParityClass(ns[j])]++;
        dOcc[s.numeriTable[ns[j]].distanza]++;
      }
    }
    var totalOcc = idxObj.length * 5 || 1;
    var latestDraw = idxObj.length ? s.draws[idxObj.indices ? idxObj.indices[idxObj.length - 1] : (idxObj.length - 1)] : null;
    var latestSet = latestDraw ? new Set([latestDraw.n1, latestDraw.n2, latestDraw.n3, latestDraw.n4, latestDraw.n5]) : new Set();

    var pNums = { PP: [], PI: [], IP: [], II: [] };
    var dNums = [[], [], [], [], [], [], [], [], [], []];
    for (var n = 1; n <= 90; n++) {
      pNums[getParityClass(n)].push(n);
      dNums[s.numeriTable[n].distanza].push(n);
    }

    var cards = PARITY_ORDER.map(function (code) {
      var meta = PARITY_META[code];
      var pct = ((pOcc[code] / totalOcc) * 100).toFixed(1);
      var balls = pNums[code].map(function (n) {
        return '<span class="inline-flex items-center justify-center w-9 h-9 rounded-full font-mono text-xs sm:text-sm font-bold tabular-nums ' + meta.ballClass + (latestSet.has(n) ? ' ball-latest-ring' : '') + '">' + n + '</span>';
      }).join('');
      return '<div class="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] p-4 sm:p-5">' +
        '<div class="mb-3.5 flex items-center justify-between gap-3"><div class="flex items-center gap-2 min-w-0">' +
        '<span class="w-3 h-3 rounded-[3px] shrink-0 ' + meta.ballClass + '"></span>' +
        '<span class="font-mono text-sm font-bold text-slate-900 dark:text-white">' + meta.code + '</span>' +
        '<span class="text-slate-400">·</span><span class="text-sm text-slate-600 dark:text-slate-300">' + meta.colorName + '</span></div>' +
        '<div class="font-mono text-xs sm:text-sm tabular-nums whitespace-nowrap"><span class="font-bold text-slate-900 dark:text-white">' + pct + '%</span> <span class="text-slate-500">(' + pNums[code].length + ')</span></div></div>' +
        '<div class="flex flex-wrap gap-2">' + balls + '</div></div>';
    }).join('');

    var maxDOcc = Math.max.apply(null, dOcc) || 1;
    var distRows = '';
    for (var d = 0; d <= 9; d++) {
      var pct = ((dOcc[d] / totalOcc) * 100).toFixed(1);
      var barPct = Math.max(4, Math.round((dOcc[d] / maxDOcc) * 100));
      var balls = dNums[d].map(function (n) {
        return '<span class="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full font-mono text-xs sm:text-sm font-bold tabular-nums ' + getParityBallClass(n) + (latestSet.has(n) ? ' ball-latest-ring' : '') + '">' + n + '</span>';
      }).join('');
      distRows += '<div class="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161c28] px-3.5 py-3 sm:px-4 sm:py-3.5">' +
        '<div class="flex items-start sm:items-center justify-between gap-3"><div class="flex items-start sm:items-center gap-3 min-w-0 flex-1">' +
        '<span class="font-mono text-sm font-bold text-sky-600 dark:text-sky-400 w-5 pt-1.5 sm:pt-0 shrink-0 tabular-nums">' + d + ':</span>' +
        '<div class="flex flex-wrap gap-1.5 sm:gap-2 min-w-0">' + balls + '</div></div>' +
        '<div class="font-mono text-xs sm:text-sm tabular-nums text-right whitespace-nowrap shrink-0 pt-1.5 sm:pt-0"><span class="font-semibold text-slate-800 dark:text-slate-200">' + pct + '%</span> <span class="hidden md:inline text-xs text-slate-400 ml-1">(' + dNums[d].length + ')</span></div></div>' +
        '<div class="mt-2.5 h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-slate-800/90 overflow-hidden"><div class="h-full rounded-full bg-sky-500 dark:bg-sky-400" style="width:' + barPct + '%"></div></div></div>';
    }

    var chips = '<a href="/legenda?ruota=ALL" class="px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border ' + (isAll ? 'border-red-700 dark:border-red-500 bg-red-700 dark:bg-red-600 text-white' : 'border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#121721] text-slate-600 dark:text-slate-300') + '" data-i18n="archivioCompleto">' + esc(getArchivioLabel()) + '</a>' +
      s.ruote.map(function (r) {
        var act = r.ruota === filterRuota;
        return '<a href="/legenda?ruota=' + encodeURIComponent(r.ruota) + '" class="px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border ' + (act ? 'border-red-700 dark:border-red-500 bg-red-700 dark:bg-red-600 text-white' : 'border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#121721] text-slate-600 dark:text-slate-300') + '">' + esc(r.nome) + '</a>';
      }).join('');

    main.innerHTML =
      '<div class="mb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">' +
      '<div><h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white"><span data-i18n="legTitle">Classi Parità Cifre</span> <span class="font-mono text-lg font-semibold text-slate-500">(PP / PI / IP / II)</span></h1>' +
      '<p class="mt-1 text-sm text-slate-500 dark:text-slate-400 tabular-nums"><span data-i18n="legSubPrefix">Tutti i 90 numeri del Lotto ·</span> <span data-i18n="legSubInc">Incidenza reale su</span> <span class="font-semibold text-red-700 dark:text-red-400">' + esc(isAll ? getArchivioLabel() : filterNome) + '</span> · ' + fmtInt(idxObj.length) + ' <span data-i18n="archDrawsSuffix">estrazioni</span></p></div>' +
      '<a href="/archivio" class="h-9 px-3.5 inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#121721] text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap self-start sm:self-auto" data-i18n="openArchivioLink">Apri Archivio Completo →</a></div>' +
      '<div class="mb-4 flex items-center gap-1.5 overflow-x-auto pb-1 table-scroll">' + chips + '</div>' +
      '<section class="rounded-2xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#121721] p-4 sm:p-6"><div class="mb-4 flex flex-wrap items-center justify-between gap-2">' +
      '<h2 class="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">Classi Parità Cifre (PP / PI / IP / II) — 1 a 90</h2>' +
      '<span class="text-xs sm:text-sm text-slate-500">Incidenza reale nelle estrazioni</span></div><div class="grid grid-cols-1 lg:grid-cols-2 gap-4">' + cards + '</div></section>' +
      '<section class="mt-5 rounded-2xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#121721] p-4 sm:p-6"><div class="mb-4 flex flex-wrap items-center justify-between gap-2">' +
      '<div><h2 class="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">Distanza <span class="font-mono">|c1 − c2| (0–9)</span> — 1 a 90</h2></div></div><div class="space-y-2.5">' + distRows + '</div></section>';
    syncSidebar('/legenda', 'Legenda PP / PI / IP / II', s.ruotaByCode[prefCode].nome);
  }

  function renderConfiguraOffline(main, s) {
    var prefCode = getPreferredRuotaCode(s.ruotaByCode, 'BA');
    var labels = s.ruote.map(function (r) {
      return '<label class="flex items-center justify-between p-3.5 rounded-lg border border-slate-200/90 dark:border-slate-800 bg-slate-50/40 dark:bg-[#181f2c]/60 cursor-pointer">' +
        '<div class="flex items-center gap-3"><input type="radio" name="ruota_id" value="' + r.id + '" data-code="' + r.ruota + '" class="accent-red-700 w-4 h-4"' + (r.ruota === prefCode ? ' checked' : '') + '>' +
        '<span class="text-sm font-semibold text-slate-900 dark:text-slate-100">' + esc(r.nome) + '</span></div>' +
        '<span class="font-mono text-xs font-medium text-slate-500">' + esc(r.ruota) + '</span></label>';
    }).join('');
    main.innerHTML =
      '<div class="max-w-4xl mx-auto"><div class="mb-6"><h1 class="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white" data-i18n="cfgTitle">Configura ruota preferita</h1>' +
      '<p class="mt-1 text-sm text-slate-500 dark:text-slate-400" data-i18n="offConfigSub">Modalità offline: la ruota scelta viene salvata localmente sul dispositivo.</p></div>' +
      '<form id="offline-config-form" class="rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#121721] p-5 sm:p-6">' +
      '<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">' + labels + '</div>' +
      '<div class="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-3">' +
      '<p id="offline-config-msg" class="text-xs font-medium text-slate-500"></p>' +
      '<button type="submit" data-i18n="cfgSaveBtn" class="h-10 px-6 rounded-lg bg-red-700 text-white text-sm font-semibold cursor-pointer">Salva Ruota</button></div></form></div>';
    syncSidebar('/configura', ti('titleConfigura'), s.ruotaByCode[prefCode].nome);
    var f = document.getElementById('offline-config-form');
    if (f) {
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var checked = f.querySelector('input[name="ruota_id"]:checked');
        if (!checked) return;
        writeRuotaCookie(checked.dataset.code);
        var info = s.ruotaByCode[checked.dataset.code];
        syncSidebar('/configura', ti('titleConfigura'), info.nome);
        var msg = document.getElementById('offline-config-msg');
        if (msg) {
          msg.className = 'text-xs font-medium text-emerald-700 dark:text-emerald-400';
          msg.textContent = ti('offConfigSaved', { nome: info.nome });
        }
      });
    }
  }

  async function renderCurrentRoute() {
    var main = document.querySelector('main');
    if (!main) return;
    var cleanPath = (window.location.pathname || '/').replace(/\.php$/i, '') || '/';
    var sp = new URLSearchParams(window.location.search);

    var supported =
      cleanPath === '/' ||
      cleanPath === '/index' ||
      cleanPath === '/archivio' ||
      cleanPath === '/ruota' ||
      /^\/frequenze[1-5]$/.test(cleanPath) ||
      cleanPath === '/verifica' ||
      cleanPath === '/legenda' ||
      cleanPath === '/configura';

    if (!supported) return;

    main.innerHTML =
      '<div class="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121721] p-8 text-center">' +
      '<p class="text-sm font-semibold text-slate-900 dark:text-white">' + esc(ti('offLoading')) + '</p>' +
      '<p class="mt-1 text-xs text-slate-500 dark:text-slate-400">' + esc(ti('offLoadingSub')) + '</p></div>';

    try {
      var s = await ensureStore();
      if (cleanPath === '/' || cleanPath === '/index') renderHomeOffline(main, s, sp);
      else if (cleanPath === '/archivio') renderArchivioOffline(main, s, sp);
      else if (cleanPath === '/ruota') renderRuotaOffline(main, s, sp);
      else if (/^\/frequenze[1-5]$/.test(cleanPath)) renderFrequenzeOffline(main, s, sp, parseInt(cleanPath.slice(-1), 10));
      else if (cleanPath === '/verifica') renderVerificaOffline(main, s, sp);
      else if (cleanPath === '/legenda') renderLegendaOffline(main, s, sp);
      else if (cleanPath === '/configura') renderConfiguraOffline(main, s);
      if (window.LottoI18n && window.LottoI18n.apply) {
        window.LottoI18n.apply(main);
      }
    } catch {
      main.innerHTML =
        '<div class="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121721] p-8 text-center">' +
        '<p class="text-sm font-semibold text-slate-900 dark:text-white">' + esc(ti('offNotCached')) + '</p>' +
        '<p class="mt-1 text-xs text-slate-500 dark:text-slate-400">' + esc(ti('offNotCachedSub')) + '</p>' +
        '<button type="button" onclick="window.location.reload()" class="mt-4 h-9 px-4 rounded-lg bg-red-700 text-white text-xs font-semibold cursor-pointer">' + esc(ti('offRetry')) + '</button></div>';
    }
  }

  // Intercept POST verifica forms while offline so they navigate via GET cleanly
  document.addEventListener('submit', function (e) {
    if (navigator.onLine !== false && !window.__LOTTO_OFFLINE) return;
    var form = e.target;
    if (!form) return;
    if (form.id === 'home-verifica-form' || form.id === 'verifica-form' || form.dataset.quickVerifica === '1') {
      e.preventDefault();
      var fd = new FormData(form);
      var qs = new URLSearchParams();
      fd.forEach(function (v, k) { qs.set(k, String(v)); });
      window.location.href = '/verifica?' + qs.toString();
    }
  }, true);

  function boot() {
    if (window.__LOTTO_OFFLINE) {
      renderCurrentRoute();
    }
  }

  window.addEventListener('lotto:langchange', function () {
    if (window.__LOTTO_OFFLINE) {
      renderCurrentRoute();
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
