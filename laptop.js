// Laptop layout: a centred, tidy wall of cards. "Free layout" in the Menu brings back the collage.
document.head.insertAdjacentHTML('beforeend', `<style>
@media (min-width:601px){
  header,#board{width:min(1280px,100% - 48px);margin-inline:auto}
  header{border-bottom:1px solid color-mix(in srgb,var(--ink) 25%,transparent);padding-inline:0}
  body.tidy #board{height:auto!important;min-height:0;columns:260px;column-gap:28px;padding:32px 0 80px;overflow:visible}
  body.tidy #board .card{position:relative!important;left:auto!important;top:auto!important;width:100%!important;rotate:0deg!important;break-inside:avoid;margin:0 0 28px;cursor:default;animation:none}
  body.tidy #board .card:hover{scale:1;translate:0 -4px;box-shadow:0 16px 30px #0006}
  body.tidy #board .size{display:none}
}
@media (max-width:600px){#layout{display:none}}
</style>`);

const layoutButton = document.createElement('button');
layoutButton.id = 'layout';
document.querySelector('.panel').prepend(layoutButton);

function setTidy(on) {
  document.body.classList.toggle('tidy', on);
  layoutButton.textContent = on ? 'Free layout' : 'Tidy layout';
  keep('tidy', on ? '1' : '0');
  render();
}
layoutButton.onclick = () => setTidy(!document.body.classList.contains('tidy'));
setTidy(saved('tidy') !== '0');

// No dragging in the tidy layout, so saved collage positions stay put
document.getElementById('board').addEventListener('pointerdown', e => {
  if (document.body.classList.contains('tidy')) e.stopPropagation();
}, true);
