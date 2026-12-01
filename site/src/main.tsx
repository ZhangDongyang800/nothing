import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
/* 令牌最先注入：后面所有样式（base → hall → games）只读 --tx-* / 兼容别名 */
import './styles/tokens.css';
import './styles/base.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
