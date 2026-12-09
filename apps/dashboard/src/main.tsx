import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { App } from './App.js';
import snapshot from './snapshot.json';
import type { Summary } from './model.js';
import './styles.css';

const root = document.getElementById('root');
const app = <StrictMode><App initial={snapshot as Summary} /></StrictMode>;
// Prerendered HTML is hydrated; the dev server serves an empty root and renders from scratch.
if (root) (root.hasChildNodes() ? hydrateRoot(root, app) : createRoot(root).render(app));
