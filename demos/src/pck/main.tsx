import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './global.css';

// The build lets other pages import the code they share with this one from the chunk of `App`.
// With a static import that chunk would be this file, and would render this page there.
void import('./App').then(({ App }) => {
  createRoot(document.getElementById('app')!).render(
    <StrictMode><App /></StrictMode>
  );
});
