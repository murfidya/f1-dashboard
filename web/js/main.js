import { route, start } from './router.js';
import { home } from './views/home.js';
import { seasons } from './views/seasons.js';
import { drivers, driver, compare } from './views/driver.js';
import { teams, team } from './views/team.js';
import { circuits } from './views/circuits.js';
import { race } from './views/race.js';
import { records } from './views/records.js';
import { initQuickSearch } from './qsearch.js';

route('/', 'home', home);
route('/seasons', 'season', seasons);
route('/season/:year', 'season', seasons);
route('/drivers', 'driver', drivers);
route('/driver/:id', 'driver', driver);
route('/compare/:a/:b', 'driver', compare);
route('/teams', 'team', teams);
route('/team/:id', 'team', team);
route('/circuits', 'circuits', circuits);
route('/race/:id', 'home', race);
route('/records', 'records', records);

initQuickSearch();
start();
