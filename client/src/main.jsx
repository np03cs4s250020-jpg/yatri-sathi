import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/bricolage-grotesque/opsz.css';
import '@fontsource-variable/geist';
import '@fontsource/anek-devanagari/500.css';
import '@fontsource/anek-devanagari/700.css';
import './index.css';
import App from './App.jsx';
import MotionProvider from './components/motion/MotionProvider.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <MotionProvider>
      <App />
    </MotionProvider>
  </StrictMode>,
);
