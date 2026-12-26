import { useId } from "react";
import type { Mood } from "../lib/sparrow";

/**
 * Chiku the sparrow — LiveSync's mascot. Pure inline SVG with CSS animation: a few kilobytes, no image
 * files, no animation library, works offline. Moods change the pose; motion is switched off for people
 * who ask their phone to reduce it.
 */
export function Sparrow({ mood = "idle", size = 96, label = "Chiku the sparrow" }: { mood?: Mood; size?: number; label?: string }) {
  // Gradient ids must differ when two birds are on screen.
  const uid = useId().replace(/:/g, "");
  return (
    <span className={`ls-sparrow ls-sparrow--${mood}`} style={{ width: size, height: size, display: "inline-block" }} role="img" aria-label={`${label}, ${mood === "idle" ? "listening" : mood}`}>
      <style>{CSS}</style>
      <svg viewBox="0 0 130 130" width={size} height={size} aria-hidden="true">
        <defs>
          <radialGradient id={`${uid}b`} cx="0.62" cy="0.3" r="0.85"><stop offset="0" stopColor="#D9A56F" /><stop offset="1" stopColor="#96613A" /></radialGradient>
          <linearGradient id={`${uid}w`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8A552F" /><stop offset="1" stopColor="#5E3820" /></linearGradient>
          <radialGradient id={`${uid}t`} cx="0.6" cy="0.35" r="0.8"><stop offset="0" stopColor="#FFF8EA" /><stop offset="1" stopColor="#EFD7B4" /></radialGradient>
        </defs>
        {/* ground shadow */}
        <ellipse className="sp-shadow" cx="66" cy="121" rx="34" ry="5" fill="#3B1F33" opacity="0.16" />
        <g className="sp-bird">
          <path className="sp-tail" d="M34 84C20 80 10 70 4 58c10 3 14 2 14 2-4-5-5-10-5-10 13 7 24 16 31 25z" fill={`url(#${uid}w)`} />
          <path d="M56 108v12m0 0l-7 2m7-2l5 3M78 108v12m0 0l-5 3m5-3l7 2" stroke="#D9752B" strokeWidth="3.2" strokeLinecap="round" fill="none" />
          <path d="M28 74C28 36 52 16 78 18c26 2 40 22 39 46-1 30-22 48-49 48S28 100 28 74z" fill={`url(#${uid}b)`} />
          <path d="M50 84c4-18 22-24 36-18 14-4 26 4 26 14-4 20-20 30-40 30s-24-10-22-26z" fill={`url(#${uid}t)`} />
          <g className="sp-head">
            <path d="M45 38C52 22 68 16 80 18c12 1 22 6 28 16-20-7-42-6-63 4z" fill="#7E8AA6" />
            <path d="M76 18c-1-8 3-13 9-15-2 5-1 7 0 8 3-4 7-5 10-4-5 3-7 7-7 12z" fill="#7E8AA6" />
            <ellipse cx="66" cy="61" rx="7" ry="4.5" fill="#F08A72" opacity="0.55" />
            <ellipse cx="105" cy="59" rx="5" ry="3.6" fill="#F08A72" opacity="0.55" />
            <g className="sp-eye">
              {mood === "happy" ? (
                <path d="M66 50q7-9 14 0M91 50q6-8 11 0" stroke="#2A1620" strokeWidth="3.4" fill="none" strokeLinecap="round" />
              ) : (
                <>
                  <ellipse cx="73" cy="48" rx="6.2" ry="7.4" fill="#2A1620" />
                  <ellipse cx="96" cy="48" rx="4.8" ry="6.6" fill="#2A1620" />
                  <circle cx="75.5" cy="45" r="2.4" fill="#FFF" />
                  <circle cx="97.8" cy="45.4" r="1.8" fill="#FFF" />
                </>
              )}
            </g>
            <path d="M81 56c5-4 11-3 15 1l13 3c-6 3-10 5-13 9-6 2-13-4-15-13z" fill="#F5A524" />
            <path d="M82 59c7 3 16 3 27 1" stroke="#B9690F" strokeWidth="1.6" fill="none" strokeLinecap="round" />
            {/* brows: only visible when concerned */}
            <path className="sp-brow" d="M64 39l13-5M92 34l11 5" stroke="#4A2C1C" strokeWidth="2.6" strokeLinecap="round" />
          </g>
          <g className="sp-wing">
            <path d="M30 68c14-12 36-6 38 14-2 4-6 4-8 2 0 5-4 7-8 5-1 5-6 6-10 4C32 90 28 80 30 68z" fill={`url(#${uid}w)`} />
            <path d="M40 72c10-3 19 1 22 10M37 80c8-2 14 1 17 7" stroke="#C79360" strokeWidth="2" fill="none" strokeLinecap="round" />
          </g>
          {/* scarf */}
          <path d="M48 90c18 10 42 11 62-2l-2 9c-18 11-40 11-58 2z" fill="#D94F4F" />
          <path d="M62 98l-6 20 9-4 6 6 3-21z" fill="#C23F45" />
        </g>
        {/* thinking dots */}
        <g className="sp-dots" fill="#7E8AA6">
          <circle cx="114" cy="18" r="3.4" /><circle cx="123" cy="9" r="2.6" /><circle cx="130" cy="2" r="1.9" />
        </g>
      </svg>
    </span>
  );
}

const CSS = `
.ls-sparrow svg { overflow: visible; }
.ls-sparrow .sp-bird { transform-origin: 66px 115px; animation: sp-bob 3.2s ease-in-out infinite; }
.ls-sparrow .sp-head { transform-origin: 80px 62px; }
.ls-sparrow .sp-wing { transform-origin: 40px 70px; }
.ls-sparrow .sp-tail { transform-origin: 34px 80px; animation: sp-tail 3.2s ease-in-out infinite; }
.ls-sparrow .sp-eye { transform-origin: 84px 48px; animation: sp-blink 4.5s infinite; }
.ls-sparrow .sp-brow, .ls-sparrow .sp-dots { opacity: 0; }

.ls-sparrow--thinking .sp-head { animation: sp-tilt 1.6s ease-in-out infinite; }
.ls-sparrow--thinking .sp-dots { opacity: 1; }
.ls-sparrow--thinking .sp-dots circle { animation: sp-dot 1.2s ease-in-out infinite; }
.ls-sparrow--thinking .sp-dots circle:nth-child(2) { animation-delay: .2s; }
.ls-sparrow--thinking .sp-dots circle:nth-child(3) { animation-delay: .4s; }

.ls-sparrow--happy .sp-bird { animation: sp-hop .7s ease-in-out 3; }
.ls-sparrow--happy .sp-wing { animation: sp-flap .35s ease-in-out 6; }

.ls-sparrow--concerned .sp-bird { animation: sp-bob 4.5s ease-in-out infinite; }
.ls-sparrow--concerned .sp-head { transform: rotate(8deg); }
.ls-sparrow--concerned .sp-brow { opacity: 1; }

@keyframes sp-bob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-2px) } }
@keyframes sp-tail { 0%,100% { transform: rotate(0) } 50% { transform: rotate(-6deg) } }
@keyframes sp-blink { 0%,92%,100% { transform: scaleY(1) } 95% { transform: scaleY(.1) } }
@keyframes sp-tilt { 0%,100% { transform: rotate(-6deg) } 50% { transform: rotate(8deg) } }
@keyframes sp-dot { 0%,100% { opacity: .25 } 50% { opacity: 1 } }
@keyframes sp-hop { 0%,100% { transform: translateY(0) } 40% { transform: translateY(-12px) } }
@keyframes sp-flap { 0%,100% { transform: rotate(0) } 50% { transform: rotate(-28deg) } }

@media (prefers-reduced-motion: reduce) {
  .ls-sparrow * { animation: none !important; }
}
`;
