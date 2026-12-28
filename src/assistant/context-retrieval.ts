export type ContextRow = Record<string, unknown>;

const STOP_WORDS = new Set([
  "the","and","for","with","from","that","this","about","what","when","where","were",
  "have","has","had","our","your","their","into","onto","then","than","them","they",
  "you","are","was","how","why","who","which","previous","conversation","conversations",
  "discussion","discussions","please","tell","show","find","search","continue","again",
  "help","want","need","make","does","did","can","could","would","should","will"
]);

export function contextTerms(query: string): string[] {
  return [...new Set(query.toLowerCase().split(/[^a-z0-9]+/).filter(
    term => term.length >= 3 && !STOP_WORDS.has(term)
  ))].slice(0, 10);
}

function normalized(value: unknown): string {
  return String(value ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function phraseMatch(query: string, content: unknown): boolean {
  const phrase = normalized(query);
  return phrase.length >= 8 && normalized(content).includes(phrase);
}

export function rankMemoryContext(query: string, rows: ContextRow[], limit = 8): Array<ContextRow & { relevance: number }> {
  const terms = contextTerms(query);
  if (!terms.length || !Array.isArray(rows)) return [];
  return rows.map(row => {
    const category = normalized(row.category);
    const content = normalized(row.content);
    const matched = terms.filter(term => content.includes(term) || category.includes(term));
    const score = matched.reduce((sum, term) => sum + (content.includes(term) ? 2 : 1), 0)
      + (phraseMatch(query, row.content) ? 6 : 0)
      + (phraseMatch(query, row.category) ? 2 : 0);
    return { row, score };
  }).filter(item => item.score > 0 && item.row.is_active !== false)
    .sort((a, b) => b.score - a.score
      || String(b.row.updated_at ?? "").localeCompare(String(a.row.updated_at ?? "")))
    .slice(0, Math.max(0, Math.min(10, limit)))
    .map(item => ({ ...item.row, relevance: item.score }));
}

export function rankConversationContext(query: string, rows: ContextRow[], limit = 6): Array<ContextRow & { relevance: number; matched_terms: string[] }> {
  const terms = contextTerms(query);
  if (!terms.length || !Array.isArray(rows)) return [];
  return rows.map(row => {
    const content = normalized(row.content);
    const matched = terms.filter(term => content.includes(term));
    const score = matched.length * 2
      + (phraseMatch(query, row.content) ? 6 : 0)
      + (row.role === "user" ? 1 : 0);
    return { row, score, matched };
  }).filter(item => item.score > 0 && ["user", "assistant"].includes(String(item.row.role)))
    .sort((a, b) => b.score - a.score
      || String(b.row.created_at ?? "").localeCompare(String(a.row.created_at ?? "")))
    .slice(0, Math.max(0, Math.min(8, limit)))
    .map(item => ({
      ...item.row,
      content: String(item.row.content ?? "").slice(0, 1200),
      matched_terms: item.matched,
      relevance: item.score
    }));
}

/** Load current project/task/job state only for requests that imply resuming or planning work. */
export function shouldLoadWorkspaceContext(query: string): boolean {
  return /\b(start|startup|resume|continue|what next|next steps|status|progress|project|projects|task|tasks|job|jobs|schedule|schedules|plan|planning|blocked|overdue|briefing|brief me|what remains|work remains|unfinished work|outstanding work|pending work)\b/i.test(query);
}
