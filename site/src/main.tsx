import React from 'react';
import ReactDOM from 'react-dom/client';
/* 样式先于组件注入：组件模块（App → Hall）会在自己的顶部 import 页面 CSS，
   若 App 排在前面，页面 CSS 就会压过原语，覆写方向反了。 */
import './styles/tokens.css';
import './styles/base.css';
/* 原语排在页面样式之前：页面只允许覆写密度与区色，不允许重写几何 */
import './ui/components.css';
import App from './App';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
