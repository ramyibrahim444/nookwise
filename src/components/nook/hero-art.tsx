import { useNook, useT } from "@/lib/nook-store";

/** Isometric room, half blueprint and half finished, tinted by the live concept. */
export function HeroArt() {
  const wall = useNook((s) => s.wall);
  const floor = useNook((s) => s.floor);
  const accent = useNook((s) => s.accent);
  const t = useT();
  return (
    <figure className="relative mx-auto w-full max-w-[560px]" dir="ltr">
      <svg viewBox="0 -40 520 460" role="img" aria-labelledby="hero-art-title hero-art-desc" className="h-auto w-full">
        <title id="hero-art-title">{t("art.title")}</title>
        <desc id="hero-art-desc">{t("art.desc")}</desc>
        <defs>
          <pattern id="nk-grid" width="16" height="16" patternUnits="userSpaceOnUse">
            <path d="M16 0H0V16" fill="none" stroke="currentColor" strokeOpacity=".14" strokeWidth="1" />
          </pattern>
          <linearGradient id="nk-light" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity=".55" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
        {/* floor */}
        <path d="M260 400 L470 280 L260 160 L50 280 Z" fill={floor} className="transition-[fill] duration-700" />
        <path d="M260 400 L470 280 L260 160 L50 280 Z" fill="url(#nk-grid)" className="text-foreground" />
        {/* left wall — blueprint */}
        <path d="M50 280 L50 90 L260 -30 L260 160 Z" fill="none" stroke="currentColor" strokeWidth="1.5" className="nk-draw text-foreground/70" />
        <path d="M50 280 L50 90 L260 -30 L260 160 Z" fill="url(#nk-grid)" className="text-foreground" />
        <path d="M110 230 L110 150 L170 116 L170 196 Z" fill="none" stroke="currentColor" strokeDasharray="4 4" className="text-foreground/60" />
        {/* dimension line */}
        <g className="text-foreground">
          <path d="M40 300 L250 180" stroke="currentColor" strokeWidth="1.2" className="nk-draw" />
          <path d="M36 292 L44 308 M246 172 L254 188" stroke="currentColor" strokeWidth="1.2" />
          <rect x="118" y="226" width="56" height="22" rx="11" transform="rotate(-30 146 237)" fill="currentColor" />
          <text x="146" y="241" textAnchor="middle" transform="rotate(-30 146 237)" fontSize="12" fontWeight="600" className="fill-background">4.60 {t("art.m")}</text>
        </g>
        {/* right wall — finished */}
        <path d="M260 160 L260 -30 L470 90 L470 280 Z" fill={wall} className="transition-[fill] duration-700" />
        <path d="M260 160 L260 -30 L470 90 L470 280 Z" fill="url(#nk-light)" />
        {/* window */}
        <path d="M330 120 L330 50 L410 96 L410 166 Z" fill="#cfe3e6" stroke="#fff" strokeWidth="5" />
        <path d="M370 73 L370 143" stroke="#fff" strokeWidth="4" />
        {/* skirting */}
        <path d="M260 160 L470 280 L470 272 L260 152 Z" fill="#fff" opacity=".7" />
        {/* sofa */}
        <g className="nk-float">
          <path d="M300 268 L400 210 L440 233 L340 291 Z" fill={accent} className="transition-[fill] duration-700" />
          <path d="M300 268 L300 246 L400 188 L400 210 Z" fill={accent} opacity=".82" />
          <path d="M340 291 L340 278 L440 220 L440 233 Z" fill="#000" opacity=".12" />
        </g>
        {/* rug */}
        <path d="M210 320 L300 268 L360 302 L270 354 Z" fill="#fff" opacity=".35" />
        {/* plant */}
        <g>
          <path d="M440 262 l14 8 l0 18 l-14 8 l-14 -8 l0 -18 z" fill="#8a5a3c" />
          <circle cx="440" cy="236" r="20" fill="#5f7d4b" />
          <circle cx="428" cy="222" r="13" fill="#6f8f57" />
          <circle cx="452" cy="224" r="12" fill="#55703f" />
        </g>
        {/* pendant */}
        <path d="M300 0 L300 92" stroke="currentColor" strokeWidth="1" className="text-foreground/60" />
        <path d="M284 92 h32 l-6 14 h-20 z" fill="#2f2f2f" />
        <ellipse cx="300" cy="108" rx="18" ry="5" fill="#fbe7a1" opacity=".8" />
      </svg>
    </figure>
  );
}
