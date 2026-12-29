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

/** For VR. solids is shared/3d/solids.js, which the flat page never loads. Call the result each frame. */
export function buildBar({ many, slab, roundedBox }, group, palette, { x0, x1, y, r }) {
    // One unit long from its left end, so filling it is only a stretch.
    const bar = many(slab(roundedBox(0, -r, 1, r, 0), r * 0.7, 0), 2, { flat: true });
    group.add(bar.mesh);
    return got => {
        bar.reset();
        bar.add({ x: x0, y, wide: x1 - x0, tall: 1, deep: 1, tone: `rgb(${palette.square})` });
        if (got > 0) bar.add({ x: x0, y, z: r * 0.3, wide: (x1 - x0) * got, tall: 1, deep: 1, tone: palette.tones[3] });
        bar.done();
    };
}
