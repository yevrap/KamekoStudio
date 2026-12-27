// ═══════════════════════════════════════════════════════════════════════════
// ART — every picture in the salon, as SVG drawn in code. DOM-free strings.
//       Colors: docs/planning/art-direction.md
// ═══════════════════════════════════════════════════════════════════════════

const LINE = '#3a1030', CREAM = '#fff0d9';
const O = `stroke="${LINE}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const p = (d, fill, extra = O) => `<path d="${d}" fill="${fill}" ${extra}/>`;
const c = (x, y, r, fill, extra = O) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
const e = (x, y, rx, ry, fill, extra = O) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`;
const line = (d, w = 3, color = LINE) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
const both = shape => shape + `<g transform="matrix(-1 0 0 1 100 0)">${shape}</g>`; // the right half mirrors the left

/* ---------------- the twelve sign marks, 24 × 24 ---------------- */

const GLYPHS = [
    'M12 21V9M12 9C12 2.5 4 2 4 7.3c0 2 1.3 3.2 2.9 3.2M12 9c0-6.500 8-7 8-1.700 0 2-1.300 3.200-2.900 3.200',
    'M5 3c1 5 4 6.500 7 6.500S18 8 19 3M12 9.500a5.600 5.600 0 1 0 .01 0',
    'M5 4c4 2.500 10 2.500 14 0M5 20c4-2.500 10-2.500 14 0M9 5.600v12.800M15 5.600v12.800',
    'M4.400 9.600a3 3 0 1 0 6 0 3 3 0 1 0-6 0C5.500 4.500 14 3.500 20 7.500M19.600 14.400a3 3 0 1 0-6 0 3 3 0 1 0 6 0c-1.100 5.100-9.600 6.100-15.600 2.100',
    'M4.500 14.800a3 3 0 1 0 6 0 3 3 0 1 0-6 0M10.200 13.500C8.500 10 6.500 4 12.200 4s6 5 3.800 9.500-1.500 7 3.500 5.300',
    'M3.500 5C5 5 5.500 6 5.500 8v10M5.500 8c0-4 4.500-4 4.500 0v10M10 8c0-4 4.500-4 4.500 0v8c0 3 2 5 5 5M14.500 10.500c5.500-4.500 7.500 3.500-3 9.500',
    'M4 20h16M4 15.500h5.200C4.500 11.500 7 4.500 12 4.500s7.500 7 2.800 11H20',
    'M3.500 5C5 5 5.500 6 5.500 8v9M5.500 8c0-4 4.500-4 4.500 0v9M10 8c0-4 4.500-4 4.500 0v8c0 3 2 4 6 3M18 16l2.800 3-3 2.700',
    'M5 19 19 5M11 5h8v8M6.500 11l6.500 6.500',
    'M3.500 5C5.500 5 6.500 7 6.500 9v7M6.500 9c0-5 5.700-5 5.700 0v7.500c0 3-1.700 4.500-4 4.500M12.200 15.200a3.700 3.700 0 1 1 3.700 3.700c-2.200 0-3.700-1.600-3.700-3.700',
    'M3 10l4.300-3.500L10.800 10l4-3.500 3.200 3.500 3-3M3 17l4.300-3.500 3.500 3.500 4-3.500 3.200 3.500 3-3',
    'M6 3c4.200 5 4.200 13 0 18M18 3c-4.200 5-4.200 13 0 18M4.500 12h15',
];
export const glyphPath = id => GLYPHS[id];
export const glyph = id => `<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="${GLYPHS[id]}"/></svg>`;

/* ---------------- the twelve guests, 100 × 100 ---------------- */

const shoulders = (fill, trim = '') => p('M12 100C12 82 28 76 50 76s38 6 38 24Z', fill) + trim;
const head = (fill, rx = 25, ry = 24) => e(50, 50, rx, ry, fill);
const eyes = (y = 50, dx = 10, r = 3.6) => both(`<ellipse cx="${50 - dx}" cy="${y}" rx="${r}" ry="${r * 1.25}" fill="${LINE}"/><circle cx="${51 - dx}" cy="${y - 1.6}" r="1.2" fill="#fff"/>`);
const smile = (y = 61, w = 6) => line(`M${50 - w} ${y}q${w} ${w * 0.9} ${w * 2} 0`, 2.6);
const blush = (y = 57, dx = 17) => both(`<ellipse cx="${50 - dx}" cy="${y}" rx="4" ry="2.600" fill="#ff8570" opacity=".7"/>`);
const muzzle = (fill, y = 60) => e(50, y, 12, 9, fill, '') + e(50, y - 4, 4, 2.8, LINE, '') + line(`M50 ${y - 2}v4M45 ${y + 3}q5 3 10 0`, 2.4);

const GUESTS = [
    // Aries: curled horns, a scarf thrown back
    shoulders('#ff5570', p('M30 78q20 10 40 0l2 9q-22 9-44 0Z', '#ffd166'))
    + both(line('M33 34C20 18 3 30 8 47c4 12 20 10 19-2-1-6-8-6-9-1', 14) + line('M33 34C20 18 3 30 8 47c4 12 20 10 19-2-1-6-8-6-9-1', 7.5, '#d9a86c')) + head(CREAM)
    + p('M30 38q3-13 11-9 4-9 12-4 9-4 11 5 6 1 6 8-10-7-20-4-10-3-20 4Z', '#fff') + muzzle('#ffd9c0') + eyes(48) + both(line('M34 40l10 3', 2.6)),
    // Taurus: broad and calm, a flower behind the ear
    shoulders('#2a9d9a') + both(p('M28 34C14 34 10 22 14 14c3 8 9 10 18 11Z', CREAM)) + both(p('M27 46C16 40 10 46 11 51c5 5 12 4 17 1Z', '#b5694a'))
    + head('#c98058', 27, 25) + muzzle('#f0b990', 61) + eyes(47, 12) + both(line('M33 40q5-3 9 0', 2.4))
    + `<g transform="translate(74 33)">${[0, 72, 144, 216, 288].map(a => `<circle cx="0" cy="-5.500" r="4.200" fill="#ff8ea0" stroke="${LINE}" stroke-width="2" transform="rotate(${a})"/>`).join('')}<circle r="3" fill="#ffd166"/></g>`,
    // Gemini: two heads, one coat
    shoulders('#ffd166', p('M50 77v23h38C88 84 72 77 50 77Z', '#58b1f0'))
    + [[33, '#ffd9b8', '#5b3fa8'], [67, '#ffd9b8', '#ff8570']].map(([x, skin, hair], i) =>
        `<g transform="translate(${x} 50)">` + e(0, 0, 16, 18, skin) + p('M-17-1C-18-22 18-22 17-1 10-3 6-8 2-11-3-6-10-3-17-1Z', hair)
        + `<ellipse cx="-6" cy="3" rx="2.600" ry="3.300" fill="${LINE}"/><ellipse cx="6" cy="3" rx="2.600" ry="3.300" fill="${LINE}"/>` + (i ? e(0, 11, 3.4, 3, LINE, '') : line('M-4 10q4 4 8 0', 2.4)) + '</g>').join(''),
    // Cancer: claws up, holding on to a pie
    both(p('M22 62C8 58 4 42 13 32c1 6 4 8 8 7 0-5-2-8 1-12 11 6 13 20 5 28Z', '#ff8570'))
    + p('M22 78C18 50 30 34 50 34s32 16 28 44Z', '#ff8570') + both(line('M40 36v-10', 4) + c(40, 24, 7, CREAM) + `<circle cx="41" cy="24" r="3.200" fill="${LINE}"/>`)
    + blush(58, 18) + smile(56) + p('M18 82q32-14 64 0l-5 18H23Z', '#ffd9a0') + line('M30 85l5 6M44 81l5 7M58 82l4 6M70 86l3 4', 2.6, '#c98058'),
    // Leo: a mane like the sun, and a small crown
    shoulders('#9c2850') + `<g>${Array.from({ length: 12 }, (_, i) => `<ellipse cx="50" cy="18" rx="10" ry="13" fill="#ff9a4d" ${O} transform="rotate(${i * 30} 50 50)"/>`).join('')}</g>`
    + head('#ffd166', 24, 23) + muzzle(CREAM) + eyes(48) + p('M36 26l2-13 7 7 5-10 5 10 7-7 2 13Z', '#ffe98a'),
    // Virgo: a neat bun, wheat, reading glasses
    c(50, 18, 10, '#c98058') + shoulders('#6fc6a8', p('M38 77l12 12 12-12', CREAM)) + head('#ffd9b8', 22, 24)
    + p('M27 52C22 20 78 20 73 52 70 40 62 36 50 34 38 36 30 40 27 52Z', '#c98058')
    + both(c(41, 51, 7, 'rgba(255,255,255,.45)', `stroke="${LINE}" stroke-width="2.400"`)) + line('M48 51h4', 2.4) + eyes(51, 9, 2.8) + smile(64, 4)
    + line('M80 92C82 76 81 66 78 56', 3, '#d9a03a') + [58, 66, 74].map(y => e(75, y, 3, 5, '#ffd166', `stroke="${LINE}" stroke-width="2" transform="rotate(-30 75 ${y})"`) + e(84, y + 2, 3, 5, '#ffd166', `stroke="${LINE}" stroke-width="2" transform="rotate(30 84 ${y + 2})"`)).join(''),
    // Libra: half and half, scales for earrings
    shoulders('#ff8ea0', p('M50 76v24h38C88 84 72 76 50 76Z', '#5b3fa8')) + head('#e8a87c', 22, 24)
    + p('M50 25C24 22 22 48 28 60c4-14 12-18 22-24Z', '#3b2a66') + p('M50 25C76 22 78 48 72 60 68 46 60 42 50 36Z', '#fff0d9')
    + both(line('M26 60v6M15 76l11-10 11 10', 2.4) + p('M12 76h28c-2 11-26 11-28 0Z', '#ffd166', `stroke="${LINE}" stroke-width="2.400"`)) + eyes(51, 9) + smile(63, 5),
    // Scorpio: hood up, the tail watching over the shoulder
    line('M80 92C100 74 98 44 80 30', 13) + line('M80 92C100 74 98 44 80 30', 7, '#9c2850') + p('M86 34C78 32 72 24 60 28c4-10 18-14 27-6 5 5 4 11-1 12Z', '#9c2850')
    + p('M14 100C14 80 20 76 24 62 24 34 36 24 50 24s26 10 26 38c4 14 10 18 10 38Z', '#4a3390') + e(50, 54, 18, 20, '#d9b3e6') + p('M32 50C34 36 66 36 68 50 60 44 56 43 50 50 44 43 40 44 32 50Z', '#2b1a59', '')
    + eyes(55, 8) + both(line('M37 47l9 3', 2.6)) + line('M46 66q5 1 9-2', 2.6),
    // Sagittarius: a feathered cap, arrows on the back
    line('M78 88L90 48M70 86L78 46', 3, '#c98058') + p('M90 48l-5-9 9-4 3 9Z', '#ff8570') + p('M78 46l-5-9 9-3 3 9Z', '#6ff5d0')
    + shoulders('#0f8f7c', p('M26 80l44 20H56L20 86Z', '#c98058')) + head('#f2b98c', 23, 24)
    + p('M22 42C26 18 66 12 84 34 66 32 44 36 22 42Z', '#ff9a4d') + p('M38 24C30 14 26 6 14 6c0 10 8 20 20 23Z', '#6ff5d0') + eyes(52) + smile(62, 7) + both(line('M35 44q5-3 9 0', 2.4)),
    // Capricorn: tall horns, a beard, a tie
    shoulders('#24304f', p('M42 77h16l-8 9Z', '#fff') + p('M50 85l5 5-5 10-5-10Z', '#ff5570')) + both(p('M36 32C32 18 24 10 14 8c0 14 6 24 14 30Z', '#e0c8a0')) + both(p('M27 48C16 42 10 46 10 50c5 5 12 5 17 3Z', '#c9c2dd'))
    + head('#eeeaf8', 23, 25) + p('M42 70q8 5 16 0l-8 14Z', '#c9c2dd') + muzzle('#fff', 61) + eyes(47, 10) + both(line('M34 39h10', 2.6)),
    // Aquarius: hair like a wave, a jug on the shoulder
    shoulders('#5b3fa8') + head('#c98a68', 22, 24)
    + p('M26 58C16 30 34 14 52 18c10-8 28 0 24 14 8 6 4 20-2 26 0-12-6-18-14-18-14 0-20-6-24-6-4 6-8 12-10 24Z', '#58b1f0') + line('M40 24q8-5 14 1M58 26q9-3 12 5', 2.6, '#e4f5ff')
    + eyes(53, 9) + smile(64, 5)
    + p('M70 74c-2-6 2-9 2-13h14c0 4 4 7 2 13 6 8 4 22-9 22s-15-14-9-22Z', '#ffb074') + line('M69 80q10 4 20 0', 2.8, '#9c2850'),
    // Pisces: two fish drifting round a sleepy face
    shoulders('#2a9d9a', line('M24 90q6-5 12 0t12 0 12 0 12 0', 3, '#6ff5d0')) + head('#c4e8f5', 24, 24) + p('M28 44C30 22 70 22 72 44 62 36 54 40 50 34 46 40 38 36 28 44Z', '#7a5fd0')
    + both(line('M35 52q5 4 10 0', 3)) + blush(59, 16) + e(50, 63, 3, 2.6, LINE, '')
    + `<g id="f">${p('M6 32c8-9 18-8 23 0-5 8-15 9-23 0Zm0 0-5-6v12Z', '#ff8570')}<circle cx="23" cy="30" r="1.800" fill="${LINE}"/></g>` + `<g transform="rotate(180 50 46)">${p('M6 32c8-9 18-8 23 0-5 8-15 9-23 0Zm0 0-5-6v12Z', '#ffd166')}<circle cx="23" cy="34" r="1.800" fill="${LINE}"/></g>`,
];

// Before the reveal a guest wears a mask; whoever knows the signs may see through it.
const mask = (x = 50, y = 50, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})">` + p('M-27-7C-16-13-7-9 0-6 7-9 16-13 27-7 27 7 18 12 9 9 4 7 2 4 0 4-2 4-4 7-9 9-18 12-27 7-27-7Z', '#ffd166')
    + `<ellipse cx="-11" cy="0" rx="6" ry="4.500" fill="${LINE}"/><ellipse cx="11" cy="0" rx="6" ry="4.500" fill="${LINE}"/><circle cx="-9.500" cy="-1.200" r="1.400" fill="#fff"/><circle cx="12.500" cy="-1.200" r="1.400" fill="#fff"/></g>`;
const MASKS = { 2: mask(33, 53, 0.62) + mask(67, 53, 0.62), 3: mask(50, 24, 0.95) };

export function guest(id, masked) {
    return `<svg class="guest" viewBox="0 0 100 100" aria-hidden="true">${GUESTS[id]}${masked ? MASKS[id] || mask() : ''}</svg>`;
}

/* ---------------- small pictures, 24 × 24 ---------------- */

const S = `stroke="${LINE}" stroke-width="1.600" stroke-linejoin="round" stroke-linecap="round"`;
const planet = (fill, more = '') => `<circle cx="12" cy="12" r="7.500" fill="${fill}" ${S}/>` + more;
const thin = (d, color) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="1.800" stroke-linecap="round"/>`;

const ICONS = {
    star: `<path d="M12 2.500l2.900 6 6.600.900-4.800 4.600 1.200 6.500-5.900-3.200-5.900 3.200 1.200-6.500-4.800-4.600 6.600-.900Z" fill="#ffd166" ${S}/>`,
    flame: `<path d="M12 2c1 5 7 6.500 7 12.500a7 7 0 0 1-14 0C5 11 7.500 10 8 7c2 1 2.500 2.500 2.500 4C12.500 9 13 5.500 12 2Z" fill="#ff8570" ${S}/><path d="M12 13c.5 2 2.800 2.700 2.800 5a2.800 2.800 0 0 1-5.600 0c0-2.300 2.300-3 2.800-5Z" fill="#ffd166"/>`,
    cake: `<path d="M4 12h16v8H4Z" fill="#ffb074" ${S}/><path d="M4 12h16v3c-2.700 2-5.300-1.500-8 .5-2.700 1.500-5.300-1.500-8 0Z" fill="${CREAM}" ${S}/><path d="M12 12V7" ${S}/><path d="M12 2.500c1.800 2 1.800 4.500 0 4.500s-1.800-2.500 0-4.500Z" fill="#ffd166" ${S}/>`,
    sunrise: `<path d="M5.500 17a6.500 6.500 0 0 1 13 0Z" fill="#ffd166" ${S}/>` + thin('M12 3v3.500M4 8l2.200 2.200M20 8l-2.200 2.200', '#ff9a4d') + thin('M2.500 20.500h19', '#ff8570'),
    book: `<path d="M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Z" fill="${CREAM}" ${S}/><path d="M12 6v14" ${S}/>` + thin('M6 9c1.200-.2 2.200 0 3.300.4M6 12.500c1.200-.2 2.200 0 3.300.4M14.700 9.400c1.100-.4 2.100-.6 3.300-.4M14.700 12.900c1.100-.4 2.100-.6 3.300-.4', '#c98058'),
    crystal: `<path d="M6 20.500c0-3 2-4 6-4s6 1 6 4Z" fill="#ffb074" ${S}/><circle cx="12" cy="10.500" r="7.500" fill="#7a5fd0" ${S}/><path d="M12 6l1.200 3.300 3.300 1.200-3.300 1.200L12 15l-1.200-3.300-3.300-1.200 3.300-1.200Z" fill="#ffd166"/>`,
    sparkle: `<path d="M12 2.500l2.500 7 7 2.500-7 2.500-2.500 7-2.500-7-7-2.500 7-2.500Z" fill="#ffd166" ${S}/>`,
    moon: `<path d="M19 15A8.500 8.500 0 1 1 10 3.500 7 7 0 0 0 19 15Z" fill="#ffe3b8" ${S}/>`,
    fire: `<path d="M12 2.500c1 5 6.500 6 6.500 11.500a6.500 6.500 0 0 1-13 0C5.500 11 8 9.500 8.500 7c1.500.8 2 2 2 3.500C12 9 13 5.500 12 2.500Z" fill="#ff8570" ${S}/>`,
    earth: `<path d="M2.500 20 9 6.500l3.500 6 2.500-4L21.500 20Z" fill="#6fd8c4" ${S}/><path d="M9 6.500l2.200 3.800-2 1.700-2-1.700Z" fill="${CREAM}"/>`,
    air: thin('M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7', '#58b1f0'),
    water: `<path d="M12 2.500c4 5 6.500 8 6.500 11.500a6.500 6.500 0 0 1-13 0C5.500 10.500 8 7.500 12 2.500Z" fill="#c4a6ff" ${S}/><path d="M9 14.500a3 3 0 0 0 2.500 2.800" fill="none" stroke="#fff" stroke-width="1.600" stroke-linecap="round"/>`,
    spring: [0, 72, 144, 216, 288].map(a => `<circle cx="12" cy="7" r="3.600" fill="#ff8ea0" ${S} transform="rotate(${a} 12 12)"/>`).join('') + '<circle cx="12" cy="12" r="2.600" fill="#ffd166"/>',
    summer: `<circle cx="12" cy="12" r="5" fill="#ffd166" ${S}/>` + thin('M12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M5 5l1.700 1.700M17.300 17.300 19 19M19 5l-1.700 1.700M6.700 17.300 5 19', '#ff9a4d'),
    autumn: `<path d="M19.500 4.500C9 4 4.500 9 6 17c8 2 13.500-2.500 13.500-12.500Z" fill="#ff9a4d" ${S}/><path d="M3.500 20.500 14 10" ${S}/>`,
    winter: thin('M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500 12 7l2.500-2.500M9.500 19.500 12 17l2.500 2.500', '#7cc4f5'),
    yes: `<path d="M12 20.500C2 14 3 5.500 8 5.500c2 0 3.200 1.200 4 2.700.8-1.500 2-2.700 4-2.700 5 0 6 8.500-4 15Z" fill="#ff5570" ${S}/>`,
    no: `<path d="M13.500 2.500 5 13.500h5.500L9 21.500 19 10h-6Z" fill="#ffd166" ${S}/>`,
    cardinal: `<path d="M12 21v-9" ${S}/><path d="M12 13C12 7 8 5.500 4 6c0 5 3 7.500 8 7Zm0-2c0-5 3.500-7 8-7 0 5-3 7.500-8 7Z" fill="#6fd8c4" ${S}/>`,
    fixed: `<path d="M6 10.500h12v10H6Z" fill="#ffb074" ${S}/><path d="M8.500 10.500V7a3.500 3.500 0 0 1 7 0v3.500" fill="none" ${S}/><circle cx="12" cy="15" r="1.700" fill="${LINE}"/>`,
    mutable: `<path d="M12 11C9 4 3 4.500 3.500 9c.3 3.500 4 4.500 8.500 3 4.500 1.500 8.200.5 8.500-3C21 4.500 15 4 12 11Zm0 1c-4 .5-6 3-5 5.500S11 19 12 15c1 4 4 5 5 2.500s-1-5-5-5.500Z" fill="#c4a6ff" ${S}/>`,
    mars: planet('#ff5570', thin('M8 10h4M12 15h3.500', '#9c2850')),
    venus: planet('#ffb074', thin('M6 10c4-2 8 2 12 0M6.500 14.500c4-2 7 1.500 11 0', '#fff0d9')),
    mercury: planet('#c9c2dd', '<circle cx="10" cy="10" r="1.800" fill="#8f87ad"/><circle cx="14.500" cy="14" r="1.400" fill="#8f87ad"/>'),
    moonface: '',
    sun: planet('#ffd166', thin('M12 1.200v1.500M12 21.300v1.500M1.200 12h1.500M21.300 12h1.500M4.400 4.400l1 1M18.600 18.600l1 1M19.600 4.400l-1 1M5.400 18.600l-1 1', '#ff9a4d')),
    pluto: planet('#9c6a7a', '<path d="M9 13.500c0-3 3-2.500 3-1.500 0-1 3-1.500 3 1.500 0 1.500-1.700 2.300-3 3-1.300-.7-3-1.500-3-3Z" fill="#fff0d9"/>'),
    jupiter: planet('#ffc98a', thin('M5.500 9.500h13M5 13h14', '#c98058') + `<ellipse cx="14.500" cy="15.500" rx="2" ry="1.200" fill="#ff5570"/>`),
    saturn: `<circle cx="12" cy="12" r="6" fill="#ffd166" ${S}/><path d="M6.200 13.500C2 16.500 1 18.500 3 18.800c3 .4 10-3 14-6.300 3.500-3 5-5.500 3.500-6.300-.8-.4-2.300 0-4 .8" fill="none" ${S}/>`,
    uranus: planet('#8fe3e0', `<path d="M8.500 3.500c-2 6 3 15 7 17" fill="none" ${S}/>`),
    neptune: planet('#5a7ff0', thin('M6 10.500c3-1.500 5 1.500 8 0M9.500 15c2.500-1 4 .8 7 0', '#a5d9fa')),
};
ICONS.moonface = ICONS.moon;

export const iconInner = key => ICONS[key];
export const icon = key => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[key]}</svg>`;
export const planetIcon = key => icon(key === 'moon' ? 'moonface' : key);

/* ---------------- text to pictures ---------------- */

// The texts carry plain symbols; phones draw those as emoji, each in its own way.
// This puts the salon's own marks in their place.
const WORDS = { '⭐': 'star', '🔥': 'flame', '🎂': 'cake', '🌅': 'sunrise', '✨': 'sparkle', '📖': 'book', '🌙': 'moon', '🔮': 'crystal' };
export function dress(html) {
    return html.replace(/[+\d]*\d⭐/gu, s => `<span class="nb">${s}</span>`)
        .replace(/[♈-♓]/g, s => glyph(s.codePointAt(0) - 0x2648))
        .replace(/⭐|🔥|🎂|🌅|✨|📖|🌙|🔮/gu, s => icon(WORDS[s]));
}
