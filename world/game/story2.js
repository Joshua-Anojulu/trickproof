// The words of chapter two, The Twenty-Nine (docs/briefs/chapter-two.md says when and how each shows; docs/STORY.md what happened). Data only, no graphics.
// At most 90 letters a line, one thought each. The hero never speaks, and nothing here names his father or leans toward a god. Every name is a working name.
import { spelled } from './story.js';

export const HERALD = 'Medon', STEERSMAN = 'Halios';
export const CHAPTER = ['The Twenty-Nine', 'Chapter two'], END_TWO = 'End of chapter two';
// Who speaks, as the talk box names them. man: one of the twenty-nine. They have no names, and the box shows none.
export const NAMES = { medon: HERALD, halios: STEERSMAN, talos: 'Talos', keeper: 'Philinna', fisher: 'Leukon', herd: 'Myrto', man: '', stranger: 'The stranger', steersman: 'The steersman' };   // the last two: Medon and Halios, until somebody has said their names

// For a journey that begins here (?journey=two), one card at a time as at the opening of chapter one: what happened before.
export const BEFORE = [
  'Kestor was four when his mother left this island and a bronze giant came to it.',
  'For fifteen years no ship could land. Now he is nineteen, and the giant lies still.',
  'Kestor bleeds gold: his father is a god. His mother never said which.',
  'She had the giant made to hide him. Her price was that she could never land here.',
  'The sea is open now. The dead of a wrecked black ship still walk the island.',
];

/* ---------- the twenty-nine ---------- */
// What each says once the blood has given him back his tongue: one true thing, and true of the spot he haunts. Any of them may be the first one hears, so nobody says 'he' or 'she' of somebody the player has not heard of. By the lasting name of a foe, camp and place in it (rules.js, nameOf). theatre 0 is Halios and says none of these.
// They came fifteen winters ago in the black ship, sent by a king to ask for a boy of four. Halios forbade them to break a door. None lived to the spring.
export const MEN = {
  'road 0': 'Nobody breaks a door, the steersman said. So we sat down here.',
  'road 1': 'From here we could see your fire. That was the worst of it.',
  'wreck 0': 'You used to touch the ship for a dare. Once you touched my hand, and ran.',
  'wreck 1': 'We froze beside her and never burned a plank. She was to take us home.',
  'wreck 2': 'Third bench, left side. The oar with the knot in it was mine.',
  'bay 0': 'Eleven days we fished here. That stone face let us have nothing.',
  'bay 1': 'I told the stone god my name, so that somebody here would know it.',
  'bay 2': 'I shot at gulls. I was never any good. The steersman put me on guard all the same.',
  'grove 0': 'A small girl brought us bread here. Twice. We broke it in twenty-nine.',
  'grove 1': 'The girl with the bread asked my name. I had to think.',
  'grove 2': 'The leaves sound like rain on a roof. We slept under them for that.',
  'theatre 1': 'We sat here in rows, as on the benches. The steersman counted us every night.',
  'theatre 2': 'The steersman sang to us from that stone. Then we could not hear each other cough.',
  'theatre 3': 'The echo said goodnight to each of us. After a while it had less to say.',
  'wood 0': 'We cut a mast here. Nobody had the strength left to carry it.',
  'wood 1': 'By spring we would have a ship again, the steersman said. It was a good plan.',
  'wood 2': 'I have a boy too. Four, like you. How old are you now?',
  'wood 3': 'I kept my last arrow for a deer. There are no deer here, are there?',
  'camp 0': 'We built this wall against the giant. He walked through it.',
  'camp 1': 'Bring the boy or stay away, the king said. We had neither boy nor ship.',
  'camp 2': 'The giant broke the ship and never touched a man. I still don\'t see why.',
  'camp 3': 'I knocked where the light was. Behind the door somebody held their breath.',
  'climb 0': 'I was to light a fire up there for any sail. My legs stopped here.',
  'climb 1': 'I carried my friend this far. Then we sat down for a moment.',
  'ledge 0': 'From here you see every ship that does not come.',
  'ledge 1': 'One sail, every spring. Red. It turned away every time.',
  'temple 0': 'We asked Zeus for a south wind. He sent snow.',
  'temple 1': 'I stood guard over a fire that would not light. It lights for you.',
};
export const CREW = Object.keys(MEN).length + 1;   // and Halios, who steered them
const Big = n => { const s = spelled(n); return s[0].toUpperCase() + s.slice(1); };
// Halios on his knees: he will not drink before his men. out: how many of them are not yet let go; over: the night at the heel has been.
export const REFUSES = 'Not before my men.';
export const refuses = (out, over) => out > 1 ? `Not before my men. ${Big(out)} of them are still out there.` : out === 1 ? 'Not before my men. One of them is still out there.' : over ? 'Then I am the last. Good.' : 'All of them? Then I have one thing left to do, by the giant.';
// What is said to the player about them. hands: 'trackpad', 'mouse' or 'pad' (story.js, ASKS).
const E = hands => `<kbd>${hands === 'pad' ? 'Y' : 'E'}</kbd>`, V = hands => `<kbd>${hands === 'pad' ? 'LT' : 'V'}</kbd>`;
export const GIVE_WORDS = {
  give: 'Give him your blood',                                   // the key's own line beside a man on his knees, or one who has lowered his spear
  first: hands => `He is on his knees. Strike him down, or ${E(hands)}: give him your blood`,
  seek: 'The dead of this island want something. Bring one to his knees, and see.',
  off: 'Strike his shield off',                                  // the same line while his shield is still on his arm
  shield: 'His shield is still on his arm. Tear it away, then give.',
  truce: 'The rest of his camp will not fight you now. Bronze-shields still will.',   // only where others of his camp are still standing
  broken: 'You struck a man who had lowered his spear.',
  costs: 'You have no blood to spare. Drink, or rest, and come back to him.',
  red: 'It runs red now. It would give him nothing.',                // while the giant stands and Kestor has not sailed
};
// On the pause page under 'Your blood' while the giant stands, in place of every other row there.
export const RED = { row: ['It runs red', 'The giant stands, and it is any man\'s blood. What it did for you sleeps.'], back: ['Your blood runs gold again', 'What it did for you wakes'] };
// What his blood does once so many have knelt to him, struck or let go. Each is told once; row: its place on the pause page under 'Your blood' (story.js, BODY_WORDS).
export const KNELT = [
  { men: 2, id: 'deep', banner: ['Two men have knelt to you', 'Deep wounds close by themselves now'], row: ['Two have knelt', 'Deep wounds close by themselves too.'] },
  { men: 6, id: 'throw', banner: ['Six men have knelt to you', 'Your shove throws a man off his feet'], row: ['Six have knelt', 'A shove throws small foes off their feet.'] },
  { men: 12, id: 'blade', banner: ['Twelve men have knelt to you', 'Gold stays on your blade. Foes lose their footing sooner'], row: ['Twelve have knelt', 'Gold stays on the blade. Foes kneel sooner.'] },
];
export const COUNT = { heading: 'The twenty-nine', next: 'What comes next', said: 'What each of them had to tell', strokes: 'A stroke for each, at camps you have found.', row: (freed, out) => [`${freed ? Big(freed) : 'None'} let go`, out ? `${Big(out)} still walk${out === 1 ? 's' : ''} the island.` : 'None of them walks the island any more.'] };

/* ---------- the scenes ---------- */
// who: a key of NAMES. A line of a scene shows until the player turns it or its time is up (chapter.js).
export const BOY = [{ who: 'man', text: 'Is the boy found?' }];

export const GOODNIGHT = { hint: hands => `Philinna says goodnight. ${V(hands)}, twice: say it back` };

// hail: called from the boat, as he tows her in and Kestor is on the beach.
export const SAIL = { banner: ['A red sail', 'off the Beach of the Black Ship'], mark: 'The red sail', hail: { who: 'fisher', text: 'Kestor! Keep clear of her bow. I can tow her, I can\'t stop her.' } };
// oars: how many of the men are let go: so many oars stand in the sand. men: some of the wreck's three stand beside her, dead as they are.
export const beach = (oars, men) => [
  { who: 'fisher', text: 'Him? My son. He mends nets.', gesture: 'shrug' },
  { who: 'medon', as: 'stranger', text: 'Your son is wearing a piece of his mother\'s sail.', gesture: 'point', toward: 'hero' },
  { who: 'medon', as: 'stranger', text: 'She is not aboard. A herald may not lie. But a sail is not a word.' },
  { who: 'medon', text: 'I am Medon. I have to ask you something, and I would rather ask it by a fire.', gesture: 'nod' },
  { who: 'medon', text: oars === 1 ? 'I know this oar. Who stood it up like that?' : oars ? 'I know these oars. Who stood them up like that?' : men ? 'I had hoped to find a grave here. I never thought to find them standing.' : 'Twenty-nine went ashore here. I had hoped to find one grave.', gesture: 'point', toward: oars ? 'oars' : 'wreck' },
];
export const TONIGHT = 'After dark Medon will be at Philinna\'s fire.';
// What he answers when Kestor speaks to him and has not been asked anything new. sand, hearth: where he stands (shore.js); fire, asked: once these beats are told.
export const MEDON = {
  sand: 'By the fire, after dark. It is not a thing to ask standing in the wet.',
  hearth: 'She has not thrown me out yet. That is more than I hoped for.',
  late: 'It is nearly light. Come back as soon as it is dark again.',   // by the fire, too late in the night for him to begin (shore.js, TELLS.late)
  fire: 'Every altar here looks out to sea. Rest at one, and count.',
  stands: 'Go to him. I will be here when it gets light.',   // while the giant walks, or stands in the sea and waits for him
  asked: 'I have asked. Now I wait. I am good at that.',
};
// struck: any of the twenty-nine cut down since the giant fell.
// to: whom he looks at, if not the other one at the fire.
export const fire = struck => [
  { who: 'keeper', text: 'Bread first, stranger. Then tell me what you came to take.', gesture: 'give' },
  { who: 'medon', text: 'I take nobody. I ask. So did they.' },
  { who: 'keeper', text: 'They knocked, and I kept still. They would have broken the door. Wouldn\'t they?' },
  { who: 'medon', text: 'No.' },
  { who: 'medon', text: 'My son Halios steered the black ship. Ask, I told him. He never disobeyed me.' },
  { who: 'keeper', text: 'And the red sail? Whose hands did you take that from?' },
  { who: 'medon', text: 'We boarded the ship in the last gale. His mother went over the side.' },
  { who: 'medon', text: 'I did not see her dead. That is all I may say, and all I know.' },
  { who: 'keeper', text: 'Then she lives, and keeps off. She would drown before she led a ship to him.' },
  { who: 'medon', to: 'hero', text: 'There will be a war. Each king wants a half-god at his prow. Mine asks for you.' },
  { who: 'medon', to: 'hero', text: struck ? 'Every man you strike makes your name louder. Count the lamps tonight.' : 'They have seen your altar fires. Count the lamps tonight.' },
];
export const LAMPS_HINT = 'Every altar looks out to sea. Rest at one tonight.';
export const DARK = {
  empty: 'The camps are empty tonight.',   // on the page of every altar, as long as that night stands still
  hint: hands => `Twice dark: so your mother said goodnight. ${V(hands)}, twice: shade the fire`,
  words: [
    { who: 'medon', text: 'You see something. Don\'t tell me. Whoever asks me will hear it.' },
    { who: 'medon', text: 'I came to ask you. With those ships behind me it is no question any more.' },
    { who: 'medon', text: 'I owe for the bread. Your giant has one vein, and you let the gold out of it.' },
    { who: 'medon', text: 'Fill it again and he stands. Then no ship lands, and you can tell me no.' },
  ],
  after: 'The night waits. The giant lies at his Watch.',
  // The altar's page as long as this night stands still. light: its button, pressed twice (sure).
  light: 'Let it get light. The giant stays where he lies.', sure: 'Once more: the night ends, and he will not get up.', walks: 'Let it get light. He goes to the sea without you.', stood: 'Let it get light. He stands in the sea.',
};
// At the open vein in his heel.
export const HEEL = {
  man: 'It was yours.',
  ahead: { who: 'halios', text: 'He broke us. I am here to see that he stays down.' },   // where Halios waits beside the giant, once all his men are home
  hold: hands => `Hold ${E(hands)}: let your blood run in`,
  drinks: 'They drink it out of him. Shove them off, strike, or give.',
  nine: [
    { who: 'talos', text: 'The same price. No ship lands. She cannot land.' },
    { who: 'halios', text: 'He broke us. Let him lie.' },
    { who: 'medon', text: 'Halios. Let the boy by.' },
  ],
  bars: 'He will not move. Come to him when you are ready.',
  beaten: { who: 'halios', text: 'Father. We only asked.' }, own: 'It is not full yet. The last of it must be yours.',
  wont: { who: 'halios', text: 'Keep it. I can still stand.' },   // E in the last fight, before he is beaten
  last: out => ({ who: 'halios', text: out ? 'I will not drink it. Not before my men. Let him have it.' : 'Then I am the last. Good.' }),   // out: how many of his men are not yet let go
  nail: hands => `${E(hands)}: set the nail`, drive: hands => `Raise your shield with ${V(hands)} and strike: drive it home`,
};
export const STANDS = {
  banner: ['Your blood runs red', 'The island is shut again'], follow: 'He goes to the sea. Walk with him.',
  keeper: { who: 'keeper', text: 'That is his step. Fifteen years I slept by it. Go with him, child.' },   // as he goes by below the village, to Kestor if he is by her fire
  hers: hands => `${V(hands)}, twice: goodnight`,
  // On his way to the sea, to Kestor if he goes beside him. left: so many metres he still has to go when he says it.
  walks: [
    { left: 770, text: 'It runs in me again. I did not know it was loud until it stopped.' },
    { left: 480, text: 'I broke their ship and touched no one. I did not think of the winter.' },
    { left: 255, text: 'Three times a day I went by your fire. I was counting you.' },
    { left: 120, text: 'The ships will turn when they see me. The last to turn is hers.' },
  ],
  // son: Halios was cut down at the heel, before his father's eyes. At the last line his staff stands in the sand and his hand is empty.
  words: son => [
    ...son ? [{ who: 'medon', text: 'I saw what you did to my son. I still have to ask you.' }] : [],
    { who: 'medon', text: 'He could have broken this ship. He saw the sail, and let it be.', gesture: 'point', toward: 'giant' },
    { who: 'medon', text: 'Whoever you saw out there cannot come in to you now. You can still go out.', gesture: 'nod' },
    { who: 'medon', text: 'Come, and your name will never die. You will. I have to say both.' },
    { who: 'medon', text: 'I leave my staff in the sand. From now on I may lie to you.' },
  ],
  talos: { who: 'talos', text: 'You are going past me, so I need not hide you. Bleed as you are.' },   // from the surf, as Kestor goes aboard
};
export const LIES = {
  banner: ['Morning', 'The giant lies still'], keel: 'Another ship has lain here in the night.',
  // door: he has heard Philinna tell of her door (VILLAGE_TWO, knelt). The wood in her fire lies crosswise.
  keeper: door => [
    { who: 'keeper', text: 'They came in the night. They kicked my fire apart and looked in every house.' },
    { who: 'keeper', text: 'Then one of them came back and laid it again, crosswise. Only Nikandre did that.' },
    { who: 'keeper', text: door ? 'I had no door to shut. I said you were at sea. Make it true.' : 'I burned my door years ago. I said you were at sea. Make it true.' },
  ],
  words: son => [
    ...son ? [{ who: 'medon', text: 'I saw what you did to my son. I still have to ask you.' }] : [],
    { who: 'medon', text: 'Come, and your name will never die. You will. I have to say both.' },
    { who: 'fisher', text: 'She\'s fast in the sand, and there are two of us. Kestor?', gesture: 'nod' },
  ],
  push: hands => `Hold ${E(hands)}: push her in`,
};
export const ABOARD = 'Go aboard';
// ships: the lamps on the sea in the last night, without hers.
export const CARDS = {
  stands: ships => ['Kestor sailed at nineteen, on the first ship to leave the island in fifteen years.', `Behind him a giant of bronze turned back ${spelled(ships)} ships, and one.`],
  lies: () => ['Kestor sailed at nineteen, on the ship that had come to ask for him.', 'Somebody had laid Philinna\'s fire again. He had missed his mother by a night\'s sleep.'],
};
// The island after the last card: it is the time before the sailing, for as long as he likes.
export const AFTER = { banner: ['Before he sailed', 'The wind is against the ship. Until it turns, the island is yours'], medon: 'The wind is against us. Stay as long as it lets you.' };

/* ---------- what is next ---------- */
// One line for the last beat told, on the map where the village's tasks stand and on the pause page; said once at the foot of the picture when a journey is opened again. place: a ring on the map there (chapter.js, PLACES).
export const NOW = {
  closed: { text: 'Rest at an altar.', again: 'The story goes on: rest at an altar.' },          // again: said to whoever opens a journey that ended before there was a second chapter
  boy: { text: 'The men of the black ship ask for the boy. Bring them to their knees, and choose.' },
  knelt: { text: 'Look out to sea in the morning.', place: 'beach' },          // six have knelt, and no sail yet
  sail: { text: 'A red sail lies off the Beach of the Black Ship.', place: 'beach' },
  beach: { text: 'After dark Medon will be at Philinna\'s fire.', place: 'hearth' },
  fire: { text: 'Count the lamps on the sea. Rest at an altar tonight.' },
  dark: { text: 'The night waits. The giant lies at his Watch.', place: 'heel' },
  stands: { text: 'The giant goes to the sea. Walk with him, or rest till morning.', place: 'surf' },
  surf: { text: 'The giant stands in the sea. Go to him, or rest till morning.', place: 'surf' },          // he has got there before Kestor
  shore: { text: 'Medon waits by the red ship.', place: 'ship' },
  lies: { text: 'Somebody was here in the night. Ask Philinna. Medon waits by the red ship.', place: 'hearth' },          // once she has told it: shore
  asked: { text: 'Go aboard whenever you are ready.', place: 'ship' },
  push: { text: 'The red ship is fast in the sand. Push her in when you are ready.', place: 'ship' },          // on the morning after the giant was left to lie
};

/* ---------- the village ---------- */
// Said once each (quests.js, linesFor). knelt: after four men have knelt to him (their first talk after it); night: Philinna, after he has said goodnight to her the first time; sail: the morning of the red sail; stands: the giant is in the surf; gone: after the last card.
// In place of an older line: lamp, he carries his mother's lamp, which lay under the great stone, and the red ship is there; free, both men of the coast road are let go for good; away: Leukon by the red ship on the last morning.
// From `sail` on what they say about the giant's death (FELLED) counts as said; from `stands` or `lies` on Philinna keeps 'I can\'t lose you too' to herself (village.js, linesFor).
export const VILLAGE_TWO = {
  knelt: {
    keeper: [
      { text: 'You never asked why mine is the only house without a door.', gesture: 'none' },
      { text: 'That first winter the black ship\'s men knocked. All twenty-nine.', gesture: 'none' },
      { text: 'They asked for bread, a fire and a boy of four. I\'d have given the first two.', gesture: 'nod' },
      { text: 'I held my hand over your mouth till they stopped. In spring I burned the door.', gesture: 'none' },
    ],
    fisher: [
      { text: 'You skinned your knee by my boat when you were four. It ran gold.', gesture: 'none' },
      { text: 'I told one man, on one quay. When they knocked, I lay still.', gesture: 'none' },
    ],
    herd: [
      { text: 'There were men in the grove that winter. I took them bread. Twice.', gesture: 'point', toward: 'grove' },
      { text: 'I was nine. One of them asked my name. Don\'t tell Philinna.', gesture: 'none' },
    ],
  },
  night: { keeper: [{ text: 'Twice. Your mother did that from the door.', gesture: 'nod' }] },
  sail: {
    keeper: [{ text: 'A red one, Myrto says? Then go, child. Run.', gesture: 'point', toward: 'wreck' }],
    herd: [{ text: 'Leukon ran down to the water without his net. There\'s a sail, Kestor!', gesture: 'point', toward: 'wreck' }],
  },
  beach: {
    fisher: [{ text: 'That sail sat past the bay every spring. I never asked whose. I should have.', gesture: 'none' }],
  },
  lamp: {
    keeper: [{ text: 'Nikandre\'s lamp! She had two, and took both to sea, and I never saw her again.', gesture: 'nod' }],
  },
  free: {   // both men of the coast road are let go for good
    herd: [{ text: 'The grass is ours again. Not bad for the boy who hid behind me.', gesture: 'nod' }],
  },
  stands: {
    keeper: [{ text: 'No more steps. He stands in the sea. Now you can go, child.', gesture: 'nod' }],
  },
  away: {
    fisher: [{ text: 'Go and say what you still have to say. The water is not going anywhere.', gesture: 'none' }],
  },
  lies: {}, steps: {},   // Philinna by her fire that morning, and as the giant goes by (LIES.keeper, STANDS.keeper; shore.js)
  gone: {
    fisher: [{ text: 'I have not been past the bay in fifteen years. Don\'t tell Myrto.', gesture: 'none' }],
  },
};
