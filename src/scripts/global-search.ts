// src/scripts/global-search.ts — homepage search across all airports (index inlined at build).
interface Row { n: string; c: string; h: string; t: string; o: string; s: string; u: string; a: string }

const input = document.getElementById('globalSearch') as HTMLInputElement | null;
const card = document.getElementById('instantCard');
const rows: Row[] = JSON.parse(document.getElementById('globalSearchIndex')?.textContent ?? '[]');
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

let timer: ReturnType<typeof setTimeout> | undefined;
function render() {
  if (!input || !card) return;
  const q = input.value.toLowerCase().trim();
  const matches = q.length >= 2 ? rows.filter((r) => r.s.includes(q)) : [];
  if (!matches.length) {
    card.classList.remove('active');
    card.innerHTML = '';
    return;
  }
  card.innerHTML = matches
    .map((m) =>
      `<div class="instant-result-item"><div class="instant-result-row"><div>` +
      `<div class="instant-title">${esc(m.n)}</div>` +
      `<div class="instant-terminal">${esc(m.h)} — ${esc(m.t)}</div></div>` +
      (m.c ? `<span class="iata-code">${esc(m.c)}</span>` : '') + `</div>` +
      (m.o ? `<p class="instant-notes">${esc(m.o)}</p>` : '') +
      `<a class="instant-result-link" href="${esc(m.u)}?q=${encodeURIComponent(m.n)}">Open ${esc(m.h)} Directory →</a></div>`)
    .join('');
  card.classList.add('active');
}

input?.addEventListener('input', () => {
  clearTimeout(timer);
  timer = setTimeout(render, 150);
});
