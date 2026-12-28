// Draws a page that is open in a frame onto a canvas, so a game made of ordinary page
// elements can be shown on a screen in VR. It never leaves the device.
//
// Browsers can't draw a page to a canvas directly, but they can draw a picture (SVG) with
// page elements in it. So the frame's elements are copied into such a picture whenever they
// change. The game's own canvases change every frame; they are drawn straight from the game,
// between a picture of what is behind them and one of what is in front.
//
// The browser stops running a page's own animations while you are in VR, so tick() moves them on.

const SVG = 'http://www.w3.org/2000/svg';
const XHTML = 'http://www.w3.org/1999/xhtml';
const LIVE = 0.08;                 // a canvas filling this much of the page is drawn live
const REST = 60;                   // milliseconds between two pictures of the elements, at least
const LEFT_OUT = /^(script|style|link|base|iframe|audio|video|noscript|template)$/i;
const NOT_LOOKS = new Set(['offset', 'computedOffset', 'easing', 'composite']);
const FREEZE = '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important;scrollbar-width:none!important}';

const files = new Map();           // address → a data: address, or a promise of it

function asData(url) {
    if (url.startsWith('data:')) return url;
    if (!files.has(url)) {
        files.set(url, fetch(url).then(r => r.ok ? r.blob() : Promise.reject(new Error(r.status))).then(blob => new Promise(done => {
            const reader = new FileReader();
            reader.onload = () => { files.set(url, reader.result); done(reader.result); };
            reader.readAsDataURL(blob);
        })).catch(() => { files.set(url, 'data:,'); return 'data:,'; }));
    }
    return files.get(url);
}

// Puts files into CSS text itself, because a picture may not load any.
async function withFiles(css, base) {
    const found = [...css.matchAll(/url\(\s*(['"]?)(.*?)\1\s*\)/g)].filter(m => !/^(data:|#)/.test(m[2]));
    for (const [whole, , address] of found) css = css.replace(whole, `url("${await asData(new URL(address, base).href)}")`);
    return css;
}

// A sheet as it was written: the browser's own copy of the rules loses some that use var().
async function wordsOf(sheet) {
    if (sheet.href) {
        const answer = await fetch(sheet.href).catch(() => null);
        if (answer && answer.ok) return answer.text();
    }
    return sheet.ownerNode && sheet.ownerNode.textContent.trim() || [...sheet.cssRules].map(rule => rule.cssText).join('\n');
}

// What is pointed at and pressed is marked, because a picture has no pointer over it.
const marked = text => text.replace(/:hover\b/g, '[data-over]').replace(/:active\b/g, '[data-down]');

export function createPagePicture(win, width, height, scale, canvas = document.createElement('canvas')) {
    const doc = win.document;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const g = canvas.getContext('2d');
    const css = new Map();         // a sheet → { rules, text }
    let over = null, down = false; // what is pointed at, and whether it is pressed
    let drawn = false;             // the canvas shows the newest pictures
    let front = null, back = null; // pictures of the elements before and behind the live canvases
    let live = [];
    let stale = true, busy = false, wait = 0;
    const cost = { copy: 0, draw: 0, pictures: 0 };

    const watch = new win.MutationObserver(() => { stale = true; });
    watch.observe(doc, { subtree: true, childList: true, attributes: true, characterData: true });
    for (const type of ['scroll', 'input', 'change', 'load']) doc.addEventListener(type, () => { stale = true; }, true);

    async function sheets() {
        let all = '';
        for (const sheet of doc.styleSheets) {
            let kept = css.get(sheet);
            const rules = sheet.cssRules.length;
            if (!kept || kept.rules !== rules) {
                const text = await wordsOf(sheet);
                css.set(sheet, kept = { rules, text: marked(await withFiles(text, sheet.href || doc.baseURI)) });
            }
            all += sheet.media && sheet.media.mediaText ? `@media ${sheet.media.mediaText}{${kept.text}}` : kept.text;
        }
        return all;
    }

    const isLive = c => {
        const box = c.getBoundingClientRect();
        return c.width > 0 && box.width * box.height > width * height * LIVE && c.checkVisibility({ visibilityProperty: true });
    };

    // Copies an element as it looks now. layer: 'front', 'back', or 'all' when there is no live canvas.
    function copy(node, layer, waiting, baked) {
        if (node.nodeType === 3) return document.importNode(node);
        if (node.nodeType !== 1 || LEFT_OUT.test(node.localName)) return null;
        const made = document.importNode(node, false), { style } = made;
        const looks = win.getComputedStyle(node);
        if (looks.display === 'none') return made;
        for (const name of node.getAttributeNames()) if (name.startsWith('on')) made.removeAttribute(name);
        if (over && node.contains(over)) {
            made.dataset.over = '';
            if (down) made.dataset.down = '';
        }
        if (baked.has(node)) for (const [name, value] of baked.get(node)) style.setProperty(name, value, 'important');

        if (node.namespaceURI === XHTML) {
            const holds = live.some(c => node.contains(c));
            if (layer === 'back' && !holds) style.setProperty('visibility', 'hidden', 'important');
            if (layer === 'front' && holds) {
                style.setProperty('background', 'none', 'important');
                style.setProperty('box-shadow', 'none', 'important');
            }
            const own = node.getAttribute('style');
            if (own && own.includes('url(')) waiting.push(withFiles(style.backgroundImage, doc.baseURI).then(now => { style.backgroundImage = now; }));
            if (node.localName === 'img') {
                made.removeAttribute('srcset');
                made.removeAttribute('loading');
                const from = node.currentSrc || node.src;
                if (from) waiting.push(Promise.resolve(asData(from)).then(data => { made.src = data; }));
            } else if (node.localName === 'canvas' && !live.includes(node) && node.width && node.height) {
                style.background = `url(${node.toDataURL()}) center / 100% 100% no-repeat`;
            } else if (node.localName === 'input') {
                made.setAttribute('value', node.value);
                made.toggleAttribute('checked', node.checked);
            } else if (node.localName === 'textarea') {
                made.textContent = node.value;
                return made;
            } else if (node.localName === 'option') {
                made.toggleAttribute('selected', node.selected);
            }
        }
        for (const child of node.childNodes) {
            const c = copy(child, layer, waiting, baked);
            if (c) made.append(c);
        }
        if (node.scrollTop || node.scrollLeft) {
            for (const child of made.children) child.style.translate = `${-node.scrollLeft}px ${-node.scrollTop}px`;
            style.overflow = 'hidden';
        }
        return made;
    }

    // Elements in the middle of an animation are drawn as they are now.
    function bake() {
        const baked = new Map();
        for (const { effect } of doc.getAnimations()) {
            const at = effect && !effect.pseudoElement && effect.target;
            if (!at || baked.has(at)) continue;
            const looks = win.getComputedStyle(at);
            const names = new Set(effect.getKeyframes().flatMap(k => Object.keys(k)).filter(k => !NOT_LOOKS.has(k)));
            baked.set(at, [...names].map(name => name.replace(/[A-Z]/g, c => '-' + c.toLowerCase())).map(name => [name, looks.getPropertyValue(name)]));
        }
        return baked;
    }

    async function picture(layer, styles, baked) {
        const waiting = [];
        const svg = document.createElementNS(SVG, 'svg');
        svg.setAttribute('width', width);
        svg.setAttribute('height', height);
        svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
        svg.style.fontSize = win.getComputedStyle(doc.documentElement).fontSize;
        const holder = document.createElementNS(SVG, 'foreignObject');
        holder.setAttribute('width', '100%');
        holder.setAttribute('height', '100%');
        const html = document.importNode(doc.documentElement, false);
        html.style.cssText += `;display:block;width:${width}px;height:${height}px;overflow:hidden;position:relative`;
        if (layer === 'front') html.style.setProperty('background', 'none', 'important');
        const style = document.createElement('style');
        style.textContent = styles + FREEZE;
        const body = copy(doc.body, layer, waiting, baked);
        if (win.scrollY) for (const child of body.children) child.style.translate = `0 ${-win.scrollY}px`;
        html.append(style, body);
        holder.append(html);
        svg.append(holder);
        if (waiting.length) await Promise.all(waiting);
        const img = new Image(width, height);
        // Not decode(): that may wait for the page to be drawn, which doesn't happen in VR.
        await new Promise((done, failed) => {
            img.onload = done;
            img.onerror = () => failed(new Error('the picture was refused'));
            img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
        });
        return img;
    }

    async function retake() {
        busy = true;
        stale = false;
        const start = performance.now();
        try {
            const styles = await sheets();
            live = [...doc.querySelectorAll('canvas')].filter(isLive);
            // Both are begun at once, so they show the same moment.
            const baked = bake();
            [front, back] = await Promise.all([
                picture(live.length ? 'front' : 'all', styles, baked),
                live.length ? picture('back', styles, baked) : null
            ]);
        } catch (err) {
            console.warn('This page could not be drawn', err);
        }
        cost.copy = performance.now() - start;
        cost.pictures++;
        busy = false;
        wait = Math.max(REST, cost.copy * 3);      // a slow device takes fewer
        drawn = false;
    }

    // The page's animations, moved on by hand. One that ends says so, as it does by itself.
    function moveOn(ms) {
        for (const animation of doc.getAnimations()) {
            if (animation.playState === 'finished') continue;
            stale = true;
            const end = animation.effect.getComputedTiming().endTime;
            const now = (Number(animation.currentTime) || 0) + ms;
            if (now < end) {
                if (animation.playState !== 'paused') animation.pause();
                animation.currentTime = now;
                continue;
            }
            const { target } = animation.effect, { onfinish } = animation;
            animation.onfinish = null;
            animation.finish();
            if (onfinish) onfinish.call(animation, new win.Event('finish'));
            if (target && animation.transitionProperty) target.dispatchEvent(new win.TransitionEvent('transitionend', { bubbles: true, propertyName: animation.transitionProperty }));
            else if (target && animation.animationName) target.dispatchEvent(new win.AnimationEvent('animationend', { bubbles: true, animationName: animation.animationName }));
        }
    }

    return {
        canvas, cost,
        width, height,
        refresh() { stale = true; },
        mark(element, pressed) {
            if (element === over && pressed === down) return;
            over = element;
            down = pressed;
            stale = true;
        },
        // Runs once a frame. True when the canvas has something new on it.
        tick(ms) {
            moveOn(ms);
            wait -= ms;
            if (stale && !busy && wait <= 0) retake();
            if (!front || (drawn && !live.length)) return false;
            const start = performance.now();
            g.setTransform(scale, 0, 0, scale, 0, 0);
            g.clearRect(0, 0, width, height);
            if (back) g.drawImage(back, 0, 0, width, height);
            for (const c of live) {
                const box = c.getBoundingClientRect();
                if (c.isConnected && c.width && box.width) g.drawImage(c, box.x, box.y, box.width, box.height);
            }
            g.drawImage(front, 0, 0, width, height);
            drawn = true;
            cost.draw = performance.now() - start;
            return true;
        },
        stop() { watch.disconnect(); }
    };
}
