// In-browser sentence embeddings (all-MiniLM-L6-v2, ~23 MB, cached by the browser) via transformers.js,
// loaded lazily from a CDN so it never bloats the app bundle. Everything runs locally in a Web Worker-free,
// WASM pipeline; document text never leaves the device. If loading fails, callers fall back to BM25.
type Extractor = (t: string | string[], o: { pooling: string; normalize: boolean }) => Promise<{ data: Float32Array; dims: number[] }>;
let extractor: Promise<Extractor> | null = null;

export function loadEmbedder(onStatus?: (s: string) => void): Promise<Extractor> {
  if (!extractor) {
    extractor = (async () => {
      onStatus?.("Loading embedding model (first time only, ~23 MB)…");
      const url: string = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2";
      const mod = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url);
      const p = await mod.pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2");
      return p as Extractor;
    })().catch((e) => { extractor = null; throw e; });
  }
  return extractor;
}

export async function embedTexts(texts: string[], onStatus?: (s: string) => void): Promise<Float32Array[]> {
  const ex = await loadEmbedder(onStatus);
  const out: Float32Array[] = [];
  for (let i = 0; i < texts.length; i += 16) {
    const batch = texts.slice(i, i + 16);
    const r = await ex(batch, { pooling: "mean", normalize: true });
    const dim = r.dims[1];
    for (let j = 0; j < batch.length; j++) out.push(r.data.slice(j * dim, (j + 1) * dim));
    onStatus?.(`Embedding ${Math.min(i + 16, texts.length)}/${texts.length} passages…`);
  }
  return out;
}
