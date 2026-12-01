import { readZipEntry } from "./zip";
import type { Page } from "./types";

const ENT: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&apos;": "'" };
const decode = (s: string) => s.replace(/&(amp|lt|gt|quot|apos);|&#(\d+);/g, (m, _n, d) => (d ? String.fromCodePoint(Number(d)) : ENT[m]));

/** Extract paragraph text from word/document.xml. Heading styles become markdown headings so chunking keeps sections apart. */
export function docxXmlToText(xml: string): string {
  const out: string[] = [];
  for (const para of xml.split(/<w:p[ >]/).slice(1)) {
    const style = para.match(/<w:pStyle w:val="([^"]+)"/)?.[1] ?? "";
    let text = "";
    for (const m of para.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:tab\/>|<w:br\/>/g)) text += m[1] !== undefined ? decode(m[1]) : m[0] === "<w:tab/>" ? "\t" : "\n";
    text = text.trim();
    if (!text) continue;
    out.push(/^(Title|Heading\d?)$/i.test(style) ? `## ${text}` : text);
  }
  return out.join("\n\n");
}

export async function parseDocx(buf: ArrayBuffer): Promise<Page[]> {
  const xml = await readZipEntry(buf, "word/document.xml");
  if (!xml) throw new Error("This .docx has no readable document body");
  const text = docxXmlToText(new TextDecoder().decode(xml));
  if (!text) throw new Error("No text found in this .docx");
  return [{ text }];
}
