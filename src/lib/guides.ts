// src/lib/guides.ts — guide collection access with the draft rule applied.
import { getCollection, type CollectionEntry } from 'astro:content';
import { includeDrafts } from './drafts.mjs';

export type GuideEntry = CollectionEntry<'guides'>;

/** Drafts are visible in dev and preview builds only (see src/lib/drafts.mjs). */
export const draftsVisible = (): boolean => includeDrafts(import.meta.env.DEV);

/** Guides that are built in this environment, newest update first. */
export async function getGuides(): Promise<GuideEntry[]> {
  const show = draftsVisible();
  return (await getCollection('guides'))
    .filter((g) => show || !g.data.draft)
    .sort((a, b) => b.data.updated.localeCompare(a.data.updated) || a.data.title.localeCompare(b.data.title));
}

/** Published (non-draft) guides only: decides indexing of /guides and the nav links. */
export async function getPublishedGuides(): Promise<GuideEntry[]> {
  return (await getCollection('guides')).filter((g) => !g.data.draft);
}

export async function guidesForAirport(airportId: string): Promise<GuideEntry[]> {
  return (await getGuides()).filter((g) => g.data.airports.includes(airportId as 'mnl' | 'bkk' | 'dmk'));
}

export const guidePath = (g: GuideEntry) => `/guides/${g.data.slug}`;
