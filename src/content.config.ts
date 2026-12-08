// Content collections: the JSON data is validated against src/lib/schema.ts at build time.
import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { airlineSchema, airportSchema, guideSchema } from './lib/schema.ts';

export const collections = {
  airlines: defineCollection({ loader: file('data/airlines.json'), schema: airlineSchema }),
  airports: defineCollection({ loader: glob({ pattern: '*.json', base: './data/airports' }), schema: airportSchema }),
  // Guides: MDX with front matter. Drafts are only built in dev/preview (src/lib/drafts.mjs).
  guides: defineCollection({ loader: glob({ pattern: '*.mdx', base: './src/content/guides' }), schema: guideSchema }),
};
