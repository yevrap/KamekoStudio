// The bar over a puzzle's board that shows how far along the level is, the same in all three
// and in VR. Places are in the game's own units: { x0, x1, y, r }, its ends, its middle and
// half its height. got: 0 to 1.

export const BAR = 0.55;                 // room it takes over a board of squares, in squares

export function drawBar(ctx, palette, { x0, x1, y, r }, got) {
    for (const [end, color] of [[x1, palette.board], [x0 + (x1 - x0) * got, palette.tones[3]]]) {
        if (end <= x0 + r * 0.01) continue;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(x0, y - r, Math.max(r * 2, end - x0), r * 2, r);
        ctx.fill();
    }
}

/**
 * The same bar with what is left to do at its right end: a small picture and a number.
 * goal: { left, wide, picture(ctx, palette) }, the picture drawn one unit tall around 0, 0.
 * tall: how tall both are, in the game's units. size: pixels per unit.
 */
export function drawGoal(ctx, palette, place, got, tall, size, { left, wide = 1, picture }) {
    const from = place.x1 - (wide + 2.15) * tall;
    drawBar(ctx, palette, { ...place, x1: from }, got);
    ctx.save();
    ctx.translate(from + (0.45 + wide / 2) * tall, place.y);
    ctx.scale(tall, tall);
    picture(ctx, palette);
    ctx.restore();
    ctx.save();
    // Type is set in pixels: a browser may round a font smaller than that.
    ctx.translate(from + (0.7 + wide) * tall, place.y);
    ctx.scale(1 / size, 1 / size);
    ctx.font = `700 ${tall * size}px system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = palette.text;
    ctx.fillText(left, 0, tall * size * 0.06);
    ctx.restore();
}

/** For VR. solids is shared/3d/solids.js, which the flat page never loads. Call the result each frame, with -1 to hide it. */
export function buildBar({ many, slab, roundedBox }, group, palette, { x0, x1, y, r }) {
    // One unit long from its left end, so filling it is only a stretch.
    const bar = many(slab(roundedBox(0, -r, 1, r, 0), r * 0.7, 0), 2, { flat: true });
    group.add(bar.mesh);
    return got => {
        bar.reset();
        if (got >= 0) bar.add({ x: x0, y, wide: x1 - x0, tall: 1, deep: 1, tone: `rgb(${palette.square})` });
        if (got > 0) bar.add({ x: x0, y, z: r * 0.3, wide: (x1 - x0) * got, tall: 1, deep: 1, tone: palette.tones[3] });
        bar.done();
    };
}
