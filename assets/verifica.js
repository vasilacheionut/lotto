import LottoApp from '/assets/firebase-client.js';

const meta = window.__VERIFICA_META || {};
const currentRuota = meta.filterRuota || 'BA';
const currentText = meta.verifica || '';
const currentNums = Array.isArray(meta.numbers) ? meta.numbers : [];
const currentMin = meta.verifica_min ?? 1;
const currentMax = meta.verifica_max ?? 5;
const currentMatches = Number(meta.totalMatches) || 0;

const saveBtn = document.getElementById('save-check-btn');
const saveMsg = document.getElementById('save-check-msg');
const savedSection = document.getElementById('saved-checks-section');
const savedList = document.getElementById('saved-checks-list');

const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const parityBallCls = (num) => {
  const n = Number(num);
  if (!Number.isInteger(n) || n < 1 || n > 90) return 'ball-pp';
  const c1 = Math.floor(n / 10) % 2 === 0 ? 'p' : 'i';
  const c2 = (n % 10) % 2 === 0 ? 'p' : 'i';
  return `ball-${c1}${c2}`;
};

async function renderSavedChecks() {
  if (!savedSection || !savedList) return;
  try {
    const items = await LottoApp.listSavedChecks();
    if (!items.length) {
      savedSection.classList.add('hidden');
      return;
    }
    savedSection.classList.remove('hidden');
    savedList.innerHTML = items
      .map((item) => {
        const safeText = esc(item.numbersText || '');
        const safeId = esc(item.id || '');
        const url = `/verifica?ruota=${encodeURIComponent(item.ruotaCode)}&verifica=${encodeURIComponent(item.numbersText)}&verifica_min=${encodeURIComponent(item.minMatch)}&verifica_max=${encodeURIComponent(item.maxMatch)}`;
        const nums = String(item.numbersText || '')
          .split(/[\s,;]+/)
          .map((t) => parseInt(t, 10))
          .filter((n) => Number.isInteger(n) && n >= 1 && n <= 90);
        const badges = nums.length
          ? `<span class="inline-flex flex-wrap items-center gap-1">${nums.map((n) => `<span class="inline-flex items-center justify-center w-6 h-6 rounded-full font-mono text-[11px] font-bold tabular-nums ${parityBallCls(n)}">${n}</span>`).join('')}</span>`
          : safeText;
        return `
          <div class="py-2 flex items-center justify-between gap-4 text-sm">
            <div class="flex flex-wrap items-center gap-2 min-w-0">
              <a href="${url}" class="inline-flex items-center gap-1 hover:opacity-85">${badges}</a>
              <span class="text-slate-400 dark:text-slate-600">·</span>
              <span class="text-xs text-slate-500 dark:text-slate-400">${item.ruotaCode === 'ALL' ? 'Archivio completo' : esc(item.ruotaCode)} · ${esc(item.minMatch)}–${esc(item.maxMatch)} estratti · ${esc(item.matchCount)} risultati</span>
            </div>
            <button data-del-id="${safeId}" type="button" class="text-xs font-medium text-red-700 dark:text-red-400 hover:underline shrink-0 cursor-pointer">Elimina</button>
          </div>
        `;
      })
      .join('');

    savedList.querySelectorAll('[data-del-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        try {
          await LottoApp.deleteSavedCheck(btn.dataset.delId);
          await renderSavedChecks();
        } catch (err) {
          if (saveMsg) {
            saveMsg.classList.remove('hidden', 'text-emerald-700', 'dark:text-emerald-400');
            saveMsg.classList.add('text-red-700', 'dark:text-red-400', 'break-words');
            saveMsg.textContent = err?.message || "Errore durante l'eliminazione.";
          }
          btn.disabled = false;
        }
      });
    });
  } catch (e) {
    console.error(e);
  }
}

LottoApp.onReady(({ user }) => {
  if (user) {
    if (saveBtn) saveBtn.classList.remove('hidden');
    renderSavedChecks();
  } else {
    if (saveBtn) saveBtn.classList.add('hidden');
    if (savedSection) savedSection.classList.add('hidden');
  }
});

saveBtn?.addEventListener('click', async () => {
  const prevLabel = saveBtn.textContent;
  saveBtn.disabled = true;
  saveBtn.textContent = 'Salvataggio...';
  saveMsg?.classList.remove('hidden', 'text-red-700', 'dark:text-red-400', 'text-emerald-700', 'dark:text-emerald-400');
  try {
    await LottoApp.saveCheck(currentRuota, currentText, currentNums, currentMin, currentMax, currentMatches);
    if (saveMsg) {
      saveMsg.textContent = 'Combinazione salvata nel tuo account.';
      saveMsg.classList.add('text-emerald-700', 'dark:text-emerald-400');
    }
    await renderSavedChecks();
  } catch (err) {
    if (saveMsg) {
      saveMsg.textContent = err.message || 'Errore nel salvataggio.';
      saveMsg.classList.add('text-red-700', 'dark:text-red-400', 'break-words');
    }
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = prevLabel;
  }
});

const verificaForm = document.getElementById('verifica-form');
const submitBtn = document.getElementById('verifica-submit-btn');
verificaForm?.addEventListener('submit', () => {
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Verifica...';
  }
});

const input = document.getElementById('verifica');
const minInput = document.getElementById('verifica_min');
const maxInput = document.getElementById('verifica_max');
const hintEl = document.getElementById('verifica-hint');
let debounceTimer = null;

function updateVerificaHint() {
  if (!input || !hintEl) return;
  const raw = input.value.trim();
  if (!raw) {
    hintEl.classList.add('hidden');
    return;
  }
  const tokens = raw.split(/[\s,;]+/).filter(Boolean);
  const valid = [];
  const seen = new Set();
  let invalidCount = 0;
  for (const tok of tokens) {
    const n = Number(tok);
    if (Number.isInteger(n) && n >= 1 && n <= 90) {
      if (!seen.has(n)) {
        seen.add(n);
        valid.push(n);
      }
    } else {
      invalidCount++;
    }
  }
  const minV = Number(minInput?.value ?? 1);
  const maxV = Number(maxInput?.value ?? 5);
  const parts = [`${valid.length} ${valid.length === 1 ? 'numero valido' : 'numeri validi'}`];
  if (invalidCount > 0) parts.push(`${invalidCount} fuori intervallo (1–90)`);
  if (valid.length > 0 && minV > valid.length) parts.push(`minimo verrà regolato a ${valid.length}`);
  if (minV > maxV) parts.push('minimo e massimo verranno invertiti');
  hintEl.textContent = parts.join(' · ');
  const warn = invalidCount > 0 || (valid.length > 0 && minV > valid.length);
  hintEl.classList.toggle('text-amber-700', warn);
  hintEl.classList.toggle('dark:text-amber-400', warn);
  hintEl.classList.toggle('text-slate-500', !warn);
  hintEl.classList.toggle('dark:text-slate-400', !warn);
  hintEl.classList.remove('hidden');
}

function scheduleHint() {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(updateVerificaHint, 250);
}

input?.addEventListener('input', scheduleHint);
minInput?.addEventListener('input', scheduleHint);
maxInput?.addEventListener('input', scheduleHint);

if (input && !currentText) {
  input.focus();
}
