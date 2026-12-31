// The colors of the three calm puzzles, Line Up, Drop & Merge and Block Fall. Flat, solid
// and a little soft, so the shapes are sharp and easy on the eyes.
// A tone is a number (6 is Drop & Merge's biggest, 7 to 10 are for Block Fall's ten shapes), or 'quiet' (Block Fall's gray rows) or 'bright' (sparks, white edges).

const NIGHT = {
    tones: ['#6cb4e4', '#e58792', '#e3c26b', '#7fc89a', '#ad9be0', '#e3a06f', '#eef1ff', '#4cc3bf', '#b9d062', '#e193cf', '#f0e4d0'],
    quiet: '#6f7aa6', bright: '#ffffff', star: '#ffd98a',
    ground: '#11142a', board: '#1c2140', square: [44, 52, 92], plate: '#4a5794', frame: '#a9b8f5', mark: 'rgba(17, 20, 42, .55)', wall: '#8f98bd', lit: 'rgba(255, 255, 255, .28)', face: 'rgba(17, 20, 42, .78)', eye: '#f7f8ff', pupil: '#161a34', text: '#ffffff', halo: 'rgba(17, 20, 42, .85)'
};
const DAY = {
    tones: ['#3288c4', '#cc5767', '#d19a1c', '#3f9c68', '#7f69c8', '#d17a3a', '#3b4568', '#1b9a9c', '#8ba31f', '#c257a4', '#8d6d50'],
    quiet: '#93a0c2', bright: '#1d2543', star: '#c07f0c',
    ground: '#eef2fa', board: '#dfe6f4', square: [211, 220, 240], plate: '#b3c1e6', frame: '#5a6fb8', mark: 'rgba(255, 255, 255, .75)', wall: '#7c88ab', lit: 'rgba(255, 255, 255, .38)', face: 'rgba(255, 255, 255, .95)', eye: '#ffffff', pupil: '#1d2543', text: '#1d2543', halo: 'rgba(238, 242, 250, .9)'
};

export const paletteFor = dark => (dark ? NIGHT : DAY);
export const colorOf = (palette, tone) => (typeof tone === 'number' ? palette.tones[tone] : palette[tone]);
export const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t))})`;
