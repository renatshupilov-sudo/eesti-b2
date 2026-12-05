export type Segment = { kind: 'text'; value: string } | { kind: 'gap'; id: string };

const GAP_RE = /\{\{([a-zA-Z0-9_-]+)\}\}/g;

/** Splits "Mul on kaks {{g1}} ja üks õde." into text and gap segments. */
export function parseGapText(text: string): Segment[] {
  const segments: Segment[] = [];
  let last = 0;
  for (const match of text.matchAll(GAP_RE)) {
    const index = match.index ?? 0;
    if (index > last) segments.push({ kind: 'text', value: text.slice(last, index) });
    segments.push({ kind: 'gap', id: match[1] as string });
    last = index + match[0].length;
  }
  if (last < text.length) segments.push({ kind: 'text', value: text.slice(last) });
  return segments;
}

export function gapIdsInText(text: string): string[] {
  return parseGapText(text)
    .filter((s): s is { kind: 'gap'; id: string } => s.kind === 'gap')
    .map((s) => s.id);
}
