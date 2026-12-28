// Sparks and short words over a puzzle's board, in the board's own units. No drawing here:
// the page draws them flat, and VR draws the same list in the air.

export function createEffects(unit = 1) {
    const fx = {
        list: [],
        burst(x, y, tone, count, force = 3.5) {
            for (let i = 0; i < count; i++) {
                const a = Math.random() * Math.PI * 2, v = force * unit * (0.35 + Math.random() * 0.65);
                fx.list.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - unit, fall: 8 * unit, left: 0.6, life: 0.6, tone, size: unit * (0.045 + Math.random() * 0.04) });
            }
        },
        word(text, x, y, size = 0.62) {
            fx.list.push({ text, x, y, vx: 0, vy: -0.7 * unit, fall: 0, left: 1.2, life: 1.2, size: size * unit });
        },
        update(dt) {
            if (!fx.list.length) return;
            for (const b of fx.list) {
                b.left -= dt;
                b.vy += b.fall * dt;
                b.x += b.vx * dt;
                b.y += b.vy * dt;
            }
            fx.list = fx.list.filter(b => b.left > 0);
        }
    };
    return fx;
}
