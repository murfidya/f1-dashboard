import { api } from '../api.js';
import { esc, onLeave } from '../ui.js';

export async function circuits(_, root) {
  const list = await api('/circuits');
  root.innerHTML = `
  <section class="wrap">
    <p class="kicker" data-reveal>Circuits</p>
    <h1 class="big" data-reveal>${list.length} tracks</h1>
    <div class="map-layout" data-reveal>
      <div id="map"></div>
      <aside class="panel side">
        <input id="q" type="search" placeholder="Filter circuits or countries…" autocomplete="off">
        <div id="list"></div>
      </aside>
    </div>
  </section>`;
  const map = L.map(root.querySelector('#map'), { worldCopyJump: true, zoomControl: true }).setView([30, 10], 2);
  onLeave(() => map.remove());
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 12, className: 'dark-tiles', attribution: '© OpenStreetMap contributors',
  }).addTo(map);
  const markers = new Map();
  for (const c of list) {
    const m = L.circleMarker([c.lat, c.lng], {
      radius: 4 + Math.min(10, Math.sqrt(c.races)), color: '#e10600', weight: 2, fillColor: '#e10600',
      fillOpacity: c.races ? 0.55 : 0.15,
    }).addTo(map);
    m.bindPopup(`<b>${esc(c.name)}</b><br>${esc(c.location)}, ${esc(c.country)}<br>${c.races} GP${c.races === 1 ? '' : 's'}${c.races ? ` · ${c.first_year}–${c.last_year}<br>Last winner: ${esc(c.last_winner)}` : ''}`);
    markers.set(c.circuitId, m);
  }
  const listEl = root.querySelector('#list');
  const draw = () => {
    const q = root.querySelector('#q').value.trim().toLowerCase();
    const rows = list.filter((c) => !q || `${c.name} ${c.country} ${c.location}`.toLowerCase().includes(q));
    listEl.innerHTML = rows.length ? rows.map((c) => `
      <button class="crow" data-id="${c.circuitId}"><b>${esc(c.name)}</b><small>${esc(c.location)}, ${esc(c.country)} · ${c.races} GPs</small></button>`).join('')
      : '<div class="empty"><span>∅</span>No circuits match</div>';
  };
  draw();
  root.querySelector('#q').addEventListener('input', draw);
  listEl.addEventListener('click', (e) => {
    const b = e.target.closest('.crow');
    if (!b) return;
    const c = list.find((x) => x.circuitId === +b.dataset.id);
    map.flyTo([c.lat, c.lng], 8, { duration: 1.2 });
    markers.get(c.circuitId).openPopup();
  });
  setTimeout(() => map.invalidateSize(), 50);
}
