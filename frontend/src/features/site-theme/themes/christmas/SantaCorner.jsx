/** Santa waving beside a gift in the bottom-right corner. Purely decorative: clicks pass through to the page. */
export default function SantaCorner() {
  return (
    <div className="christmas-santa" aria-hidden="true">
      <svg viewBox="0 0 200 200" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="christmas-santa-coat" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#c41e31" />
            <stop offset="0.55" stopColor="#e03446" />
            <stop offset="1" stopColor="#b3192b" />
          </linearGradient>
        </defs>
        <ellipse cx="104" cy="191" rx="94" ry="11" fill="#c9d9ec" opacity="0.55" />

        <g className="christmas-santa-figure">
          <rect x="57" y="164" width="16" height="16" fill="#a8192a" />
          <rect x="85" y="164" width="16" height="16" fill="#a8192a" />
          <rect x="49" y="176" width="27" height="11" rx="5.5" fill="#26221f" />
          <rect x="82" y="176" width="27" height="11" rx="5.5" fill="#26221f" />
          <path d="M57 112C50 128 46 146 45 166H113C112 146 108 128 101 112C93 106 65 106 57 112Z" fill="url(#christmas-santa-coat)" />
          <rect x="41" y="160" width="76" height="12" rx="6" fill="#fff" />
          <rect x="75.5" y="116" width="7" height="46" fill="#fff" />
          <rect x="47" y="139" width="64" height="9" rx="2" fill="#2b2321" />
          <rect x="71" y="136.5" width="16" height="14" rx="2.5" fill="none" stroke="#f4c84a" strokeWidth="3" />

          {/* Hand on hip */}
          <path d="M99 118C112 124 116 134 108 143" fill="none" stroke="#d62839" strokeWidth="12" strokeLinecap="round" />
          <ellipse cx="109" cy="141" rx="7" ry="4.5" transform="rotate(-60 109 141)" fill="#fff" />
          <circle cx="106" cy="146" r="6.5" fill="#1d7a46" />

          {/* Waving arm */}
          <g className="christmas-santa-wave">
            <path d="M60 119C46 113 40 104 37 94" fill="none" stroke="#d62839" strokeWidth="12" strokeLinecap="round" />
            <ellipse cx="37.5" cy="95" rx="7.5" ry="4.5" transform="rotate(-15 37.5 95)" fill="#fff" />
            <circle cx="36" cy="86" r="7" fill="#1d7a46" />
            <circle cx="43" cy="84" r="3" fill="#1d7a46" />
          </g>

          {/* Face */}
          <circle cx="62" cy="82" r="4" fill="#f2bf9c" />
          <circle cx="96" cy="82" r="4" fill="#f2bf9c" />
          <circle cx="79" cy="80" r="17" fill="#f7cfae" />
          <circle cx="68.5" cy="85" r="4" fill="#f08a8a" opacity="0.5" />
          <circle cx="89.5" cy="85" r="4" fill="#f08a8a" opacity="0.5" />
          <path d="M70 79.5Q73 76.5 76 79.5M82 79.5Q85 76.5 88 79.5" fill="none" stroke="#3a2a22" strokeWidth="2" strokeLinecap="round" />
          <path d="M69 74.5Q73 72 77 74.5M81 74.5Q85 72 89 74.5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M59 85C57 104 66 121 79 123C92 121 101 104 99 85C95 93 88 97 79 97C70 97 63 93 59 85Z" fill="#fff" stroke="#e2eaf3" strokeWidth="1" />
          <path d="M75.5 99Q79 102 82.5 99" fill="none" stroke="#c0504a" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M79 91C74 86.5 66 87 63 93C68 96 75 96 79 93C83 96 90 96 95 93C92 87 84 86.5 79 91Z" fill="#fff" stroke="#dfe7f1" strokeWidth="0.8" />
          <circle cx="79" cy="88.5" r="3.6" fill="#ec9b80" />

          {/* Hat */}
          <path d="M57 64C59 41 74 27 94 27C110 27 121 34 123 41L117 47C111 41 101 41 97 47C100 53 102 58 102 64Z" fill="#d62839" />
          <rect x="53" y="58" width="53" height="13" rx="6.5" fill="#fff" />
          <circle cx="121" cy="45" r="7" fill="#fff" />
        </g>

        {/* Gift */}
        <g className="christmas-santa-gift">
          <rect x="124" y="148" width="52" height="38" rx="2" fill="#1e8f52" />
          <rect x="124" y="148" width="52" height="5" fill="#17733f" />
          <g fill="#fff" opacity="0.25">
            <circle cx="132" cy="163" r="2.5" />
            <circle cx="167" cy="171" r="2.5" />
            <circle cx="134" cy="179" r="2" />
            <circle cx="168" cy="158" r="2" />
          </g>
          <rect x="119" y="138" width="62" height="12" rx="3" fill="#25a862" />
          <rect x="145" y="138" width="10" height="48" fill="#f4c84a" />
          <path d="M150 137C140 122 126 126 132 135C135 139 144 139 150 137Z" fill="#f4c84a" stroke="#d9a92c" strokeWidth="1" />
          <path d="M150 137C160 122 174 126 168 135C165 139 156 139 150 137Z" fill="#f4c84a" stroke="#d9a92c" strokeWidth="1" />
          <path d="M148 140L142 150M152 140L158 150" stroke="#f4c84a" strokeWidth="3" strokeLinecap="round" />
          <circle cx="150" cy="137" r="4.5" fill="#e9b437" />
        </g>

        <path className="christmas-santa-sparkle" d="M186 112l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#f4c84a" />
        <path className="christmas-santa-sparkle" d="M128 104l1.4 3.6 3.6 1.4-3.6 1.4-1.4 3.6-1.4-3.6-3.6-1.4 3.6-1.4z" fill="#f4c84a" />

        <path
          d="M0 200V190C18 182 34 186 48 184C64 180 76 186 90 184C106 180 118 186 132 184C150 180 166 186 182 183C190 182 196 184 200 186V200Z"
          fill="#fff"
          stroke="#d5e2f0"
          strokeWidth="1"
        />
      </svg>
    </div>
  );
}
