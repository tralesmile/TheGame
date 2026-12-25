// The one-file edition carries its models and pictures inside the page (window.__PACK). Everywhere else they are normal files.
const P = globalThis.__PACK, base = import.meta.env?.BASE_URL || './';
export const url = path => (P?.[path] ? `data:image/webp;base64,${P[path]}` : base + path);
export const art = name => url(`art/${name}.webp`);
export async function bytes(path) { if (P?.[path]) return Uint8Array.from(atob(P[path]), c => c.charCodeAt(0)).buffer; const r = await fetch(base + path); if (!r.ok) throw new Error(`Could not load ${path}`); return r.arrayBuffer(); }
