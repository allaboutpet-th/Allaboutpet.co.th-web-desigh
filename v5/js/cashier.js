/* the shop's cashier behind the counter: a flat cut-out drawn in the site's ink style (PNG-tuber idea: one still
   picture that breathes, blinks, and hops and smiles when something changes in the cart). Original character. */
const INK = '#2A1E17', SKIN = '#FFE1C9', HAIR = '#4A3026', HAIR2 = '#6B4535', APRON = '#F1CD7E', SHIRT = '#FFF6E8';
export const CASHIER_SVG = `<svg class="cs" viewBox="0 0 400 600" aria-hidden="true">
  <g class="cs__all" stroke="${INK}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">
    <!-- back hair, falls to the shoulders -->
    <path fill="${HAIR}" d="M104 170C96 80 150 52 200 52s104 28 96 118c-2 60 10 112 22 150-30 14-76 18-118 18s-88-4-118-18c12-38 24-90 22-150z"/>
    <!-- body: shirt, arms resting down toward the counter -->
    <path fill="${SHIRT}" d="M92 600l8-200c4-52 40-78 100-80 60 2 96 28 100 80l8 200z"/>
    <path fill="${SHIRT}" d="M104 392c-18 50-26 130-22 208h44c0-70 6-140 18-186z"/>
    <path fill="${SHIRT}" d="M296 392c18 50 26 130 22 208h-44c0-70-6-140-18-186z"/>
    <!-- neck + collar -->
    <path fill="${SKIN}" d="M176 262h48v62c-14 10-34 10-48 0z"/>
    <path fill="#fff" d="M168 316l32 26 32-26 10 20-42 22-42-22z"/>
    <!-- apron with straps, pocket and the shop's paw -->
    <path fill="none" stroke-width="10" stroke="${INK}" d="M160 380L178 322M240 380L222 322"/>
    <path fill="none" stroke-width="5" stroke="${APRON}" d="M160 380L178 322M240 380L222 322"/>
    <path fill="${APRON}" d="M146 378h108l16 222H130z"/>
    <rect fill="#E9B85E" x="168" y="470" width="64" height="44" rx="6"/>
    <g fill="${INK}" stroke="none"><circle cx="200" cy="418" r="11"/><circle cx="184" cy="402" r="5"/><circle cx="194" cy="396" r="5"/><circle cx="206" cy="396" r="5"/><circle cx="216" cy="402" r="5"/></g>
    <!-- name tag -->
    <rect fill="#fff" x="252" y="350" width="40" height="22" rx="4" stroke-width="4"/>
    <path stroke-width="3" d="M260 361h24"/>
    <!-- head -->
    <path fill="${SKIN}" d="M110 178c0-66 40-104 90-104s90 38 90 104c0 62-38 102-90 102s-90-40-90-102z"/>
    <path fill="${SKIN}" d="M112 186c-14-4-22 6-20 18 2 14 12 20 22 16zM288 186c14-4 22 6 20 18-2 14-12 20-22 16z"/>
    <!-- fringe -->
    <path fill="${HAIR}" d="M106 176c-4-74 42-112 96-112 56 0 98 36 94 110-14-22-30-40-52-48-6 18-20 30-40 34 4-12 4-22 0-32-18 22-46 38-98 48z"/>
    <path fill="none" stroke="${HAIR2}" stroke-width="4" d="M150 92c-12 14-20 30-24 46M246 90c10 10 18 24 22 40"/>
    <!-- hair clip: a little yellow paw -->
    <g transform="translate(262 112) rotate(18)"><circle r="13" fill="${APRON}"/><g fill="${INK}" stroke="none"><circle cy="3" r="4.5"/><circle cx="-6" cy="-5" r="2.3"/><circle cy="-8" r="2.3"/><circle cx="6" cy="-5" r="2.3"/></g></g>
    <!-- brows -->
    <path fill="none" stroke-width="5" d="M146 162q16-10 32-2M222 160q16-8 32 2"/>
    <!-- eyes: open (with shine) and closed; CSS swaps them for a blink -->
    <g class="cs__eo" stroke="none"><ellipse fill="${INK}" cx="164" cy="196" rx="12" ry="16"/><ellipse fill="${INK}" cx="236" cy="196" rx="12" ry="16"/><circle fill="#fff" cx="168" cy="189" r="4.5"/><circle fill="#fff" cx="240" cy="189" r="4.5"/></g>
    <path class="cs__ec" fill="none" stroke-width="5" d="M150 198q14 10 28 0M222 198q14 10 28 0"/>
    <!-- cheeks -->
    <g fill="#F6A7A0" stroke="none" opacity=".75"><ellipse cx="138" cy="226" rx="16" ry="9"/><ellipse cx="262" cy="226" rx="16" ry="9"/></g>
    <!-- mouth: small smile, or open and happy while she talks -->
    <path class="cs__m1" fill="none" stroke-width="5" d="M186 236q14 12 28 0"/>
    <path class="cs__m2" fill="#C9473B" stroke-width="5" d="M182 232q18 2 36 0q-2 22-18 22t-18-22z"/>
  </g></svg>`;
