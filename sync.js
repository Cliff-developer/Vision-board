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

// Each image or GIF is its own file in the gist, so the board as a whole can be large
const PART = 700000; // small requests, so GitHub accepts them
const nameFor = data => {
  let h = 0;
  for (let i = 0; i < data.length; i++) h = (h * 31 + data.charCodeAt(i)) | 0;
  return 'img-' + (h >>> 0).toString(36) + '-' + data.length + '.txt';
};

async function upload(gist) {
  const sent = saved('dirty'), images = {};
  const list = goals.map(g => {
    if (!g.img) return g;
    const name = nameFor(g.img), count = Math.ceil(g.img.length / PART);
    for (let p = 0; p < count; p++) images[name + '.' + p] = g.img.slice(p * PART, (p + 1) * PART);
    return { ...g, img: name + '|' + count };
  });
  if (!gist) gist = await api('/gists', 'POST', { description: 'Vision board data', public: false, files: { [FILE]: { content: '[]' } } });

  // Send only new images, one at a time
  const fresh = Object.keys(images).filter(n => !gist.files[n]);
  for (let i = 0; i < fresh.length; i++) {
    say('Uploading part ' + (i + 1) + ' of ' + fresh.length + '…');
    await api('/gists/' + gist.id, 'PATCH', { files: { [fresh[i]]: { content: images[fresh[i]] } } });
  }

  // Then the goal list, and remove images no goal uses
  const files = { [FILE]: { content: JSON.stringify(list) } };
  Object.keys(gist.files).forEach(n => { if (n.startsWith('img-') && !images[n]) files[n] = null; });
  const done = await api('/gists/' + gist.id, 'PATCH', { files });
  keep('seen', done.updated_at);
  if (saved('dirty') === sent) keep('dirty', '');
  say('Uploaded.');
}

async function read(file) {
  if (!file.truncated) return file.content;
  const res = await fetch(file.raw_url);
  if (!res.ok) throw new Error('Could not download part of your board. Try again.');
  return res.text();
}

async function download(gist) {
  if (!gist) throw new Error('No saved board yet. Upload from your main device first.');
  const data = JSON.parse(await read(gist.files[FILE]));
  for (const g of data) {
    if (!g.img || g.img.startsWith('data:')) continue;
    say('Downloading images…');
    const [name, count] = g.img.split('|');
    const keys = count ? Array.from({ length: +count }, (_, p) => name + '.' + p) : [name];
    let data_ = '';
    for (const key of keys) {
      if (!gist.files[key]) throw new Error('An image is missing. Upload again from your main device.');
      data_ += await read(gist.files[key]);
    }
    g.img = data_;
  }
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
  } catch (e) { say(e.message === 'Failed to fetch' ? 'GitHub rejected or dropped the request. Check your connection, then try again.' : e.message); }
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

// Keep pasting in this box away from the goal box
$('syncbox').addEventListener('paste', e => e.stopPropagation());
