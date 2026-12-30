import { defineCollection } from 'astro:content';
import { docsLoader } from '@astrojs/starlight/loaders';
import { docsSchema } from '@astrojs/starlight/schema';

// Lesson metadata (path, access, order, icon, minutes, engineLink, concepts, cta, cover) lives in src/data/lessons/.
// MDX frontmatter only needs `title` and `description`.
export const collections = {
	docs: defineCollection({ loader: docsLoader(), schema: docsSchema() }),
};
