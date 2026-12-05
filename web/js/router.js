import { runCleanups, esc } from './ui.js';
import { animateIn, routeProgress } from './motion.js';

const routes = [];
export const route = (pattern, key, view) => {
  const names = [];
  const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, n) => (names.push(n), '([^/]+)')) + '$');
  routes.push({ re, names, key, view });
};

let token = 0;

async function render() {
  const path = location.hash.replace(/^#/, '') || '/';
  const my = ++token;
  const root = document.getElementById('view');
  const hit = routes.find((r) => r.re.test(path));
  runCleanups();
  window.scrollTo(0, 0);
  document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('on', a.dataset.r === hit?.key));
  routeProgress();
  if (!hit) { root.innerHTML = '<section class="wrap"><div class="empty"><span>404</span>Page not found</div></section>'; return; }
  const m = path.match(hit.re);
  const params = Object.fromEntries(hit.names.map((n, i) => [n, decodeURIComponent(m[i + 1])]));
  root.innerHTML = '<div class="loading"><i></i><i></i><i></i></div>';
  try {
    const html = await hit.view(params, root);
    if (my !== token) return; // navigated away meanwhile
    if (typeof html === 'string') root.innerHTML = html;
    animateIn(root);
    hit.view.after?.(root, params);
  } catch (e) {
    if (my !== token) return;
    root.innerHTML = `<section class="wrap"><div class="empty"><span>!</span>${esc(e.message)}</div></section>`;
  }
}

export function start() {
  addEventListener('hashchange', render);
  render();
}
