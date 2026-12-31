// A picture for "How to play" (shared/how.js), painted with a puzzle's own drawing, with the
// shared marks on top. Places are in the picture's 160 by 100.
export function scene(paint, marks = '') {
    const canvas = document.createElement('canvas'), k = 3;
    canvas.width = 160 * k;
    canvas.height = 100 * k;
    const ctx = canvas.getContext('2d');
    ctx.scale(k, k);
    paint(ctx);
    return `<image href="${canvas.toDataURL()}" width="160" height="100"/>${marks}`;
}
