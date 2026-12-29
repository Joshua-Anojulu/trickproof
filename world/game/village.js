// The hamlet below the Lookout ('The Five Roofs', a working name): its level ground, five houses round one fire, a well, a pen, and the three people
// who live there with the little each of them asks. No graphics in this file. The rules, the tests and both looks read these numbers and keep no copy.
// The plan of this step: scratchpad people/plan.md. Nothing here runs until somebody calls settle(land) (both looks, right after openLand; node tools after theirs).
//
// Metres. x is east, z is south, y is up, as in places.js. A turn is what it is for every building in the game (land.addSolid, three.js rotation.y):
// a point (u, v) of a thing's own frame stands at x + u cos(turn) + v sin(turn), z - u sin(turn) + v cos(turn). Its front, +v (a door, a gate), looks the way a
// person with face = turn looks: toward (sin turn, cos turn). face 0 is south, PI/2 east, PI north. w is a thing's breadth along u, d its depth along v.
// Heights: y is the level ground of the village. high and top count up from there, except for things marked on: 'land' (outside the level ground), which
// stand on the land under their middle once it is levelled.
import { Math } from './exact.js';
import { layRelics } from './relics.js';
import { layStone } from './heave.js';
import { layRounds } from './rounds.js';
import { place } from './places.js';

/* ---------- the ground ---------- */
// The ground in the wedge between the road to the Three Roads and the road to the black ship, 32 m north of where they fork below the Lookout, rises about
// 10 in 100 toward the fork (south-south-east).
// Inside flat m of x, z it is made exactly level at y (the mean of what was there: it is cut 1.3 m on the uphill side and filled as much on the downhill side);
// from flat to flat + blend it bends back to the old land, never further. The edge of the bend is uneven (edge), so the shelf does not read as a circle.
// Not a `flat` in places.js: that would make tools/make_land.mjs re-make the whole island, and land.js would scatter every tree and stone south of here anew.
// Its name and middle are the place's (places.js, id 'village'); y is the height of the level ground.
const here = place('village');
export const VILLAGE = {
  id: here.id, name: here.name, line: 'Five houses round one fire, below the Lookout.',
  x: here.x, z: here.z, y: 32.46, flat: 12.2, blend: 6,
  edge: [[1.2, 3, .6], [.7, 5, 2.2], [.4, 8, 4.1]],   // [metres, waves round the ring, phase]: how far in the bend starts late; always 0 or more, so nothing beyond flat + blend changes
};

/* ---------- houses ---------- */
// One-room houses of a poor hamlet as archaeology knows them on the islands: walls 0.5 m thick of rubble stone to `stone` m, then sun-dried mud brick plastered
// with the same earth. Roofs: 'flat', beaten clay on reeds and round beams, `eaves` beyond the walls on every side, beam ends showing at the front, top at high;
// 'thatch' (the fisher's), sea reeds on a ridge pole that runs along u, `ridge` m above the wall top at high, eaves as wide. A door of planks in the front wall,
// `door` along u from the middle, 1 m wide and 1.85 high, with a stone sill. Floors of beaten earth at y. The keeper's house is open: no door in its doorway,
// and inside a loom, a bed and two jars (PROPS). Flat roofs can be walked on (a floor at high). All face the yard.
export const HOUSES = [
  { id: 'keeper', owner: 'keeper', x: -102, z: 254.3, w: 6.4, d: 4.8, turn: 0, high: 2.75, stone: .7, wall: .5, eaves: .3, roof: 'flat', door: 1.1, open: true },
  { id: 'northwest', owner: null, x: -109.75, z: 259.05, w: 5.2, d: 4.2, turn: 1.1, high: 2.6, stone: .6, wall: .5, eaves: .3, roof: 'flat', door: -.6, open: false },
  { id: 'northeast', owner: null, x: -94.25, z: 259.05, w: 5.2, d: 4.2, turn: -1.1, high: 2.55, stone: .6, wall: .5, eaves: .3, roof: 'flat', door: .5, open: false },
  { id: 'fisher', owner: 'fisher', x: -109.84, z: 267, w: 5, d: 4.2, turn: 2.042, high: 2.3, stone: .6, wall: .5, eaves: .4, roof: 'thatch', ridge: 1.3, door: .4, open: false },
  { id: 'herd', owner: 'herd', x: -94.16, z: 267, w: 5, d: 4.2, turn: -2.042, high: 2.5, stone: .6, wall: .5, eaves: .3, roof: 'flat', door: -.4, open: false },
];
export const DOOR = { w: 1, h: 1.85, sill: .12 };

/* ---------- what stands about ---------- */
// r: round things. w, d, turn: long ones. high: their top. solid: what the rules bump into (wall: the camera, the autopilot and arrows keep out of it too).
// inside: in that house. on: 'land' for those that stand beyond the level ground.
export const PROPS = [
  // The village fire: a ring of fire-blackened stones 1.6 m across round a bed of ash and embers, a few logs. Burns at night, smokes by day; never out.
  { id: 'hearth', kind: 'hearth', x: -102, z: 260.6, r: .8, high: .45, solid: true },
  // A well: a curb of rough stones 0.85 high round a dark shaft, a forked post with a cross-bar and a rope, a clay jug on the curb. A stone trough beside it.
  { id: 'well', kind: 'well', x: -97.9, z: 263.6, r: .78, high: .85, solid: true, wall: true },
  { id: 'trough', kind: 'trough', x: -97.7, z: 264.75, w: 1.3, d: .5, turn: 1.571, high: .45, solid: true },
  // Split olive and pine wood stacked against the keeper's front wall, west of her door.
  { id: 'firewood', kind: 'firewood', x: -103.9, z: 257.08, w: 1.8, d: .6, turn: 0, high: .95, solid: true },
  // Storage jars (pithoi), coarse red-brown clay, some sunk a hand deep in the earth; r is their belly.
  { id: 'jar1', kind: 'jar', x: -97.29, z: 258.69, r: .36, high: 1.1, solid: true },
  { id: 'jar2', kind: 'jar', x: -97.63, z: 258.14, r: .3, high: .9, solid: true },
  { id: 'jar3', kind: 'jar', x: -106.66, z: 258.6, r: .36, high: 1.1, solid: true },
  // A saddle quern: a flat lower stone on the ground, a loaf-shaped upper stone on it.
  { id: 'quern', kind: 'quern', x: -108.16, z: 261.77, r: .35, high: .4, solid: false },
  // In the keeper's house: an upright loom leaning on the back wall (warp held taut by clay weights, a half-woven dark cloth), a bed of planks on stones with
  // a fleece on it, two jars in the west corner.
  { id: 'loom', kind: 'loom', x: -102.95, z: 252.75, w: 1.7, d: .55, turn: 0, high: 2.0, solid: true, inside: 'keeper' },
  { id: 'bed', kind: 'bed', x: -99.85, z: 253.45, w: 1, d: 2.1, turn: 0, high: .5, solid: true, inside: 'keeper' },
  { id: 'jar4', kind: 'jar', x: -104.3, z: 253.55, r: .32, high: 1.0, solid: true, inside: 'keeper' },
  { id: 'jar5', kind: 'jar', x: -104.35, z: 254.4, r: .27, high: .8, solid: true, inside: 'keeper' },
  // The fisher's drying rack: two forked posts 2.8 m apart, a pole at 1.9 m, two brown nets hung over it with cork floats and stone weights.
  { id: 'rack', kind: 'rack', x: -107.72, z: 272.16, w: 2.8, d: .4, turn: 2.583, high: 2.0, solid: true, wall: true },
  // His small boat hauled up for the winter, as Hesiod tells it: 4.6 m of tarred planks, keel up on two trestles, oars and mast laid under it.
  { id: 'boat', kind: 'boat', x: -115.5, z: 265.87, w: 4.6, d: 1.5, turn: 1.78, high: 1.25, solid: true, wall: true, on: 'land' },
  // The goat pen: a dry-stone wall 1.1 m high and 0.55 thick, `gate` m open in the middle of its front (toward the yard), brushwood laid along the top. Empty:
  // the herd is out on the hill.
  { id: 'pen', kind: 'pen', x: -96.47, z: 275.42, w: 5.6, d: 4.6, turn: -2.723, high: 1.1, wall: .55, gate: 1.3, solid: true, on: 'land' },
];

/* ---------- rubble by the crag road ---------- */
// Not the village's, but laid with it, before anything is built from the land. Between the road up the crag and the crag, below the Altar of Zeus, lie two hollows. Whoever went straight
// for the altar's smoke slid into them unhurt, and their sides were too steep to climb or to jump from (21 Dec). Now stones have come down from the road's edge, no steeper than he can
// walk, and he walks back up. They lie on the crag's side of the road only (x0 to z1). A heap: its crest, [x, z, height]; wide: level to each side of it; fall: metres down for each further off.
export const RUBBLE = { x0: 56, x1: 84, z0: -150, z1: -135, heaps: [
  { crest: [[59, -134.2, 84.2], [62, -134.2, 84.6], [70.5, -134.2, 86.1]], wide: .1, fall: .82 },   // against the road, and round the end of its bank into the second hollow
  { crest: [[61, -140.6, 80.2], [67, -140.6, 80.7]], wide: 1.6, fall: .82 },   // the floor of the first
] };
// The same in the ditch further up, between that road and the crag (25 Dec): the flame of the main thread leads up this road (way.js), and whoever slipped into the ditch beside it jumped at its walls for a minute and did not get out,
// not even with the sandals. Each heap is a ramp: its crest comes down from the lip to the floor. (The boxes are wider than the heaps: a box that cuts one leaves a wall.)
export const DITCH = [
  { x0: -3, x1: 17, z0: -197, z1: -174, heaps: [{ crest: [[5.5, -188.2, 69.3], [8.6, -182.4, 65.3]], wide: .9, fall: .8 }] },   // the upper end of the first hollow
  { x0: 92, x1: 116, z0: -230, z1: -205, heaps: [{ crest: [[110.5, -217.5, 103.4], [99.5, -220.5, 95.1]], wide: .9, fall: .8 }] },   // out of the second, under the last turn of the road
  { x0: 106, x1: 122, z0: -204, z1: -183, heaps: [{ crest: [[115, -190.4, 98.3], [112.4, -195.6, 94.3]], wide: .9, fall: .8 }] },   // where the ditch below that turn comes up to the road
];

/* ---------- trodden earth ---------- */
// Bare beaten earth, no grass: the yard round the fire, and three paths out of it, to the fork below the Lookout and to each road. Written into the land's own
// road map, so both looks draw it as they draw a road's dust and grass and herbs keep off it. House floors are bare too.
export const WAYS = {
  yard: { x: -102, z: 263.2, r: 7 },
  paths: [
    { to: 'fork', wide: 1.7, line: [[-102, 269], [-102.8, 277], [-104.4, 285], [-105.7, 294.9]] },
    { to: 'road to the Three Roads', wide: 1.5, line: [[-96.2, 261.9], [-91, 260.7], [-85.5, 261.4], [-80.7, 262.4]] },
    { to: 'road to the black ship', wide: 1.5, line: [[-107.8, 261.9], [-113, 260.6], [-117, 261.8], [-121, 264.6]] },
  ],
};

/* ---------- the people ---------- */
// Where each stands (always the same spot) and the way they face when nobody talks to them: toward the yard's mouth, so whoever comes down from the fork sees
// three faces. reach: E works within this distance. home: their house. look: for the bodies. holds: what is in their hands.
export const PEOPLE = [
  { id: 'keeper', name: 'Philinna', role: 'the hearth-keeper', task: 'offering', x: -103.6, z: 259.6, face: .119, reach: 2.6, home: 'keeper',
    look: 'A woman of about seventy, 1.55 m, thin, a little bent at the upper back. A lined, sun-darkened face, dark eyes, a few grey hairs loose at the temples; '
      + 'grey hair in a knot under a mantle of undyed grey-brown wool drawn over her head and shoulders. An ankle-length dress of dark dyed wool, deep madder brown '
      + 'gone dull, faded at the hem, a plain woven belt. Bare hands roughened by work, leather sandals.',
    holds: 'A staff of olive wood with a crooked top, shoulder high, in her right hand. Her left hand is free (it gives the cake, points, warms at the fire).' },
  { id: 'fisher', name: 'Leukon', role: 'the fisherman', task: 'net', x: -107.19, z: 271.31, face: 1.256, reach: 2.6, home: 'fisher',
    look: 'A man of about thirty-five, 1.74 m, broad in the shoulders and lean, skin burnt deep brown by sun and salt. Short dark curly hair, a short dark beard going '
      + 'grey at the chin. A brimless conical cap of brown felt. A knee-length work tunic of undyed oatmeal wool, pinned on his left shoulder so the right shoulder '
      + 'and arm are bare, belted with a cord, salt stains at the hem. Barefoot.',
    holds: 'A length of brown fishing net over his left forearm and a wooden netting needle in his right hand.' },
  { id: 'herd', name: 'Myrto', role: 'the goatherd', task: 'goats', x: -98.84, z: 272.17, face: -1.314, reach: 2.6, home: 'herd',
    look: 'A woman of about twenty-four, 1.65 m, strong and wiry, sun-browned. Dark brown hair in one thick braid, held back by a narrow band of dark cloth. '
      + 'A belted tunic of ochre-dyed wool to the knee with short sleeves; over her shoulders a sheepskin, fleece outward, pale cream and grey, tied at the chest. '
      + 'A small leather bag on a strap at her hip, leather sandals tied at the ankle.',
    holds: 'A shepherd\'s crook of dark wood, a head taller than she is, hooked at the top, in her right hand.' },
];

/* ---------- what they say ---------- */
// One thought a line. gesture: what the body may do while the line shows (greet: a raised open hand; point: arm out toward `toward`, a place, altar or camp id;
// give: the left hand held out; nod; shrug; none). The hero never speaks.
// Which lines a talk holds, in order (quests.js follows this):
//   task unasked, deed not done: greet, the first island line, ask (the task is given with the last ask line);
//   task asked: open, then the next island line not yet said, if any;
//   deed done after the asking: thanks (the reward comes with its last line);
//   deed done before the asking: early, then thanks (no greet, no ask);
//   thanked: the next after line, in turn, then the next island line not yet said, if any.
// Once the giant has fallen and said his words (story.js), the next talk with each of them is their answer to it (FELLED), said once, and the thanks if they are due; the rest waits for
// the talk after. Every other line must be true by day and by night, and before and after his fall.
// Myrto knows the mound only on the island where it exists.
export const MOUND_LINE = { text: 'The hill east of the houses is hollow. Grandmother told us a king sleeps in it, in bronze.', gesture: 'point', toward: 'tomb' };
// The main thread of chapter one (question.js): once three gods have been asked and none has said why, Philinna sends him to the giant. Said once, in one talk, after the thanks if they are still due. seeks (LINES): only while a god is still to be asked.
export const SENDS = [
  { text: 'Not one of them would say? Then somebody has asked them not to, child.', gesture: 'none' },
  { text: 'There is one more to ask. He came the winter your mother left. No ship has landed since.', gesture: 'none' },
  { text: 'I\'ve lain awake over it for fifteen years. His Watch is in the east. Go and ask him.', gesture: 'point', toward: 'watch' },
];
// True whether he fell at full length or died on his knees. None of the three knows what Nikandre bargained for, or that the sail is hers; with the lamp Philinna guesses that he had it from her.
export const FELLED = {
  keeper: [
    { text: 'Listen. No steps. Fifteen years I have heard them go by, child.', gesture: 'greet' },
    { text: 'Nikandre asked me to keep you by this fire. I can\'t keep a man who fells giants.', gesture: 'nod' },
  ],
  fisher: [
    { text: 'I felt his steps in these nets for fifteen years. Now they hang still. That was you.', gesture: 'nod' },
    { text: 'The next sail past the bay, I row out to meet her. No giant to turn her now.', gesture: 'point', toward: 'bay' },
  ],
  herd: [
    { text: 'The whole flock lay down when he fell. Even the black one. Was that you, Kestor?', gesture: 'none' },
    { text: 'I looked up the road for him just now, out of habit. Nobody came.', gesture: 'point', toward: 'cross' },
  ],
};
// Said once each, in the first talk after he has the lamp from under the great stone (own.stone 'lamp'). She took both her lamps to sea; the giant carried one back that first winter, laid it in the hollow and set the stone on it. Two of them heard the stone go over.
export const LAMP = {
  keeper: [
    { text: 'Nikandre\'s lamp! She had two, and took both to sea. No ship has landed since.', gesture: 'greet' },
    { text: 'Then the giant brought it back, and set that stone on it for you. And I feared him.', gesture: 'none' },
  ],
  fisher: [
    { text: 'I heard that stone go from the jetty. I thought the giant had got up again.', gesture: 'none' },
    { text: 'I rowed her out with both those lamps in her lap. I\'d know that clay anywhere.', gesture: 'nod' },
  ],
  herd: [
    { text: 'The goats felt it before I heard it. I looked up the road, and the stone was down.', gesture: 'point', toward: 'lookout' },
    { text: 'I sat in that stone\'s shade for years. Your mother\'s lamp was a hand away.', gesture: 'none' },
  ],
};
// News: at most one line a talk, in the place of the island line, each said once and only while it is true (quests.js, linesFor). walk: the giant is on his rounds and has not stopped for him yet;
// look: he has, and later: a talk after that; stone: he has tried the great stone in vain; again: the giant is dead and heard out, and it still stands. None names Nikandre, a maker, an oath or a lamp.
export const NEWS = {
  keeper: {
    walk: { text: 'If the giant is on the road, let him pass, child. He has never looked at any of us.', gesture: 'point', toward: 'cross' },
    look: { text: 'I heard the giant stop by you, child. Those steps have never stopped for anybody.', gesture: 'none' },
    stone: { text: 'Every spring since you were six you have tried that stone. Mind your back, child.', gesture: 'none' },
  },
  fisher: {
    walk: { text: 'The giant minds ships, not men. Keep off his Watch, and you\'re one more rock to him.', gesture: 'shrug' },
    look: { text: 'I saw the giant bend down to you. Most mornings I wave to him from the boat. Not a nod.', gesture: 'shrug' },
    later: { text: 'The giant turns back every ship and lets you go where you like. I can\'t make it out.', gesture: 'shrug' },
    stone: { text: 'I dug for that red rag once. The stone sank a hand deeper, and I stopped digging.', gesture: 'shrug' },
    again: { text: 'You broke a giant, and that stone still stands? Go and push it again, Kestor.', gesture: 'point', toward: 'lookout' },
  },
  herd: {
    walk: { text: 'When the giant comes by, the goats lie down till he\'s past. All but the black one.', gesture: 'none' },
    look: { text: 'The giant stopped for you. He walks by me every day and I might as well be a bush.', gesture: 'shrug' },
    stone: { text: 'One morning that stone stood there. The footprints round it were longer than I was.', gesture: 'point', toward: 'lookout' },
  },
};
export const BARKS = {
  keeper: ['Not by my fire.', 'Put it away, child. Nothing here needs killing.'],
  fisher: ['Easy! Nets tear, and so do I.', 'Swing it at the shades, not at my floats.'],
  herd: ['You had manners once, Kestor.', 'Do that again and I let the black one at you.'],
};

export const LINES = {
  keeper: {
    greet: [{ text: 'Come to the fire, Kestor. You were born by it. Nikandre nearly broke my hand that night.', gesture: 'greet' }],
    island: [
      { text: 'East from my fire for the Three Roads, west for the black ship. You always went west.', gesture: 'point', toward: 'cross' },
      { text: 'Past the Three Roads is the old theatre. You clapped in it as a boy to hear the echo.', gesture: 'point', toward: 'theatre' },
      { text: 'The giant came the winter your mother left. I can\'t lose you too, child.', gesture: 'none' },
    ],
    ask: [
      { text: 'The altar fires rise for you, child. I knelt there for fifty years, and got smoke.', gesture: 'none' },
      { text: 'Nikandre knew why. I asked her once, and she put more wood on and said nothing.', gesture: 'none' },
      { text: 'So ask the gods. Hermes first, at the Three Roads. Take him this honey cake. Don\'t eat it.', gesture: 'give' },
    ],
    open: [{ text: 'The cake is for Hermes, child, not for you. His altar stands at the Three Roads.', gesture: 'point', toward: 'a-cross' }],
    thanks: [
      { text: 'Did his fire rise for you? Good. A road honoured is a road kept open.', gesture: 'nod' },
      { text: 'And he never said why? That\'s gods for you. Ask the next one, child. Follow the smoke.', gesture: 'none', seeks: true },
    ],
    early: [],
    after: [
      { text: 'Rest at every altar you find. Their fires know you, child, better than I do.', gesture: 'none' },
      { text: 'Fire, water and a roof. Your mother always said whoever has those three is not poor.', gesture: 'none' },
      { text: 'The dead walk because nobody shows them the way down. Hermes would, if somebody asked.', gesture: 'none' },
    ],
  },
  fisher: {
    greet: [{ text: 'Mind the net, Kestor. Three days on that piece. Nikandre would have done it in one.', gesture: 'none' }],
    island: [
      { text: 'You and Myrto used to touch the black ship for a dare. Shades keep round her now.', gesture: 'point', toward: 'wreck' },
      { text: 'I taught you to row wide of the stone god in the bay. Nets come up empty there. Always.', gesture: 'shrug' },
    ],
    ask: [
      { text: 'The last storm took my best net. It\'s by the black ship, at the end nearest the water.', gesture: 'point', toward: 'wreck' },
      { text: 'I won\'t go near the shades. Bring it back and the whole village will hear. Both of them.', gesture: 'none' },
    ],
    open: [{ text: 'Still no net? It\'s by the black ship, at the end nearest the water. Mind the shades.', gesture: 'point', toward: 'wreck' }],
    thanks: [{ text: 'That\'s it. Torn in two places, but it\'ll mend. I\'ll tell them both it was you.', gesture: 'nod' }],
    early: [{ text: 'My net, before I\'d even asked? Nikandre was like that. You\'re her son, all right.', gesture: 'greet' }],
    after: [
      { text: 'I rowed your mother out to the last ship. Philinna held you back till it sailed.', gesture: 'none' },
      { text: 'Most springs a sail has sat far out past the bay for a day. The giant let that one be.', gesture: 'shrug' },
    ],
  },
  herd: {
    greet: [{ text: 'The goats graze the hill by day. The black one with one horn leads, and still butts you.', gesture: 'none' }],
    island: [
      { text: 'From the hill you can see the temple on the crag. We swore we\'d climb up there one day.', gesture: 'point', toward: 'temple' },
      { text: 'Past the Three Roads is a grove of silver olives. Grandmother never let us graze it.', gesture: 'point', toward: 'grove' },
    ],
    ask: [
      { text: 'Two shades lie in wait by the road, where the grass is best. Even the black one won\'t go.', gesture: 'point', toward: 'road' },
      { text: 'They\'re just down the road to the Three Roads. Put them back in the ground, Kestor.', gesture: 'none' },
    ],
    open: [{ text: 'Two shades, down the road to the Three Roads. They come up when you get near, Kestor.', gesture: 'point', toward: 'road' }],
    thanks: [{ text: 'The grass is ours again, till the shades come back. Not bad for the boy who hid behind me.', gesture: 'nod' }],
    early: [{ text: 'That was you on the road? I saw it from the pen. I was just coming to ask you, Kestor.', gesture: 'greet' }],
    after: [
      { text: 'Goats wander. The one-horned one always comes back hungry, the old thief. So did you.', gesture: 'none' },
      { text: 'Nikandre used to take you to the Lookout\'s altar. Its fire jumped for you. Never for me.', gesture: 'shrug' },
    ],
  },
};

/* ---------- the three tasks ---------- */
// kind: errand (do a thing at a place), fetch (bring a thing back), fight (clear a camp that exists). place: where the task sends you (a place, altar or camp id;
// the map marks it). done: what counts. item: the thing lying in the world, picked up with E like a gift (nothing glows: it is just there). kleos: the thanks.
// A deed done before the asking counts (early). Nothing can be failed or lost: the net once taken stays with the hero through falls and rests, and a camp
// cleared once stays cleared for the task even though its shades rise again after a rest. list: its line on the map page while asked; back: once the deed is done;
// deed: the banner when it is done (the net has its own: its name and text). holds: while the task is in that state he has this with him (the pause page, 'What you carry').
export const TASKS = [
  { id: 'offering', giver: 'keeper', kind: 'errand', place: 'a-cross', done: { rest: 'a-cross' }, kleos: 60,
    list: 'A honey cake for the Altar of Hermes', back: 'Tell Philinna the cake is laid', deed: 'Laid on the altar',
    holds: { state: 'asked', name: 'Honey cake', text: 'Philinna\'s, for the Altar of Hermes. Not for you.' } },
  { id: 'net', giver: 'fisher', kind: 'fetch', place: 'wreck', done: { take: 'net' }, kleos: 60,
    item: { id: 'net', name: 'fishing net', x: -251.5, z: 248.5, turn: .4, text: 'Torn, heavy with sand. Leukon\'s.' },
    list: 'Leukon\'s net, on the beach by the black ship', back: 'Bring the net to Leukon',
    holds: { state: 'done', name: 'Fishing net', text: 'Torn, heavy with sand. Leukon\'s.' } },
  { id: 'goats', giver: 'herd', kind: 'fight', place: 'road', done: { camp: 'road' }, kleos: 90,
    list: 'Two shades on the road to the Three Roads', back: 'Tell Myrto the road is clear', deed: 'The road is clear' },
];

/* ---------- solid things ---------- */
// In the form land.addSolid takes. A shut house is one block; the open one is four walls with a gap for its door. The people are posts the hero cannot walk
// through (wall: false, so the camera and the autopilot pay them no mind). Tops of things on: 'land' are set by settle() from the levelled land.
const rot = (o, u, v) => { const c = Math.cos(o.turn), s = Math.sin(o.turn); return [o.x + u * c + v * s, o.z - u * s + v * c]; };
function shapes() {
  const out = [], y = VILLAGE.y;
  for (const h of HOUSES) {
    if (!h.open) { out.push({ x: h.x, z: h.z, w: h.w, d: h.d, turn: h.turn, top: y + h.high + (h.ridge || 0), wall: true, of: h.id }); continue; }
    const t = h.wall, W = h.w / 2, D = h.d / 2, a = h.door - DOOR.w / 2, b = h.door + DOOR.w / 2, box = (u, v, w, d) => { const [x, z] = rot(h, u, v); out.push({ x, z, w, d, turn: h.turn, top: y + h.high, wall: true, of: h.id }); };
    box(0, -D + t / 2, h.w, t); box(-W + t / 2, 0, t, h.d); box(W - t / 2, 0, t, h.d); box((-W + a) / 2, D - t / 2, a + W, t); box((b + W) / 2, D - t / 2, W - b, t);
  }
  for (const p of PROPS) {
    if (!p.solid) continue; const top = p.on === 'land' ? null : y + p.high;
    if (p.kind === 'pen') { const t = p.wall, W = p.w / 2, D = p.d / 2, g = p.gate / 2, box = (u, v, w, d) => { const [x, z] = rot(p, u, v); out.push({ x, z, w, d, turn: p.turn, high: p.high, wall: true, of: p.id }); };
      box(0, -D + t / 2, p.w, t); box(-W + t / 2, 0, t, p.d); box(W - t / 2, 0, t, p.d); box((-W - g) / 2, D - t / 2, W - g, t); box((W + g) / 2, D - t / 2, W - g, t); continue; }
    const wall = !!p.wall; out.push(p.r !== undefined ? { x: p.x, z: p.z, r: p.r, top, high: p.high, wall, of: p.id } : { x: p.x, z: p.z, w: p.w, d: p.d, turn: p.turn, top, high: p.high, wall, of: p.id });
  }
  for (const p of PEOPLE) out.push({ x: p.x, z: p.z, r: .3, top: y + 1.7, wall: false, of: p.id });
  // Where a person stands closer to a thing than a man is wide (Leukon by his rack, 0.5 m), nobody could pass between, only wedge in and stand in both: that gap is shut
  // by a low post nobody sees (gap: true). Added by the rules (people/rules/report.md); no number above changed.
  for (const p of PEOPLE) for (const s of out.filter(s => s.of !== p.id && !s.gap)) {
    let qx = s.x, qz = s.z; if (s.r !== undefined) { const d = Math.hypot(p.x - s.x, p.z - s.z) || 1; qx += (p.x - s.x) / d * s.r; qz += (p.z - s.z) / d * s.r; }
    else { const c = Math.cos(s.turn), n = Math.sin(s.turn), dx = p.x - s.x, dz = p.z - s.z, u = Math.max(-s.w / 2, Math.min(s.w / 2, dx * c - dz * n)), v = Math.max(-s.d / 2, Math.min(s.d / 2, dx * n + dz * c)); qx = s.x + u * c + v * n; qz = s.z - u * n + v * c; }
    const gap = Math.hypot(p.x - qx, p.z - qz) - .3; if (gap > 0 && gap < .76) { const k = (.3 + gap / 2) / (gap + .3); out.push({ x: p.x + (qx - p.x) * k, z: p.z + (qz - p.z) * k, r: gap / 2 + .08, top: y + 1, wall: false, of: p.id, gap: true }); }
  }
  return out;
}
export const SOLIDS = shapes();
// Every flat roof is a floor: whoever gets up there (two leaps with the sandals) walks on it.
export const ROOFS = HOUSES.filter(h => h.roof === 'flat').map(h => ({ of: h.id, x: h.x, z: h.z, turn: h.turn, w: h.w + 2 * h.eaves, d: h.d + 2 * h.eaves, high: h.high }));

/* ---------- making it so ---------- */
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), soft = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const toLine = (x, z, line) => { let best = 1e9; for (let i = 0; i < line.length - 1; i++) { const [ax, az] = line[i], [bx, bz] = line[i + 1], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)); best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz)); } return best; };
const inBox = (o, x, z, more = 0) => { const c = Math.cos(o.turn || 0), s = Math.sin(o.turn || 0), dx = x - o.x, dz = z - o.z; return Math.abs(dx * c - dz * s) <= o.w / 2 + more && Math.abs(dx * s + dz * c) <= o.d / 2 + more; };
// How much of the level ground a spot gets: 1 inside flat, 0 from flat + blend (less where the uneven edge pulls the bend in).
export function share(x, z) { const V = VILLAGE, d = Math.hypot(x - V.x, z - V.z); if (d <= V.flat) return 1; if (d >= V.flat + V.blend) return 0; const a = Math.atan2(x - V.x, z - V.z), late = V.edge.reduce((s, [m, n, p]) => s + m * (1 + Math.sin(n * a + p)) / 2, 0); return 1 - soft(V.flat, V.flat + V.blend, d + late * (d - V.flat) / V.blend); }
// How trodden a spot is, 0 to 1: the yard up to .62, paths .66, house floors .8 (no grass at all there).
export function trodden(x, z) {
  const Y = WAYS.yard; let t = (1 - soft(4.2, Y.r + .6, Math.hypot(x - Y.x, z - Y.z) + .9 * Math.sin(x * 1.3 + z * .7) * Math.sin(z * 1.1 - x * .4))) * .62;
  for (const p of WAYS.paths) t = Math.max(t, (1 - soft(p.wide / 2 - .3, p.wide / 2 + .5, toLine(x, z, p.line))) * .66);
  for (const h of HOUSES) if (inBox(h, x, z, .2)) t = Math.max(t, .8);
  return t;
}
// How high the rubble lies at a spot, a little uneven (far below the land where there is none).
function heaped(x, z, heaps) {
  let y = -1e9; for (const { crest, wide, fall } of heaps) for (let i = 1; i < crest.length; i++) { const [ax, az, ay] = crest[i - 1], [bx, bz, by] = crest[i], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)); y = Math.max(y, ay + (by - ay) * t - fall * Math.max(0, Math.hypot(x - ax - t * dx, z - az - t * dz) - wide)); }
  return y + .07 * Math.sin(2.1 * x + 1.7 * z);
}
// Levels the ground, treads the yard and paths into the land's maps, lays the rubble by the crag road, takes away the scenery that stood where the village stands (and lifts or lowers
// what stands on ground that moved), and makes houses, things and people solid. Call once, right after openLand and before anything is drawn or made solid from the land.
export function settle(land, relics = true) {
  if (land.village) return land.village;
  const V = VILLAGE, N = land.N, H = land.H, HALF = (N - 1) / 2, far = V.flat + V.blend, before = land.things.map(t => land.height(t.x, t.z));
  // The three paths run on beyond the level ground, to the fork and to both roads.
  const xs = [V.x - far, V.x + far], zs = [V.z - far, V.z + far]; for (const p of WAYS.paths) for (const [x, z] of p.line) { xs.push(x - p.wide, x + p.wide); zs.push(z - p.wide, z + p.wide); }
  for (let j = Math.floor(Math.min(...zs)); j <= Math.ceil(Math.max(...zs)); j++) for (let i = Math.floor(Math.min(...xs)); i <= Math.ceil(Math.max(...xs)); i++) {
    const k = (j + HALF) * N + i + HALF, w = share(i, j); if (w > 0) H[k] += (V.y - H[k]) * w;
    const t = trodden(i, j); if (t > 0) { land.maps.road[k] = Math.max(land.maps.road[k], Math.round(t * 255)); land.maps.grass[k] = t >= .8 ? 0 : Math.round(land.maps.grass[k] * (1 - t)); }
  }
  // The rubble: drawn as scree, not as rock, and no longer as deep in the shade as the hollow was.
  for (const { x0, x1, z0, z1, heaps } of [RUBBLE, ...DITCH]) for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
    const k = (j + HALF) * N + i + HALF, up = heaped(i, j, heaps) - H[k], m = land.maps; if (up <= 0) continue; const out = Math.min(1, up / 8); H[k] += up;
    m.rock[k] = Math.min(m.rock[k], 70); m.shade[k] += (255 - m.shade[k]) * out; m.east[k] *= 1 - out; m.west[k] *= 1 - out;
  }
  // Scenery: nothing stays on the level ground, on a path, or within a metre of anything that stands beyond it; what stands on the bend moves with the ground. What the rubble buries
  // (one boulder, 3.6 m under it) is gone too: it stood in the way out.
  const away = t => Math.hypot(t.x - V.x, t.z - V.z) <= V.flat + .5 || WAYS.paths.some(p => toLine(t.x, t.z, p.line) < p.wide / 2 + .8) || PROPS.some(p => p.on === 'land' && (p.r !== undefined ? Math.hypot(t.x - p.x, t.z - p.z) < p.r + 1 : inBox(p, t.x, t.z, 1)));
  const removed = [], kept = []; land.things.forEach((t, i) => { const dy = land.height(t.x, t.z) - before[i]; if (away(t) || dy > 2) removed.push(t); else { if (dy) t.y += dy; kept.push(t); } });
  land.things.length = 0; land.things.push(...kept);
  for (const s of SOLIDS) { const { of, high, ...o } = s; if (o.top === undefined || o.top === null) o.top = land.height(o.x, o.z) + high; land.addSolid(o); }
  for (const r of ROOFS) land.addFloor({ roof: true, x: r.x, y: V.y, z: r.z, turn: r.turn, far: Math.hypot(r.w, r.d) / 2 + 1, at: (u, v) => Math.abs(u) <= r.w / 2 && Math.abs(v) <= r.d / 2 ? r.high : null });
  if (relics) layStone(land);   // the great stone by the road and the ground it stands in (heave.js)
  if (relics) layRounds(land);   // the giant's way round the island: the trees that stood in it, and his old track in the grass (rounds.js)
  if (relics) layRelics(land);   // the walls that still stand at the Broken Wall and in the hall of the Thunderer (relics.js); the painted look draws none, so there they are not solid either
  return land.village = { removed };
}
