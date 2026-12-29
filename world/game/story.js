// The words of chapter one. The person chose the story on 21 Dec: The Last of the Half-Gods (docs/STORY.md, outline 3), with two pieces
// of outline 1 (as Talos dies he names the hero's mother, and the hero's own cut runs gold). docs/briefs/chapter-one.md says when and how each
// piece shows. Data only, no graphics. Every name is a working name. The hero never speaks. Which god is his father is left for later chapters:
// nothing here may name one or lean toward one.

export const HERO = 'Kestor', MOTHER = 'Nikandre', GIANT = 'Talos';

// Once, at the start of a new journey, one card at a time over the first view from the Lookout.
export const OPENING = [
  'Kestor was born on this island, at old Philinna\'s hearth, in the village below.',
  'His father, a sailor, drowned before he was born. So his mother, Nikandre, always said.',
  'When he was four, she left on the last ship of the year and promised to come back.',
  'That winter a bronze giant came. He walks the island still. No ship has landed since.',
  'Kestor is nineteen now. The altar fires rise only for him, and nobody will tell him why.',
];
export const HIS_CARD = 3;   // while the giant's card stands (counted from 0) the picture goes to him where he walks (world.js, openingCamera)

// Under an altar's name the first time he rests there (it was 'Its fire knows you now').
export const FIRST_REST = 'Its fire rises for you alone';

/* ---------- the main thread of chapter one (question.js; the person, 25 Dec) ---------- */
// One question, and every step shows another sign that he is not like anybody else. Philinna starts it, the gods answer and do not say why, she sends him to the giant (village.js, SENDS), and WORDS below is the answer.
export const CHAPTER_ONE = ['For You Alone', 'Chapter one'], QUESTION = 'Why do the fires rise only for you?';
// What comes next, in one line: said once at the foot of the picture when the step is new, then on the map and the pause page. gods: how many of the four have answered him. bolt, sandals: he has the lightning, the sandals.
const MANY = ['No god', 'One god', 'Two gods', 'Three gods', 'Four gods'];
export const NEXT = {
  kneel: () => 'Kneel at the altar on the Lookout. A rest heals you and keeps your journey.',
  ask: () => 'Ask Philinna, by the fire in the village below.',   // at the foot of the picture the question itself comes before it
  hermes: () => 'Philinna says: ask the gods. Take her cake to Hermes, at the Three Roads.',
  sandals: () => 'Hermes answered, and did not say why. He left you something in the Theatre of Echoes.',
  poseidon: ({ sandals }) => `Hermes ${sandals ? 'gave you his sandals' : 'answered'}, and did not say why. Ask Poseidon, at his altar in the bay.`,
  zeus: ({ gods }) => `${MANY[gods]}, and ${gods > 2 ? 'none' : 'neither'} says why. Follow the road up to Zeus, and keep clear of the guards.`,   // the flame leads round them (way.js)
  // The lightning lies nine metres behind the guards: whoever runs in from the altar has it before they reach him, and they do not follow him far. Whoever stays to fight them so early falls.
  tell: ({ gods, bolt }) => `${MANY[gods]}, and none says why. ${bolt ? 'Go back to Philinna. From an altar, smoke can carry you.' : 'Snatch what the guards keep, and run back to Philinna.'}`,
  hephaestus: () => 'Philinna says: ask the giant. His Watch is in the east. Rest first, at the altar above it.',   // whoever falls to the giant wakes there, and not at the other end of the island
  giant: () => 'Four gods, and none says why. Now ask the giant. He came the winter your mother left.',
};
// Under an altar's name the first time he rests there, in place of FIRST_REST: the god is heard (sound.js, god), and that is all he says. The face in the bay turns as well, and nobody says a word about that.
export const ANSWERS = {
  'a-cross': 'Its fire rises for you. A lyre answers, and nobody is there',
  'a-bay': 'Its fire rises for you. A wave answers, from out in the bay',
  'a-temple': 'Its fire rises for you. Thunder answers, and there is no storm',
  'a-watch': 'Its fire rises for you. An anvil answers, deep under the hill',
};
// What he knows so far, on the pause page: [name, line], in this order, each as soon as it is true (question.js, signs). Every one of them the giant answers in the end. heard: whose answers he has heard, in the order he heard them.
export const HEARD = { 'a-cross': 'a lyre', 'a-bay': 'a wave', 'a-temple': 'thunder', 'a-watch': 'an anvil' };
export const KNOWN = 'What you know so far', SIGNS = {
  fires: () => ['The fires', 'They rise when you kneel, and for no one else.'],
  mother: () => ['Your mother', 'She knew why. She never told Philinna.'],
  gods: ({ heard }) => { const all = heard.length > 1 ? heard.slice(0, -1).join(', ') + ' and ' + heard.at(-1) : heard[0]; return ['The gods', all[0].toUpperCase() + all.slice(1) + ` answered you. ${heard.length > 2 ? 'None of them' : heard.length > 1 ? 'Neither' : 'It never'} said why.`]; },
  sandals: () => ['The sandals', 'They lay in the theatre, and fit as if made for you.'],
  bolt: () => ['Lightning', 'It comes when you call it.'],
  looked: () => ['The giant', 'He never looks at anybody. He stopped, and bent down to you.'],
  woke: () => ['Your falls', 'You fell to the giant, and woke beside a fire.'],
  stone: () => ['The great stone', 'Something red is caught beneath it. It is the red of your own cloak.'],
  sail: () => ['The sail', 'Most springs it sits out past the bay for a day. The giant lets it be.'],
};

// Shown once if the giant falls with the hero far from him, until he comes close.
export const GO_TO_HIM = 'The giant is dying. Go to him.';

// Talos, dying, on his knees before him: one line at a time in the talk box, under the name GIANT.
export const WORDS = [
  'Your hand. It bleeds gold, as I do.',
  'Gold is the blood of gods. So the fires rise for you. You are Nikandre\'s son, and a god\'s.',
  'She went to my maker for a guard no ship could pass, until you could break it.',
  'While I stood, your blood ran red as any man\'s. No one could tell what you are.',
  'Her price: she could not land. Every spring her sail came as close as I allowed.',
  'The sea is open now. For her, and for whatever she hid you from.',
];

// In place of the fourth of them to whom he stopped for on the road (rounds.js; own.learned, 'looked'): why he did. The lamp lay in her red cloth, and the boy wears the same red.
export const LOOKED = 'While I stood, your blood ran red as any man\'s. I stopped for the red cloth you wear.';

// His own number, which the giant says as his fourth line where the hero has drawn the nail himself (telling.js): how often he fell to him.
// undefined: a journey from before anybody counted. "She" is Nikandre, known by then, and that is why he always wakes beside an altar's fire.
const SMALL = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
export const spelled = n => n < 20 ? SMALL[n] : TENS[(n - n % 10) / 10] + (n % 10 ? '-' + SMALL[n % 10] : '');
export function numberLine(n) {
  if (n === undefined) return 'Whoever fell to me, I was to lay by a fire. She made me swear to that.';
  if (n === 0) return 'You never fell to me. If you had, I was to lay you by a fire. She made me swear it.';
  if (n === 1) return 'Once you fell to me, and I laid you by a fire. She had made me swear to that.';
  if (n === 2) return 'Twice you fell to me. Twice I laid you by a fire. She had made me swear to that.';
  if (n > 99) return 'A hundred times and more you fell to me. Each time I laid you by a fire, as I swore.';
  const word = spelled(n); return word[0].toUpperCase() + word.slice(1) + ' times you fell to me. Each time I laid you by a fire. She made me swear it.';
}

// What is asked of him while the giant kneels: the nail first, then his face. hands: 'trackpad', 'mouse' or 'pad'. late: a press from before is still down.
export const ASKS = {
  go: () => 'The giant is spent. Go to the golden nail in his heel.',
  take: hands => `Hold <kbd>${hands === 'pad' ? 'Y' : 'E'}</kbd>: pull out the golden nail`,
  late: hands => hands === 'pad' ? 'Let go, then hold <kbd>Y</kbd>' : hands === 'mouse' ? 'Let go, then press and hold' : 'Lift your finger, then press and hold',
  hold: hands => hands === 'pad' ? 'Keep <kbd>Y</kbd> held to pull' : 'Keep it pressed to pull, or tap again and again',
  face: () => 'He wants to speak. Go round to his face.',
};
// Said once to whoever comes back to him later, from farther off.
export const STILL_THERE = 'Talos kneels at the Watch. The nail is still in his heel.';
export const STILL_WAITS = 'Talos kneels at the Watch. He wants to speak to you.';   // the nail is out, his words not yet heard

// After the words and the giant's fall, with play already back in his hands: the two cards, then the last one under END.
export const CLOSING = [
  'For the first time since Kestor was four, a ship can land on this island.',
  'Kestor knows now why the fires rise for him. Which god is his father, no one has said.',
];
export const END = 'End of chapter one';

// The great stone by the road (heave.js): what is asked of him there, what it answers, and what lay under it. hands as in ASKS.
export const STONE_WORDS = {
  lift: hands => `Hold <kbd>${hands === 'pad' ? 'Y' : 'E'}</kbd>: lift the stone`,
  keep: hands => hands === 'pad' ? 'Keep <kbd>Y</kbd> held to lift' : 'Keep it pressed to lift, or tap again and again',
  first: ['The stone does not stir', 'It never has. Something red is caught beneath it'], again: 'It does not stir. No man could lift this.', kneels: 'It does not stir. Talos still kneels at the Watch.', red: 'It does not stir. Your blood runs red, and your strength sleeps.',
  moved: 'It moved.', over: ['The stone goes over', 'In the hollow lies something wrapped in red'],
  lamp: ['Your mother\'s lamp', 'It burned by your bed until you were four. It is dry, and it burns'],
  take: 'Take what lies there', row: ['Your mother\'s lamp', 'It burned by your bed until you were four. Dry for fifteen years, it lit in your hand.'], place: 'The great stone', near: 'near the great stone',
};
// The giant on his rounds (rounds.js): said once a journey, at the first blow that rings on him there and before his empty Watch. Of his look nobody says anything: the village does, later (village.js). wakes: where he fights, once the third blow has rung on his bronze and not on the nail, or when the hero comes back after he fell to him.
export const GIANT_WORDS = {
  struck: 'Not a scratch on him. He fights only at his Watch, across the island.',
  away: ['His Watch is empty', 'He is on his rounds, and he comes home'], wakes: 'The golden nail in his heel is his weak spot',
};
// His body once the giant is dead and heard out (rules.js, GROWN): each said once, and its part on the pause page.
export const BODY_WORDS = {
  mends: 'Your wounds close by themselves now. Deep ones still need the flask, or a rest.', falls: 'A long fall, and it hardly hurt. Not only your blood has changed.',
  heading: 'Your blood', row: ['It runs gold', 'Small wounds close by themselves. Long falls hurt less.'],
};

// The last card's line. It names only what is still there to do, four things at most: stone, the great stone stands or its lamp still lies in the hollow; home, somebody in the village has yet to answer the giant's fall (village.js, FELLED), as it
// is when the card first shows; next, chapter two begins at the next altar (chapter.js); hill, the hollow hill dug in this look with its king alive; grove, a lair here with the serpent alive; altars, an altar still unlit.
export function endLine({ stone = false, home = true, hill = false, grove = false, altars = false, next = false } = {}) {
  const left = [stone && 'the great stone', home && 'the Five Roofs', hill && 'the hollow hill', grove && 'the Silver Grove', altars && 'every altar'].filter(Boolean).slice(0, next ? 3 : 4); if (next) return 'Rest at an altar.' + (left.length ? ' Still waiting: ' + left.join(', ') + '.' : '');
  return 'The island is yours' + (left.length ? ': ' + left.join(', ') : '') + '.';
}
