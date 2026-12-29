export const ROUND_DURATION = 20000;   // ms
// Speeds are shares of the room per 1/60 s.
export const BASE_SPEED_MULTIPLIER = 0.0001;
export const SPEED_INCREMENT_PER_ROUND = 0.00005;
export const INITIAL_SPEED_FACTOR = 1.5;
export const MIN_SPEED_AFTER_COLLISION = 0.00005;
export const BLINK_INTERVAL_VISIBLE_BASE = 1500; // ms
export const BLINK_INTERVAL_INVISIBLE_BASE = 700; // ms (Rounds 10-14)
export const BLINK_INTERVAL_INVISIBLE_LONG = 1500; // ms (Rounds 15+)

export const allPossibleItems = [
    { name: "Key" }, { name: "Star" }, { name: "Apple" },
    { name: "Balloon" }, { name: "Diamond" }, { name: "Books" },
    { name: "Clock" }, { name: "Mushroom" }, { name: "Rainbow" },
    { name: "Lightbulb" }, { name: "Soccer Ball" }, { name: "Gift Box" },
    { name: "Pizza" }, { name: "Rocket" }, { name: "Glasses" },
    { name: "Camera" }, { name: "Trophy" }, { name: "Paint Palette" },
    { name: "Microscope" }, { name: "Anchor" }, { name: "Alien" },
    { name: "Robot" }, { name: "Ghost" }, { name: "Cactus" },
    { name: "Pineapple" }, { name: "Unicorn" }, { name: "Bicycle" },
    { name: "Tent" }, { name: "Maple Leaf" }, { name: "Fire" },
    { name: "Water Wave" },
    { name: "Snail" }, { name: "Butterfly" }, { name: "Ladybug" },
];
export const numItemsToDisplay = 25;

// An object's width, as a share of the room's shorter side. The share is taken of at
// least MIN_ROOM and at most MAX_ROOM pixels, so every object is big enough for a
// finger on a phone and none turns huge on a laptop.
export const minRelativeSize = 0.115;
export const maxRelativeSize = 0.175;
export const MIN_ROOM = 390;
export const MAX_ROOM = 560;
export const TAP_REACH = 26;   // a tap this close (px) to an object's middle always counts
export const REVEAL_MS = 900;  // how long the found (or missed) object shows before the card

export const FASTER_FROM = 5;  // the objects bounce off each other from this round
export const BLINK_FROM = 10;  // and fade in and out from this one

export const TAKEN_MS = 420;   // a found thing leaping out of the room
export const HINT_MS = 2200;

export const HOUSE_KEY = 'hiddenObject_house';
export const BEST_KEY = 'hiddenObject_best';

// A surprise nobody is told about: the same wrong object, poked this often, turns a somersault.
export const TICKLISH = 3;
export const SPIN_MS = 620;
