// Where a puzzle's board and counts are kept, the same for the flat page and for VR.
//   <id>_save        the board in play
//   <id>_weeks       weekly levels finished, for good (weeks.js)
//   game.records()   counts the home page shows
//   lastPlayed_<id>  set once you do something, not when the game opens

export function keep(id, game) {
    let played = false;
    return {
        load() {
            let saved = null;
            try { saved = JSON.parse(localStorage.getItem(id + '_save')); } catch { /* a broken save: start fresh */ }
            game.weeks = {};
            try {
                for (const [week, n] of Object.entries(JSON.parse(localStorage.getItem(id + '_weeks')) || {})) if (Number.isInteger(+week) && n > 0) game.weeks[week] = Math.floor(n);
            } catch { /* broken: start over */ }
            // A save brought over from another device can be behind the record, or the other way round.
            const records = {};
            for (const key of Object.keys(game.records())) records[key] = Math.floor(Number(localStorage.getItem(key))) || 0;
            try { game.load(saved, records); } catch { game.load(null, records); }
        },
        store() {
            try {
                localStorage.setItem(id + '_save', JSON.stringify(game.save()));
                if (Object.keys(game.weeks).length) localStorage.setItem(id + '_weeks', JSON.stringify(game.weeks));
                for (const [key, value] of Object.entries(game.records())) localStorage.setItem(key, value);
            } catch { /* no room or private mode: play on without it */ }
        },
        touched() {
            game.greeting = '';
            if (played) return;
            played = true;
            localStorage.setItem('lastPlayed_' + id, Date.now());
        }
    };
}
