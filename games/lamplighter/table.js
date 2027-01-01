// The table: its rules and physics, with nothing of the screen in them, so the page, VR and the
// tests all play the same one. tell(what, detail) reports what happened, for picture and sound.
// Units: the table is 10 wide and 18 long. x goes right, y goes up the slope, 0,0 is the
// middle of the near end. A VR view only has to scale this.
export const W = 5, H = 18, R = 0.34;
export const STEP = 1 / 480, GRAVITY = 12, FASTEST = 22;
export const FLIP = { x: 2.55, y: 2.85, long: 2.2, r: 0.2, down: -0.44, up: 0.5, speed: 13 };
export const BALLS = 3, SAFE = 7;            // a lantern lost in its first seconds comes back, once each
// A thumb on glass is never quite on time. A press that comes a little late still scoops up a lantern
// this far under the flipper, and one a little early still strikes for this many seconds.
export const SCOOP = 1.1, LIVE = 0.13;
export const FLAME = 2.2;                   // seconds a lantern burns after a flipper strikes it

// tell(what, detail) reports what happened, for the picture and the sound.
export function createTable(place, tell = () => {}, random = Math.random) {
    const walls = [];                // { ax, ay, bx, by, r, bounce, kick, thing }
    const wall = (ax, ay, bx, by, more = {}) => walls.push({ ax, ay, bx, by, r: 0.1, bounce: 0.45, kick: 0, ...more });
    const line = (points, more) => points.slice(1).forEach((p, i) => wall(...points[i], ...p, more));

    const arch = [];
    for (let i = 0; i <= 8; i++) { const a = Math.PI / 2 * i / 8; arch.push([W - 2.6 + 2.6 * Math.cos(a), H - 2.6 + 2.6 * Math.sin(a)]); }
    line([[W, -2], ...arch, ...arch.slice().reverse().map(([x, y]) => [-x, y]), [-W, -2]], { edge: true });
    for (const s of [-1, 1]) {
        line([[s * 4, 6.1], [s * 4, 4.45], [s * FLIP.x, FLIP.y + 0.12]], { fence: true });
        // The bush over each flipper throws the lantern back up.
        line([[s * 2.05, 4.2], [s * 3, 4.95], [s * 3, 6.3]], { bush: s });
        wall(s * 3, 6.3, s * 2.05, 4.2, { bush: s, kick: 7 });
    }

    const things = place.things.map((t, i) => ({ ...t, id: i, lit: false }));
    for (const t of things) {
        if (t.kind === 'house') {
            const s = t.side;
            t.shape = [[s * W, t.y + 1.5], [s * 3.75, t.y + 0.65], [s * 3.75, t.y - 0.6], [s * W, t.y - 1.1]];
            line(t.shape, { thing: t, r: 0.06, bounce: 0.6, kick: 3 });
            t.x = s * 3.9;
        } else if (t.kind === 'lamp') Object.assign(t, { r: 0.5, kick: 8 });
        else if (t.kind === 'tent') Object.assign(t, { r: 1.05, kick: 6 });
        else t.r = 0.55;
    }
    const { pond, wells, bell } = place;
    const posts = things.filter(t => t.kind === 'lamp' || t.kind === 'tent');
    const flowers = things.filter(t => t.kind === 'flower');

    const table = {
        place, pond, wells, bell, edge: [[W, -2], ...arch, ...arch.slice().reverse().map(([x, y]) => [-x, y]), [-W, -2]], things, walls, posts, time: 0, state: 'hang', left: BALLS, free: true, balls: [], moon: 0, sinceLit: 0,
        springs: [{ side: -1, ready: true }, { side: 1, ready: true }],
        flippers: [-1, 1].map(side => ({ side, angle: FLIP.down, turn: 0, held: false, live: 0 })),
        sail: place.sail ? { ...place.sail, angle: 0.5 } : null,
        lit: () => things.filter(t => t.lit).length
    };
    const ball = (x, y, vx, vy) => ({ x, y, vx, vy, age: 0, slow: 0, away: 0, flown: 0, flame: 0 });

    table.drop = () => {
        if (table.state !== 'hang') return;
        table.state = 'play';
        table.balls.push(ball(table.moon, H - 1.3, 0, -2));
        table.sinceLit = 0;
        tell('drop');
    };
    table.flip = (side, held) => {
        const f = table.flippers[side < 0 ? 0 : 1];
        if (held && !f.held) {
            tell('flip', f);
            f.live = (FLIP.up - f.angle) / FLIP.speed + LIVE;
            for (const b of table.balls) scoop(f, b);
        }
        f.held = held;
    };
    // Lifts a lantern that has just slipped past a flipper back onto it.
    function scoop(f, b) {
        const [ax, ay, bx, by] = table.flipperLine(f), dx = (bx - ax) / FLIP.long, dy = (by - ay) / FLIP.long;
        const along = (b.x - ax) * dx + (b.y - ay) * dy, over = ((b.y - ay) * dx - (b.x - ax) * dy) * -f.side;
        const top = FLIP.r + R;
        if (b.vy > 0 || along < 0.3 || along > FLIP.long + 0.6 || over > top || over < -SCOOP) return;
        const on = Math.min(along, FLIP.long - 0.1);
        b.x = ax + dx * on + dy * f.side * top; b.y = ay + dy * on - dx * f.side * top;
        b.vx *= 0.3; b.vy = 0;
    }
    // For one hand: the flipper the next lantern down is heading for.
    table.nearest = () => {
        const coming = table.balls.filter(b => b.vy < 3).sort((a, b) => a.y - b.y)[0] || table.balls[0];
        return (coming ? coming.x + coming.vx * 0.06 : table.moon) < 0 ? -1 : 1;
    };
    table.ends = (x, y, angle, long) => [x + Math.cos(angle) * long, y + Math.sin(angle) * long];
    table.flipperLine = f => {
        const x = f.side * FLIP.x;
        return [x, FLIP.y, ...table.ends(x, FLIP.y, f.side < 0 ? f.angle : Math.PI - f.angle, FLIP.long)];
    };

    // Only a burning lantern lights things, and only your flippers set it burning. So every
    // light is one you shot for; a lantern left to bounce about by itself lights nothing.
    function light(t, b) {
        if (!t || t.lit || b.flame <= 0) return;
        t.lit = true;
        table.sinceLit = 0;
        const n = table.lit();
        tell('light', { thing: t, n, of: things.length });
        if (t.kind === 'tent') for (const s of [-1, 1]) table.balls.push({ ...ball(t.x + s * 1.5, t.y + 0.4, s * 5, 9), flame: FLAME });
        if (n === things.length) { table.state = 'won'; tell('won', b); }
    }

    // Pushes the ball out of something at cx,cy and turns it round. sx,sy is how fast the
    // thing's own surface moves there.
    function bounce(b, cx, cy, reach, { bounce: back, kick = 0, thing, bush }, sx = 0, sy = 0) {
        let nx = b.x - cx, ny = b.y - cy;
        const far = Math.hypot(nx, ny);
        if (far >= reach || far === 0) return false;
        nx /= far; ny /= far;
        b.x = cx + nx * reach; b.y = cy + ny * reach;
        const into = (b.vx - sx) * nx + (b.vy - sy) * ny;
        if (into < 0) {
            const hard = -into;
            b.vx -= (1 + back) * into * nx; b.vy -= (1 + back) * into * ny;
            if (kick && hard > 1) {
                const off = (random() - 0.5) * 0.16;   // so that it never repeats itself for ever
                b.vx += kick * (nx - ny * off); b.vy += kick * (ny + nx * off);
                tell('kick', { thing, bush, x: cx, y: cy });
            } else if (hard > 2.5) tell('knock', { hard, x: cx, y: cy });
            light(thing, b);
        }
        return true;
    }
    function hitLine(b, ax, ay, bx, by, r, how, sx, sy) {
        const dx = bx - ax, dy = by - ay;
        const t = Math.max(0, Math.min(1, ((b.x - ax) * dx + (b.y - ay) * dy) / (dx * dx + dy * dy)));
        const cx = ax + dx * t, cy = ay + dy * t;
        return bounce(b, cx, cy, r + R, how, sx ? sx(cx, cy) : 0, sy ? sy(cx, cy) : 0);
    }

    // A shot from a flipper bends a little towards the nearest thing still dark, more so
    // the longer nothing was lit: a thumb on glass can't aim like a hand on a machine.
    function bend(b) {
        const speed = Math.hypot(b.vx, b.vy);
        if (b.flown <= 0 || b.vy < 4) return;
        let best = null;
        for (const t of things) {
            if (t.lit) continue;
            const dx = t.x - b.x, dy = t.y - b.y;
            const off = Math.atan2(b.vx * dy - b.vy * dx, b.vx * dx + b.vy * dy);
            if (Math.abs(off) < 0.45 && (!best || Math.abs(off) < Math.abs(best))) best = off;
        }
        if (best === null) return;
        const most = (0.5 + Math.min(1, table.sinceLit / 25) * 1.1) * STEP;
        const a = Math.atan2(b.vy, b.vx) + Math.max(-most, Math.min(most, best));
        b.vx = Math.cos(a) * speed; b.vy = Math.sin(a) * speed;
    }

    function moveBall(b) {
        b.age += STEP; b.flown -= STEP; b.flame = Math.max(0, b.flame - STEP);
        b.vy -= GRAVITY * STEP;
        bend(b);
        const speed = Math.hypot(b.vx, b.vy);
        if (speed > FASTEST) { b.vx *= FASTEST / speed; b.vy *= FASTEST / speed; }
        b.x += b.vx * STEP; b.y += b.vy * STEP;
        for (const w of walls) hitLine(b, w.ax, w.ay, w.bx, w.by, w.r, w);
        for (const p of posts) bounce(b, p.x, p.y, p.r + R, { bounce: 0.5, kick: p.kick, thing: p });
        for (const t of flowers) if (Math.hypot(b.x - t.x, b.y - t.y) < t.r + R * 0.6) light(t, b);
        const s = table.sail;
        if (s) {
            const [x, y] = table.ends(s.x, s.y, s.angle, s.long);
            hitLine(b, 2 * s.x - x, 2 * s.y - y, x, y, 0.16, { bounce: 0.5 }, (cx, cy) => -s.speed * (cy - s.y), (cx) => s.speed * (cx - s.x));
        }
        for (const f of table.flippers) {
            const [ax, ay, bx, by] = table.flipperLine(f), strikes = f.held && f.live > 0;
            const turn = (strikes ? Math.max(f.turn, FLIP.speed * 0.8) : f.turn) * -f.side;
            if (hitLine(b, ax, ay, bx, by, FLIP.r, { bounce: 0.25 }, (cx, cy) => -turn * (cy - ay), cx => turn * (cx - ax)) && strikes && b.vy > 0) {
                if (b.flame < FLAME - 0.3) tell('strike', b);
                b.flown = 0.9; b.flame = FLAME;
            }
        }
        // Water puts the lantern out.
        if (pond && b.flame > 0 && Math.hypot(b.x - pond.x, b.y - pond.y) < pond.r) { b.flame = 0; tell('hiss', b); }
        // Into one well and out of the other, just as fast.
        b.away -= STEP;
        if (wells && b.away <= 0) {
            const i = wells.findIndex(w => Math.hypot(b.x - w.x, b.y - w.y) < 0.42);
            if (i >= 0) {
                const from = wells[i], to = wells[1 - i];
                tell('well', { from, to });
                b.x = to.x; b.y = to.y; b.away = 0.5;
            }
        }
        // A burning lantern rings the bell, and the nearest thing still dark lights up.
        if (bell && bounce(b, bell.x, bell.y, bell.r + R, { bounce: 0.5, kick: 6 }) && b.flame > 0 && !(b.rang > table.time)) {
            b.rang = table.time + 0.4;
            const dark = things.filter(t => !t.lit).sort((p, q) => Math.hypot(p.x - bell.x, p.y - bell.y) - Math.hypot(q.x - bell.x, q.y - bell.y));
            tell('ring', bell);
            light(dark[0], b);
            if (table.state !== 'play') return;
        }
        // A spring at each side saves one lantern.
        for (const spring of table.springs) {
            if (spring.ready && b.y < 1.2 && b.x * spring.side > 4) {
                spring.ready = false;
                b.vx = -spring.side * 0.5; b.vy = 24;
                b.x = spring.side * 4.5;
                tell('spring', spring);
            }
        }
        // Resting on something other than a flipper: a small push.
        b.slow = Math.hypot(b.vx, b.vy) < 0.7 && !table.flippers.some(f => f.held) ? b.slow + STEP : 0;
        if (b.slow > 1.5) { b.vx = (random() - 0.5) * 6; b.vy = 6; b.slow = 0; }
    }

    table.step = () => {
        table.time += STEP;
        table.moon = Math.sin(table.time * 1.1) * 2.2;
        for (const f of table.flippers) {
            const to = f.held ? FLIP.up : FLIP.down, go = (f.held ? FLIP.speed : -FLIP.speed * 0.6) * STEP;
            const next = Math.abs(to - f.angle) <= Math.abs(go) ? to : f.angle + go;
            f.turn = (next - f.angle) / STEP;
            f.angle = next;
            f.live = Math.max(0, f.live - STEP);
        }
        if (table.sail) table.sail.angle += table.sail.speed * STEP;
        if (table.state !== 'play') return;
        table.sinceLit += STEP;
        for (const b of table.balls.slice()) {
            moveBall(b);
            if (table.state !== 'play') return;
            if (b.y > -1) continue;
            table.balls.splice(table.balls.indexOf(b), 1);
            if (table.balls.length) { tell('dim', b); continue; }
            if (b.age < SAFE && table.free) { table.free = false; tell('again', b); } else { table.left--; table.free = true; tell('lost', b); }
            table.state = table.left ? 'hang' : 'over';
            if (table.state === 'over') tell('over');
        }
    };
    return table;
}
