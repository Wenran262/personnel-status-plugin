import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import { initI18n } from './i18n';

// Detect language from navigator
const lang = navigator.language?.startsWith('zh') ? 'zh'
  : navigator.language?.startsWith('ja') ? 'jp' : 'en';
initI18n(lang as any);

const root = ReactDOM.createRoot(
  document.getElementById('root') as HTMLElement
);
root.render(<App />);
