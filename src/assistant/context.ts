const STOP_WORDS = new Set([
  "the","and","for","did","with","from","that","this","about","what","when","where","were",
  "have","has","had","our","your","their","into","onto","then","than","them","they",
  "you","are","was","how","why","who","which","previous","conversation","conversations",
  "discussion","discussions","please","tell","show","find","search","continue","okay",
  "stopped","yes","next","gigo","can","could","would","should","will","just","there",
  "here","now","then","also","some","more","much","many","very","really","thing"
]);

/**
 * Build a bounded lexical query for automatic cross-turn recall.
 * Generic acknowledgements intentionally produce an empty query.
 */
export function buildContextSearchQuery(message: string): string {
  if (typeof message !== "string" || !message.trim()) return "";
  const terms = [...new Set(
    message.toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(term => term.length >= 3 && term.length <= 40 && !STOP_WORDS.has(term))
  )];
  return terms.slice(0, 8).join(" ");
}
