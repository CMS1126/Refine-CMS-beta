import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { initFileSync } from './services/mock/storage';
import './styles/tokens.css';
import './styles/global.css';

initFileSync()
  .then(() => import('./App'))
  .then(({ default: App }) => {
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <App />
      </StrictMode>
    );
  });
