// src/lib/airport-copy.ts — page copy for each airport page (headings, meta, hero text).
// Copied from the pre-Astro pages after the Phase 1 wording fixes. Facts with sources live in
// data/airports/*.json; this file only holds presentation copy.
export interface AirportCopy {
  title: string;
  description: string;
  h1: string;
  subtext: string;
  featureTags: string[];
  searchPlaceholder: string;
  calcIntro: string;
  /** Airports selectable in this page's calculator (Bangkok pages include both airports). */
  calcAirports: string[];
  boardName: string;
  footerNote?: string;
  pillLabels?: Record<string, string>;
}

export const AIRPORT_COPY: Record<'mnl' | 'bkk' | 'dmk', AirportCopy> = {
  mnl: {
    title: 'Manila NAIA Terminal Guide & Airline Directory',
    description: 'Instant airline terminal mappings for Manila Ninoy Aquino International Airport (NAIA). Check PAL, Cebu Pacific, AirAsia, and international terminals.',
    h1: 'Manila NAIA Terminal Guide',
    subtext: 'Terminal directory, departures board (via Avionio), and inter-terminal connection tools for Ninoy Aquino International Airport (MNL).',
    featureTags: ['🔍 Airline Lookup', '⚡ Self-Transfer Calculator', '📡 Departures board (via Avionio)', '🚌 Transit Logistics'],
    searchPlaceholder: 'Search airline or flight code (e.g. Cebu, PAL, EK)...',
    calcIntro: 'Select your connecting airlines and layover window to estimate your NAIA connection risk.',
    calcAirports: ['mnl'],
    boardName: 'Manila Ninoy Aquino',
    footerNote: 'Terminal data sourced from New NAIA Infra Corp (NNIC).',
  },
  bkk: {
    title: 'Bangkok Suvarnabhumi Airport (BKK) Terminal Finder',
    description: 'Terminal and concourse guide for Bangkok Suvarnabhumi Airport (BKK). Check Main Terminal vs SAT-1 Satellite Terminal gate mappings instantly.',
    h1: 'Bangkok Suvarnabhumi Terminal Guide',
    subtext: 'Terminal directory, departures board (via Avionio), and APM satellite connection tools for Suvarnabhumi Airport (BKK).',
    featureTags: ['🔍 Airline Lookup', '⚡ Self-Transfer Calculator', '📡 Departures board (via Avionio)', '🚆 APM Train Transit'],
    searchPlaceholder: 'Search airline or flight code (e.g. Thai, TG, EK)...',
    calcIntro: 'Select your connecting airlines (at Suvarnabhumi or Don Mueang) and layover window to estimate your connection risk.',
    calcAirports: ['bkk', 'dmk'],
    boardName: 'Bangkok Suvarnabhumi',
  },
  dmk: {
    title: 'Don Mueang Airport (DMK) Terminal Finder',
    description: 'Terminal directory for Bangkok Don Mueang Airport (DMK). Find AirAsia, Nok Air, Thai Lion Air, and regional budget carrier terminals instantly.',
    h1: 'Bangkok Don Mueang Terminal Guide',
    subtext: 'Terminal directory, departures board (via Avionio), and inter-terminal connection tools for Don Mueang Airport (DMK).',
    featureTags: ['🔍 Airline Lookup', '⚡ Self-Transfer Calculator', '📡 Departures board (via Avionio)', '🚶 T1 ↔ T2 Walkway'],
    searchPlaceholder: 'Search airline or flight code (e.g. AirAsia, FD, Nok Air)...',
    calcIntro: 'Select your connecting airlines (at Don Mueang or Suvarnabhumi) and layover window to estimate your connection risk.',
    calcAirports: ['dmk', 'bkk'],
    boardName: 'Bangkok Don Mueang',
    pillLabels: { T1: 'Terminal 1 (Intl)', T2: 'Terminal 2 (Dom)' },
  },
};
