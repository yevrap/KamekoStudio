// The board is measured in its own units, 24 to a cell, and scaled to the screen,
// so speeds and distances mean the same on every device.
export const CELL_SIZE = 24;
// Columns by rows. Whole zones only, and about as many cells each, so scores compare.
export const BOARD_SHAPES = [[20, 20], [15, 25], [25, 15]];
export const ZONE_SIZE = 5;
export const MATERIALS = { GRASS: 'grass', WATER: 'water', ICE: 'ice', SAND: 'sand' };
export const MATERIAL_TYPES = Object.values(MATERIALS);

export const BASE_ACCELERATION = 300;
export const MAX_SPEED = 200;
// `glide` is the share of its speed the player keeps after a second with no pin pulling.
export const PHYSICS_MODIFIERS = {
    [MATERIALS.GRASS]: { acceleration: 1.0, glide: 0.9 },
    [MATERIALS.WATER]: { acceleration: 0.5, glide: 0.25 },
    [MATERIALS.ICE]:   { acceleration: 1.0, glide: 0.98 },
    [MATERIALS.SAND]:  { acceleration: 0.6, glide: 0.1 },
};
export const ACCELERATION_THRESHOLD = 2;
export const ROTATION_FACTOR = 0.8;
export const PLAYER_SIZE = CELL_SIZE * 0.7;
export const ENEMY_SIZE = CELL_SIZE * 0.6;
export const CROSSING_GAP = 250; // At most one material-crossing sound in this many milliseconds
export const CRASH_PAUSE = 700; // How long the crash shows before the end screen
export const PIN_LIFESPAN = 5000; // Lifespan of movement pins in milliseconds (5 seconds)

export const SHOOTING_RANGE = 150;
export const SHOOTING_INTERVAL = 200;
export const BULLET_SPEED = 300;
export const MIN_SPEED_TO_SHOOT = 20;
export const DANGER_ZONE_SIZE = 3;
export const DANGER_ZONE_APPEAR_INTERVAL = 10000;
export const DANGER_ZONE_DURATION = 7000;
export const DANGER_ZONE_GRACE_PERIOD = 500;
export const ENEMY_COUNT = 3;
export const ENEMY_SPEED = 50;
export const ENEMY_MOVE_INTERVAL = 1500;
export const SURVIVAL_DURATION = 180000; // 3 minutes in milliseconds

export const TOP_SCORE_SCORE_KEY = 'gridGameTopScoreScore';
export const TOP_SCORE_SURVIVAL_KEY = 'gridGameTopScoreSurvival';
export const TRAIL_KEY = 'materialsRun_trail'; // the hardest Trail opened

// The shape that covers the most of a `width` by `height` space.
export function pickBoardShape(width, height) {
    let best = null, bestArea = -1;
    for (const [cols, rows] of BOARD_SHAPES) {
        const cell = Math.min(width / cols, height / rows);
        const area = cell * cell * cols * rows;
        if (area > bestArea) { best = { cols, rows }; bestArea = area; }
    }
    return best;
}

export function formatTime(ms) {
    if (ms < 0) ms = 0;
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}
