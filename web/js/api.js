const cache = new Map();
let staticMode = location.hostname.endsWith('github.io');

async function getJson(url) {
  const r = await fetch(url);
  if (!r.ok) {
    const e = new Error(r.status === 404 ? 'Not found' : 'Server error');
    e.status = r.status;
    throw e;
  }
  const ct = r.headers.get('content-type') || '';
  if (!ct.includes('json') && !url.endsWith('.json')) {
    throw Object.assign(new Error('Not JSON'), { status: 404 });
  }
  return r.json();
}

function computeCompare(pa, pb) {
  const mapA = new Map((pa.races || []).map(([rid, pos, grid]) => [rid, [pos, grid]]));
  let shared = 0, aRace = 0, bRace = 0, aGrid = 0, bGrid = 0;
  for (const [rid, posB, gridB] of pb.races || []) {
    const a = mapA.get(rid);
    if (!a) continue;
    shared++;
    const [posA, gridA] = a;
    if (posA < posB) aRace++;
    else if (posB < posA) bRace++;
    if (gridA > 0 && gridB > 0) {
      if (gridA < gridB) aGrid++;
      else if (gridB < gridA) bGrid++;
    }
  }
  return {
    a: pa, b: pb,
    head_to_head: {
      shared_races: shared,
      a_ahead_race: aRace, b_ahead_race: bRace,
      a_ahead_grid: aGrid, b_ahead_grid: bGrid,
    },
  };
}

async function resolveStatic(path) {
  const [clean, qs] = path.split('?');
  if (clean === '/drivers/compare') {
    const sp = new URLSearchParams(qs || '');
    const [pa, pb] = await Promise.all([
      api(`/drivers/${sp.get('a')}`),
      api(`/drivers/${sp.get('b')}`),
    ]);
    return computeCompare(pa, pb);
  }
  if ((clean === '/drivers' || clean === '/teams') && qs) {
    const q = (new URLSearchParams(qs).get('q') || '').trim().toLowerCase();
    const list = await api(clean);
    if (!q) return list;
    return list.filter((x) => {
      const name = x.name || `${x.forename} ${x.surname}`;
      return name.toLowerCase().includes(q);
    });
  }
  return getJson(`api${clean}.json`);
}

export async function api(path) {
  if (cache.has(path)) return cache.get(path);
  const p = (async () => {
    if (staticMode) return resolveStatic(path);
    try {
      return await getJson(`api${path}`);
    } catch (e) {
      if (e.status === 404 && !path.includes('..')) {
        const res = await resolveStatic(path);
        staticMode = true;
        return res;
      }
      throw e;
    }
  })();
  cache.set(path, p);
  p.catch(() => cache.delete(path));
  return p;
}
