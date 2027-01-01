import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import './index.css';
import App from './App.jsx';
import { SessionProvider } from './lib/session.jsx';
import { initTheme, ToastProvider } from './ui.jsx';

initTheme();
createRoot(document.getElementById('root')).render(
  <BrowserRouter><SessionProvider><ToastProvider><App /></ToastProvider></SessionProvider></BrowserRouter>,
);
