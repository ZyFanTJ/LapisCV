import serifCSS from '../styles/serif/vscode.css?raw';
import classicCSS from '../styles/classic/vscode.css?raw';
import { renderResumeMarkdown } from './domain.js';

// A template owns its presentation and its conversion from structured material.
// Additional formats can register a different render function here.
export const TEMPLATES = [
  { id: 'serif', name: '典雅 Serif', description: '衬线标题 · 左对齐 · 适合研究与技术经历', css: serifCSS, render: renderResumeMarkdown },
  { id: 'classic', name: '经典 Classic', description: '无衬线标题 · 居中信息 · 简洁正式', css: classicCSS, render: renderResumeMarkdown },
];
export const getTemplate = (id) => TEMPLATES.find((template) => template.id === id) || TEMPLATES[0];
