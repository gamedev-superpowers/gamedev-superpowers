/** Puts values in the places a text names, as in "{done} of {all} done". */
export const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_match, key: string) => String(values[key]));
