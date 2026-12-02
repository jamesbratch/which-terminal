// src/lib/data.ts — build-time access to the validated content collections + display helpers.
import { getCollection } from 'astro:content';
import type { Airline, Airport, Assignment, FlightType, Source, Transfer } from './schema.ts';

export const SITE = 'https://whichterminal.com';
const AIRPORT_ORDER = ['mnl', 'bkk', 'dmk'];

export interface SiteData {
  airlines: Airline[];
  airports: Airport[];
  airlineById: Map<string, Airline>;
  airportById: Map<string, Airport>;
}

let cache: SiteData | null = null;

export async function loadData(): Promise<SiteData> {
  if (cache) return cache;
  const airlines = (await getCollection('airlines')).map((e) => e.data);
  const airports = (await getCollection('airports'))
    .map((e) => e.data)
    .sort((a, b) => AIRPORT_ORDER.indexOf(a.id) - AIRPORT_ORDER.indexOf(b.id));
  cache = {
    airlines,
    airports,
    airlineById: new Map(airlines.map((a) => [a.id, a])),
    airportById: new Map(airports.map((a) => [a.id, a])),
  };
  return cache;
}

/** Cargo operators are excluded from every page, index and the calculator. */
export const isPassenger = (a: Airline | undefined): a is Airline => !!a && a.type === 'passenger';

/** Passenger assignments at an airport, in data order, joined with their airline. */
export function passengerAssignments(data: SiteData, airport: Airport): { assignment: Assignment; airline: Airline }[] {
  return airport.assignments
    .map((assignment) => ({ assignment, airline: data.airlineById.get(assignment.airline) }))
    .filter((r): r is { assignment: Assignment; airline: Airline } => isPassenger(r.airline));
}

/** Passenger airlines that have at least one assignment (these get /airline/[slug] pages). */
export function airlinesWithPages(data: SiteData): Airline[] {
  const used = new Set(data.airports.flatMap((ap) => ap.assignments.map((a) => a.airline)));
  return data.airlines.filter((a) => isPassenger(a) && used.has(a.id));
}

/** A source is shown only when it has BOTH a URL and a checked date. */
export const isShownSource = (s: Source | undefined): s is Source => !!s && !!s.url && !!s.checkedOn;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export const flightTypeLabel = (ft: FlightType): string =>
  ft === 'domestic' ? 'Domestic' : ft === 'international' ? 'International' : '';

/** "Philippine Airlines (International)" for split rows, plain name otherwise. */
export const displayName = (airline: Airline, ft: FlightType): string =>
  ft === 'any' ? airline.name : `${airline.name} (${flightTypeLabel(ft)})`;

export const terminalById = (airport: Airport, id: string) => airport.terminals.find((t) => t.id === id);

/** Transfers (from any airport file) touching this airport, e.g. DMK also gets bkk-dmk-shuttle. */
export function transfersTouching(data: SiteData, airport: Airport): Transfer[] {
  const prefix = `${airport.iata}:`;
  return data.airports.flatMap((ap) => ap.transfers).filter((t) => t.between.some(([a, b]) => a.startsWith(prefix) || b.startsWith(prefix)));
}

export function transferById(data: SiteData, id: string): Transfer | undefined {
  return data.airports.flatMap((ap) => ap.transfers).find((t) => t.id === id);
}

export const airportPath = (airport: Airport) => `/${airport.slug}`;
export const airlinePath = (airline: Airline) => `/airline/${airline.id}`;
export const absolute = (path: string) => `${SITE}${path === '/' ? '/' : path}`;

/** Lower-cased search text for an airline row (name, aliases, IATA). */
export const searchText = (airline: Airline, ft: FlightType) =>
  [displayName(airline, ft), ...airline.aliases, airline.iata ?? ''].join(' ').toLowerCase();
