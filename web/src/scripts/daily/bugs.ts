import { words } from '../words';

interface Look {
  theme: string;
  color: string;
}

/** The monsters of the Daily, one a day in this order. Each is a real kind of bug, and its words are in the same order in data/translations/. */
const looks: Look[] = [
  { theme: 'night', color: '#8d7bd8' }, // Off-by-One
  { theme: 'space', color: '#6fd3cf' }, // Null Pointer
  { theme: 'city', color: '#ff9d42' }, // Input Lag
  { theme: 'desert', color: '#e0562f' }, // Race Condition
  { theme: 'castle', color: '#ff86b2' }, // Z-Fighter
  { theme: 'snow', color: '#6aa8e8' }, // Desync
  { theme: 'cavern', color: '#74d6a0' }, // Memory Leak
  { theme: 'lab', color: '#d7a9f0' }, // Infinite Loop
  { theme: 'dawn', color: '#f3c44e' }, // Dropped Frame
  { theme: 'dusk', color: '#b48cff' }, // Heisenbug
  { theme: 'castle', color: '#ff7a5c' }, // Stack Overflow
  { theme: 'night', color: '#79c08f' }, // Softlock
];

/** `crime` says what the bug does. */
export function bugOf(day: number) {
  const index = (day - 1) % looks.length;
  const [name, crime] = words.bugs[index];
  return { ...looks[index], name, crime };
}
