export const searchTerms = (query: string) => query.toLowerCase().split(/\s+/).filter(Boolean);

export function nameMatches(r: { name: string; title: string }, terms: string[]): boolean {
  const hay = `${r.title} ${r.name}`.toLowerCase();
  return terms.length > 0 && terms.every((t) => hay.includes(t));
}

export function findInPages(pages: string[], terms: string[]): { page: number; snippet: string } | null {
  if (!terms.length) return null;
  for (let i = 0; i < pages.length; i++) {
    const text = pages[i]!.replace(/\s+/g, " ");
    const low = text.toLowerCase();
    if (!terms.every((t) => low.includes(t))) continue;
    const at = low.indexOf(terms[0]!);
    const start = Math.max(0, at - 40);
    const end = at + terms[0]!.length + 60;
    return { page: i + 1, snippet: `${start ? "…" : ""}${text.slice(start, end).trim()}${end < text.length ? "…" : ""}` };
  }
  return null;
}
