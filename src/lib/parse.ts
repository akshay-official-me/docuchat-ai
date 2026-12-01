import type { Page as ParsedPage } from "./types";
export type { ParsedPage };
export const MAX_BYTES = 15 * 1024 * 1024;
export const ACCEPT = ".pdf,.txt,.md,.markdown,.csv,.docx,text/plain,text/markdown,text/csv,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export async function parseFile(file: File): Promise<ParsedPage[]> {
  if (file.size > MAX_BYTES) throw new Error(`${file.name} is larger than 15 MB`);
  const name = file.name.toLowerCase();
  if (name.endsWith(".pdf") || file.type === "application/pdf") return parsePdf(file);
  if (name.endsWith(".docx")) return (await import("./docx")).parseDocx(await file.arrayBuffer());
  if (name.endsWith(".csv") || file.type === "text/csv") return (await import("./csv")).csvToPages(await file.text());
  if (/\.(txt|md|markdown)$/.test(name) || file.type.startsWith("text/")) return [{ text: await file.text() }];
  throw new Error(`${file.name}: unsupported type (use PDF, DOCX, CSV, TXT or MD)`);
}

async function parsePdf(file: File): Promise<ParsedPage[]> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const pages: ParsedPage[] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const content = await (await pdf.getPage(p)).getTextContent();
    const text = content.items.map((i) => ("str" in i ? i.str + ("hasEOL" in i && i.hasEOL ? "\n" : " ") : "")).join("").trim();
    if (text) pages.push({ page: p, text });
  }
  if (!pages.length) throw new Error(`${file.name}: no selectable text found (scanned PDFs need OCR, which is not supported)`);
  return pages;
}
