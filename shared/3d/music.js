// The song on the porch. It is streamed, gets quieter as you walk away, and is heard
// from the direction it comes from. Close by, it opens out into its full stereo mix.
import { SONG, loudness, stereoShare, edgeFade } from './town.js';

const REST_SECONDS = 15;     // quiet between the end of a song and its next start
const TABLE_LEVEL = 0.35;    // how loud the song is while you play cards
const PAUSE_AFTER = 2;       // seconds of silence before the song holds its place

export function createMusic(onError) {
    const audio = new Audio();
    audio.preload = 'none';     // the song loads on the first tap, not with the page
    audio.src = SONG.file;

    let context = null;
    let volume, stereo, spot, panner;
    let on = true;
    let held = false;        // the page or the headset is put away
    let atTable = false;     // a card game is open: the song plays softly, wherever you are
    let started = false;
    let restUntil = 0;
    let quietFor = 0;
    let starting = false;

    // An iPhone ignores audio.volume, so loudness is a Web Audio gain on every device.
    function connect() {
        context = new (window.AudioContext || window.webkitAudioContext)();
        const source = context.createMediaElementSource(audio);
        volume = context.createGain();
        volume.gain.value = 0;
        stereo = context.createGain();
        spot = context.createGain();
        spot.channelCount = 1;               // one spot has one channel
        spot.channelCountMode = 'explicit';
        panner = context.createPanner();
        panner.panningModel = 'HRTF';
        panner.rolloffFactor = 0;            // loudness() does the distances
        setPoint(panner, 'position', SONG);
        source.connect(volume);
        volume.connect(stereo).connect(context.destination);
        volume.connect(spot).connect(panner).connect(context.destination);
    }

    // Older Safari has methods where the standard has parameters.
    function setPoint(node, name, p) {
        if (node[name + 'X']) {
            node[name + 'X'].value = p.x;
            node[name + 'Y'].value = p.y;
            node[name + 'Z'].value = p.z;
        } else if (name === 'position') {
            node.setPosition(p.x, p.y, p.z);
        }
    }

    function setFacing(listener, f, u) {
        if (listener.forwardX) {
            setPoint(listener, 'forward', f);
            setPoint(listener, 'up', u);
        } else {
            listener.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z);
        }
    }

    function play() {
        if (starting) return;
        starting = true;
        audio.play().catch(err => {
            // Blocked until a tap: unlock() runs again on the next one.
            if (err.name !== 'NotAllowedError' && err.name !== 'AbortError') onError();
        }).finally(() => { starting = false; });
    }

    audio.addEventListener('ended', () => { restUntil = performance.now() + REST_SECONDS * 1000; });
    audio.addEventListener('error', onError);

    return {
        // Call from a tap: browsers only allow sound after one.
        unlock() {
            if (!context) connect();
            // Without this, the iPhone's silent switch mutes Web Audio.
            if (navigator.audioSession) navigator.audioSession.type = 'playback';
            if (context.state !== 'running') context.resume().catch(() => {});
            if (!started || (audio.paused && on && !held && !restUntil)) play();
            started = true;
        },

        isOn: () => on,
        setOn(value) { on = value; },
        atTable(value) { atTable = value; },

        hold(value) {
            held = value;
            if (!context) return;
            if (held) {
                audio.pause();
                context.suspend().catch(() => {});
            } else {
                context.resume().catch(() => {});
            }
        },

        // ear: where you are; forward and up: which way your head points.
        update(dt, ear, forward, up) {
            if (!context || held) return;
            const distance = Math.hypot(ear.x - SONG.x, ear.z - SONG.z);
            const level = !on ? 0 : atTable ? TABLE_LEVEL : loudness(distance);

            quietFor = level > 0.001 ? 0 : quietFor + dt;
            if (restUntil) {
                if (performance.now() > restUntil) {
                    restUntil = 0;
                    audio.currentTime = 0;
                }
            } else if (quietFor > PAUSE_AFTER) {
                if (!audio.paused) audio.pause();
            } else if (level > 0.001 && audio.paused && context.state === 'running') {
                play();
            }

            const soon = context.currentTime;
            const share = atTable ? 1 : stereoShare(distance);
            volume.gain.setTargetAtTime(level * edgeFade(audio.currentTime, audio.duration), soon, 0.08);
            stereo.gain.setTargetAtTime(share, soon, 0.1);
            spot.gain.setTargetAtTime(1 - share, soon, 0.1);
            setPoint(context.listener, 'position', ear);
            setFacing(context.listener, forward, up);
        },

        state: () => ({
            playing: !audio.paused, time: audio.currentTime, resting: restUntil > 0,
            level: volume ? volume.gain.value : 0, stereo: stereo ? stereo.gain.value : 0
        })
    };
}
