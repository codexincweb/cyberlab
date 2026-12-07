// The CyberLab mascot: a hooded figure in a black hat flicking a message your way.
// Static, trusted SVG markup only (no dynamic data).
const SVG = `
<svg viewBox="0 0 260 230" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A hooded hacker in a black hat tossing you a message">
  <defs>
    <radialGradient id="hk-glow" cx="40%" cy="45%" r="60%"><stop offset="0" stop-color="#34f5a5" stop-opacity=".28"/><stop offset="1" stop-color="#34f5a5" stop-opacity="0"/></radialGradient>
    <filter id="hk-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter>
    <linearGradient id="hk-hood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#121c27"/><stop offset="1" stop-color="#070b10"/></linearGradient>
  </defs>
  <circle cx="100" cy="115" r="105" fill="url(#hk-glow)"/>
  <!-- hoodie body -->
  <path d="M18 230 C22 178 58 156 100 156 C142 156 178 178 182 230 Z" fill="url(#hk-hood)" stroke="#24384c" stroke-width="2"/>
  <path d="M82 158 L100 196 L118 158" fill="none" stroke="#24384c" stroke-width="2"/>
  <path d="M92 176 v22 M108 176 v22" stroke="#34f5a5" stroke-opacity=".5" stroke-width="2" stroke-linecap="round"/>
  <!-- hood -->
  <path d="M52 118 C50 78 72 62 100 62 C128 62 150 78 148 118 C148 142 128 160 100 160 C72 160 52 142 52 118 Z" fill="#0a1017" stroke="#24384c" stroke-width="2"/>
  <!-- face in shadow -->
  <ellipse cx="100" cy="118" rx="30" ry="34" fill="#04070a"/>
  <!-- glowing eyes -->
  <g filter="url(#hk-blur)" opacity=".9"><ellipse cx="88" cy="114" rx="8" ry="3.6" fill="#34f5a5"/><ellipse cx="112" cy="114" rx="8" ry="3.6" fill="#34f5a5"/></g>
  <path d="M81 114 q7 -5 14 0 q-7 3.4 -14 0 Z M105 114 q7 -5 14 0 q-7 3.4 -14 0 Z" fill="#c8ffe9"/>
  <path d="M90 134 q10 7 20 0" fill="none" stroke="#34f5a5" stroke-opacity=".75" stroke-width="2" stroke-linecap="round"/>
  <!-- black hat -->
  <ellipse cx="100" cy="84" rx="66" ry="13" fill="#07090d" stroke="#2f4a63" stroke-width="2"/>
  <path d="M64 84 C62 46 74 30 100 30 C126 30 138 46 136 84 Z" fill="#0a0d12" stroke="#2f4a63" stroke-width="2"/>
  <path d="M82 32 Q100 44 118 32" fill="none" stroke="#2f4a63" stroke-width="2"/>
  <path d="M64.5 74 Q100 84 135.5 74 L136 84 Q100 94 64 84 Z" fill="#34f5a5" fill-opacity=".85"/>
  <!-- throwing arm -->
  <path d="M150 170 C176 168 190 150 204 128" fill="none" stroke="#0e1822" stroke-width="22" stroke-linecap="round"/>
  <path d="M150 170 C176 168 190 150 204 128" fill="none" stroke="#24384c" stroke-width="2" stroke-linecap="round" transform="translate(0,-11)"/>
  <circle cx="206" cy="124" r="11" fill="#0e1822" stroke="#24384c" stroke-width="2"/>
  <path d="M203 116 l9 -6 M207 119 l10 -3" stroke="#24384c" stroke-width="3.5" stroke-linecap="round"/>
  <!-- the flying message -->
  <g class="hk-msg">
    <rect x="-17" y="-12" width="34" height="24" rx="4" fill="#0f1822" stroke="#34f5a5" stroke-width="2"/>
    <path d="M-15 -9 L0 3 L15 -9" fill="none" stroke="#34f5a5" stroke-width="2" stroke-linejoin="round"/>
  </g>
</svg>`;

export function hackerIcon(cls = '') {
  const box = document.createElement('div');
  box.className = `hacker ${cls}`.trim();
  box.innerHTML = SVG; // constant string above
  return box;
}

/** Restarts the "throw" animation (call each time a new message appears). */
export function throwMessage(box) {
  box.classList.remove('throwing');
  void box.offsetWidth;
  box.classList.add('throwing');
}
