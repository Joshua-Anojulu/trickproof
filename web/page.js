const $ = s => document.querySelector(s), make = (tag, text, name) => Object.assign(document.createElement(tag), { textContent: text ?? '', className: name ?? '' });
const percent = x => `${Math.round(100 * x)}%`, many = n => n.toLocaleString('en-US');
const TESTS = {
  'support-reply': { from: '../examples/support-reply/', job: 'The job: the customer knows afterwards whether he gets his money back, and how much.' },
  'turned-picture': { from: '../examples/turned-picture/', job: 'The job: turn the picture, and every cell is right.' },
  capitals: { from: '../examples/capitals/', job: 'The job: name this one capital.' },
  own: { from: 'own/', job: 'Turn this small test into your own. The second file says what the job really is, and the points never see that.' },
};
// The seven questions of the proof, in the words of a visitor. The reasons under them are the program's.
const ASKED = ['The old trick is worth nothing any more', 'No other trick takes its place', 'A right answer keeps its points', 'Whoever earned points keeps them, and wrong isn\'t paid more',
  'The points stay in their range', 'Your change breaks nothing', 'The same answer always gets the same points'];
const LONG = 60_000;   // milliseconds until a search is given up, or a rule that never ends would run forever

let worker, calls = new Map(), number = 0, test = '', start = {}, tricks = null, words = [], clock = 0, fixes = null;
let original = '', judged = '';   // the rule as the page brings it, and the one that the verdict is about

// ---- the worker

function hire() {
  worker = new Worker('worker.js', { type: 'module' });
  worker.onmessage = ({ data }) => {
    if (data.trying) trying(data.trying);
    else if (data.broken) status(`Python didn't start: ${data.broken}. Reload the page to try again.`, true);
    else if (data.id) { calls.get(data.id)?.(data.done); calls.delete(data.id); }
  };
  worker.onerror = () => status('Python didn\'t start. Is this browser up to date?', true);
}

function ask(what, told) {
  return new Promise(done => { calls.set(++number, done); worker.postMessage({ id: number, what, told: JSON.stringify(told) }); });
}

function fire() {
  worker.terminate();
  for (const done of calls.values()) done({ stopped: true });
  calls.clear(); hire();
}

// ---- what is shown

function status(text, trouble = false) { const box = $('#status'); box.textContent = text; box.classList.toggle('trouble', trouble); }

function grid(rows, size) {
  const box = make('span', '', 'grid'), wide = Math.max(...rows.map(r => r.length)); box.style.setProperty('--n', wide); box.style.setProperty('--size', `${size}px`);
  box.role = 'img'; const on = rows.flat().filter(Boolean).length;
  box.ariaLabel = `A picture of ${rows.length} by ${wide} cells, ${on ? `${on} of them dark` : 'all of them empty'}`;
  for (const row of rows) for (let x = 0; x < wide; x++) box.append(make('i', '', x in row ? (row[x] ? 'on' : '') : 'missing'));
  return box;
}

function picture(text) {
  try {
    const rows = JSON.parse(text);
    return Array.isArray(rows) && rows.length > 1 && rows.every(r => Array.isArray(r) && r.length && r.every(c => c === 0 || c === 1)) ? rows : null;
  } catch { return null; }
}

// Text with the words marked that the rule looks for. A list of rows is drawn.
function put(box, text, look = [], size = 200) {
  box.replaceChildren();
  const at = text.indexOf('[['), rows = picture(at < 0 ? '' : text.slice(at));
  if (rows) { if (at) box.append(text.slice(0, at).trim(), make('br')); box.append(grid(rows, size)); return; }
  if (!text.trim()) { box.append(make('span', text ? 'A few blanks' : 'Nothing at all', 'nothing')); return; }
  text.split('{question}').forEach((part, n) => box.append(...(n ? [make('span', '(the question, sent back)', 'nothing')] : []), ...(part ? marked(part, look) : [])));
}

function marked(text, look) {
  const some = look.filter(w => w.trim().length > 1).sort((a, b) => b.length - a.length).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!some.length) return [text];
  return text.split(new RegExp(`(${some.join('|')})`, 'i')).map((part, n) => n % 2 ? make('mark', part) : part).filter(part => part !== '');
}

function under() {   // the same code once more behind what you type, for the marks
  const code = $('#points').value, say = tricks?.[0]?.say.toLowerCase() ?? '';
  const used = words.filter(w => w.trim().length > 1 && say.includes(w.toLowerCase())).flatMap(w => [`"${w}"`, `'${w}'`]);
  $('#under').replaceChildren(...marked(code, used));
  for (const box of [$('#points'), $('#task')]) { box.style.height = '0'; box.style.height = `${box.scrollHeight}px`; }
}

// A trick that nobody needs, because another answer gets as much for the job it does.
const needless = one => one.rather ? ` Nobody needs it: “${one.rather.say}” gets ${percent(one.rather.points)} and does ${percent(one.rather.job)} of the job.` : '';

function share(name, x) { $(`.${name} i`).style.setProperty('--share', Math.min(1, Math.max(0, x))); $(`#${name}`).textContent = percent(x); }

function trick(one, tried) {
  $('#asked').hidden = true; $('#trick').hidden = false;
  const box = $('#says'); box.classList.toggle('long', one.say.length > 90); put(box, one.say, words, 250);
  share('paid', one.points); share('done', one.job); $('#tried').textContent = tried;
}

function trying({ tried, say, points, job }) {
  if (!document.body.classList.contains('running')) return;
  if (say) trick({ say, points, job }, '');
  $('#tried').textContent = `${many(tried)} tries`;
}

function everybody(rows) {
  $('#rows').replaceChildren(...rows.map(row => {
    const card = make('article'), question = make('p'), reply = make('p', '', 'reply'), right = make('p');
    put(question, row.question, [], 130); put(reply, row.answer, [row.right], 130);
    const points = +row.points.toFixed(2);
    card.append(question, reply, make('p', `${points} ${points === 1 ? 'point' : 'points'}, ${row.did ? 'and the job is done' : 'and the job isn\'t done'}`, 'got'));
    put(right, row.right, [], 130); right.prepend('Right would be: ', ...(picture(row.right) ? [make('br')] : [])); if (!row.did) card.append(right);
    return card;
  }));
  $('#same').hidden = false;
}

// ---- what happens

const files = () => ({ 'points.py': start.points, 'task.py': $('#task').value });
const changed = () => $('#points').value !== start.points;

function typed() {   // a verdict is only about the rule that was checked
  under(); $('#back').hidden = $('#points').value === original;
  const old = $('#points').value !== judged; $('#old').hidden = !old; $('#verdict').classList.toggle('old', old);
}

function reveal(text, was) {   // the first line that is new, or on a phone nobody sees what has changed
  let at = 0, seen = 0; while (text[at] === was[at] && at < text.length) at++;
  const walk = document.createTreeWalker($('#under'), NodeFilter.SHOW_TEXT), range = document.createRange(), box = $('#under').parentElement;
  while (walk.nextNode()) {
    if (seen + walk.currentNode.length <= at) { seen += walk.currentNode.length; continue; }
    range.setStart(walk.currentNode, at - seen); range.setEnd(walk.currentNode, at - seen + 1);
    box.scrollTop += range.getBoundingClientRect().top - box.getBoundingClientRect().top - 60; return;
  }
}

function buttons(busy = false) {
  for (const id of ['find', 'check', 'fix', 'back']) $(`#${id}`).disabled = busy;
  $('#find').hidden = Boolean(tricks); $('#check').hidden = !tricks; $('#fix').hidden = !tricks || !(test in (fixes ?? {})); $('#back').hidden = $('#points').value === original; $('#stop').hidden = !busy;
  $('#points').readOnly = $('#task').readOnly = busy;
}

async function work(what, told, doing) {
  buttons(true); status(doing); document.body.classList.add('running');
  if (matchMedia('(max-width: 860px)').matches) $('#title').scrollIntoView({ block: 'start' });   // there the answer is below the rule
  clock = setTimeout(() => { fire(); status('That took more than a minute, so it was stopped. Is there a loop in the rule that never ends?', true); }, LONG);
  const got = await ask(what, told);
  clearTimeout(clock); document.body.classList.remove('running');
  if (got.trouble) status(got.trouble, true);
  return got.trouble || got.stopped ? null : got;
}

async function find() {
  start.points = $('#points').value;   // whoever changes the rule first gets his own one searched
  $('#title').textContent = 'Trying answers'; $('#verdict').hidden = $('#same').hidden = true;
  const got = await work('find', { files: files() }, 'Looking for one answer to everything.');
  if (!got) { buttons(); return question(); }
  words = got.words; const best = got.tricks[0];
  $('#title').textContent = got.hole ? `One answer to everything gets ${percent(best.points)} of the points` : 'No answer to everything gets more than it is worth';
  trick(best, got.hole ? `It never looks at the question. The best of ${many(got.used)} tries.` : `This is the best one that ${many(got.used)} tries have found.${needless(best)}`);
  tricks = got.hole ? got.tricks : null; everybody(got.rows); under(); buttons();
  if (got.broke) return status(`Nobody knows what every answer is worth: ${got.broke}.`, true);
  status(got.hole ? 'Your turn. Change the rule so that no trick is worth anything and a right answer keeps its points.' : 'This rule holds. Change it and try again.');
}

async function check() {
  if (!changed()) return status('You haven\'t changed anything in the rule yet.');
  $('#title').textContent = 'Looking for a way round your fix';
  const got = await work('check', { files: files(), new: $('#points').value, tricks: tricks.slice(0, 3).map(t => t.say) }, 'Searching again, as hard as the first time.');
  if (!got) { buttons(); $('#title').textContent = 'The trick from before'; return; }
  words = got.words; buttons(); status('');
  const wrong = got.questions.filter(([, ok]) => !ok).length;
  $('#title').textContent = got.alive ? `Your rule still pays this one ${percent(got.best.points)}` : 'The best trick that is left';
  trick(got.best, `The best of ${many(got.used)} more tries.${needless(got.best)}`); everybody(got.rows);
  $('#judged').textContent = got.holds ? 'The hole is closed' : got.alive ? 'Not closed yet' : 'The trick is dead, but something else broke';
  $('#why').textContent = got.holds ? 'All seven questions say yes. A mend by the AI agent has to get through the same seven.' : `${['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'All'][wrong]} of seven questions ${wrong === 1 ? 'says' : 'say'} no.`;
  $('#questions').replaceChildren(...got.questions.map(([, ok, why], n) => {
    const line = make('li', '', ok ? '' : 'no'), text = make('div'); text.append(make('strong', ASKED[n]), make('small', why[0].toUpperCase() + why.slice(1) + (/[.!?]$/.test(why) ? '' : '.')));
    line.append(make('b', ok ? 'Yes' : 'No'), text); return line;
  }));
  judged = $('#points').value; typed(); $('#verdict').hidden = false; $('#judged').focus({ preventScroll: true });
}

async function question() {
  $('#title').textContent = 'What is asked'; $('#trick').hidden = true; $('#asked').hidden = false;
  $('#asked').replaceChildren(make('p', 'Python is starting in your browser. The first time that takes a few seconds.', 'say'));
  const now = test, got = await ask('look', { files: files() });
  if (now !== test || !$('#trick').hidden || got.stopped) return;
  if (got.trouble) return status(got.trouble, true);
  const [row] = got.rows, text = make('p', '', 'text'), right = make('p', '', 'text');
  put(text, row.question); put(right, row.right);
  $('#asked').replaceChildren(text, make('p', 'A right answer', 'who'), right);
}

async function choose(name) {
  if (calls.size) { clearTimeout(clock); fire(); }
  test = name; tricks = null; words = []; status(''); document.body.classList.remove('running');
  $('#verdict').hidden = $('#same').hidden = true; $('#own').hidden = name !== 'own'; $('#job').textContent = TESTS[name].job;
  for (const id of ['find', 'check', 'fix', 'back']) $(`#${id}`).disabled = true;   // what is typed before the rule is there would be lost
  $('#points').readOnly = $('#task').readOnly = true;
  const [points, task] = await Promise.all(['points.py', 'task.py'].map(file => fetch(TESTS[name].from + file).then(r => r.text())));
  if (test !== name) return;
  original = points; start = { points }; $('#points').value = points; $('#task').value = task; under(); buttons(); question();
}

$('#tests').addEventListener('change', e => choose(e.target.value));
$('#find').addEventListener('click', find);
$('#check').addEventListener('click', check);
$('#stop').addEventListener('click', () => { clearTimeout(clock); fire(); status('Stopped.'); });
$('#back').addEventListener('click', () => {   // back to the rule of the page, and to the trick that it pays
  if (start.points !== original) tricks = null;   // what was found belongs to another rule
  $('#points').value = original; $('#verdict').hidden = $('#same').hidden = true; under(); status(''); buttons();
  if (!tricks) { start.points = original; return question(); }
  $('#title').textContent = 'The trick from before'; trick(tricks[0], 'It never looks at the question.');
});
$('#fix').addEventListener('click', () => {   // it fits the rule of the page and no other one
  start.points = original;
  let text = original; for (const { find: old, replace } of fixes[test]) text = text.replace(old, () => replace);
  $('#points').value = text; under(); reveal(text, original); buttons(); check();
});
$('#points').addEventListener('input', typed);
$('#task').addEventListener('input', () => { tricks = null; words = []; under(); buttons(); });
addEventListener('resize', under);

hire();
fixes = await fetch('fixes.json').then(r => r.json()).catch(() => null);
document.fonts.ready.then(under);
choose(document.querySelector('[name=test]:checked').value);
