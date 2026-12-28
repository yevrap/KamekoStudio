// The town lends its headset to a game and takes it back (shared/3d/lend.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLender } from '../shared/3d/lend.js';

const townLayer = { of: 'town' };

function fakeSession() {
  const session = {
    asked: [],
    renderState: { baseLayer: townLayer, layers: [], depthNear: 0.05, depthFar: 200 },
    requestAnimationFrame(call) { this.asked.push(call); return this.asked.length; },
    updateRenderState(next) { Object.assign(this.renderState, next); },
    frame() { for (const call of this.asked.splice(0)) call(); }
  };
  return session;
}

function townOn(session) {
  const town = { drawn: 0 };
  const draw = () => { town.drawn++; session.requestAnimationFrame(draw); };
  session.requestAnimationFrame(draw);
  return town;
}

const settle = () => new Promise(done => setImmediate(done));

test('the town draws nothing while a game has the headset, and goes on afterwards', async () => {
  const session = fakeSession(), town = townOn(session);
  let giveBack, guestDrew = 0;
  const lent = createLender(session).lend({
    async enter(given, back) {
      giveBack = back;
      given.updateRenderState({ baseLayer: { of: 'game' }, depthNear: 1 });
      const draw = () => { guestDrew++; given.requestAnimationFrame(draw); };
      given.requestAnimationFrame(draw);
    }
  });
  session.frame();
  await settle();
  const before = town.drawn;
  for (let i = 0; i < 3; i++) session.frame();
  assert.equal(town.drawn, before);
  assert.equal(guestDrew, 3);

  giveBack();
  await lent;
  assert.equal(session.renderState.baseLayer, townLayer);
  assert.equal(session.renderState.depthNear, 0.05);
  for (let i = 0; i < 3; i++) session.frame();
  assert.equal(town.drawn, before + 3);
  assert.ok(guestDrew <= 4, 'the game goes on drawing after it gave the headset back');
});

test('a game that cannot start in VR leaves the town as it was', async () => {
  const session = fakeSession(), town = townOn(session);
  const lent = createLender(session).lend({ enter: async () => { throw new Error('no'); } });
  session.frame();
  await assert.rejects(lent, /no/);
  const before = town.drawn;
  session.frame();
  assert.equal(town.drawn, before + 1);
  assert.equal(session.renderState.baseLayer, townLayer);
});
