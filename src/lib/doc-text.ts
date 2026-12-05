/** Reading view of a stored document: Markdown headings become headings, and the first title names the page. */
export type Block = { h: number; text: string };

export function blocks(text: string): Block[] {
  const out: Block[] = [];
  let para: string[] = [];
  const flush = () => { const t = para.join("\n").trim(); if (t) out.push({ h: 0, text: t }); para = []; };
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (m) { flush(); out.push({ h: m[1].length, text: m[2] }); } else if (!line.trim()) flush(); else para.push(line.replace(/\*\*(.+?)\*\*/g, "$1"));
  }
  flush();
  return out;
}

/** The document's own first level-one heading, otherwise the file name without its extension and separators. */
export function docTitle(name: string, firstPage = ""): string {
  const h = blocks(firstPage)[0];
  if (h?.h === 1) return h.text;
  return name.replace(/\.(md|txt|pdf|docx|csv)$/i, "").replace(/[-_]+/g, " ").trim() || name;
}
