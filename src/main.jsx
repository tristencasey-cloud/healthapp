import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';

// Ask the browser not to clear the database when storage runs low
navigator.storage?.persist?.().catch(() => {});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
