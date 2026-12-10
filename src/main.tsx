import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErpProvider } from './context/ErpContext.tsx';
import { ErrorBoundary } from './components/common/ErrorBoundary.tsx';
import { PwaStatusBar } from './components/common/PwaStatusBar.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <ErpProvider>
        <App />
        <PwaStatusBar />
      </ErpProvider>
    </ErrorBoundary>
  </StrictMode>
);
