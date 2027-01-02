import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import topics from '../../../data/art/topics.json';
import { posterUrl, stillUrl } from './handbook';
import { url } from './site';

export interface ArtTopic {
  id: string;
  name: string;
  drills?: string;
  chapters: string[];
  lessons?: string[];
}

export const artTopics = topics as ArtTopic[];

/** The anchor an item gets on the art pages, so the search can link straight to it. */
export const artAnchor = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** The topic whose picture practice covers this lesson, if there is one. */
export const artPracticeFor = (slug: string, chapterId: string): ArtTopic | undefined =>
  artTopics.find((topic) => topic.drills && (topic.chapters.includes(chapterId) || (topic.lessons ?? []).includes(slug)));

/** A picture that tools/studio_art.py draws for the studio, by its name without an ending. */
export const studioPicture = (name: string) => url(`art/studio/${name}.webp`);

/** The sharpest still available for an art lesson: art/stills (1120px/960px), then stills, then posters. */
export function artStillUrl(slug: string): string {
  if (existsSync(resolve(`public/art/stills/${slug}.webp`))) return url(`art/stills/${slug}.webp`);
  return stillUrl(slug) ?? posterUrl(slug) ?? '';
}
