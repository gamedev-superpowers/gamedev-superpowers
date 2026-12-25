import topics from '../../../data/art/topics.json';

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
