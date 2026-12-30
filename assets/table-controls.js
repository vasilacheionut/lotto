(function () {
  // Selective table column-group controller (shared across SSR and offline views)
  var GROUPS = ['parita', 'dist', 'val', 'c1', 'c2'];
  var DEFAULT_FULL = { parita: true, dist: true, val: true, c1: true, c2: true };
  var DEFAULT_COMPACT = { parita: true, dist: false, val: false, c1: false, c2: false };

  function loadTableGroups() {
    try {
      var raw = JSON.parse(localStorage.getItem('lotto_table_groups') || 'null');
      if (raw && typeof raw === 'object') {
        var out = {};
        GROUPS.forEach(function (g) {
          out[g] = raw[g] !== false;
        });
        return out;
      }
      var legacy = localStorage.getItem('lotto_table_density');
      if (legacy === 'compact') return Object.assign({}, DEFAULT_COMPACT);
      if (legacy === 'full') return Object.assign({}, DEFAULT_FULL);
    } catch (e) {}
    return window.innerWidth < 1024 ? Object.assign({}, DEFAULT_COMPACT) : Object.assign({}, DEFAULT_FULL);
  }

  function saveTableGroups(state) {
    try {
      localStorage.setItem('lotto_table_groups', JSON.stringify(state));
    } catch (e) {}
  }

  function applyTableGroups(state) {
    var tables = document.querySelectorAll('.js-draw-table-wrap');
    tables.forEach(function (el) {
      el.classList.remove('table-compact');
      GROUPS.forEach(function (g) {
        el.classList.toggle('hide-grp-' + g, !state[g]);
      });
    });

    var allOn = GROUPS.every(function (g) {
      return !!state[g];
    });
    var isCompact = state.parita && !state.dist && !state.val && !state.c1 && !state.c2;

    document.querySelectorAll('[data-density-set]').forEach(function (btn) {
      var mode = btn.getAttribute('data-density-set');
      var active = (mode === 'full' && allOn) || (mode === 'compact' && isCompact);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.classList.toggle('bg-white', active);
      btn.classList.toggle('dark:bg-slate-700', active);
      btn.classList.toggle('text-slate-900', active);
      btn.classList.toggle('dark:text-white', active);
      btn.classList.toggle('shadow-sm', active);
      btn.classList.toggle('text-slate-600', !active);
      btn.classList.toggle('dark:text-slate-400', !active);
    });

    document.querySelectorAll('[data-grp-toggle]').forEach(function (chip) {
      var g = chip.getAttribute('data-grp-toggle');
      var on = !!state[g];
      chip.setAttribute('aria-pressed', on ? 'true' : 'false');
      chip.classList.toggle('border-red-600/50', on);
      chip.classList.toggle('dark:border-red-500/50', on);
      chip.classList.toggle('bg-red-50', on);
      chip.classList.toggle('dark:bg-red-950/40', on);
      chip.classList.toggle('text-red-700', on);
      chip.classList.toggle('dark:text-red-300', on);
      chip.classList.toggle('border-slate-200', !on);
      chip.classList.toggle('dark:border-slate-700/80', !on);
      chip.classList.toggle('bg-white', !on);
      chip.classList.toggle('dark:bg-[#121721]', !on);
      chip.classList.toggle('text-slate-500', !on);
      chip.classList.toggle('dark:text-slate-400', !on);
    });
  }

  window.__wireTableControls = function () {
    var state = loadTableGroups();
    applyTableGroups(state);
    document.querySelectorAll('[data-density-set]').forEach(function (btn) {
      if (btn.dataset.wired) return;
      btn.dataset.wired = '1';
      btn.addEventListener('click', function () {
        var next = btn.getAttribute('data-density-set') === 'compact'
          ? Object.assign({}, DEFAULT_COMPACT)
          : Object.assign({}, DEFAULT_FULL);
        state = next;
        saveTableGroups(state);
        applyTableGroups(state);
      });
    });
    document.querySelectorAll('[data-grp-toggle]').forEach(function (chip) {
      if (chip.dataset.wired) return;
      chip.dataset.wired = '1';
      chip.addEventListener('click', function () {
        var g = chip.getAttribute('data-grp-toggle');
        if (!g) return;
        state[g] = !state[g];
        saveTableGroups(state);
        applyTableGroups(state);
      });
    });
  };

  if (document.querySelector('.js-draw-table-wrap')) {
    window.__wireTableControls();
  }
})();
