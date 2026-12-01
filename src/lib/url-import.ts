import type { Page } from "./types";

export class ImportBlocked extends Error {}

/** Reduce an HTML page to readable text (drops scripts, styles, navigation and chrome). Pure: takes a Document. */
export function htmlToText(doc: Document): { title: string; text: string } {
  doc.querySelectorAll("script,style,noscript,nav,header,footer,aside,form,svg,iframe,template").forEach((n) => n.remove());
  const root = doc.querySelector("article") ?? doc.querySelector("main") ?? doc.body;
  const lines: string[] = [];
  root?.querySelectorAll("h1,h2,h3,h4,p,li,pre,blockquote,td,th").forEach((n) => {
    const t = (n.textContent ?? "").replace(/\s+/g, " ").trim();
    if (!t) return;
    lines.push(/^H[1-4]$/.test(n.tagName) ? `## ${t}` : t);
  });
  return { title: (doc.title || "").trim(), text: lines.join("\n\n") || (root?.textContent ?? "").replace(/\s+/g, " ").trim() };
}

/** Fetch a URL from the browser. Many sites block this (CORS); that is reported as ImportBlocked so the UI can offer paste-text. */
export async function importUrl(raw: string): Promise<{ name: string; pages: Page[]; origin: string }> {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { throw new Error("That doesn't look like a valid URL (include https://)."); }
  if (!/^https?:$/.test(u.protocol)) throw new Error("Only http(s) links can be imported.");
  let res: Response;
  try { res = await fetch(u.toString(), { redirect: "follow" }); }
  catch { throw new ImportBlocked("This site doesn't allow its pages to be read from a browser (CORS), or you're offline. Open the page, copy its text and use “Paste text” instead."); }
  if (!res.ok) throw new Error(`The site answered ${res.status}. Try another link or use “Paste text”.`);
  const type = res.headers.get("content-type") ?? "";
  if (/pdf/i.test(type)) throw new ImportBlocked("That link is a PDF. Download it and upload the file instead.");
  const body = await res.text();
  if (/html/i.test(type) || /^\s*<(!doctype|html)/i.test(body)) {
    const { title, text } = htmlToText(new DOMParser().parseFromString(body, "text/html"));
    if (text.length < 40) throw new ImportBlocked("No readable text found (the page may render with JavaScript). Use “Paste text” instead.");
    return { name: title || u.hostname + u.pathname, pages: [{ text }], origin: u.toString() };
  }
  return { name: u.hostname + u.pathname, pages: [{ text: body }], origin: u.toString() };
}
