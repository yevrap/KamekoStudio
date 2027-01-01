// Everything in the Lab, newest first: prototypes, then full games taken off the main page.
// The Lab's page (drafts/index.html) and the Lab in the town (3d/lab-room.js) both show this
// list, so a new prototype needs one entry here. url: from the root, with the slash at the end.
export const LAB = [
    { slug: 'lamplighter', name: 'Lamplighter', emoji: '🏮', color: '#ff9a4d', url: 'drafts/lamplighter/', date: '2027-01-01',
        about: 'Pinball in the dark. Flip the lantern to set it burning, and light everything it touches until morning comes. Three places.' },
    { slug: 'skazka-trail', name: 'Skazka Trail', emoji: '🪆', color: '#ff5570', url: 'drafts/skazka-trail/', date: '2026-07-22',
        about: 'Vasilisa the Beautiful, a folk tale you choose your way through. Baba Yaga’s three impossible chores, the Three Riders, and one forbidden question: real choices, three endings, dark where the source is dark.' },
    { slug: 'flow-glider', name: 'Flow Glider', emoji: '🪁', color: '#2fb6ff', url: 'drafts/flow-glider/', date: '2026-07-14',
        about: 'One-touch dive and soar over endless hills. Chain perfect downhill landings to keep your speed and push the sunset back. Night ends the run.' },
    { slug: 'durak-dungeon', name: 'Durak Dungeon', emoji: '🏰', color: '#8a5bd6', url: 'games/durak-dungeon/', date: '2026-07', shelved: true,
        about: 'Roguelike dungeon crawler on Durak card mechanics: 20 floors, relics, seeded runs.' },
    { slug: 'durak-tactics', name: 'Durak Tactics', emoji: '⚔️', color: '#e07a3c', url: 'games/durak-tactics/', date: '2026-07', shelved: true,
        about: 'Turn-based grid tactics driven by Durak combat: campaign map, shops, bosses.' },
    { slug: 'durak-alchemist', name: 'Durak Alchemist', emoji: '⚗️', color: '#2a9d9a', url: 'games/durak-alchemist/', date: '2026-07', shelved: true,
        about: 'Grid puzzle-battler: merge Durak cards, trigger chained combat.' },
    { slug: 'blob-zapper', name: 'Blob Zapper', emoji: '⚡', color: '#5bbf4a', url: 'games/blob-zapper/', date: '2026-07', shelved: true,
        about: 'Push blobs with electricity. Cool plasma looks; the controls await a rework.' }
];
