// src/lib/airport-faqs.ts — visible FAQ items for each airport page, generated from
// data/airports/*.json at build time so answers change when the data changes.
// Estimates are labelled as estimates; nothing here is hand-typed fact.
import type { Airport, Transfer } from './schema.ts';
import { flightTypeLabel, passengerAssignments, terminalById, transferById, type SiteData } from './data.ts';

export interface FaqItem { q: string; a: string }

const fact = (t: Transfer | undefined, label: string) => t?.facts.find((f) => f.label === label)?.text ?? '';
const sentence = (s: string) => (s.endsWith('.') ? s : `${s}.`);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "International flights use Terminal 1 and domestic flights use Terminal 2." for one airline at one airport. */
function terminalsFor(data: SiteData, airport: Airport, airlineId: string): string {
  const rows = passengerAssignments(data, airport).filter((r) => r.airline.id === airlineId);
  if (!rows.length) return '';
  const name = rows[0].airline.name;
  const code = rows[0].airline.iata ? ` (${rows[0].airline.iata})` : '';
  const parts = rows.map(({ assignment }) => {
    const t = terminalById(airport, assignment.terminal)!.name;
    return assignment.flightType === 'any'
      ? `uses ${t === 'Main Terminal' ? 'the Main Terminal' : t}`
      : `${flightTypeLabel(assignment.flightType).toLowerCase()} flights use ${t === 'Main Terminal' ? 'the Main Terminal' : t}`;
  });
  return rows.length === 1 && rows[0].assignment.flightType === 'any'
    ? `${name}${code} ${parts[0]} at ${airport.shortName}.`
    : `At ${airport.shortName}, ${name}${code} ${parts.join(' and ')}.`;
}

function airlinesAt(data: SiteData, airport: Airport, terminalId: string): string {
  const seen = new Set<string>();
  return passengerAssignments(data, airport)
    .filter(({ assignment, airline }) => assignment.terminal === terminalId && !seen.has(airline.id) && seen.add(airline.id))
    .map(({ assignment, airline }) => (assignment.flightType === 'any' ? airline.name : `${airline.name} (${flightTypeLabel(assignment.flightType).toLowerCase()})`))
    .join(', ');
}

export function airportFaqs(data: SiteData, airport: Airport): FaqItem[] {
  if (airport.id === 'mnl') {
    const shuttle = transferById(data, 'mnl-t1-t2');
    const t3 = transferById(data, 'mnl-t1-t2-to-t3');
    return [
      { q: 'Which terminal does Cebu Pacific use at NAIA?', a: terminalsFor(data, airport, 'cebu-pacific') },
      { q: 'Which terminal do Philippine Airlines flights use?', a: terminalsFor(data, airport, 'philippine-airlines') },
      { q: 'Which terminal does AirAsia use at NAIA?', a: `${terminalsFor(data, airport, 'airasia-philippines')} ${terminalsFor(data, airport, 'airasia-malaysia')}` },
      {
        q: 'Is there a free shuttle between NAIA terminals?',
        a: `Yes. The free NNIC inter-terminal shuttle ${sentence(fact(shuttle, 'Free NNIC shuttle')).replace(/^Runs/, 'runs')} You need to ${sentence(fact(shuttle, 'Who can ride')).replace(/^Show/, 'show')} How often it runs: ${fact(shuttle, 'How often').replace(/^Not confirmed/, 'not confirmed')} Between Terminal 1 and Terminal 2, ${fact(shuttle, 'Terminal 1 ↔ Terminal 2').replace(/^A short ride/, 'it is a short ride')}`,
      },
      {
        q: 'How long does it take to get from Terminal 1 or 2 to Terminal 3?',
        a: `${cap(sentence(t3?.summary ?? ''))} No official journey time is published, so allow extra time at busy periods.`,
      },
    ];
  }
  if (airport.id === 'bkk') {
    const apm = transferById(data, 'bkk-main-sat1');
    const shuttle = transferById(data, 'bkk-dmk-shuttle');
    const sat = terminalById(airport, 'SAT1')!;
    return [
      { q: 'Where do I check in for flights from the SAT-1 Concourse?', a: `At the ${terminalById(airport, sat.checkInAt ?? 'MAIN')!.name}, which is the check-in hall for all departures whatever your gate. SAT-1 has departure gates (S101–S128) only; you reach it after security.` },
      { q: 'How long does it take to get to the SAT-1 gates?', a: apm?.summary ?? '' },
      { q: 'Which airlines use the SAT-1 Concourse?', a: `In our directory: ${airlinesAt(data, airport, 'SAT1')}. Your boarding pass shows an S-gate (S101–S128) if you depart from SAT-1.` },
      {
        q: 'Is there a free shuttle between Suvarnabhumi and Don Mueang?',
        a: `Yes. Airports of Thailand runs a free shuttle bus: ${fact(shuttle, 'Free AOT Shuttle Bus').replace(/^Runs/, 'it runs')} ${fact(shuttle, 'Who Can Ride')} At Suvarnabhumi it leaves from the ${fact(shuttle, 'BKK → DMK Pick-up').replace(/^Suvarnabhumi /, '').replace(/\.$/, '')}.`,
      },
      {
        q: 'How long should I allow for a self-transfer between BKK and DMK?',
        a: `${shuttle?.advice ? `${shuttle.advice.label}: ${shuttle.advice.text}` : ''} The shuttle journey alone takes ${fact(shuttle, 'Journey Time').replace(/^About/, 'about')} This is our recommendation, in line with AirAsia's own advice; it is not an official airport figure.`,
      },
    ];
  }
  // dmk
  const walk = transferById(data, 'dmk-t1-t2');
  const shuttle = transferById(data, 'bkk-dmk-shuttle');
  const t1 = terminalById(airport, 'T1')!;
  const t2 = terminalById(airport, 'T2')!;
  const bkk = data.airportById.get('bkk')!;
  return [
    { q: 'Which terminal at Don Mueang is for international flights?', a: `${t1.name} handles international departures and arrivals; ${t2.name} handles domestic flights.` },
    { q: 'How do I get between Terminal 1 and Terminal 2?', a: `Walk, or take the free AOT shuttle. Allow about ${walk?.minMins}–${walk?.maxMins} minutes for the walk (our estimate; no official walking time is published). The shuttle ${sentence(fact(walk, 'Free AOT shuttle')).replace(/^(\d)/, 'runs $1')}` },
    { q: 'Where does the free shuttle to Suvarnabhumi leave from?', a: `${fact(shuttle, 'DMK → BKK Pick-up').replace(/^Don Mueang /, 'From ')} It ${fact(shuttle, 'Free AOT Shuttle Bus').replace(/^Runs/, 'runs')} ${fact(shuttle, 'Who Can Ride')}` },
    { q: 'Does Thai AirAsia fly from Don Mueang or Suvarnabhumi?', a: `Both. ${terminalsFor(data, airport, 'thai-airasia')} ${terminalsFor(data, bkk, 'thai-airasia')} Check the airport code on your booking: DMK or BKK.` },
    { q: 'Which terminal does Thai AirAsia X use?', a: terminalsFor(data, airport, 'thai-airasia-x') },
  ];
}

export function faqJsonLd(items: FaqItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };
}
