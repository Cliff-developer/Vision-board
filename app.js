const $=id=>document.getElementById(id), board=$('board'), dlg=$('dlg');
const cats=['Work and trading','Money','Health and fitness','Skills','Personal life'];
let goals=[], db=null, filter='All', editing=null, top_=1;
cats.forEach(c=>$('cat').add(new Option(c,c)));

const store=mode=>db.transaction('g',mode).objectStore('g');
function persist(g,remove){
  try{ if(db) remove?store('readwrite').delete(g.id):store('readwrite').put(g); }
  catch(e){ console.error(e); }
}
function load(){
  const fail=()=>{$('empty').textContent='Saving is unavailable in this browser. Goals will be lost when you close the page.';};
  try{
    const r=indexedDB.open('vision-board',1);
    r.onupgradeneeded=()=>r.result.createObjectStore('g',{keyPath:'id'});
    r.onerror=fail;
    r.onsuccess=()=>{db=r.result;const all=store('readonly').getAll();all.onsuccess=()=>{goals=all.result.concat(goals);top_=Math.max(1,...goals.map(g=>g.z));render();daily();};};
  }catch(e){fail();}
}

function render(){
  board.querySelectorAll('.card').forEach(n=>n.remove());
  const shown=goals.filter(match);
  $('empty').hidden=shown.length>0;
  if(db) $('empty').textContent=goals.length?'No goals in this category yet.':'Your board is empty. Add your first goal, then drag it where you want it.';
  shown.forEach(draw);
  grow();
  $('filters').replaceChildren(...['All',...cats,'Achieved'].map(c=>{
    const b=document.createElement('button');
    b.textContent=c;b.setAttribute('aria-pressed',c===filter);
    b.onclick=()=>{filter=c;render();};
    return b;
  }));
}

function place(el,g){
  const bw=board.clientWidth, w=Math.min(g.w,bw-16);
  el.style.width=w+'px';
  el.style.left=g.x*(bw-w)+'px';
  el.style.top=g.y+'px';
  el.style.zIndex=g.z;
  el.style.rotate=g.r+'deg';
}
function grow(){
  let h=0;
  board.querySelectorAll('.card').forEach(c=>h=Math.max(h,c.offsetTop+c.offsetHeight));
  board.style.height=Math.max(innerHeight*.75,h+80)+'px';
}

function draw(g){
  const el=document.createElement('figure');
  el.className='card'+(g.p===100?' done':'');el.tabIndex=0;
  if(g.img){const i=new Image();i.src=g.img;i.alt='';i.onload=grow;el.append(i);}
  const cap=document.createElement('figcaption'), s=document.createElement('small');
  cap.textContent=g.title;s.textContent=g.cat;cap.append(s);
  const edit=document.createElement('button'), size=document.createElement('span');
  edit.className='edit';edit.textContent='⋯';edit.setAttribute('aria-label','Edit '+g.title);
  edit.onpointerdown=e=>e.stopPropagation();
  edit.onclick=()=>open(g);
  size.className='size';
  const bar=document.createElement('button');
  bar.className='bar';bar.style.setProperty('--p',(g.p||0)+'%');
  bar.textContent=g.p===100?'Achieved':(g.p||0)+(g.steps&&g.steps.length?'% of steps done':'% · tap to add progress');
  bar.onclick=()=>{if(g.steps&&g.steps.length)return;g.p=g.p===100?0:(g.p||0)+25;persist(g);if(g.p===100)burst(bar);render();};
  if(g.date) s.append(' · '+due(g.date));
  const list=document.createElement('div');list.className='steps';
  (g.steps||[]).forEach(step=>list.append(tick(g,step,bar)));
  el.append(cap,list,bar,edit,size);board.append(el);place(el,g);

  el.onpointerdown=e=>{
    if(e.target.closest('button,label'))return;
    el.classList.add('lift');
    const resizing=e.target===size, sx=e.clientX, sy=e.clientY;
    const left=el.offsetLeft, y=g.y, w=el.offsetWidth;
    g.z=++top_;el.style.zIndex=g.z;el.setPointerCapture(e.pointerId);
    el.onpointermove=m=>{
      const room=board.clientWidth-el.offsetWidth;
      if(resizing) g.w=Math.max(110,Math.min(board.clientWidth-16,w+m.clientX-sx));
      else{g.x=room>0?Math.max(0,Math.min(1,(left+m.clientX-sx)/room)):0;g.y=Math.max(0,y+m.clientY-sy);}
      place(el,g);
    };
    el.onpointerup=el.onpointercancel=()=>{el.onpointermove=null;el.classList.remove('lift');persist(g);grow();};
  };
  el.onkeydown=e=>{
    const d={ArrowLeft:[-.05,0],ArrowRight:[.05,0],ArrowUp:[0,-20],ArrowDown:[0,20]}[e.key];
    if(!d||e.target!==el) return;
    e.preventDefault();
    g.x=Math.max(0,Math.min(1,g.x+d[0]));g.y=Math.max(0,g.y+d[1]);
    place(el,g);persist(g);grow();
  };
}

function open(g){
  editing=g||null;
  $('title').value=g?g.title:'';$('why').value=g?g.why||'':'';
  $('cat').value=g?g.cat:(cats.includes(filter)?filter:cats[0]);
  $('photo').value='';$('date').value=g&&g.date||'';$('steps').value=g&&g.steps?g.steps.map(s=>s.t).join('\n'):'';$('msg').textContent='';
  $('del').hidden=!g;$('del').textContent='Delete';
  dlg.showModal();
}

async function shrink(file){
  const bmp=await createImageBitmap(file), k=Math.min(1,1000/Math.max(bmp.width,bmp.height));
  const c=document.createElement('canvas');
  c.width=bmp.width*k;c.height=bmp.height*k;
  c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
  return c.toDataURL('image/jpeg',.85);
}

$('save').onclick=async()=>{
  const title=$('title').value.trim();
  if(!title){$('msg').textContent='Type your goal first.';return;}
  const file=$('photo').files[0];
  let img=editing?editing.img:'';
  if(file){try{img=await shrink(file);}catch(e){$('msg').textContent='That photo could not be read. Try a JPG or PNG.';return;}}
  let g=editing;
  if(!g){
    g={id:Date.now(),x:Math.random(),y:scrollY/2+20+Math.random()*180,w:200,z:++top_,r:Math.round(Math.random()*6-3)};
    goals.push(g);
  }
  Object.assign(g,{title,why:$('why').value.trim(),cat:$('cat').value,img});
  if(!match(g)) filter='All';
  g.date=$('date').value;
  const old=g.steps||[];
  g.steps=$('steps').value.split('\n').map(t=>t.trim()).filter(Boolean).map(t=>({t,done:old.some(s=>s.t===t&&s.done)}));
  progress(g);
  persist(g);dlg.close();render();
};
$('del').onclick=()=>{
  if($('del').textContent==='Delete'){$('del').textContent='Tap again to delete';return;}
  goals=goals.filter(g=>g!==editing);persist(editing,true);dlg.close();render();
};
$('cancel').onclick=()=>dlg.close();
$('add').onclick=()=>open();
addEventListener('resize',render);
render();load();

if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');

function match(g){return filter==='All'||(filter==='Achieved'?g.p===100:g.cat===filter);}

function burst(from){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r=from.getBoundingClientRect();
  for(let i=0;i<40;i++){
    const d=document.createElement('i');
    d.className='bit';
    d.style.cssText=`left:${r.x+r.width/2}px;top:${r.y}px;background:hsl(${i*47},85%,55%)`;
    document.body.append(d);
    d.animate([{transform:'none',opacity:1},{transform:`translate(${Math.random()*300-150}px,${Math.random()*300-200}px) rotate(${i*60}deg)`,opacity:0}],{duration:900,easing:'ease-out'}).onfinish=()=>d.remove();
  }
}

const looks=['cork','gallery','neon','scrapbook','bold'];
function saved(key){try{return localStorage.getItem(key);}catch(e){return null;}}
function keep(key,value){try{localStorage.setItem(key,value);}catch(e){}}
function setLook(l){
  if(!looks.includes(l)) l='cork';
  document.body.dataset.look=l;$('look').value=l;keep('look',l);
  grow();
}
function setMode(m){
  document.body.dataset.mode=m;
  $('mode').textContent=m==='dark'?'Light mode':'Dark mode';
}
setLook(saved('look'));
setMode(saved('mode')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'));
document.fonts.ready.then(grow);
$('look').onchange=()=>setLook($('look').value);
$('mode').onclick=()=>{const m=document.body.dataset.mode==='dark'?'light':'dark';setMode(m);keep('mode',m);};

let at=0, timer;
function slide(){
  const list=goals.filter(match), g=list[at++%list.length];
  const parts=[];
  if(g.img){const i=new Image();i.src=g.img;i.alt='';parts.push(i);}
  for(const [tag,text] of [['h2',g.title],['p',g.why||'']]){
    const n=document.createElement(tag);n.textContent=text;parts.push(n);
  }
  $('slide').replaceChildren(...parts);
}
$('focus').onclick=()=>{
  if(!goals.some(match)){$('add').click();return;}
  at=0;slide();$('show').showModal();timer=setInterval(slide,5000);
};
$('slide').onclick=slide;
$('close').onclick=()=>$('show').close();
$('show').onclose=()=>clearInterval(timer);
// Keep GIFs animated: store them as they are
const shrinkStill = shrink;
shrink = file => file.type !== 'image/gif' ? shrinkStill(file) : new Promise((ok, fail) => {
  const reader = new FileReader();
  reader.onload = () => ok(reader.result);
  reader.onerror = fail;
  reader.readAsDataURL(file);
});

// Paste an image with Ctrl+V or Cmd+V
document.addEventListener('paste', e => {
  if (document.querySelector('dialog[open]:not(#dlg)')) return;
  const item = [...e.clipboardData.items].find(i => i.type.startsWith('image/'));
  const file = item && item.getAsFile();
  if (!file && dlg.open) return; // let text paste into the fields
  e.preventDefault();
  if (!dlg.open) open();
  if (!file) { $('msg').textContent = 'That paste had no picture in it. Use Copy image, or the photo picker.'; return; }
  const box = new DataTransfer();
  box.items.add(file);
  $('photo').files = box.files;
  $('msg').textContent = 'Image pasted. Name your goal, then save.';
});

// Next steps
function progress(g){
  if(g.steps&&g.steps.length) g.p=Math.round(100*g.steps.filter(s=>s.done).length/g.steps.length);
}
function tick(g,step,from){
  const label=document.createElement('label'), box=document.createElement('input');
  box.type='checkbox';box.checked=step.done;
  box.onchange=()=>{step.done=box.checked;progress(g);persist(g);if(g.p===100)burst(from);render();};
  label.append(box,' '+step.t);
  return label;
}
function due(date){
  const days=Math.round((new Date(date+'T00:00')-new Date().setHours(0,0,0,0))/864e5);
  return days>1?days+' days left':days===1?'due tomorrow':days===0?'due today':'overdue';
}

// Daily opening: one goal and its next step
function daily(force){
  const open_=goals.filter(g=>g.p!==100), today=new Date().toDateString();
  if(!open_.length){if(force)$('add').click();return;}
  if(!force&&saved('opened')===today) return;
  keep('opened',today);
  const g=open_[Math.floor((Date.now()-new Date().getTimezoneOffset()*6e4)/864e5)%open_.length];
  const parts=[];
  if(g.img){const i=new Image();i.src=g.img;i.alt='';parts.push(i);}
  const next=(g.steps||[]).find(s=>!s.done);
  for(const [tag,text] of [['h2',g.title],['p',g.why||''],['p',g.date?due(g.date):'']]){
    if(!text) continue;
    const n=document.createElement(tag);n.textContent=text;parts.push(n);
  }
  if(next) parts.push(tick(g,next,$('today')));
  $('dayview').replaceChildren(...parts);
  if(!$('daily').open) $('daily').showModal();
}
$('today').onclick=()=>daily(true);
$('dayclose').onclick=()=>$('daily').close();

// Wallpaper: a tidy grid of the goals on screen
async function wallpaper(width,height){
  const list=goals.filter(match);
  if(!list.length) return;
  const css=getComputedStyle(document.body), v=n=>css.getPropertyValue(n).trim();
  const c=document.createElement('canvas');c.width=width;c.height=height;
  const x=c.getContext('2d');
  x.fillStyle=v('--bg');x.fillRect(0,0,width,height);
  const top=height>width?height*.2:60, pad=40; // phones keep room for the clock
  const cols=Math.ceil(Math.sqrt(list.length*width/height)), rows=Math.ceil(list.length/cols);
  const cw=(width-pad*(cols+1))/cols, ch=Math.min(cw*1.25,(height-top-pad*(rows+1))/rows);
  for(let n=0;n<list.length;n++){
    const g=list[n], left=pad+(n%cols)*(cw+pad), y=top+Math.floor(n/cols)*(ch+pad);
    x.fillStyle=v('--card');x.fillRect(left,y,cw,ch);
    const size=Math.max(16,Math.min(48,cw/11)), text=size*2.4;
    if(g.img){
      const i=new Image();i.src=g.img;await i.decode();
      const bw=cw-24, bh=ch-text-12, k=Math.max(bw/i.width,bh/i.height);
      x.drawImage(i,(i.width-bw/k)/2,(i.height-bh/k)/2,bw/k,bh/k,left+12,y+12,bw,bh);
    }
    x.fillStyle=v('--cink');x.textAlign='center';x.font=size+'px '+v('--head');
    x.fillText((g.p===100?'✓ ':'')+g.title,left+cw/2,y+(g.img?ch-text/2+size/3:ch/2),cw-24);
  }
  const url=c.toDataURL('image/png');
  $('preview').src=url;$('preview').hidden=false;
  $('dl').href=url;$('dl').download='vision-wallpaper.png';$('dl').hidden=false;
}
$('wall').onclick=()=>{if(!goals.some(match)){$('add').click();return;}$('preview').hidden=$('dl').hidden=true;$('paper').showModal();};
$('paper').querySelectorAll('[data-size]').forEach(b=>b.onclick=()=>wallpaper(...b.dataset.size.split('x').map(Number)));
$('paperclose').onclick=()=>$('paper').close();
