// Tidy header: a category dropdown, one Menu, and Add a goal
document.head.insertAdjacentHTML('beforeend', `<style>
#filters{display:none}
.menu{position:relative}
.menu summary{list-style:none;cursor:pointer;border:2px solid var(--ink);border-radius:999px;background:var(--panel);padding:7px 14px}
.menu summary::-webkit-details-marker{display:none}
.panel{position:absolute;right:0;top:calc(100% + 8px);z-index:100000;display:flex;flex-direction:column;gap:8px;min-width:200px;padding:12px;background:var(--panel);border:2px solid var(--ink);border-radius:12px}
header .tools{margin-left:auto;justify-content:flex-end}
</style>`);

const tools = document.querySelector('.tools');
const pick = document.createElement('select');
pick.setAttribute('aria-label', 'Category');
['All', ...cats, 'Achieved'].forEach(c => pick.add(new Option(c, c)));
pick.onchange = () => { filter = pick.value; render(); };

const menu = document.createElement('details');
menu.className = 'menu';
menu.innerHTML = '<summary>Menu ▾</summary><div class="panel"></div>';
['today', 'focus', 'wall', 'look', 'mode', 'syncbtn'].forEach(id => {
  if ($(id)) menu.lastChild.append($(id));
});
tools.prepend(pick, menu);

document.addEventListener('click', e => {
  if (!menu.contains(e.target) || e.target.closest('.panel button')) menu.open = false;
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') menu.open = false; });

const renderBoard = render;
render = () => { renderBoard(); pick.value = filter; };
pick.value = filter;
