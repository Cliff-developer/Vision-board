// Due soon, daily habits and streaks, voice notes and music, share cards
const dayKey = back => { const d = new Date(); d.setDate(d.getDate() - back); return d.toLocaleDateString('en-CA'); };
document.head.insertAdjacentHTML('beforeend', `<style>
#soon{display:flex;gap:8px;overflow-x:auto;padding:12px 16px;width:min(1280px,100%);margin-inline:auto}
#soon:empty{display:none}
#soon button{white-space:nowrap}
.card .habit,.card .share{width:100%;margin:6px 0;padding:4px;font-size:.8rem;color:var(--cink);background:var(--card);border-width:1px;border-color:var(--cink)}
.card .habit[aria-pressed="true"]{background:var(--hot);color:var(--on)}
</style>`);
$('board').insertAdjacentHTML('beforebegin', '<section id="soon" aria-label="Due soon"></section>');
$('msg').insertAdjacentHTML('beforebegin', `<label>Daily habit<input id="habit" maxlength="40" placeholder="e.g. Save something"></label>
<p><button id="rec" type="button">Record why (20s)</button> <button id="unrec" type="button">Remove voice note</button></p>`);
document.body.insertAdjacentHTML('beforeend', '<input id="musicfile" type="file" accept="audio/*" hidden>');
document.querySelector('.panel').insertAdjacentHTML('beforeend', '<button id="music">Choose focus music</button>');

// Due soon
function dueSoon() {
  const limit = new Date(); limit.setDate(limit.getDate() + 7);
  const list = goals.filter(g => g.p !== 100 && g.date && g.date <= limit.toLocaleDateString('en-CA')).sort((a, b) => a.date.localeCompare(b.date));
  $('soon').replaceChildren(...list.map(g => {
    const b = document.createElement('button');
    b.textContent = '⏰ ' + g.title + ' · ' + due(g.date);
    b.onclick = () => open(g);
    return b;
  }));
}
const renderBefore = render;
render = () => { renderBefore(); dueSoon(); };

// Habits, streaks and share buttons on cards
function streak(g) {
  const days = new Set(g.days || []);
  let i = days.has(dayKey(0)) ? 0 : 1, n = 0;
  while (days.has(dayKey(i++))) n++;
  return n;
}
const drawBefore = draw;
draw = g => {
  drawBefore(g);
  const card = $('board').lastElementChild, bar = card.querySelector('.bar');
  if (g.habit) {
    const b = document.createElement('button'), done = (g.days || []).includes(dayKey(0));
    b.className = 'habit'; b.setAttribute('aria-pressed', done);
    b.textContent = (done ? '✓ ' : '○ ') + g.habit + ' · 🔥 ' + streak(g);
    b.onclick = () => {
      g.days = done ? g.days.filter(d => d !== dayKey(0)) : [...(g.days || []), dayKey(0)];
      persist(g); render();
    };
    bar.before(b);
  }
  if (g.p === 100) {
    const b = document.createElement('button');
    b.className = 'share'; b.textContent = 'Share this win';
    b.onclick = () => share(g);
    bar.after(b);
  }
};

async function share(g) {
  const css = getComputedStyle(document.body), v = n => css.getPropertyValue(n).trim();
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
  const x = c.getContext('2d');
  x.fillStyle = v('--bg'); x.fillRect(0, 0, 1080, 1350);
  x.fillStyle = v('--card'); x.fillRect(60, 60, 960, 1230);
  if (g.img) {
    const i = new Image(); i.src = g.img; await i.decode();
    const k = Math.min(880 / i.width, 820 / i.height);
    x.drawImage(i, 540 - i.width * k / 2, 510 - i.height * k / 2, i.width * k, i.height * k);
  }
  x.fillStyle = v('--cink'); x.textAlign = 'center';
  x.font = '80px ' + v('--head'); x.fillText('Achieved ✓', 540, 1040);
  x.font = '56px ' + v('--head'); x.fillText(g.title, 540, 1140, 880);
  c.toBlob(async blob => {
    const file = new File([blob], 'my-win.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
  });
}

// Voice notes: short and low quality on purpose, to keep sync small
let voice = '', recorder = null;
const voiceButtons = () => { $('unrec').hidden = !voice; $('rec').textContent = voice ? 'Record again (20s)' : 'Record why (20s)'; };
const stopRecording = () => { if (recorder && recorder.state === 'recording') recorder.stop(); };
const openBefore = open;
open = g => {
  openBefore(g);
  $('habit').value = g && g.habit || ''; voice = g && g.voice || ''; voiceButtons();
};
$('rec').onclick = async () => {
  if (recorder && recorder.state === 'recording') return stopRecording();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), chunks = [];
    recorder = new MediaRecorder(stream, { audioBitsPerSecond: 24000 });
    recorder.ondataavailable = e => chunks.push(e.data);
    recorder.onstop = () => {
      stream.getTracks().forEach(t => t.stop());
      const reader = new FileReader();
      reader.onload = () => { voice = reader.result; voiceButtons(); $('save').disabled = false; };
      reader.readAsDataURL(new Blob(chunks, { type: recorder.mimeType }));
    };
    recorder.start(); $('save').disabled = true; $('rec').textContent = 'Stop recording';
    const current = recorder;
    setTimeout(() => { if (current.state === 'recording') current.stop(); }, 20000);
  } catch (e) { $('msg').textContent = 'Microphone not available. Check the browser permission.'; }
};
$('unrec').onclick = () => { voice = ''; voiceButtons(); };
dlg.addEventListener('close', stopRecording);
const persistEarlier = persist;
persist = (g, remove) => {
  if (dlg.open && !remove) { g.habit = $('habit').value.trim(); g.voice = voice; }
  persistEarlier(g, remove);
};

// Focus mode with voice notes and your own music (kept on this device only)
const player = new Audio(), song = new Audio();
song.loop = true; song.volume = .3;
function musicStore(run) {
  const r = indexedDB.open('vision-music', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('m');
  r.onsuccess = () => run(r.result.transaction('m', 'readwrite').objectStore('m'));
}
const useSong = file => { if (file) song.src = URL.createObjectURL(file); };
musicStore(s => { const q = s.get('song'); q.onsuccess = () => useSong(q.result); });
$('music').onclick = () => $('musicfile').click();
$('musicfile').onchange = () => {
  const file = $('musicfile').files[0];
  if (file) { useSong(file); musicStore(s => s.put(file, 'song')); }
};
const slideBefore = slide;
slide = () => {
  clearTimeout(timer); player.pause();
  if (!$('show').open) return;
  const list = goals.filter(match), g = list[at % list.length];
  slideBefore();
  const next = () => { clearTimeout(timer); timer = setTimeout(slide, 5000); };
  if (!g.voice) return next();
  player.src = g.voice; player.onended = slide; player.play().catch(next);
};
$('slide').onclick = slide;
$('focus').onclick = () => {
  if (!goals.some(match)) return $('add').click();
  at = 0; $('show').showModal(); slide();
  if (song.src) song.play().catch(() => {});
};
$('show').onclose = () => { clearTimeout(timer); player.pause(); song.pause(); };
render();
