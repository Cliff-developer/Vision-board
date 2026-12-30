// Phone layout: two tidy columns. Card positions saved for bigger screens stay as they are.
document.head.insertAdjacentHTML('beforeend', `<style>
@media (max-width:600px){
  header{padding:12px;gap:8px}
  h1{width:100%}
  header .tools{width:100%;margin:0;flex-wrap:nowrap}
  header .tools>select{flex:1;min-width:0}
  #board{height:auto!important;columns:2;column-gap:12px;padding:12px 4px 80px;overflow:visible}
  #board .card{position:relative!important;left:auto!important;top:auto!important;width:100%!important;rotate:0deg!important;scale:1;break-inside:avoid;margin:0 0 18px;touch-action:auto;cursor:default;animation:none}
  #board .size{display:none}
  .steps label{padding:6px 0}
  #add{position:fixed;right:16px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:50}
}
@media (max-width:340px){#board{columns:1}}
</style>`);

// No dragging on a phone, so scrolling can't move cards by accident
document.getElementById('board').addEventListener('pointerdown', e => {
  if (matchMedia('(max-width:600px)').matches) e.stopPropagation();
}, true);
