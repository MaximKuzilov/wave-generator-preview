const menu = document.querySelector('.menu');
const nav = document.querySelector('#nav');

function setMenu(open) {
  nav.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
}

menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') === 'false'));
nav.addEventListener('click', (event) => {
  if (event.target.closest('a')) setMenu(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    menu.focus();
  }
});

const descriptions = {
  generator: 'Преобразует механическую энергию в электрическую. КПД по брифу проекта — 94%.',
  drive: 'Передаёт движение поплавка генератору. КПД по брифу проекта — 98%.',
  float: 'Поднимается и опускается вслед за уровнем воды, передавая движение на привод.',
  guide: 'Удерживают поплавок на заданной траектории. В брифе предусмотрена противоштормовая защита.',
  pier: 'Служит опорой для направляющих и оборудования модуля.'
};
const buttons = [...document.querySelectorAll('[data-select]')];
const parts = [...document.querySelectorAll('[data-part]')];
const description = document.querySelector('#part-description');

buttons.forEach((button) => {
  button.addEventListener('click', () => {
    const key = button.dataset.select;
    buttons.forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
    parts.forEach((part) => part.classList.toggle('selected', part.dataset.part === key));
    description.querySelector('h3').textContent = button.textContent;
    description.querySelector('p').textContent = descriptions[key];
  });
});

const motionButton = document.querySelector('.motion-button');
const scheme = document.querySelector('.scheme');
motionButton.addEventListener('click', () => {
  const running = scheme.classList.toggle('running');
  motionButton.setAttribute('aria-pressed', String(running));
  motionButton.textContent = running ? 'Остановить демонстрацию' : 'Запустить демонстрацию';
});

const hero = document.querySelector('.hero');
const desktopMotion = matchMedia('(min-width: 781px) and (prefers-reduced-motion: no-preference)');
let framePending = false;
function updateHero() {
  framePending = false;
  const offset = desktopMotion.matches ? Math.min(window.scrollY * .18, 110) : 0;
  hero.style.setProperty('--drift', offset + 'px');
}
window.addEventListener('scroll', () => {
  if (!desktopMotion.matches || framePending || window.scrollY > hero.offsetHeight) return;
  framePending = true;
  requestAnimationFrame(updateHero);
}, { passive: true });
desktopMotion.addEventListener('change', updateHero);
updateHero();
