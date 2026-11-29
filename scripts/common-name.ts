/**
 * The English common name: the label, unless it is just the scientific name,
 * in which case the Wikipedia title (without a "(…)" disambiguator).
 */
export function commonName(label: string | undefined, title: string, taxon: string): string | null {
  const sci = taxon.trim().toLowerCase();
  if (label && label.trim().toLowerCase() !== sci) return label.trim();
  const t = title.replace(/\s*\(.*\)\s*$/, '').trim();
  return t && t.toLowerCase() !== sci ? t : null;
}
