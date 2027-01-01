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

/** Order of the four repair exercises on the Fix it page. */
export const FIX_ORDER = ['character', 'landscape', 'poster', 'card'] as const;

/** Terms that cycle on the Words door of the Art studio hub (matched against English terms). */
export const DOOR_TERMS = ['Notan', 'Chiaroscuro', 'Rim light', 'Silhouette', 'Sfumato', 'Negative space', 'Contrapposto'] as const;

/** Maps each flaw in data/art/flaws.json (by index) to its cover cause and per-cause drill ids. */
export const FLAW_VISUALS: readonly { cover: number; drills: readonly (string | null)[] }[] = [
  { cover: 0, drills: ['values-flat', 'frontal-light', null, 'atmosphere'] },
  { cover: 1, drills: [null, 'black-shadow', null, null] },
  { cover: 2, drills: ['oversaturated', 'equal-shares', 'hue-soup', null] },
  { cover: 0, drills: ['card-align', 'card-spacing', 'poster-fonts', 'poster-hierarchy'] },
  { cover: 0, drills: ['clutter', null, null, 'crowded'] },
  { cover: 0, drills: ['equal-sizes', 'even-rhythm', 'no-focus', null] },
  { cover: 3, drills: [null, null, 'edge-everywhere', 'tangent'] },
  { cover: 0, drills: ['no-contact', 'shadow-direction', null, null] },
  { cover: 0, drills: [null, null, null, null] },
  { cover: 0, drills: ['stiff', null, null, 'hidden-action'] },
  { cover: 0, drills: ['eye-line', null, null, null] },
  { cover: 1, drills: ['linear-motion', 'no-settle', 'straight-swing', null] },
  { cover: 2, drills: [null, 'card-leading', 'card-contrast', null] },
  { cover: 0, drills: [null, null, null, null] },
  { cover: 0, drills: [null, null, null, null] },
  { cover: 0, drills: [null, null, null, null] },
];

/** The sharpest still available for an art lesson: art/stills (1120px/960px), then stills, then posters. */
export function artStillUrl(slug: string): string {
  if (existsSync(resolve(`public/art/stills/${slug}.webp`))) return url(`art/stills/${slug}.webp`);
  return stillUrl(slug) ?? posterUrl(slug) ?? '';
}
