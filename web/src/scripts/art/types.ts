export type Picture = (context: CanvasRenderingContext2D, width: number, height: number, seconds: number) => void;
export type Repair = (context: CanvasRenderingContext2D, width: number, height: number, step: number) => void;

/** Two pictures that differ in one flaw. web/public/handbook/demos/art-drills.js draws them. */
export interface Drill {
  id: string;
  track: string;
  lesson: string;
  /** taste is a convention most viewers share, check is something that can be measured. */
  kind: 'taste' | 'check';
  scene: string;
  ask: string;
  flaw?: string;
  why: string;
  anim?: boolean;
  make(seed: number, size: number): { good: Picture; bad: Picture };
}

export interface ArtQuestion {
  id: string;
  topic: string;
  lesson: string;
  question: string;
  /** The first one is right. */
  answers: string[];
  why: string;
}

/** What art.json holds. */
export interface ArtBank {
  names: Record<string, string>;
  questions: ArtQuestion[];
}

export interface Topic {
  id: string;
  name: string;
  /** The track of its picture pairs. Not every topic has them. */
  drills?: string;
}

/** One round item. */
export interface Outcome {
  drill: Drill;
  right: boolean;
}

declare global {
  interface Window {
    ArtKit?: {
      drills: Drill[];
      repairs: Record<string, Repair>;
    };
  }
}
