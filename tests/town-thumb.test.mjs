import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pullOf, RUN_FROM, STICK_REACH } from '../shared/3d/thumb.js';

const screen = { w: 390, h: 844 };

test('a thumb pushes as far as it is pulled, and no further than the ring', () => {
    const from = { x: 200, y: 500 };
    assert.deepEqual(pullOf(from, from, screen), { x: 0, y: 0, far: 0, from });
    const half = pullOf(from, { x: 200, y: 500 - STICK_REACH / 2 }, screen);
    assert.ok(Math.abs(half.y + 0.5) < 1e-9 && half.x === 0 && half.far === 0.5);
    const past = pullOf(from, { x: 290, y: 500 }, screen);
    assert.equal(past.x, 1);
    assert.ok(past.far > RUN_FROM);
    assert.deepEqual(past.from, from);
});

test('beside the edge there is still room to run towards it, on every side', () => {
    for (const [from, at] of [[[350, 500], [388, 500]], [[40, 500], [2, 500]], [[200, 800], [200, 842]]]) {
        const pull = pullOf({ x: from[0], y: from[1] }, { x: at[0], y: at[1] }, screen);
        assert.ok(pull.far >= RUN_FROM, `from ${from} to ${at} is only ${pull.far}`);
    }
    assert.equal(pullOf({ x: 350, y: 500 }, { x: 300, y: 500 }, screen).far, 1, 'away from the edge it is as ever');
});

test('the ring comes along with a thumb that goes far, so turning back is a short way', () => {
    const { from } = pullOf({ x: 100, y: 600 }, { x: 100, y: 300 }, screen);
    assert.ok(from.y < 420 && from.y > 380);
    assert.ok(pullOf(from, { x: 100, y: 440 }, screen).y > 0);
});
