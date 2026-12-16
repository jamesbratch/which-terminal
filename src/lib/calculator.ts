// src/lib/calculator.ts — self-transfer timeline model (pure: no DOM, no Astro imports).
// Used at build time (to produce the compact data inlined into pages, and by the validate
// self-tests) and bundled into the browser by src/scripts/calculator-ui.ts.
//
// Critical path from landing to the outbound check-in deadline:
//   deplane → arrival immigration (if inbound international) → baggage (if checked bags)
//   → transfer (same terminal, terminal pair, or BKK↔DMK; shortest path over `transfers`)
//   → check-in close (airline override, else airport default, by outbound flight type)
// Departure security/emigration happen after check-in, so they're covered by the deadline.
import type { Airline, Airport, FlightType } from './schema.ts';

export type TripType = Exclude<FlightType, 'any'>;

export interface CalcData {
  airports: Record<string, {
    iata: string;
    shortName: string;
    terminals: Record<string, { name: string; checkInAt?: string }>;
    defaults: {
      deplaneMins: number;
      arrivalImmigrationMins: number;
      baggageMins: number;
      sameTerminalTransferMins: number;
      checkInClose: Record<TripType, number>;
    };
  }>;
  airlines: Record<string, { name: string; iata: string | null; checkInClose?: Partial<Record<TripType, number>> }>;
  /** [airportId, airlineId, flightType, terminalId] */
  assignments: [string, string, FlightType, string][];
  transfers: { id: string; label: string; summary: string; planMins: number; waitMins?: number; waitNote?: string; between: [string, string][]; advice?: string }[];
}

export interface CalcInput {
  inbound: { airport: string; airline: string; type: TripType };
  outbound: { airport: string; airline: string; type: TripType };
  layoverMins: number;
  checkedBags: boolean;
}

export interface Step { key: 'deplane' | 'immigration' | 'baggage' | 'transfer' | 'wait' | 'checkin'; label: string; mins: number; detail?: string }

export type Risk = 'not-feasible' | 'high' | 'moderate' | 'low';

export type CalcResult =
  | { ok: true; steps: Step[]; requiredMins: number; bufferMins: number; risk: Risk;
      inboundTerminal: string; outboundTerminal: string; advice: string[] }
  | { ok: false; error: string };

/** Build the compact, browser-safe dataset for a set of airports (passenger airlines only). */
export function buildCalcData(airlines: Airline[], airports: Airport[]): CalcData {
  const passenger = new Map(airlines.filter((a) => a.type === 'passenger').map((a) => [a.id, a]));
  const ids = new Set(airports.map((a) => a.iata));
  const data: CalcData = { airports: {}, airlines: {}, assignments: [], transfers: [] };
  for (const ap of airports) {
    const d = ap.processDefaults;
    data.airports[ap.id] = {
      iata: ap.iata,
      shortName: ap.shortName,
      terminals: Object.fromEntries(ap.terminals.map((t) => [t.id, t.checkInAt ? { name: t.name, checkInAt: t.checkInAt } : { name: t.name }])),
      defaults: {
        deplaneMins: d.deplaneMins,
        arrivalImmigrationMins: d.arrivalImmigrationMins,
        baggageMins: d.baggageMins,
        sameTerminalTransferMins: d.sameTerminalTransferMins,
        checkInClose: { ...d.checkInClose },
      },
    };
    for (const as of ap.assignments) {
      const al = passenger.get(as.airline);
      if (!al) continue;
      data.assignments.push([ap.id, al.id, as.flightType, as.terminal]);
      if (!data.airlines[al.id]) {
        const o = al.checkInCloseMins;
        const close: Partial<Record<TripType, number>> = {};
        if (o?.domestic) close.domestic = o.domestic;
        if (o?.international) close.international = o.international;
        data.airlines[al.id] = Object.keys(close).length ? { name: al.name, iata: al.iata, checkInClose: close } : { name: al.name, iata: al.iata };
      }
    }
    for (const tr of ap.transfers) {
      // Only include transfers whose both ends are inside this dataset's airports.
      const pairs = tr.between.filter(([a, b]) => ids.has(a.split(':')[0]) && ids.has(b.split(':')[0]));
      if (!pairs.length) continue;
      data.transfers.push({
        id: tr.id, label: tr.label, summary: tr.summary, planMins: tr.planMins, between: pairs,
        ...(tr.waitMins ? { waitMins: tr.waitMins, ...(tr.waitNote ? { waitNote: tr.waitNote } : {}) } : {}),
        ...(tr.advice ? { advice: `${tr.advice.label}: ${tr.advice.text}` } : {}),
      });
    }
  }
  return data;
}

/** Terminal id for an airline at an airport for a flight type: exact match first, then "any". */
export function resolveTerminal(data: CalcData, airport: string, airline: string, type: TripType): string | null {
  const rows = data.assignments.filter(([ap, al]) => ap === airport && al === airline);
  return (rows.find((r) => r[2] === type) ?? rows.find((r) => r[2] === 'any'))?.[3] ?? null;
}

/** Shortest path between two airport-qualified terminal refs (e.g. "BKK:SAT1" → "DMK:T2"). */
export function transferPath(data: CalcData, from: string, to: string): { mins: number; legs: CalcData['transfers'] } | null {
  if (from === to) return { mins: 0, legs: [] };
  const edges = new Map<string, { to: string; tr: CalcData['transfers'][number] }[]>();
  const add = (a: string, b: string, tr: CalcData['transfers'][number]) => {
    if (!edges.has(a)) edges.set(a, []);
    edges.get(a)!.push({ to: b, tr });
  };
  for (const tr of data.transfers) for (const [a, b] of tr.between) { add(a, b, tr); add(b, a, tr); }
  const dist = new Map<string, number>([[from, 0]]);
  const prev = new Map<string, { node: string; tr: CalcData['transfers'][number] }>();
  const open = new Set<string>([from]);
  while (open.size) {
    let node = '';
    let best = Infinity;
    for (const n of open) if ((dist.get(n) ?? Infinity) < best) { best = dist.get(n)!; node = n; }
    open.delete(node);
    if (node === to) break;
    for (const e of edges.get(node) ?? []) {
      const nd = best + e.tr.planMins + (e.tr.waitMins ?? 0);
      if (nd < (dist.get(e.to) ?? Infinity)) { dist.set(e.to, nd); prev.set(e.to, { node, tr: e.tr }); open.add(e.to); }
    }
  }
  if (!dist.has(to)) return null;
  const legs: CalcData['transfers'] = [];
  for (let n = to; n !== from; n = prev.get(n)!.node) legs.unshift(prev.get(n)!.tr);
  return { mins: dist.get(to)!, legs };
}

export function riskFor(bufferMins: number): Risk {
  if (bufferMins < 0) return 'not-feasible';
  if (bufferMins < 20) return 'high';
  if (bufferMins < 50) return 'moderate';
  return 'low';
}

const TYPE_LABEL: Record<TripType, string> = { domestic: 'domestic', international: 'international' };

export function calculate(data: CalcData, input: CalcInput): CalcResult {
  const inAp = data.airports[input.inbound.airport];
  const outAp = data.airports[input.outbound.airport];
  const inAl = data.airlines[input.inbound.airline];
  const outAl = data.airlines[input.outbound.airline];
  if (!inAp || !outAp || !inAl || !outAl) return { ok: false, error: 'Please choose both airlines.' };
  if (!Number.isFinite(input.layoverMins) || input.layoverMins < 0) return { ok: false, error: 'Please enter a valid layover time.' };

  const inT = resolveTerminal(data, input.inbound.airport, input.inbound.airline, input.inbound.type);
  if (!inT) return { ok: false, error: `We have no ${TYPE_LABEL[input.inbound.type]} terminal recorded for ${inAl.name} at ${inAp.shortName}.` };
  const outT = resolveTerminal(data, input.outbound.airport, input.outbound.airline, input.outbound.type);
  if (!outT) return { ok: false, error: `We have no ${TYPE_LABEL[input.outbound.type]} terminal recorded for ${outAl.name} at ${outAp.shortName}.` };

  const fromRef = `${inAp.iata}:${inT}`;
  const checkInTerminal = outAp.terminals[outT]?.checkInAt ?? outT;
  const toRef = `${outAp.iata}:${checkInTerminal}`;
  const d = inAp.defaults;

  const steps: Step[] = [{ key: 'deplane', label: 'Deplane', mins: d.deplaneMins }];
  if (input.inbound.type === 'international') steps.push({ key: 'immigration', label: 'Arrival immigration', mins: d.arrivalImmigrationMins });
  if (input.checkedBags) steps.push({ key: 'baggage', label: 'Baggage reclaim', mins: d.baggageMins });

  const inName = inAp.terminals[inT]?.name ?? inT;
  const outName = outAp.terminals[checkInTerminal]?.name ?? checkInTerminal;
  const where = (ap: CalcData['airports'][string], name: string) => (input.inbound.airport === input.outbound.airport ? name : `${ap.iata} ${name}`);
  if (fromRef === toRef) {
    steps.push({ key: 'transfer', label: `Transfer within ${where(inAp, inName)}`, mins: d.sameTerminalTransferMins });
  } else {
    const path = transferPath(data, fromRef, toRef);
    if (!path) return { ok: false, error: `We have no transfer route recorded from ${inAp.iata} ${inName} to ${outAp.iata} ${outName}.` };
    // Journey time and waiting allowance are separate steps, so the result shows both.
    const waitMins = path.legs.reduce((n, l) => n + (l.waitMins ?? 0), 0);
    steps.push({ key: 'transfer', label: `Transfer ${where(inAp, inName)} → ${where(outAp, outName)}`, mins: path.mins - waitMins, detail: path.legs.map((l) => l.label).join(' + ') });
    if (waitMins > 0) {
      const notes = path.legs.filter((l) => l.waitMins && l.waitNote).map((l) => l.waitNote!);
      steps.push({ key: 'wait', label: 'Waiting for the shuttle (planning allowance)', mins: waitMins, ...(notes.length ? { detail: notes.join(' ') } : {}) });
    }
  }

  const close = outAl.checkInClose?.[input.outbound.type] ?? outAp.defaults.checkInClose[input.outbound.type];
  steps.push({ key: 'checkin', label: `Check-in closes before ${TYPE_LABEL[input.outbound.type]} departure`, mins: close });

  const requiredMins = steps.reduce((n, s) => n + s.mins, 0);
  const bufferMins = Math.round(input.layoverMins) - requiredMins;
  const advice: string[] = [];
  if (fromRef !== toRef) {
    for (const leg of transferPath(data, fromRef, toRef)?.legs ?? []) if (leg.advice && !advice.includes(leg.advice)) advice.push(leg.advice);
  }
  return { ok: true, steps, requiredMins, bufferMins, risk: riskFor(bufferMins), inboundTerminal: fromRef, outboundTerminal: `${outAp.iata}:${outT}`, advice };
}
