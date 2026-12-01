import type { Page } from "@playwright/test";

/** Upload and wait until the document shows up in the library (parsing is async). */
export async function upload(page: Page, name: string, body: string | Buffer, mimeType = "text/plain") {
  await page.getByTestId("file-input").setInputFiles({ name, mimeType, buffer: Buffer.isBuffer(body) ? body : Buffer.from(body) });
  await page.getByRole("list", { name: "Loaded documents" }).getByText(name, { exact: true }).waitFor();
}

/** Minimal valid multi-page PDF with one line of text per page. */
export function makePdf(pages: string[]): Buffer {
  const objs: string[] = [];
  const n = pages.length;
  objs.push("<< /Type /Catalog /Pages 2 0 R >>");
  objs.push(`<< /Type /Pages /Kids [${pages.map((_, i) => `${3 + i * 2} 0 R`).join(" ")}] /Count ${n} >>`);
  pages.forEach((t, i) => {
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${4 + i * 2} 0 R /Resources << /Font << /F1 ${3 + n * 2} 0 R >> >> >>`);
    const s = `BT /F1 14 Tf 50 700 Td (${t}) Tj ET`;
    objs.push(`<< /Length ${s.length} >>\nstream\n${s}\nendstream`);
  });
  objs.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  let out = "%PDF-1.4\n"; const offs: number[] = [];
  objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const x = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("");
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
  return Buffer.from(out, "latin1");
}

/** Stored (uncompressed) ZIP holding a single file: enough for a .docx the app can read. */
export function makeDocx(paragraphs: { text: string; heading?: boolean }[]): Buffer {
  const body = paragraphs.map((p) => `<w:p>${p.heading ? '<w:pPr><w:pStyle w:val="Heading1"/></w:pPr>' : ""}<w:r><w:t>${p.text}</w:t></w:r></w:p>`).join("");
  const xml = Buffer.from(`<?xml version="1.0"?><w:document><w:body>${body}</w:body></w:document>`);
  const name = Buffer.from("word/document.xml");
  const lh = Buffer.alloc(30 + name.length); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(name.length, 26); name.copy(lh, 30);
  const cd = Buffer.alloc(46 + name.length); cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt32LE(xml.length, 20); cd.writeUInt32LE(xml.length, 24); cd.writeUInt16LE(name.length, 28); name.copy(cd, 46);
  const eo = Buffer.alloc(22); eo.writeUInt32LE(0x06054b50, 0); eo.writeUInt16LE(1, 10); eo.writeUInt32LE(lh.length + xml.length, 16);
  return Buffer.concat([lh, xml, cd, eo]);
}

export async function ask(page: Page, q: string) {
  await page.getByLabel("Ask a question about your documents").fill(q);
  await page.getByRole("button", { name: "Ask", exact: true }).click();
}
