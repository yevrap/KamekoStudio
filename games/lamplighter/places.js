// The places you light, in the order they come. Each has one thing of its own. Units are the table's (table.js):
// 10 wide, 18 long, 0,0 in the middle of the near end.
const house = (side, y) => ({ kind: 'house', side, y });
const lamp = (x, y) => ({ kind: 'lamp', x, y });
const flower = (x, y) => ({ kind: 'flower', x, y });

export const PLACES = [
    { id: 'lane', name: 'The Lane', ground: 0x3d3a78, things: [
        lamp(-1.7, 11.2), lamp(1.7, 11.2), lamp(0, 13.3),
        house(-1, 9), house(1, 9), house(-1, 13), house(1, 13),
        flower(-2.6, 15.2), flower(0, 15.7), flower(2.6, 15.2)] },
    { id: 'bell', name: 'The Bell', ground: 0x5a4a3c, says: 'The bell lights something for you', bell: { x: 0, y: 14.2, r: 0.75 }, things: [
        lamp(-1.9, 10.6), lamp(1.9, 10.6),
        house(-1, 8.2), house(1, 8.2), house(-1, 11.4), house(1, 11.4), house(-1, 14.4), house(1, 14.4),
        flower(0, 9.4), flower(0, 11.9), flower(-2, 16), flower(2, 16)] },
    { id: 'wells', name: 'The Wells', ground: 0x4a4560, says: 'In one well, out of the other', wells: [{ x: -2.2, y: 9.2 }, { x: 2.2, y: 14.4 }], things: [
        lamp(0, 11.6), lamp(-2.2, 12.4), lamp(2.3, 10.2),
        house(-1, 9.6), house(1, 8.6), house(-1, 13.6), house(1, 12.4),
        flower(0, 9), flower(-2, 15.6), flower(0, 14.6), flower(0.9, 16.4)] },
    { id: 'windmill', name: 'The Windmill', ground: 0x2f4f6b, sail: { x: 0, y: 11, long: 1.9, speed: 1.5 }, things: [
        lamp(-2.5, 13.9), lamp(2.5, 13.9),
        house(-1, 8.4), house(1, 8.4), house(-1, 11.6), house(1, 11.6),
        flower(-1.7, 8.3), flower(1.7, 8.3), flower(-1.5, 15.8), flower(0, 14.4), flower(1.5, 15.8)] },
    { id: 'pond', name: 'The Pond', ground: 0x2c5a55, says: 'Water puts the lantern out', pond: { x: 0, y: 10.2, r: 1.25 }, things: [
        lamp(-2.3, 13.3), lamp(2.3, 13.3),
        house(-1, 8.6), house(1, 8.6), house(-1, 12), house(1, 12),
        flower(-2.2, 10.2), flower(2.2, 10.2), flower(0, 12.5), flower(-1.3, 15.8), flower(1.3, 15.8)] },
    { id: 'fair', name: 'The Fair', ground: 0x56386f, says: 'The tent hides two more lanterns', things: [
        { kind: 'tent', x: 0, y: 12.2 },
        lamp(-2.3, 10), lamp(2.3, 10), lamp(-2.3, 14.2), lamp(2.3, 14.2),
        house(-1, 8.2), house(1, 8.2), house(-1, 12.2), house(1, 12.2),
        flower(0, 9.3), flower(-1.2, 16.2), flower(1.2, 16.2)] }
];
