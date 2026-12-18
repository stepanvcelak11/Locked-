/** Quick after-attempt tags. Most map to a troubleshooting page in Návody (PROBLEMS ids). */
export interface SolveTag {
  id: string;
  label: string;
  /** PROBLEMS id with advice, when there is one */
  help?: string;
  good?: boolean;
  /** how the attempt was done, not how it went – combines with any other tag */
  method?: boolean;
}

export const SOLVE_TAGS: SolveTag[] = [
  { id: 'band', label: 'Gumička', method: true },
  { id: 'scrub', label: 'Drhnutí', method: true },
  { id: 'clean', label: 'Šlo to hladce', good: true },
  { id: 'false-set', label: 'False set', help: 'false-set' },
  { id: 'looks-set', label: 'Přemačknuté', help: 'looks-set' },
  { id: 'drop', label: 'Padala stavítka', help: 'drop' },
  { id: 'stiff-pin', label: 'Jedno stavítko tuhé', help: 'stiff-pin' },
  { id: 'all-stiff', label: 'Všechno tuhé', help: 'all-stiff' },
  { id: 'all-springy', label: 'Nic netuhlo', help: 'all-springy' },
  { id: 'back-pin', label: 'Zadní stavítko', help: 'back-pin' },
  { id: 'wrench', label: 'Napínák ujížděl', help: 'wrench' },
  { id: 'rake', label: 'Hrábě nezabraly', help: 'rake' },
  { id: 'lucky', label: 'Nevím, jak to šlo', help: 'lucky' },
];

export const tagById = (id: string) => SOLVE_TAGS.find((t) => t.id === id);

export function toggleTag(tags: string[] | undefined, id: string): string[] {
  const cur = tags ?? [];
  if (cur.includes(id)) return cur.filter((t) => t !== id);
  // "hladce" and a problem exclude each other; a method tag (gumička) goes with anything
  const tag = tagById(id);
  if (tag?.method) return [...cur, id];
  const good = !!tag?.good;
  return [...cur.filter((t) => tagById(t)?.method || !!tagById(t)?.good === good), id];
}
