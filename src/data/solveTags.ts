/** Quick after-attempt tags. Most map to a troubleshooting page in Návody (PROBLEMS ids). */
export interface SolveTag {
  id: string;
  label: string;
  /** PROBLEMS id with advice, when there is one */
  help?: string;
  good?: boolean;
}

export const SOLVE_TAGS: SolveTag[] = [
  { id: 'clean', label: 'Šlo to hladce', good: true },
  { id: 'false-set', label: 'False set', help: 'false-set' },
  { id: 'looks-set', label: 'Přemačknuté', help: 'looks-set' },
  { id: 'drop', label: 'Padala stavítka', help: 'drop' },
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
  // "hladce" and a problem exclude each other
  const good = !!tagById(id)?.good;
  return [...cur.filter((t) => !!tagById(t)?.good === good), id];
}
