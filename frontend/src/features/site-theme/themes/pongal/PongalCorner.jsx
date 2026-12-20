// The Pongal corner scene: a painted pongal pot boiling over beside sugarcane and a banana leaf,
// the rising sun behind, a decorated cow and a bowl of sweet pongal. Drawn in SVG; pongal.css animates it.

const SUN = { x: 160, y: 58 };
const point = (radius, angle) =>
  `${(SUN.x + radius * Math.cos(angle)).toFixed(1)},${(SUN.y + radius * Math.sin(angle)).toFixed(1)}`;
const SUN_RAYS = Array.from({ length: 12 }, (_, i) => {
  const angle = (i * Math.PI) / 6;
  return `${point(34, angle - 0.13)} ${point(48, angle)} ${point(34, angle + 0.13)}`;
});
const POT_DOTS = Array.from({ length: 11 }, (_, i) => 47 + i * 9);
const POT_ZIGZAG = `M40 150${Array.from({ length: 13 }, (_, i) => ` L${44 + i * 8} ${i % 2 ? 150 : 143}`).join("")}`;
const GARLAND = Array.from({ length: 9 }, (_, i) => {
  const t = i / 8;
  return { x: (1 - t) ** 2 * 163 + 2 * (1 - t) * t * 176 + t ** 2 * 189, y: (1 - t) ** 2 * 128 + 2 * (1 - t) * t * 146 + t ** 2 * 128 };
});
const POT_SHAPE = "M72 106C60 112 44 124 44 144C44 166 62 182 92 182C122 182 140 166 140 144C140 124 124 112 112 106Z";

/** Purely decorative: clicks pass through to the page. */
export default function PongalCorner() {
  return (
    <div className="pongal-corner" aria-hidden="true">
      <svg viewBox="0 0 220 200" focusable="false">
        <defs>
          <radialGradient id="pongal-sun-fill" cx="0.45" cy="0.4" r="0.65">
            <stop offset="0" stopColor="#fef08a" />
            <stop offset="0.55" stopColor="#fbbf24" />
            <stop offset="1" stopColor="#f97316" />
          </radialGradient>
          <linearGradient id="pongal-leaf-fill" x1="0" y1="1" x2="0.4" y2="0">
            <stop offset="0" stopColor="#15803d" />
            <stop offset="1" stopColor="#4ade80" />
          </linearGradient>
          <linearGradient id="pongal-cow-body" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="1" stopColor="#e2ddd8" />
          </linearGradient>
          <clipPath id="pongal-pot-clip">
            <path d={POT_SHAPE} />
          </clipPath>
        </defs>

        {/* Rising sun */}
        <circle className="pongal-sun-glow" cx={SUN.x} cy={SUN.y} r="44" fill="#fdba74" opacity="0.35" />
        <g className="pongal-sun-rays" fill="#f59e0b">
          {SUN_RAYS.map((points) => <polygon key={points} points={points} />)}
        </g>
        <circle cx={SUN.x} cy={SUN.y} r="30" fill="url(#pongal-sun-fill)" />

        {/* Ground */}
        <ellipse cx="112" cy="188" rx="106" ry="11" fill="#fde9cf" />

        {/* Banana leaf */}
        <g className="pongal-leaf">
          <path d="M58 168C34 146 14 96 24 44C46 66 66 116 66 166Z" fill="url(#pongal-leaf-fill)" />
          <path d="M62 167C46 130 30 86 24 44" fill="none" stroke="#166534" strokeWidth="1.6" />
          <path d="M52 140L38 135M46 120L31 112M40 100L26 90M34 80L24 70" fill="none" stroke="#bbf7d0" strokeWidth="0.9" opacity="0.7" />
        </g>

        {/* Sugarcane */}
        <g className="pongal-cane">
          <path d="M74 172L62 30" stroke="#5b2148" strokeWidth="7" strokeLinecap="round" />
          <path d="M74 172L62 30" stroke="#d8a7c9" strokeWidth="7.4" strokeDasharray="1.6 12" />
          <path d="M86 172L96 24" stroke="#6b2a57" strokeWidth="7" strokeLinecap="round" />
          <path d="M86 172L96 24" stroke="#d8a7c9" strokeWidth="7.4" strokeDasharray="1.6 12" />
          <path d="M62 32C52 16 40 12 26 16C40 18 50 24 60 36Z" fill="#43a047" />
          <path d="M62 30C64 14 72 4 84 2C74 10 68 20 64 32Z" fill="#2e7d32" />
          <path d="M62 34C56 26 50 26 42 30C50 30 56 34 61 38Z" fill="#66bb6a" />
          <path d="M96 26C104 10 116 6 130 8C118 12 108 18 98 30Z" fill="#43a047" />
          <path d="M96 24C92 10 84 2 74 0C82 8 88 16 94 28Z" fill="#2e7d32" />
          <path d="M96 28C104 22 112 24 118 30C110 28 104 30 98 33Z" fill="#66bb6a" />
        </g>

        {/* Decorated cow, resting: humped back, folded front leg, turmeric and kumkum spots */}
        <g className="pongal-cow">
          <path d="M158 128C146 140 138 160 140 186L214 186C220 168 218 148 208 134C210 126 204 114 196 116C192 117 190 120 188 124Z" fill="url(#pongal-cow-body)" stroke="#d6d3d1" />
          <path d="M196 117C200 116 204 119 206 124" fill="none" stroke="#d6d3d1" strokeWidth="1.2" />
          <circle cx="200" cy="164" r="3.4" fill="#f59e0b" opacity="0.8" />
          <circle cx="188" cy="152" r="2.4" fill="#ef4444" opacity="0.65" />
          <circle cx="206" cy="146" r="2.2" fill="#db2777" opacity="0.65" />
          <circle cx="196" cy="178" r="2" fill="#ef4444" opacity="0.6" />
          <path d="M154 178C156 171 170 170 177 175C181 178 180 186 174 186H156C152 186 152 182 154 178Z" fill="#f5f5f4" stroke="#d6d3d1" />
          <path d="M174 177C178 177 181 180 180 184C179 186 175 186 173 185Z" fill="#57534e" />
          <g className="pongal-cow-head">
            <g className="pongal-cow-ear pongal-cow-ear-left">
              <ellipse cx="155" cy="100" rx="10" ry="4.6" transform="rotate(-20 155 100)" fill="#f5f5f4" stroke="#e7e5e4" />
              <ellipse cx="155" cy="100" rx="6" ry="2.3" transform="rotate(-20 155 100)" fill="#fbcfe8" />
            </g>
            <g className="pongal-cow-ear pongal-cow-ear-right">
              <ellipse cx="197" cy="100" rx="10" ry="4.6" transform="rotate(20 197 100)" fill="#f5f5f4" stroke="#e7e5e4" />
              <ellipse cx="197" cy="100" rx="6" ry="2.3" transform="rotate(20 197 100)" fill="#fbcfe8" />
            </g>
            <path d="M166 90C162 80 156 74 152 66M186 90C190 80 196 74 200 66" fill="none" stroke="#2563eb" strokeWidth="5" strokeLinecap="round" />
            <path d="M166 90C162 80 156 74 152 66M186 90C190 80 196 74 200 66" fill="none" stroke="#ef4444" strokeWidth="5" strokeDasharray="3 3" />
            <circle cx="152" cy="66" r="2.8" fill="#facc15" />
            <circle cx="200" cy="66" r="2.8" fill="#facc15" />
            <path d="M162 92C162 84 190 84 190 92C192 104 188 116 184 124C180 130 172 130 168 124C164 116 160 104 162 92Z" fill="#fafaf9" stroke="#e7e5e4" />
            <ellipse cx="176" cy="95" rx="2" ry="4" fill="#f59e0b" />
            <circle cx="176" cy="101" r="2" fill="#dc2626" />
            <circle cx="168.5" cy="105" r="2.3" fill="#292524" />
            <circle cx="183.5" cy="105" r="2.3" fill="#292524" />
            <circle cx="169.2" cy="104.3" r="0.7" fill="#fff" />
            <circle cx="184.2" cy="104.3" r="0.7" fill="#fff" />
            <ellipse cx="176" cy="121" rx="10" ry="7.5" fill="#f9c6c0" />
            <ellipse cx="172" cy="121" rx="1.6" ry="2.2" fill="#b45c5c" />
            <ellipse cx="180" cy="121" rx="1.6" ry="2.2" fill="#b45c5c" />
          </g>
          {GARLAND.map(({ x, y }, i) => (
            <circle key={x} cx={x.toFixed(1)} cy={y.toFixed(1)} r="2.8" fill={i % 2 ? "#facc15" : "#f97316"} />
          ))}
          <path d="M172 138H180L182 146H170Z" fill="#eab308" />
          <circle cx="176" cy="147" r="1.4" fill="#a16207" />
        </g>

        {/* Pongal pot */}
        <ellipse cx="92" cy="183" rx="42" ry="5" fill="#7c2d12" opacity="0.18" />
        <g clipPath="url(#pongal-pot-clip)">
          <path d={POT_SHAPE} fill="#c2410c" />
          <rect x="40" y="122" width="104" height="13" fill="#be185d" />
          {POT_DOTS.map((x) => <circle key={x} cx={x} cy="128.5" r="1.8" fill="#fde68a" />)}
          <path d={POT_ZIGZAG} fill="none" stroke="#facc15" strokeWidth="3" strokeLinejoin="round" />
          <rect x="40" y="156" width="104" height="6" fill="#15803d" />
          <rect x="40" y="166" width="104" height="4" fill="#f59e0b" />
          <ellipse cx="66" cy="142" rx="7" ry="20" fill="#fff" opacity="0.18" />
        </g>
        <path d={POT_SHAPE} fill="none" stroke="#7c2d12" strokeWidth="1" />
        <path d="M74 114C60 116 52 128 54 140C64 134 72 124 77 116Z" fill="#22c55e" />
        <path d="M110 114C124 116 132 128 130 140C120 134 112 124 107 116Z" fill="#16a34a" />
        <path d="M71 113Q92 119 113 113" fill="none" stroke="#166534" strokeWidth="2.4" />
        <ellipse cx="92" cy="116.5" rx="5" ry="3" fill="#eab308" />
        <ellipse cx="92" cy="106" rx="23" ry="5.5" fill="#ea580c" stroke="#7c2d12" strokeWidth="1" />

        {/* Boiling over: foam, drips and steam */}
        <g className="pongal-boil" fill="#fffdf7" stroke="#eadfc8" strokeWidth="0.8">
          <path className="pongal-drip pongal-drip-right" d="M106 106C112 107 115 112 115 122C115 129 120 129 120 122C120 112 117 105 111 103Z" />
          <path className="pongal-drip pongal-drip-left" d="M76 106C72 108 70 112 70 118C70 124 65 124 65 118C65 110 70 104 77 103Z" />
          <circle className="pongal-bubble" cx="74" cy="103" r="7" />
          <circle className="pongal-bubble" cx="108" cy="100" r="8" />
          <circle className="pongal-bubble" cx="84" cy="98" r="9" />
          <circle className="pongal-bubble" cx="96" cy="96" r="10" />
          <circle className="pongal-bubble" cx="90" cy="104" r="8" />
          <circle className="pongal-bubble" cx="102" cy="105" r="7" />
        </g>
        <g fill="none" stroke="#cdb89a" strokeWidth="2.4" strokeLinecap="round">
          <path className="pongal-steam" d="M84 84C79 76 89 70 84 62C80 55 88 50 85 44" />
          <path className="pongal-steam" d="M97 82C92 74 102 68 97 60C93 53 101 48 98 40" />
          <path className="pongal-steam" d="M110 86C106 79 114 73 110 66" />
        </g>

        {/* Sweet pongal in a clay bowl */}
        <path d="M116 181C116 194 148 194 148 181Z" fill="#b45309" />
        <ellipse cx="132" cy="181" rx="16" ry="4" fill="#92400e" />
        <path d="M118 181C120 171 144 171 146 181Z" fill="#fbbf24" />
        <ellipse cx="127" cy="175.5" rx="2.2" ry="1.2" transform="rotate(-25 127 175.5)" fill="#fef3c7" />
        <circle cx="136" cy="176" r="1.3" fill="#7c2d12" />
        <circle cx="132" cy="173.5" r="1.1" fill="#7c2d12" />

        {/* Kolam flower on the ground */}
        <g transform="translate(26 188) scale(1 0.4)">
          {Array.from({ length: 8 }, (_, i) => (
            <ellipse key={i} cx="0" cy="-9" rx="3.2" ry="7" transform={`rotate(${i * 45})`} fill={i % 2 ? "#f97316" : "#db2777"} />
          ))}
          <circle r="4" fill="#facc15" />
          {Array.from({ length: 8 }, (_, i) => (
            <circle key={i} cx={(17 * Math.cos((i * Math.PI) / 4 + 0.39)).toFixed(1)} cy={(17 * Math.sin((i * Math.PI) / 4 + 0.39)).toFixed(1)} r="1.6" fill="#7c3aed" />
          ))}
        </g>
      </svg>
    </div>
  );
}
