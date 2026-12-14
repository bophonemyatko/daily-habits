/* Entry point. */
import './app/events.js';
import './app/router.js';
import './ui/charts.js';
import './features/outings.js';
import { boot } from './data/load.js';

boot();
