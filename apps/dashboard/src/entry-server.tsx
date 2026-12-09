// Build-time render of the page with the committed snapshot (see scripts/prerender.mjs).
import { renderToString } from 'react-dom/server';
import { App } from './App.js';
import snapshot from './snapshot.json';
import type { Summary } from './model.js';

export const render = (): string => renderToString(<App initial={snapshot as Summary} />);
