// The weather you get with tickets: ten minutes of it, counted only while you are outside in
// the town. No drawing here; world.js, air.js and weather-sky.js show it. Why it works the way
// it does: docs/planning/prizes.md.
import { WEATHERS, tickets, spend } from '../prizes.js';

const SAVED = 'arcadeTown_weather';
export const LASTS = 600;            // seconds
const SAVE_EVERY = 5;

const hex = color => [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
const SNOW = hex('#eaf4ff');
const snowy = (color, share) => '#' + hex(color).map((v, i) => Math.round(v + (SNOW[i] - v) * share).toString(16).padStart(2, '0')).join('');
const LOOKS = {
    // It lies on everything.
    snow: s => ({ air: 'snowfall', sky: '#a9bfd6', water: '#cdeaf5',
        grass: snowy(s.grass, 0.94), path: snowy(s.path, 0.85), roofA: snowy(s.roofA, 0.78), roofB: snowy(s.roofB, 0.78),
        leafA: snowy(s.leafA, 0.6), leafB: snowy(s.leafB, 0.5) }),
    rain: () => ({ air: 'rain', sky: '#6fa6d8' }),
    stars: () => ({ air: 'stardust', time: 'night' })
};
/** The town's style with this weather over it. The style itself stays as it is. */
export const weathered = (style, id) => id ? { ...style, ...LOOKS[id](style) } : style;

export function makeWeather(storage = localStorage) {
    let on = null, left = {}, unsaved = 0;
    // on may be one that isn't paid for yet: you pay when you walk out into it.
    const save = () => {
        unsaved = 0;
        try { storage.setItem(SAVED, JSON.stringify({ on: on || '', left })); } catch { /* it runs anyway */ }
    };
    const priceOf = id => WEATHERS.find(w => w.id === id).price;
    const weather = {
        /** What is saved, which the Prizes page may have changed. */
        load() {
            on = null;
            left = {};
            unsaved = 0;
            try {
                const saved = JSON.parse(storage.getItem(SAVED));
                if (WEATHERS.some(w => w.id === saved.on)) on = saved.on;
                for (const { id } of WEATHERS) if (saved.left[id] > 0) left[id] = Math.min(LASTS, Number(saved.left[id]));
            } catch { /* clear skies */ }
        },
        now: () => on,
        minutes: id => Math.ceil((left[id] || 0) / 60),
        canHave: id => on === id || left[id] > 0 || tickets(storage) >= priceOf(id),
        /** Starts it, or stops it and keeps the time that is left. */
        toggle(id) {
            if (!this.canHave(id)) return;
            on = on === id ? null : id;
            save();
        },
        /** Time outside. Says when something happened: 'began' (and is paid for),
         * 'over', or 'short' when the tickets were spent on something else first. */
        tick(dt) {
            if (!on) return null;
            if (!(left[on] > 0)) {
                if (!spend(priceOf(on), storage)) {
                    on = null;
                    save();
                    return 'short';
                }
                left[on] = LASTS;
                save();
                return 'began';
            }
            left[on] = Math.max(0, left[on] - dt);
            unsaved += dt;
            if (!left[on]) {
                on = null;
                save();
                return 'over';
            }
            if (unsaved > SAVE_EVERY) save();
            return null;
        }
    };
    weather.load();
    return weather;
}
