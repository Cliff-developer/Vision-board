// Sync through a secret GitHub Gist. The token stays in this browser only; never put it in the code.
const FILE = 'vision-board.json';
let timer2, busy = false, loading = false;

document.querySelector('.tools').insertAdjacentHTML('afterbegin', '<button id="syncbtn">Sync</button>');
document.body.insertAdjacentHTML('beforeend', `<dialog id="syncbox" aria-label="Sync">
<label>GitHub token (Gists access only)<input id="token" type="password" autocomplete="off"></label>
<p id="syncmsg" role="status"></p>
<div class="row"><button id="up">Upload this board</button><button id="down">Download saved board</button><button id="syncclose">Close</button></div></dialog>`);

const say = text => { $('syncmsg').textContent = text; $('syncbtn').title = text; };

async function api(path, method = 'GET', body) {
  const res = await fetch('https://api.github.com' + path, {
    method, cache: 'no-store',
    headers: { Authorization: 'Bearer ' + saved('token'), Accept: 'application/vnd.github+json' },
    body: body && JSON.stringify(body)
  });
  if (!res.ok) throw new Error('GitHub replied ' + res.status + '. Check your token.');
  return res.json();
}

async function findGist() {
  const found = (await api('/gists?per_page=100')).find(g => g.files[FILE]);
  return found && api('/gists/' + found.id);
}

async function upload(gist) {
  const content = JSON.stringify(goals), sent = saved('dirty');
  if (new Blob([content]).size > 9e6) throw new Error('Board is too big to sync. Remove some large GIFs.');
  const files = { [FILE]: { content } };
  const done = gist ? await api('/gists/' + gist.id, 'PATCH', { files })
                    : await api('/gists', 'POST', { description: 'Vision board data', public: false, files });
  keep('seen', done.updated_at);
  if (saved('dirty') === sent) keep('dirty', '');
  say('Uploaded.');
}

async function download(gist) {
  if (!gist) throw new Error('No saved board yet. Upload from your main device first.');
  const file = gist.files[FILE];
  const data = JSON.parse(file.truncated ? await (await fetch(file.raw_url)).text() : file.content);
  loading = true;
  const s = store('readwrite');
  s.clear(); data.forEach(g => s.put(g));
  goals = data; top_ = Math.max(1, ...goals.map(g => g.z)); render();
  loading = false;
  keep('seen', gist.updated_at); keep('dirty', '');
  say('Downloaded.');
}

// Automatic: send your changes or fetch newer ones. If both sides changed, you choose.
async function sync(choice) {
  if (!saved('token') || busy || !db) return;
  busy = true;
  try {
    say('Syncing…');
    const gist = await findGist();
    const newer = gist && gist.updated_at !== saved('seen');
    const mine = saved('dirty') || (!gist && goals.length);
    if (choice === 'up') await upload(gist);
    else if (choice === 'down') await download(gist);
    else if (newer && (mine || (!saved('seen') && goals.length))) {
      say('This device and the saved board differ. Choose Upload or Download.');
      if (!$('syncbox').open) $('syncbox').showModal();
    }
    else if (newer) await download(gist);
    else if (mine) await upload(gist);
    else say('Up to date.');
  } catch (e) { say(e.message); }
  busy = false;
}

const persistLocal = persist;
persist = (g, remove) => {
  persistLocal(g, remove);
  if (loading) return;
  keep('dirty', String(Date.now()));
  clearTimeout(timer2); timer2 = setTimeout(sync, 4000);
};
const dailyLocal = daily;
daily = force => { dailyLocal(force); if (!force) sync(); };
document.addEventListener('visibilitychange', () => sync());

$('syncbtn').onclick = () => { $('token').value = saved('token') || ''; $('syncbox').showModal(); };
$('token').onchange = () => { keep('token', $('token').value.trim()); sync(); };
$('up').onclick = () => sync('up');
$('down').onclick = () => sync('down');
$('syncclose').onclick = () => $('syncbox').close();
$('syncbox').addEventListener('paste', e => e.stopPropagation());