// Lends the headset to a game in a frame, and takes it back. A web page can't hand VR to the
// next page, but pages of one site in one tab can share a session: only one of them draws.
const PATIENCE = 6000;             // milliseconds until a game that shows nothing gives it back

// The session's frames go to one of the two at a time. three.js asks for each next frame with
// the same function, so the town's is known by the first one that comes.
export function createLender(session) {
    const ask = session.requestAnimationFrame.bind(session);
    let lent = false, town = null, parked = null, onParked = null;

    session.requestAnimationFrame = call => {
        if (lent && town === null) town = call;
        if (call !== town) return lent ? ask(call) : 0;
        if (!lent) return ask(call);
        parked = call;
        if (onParked) onParked();
        return 0;
    };

    return {
        // guest: { enter(session, back) }, which resolves once it has drawn. Resolves when it is
        // done; rejects when it never began. Either way the town has the headset again.
        async lend(guest) {
            const { baseLayer, layers, depthNear, depthFar } = session.renderState;
            town = null;
            const waiting = new Promise(done => { onParked = done; });
            lent = true;
            await waiting;
            try {
                await new Promise((done, failed) => {
                    let began = false;
                    const late = setTimeout(() => { if (!began) failed(new Error('nothing was drawn')); }, PATIENCE);
                    guest.enter(session, done).then(() => { began = true; }, failed).finally(() => clearTimeout(late));
                });
            } finally {
                lent = false;
                try {
                    session.updateRenderState({ depthNear, depthFar, ...(layers && layers.length ? { layers: [...layers] } : { baseLayer }) });
                    ask(parked);
                } catch { /* the session has ended */ }
            }
        }
    };
}
