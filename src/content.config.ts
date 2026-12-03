// Content collections: the JSON data is validated against src/lib/schema.ts at build time.
import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { airlineSchema, airportSchema } from './lib/schema.ts';

export const collections = {
  airlines: defineCollection({ loader: file('data/airlines.json'), schema: airlineSchema }),
  airports: defineCollection({ loader: glob({ pattern: '*.json', base: './data/airports' }), schema: airportSchema }),
};
