import { ROUND_DURATION } from './constants.js';

export const state = {
    gameObjects: [],
    targetItem: null,
    phase: 'menu',            // 'menu', 'playing', 'reveal' (it lights up) or 'card'
    revealLeft: 0,            // ms until the card
    timeLeft: ROUND_DURATION, // ms
    mode: 'house',            // or 'endless', the rounds that never stop
    house: null,              // the house being cleared (house.js); null in Endless
    houseNumber: 1,           // the hardest house opened so far
    offered: [],              // what can be taken along to the next room
    won: false,
    rules: {},                // how things move in this room or round
    hinted: null, hintLeft: 0,
    currentRoundNumber: 0,
    best: 0,                  // the furthest round reached
    newBest: false,
    paused: false,            // the ☰ menu is open
    animationFrameId: null,
    lastFrameTime: null,
    width: 0, height: 0,      // the room, in CSS pixels
    ripples: [],              // where taps landed: { x, y, age, right, cost }
};

// DOM element references, populated by main.js
export const dom = {};
