// Runs Trickproof's own Python files beside the page, so that the page never stands still.
import { loadPyodide } from 'https://cdn.jsdelivr.net/pyodide/v314.0.5/full/pyodide.mjs';

const FILES = ['trickproof/__init__.py', 'trickproof/world.py', 'trickproof/mend.py', 'trickproof/literals.py', 'trickproof/room.py',
  ...['act', 'seek', 'lab', 'search', 'proof', 'say'].map(name => `trickproof/answers/${name}.py`), 'web/glue.py'];

const ready = (async () => {
  const [python, texts] = await Promise.all([loadPyodide(), Promise.all(FILES.map(async file => {
    const got = await fetch(new URL('../' + file, self.location));
    if (!got.ok) throw new Error(`${file} is missing (${got.status})`);
    return got.text();
  }))]);
  const write = (file, text) => {
    python.FS.mkdirTree('/home/trickproof/' + file.slice(0, file.lastIndexOf('/')));
    python.FS.writeFile('/home/trickproof/' + file, text);
  };
  FILES.forEach((file, n) => write(file, texts[n]));
  write('trickproof/answers/__init__.py', '');   // the real one also brings in the agent, which isn't needed here
  python.runPython('import sys; sys.path[:0] = ["/home/trickproof", "/home/trickproof/web"]');
  const glue = python.pyimport('glue');
  glue.start(told => self.postMessage({ trying: JSON.parse(told) }));
  self.postMessage({ ready: true });
  return glue;
})();
ready.catch(no => self.postMessage({ broken: String(no.message ?? no) }));

self.onmessage = async ({ data: { id, what, told } }) => {
  try {
    const glue = await ready;
    self.postMessage({ id, done: JSON.parse(glue.asked(what, told)) });
  } catch (no) {
    self.postMessage({ id, done: { trouble: String(no.message ?? no).trim().split('\n').at(-1) } });
  }
};
