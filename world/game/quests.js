// The three people of the village and the little each of them asks, as rules: who stands where and looks at whom, which lines a talk holds and in what order,
// the three tasks from the asking to the thanks, the net lying on the beach. No graphics and no chance in this file: the same inputs give the same talk.
// The words, places and numbers are in village.js; rules.js makes this with createWorld and calls it every tick. The plan of this step: people/plan.md, sections 3 to 6.
import { Math } from './exact.js';
import { STEP } from './sim.js';
import { ALTARS, place } from './places.js';
import { VILLAGE, PEOPLE, BARKS, LINES, FELLED, LAMP, NEWS, MOUND_LINE, SENDS, TASKS } from './village.js';
import { seeks, sends } from './question.js';
import { VILLAGE_TWO } from './story2.js';

// near: E works this close (and less than high apart). away: further than this ends a talk. heed: within this a person looks at him. wait: a press this soon after a line
// begins is not heard, so a double tap skips nothing (also after a talk ends). turn: how fast the speaker's body turns to him (rad/s); back: seconds to turn back. head: his head.
export const TALK = { near: 2.6, high: 1.5, away: 4.5, heed: 6, wait: .35, turn: 3, back: 1.5, head: 1.62 };
// How long each gesture lasts; then the person goes back to the work in their hands.
export const GESTURES = { greet: .9, point: 1.6, give: 1.4, nod: .6, shrug: .8 };
export const STATES = ['unasked', 'asked', 'done', 'thanked'];
const WORK = { keeper: 'staff', fisher: 'mend', herd: 'crook' };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), bend = a => Math.atan2(Math.sin(a), Math.cos(a)), soft = x => { x = clamp(x); return x * x * (3 - 2 * x); };

// The tasks and talks of a journey, made whole: every task and person there, unknown ids dropped, bad values back to the start. A save of version 1 has neither,
// and so begins with every task unasked and nothing said. fell: they have answered the giant's fall, lamp: his mother's lamp, told: which news, why: Philinna has sent him to the giant, two: which talks of the second chapter; kept only when there, so a journey without them prints as it always did.
export function cleanQuests(own) {
  const plain = o => o && typeof o === 'object' && !Array.isArray(o), q = plain(own.quests) ? own.quests : {}, t = plain(own.talked) ? own.talked : {}, count = v => Number.isInteger(v) && v >= 0 && v < 1e6 ? v : 0;
  own.quests = Object.fromEntries(TASKS.map(k => { const o = plain(q[k.id]) ? q[k.id] : {}, state = STATES.includes(o.state) ? o.state : 'unasked'; return [k.id, { state, early: o.early === true && (state === 'done' || state === 'thanked') }]; }));
  own.talked = Object.fromEntries(PEOPLE.map(p => { const o = plain(t[p.id]) ? t[p.id] : {}, told = Array.isArray(o.told) ? [...new Set(o.told)].filter(id => typeof id === 'string' && Object.hasOwn(NEWS[p.id], id)) : [], two = own.story?.includes?.('boy') && Array.isArray(o.two) ? [...new Set(o.two)].filter(id => typeof id === 'string' && Object.hasOwn(VILLAGE_TWO, id)) : []; return [p.id, { island: count(o.island), after: count(o.after), ...(o.fell === true ? { fell: true } : {}), ...(o.lamp === true ? { lamp: true } : {}), ...(p.id === 'keeper' && o.why === true ? { why: true } : {}), ...(told.length ? { told } : {}), ...(two.length ? { two } : {}) }]; }));
  return own;
}

// w: the world (rules.js), own: its journey, hero, land, say: its events, camps: every camp of the island (for the places a line points at). two(): the second chapter's rules are on.
export function createQuests({ w, own, hero, land, say, camps, two = () => false }) {
  cleanQuests(own);
  // Kleos lost before the rubble by the crag road was laid (village.js, 21 Dec) lie on it, not under it: the rules give them back only at his own height.
  if (own.lost) { const y = land.height(own.lost.x, own.lost.z); if (own.lost.y < y) own.lost.y = y; }
  const spot = id => { const p = land.tomb && id === land.tomb.place.id ? land.tomb.place : place(id) || ALTARS.find(a => a.id === id) || camps.find(c => c.id === id); return p ? { x: p.x, z: p.z } : null; };
  const taskOf = who => TASKS.find(t => t.giver === who), personOf = id => w.people.find(p => p.id === id);
  // The fire burns with flame from hour 18 to hour 6 (fire 1) and smokes by day (fire .25, embers and a thin column); half an hour before 18 and after 6 it grows and sinks.
  w.village = { id: VILLAGE.id, name: VILLAGE.name, x: VILLAGE.x, z: VILLAGE.z, y: VILLAGE.y, fire: .25, smoke: 1 };
  w.people = PEOPLE.map(p => ({ id: p.id, name: p.name, x: p.x, y: land.height(p.x, p.z), z: p.z, face: p.face, turn: p.face, state: 'idle', startled: null, bark: null, nextBark: 0, voice: 0, look: null, gesture: 'none', toward: null, since: 0, work: WORK[p.id] || 'staff', line: null, back: null }));
  w.talk = null; w.items = []; w.quests = TASKS.map(t => ({ id: t.id, giver: t.giver, kind: t.kind, place: t.place, state: 'unasked', early: false, list: t.list, back: t.back, x: null, z: null }));
  let opening = null, turn = null, hadTalk = false;
  let lines = null, ended = -1e9;   // the lines of the talk that runs; the tick the last talk ended

  /* ---------- which lines a talk holds ---------- */
  // unasked: greet, the next island line not yet said, ask (the task is given with the last ask line). asked: the reminder, then the next island line.
  // done: early (if done before the asking), then thanks (the reward comes with it). thanked: the next after line in turn, then the next island line.
  // The first talk after the giant's words is about his fall alone, the first one with the lamp about that, but the thanks still come with it.
  // Once three gods have kept silent Philinna sends him to the giant (question.js): said once, alone, or after her thanks if they are still due.
  // News comes one piece a talk, last, and the island line waits for the next one.
  // In the second chapter each has something more to say, once each and alone, but for the thanks (story2.js, VILLAGE_TWO); from the red sail on nobody speaks of the giant's death any more, and older lines that are no longer true make room.
  const beat = id => two() && !!own.story?.includes(id), SAID = [
    ['stands', () => beat('shore')], ['sail', () => beat('sail') && !beat('beach')], ['beach', () => beat('beach')], ['knelt', () => beat('boy') && (own.knelt?.length ?? 0) >= 4], ['night', () => beat('boy') && !!own.learned?.includes('goodnight')], ['gone', () => beat('gone')],
  ];
  function linesFor(who) {
    const L = LINES[who], task = taskOf(who), q = own.quests[task.id], k = own.talked[who], out = [], add = (part, list, more = () => ({})) => list.forEach((l, i) => out.push({ part, ...l, ...more(i, list) }));
    const island = () => { if (k.island < L.island.length - (who === 'keeper' && (beat('stands') || beat('lies')) ? 1 : 0)) out.push({ part: 'island', ...(land.tomb && who === 'herd' && !k.island ? MOUND_LINE : L.island[k.island]) }); };
    const alive = !own.slain?.includes('talos'), heard = !alive && own.story?.includes('words'), tried = !!land.stone && own.stone === 'tried', looked = alive && own.learned?.includes('looked'), walks = alive && w.foes.some(f => f.kind === 'talos' && f.round) && (!looked || who === 'herd') && (q.state !== 'unasked' || who === 'keeper');
    const news = (heard ? [tried && (!beat('stands') || beat('gone')) && 'again'] : [looked && 'look', tried && 'stone', looked && 'later', walks && 'walk']).find(id => id && NEWS[who][id] && !k.told?.includes(id)), more = () => { if (news) out.push({ part: 'news', ...NEWS[who][news], news }); else island(); };
    const away = personOf(who)?.away, next = SAID.find(([id, due]) => VILLAGE_TWO[id][who] && !k.two?.includes(id) && due())?.[0]; if (away && q.state !== 'done') { add('two', VILLAGE_TWO.away[who] ?? []); return out; }   // by the red ship he has his thanks to give, or one thing to say
    if (!away && !k.fell && heard && !beat('sail')) add('fell', FELLED[who], (i, all) => ({ told: i === all.length - 1 })); else if (!away && next) add('two', VILLAGE_TWO[next][who], (i, all) => i === all.length - 1 ? { two: next } : {});
    if (!away && !k.lamp && own.stone === 'lamp' && out[0]?.part !== 'two') add('lamp', beat('sail') && VILLAGE_TWO.lamp[who] ? [...VILLAGE_TWO.lamp[who], ...LAMP[who].slice(1)] : LAMP[who], (i, all) => ({ lamp: i === all.length - 1 })); if (out.length && q.state !== 'done') return out;
    if (q.state === 'unasked') { add('greet', L.greet); if (!news) island(); add('ask', L.ask, (i, all) => ({ give: i === all.length - 1 })); if (news) more(); }
    else if (q.state === 'asked') { add('open', L.open); more(); }
    else if (q.state === 'done') { if (q.early) add('early', L.early); add('thanks', who === 'herd' && two() && ['road 0', 'road 1'].every(n => own.freed?.includes(n)) ? VILLAGE_TWO.free.herd : L.thanks.filter(l => !l.seeks || seeks(own)), (i, all) => ({ pay: i === all.length - 1 })); if (who === 'keeper' && sends(own)) add('why', SENDS, (i, all) => i === all.length - 1 ? { why: true } : {}); }
    else if (who === 'keeper' && sends(own)) add('why', SENDS, (i, all) => i === all.length - 1 ? { why: true } : {});
    else { const after = L.after.filter((_, i) => !(who === 'fisher' && i === 1 && beat('beach')) && !(who === 'keeper' && i === 2 && beat('boy'))); if (after.length) out.push({ part: 'after', ...after[k.after % after.length] }); more(); }
    return out;
  }
  function show(who, i) {
    const l = lines[i], p = personOf(who), task = taskOf(who), q = own.quests[task.id], k = own.talked[who];
    w.talk = { who, part: l.part, text: l.text, gesture: l.gesture, n: i + 1, of: lines.length, since: 0 }; p.line = l.text; p.state = 'talk'; p.back = null;
    p.gesture = l.gesture || 'none'; p.since = 0; p.toward = l.gesture === 'point' ? spot(l.toward) : l.gesture === 'give' ? { x: hero.x, z: hero.z } : null;
    p.startled = p.bark = null;
    // use() faces the interaction immediately. Start from his heading before use.
    const from = opening?.tick === w.tick ? opening.face : hero.face;
    turn = { from, angle: bend(Math.atan2(p.x - hero.x, p.z - hero.z) - from) };
    hero.face = from;
    if (l.part === 'island') k.island++; if (l.part === 'after') k.after++; if (l.told) k.fell = true; if (l.lamp) k.lamp = true; if (l.why) k.why = true; if (l.two) (k.two ??= []).push(l.two); if (l.news) (k.told ??= []).push(l.news);
    say('talk', { who, part: l.part, text: l.text, gesture: p.gesture, last: i === lines.length - 1 });
    if (l.give && q.state === 'unasked') { q.state = 'asked'; say('asked', { id: task.id, giver: who, list: task.list }); }
    if (l.pay && q.state === 'done') { q.state = 'thanked'; own.kleos += task.kleos; say('thanked', { id: task.id, giver: who, kleos: task.kleos }); }
  }
  function end(why) {
    const t = w.talk; if (!t) return; const p = personOf(t.who); w.talk = null; turn = null; lines = null; ended = w.tick; p.line = null; p.back = { from: p.turn, t: 0 }; say('talk-end', { who: t.who, why });
  }

  /* ---------- the tasks ---------- */
  // Done: the deed itself. Before the asking it counts as well (early), and the next talk begins with that.
  function deed(id, { quiet = false } = {}) {
    const q = own.quests[id], task = TASKS.find(t => t.id === id); if (q.state !== 'unasked' && q.state !== 'asked') return false; const early = q.state === 'unasked'; q.state = 'done'; q.early = early;
    if (!quiet) say('deed', { id, back: task.back, title: task.deed, early }); return true;
  }
  // Keeps w.items, w.quests and the rings in step with the journey. A ring stands where the task sends him while it is asked, by its giver once the deed is done,
  // and goes with the thanks. A deed done before anybody asked is on no list and has no ring (nobody asked yet), except a thing he carries: the net in his arms is
  // Leukon's, and the map shows where Leukon is.
  function sync() {
    const net = TASKS.find(t => t.item), held = own.quests[net.id].state; if (held === 'unasked' || held === 'asked') { if (!w.items.length) { const it = net.item; w.items.push({ id: it.id, name: it.name, x: it.x, y: land.height(it.x, it.z), z: it.z, turn: it.turn }); } } else w.items.length = 0;
    for (const o of w.quests) {
      const q = own.quests[o.id], task = TASKS.find(t => t.id === o.id), p = PEOPLE.find(p => p.id === task.giver), away = personOf(task.giver)?.away, giver = !away ? p : away === 'beside' ? personOf(task.giver) : null; o.state = q.state; o.early = q.early;   // giver: out in his boat nobody finds him
      const at = q.state === 'asked' ? (task.item ? { x: task.item.x, z: task.item.z } : spot(task.place)) : q.state === 'done' && giver && (!q.early || task.item) ? { x: giver.x, z: giver.z } : null; o.x = at?.x ?? null; o.z = at?.z ?? null;
    }
  }

  /* ---------- each tick ---------- */
  const api = {
    // E before a person (rules.js use()). In danger: no talk. Within .35 s of the end of the last talk: not heard.
    talk(id) {
      if (w.talk) return false; if (w.danger > 0) { say('talk-not-now'); return false; } if ((w.tick - ended) * STEP < TALK.wait - 1e-9 || !personOf(id)) return false;
      lines = linesFor(id); if (!lines.length) { lines = null; return false; } show(id, 0); return true;
    },
    // E on the net. It goes into his arms and stays there through falls, rests and reloads, until Leukon has it back.
    take(id) {
      const task = TASKS.find(t => t.item?.id === id); if (!task || !w.items.some(i => i.id === id)) return false; const it = task.item;
      deed(task.id, { quiet: true }); sync(); say('taken', { id, name: it.name, text: it.text, task: task.id, early: own.quests[task.id].early }); return true;
    },
    // A rest at an altar (before the land wakes again): the honey cake is laid if that altar is the one it is for.
    rested(id) { const task = TASKS.find(t => t.done.rest === id); if (task && own.quests[task.id].state === 'asked') deed(task.id); },
    // A foe was slain, or let go (crew.js): a task whose camp now has nobody left standing is done, and stays done when the camp fills again.
    slain(f) { for (const task of TASKS) if (task.done.camp && f.camp === task.done.camp && !w.foes.some(o => o.camp === f.camp && o.mode !== 'dead' && !o.freed)) deed(task.id); },
    // Whether E would be heard now: a line has shown .35 s, or the last talk ended that long ago.
    heard: () => w.talk ? w.talk.since >= TALK.wait - 1e-9 : (w.tick - ended) * STEP >= TALK.wait - 1e-9,
    // Whether E at this altar lays the cake.
    lays: id => TASKS.some(t => t.done.rest === id && own.quests[t.id].state === 'asked'),
    // Before he moves: E goes to the talk that runs (the next line, or the end after the last), and any act of the fight ends it. Answers the input the rest of the tick sees.
    before(input) {
      const t = w.talk; hadTalk = !!t;
      opening = !t && input.use ? { tick: w.tick, face: hero.face } : null;
      if (!t) return input;
      if (input.attack || input.heavy || input.dodge || input.jump || input.call || input.drink) { end('act'); return input; }   // the bolt and a drink as well
      // One small walking step towards the speaker on a substantial turn. Normal travel
      // handles walls and slopes. Never supply movement over the player's own.
      if (t.n === 1 && turn && Math.abs(turn.angle) > .35 && t.since < .16 && !input.x && !input.z && !hero.air && !hero.lock) {
        const p = personOf(t.who), a = turn.from + turn.angle;
        if (Math.hypot(hero.x - p.x, hero.z - p.z) > 1.25)
          return { ...input, use: false, sprint: false, walk: true, x: .3 * Math.sin(a), z: .3 * Math.cos(a) };
      }
      if (!input.use) return input;
      if (t.since >= TALK.wait - 1e-9) { const i = t.n; if (i >= lines.length) end('done'); else show(t.who, i); }
      return { ...input, use: false };
    },
    // After he moved and the foes did: a talk ends when he is hurt, in danger or walks off; the people turn, look and gesture; the fire follows the hour.
    after(events) {
      const t = w.talk; if (t) {
        const p = personOf(t.who), d = Math.hypot(hero.x - p.x, hero.z - p.z);
        if (events.some(e => e.type === 'hurt' || e.type === 'fallen')) end('hurt'); else if (w.danger > 0) end('danger'); else if (d > TALK.away) end('away'); else {
          t.since += STEP;
          if (turn) {
            // On subsequent lines catch the speaker quickly, then settle without a step.
            const u = clamp(t.since / .3);
            hero.face = turn.from + turn.angle * soft(t.n === 1 ? u : 1 - Math.pow(1 - u, 5));
            if (t.since >= .3 - 1e-9) turn = null;
          }
        }
      }
      const alarm = !hadTalk && !t && hero.hp > 0 && events.some(e =>
        e.type === 'swing' || e.type === 'landed' || (e.type === 'dodge' && e.roll));
      for (const p of w.people) {
        const d = Math.hypot(hero.x - p.x, hero.z - p.z), talking = w.talk?.who === p.id; p.state = talking ? 'talk' : d < TALK.heed && hero.hp > 0 && Math.abs(hero.y - p.y) < 3 ? 'heed' : 'idle';
        if (p.startled !== null && (p.startled += STEP) >= 2.5 - 1e-9) p.startled = null;
        if (p.bark && (p.bark.since += STEP) >= 2.5 - 1e-9) p.bark = null;
        if (alarm && Math.hypot(d, hero.y - p.y) <= 2.2 &&
            !w.foes.some(f => f.aware && f.mode !== 'dead' && f.mode !== 'asleep' && Math.hypot(f.x - p.x, f.z - p.z) <= 30)) {
          p.startled = 0;
          if (w.tick >= p.nextBark) {
            const text = BARKS[p.id][p.voice]; p.voice ^= 1; p.nextBark = w.tick + Math.round(15 / STEP);
            p.bark = { text, since: 0 }; say('bark', { id: p.id, text });
          }
        }
        if (p.startled !== null) p.state = 'startled';
        const tells = p.id === 'keeper' && w.tells, other = tells && tells.id === 'fire' ? w.guests?.[0] : null; if (tells) { p.state = 'talk'; p.back = null; p.tells = true; } else if (p.tells) { delete p.tells; p.back = { from: p.turn, t: 0 }; }   // by the fire she talks to her guest (shore.js)
        p.look = p.state === 'idle' ? null : other ? { x: other.x, y: other.y + TALK.head, z: other.z } : { x: hero.x, y: hero.y + TALK.head, z: hero.z };
        if (talking || tells) { const to = Math.atan2(p.look.x - p.x, p.look.z - p.z); p.turn += clamp(bend(to - p.turn), -TALK.turn * STEP, TALK.turn * STEP); }
        else if (p.back) { p.back.t += STEP; const k = soft(p.back.t / TALK.back); p.turn = p.back.from + bend(p.face - p.back.from) * k; if (p.back.t >= TALK.back) { p.turn = p.face; p.back = null; } }
        p.since += STEP; if (p.gesture !== 'none' && p.since >= GESTURES[p.gesture]) { p.gesture = 'none'; p.toward = null; p.since = 0; }
      }
      const h = own.hour, night = h >= 18 || h < 6 ? 1 : h >= 17.5 ? (h - 17.5) / .5 : h < 6.5 ? 1 - (h - 6) / .5 : 0; w.village.fire = +(.25 + .75 * soft(night)).toFixed(3); w.village.smoke = +(1 - .6 * soft(night)).toFixed(3);
      sync();
    },
    // For tests and the page's hooks: a task's state set by hand (done for the net: he carries it).
    set(id, state, early = false) { const q = own.quests[id]; if (!q || !STATES.includes(state)) return false; q.state = state; q.early = !!early && (state === 'done' || state === 'thanked'); if (w.talk) end('act'); sync(); return true; },
    end, linesFor, sync,
  };
  sync(); return api;
}
