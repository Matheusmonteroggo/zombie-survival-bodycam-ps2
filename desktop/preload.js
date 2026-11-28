'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('gameShell', {
  isDesktop: true,
  quit: () => ipcRenderer.send('shell:quit'),
  retry: () => ipcRenderer.send('shell:retry'),
  minimize: () => ipcRenderer.send('shell:minimize'),
  openInBrowser: () => ipcRenderer.send('shell:open-browser')
});

const isRemotePage = location.protocol === 'http:' || location.protocol === 'https:';

let overlayHost = null;
let bar = null;
let toast = null;
let hideTimer = null;
let toastTimer = null;
let pendingToast = null;

function showBar() {
  if (!bar) return;
  bar.classList.add('show');
  clearTimeout(hideTimer);
  hideTimer = setTimeout(hideBar, 3500);
}

function hideBar() {
  if (!bar) return;
  bar.classList.remove('show');
  clearTimeout(hideTimer);
  hideTimer = null;
}

function showToast(message, duration = 4200) {
  if (!toast) {
    pendingToast = message;
    return;
  }
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    if (toast) toast.classList.remove('show');
  }, duration);
}

function injectOverlay() {
  if (overlayHost || !document.documentElement) return;

  const host = document.createElement('div');
  host.id = '__noite_shell_host__';
  host.style.cssText =
    'all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none;';

  const shadow = host.attachShadow({ mode: 'closed' });

  const style = document.createElement('style');
  style.textContent = `
    :host { all: initial; }
    .bar {
      position: fixed;
      top: 12px;
      left: 50%;
      transform: translate(-50%, -160%);
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 6px 8px 6px 12px;
      border-radius: 999px;
      background: rgba(5, 12, 8, 0.92);
      border: 1px solid rgba(88, 255, 138, 0.35);
      box-shadow: 0 10px 40px rgba(0, 0, 0, 0.55), inset 0 0 18px rgba(88, 255, 138, 0.06);
      color: #d8ffe4;
      font: 600 12px/1.2 "Segoe UI", system-ui, sans-serif;
      letter-spacing: 0.04em;
      pointer-events: auto;
      opacity: 0;
      transition: transform 0.18s ease, opacity 0.18s ease;
      user-select: none;
      white-space: nowrap;
    }
    .bar.show {
      transform: translate(-50%, 0);
      opacity: 1;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 7px;
      padding-right: 4px;
      color: #9dffb8;
      font-size: 11px;
      letter-spacing: 0.12em;
    }
    .dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #ff3b3b;
      box-shadow: 0 0 8px #ff3b3b;
    }
    button {
      appearance: none;
      border: 1px solid rgba(120, 255, 150, 0.22);
      background: rgba(255, 255, 255, 0.04);
      color: #cfeeda;
      padding: 5px 10px;
      border-radius: 999px;
      font: 600 11px/1 "Segoe UI", system-ui, sans-serif;
      cursor: pointer;
    }
    button:hover {
      background: rgba(120, 255, 150, 0.14);
      border-color: rgba(120, 255, 150, 0.55);
    }
    button.danger {
      color: #ffd6d6;
      border-color: rgba(255, 90, 90, 0.3);
    }
    button.danger:hover {
      background: rgba(255, 60, 60, 0.18);
      border-color: rgba(255, 90, 90, 0.7);
    }
    .toast {
      position: fixed;
      left: 50%;
      bottom: 26px;
      transform: translate(-50%, 16px);
      max-width: min(90vw, 620px);
      padding: 10px 16px;
      border-radius: 8px;
      background: rgba(5, 12, 8, 0.92);
      border: 1px solid rgba(88, 255, 138, 0.25);
      color: #bfffd0;
      font: 500 12px/1.4 "Segoe UI", system-ui, sans-serif;
      text-align: center;
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.25s ease, transform 0.25s ease;
      box-shadow: 0 12px 40px rgba(0, 0, 0, 0.5);
    }
    .toast.show {
      opacity: 1;
      transform: translate(-50%, 0);
    }
    @media (prefers-reduced-motion: reduce) {
      .bar, .toast { transition: none; }
    }
  `;

  const barElement = document.createElement('div');
  barElement.className = 'bar';
  barElement.innerHTML = `
    <span class="brand"><span class="dot"></span>NOITE NA MATA</span>
    <button type="button" data-action="minimize">Minimizar</button>
    <button type="button" data-action="browser">Navegador</button>
    <button type="button" class="danger" data-action="quit">Sair</button>
  `;

  const toastElement = document.createElement('div');
  toastElement.className = 'toast';

  shadow.append(style, barElement, toastElement);
  document.documentElement.appendChild(host);

  overlayHost = host;
  bar = barElement;
  toast = toastElement;

  barElement.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const action = button.dataset.action;
    if (action === 'quit') ipcRenderer.send('shell:quit');
    else if (action === 'minimize') ipcRenderer.send('shell:minimize');
    else if (action === 'browser') ipcRenderer.send('shell:open-browser');
    hideBar();
  });

  document.addEventListener(
    'mousemove',
    (event) => {
      if (event.clientY <= 10) showBar();
    },
    { passive: true }
  );

  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Alt' && !event.repeat) showBar();
    },
    true
  );

  if (pendingToast) {
    const queued = pendingToast;
    pendingToast = null;
    showToast(queued);
  }

  showToast('Modo desktop ativo • Alt abre o menu • Ctrl+Shift+Q sai do jogo', 6000);
}

if (isRemotePage) {
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', injectOverlay, { once: true });
  } else {
    injectOverlay();
  }
}

ipcRenderer.on('shell:toast', (_event, message) => {
  showToast(String(message || ''));
});
