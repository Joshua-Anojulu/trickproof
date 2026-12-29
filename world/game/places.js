// Where everything is on the first island. The script that shapes the land, the rules and the drawing all read this one file.
// Metres. x is east, z is south, y is up, the sea is at 0. The map is 1024 m square with its middle at 0, 0.
export const SIZE = 1024, HALF = 512;

// Names appear when the player first sets foot there. flat: [radius, height] levels the ground. Found places are drawn on the map.
export const PLACES = [
  { id: 'lookout',  name: 'The Lookout',            x: -138, z: 318,  r: 26, flat: [9, 41], blend: 9 },
  { id: 'wreck',    name: 'Beach of the Black Ship', x: -262, z: 236,  r: 38, flat: [15, 1.7], blend: 58, turn: 2.3 },
  { id: 'cross',    name: 'The Three Roads',        x: -42,  z: 128,  r: 24, flat: [11, 27], blend: 24 },
  { id: 'theatre',  name: 'Theatre of Echoes',      x: 62,   z: 112,  r: 34, flat: [27, 29], blend: 22, turn: -.95 },
  { id: 'god',      name: 'The Sunken God',         x: -246, z: 16,  r: 0,  turn: .62 },
  { id: 'bay',      name: 'Bay of the Sunken God',  x: -146, z: 6,    r: 40, flat: [12, 5], blend: 26 },
  { id: 'grove',    name: 'The Silver Grove',       x: 8,    z: 8,    r: 50 },
  { id: 'temple',   name: 'Temple of the Thunderer', x: 74,  z: -196, r: 30, flat: [25, 113], blend: 13, turn: .2 },
  { id: 'ledge',    name: 'The Balcony',            x: 46,   z: -128, r: 0,  flat: [7, 82.4], blend: 7 },
  { id: 'watch',    name: 'The Giant\'s Watch',     x: 292,  z: -150, r: 60, flat: [46, 9], blend: 40 },
  { id: 'wood',     name: 'Wood of Cypresses',      x: 206,  z: 168,  r: 60 },
  { id: 'camp',     name: 'The Broken Wall',        x: 182,  z: 22,   r: 30, flat: [17, 33], blend: 24 },
  // The hamlet between the two roads below the Lookout. Its ground is levelled by game/village.js (settle), not here: a flat would re-make the island
  // (tools/make_land.mjs) and scatter its trees anew. r 22: both roads pass 18 m off, so walking by names it. face: ?at=village looks north, at the fire.
  { id: 'village',  name: 'The Five Roofs',         x: -102, z: 263,  r: 22, face: 3.1416 },
];
export const place = id => PLACES.find(p => p.id === id);

// Altars: rest, heal, grow stronger. Their smoke can be seen from far away and is the only signpost in the land.
export const ALTARS = [
  { id: 'a-lookout', name: 'Altar of Hestia',     x: -147, z: 315 },
  { id: 'a-cross',   name: 'Altar of Hermes',     x: -54,  z: 118 },
  { id: 'a-bay',     name: 'Altar of Poseidon',   x: -139, z: 14 },
  { id: 'a-temple',  name: 'Altar of Zeus',       x: 78,   z: -171 },
  { id: 'a-watch',   name: 'Altar of Hephaestus', x: 232,  z: -112 },
];

// The spiral road up the crag: one turn and a bit around the mountain, so the whole island passes by on the way up.
export const CRAG = { x: 74, z: -196, foot: 100, top: 27, low: 38, high: 113, from: 2.6, turns: 1.3 };
