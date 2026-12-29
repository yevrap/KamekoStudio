// Uses a page that is open in a frame as a finger or a mouse would: a game on a screen in VR
// gets the same pointer events, clicks, scrolling and arrow keys as on a computer.
const ID = 77;                     // the pointer's number, not one the browser hands out
const HOLD = 10;                   // pixels a press may shake before it becomes a drag
const SCROLL_FROM = 16;
const SCROLL_FROM_BUTTON = 48;     // a hand dips as it pinches, which must not turn a press on a button into scrolling
const PUSHED = 0.5;                // how far a stick goes to count as an arrow key
const ARROWS = { ArrowLeft: s => s.x < -PUSHED, ArrowRight: s => s.x > PUSHED, ArrowUp: s => s.y < -PUSHED, ArrowDown: s => s.y > PUSHED };

// onLink(address): a link was pressed. It isn't followed, because that could end VR.
export function createPageFinger(win, { onLink }) {
    const doc = win.document;
    let at = { x: 0, y: 0 };
    let under = null, held = null, captured = null;
    const keys = new Set();

    // The browser refuses to capture a pointer it doesn't know.
    const { setPointerCapture, releasePointerCapture, hasPointerCapture } = win.Element.prototype;
    Object.assign(win.Element.prototype, {
        setPointerCapture(id) { if (id === ID) captured = held && this; else setPointerCapture.call(this, id); },
        releasePointerCapture(id) { if (id !== ID) releasePointerCapture.call(this, id); else if (captured === this) captured = null; },
        hasPointerCapture(id) { return id === ID ? captured === this : hasPointerCapture.call(this, id); }
    });

    const find = () => doc.elementFromPoint(at.x, at.y) || doc.body;
    const where = () => ({ clientX: at.x, clientY: at.y, screenX: at.x, screenY: at.y, view: win, composed: true });

    function send(type, target, options = {}) {
        return target.dispatchEvent(new win.PointerEvent(type, {
            ...where(), bubbles: true, cancelable: true, pointerId: ID, pointerType: 'mouse', isPrimary: true,
            button: -1, buttons: held ? 1 : 0, pressure: held ? 0.5 : 0, ...options
        }));
    }

    const line = element => { const all = []; for (let e = element; e; e = e.parentElement) all.push(e); return all; };
    function goOver(next) {
        if (next === under) return;
        const was = line(under), now = line(next);
        if (under && under.isConnected) send('pointerout', under, { relatedTarget: next });
        for (const e of was) if (!now.includes(e)) send('pointerleave', e, { bubbles: false });
        if (next) send('pointerover', next, { relatedTarget: under });
        for (const e of now.reverse()) if (!was.includes(e)) send('pointerenter', e, { bubbles: false });
        under = next;
    }

    function scrollerAt(element, across = false) {
        const all = line(element), dialog = all.findIndex(e => e.matches('dialog:modal'));
        // Under an open dialog, the page stays where it is.
        return (dialog < 0 ? all : all.slice(0, dialog + 1)).find(e => {
            const looks = win.getComputedStyle(e);
            return across ? e.scrollWidth > e.clientWidth + 2 && /auto|scroll/.test(looks.overflowX)
                : e.scrollHeight > e.clientHeight + 2 && (/auto|scroll/.test(looks.overflowY) || e === doc.scrollingElement && looks.overflowY !== 'hidden');
        }) || null;
    }

    function click(target) {
        if (!target || target.closest(':disabled')) return;
        const link = target.closest('a[href]');
        if (link && !link.getAttribute('href').startsWith('#')) {
            // The game may use the press itself; otherwise the link is ours to follow.
            const stop = e => { if (!e.defaultPrevented) onLink(link.href); e.preventDefault(); };
            win.addEventListener('click', stop, { once: true });
            target.dispatchEvent(new win.PointerEvent('click', { ...where(), bubbles: true, cancelable: true, detail: 1 }));
            win.removeEventListener('click', stop);
            return;
        }
        const list = target.closest('select');
        if (list) {
            // Its own list of choices can't open here, so a press goes to the next one.
            const open = [...list.options].filter(o => !o.disabled);
            if (open.length) list.value = open[(open.indexOf(list.selectedOptions[0]) + 1) % open.length].value;
            for (const type of ['input', 'change']) list.dispatchEvent(new win.Event(type, { bubbles: true }));
            return;
        }
        target.dispatchEvent(new win.PointerEvent('click', { ...where(), bubbles: true, cancelable: true, detail: 1, pointerId: ID, pointerType: 'mouse' }));
    }

    function slide(input) {
        const box = input.getBoundingClientRect(), low = Number(input.min || 0), high = Number(input.max || 100);
        input.value = low + (high - low) * Math.min(1, Math.max(0, (at.x - box.x) / box.width));
        input.dispatchEvent(new win.Event('input', { bubbles: true }));
    }

    return {
        get over() { return held ? held.target : under; },
        get pressed() { return Boolean(held); },

        move(x, y) {
            if (x === at.x && y === at.y) return;
            if (held && !held.moved && Math.hypot(x - held.x, y - held.y) < HOLD) return;     // a hand shakes as it pinches
            const dy = y - at.y, dx = x - at.x;
            at = { x, y };
            if (!held) {
                goOver(find());
                send('pointermove', under);
                return;
            }
            held.moved = true;
            if (held.slider) return slide(held.slider);
            if (!captured && !held.scroll && held.canScroll && Math.abs(y - held.y) > held.scrollFrom && Math.abs(y - held.y) > Math.abs(x - held.x)) {
                held.scroll = held.canScroll;
                send('pointercancel', held.target);
            }
            if (held.scroll) {
                held.scroll.scrollTop -= dy;
                held.scroll.scrollLeft -= dx;
                held.scroll.dispatchEvent(new win.Event('scroll'));
                return;
            }
            send('pointermove', captured || find());
        },

        press() {
            if (held) return;
            const target = find();
            goOver(target);
            held = { target, ...at, moved: false, scrollFrom: target.closest('button, a[href], select, label, [role=button]') ? SCROLL_FROM_BUTTON : SCROLL_FROM };
            const slider = target.closest('input[type=range]');
            const wanted = send('pointerdown', target, { button: 0 });
            if (slider) slide(held.slider = slider);
            if (wanted && !captured && win.getComputedStyle(target).touchAction !== 'none') held.canScroll = scrollerAt(target);
        },

        release() {
            if (!held) return;
            const { target, scroll, slider } = held, end = captured || find();
            held = null;
            if (scroll) return;
            send('pointerup', end, { button: 0 });
            if (slider) return slider.dispatchEvent(new win.Event('change', { bubbles: true }));
            const had = captured;
            captured = null;
            if (had) send('lostpointercapture', had);
            // As on a page: the click goes to what was under both the press and the release.
            const now = had || find();
            click(line(target).find(e => e.isConnected && e.contains(now)));
            goOver(find());
        },

        cancel() {
            if (!held) return;
            const target = captured || held.target;
            held = captured = null;
            send('pointercancel', target);
            this.stick({ x: 0, y: 0 }, 0);
        },

        // A thumbstick scrolls what you point at, or else is the arrow keys.
        stick(s, dt) {
            const list = Math.abs(s.y) > 0.2 && !keys.size && under && scrollerAt(under);
            if (list) {
                list.scrollTop += s.y * 1100 * dt;
                list.dispatchEvent(new win.Event('scroll'));
                return;
            }
            for (const [key, isOn] of Object.entries(ARROWS)) {
                const on = isOn(s);
                if (on === keys.has(key)) continue;
                keys[on ? 'add' : 'delete'](key);
                (doc.activeElement || doc.body).dispatchEvent(new win.KeyboardEvent(on ? 'keydown' : 'keyup', { key, code: key, bubbles: true, cancelable: true }));
            }
        }
    };
}
