import '@fontsource-variable/archivo/wdth.css';
import 'katex/dist/katex.min.css';
import './styles/index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';

const root = document.getElementById('root');
if (!root) throw new Error('Brak elementu #root');
createRoot(root).render(<StrictMode><App /></StrictMode>);
