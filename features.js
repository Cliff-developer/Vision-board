// Backup and restore, achieved timeline, weekly review
const WEEK = 6048e5;
document.body.insertAdjacentHTML('beforeend', `
<dialog id="extra" aria-label="Board details"><div id="extraview"></div><div class="row"><button id="extraclose">Close</button></div></dialog>
<input id="importfile" type="file" accept=".json,application/json" hidden>`);
document.querySelector('.panel').insertAdjacentHTML('beforeend',
  '<button id="timeline">Achieved timeline</button><button id="weekly">Weekly review</button><button id="export">Export backup</button><button id="import">Import backup</button>');

const make = (tag, text) => { const n = document.createElement(tag); n.textContent = text || ''; return n; };
function show(...parts) {
  $('extraview').replaceChildren(...parts);
  if (!$('extra').open) $('extra').showModal();
}
$('extraclose').onclick = () => $('extra').close();

// Record when things move
function stamp(g) {
  const now = Date.now();
  (g.steps || []).forEach(s => { if (!s.done) delete s.at; else if (s.at === undefined) s.at = now; });
  if ((g.p || 0) !== (g.lastP || 0)) { g.movedAt = now; g.lastP = g.p || 0; }
  if (g.p !== 100) delete g.doneAt; else if (g.doneAt === undefined) g.doneAt = now;
}
const persistBefore = persist;
persist = (g, remove) => { if (!remove) stamp(g); persistBefore(g, remove); };

// Export and import
$('export').onclick = () => {
  const a = make('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'vision-board', goals })], { type: 'application/json' }));
  a.download = 'vision-board-' + new Date().toLocaleDateString('en-CA') + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
};
$('import').onclick = () => $('importfile').click();
$('importfile').onchange = async () => {
  const file = $('importfile').files[0];
  $('importfile').value = '';
  if (!file) return;
  let list;
  try {
    list = JSON.parse(await file.text()).goals;
    if (!Array.isArray(list) || !list.every(g => g && g.id && typeof g.title === 'string')) throw 0;
  } catch (e) { show(make('p', 'That file is not a vision board backup.')); return; }
  const yes = make('button', 'Replace my board');
  yes.onclick = () => {
    goals.forEach(g => persist(g, true));
    goals = list.map(g => ({ x: 0, y: 20, w: 200, z: 1, r: 0, cat: cats[0], ...g }));
    goals.forEach(g => persist(g));
    top_ = Math.max(1, ...goals.map(g => g.z));
    filter = 'All'; render(); $('extra').close();
  };
  show(make('p', 'Replace the ' + goals.length + ' goals here with the ' + list.length + ' in this backup?'), yes);
};

// Achieved timeline
$('timeline').onclick = () => {
  const done = goals.filter(g => g.p === 100).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
  show(make('h2', 'Achieved'), ...(done.length ? done.map(g =>
    make('p', (g.doneAt ? new Date(g.doneAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Earlier') + ' · ' + g.title))
    : [make('p', 'Nothing here yet. Finished goals will appear with their dates.')]));
};

// Weekly review
function review() {
  const since = Date.now() - WEEK, parts = [make('h2', 'Your week')];
  const wins = [];
  goals.forEach(g => {
    if (g.doneAt > since) wins.push('Achieved: ' + g.title);
    (g.steps || []).forEach(s => { if (s.at > since) wins.push('✓ ' + s.t + ' (' + g.title + ')'); });
  });
  parts.push(...(wins.length ? wins : ['No steps ticked this week.']).map(t => make('p', t)));
  const stuck = goals.filter(g => g.p !== 100 && g.id < since && !(g.movedAt > since)).slice(0, 3);
  if (stuck.length) parts.push(make('h3', 'Waiting on you'));
  stuck.forEach(g => {
    const next = (g.steps || []).find(s => !s.done);
    parts.push(make('p', g.title + (next ? ' · next: ' + next.t : '')));
    if (next || (g.p && !(g.steps || []).length)) return;
    const input = make('input'), add = make('button', 'Add step');
    input.placeholder = 'What is your next step?';
    input.setAttribute('aria-label', 'Next step for ' + g.title);
    add.onclick = () => {
      const t = input.value.trim();
      if (!t) return;
      g.steps = [...(g.steps || []), { t, done: false }];
      progress(g); g.lastP = g.p; persist(g); render();
      input.disabled = add.disabled = true; add.textContent = 'Added';
    };
    parts.push(input, add);
  });
  keep('review', String(Date.now()));
  show(...parts);
}
$('weekly').onclick = review;

// After the board loads: note old progress without dating it, then offer the review once a week
const dailyBefore = daily;
daily = force => {
  if (!force) goals.forEach(g => {
    (g.steps || []).forEach(s => { if (s.done && s.at === undefined) s.at = 0; });
    if (g.lastP === undefined) g.lastP = g.p || 0;
    if (g.p === 100 && g.doneAt === undefined) g.doneAt = 0;
  });
  dailyBefore(force);
  if (force) return;
  if (!saved('review')) keep('review', String(Date.now()));
  else if (Date.now() - saved('review') > WEEK) {
    if ($('daily').open) $('daily').addEventListener('close', review, { once: true });
    else review();
  }
};
