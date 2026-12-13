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


function clipContextText(value: string, limit: number): string {
  if (value.length <= limit) return value;
  const marker = "\n[...context clipped...]\n";
  if (limit <= marker.length) return value.slice(0, limit);
  const available = limit - marker.length;
  const head = Math.floor(available * 0.7);
  const tail = available - head;
  return value.slice(0, head) + marker + (tail ? value.slice(-tail) : "");
}

/** Keep recent dialogue within a predictable character budget, preserving the newest turns. */
export function boundConversationHistory(rows: Array<Record<string, unknown>>, maxChars = 28000, maxMessages = 24): Array<Record<string, unknown>> {
  const selected: Array<Record<string, unknown>> = [];
  let remaining = Math.max(0, maxChars);
  for (let i = rows.length - 1; i >= 0 && selected.length < maxMessages && remaining > 0; i--) {
    const row = rows[i];
    const content = String(row.content ?? "");
    const limit = Math.min(5000, remaining);
    const bounded = clipContextText(content, limit);
    selected.push({ ...row, content: bounded });
    remaining -= bounded.length;
  }
  return selected.reverse();
}

/** Bound recalled records before adding them to the model prompt. */
export function compactContextRows(rows: Array<Record<string, unknown>>, maxRows = 8, maxContentChars = 1200): Array<Record<string, unknown>> {
  return rows.slice(0, maxRows).map(row => ({
    ...row,
    ...(typeof row.content === "string" ? { content: clipContextText(row.content, maxContentChars) } : {})
  }));
}

/** Keep large tool outputs valid JSON while bounding prompt growth. */
export function compactToolResult(value: unknown, maxChars = 12000): unknown {
  const visit = (item: unknown, depth: number): unknown => {
    if (typeof item === "string") return clipContextText(item, 1600);
    if (item === null || typeof item === "number" || typeof item === "boolean") return item;
    if (depth >= 6) return "[nested result omitted]";
    if (Array.isArray(item)) {
      const kept = item.slice(0, 8).map(child => visit(child, depth + 1));
      if (item.length > 8) kept.push({ _truncated_items: item.length - 8 });
      return kept;
    }
    if (typeof item === "object") {
      const entries = Object.entries(item as Record<string, unknown>);
      const output: Record<string, unknown> = {};
      for (const [key, child] of entries.slice(0, 24)) output[key] = visit(child, depth + 1);
      if (entries.length > 24) output._truncated_fields = entries.length - 24;
      return output;
    }
    return String(item);
  };
  const compacted = visit(value, 0);
  const serialized = JSON.stringify(compacted);
  if (serialized.length <= maxChars) return compacted;
  return { truncated: true, note: "Tool result exceeded the model context budget; only a bounded preview is included.", preview: serialized.slice(0, maxChars - 200) };
}
