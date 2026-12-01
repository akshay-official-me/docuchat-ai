import type { SVGProps } from "react";
// Custom 20px icons, 1.6 stroke, drawn on a 20 grid. Rounded caps echo a pencil line. Decorative by default.
const base = (p: SVGProps<SVGSVGElement>) => ({ width: 20, height: 20, viewBox: "0 0 20 20", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true, focusable: false, ...p });
export const Logo = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base({ width: 30, height: 30, viewBox: "0 0 30 30", ...p })}>
    <rect x="1" y="1" width="28" height="28" rx="8" fill="var(--primary)" stroke="none" />
    <path d="M8 8.5h9M8 13h14M8 17.5h10" stroke="var(--primary-foreground)" strokeWidth="1.7" opacity=".85" />
    <rect x="7" y="11.4" width="16" height="3.4" rx="1.2" fill="var(--hl)" stroke="none" opacity=".95" />
    <path d="M8 13h14" stroke="#231a1f" strokeWidth="1.7" />
    <path d="M20 21.5l3.2-3.2" stroke="var(--hl)" strokeWidth="2.2" />
  </svg>
);
export const IconSun = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><circle cx="10" cy="10" r="3.2" /><path d="M10 2.2v2M10 15.8v2M2.2 10h2M15.8 10h2M4.5 4.5l1.4 1.4M14.1 14.1l1.4 1.4M15.5 4.5l-1.4 1.4M5.9 14.1l-1.4 1.4" /></svg>;
export const IconMoon = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M16.4 11.7A6.8 6.8 0 018.3 3.6a6.8 6.8 0 108.1 8.1z" /></svg>;
export const IconClose = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M5 5l10 10M15 5L5 15" /></svg>;
export const IconLock = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><rect x="4" y="9" width="12" height="8" rx="2" /><path d="M7 9V6.5a3 3 0 016 0V9" /></svg>;
export const IconRepo = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><circle cx="6" cy="4.5" r="1.8" /><circle cx="6" cy="15.5" r="1.8" /><circle cx="14" cy="8" r="1.8" /><path d="M6 6.3v7.4M14 9.8c0 3-8 1.5-8 4" /></svg>;
export const IconKeys = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><rect x="2" y="5" width="16" height="10" rx="2" /><path d="M5.5 8.5h.1M8.7 8.5h.1M11.9 8.5h.1M15 8.5h.1M6 12h8" /></svg>;
export const IconRefresh = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M16.5 10a6.5 6.5 0 11-2-4.7" /><path d="M16.5 3.5v3.3h-3.3" /></svg>;
export const IconStop = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><rect x="5" y="5" width="10" height="10" rx="2" fill="currentColor" /></svg>;
export const IconFolder = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M2.5 5.5a1.5 1.5 0 011.5-1.5h3.2l1.6 2H16a1.5 1.5 0 011.5 1.5v7A1.5 1.5 0 0116 16H4a1.5 1.5 0 01-1.5-1.5v-9z" /></svg>;
export const IconDoc = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M5 2.5h6.5L15 6v11.5H5V2.5z" /><path d="M11.5 2.5V6H15M7.5 10h5M7.5 13h5" /></svg>;
export const IconUpload = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M10 13V3.5M6 7l4-4 4 4M3 13.5V17h14v-3.5" /></svg>;
export const IconCheck = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M4.5 10.5l3.5 3.5 7.5-8" /></svg>;
export const IconSpark = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M10 2.5l1.6 4.400 4.400 1.6-4.400 1.6L10 14.5l-1.6-4.400L4 8.5l4.400-1.6L10 2.5zM15.5 13.5l.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6.6-1.6z" /></svg>;
/** Evidence gauge: three shapes, so state never depends on colour alone. filled = supported, half = weak, ring with slash = unsupported. */
export function Gauge({ status, size = 22 }: { status: "supported" | "weak" | "unsupported"; size?: number }) {
  const c = status === "supported" ? "var(--accent)" : status === "weak" ? "var(--warn)" : "var(--danger)";
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" aria-hidden focusable={false} className="shrink-0">
      <circle cx="11" cy="11" r="8.5" fill="none" stroke={c} strokeWidth="2" />
      {status === "supported" && <><circle cx="11" cy="11" r="8.5" fill={c} /><path d="M7 11.3l3 3 5-5.8" fill="none" stroke="var(--card)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></>}
      {status === "weak" && <path d="M11 2.5a8.5 8.5 0 010 17z" fill={c} />}
      {status === "unsupported" && <path d="M5.5 16.5l11-11" stroke={c} strokeWidth="2" strokeLinecap="round" />}
    </svg>
  );
}
/** Landing art: a page with highlighted lines, a citation chip and a speech tail. The highlight sweeps in once. */
export function HeroArt({ className = "" }: { className?: string }) {
  const lines = [[24, 30, 150], [24, 44, 132], [24, 72, 150], [24, 86, 110], [24, 100, 142]];
  return (
    <svg viewBox="0 0 240 150" className={className} role="presentation" aria-hidden focusable={false} fill="none">
      <rect x="6" y="6" width="150" height="130" rx="8" fill="var(--card)" stroke="var(--foreground)" strokeWidth="1.6" />
      <rect x="14" y="12" width="150" height="130" rx="8" fill="none" stroke="var(--border)" strokeWidth="1.2" />
      {lines.map(([x, y, w], i) => <rect key={i} x={x} y={y} width={w} height="5" rx="2.5" fill="var(--muted-foreground)" opacity=".38" />)}
      <rect className="sweep" style={{ animationDelay: "350ms" }} x="22" y="64" width="136" height="13" rx="3" fill="var(--hl)" opacity=".85" />
      <rect x="24" y="68" width="124" height="5" rx="2.5" fill="var(--foreground)" opacity=".8" />
      <rect x="24" y="18" width="52" height="7" rx="3" fill="var(--primary)" />
      <g className="pop" style={{ animationDelay: "850ms" }}>
        <circle cx="168" cy="70" r="11" fill="var(--primary)" />
        <text x="168" y="74.5" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--primary-foreground)" fontFamily="var(--f-code), monospace">1</text>
      </g>
      <path d="M158 70H179" stroke="var(--primary)" strokeWidth="1.6" strokeDasharray="2 3" />
      <g className="rise" style={{ animationDelay: "650ms" }}>
        <rect x="150" y="96" width="84" height="44" rx="10" fill="var(--primary)" />
        <path d="M168 140l-4 8 12-8" fill="var(--primary)" />
        <rect x="160" y="106" width="60" height="5" rx="2.5" fill="var(--primary-foreground)" opacity=".9" />
        <rect x="160" y="117" width="46" height="5" rx="2.5" fill="var(--primary-foreground)" opacity=".7" />
        <rect x="208" y="115.5" width="14" height="8" rx="2" fill="var(--hl)" />
      </g>
    </svg>
  );
}
