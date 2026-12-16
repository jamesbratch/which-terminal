// src/lib/schema.ts — the data model (docs/AUDIT.md §4, refined in docs/PHASE2-PLAN.md §2).
// Imported by src/content.config.ts (build-time validation) AND scripts/validate-data.ts,
// so there is exactly one definition. Keep this file free of non-erasable TS syntax
// (no enums/namespaces) so Node can run it directly with type stripping.
import { z } from 'astro/zod';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const TERMINAL_REF = /^[A-Z]{3}:[A-Z0-9]+$/; // e.g. "BKK:SAT1" (airport-qualified)

const httpsUrlOrEmpty = z
  .string()
  .refine((v) => v === '' || /^https:\/\/[^\s]+$/.test(v), 'must be empty or an https:// URL');

export const sourceKind = z.enum([
  'airport-official',
  'airline-official',
  'government',
  'news',
  'observed',
  'user-report',
  'editorial',
  '',
]);

export const sourceSchema = z
  .object({
    url: httpsUrlOrEmpty,
    title: z.string().optional(), // short label for the link, e.g. "Suvarnabhumi Airport (AOT)"
    kind: sourceKind,
    checkedOn: z.string().regex(ISO_DATE).nullable(),
    checkedBy: z.string().nullable(),
    note: z.string().optional(),
  })
  .strict();

export const statusSchema = z.enum(['confirmed', 'unverified', 'disputed']);
export const flightTypeSchema = z.enum(['domestic', 'international', 'any']);

export const airlineSchema = z
  .object({
    id: z.string().regex(SLUG),
    name: z.string().min(1),
    iata: z.string().regex(/^[A-Z0-9]{2}$/).nullable(),
    icao: z.string().regex(/^[A-Z]{3}$/).nullable(),
    type: z.enum(['passenger', 'cargo']),
    website: z.string().regex(/^https:\/\//).nullable(),
    // Optional per-airline override of the airport check-in close defaults.
    checkInCloseMins: z
      .object({
        domestic: z.number().int().positive().optional(),
        international: z.number().int().positive().optional(),
        source: sourceSchema,
      })
      .strict()
      .nullable(),
    aliases: z.array(z.string()),
    // IATA codes of airlines merged into this one (e.g. PAL Express "2P" → Philippine Airlines).
    // The weekly NAIA audit treats live-list entries with these codes as this airline, so it never
    // re-adds them as separate airlines. validate-data fails if any airline still uses one.
    mergedIata: z.array(z.string().regex(/^[A-Z0-9]{2}$/)).optional(),
    // Optional airline group (e.g. "AirAsia"): calculator dropdowns keep a family together.
    family: z.string().optional(),
    // Airline pages are noindex (and out of the sitemap) unless this is true.
    // Switch on once the page has ~150+ words of human-written content.
    indexable: z.boolean(),
  })
  .strict();

export const terminalSchema = z
  .object({
    id: z.string().regex(/^[A-Z0-9]+$/),
    name: z.string(),
    checkIn: z.boolean(),
    checkInAt: z.string().optional(), // terminal id where this terminal's flights check in (BKK SAT1 → MAIN)
    tone: z.enum(['t1', 't2', 't3']), // tag colour (presentation)
    summary: z
      .object({
        tag: z.string(),
        tagTone: z.enum(['info', 'warning', 'success']),
        role: z.string(),
        transitLabel: z.string().default('Transit Note'),
        transitText: z.string().optional(), // plain text, OR…
        transitTransfer: z.string().optional(), // …the id of a transfer whose summary is shown
        highlight: z.string(),
      })
      .strict(),
  })
  .strict();

export const transferSchema = z
  .object({
    id: z.string().regex(SLUG),
    // Unordered terminal pairs this transfer connects (airport-qualified refs).
    between: z.array(z.tuple([z.string().regex(TERMINAL_REF), z.string().regex(TERMINAL_REF)])).min(1),
    mode: z.enum(['apm', 'walk', 'shuttle', 'aot-shuttle', 'road']),
    label: z.string(), // e.g. "Terminal 1 ↔ Terminal 2"
    summary: z.string(), // one-sentence human text shown on cards/guides
    minMins: z.number().int().nonnegative().optional(),
    maxMins: z.number().int().nonnegative().optional(),
    planMins: z.number().int().positive(), // value the calculator uses for the journey itself (upper end of the range)
    // Planning allowance for waiting for a scheduled/shuttle vehicle, kept separate from the journey
    // time so pages and the calculator can show both. waitNote says where the figure comes from.
    waitMins: z.number().int().nonnegative().optional(),
    waitNote: z.string().optional(),
    facts: z.array(z.object({ label: z.string(), text: z.string() }).strict()).default([]),
    advice: z
      .object({ label: z.string(), text: z.string(), source: sourceSchema })
      .strict()
      .optional(),
    sources: z.array(sourceSchema).min(1),
    status: statusSchema,
  })
  .strict();

export const exceptionSchema = z
  .object({
    flightNumbers: z.array(z.string()).optional(),
    routes: z.array(z.string()).optional(),
    terminal: z.string(),
    note: z.string().optional(),
  })
  .strict();

export const assignmentSchema = z
  .object({
    airline: z.string().regex(SLUG),
    flightType: flightTypeSchema,
    terminal: z.string(),
    checkInTerminal: z.string().optional(),
    checkInArea: z.string().optional(),
    effectiveFrom: z.string().regex(ISO_DATE).nullable(),
    effectiveTo: z.string().regex(ISO_DATE).nullable(),
    exceptions: z.array(exceptionSchema),
    notes: z.string(),
    source: sourceSchema,
    status: statusSchema,
  })
  .strict();

export const processDefaultsSchema = z
  .object({
    deplaneMins: z.number().int().nonnegative(),
    deplaneNote: z.string().optional(),
    arrivalImmigrationMins: z.number().int().nonnegative(),
    baggageMins: z.number().int().nonnegative(),
    sameTerminalTransferMins: z.number().int().nonnegative(),
    checkInClose: z.object({ domestic: z.number().int().positive(), international: z.number().int().positive() }).strict(),
    source: sourceSchema,
  })
  .strict();

export const airportSchema = z
  .object({
    id: z.enum(['mnl', 'bkk', 'dmk']),
    iata: z.string().regex(/^[A-Z]{3}$/),
    name: z.string(),
    shortName: z.string(),
    slug: z.string().regex(SLUG),
    city: z.string(),
    country: z.string().regex(/^[A-Z]{2}$/),
    operator: z.string(),
    timezone: z.string(),
    avionioCode: z.string(),
    terminals: z.array(terminalSchema).min(1),
    transfers: z.array(transferSchema),
    processDefaults: processDefaultsSchema,
    assignments: z.array(assignmentSchema),
    faqs: z.array(z.object({ q: z.string(), a: z.string() }).strict()),
    updatedAt: z.string().regex(ISO_DATE).nullable(),
  })
  .strict();

export const guideSchema = z
  .object({
    title: z.string().min(1),
    // Optional shorter <title> for search results (the H1 keeps `title`). Max 44 characters so the
    // full "{seoTitle} — WhichTerminal" stays within about 60 characters.
    seoTitle: z.string().min(1).max(44).optional(),
    description: z.string().min(50).max(160),
    slug: z.string().regex(SLUG), // must match the file name (checked by npm run validate)
    airports: z.array(z.enum(['mnl', 'bkk', 'dmk'])).min(1),
    published: z.string().regex(ISO_DATE),
    updated: z.string().regex(ISO_DATE),
    sources: z.array(z.object({ title: z.string(), url: z.string().regex(/^https:\/\//) }).strict()).min(1),
    draft: z.boolean(),
    faqs: z.array(z.object({ q: z.string(), a: z.string() }).strict()).default([]),
  })
  .strict();

export type Source = z.infer<typeof sourceSchema>;
export type Airline = z.infer<typeof airlineSchema>;
export type Airport = z.infer<typeof airportSchema>;
export type Assignment = z.infer<typeof assignmentSchema>;
export type Transfer = z.infer<typeof transferSchema>;
export type Terminal = z.infer<typeof terminalSchema>;
export type FlightType = z.infer<typeof flightTypeSchema>;
export type Guide = z.infer<typeof guideSchema>;
