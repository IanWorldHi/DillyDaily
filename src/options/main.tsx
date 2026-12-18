import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../ui/fonts';
import '../ui/theme/themes.css';
import '../ui/base.css';
import { ErrorBoundary } from '../ui/components/ErrorBoundary';
import { ToastProvider } from '../ui/components/Toast';
import { OptionsApp } from './OptionsApp';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <ErrorBoundary>
        <ToastProvider>
          <OptionsApp />
        </ToastProvider>
      </ErrorBoundary>
    </StrictMode>,
  );
}
