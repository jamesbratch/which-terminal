// scripts/calculator-selftest.ts — table-driven checks of src/lib/calculator.ts against the
// real data. Run as part of `npm run validate`. Expected totals are derived by hand from the
// documented defaults (deplane 15, immigration 45, bags 30, same-terminal 10, check-in 45/60)
// and the transfer planMins + waitMins; if you change those values, update the expectations here.
import { buildCalcData, calculate } from '../src/lib/calculator.ts';
import type { CalcInput, Risk } from '../src/lib/calculator.ts';
import type { Airline, Airport } from '../src/lib/schema.ts';

interface Case { name: string; input: CalcInput; required?: number; risk?: Risk; error?: RegExp; advice?: boolean }

const CASES: Case[] = [
  {
    name: 'MNL PAL intl (T1) → Cebu Pacific intl (T3), bags, 4h',
    input: { inbound: { airport: 'mnl', airline: 'philippine-airlines', type: 'international' }, outbound: { airport: 'mnl', airline: 'cebu-pacific', type: 'international' }, layoverMins: 240, checkedBags: true },
    required: 15 + 45 + 30 + 60 + 60, risk: 'moderate',
  },
  {
    name: 'BKK Thai Airways intl (MAIN) → DMK Thai AirAsia domestic (T2), bags, 3h: not feasible',
    input: { inbound: { airport: 'bkk', airline: 'thai-airways', type: 'international' }, outbound: { airport: 'dmk', airline: 'thai-airasia', type: 'domestic' }, layoverMins: 180, checkedBags: true },
    required: 15 + 45 + 30 + (120 + 30) + 45, risk: 'not-feasible', advice: true,
  },
  {
    name: 'MNL PAL intl (T1) → PAL domestic (T2), bags, 4h: shuttle ride + waiting allowance',
    input: { inbound: { airport: 'mnl', airline: 'philippine-airlines', type: 'international' }, outbound: { airport: 'mnl', airline: 'philippine-airlines', type: 'domestic' }, layoverMins: 240, checkedBags: true },
    required: 15 + 45 + 30 + (30 + 60) + 45, risk: 'high',
  },
  {
    name: 'DMK Nok Air domestic (T2) → Nok Air intl (T1), no bags, 2h',
    input: { inbound: { airport: 'dmk', airline: 'nok-air', type: 'domestic' }, outbound: { airport: 'dmk', airline: 'nok-air', type: 'international' }, layoverMins: 120, checkedBags: false },
    required: 15 + 5 + 60, risk: 'moderate',
  },
  {
    name: 'BKK Emirates intl (SAT1) → Thai Airways intl (MAIN), bags, 5h',
    input: { inbound: { airport: 'bkk', airline: 'emirates', type: 'international' }, outbound: { airport: 'bkk', airline: 'thai-airways', type: 'international' }, layoverMins: 300, checkedBags: true },
    required: 15 + 45 + 30 + 20 + 60, risk: 'low',
  },
  {
    name: 'BKK outbound at SAT1 checks in at MAIN (no APM before check-in)',
    input: { inbound: { airport: 'bkk', airline: 'thai-airways', type: 'domestic' }, outbound: { airport: 'bkk', airline: 'emirates', type: 'international' }, layoverMins: 100, checkedBags: false },
    required: 15 + 10 + 60, risk: 'high',
  },
  {
    name: 'Thai AirAsia has no international row at BKK → explicit error',
    input: { inbound: { airport: 'bkk', airline: 'thai-airasia', type: 'international' }, outbound: { airport: 'bkk', airline: 'thai-airways', type: 'domestic' }, layoverMins: 200, checkedBags: false },
    error: /no international terminal recorded for Thai AirAsia/,
  },
];

export function runCalculatorSelfTests(airlines: Airline[], airports: Airport[]): string[] {
  const data = buildCalcData(airlines, airports);
  const failures: string[] = [];
  for (const c of CASES) {
    const r = calculate(data, c.input);
    if (c.error) {
      if (r.ok || !c.error.test(r.error)) failures.push(`calculator self-test "${c.name}": expected error ${c.error}, got ${JSON.stringify(r)}`);
      continue;
    }
    if (!r.ok) { failures.push(`calculator self-test "${c.name}": unexpected error "${r.error}"`); continue; }
    if (c.required !== undefined && r.requiredMins !== c.required) failures.push(`calculator self-test "${c.name}": required ${r.requiredMins}, expected ${c.required}`);
    if (c.risk && r.risk !== c.risk) failures.push(`calculator self-test "${c.name}": risk ${r.risk}, expected ${c.risk}`);
    if (c.advice && !r.advice.length) failures.push(`calculator self-test "${c.name}": expected transfer advice`);
  }
  return failures;
}
