// The main thread of chapter one (the person, 25 Dec): one question, why the altar fires rise for Kestor alone. Philinna starts it, each god answers him and does not say why, she sends him to the giant, and the giant's last words are the answer.
// After Hermes comes his gift, in the theatre: the kleos he wins there and the second leap in the air carry him up to Zeus (25 Dec: whoever went on at once came to the temple as weak as he had set out, and fell there again and again).
// It is a thread and no gate: he may go anywhere, in any order, and it always names the first thing that is still open. Everything is read off the journey; the only thing it adds to a save is that she has sent him (own.talked.keeper.why, quests.js).
// No graphics and no chance in this file. The words are in story.js and village.js, the plan in docs/briefs/main-quest.md.
import { Math } from './exact.js';
import { ALTARS, place } from './places.js';
import { PEOPLE } from './village.js';
import { CHAPTER_ONE, HEARD, NEXT, QUESTION, SIGNS, STILL_THERE, STILL_WAITS } from './story.js';

const GODS = ['a-cross', 'a-bay', 'a-temple'], LAST = 'a-watch';   // whom she sends him to; the fourth altar stands above the giant's Watch
export const STEPS = ['kneel', 'ask', 'hermes', 'sandals', 'poseidon', 'zeus', 'tell', 'hephaestus', 'giant', 'nail', 'face'];
export const SANDALS = { x: 76.4, z: 96.8 };   // where they lie (GIFT_PLACES in rules.js, which cannot be read here: it reads this file while it loads)
const WHERE = { kneel: 'a-lookout', ask: 'keeper', hermes: 'a-cross', sandals: SANDALS, poseidon: 'a-bay', zeus: 'a-temple', tell: 'keeper', hephaestus: LAST, giant: 'watch' }, spots = new Map();
const where = id => { if (id === SANDALS) return id; if (!spots.has(id)) { const p = PEOPLE.find(p => p.id === id) ?? ALTARS.find(a => a.id === id) ?? place(id); spots.set(id, { x: p.x, z: p.z }); } return spots.get(id); };

// open: the giant still stands, and nobody has told him why. seeks: one of the three is still to be asked. sends: all three have kept silent, and Philinna has something to say about that (quests.js, linesFor).
const open = own => !own.slain.includes('talos'), laid = own => own.quests.offering.state === 'done' || own.quests.offering.state === 'thanked';
export const seeks = own => open(own) && GODS.some(id => !own.lit.includes(id));
export const sends = own => open(own) && !seeks(own) && laid(own) && !own.talked.keeper.why;

// Where the thread stands, or null once the giant has answered. nail, face: he kneels at his Watch (story.js, ASKS, says what to do there).
export function stepOf(own) {
  if (!open(own)) return own.felled && !own.story.includes('words') ? own.felled.nail < 1 ? 'nail' : 'face' : null;
  if (own.quests.offering.state === 'unasked') return own.lit.length ? 'ask' : 'kneel';
  if (!laid(own) || !own.lit.includes('a-cross')) return 'hermes';
  if (!own.gifts.includes('sandals') && !own.lit.includes('a-bay') && !own.lit.includes('a-temple')) return 'sandals';   // whoever has gone on without them is not sent back
  return !own.lit.includes('a-bay') ? 'poseidon' : !own.lit.includes('a-temple') ? 'zeus' : !own.talked.keeper.why ? 'tell' : own.lit.includes(LAST) ? 'giant' : 'hephaestus';
}

// What he knows so far, in the order of story.js.
export function signs(own) {
  const heard = own.lit.filter(id => HEARD[id]).map(id => HEARD[id]), known = {
    fires: own.lit.length > 0, mother: own.quests.offering.state !== 'unasked', gods: heard.length > 0, sandals: own.gifts.includes('sandals'), bolt: own.gifts.includes('bolt'), looked: !!own.learned?.includes('looked'),
    woke: own.beaten > 0, stone: own.stone === 'tried', sail: own.talked.fisher.after > 1,
  };
  return Object.keys(SIGNS).filter(id => known[id]).map(id => SIGNS[id]({ heard }));
}

// act: what the page does for it. foot(text, seconds): the line at the foot of the picture; free(): it is free, and nobody fights or talks; later(title, text, more): a banner after the one that stands; chime(): two low notes; save().
// enabled: this page tells the story. quiet: it only answers when it is asked, and says nothing by itself (an address that sets up a scene).
export function createQuestion(w, act = {}, { enabled = true, quiet = false } = {}) {
  const { own } = w; let said = null, wait = .8, title = false, fresh = true;   // fresh: the next line is the first of this visit, and comes without a sound
  const text = id => id === 'nail' ? STILL_THERE : id === 'face' ? STILL_WAITS : NEXT[id]({ gods: own.lit.filter(a => HEARD[a]).length, bolt: own.gifts.includes('bolt'), sandals: own.gifts.includes('sandals') }), spot = id => WHERE[id] ? where(WHERE[id]) : own.felled, news = id => id === 'tell' && own.gifts.includes('bolt') ? 'smoke' : id;   // smoke: with the lightning in his hand he hears once more that he is to go back, and how
  const self = {
    get on() { return enabled && !quiet; }, get id() { return enabled ? stepOf(own) : null; },
    // Where it leads him now, for the flame in the picture (way.js: how he gets there).
    get place() { const id = self.id; return id ? spot(id) : null; },
    // What comes next, in one line, and where: for the map and the pause page, as in chapter two (chapter.js, now). of: the question it belongs to; signs: what he knows so far.
    now() { const id = self.id; return id && { id, text: text(id), place: { x: spot(id).x, z: spot(id).z }, of: QUESTION, signs: signs(own) }; },
    // Once in every tick of his play: a new step is said once, as soon as the line at the foot is free. Beside the giant on his knee others say what to do (world.js).
    step(dt) {
      const id = self.on ? self.id : null; if (!id || news(id) === said || id === 'nail' || id === 'face') return;
      if (!(act.free?.() ?? true)) { wait = Math.max(wait, .8); return; } if ((wait -= dt) > 0) return;
      said = news(id); wait = 0; act.foot?.(id === 'ask' ? `${QUESTION} ${text(id)}` : text(id), 8); if (!fresh) act.chime?.(); fresh = false;
    },
    // What the rules report. What Philinna asks of him she has said herself: then the chapter gets its name instead.
    hear(e) {
      if (e.type === 'asked' && e.id === 'offering') { said = 'hermes'; title = true; }
      if (e.type === 'talk-end' && title) { title = false; if (self.on) act.later?.(...CHAPTER_ONE, { seconds: 4.5 }); }
      if (e.type === 'talk' && e.part === 'why' && e.last) act.save?.();
    },
    // Whoever opens a journey again hears once more where he was.
    resume() { said = null; wait = 2.5; fresh = true; },
    // For the addresses and the tests (?why=STEP): the journey made up as if the thread had come that far, kneel to giant. false: no such step, or the giant has fallen.
    set(id) {
      const n = STEPS.indexOf(id), past = step => n > STEPS.indexOf(step); if (n < 0 || past('giant') || !open(own)) return false;
      own.lit.splice(0, own.lit.length, ...Object.entries({ kneel: 'a-lookout', hermes: 'a-cross', poseidon: 'a-bay', zeus: 'a-temple', hephaestus: LAST }).filter(([step]) => past(step)).map(([, altar]) => altar)); own.altar = own.lit.at(-1) ?? null;
      own.gifts = own.gifts.filter(g => g !== 'sandals'); if (past('sandals')) { own.gifts.push('sandals'); w.gifts = w.gifts.filter(g => g.id !== 'sandals'); }   // what he holds does not lie on the island as well
      w.quest.set('offering', n < 2 ? 'unasked' : n === 2 ? 'asked' : 'thanked'); if (past('tell')) own.talked.keeper.why = true; else delete own.talked.keeper.why; said = null; return true;
    },
    read: () => ({ step: self.id, said, on: self.on, now: self.now() }),
  };
  return self;
}
