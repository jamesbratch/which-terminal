// src/scripts/calculator-ui.ts — wires each [data-calculator] form to the pure model.
import { calculate, type CalcData, type CalcResult, type TripType } from '../lib/calculator.ts';

interface Group { id: string; label: string; options: { value: string; label: string }[] }
interface Scope { id: string; label: string; airports: string[] }

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const BADGE: Record<string, string> = {
  'not-feasible': '⛔ Not feasible',
  high: '🔴 Estimated risk: High',
  moderate: '🟠 Estimated risk: Moderate',
  low: '🟢 Estimated risk: Low',
};
const TITLE: Record<string, string> = {
  'not-feasible': 'Connection not feasible',
  high: 'Very tight connection',
  moderate: 'Feasible, but move quickly',
  low: 'Comfortable connection window',
};

function describe(r: Extract<CalcResult, { ok: true }>, layover: number): string {
  if (r.risk === 'not-feasible') return `Your ${layover} min layover is ${Math.abs(r.bufferMins)} min shorter than the estimated ${r.requiredMins} min this transfer needs.`;
  if (r.risk === 'high') return `Only ${r.bufferMins} min of slack. A late arrival, traffic or passport queues could break this connection.`;
  return `About ${r.bufferMins} min of slack.`;
}

for (const form of document.querySelectorAll<HTMLFormElement>('form[data-calculator]')) {
  const payload = JSON.parse(document.getElementById(form.dataset.calcJson ?? '')?.textContent ?? '{}') as { calc: CalcData; groups: Group[] };
  const section = form.closest('section')!;
  const q = <T extends HTMLElement>(role: string) => section.querySelector<T>(`[data-role="${role}"]`)!;
  const scopes: Scope[] | null = form.dataset.scopes ? JSON.parse(form.dataset.scopes) : null;

  function fillAirlines(select: HTMLSelectElement, airportIds: string[]) {
    const groups = payload.groups.filter((g) => airportIds.includes(g.id));
    const opts = (g: Group) => g.options.map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('');
    select.innerHTML = '<option value="">-- Select airline --</option>' +
      (groups.length > 1 ? groups.map((g) => `<optgroup label="${esc(g.label)}">${opts(g)}</optgroup>`).join('') : groups.map(opts).join(''));
  }

  if (scopes) {
    const scopeSel = q<HTMLSelectElement>('scope');
    scopeSel.addEventListener('change', () => {
      const s = scopes.find((x) => x.id === scopeSel.value) ?? scopes[0];
      fillAirlines(q<HTMLSelectElement>('in-airline'), s.airports);
      fillAirlines(q<HTMLSelectElement>('out-airline'), s.airports);
      q<HTMLElement>('result').hidden = true;
    });
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const result = q<HTMLElement>('result');
    const [inAirport, inAirline] = q<HTMLSelectElement>('in-airline').value.split(':');
    const [outAirport, outAirline] = q<HTMLSelectElement>('out-airline').value.split(':');
    const hours = Math.min(48, Math.max(0, parseInt(q<HTMLInputElement>('hours').value, 10) || 0));
    const mins = Math.min(59, Math.max(0, parseInt(q<HTMLInputElement>('mins').value, 10) || 0));
    const layover = hours * 60 + mins;

    const r = calculate(payload.calc, {
      inbound: { airport: inAirport ?? '', airline: inAirline ?? '', type: q<HTMLSelectElement>('in-type').value as TripType },
      outbound: { airport: outAirport ?? '', airline: outAirline ?? '', type: q<HTMLSelectElement>('out-type').value as TripType },
      layoverMins: layover,
      checkedBags: q<HTMLInputElement>('bags').checked,
    });

    result.hidden = false;
    if (!r.ok) {
      result.dataset.risk = 'error';
      q('badge').textContent = 'Check your input';
      q('title').textContent = r.error;
      q('desc').textContent = '';
      q('breakdown').innerHTML = '';
      return;
    }
    result.dataset.risk = r.risk;
    q('badge').textContent = BADGE[r.risk];
    q('title').textContent = TITLE[r.risk];
    q('desc').textContent = describe(r, layover);

    const rows = r.steps.map((s) =>
      `<li><span>${esc(s.label)}${s.detail ? `<span class="calc-step-detail">${esc(s.detail)}</span>` : ''}</span><span>${s.mins} min</span></li>`);
    rows.push(r.bufferMins >= 0
      ? `<li><span>Buffer</span><span>${r.bufferMins} min</span></li>`
      : `<li><span>Short by</span><span>${Math.abs(r.bufferMins)} min</span></li>`);
    q('breakdown').innerHTML =
      `<strong>Estimated timeline (${r.requiredMins} min needed of your ${layover} min):</strong>` +
      `<ol class="calc-timeline">${rows.join('')}</ol>` +
      r.advice.map((a) => `<p>${esc(a)}</p>`).join('') +
      `<p class="calc-note">This is an estimate based on typical times. Always check your airlines' check-in deadlines.</p>`;
  });
}
