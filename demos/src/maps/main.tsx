import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@shared/global.css';
import './global.css';
import { App } from './App';

createRoot(document.getElementById('app')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
