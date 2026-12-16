// src/scripts/directory-filter.ts — progressive enhancement for the pre-rendered Airlines Index.
// Search (#airlineSearch) + terminal filter pills hide/show cards; the instant card shows
// matches built from the cards' data attributes. Supports deep links ?q= / ?search= and
// ?t= / ?terminal= (terminal id like "T1"/"SAT1" or its name like "Terminal 1").
const list = document.getElementById('airlineList');
const search = document.getElementById('airlineSearch') as HTMLInputElement | null;
const instant = document.getElementById('instantCard');
const count = document.getElementById('matchCount');
const pills = Array.from(document.querySelectorAll<HTMLButtonElement>('.filter-pill'));

if (list) {
  const cards = Array.from(list.querySelectorAll<HTMLElement>('.airline-card'));
  let filter = 'all';

  const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

  function apply() {
    const q = (search?.value ?? '').toLowerCase().trim();
    let shown = 0;
    const matches: HTMLElement[] = [];
    for (const card of cards) {
      const okQuery = !q || (card.dataset.search ?? '').includes(q);
      const okFilter = filter === 'all' || card.dataset.terminal === filter;
      card.hidden = !(okQuery && okFilter);
      if (!card.hidden) shown++;
      if (q.length >= 2 && okQuery) matches.push(card);
    }
    if (count) count.textContent = String(shown);

    if (!instant) return;
    if (!matches.length) {
      instant.classList.remove('active');
      instant.innerHTML = '';
      return;
    }
    instant.innerHTML = matches
      .map((c) => {
        const notes = c.querySelector('.airline-notes')?.textContent ?? '';
        return `<div class="instant-result-item"><div class="instant-result-row"><div>` +
          `<div class="instant-title">${esc(c.dataset.name ?? '')}</div>` +
          `<div class="instant-terminal">${esc(c.dataset.terminalName ?? '')}</div></div>` +
          (c.dataset.iata ? `<span class="iata-code">${esc(c.dataset.iata)}</span>` : '') +
          `</div>${notes ? `<p class="instant-notes">${esc(notes)}</p>` : ''}</div>`;
      })
      .join('');
    instant.classList.add('active');
  }

  function setFilter(value: string) {
    filter = value;
    for (const p of pills) {
      const on = p.dataset.filter === value;
      p.classList.toggle('active', on);
      p.setAttribute('aria-pressed', String(on));
    }
    apply();
  }

  pills.forEach((p) => p.addEventListener('click', () => setFilter(p.dataset.filter ?? 'all')));
  search?.addEventListener('input', apply);

  const params = new URLSearchParams(location.search);
  const t = (params.get('t') ?? params.get('terminal') ?? '').toLowerCase();
  if (t) {
    const pill = pills.find((p) => p.dataset.filter?.toLowerCase() === t || p.dataset.filterName?.toLowerCase() === t);
    if (pill) setFilter(pill.dataset.filter ?? 'all');
  }
  const q = params.get('q') ?? params.get('search');
  if (q && search) {
    search.value = q;
    apply();
  }
}

// Scroll cue for the filter pills: on narrow screens the row scrolls sideways, so fade the edge
// that has more pills beyond it (classes only; the CSS mask does the drawing). Browsers don't
// reliably scroll this row when a pill gets keyboard focus, so we do it on focusin, keeping the
// pill clear of the faded edges (the fade covers about the outer 18% of the row).
const pillRow = document.querySelector<HTMLElement>('.filter-scroll');
if (pillRow) {
  const updateCue = () => {
    const max = pillRow.scrollWidth - pillRow.clientWidth;
    pillRow.classList.toggle('more-right', pillRow.scrollLeft < max - 2);
    pillRow.classList.toggle('more-left', pillRow.scrollLeft > 2);
  };
  pillRow.addEventListener('scroll', updateCue, { passive: true });
  window.addEventListener('resize', updateCue);
  pillRow.addEventListener('focusin', (e) => {
    const pill = e.target as HTMLElement;
    const row = pillRow.getBoundingClientRect();
    const box = pill.getBoundingClientRect();
    const edge = row.width * 0.18;
    if (box.right > row.right - edge) pillRow.scrollLeft += box.right - (row.right - edge);
    else if (box.left < row.left + edge) pillRow.scrollLeft -= row.left + edge - box.left;
  });
  updateCue();
}
