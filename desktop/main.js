'use strict';

const {
  app,
  BrowserWindow,
  Menu,
  dialog,
  shell,
  session,
  powerSaveBlocker,
  ipcMain
} = require('electron');
const path = require('path');
const fs = require('fs');

const GAME_URL = 'https://zombie-survival-bodycam-ps2.onrender.com/';
const GAME_HOST = new URL(GAME_URL).hostname;
const GAME_PARTITION = 'persist:noite-na-mata';
const APP_TITLE = 'Noite na Mata — Bodycam PS2';
const IS_SMOKE = process.argv.includes('--smoke-test') || Boolean(process.env.ZS_SMOKE_OUT);
const IS_DEVTOOLS = process.env.ZS_DEVTOOLS === '1';
const SMOKE_OUT = process.env.ZS_SMOKE_OUT || '';
const SMOKE_TIMEOUT_MS = 90000;

const ALLOWED_PERMISSIONS = new Set([
  'fullscreen',
  'pointerLock',
  'clipboard-sanitized-write'
]);

const NOTIFY_COMBOS = new Set(['Ctrl+W', 'Ctrl+R', 'F5', 'Ctrl+Shift+W']);

let mainWindow = null;
let isQuitting = false;
let smokeDone = false;
let smokeTimer = null;
let blockedKeys = [];
let lastBlockToastAt = 0;
let offlineShown = false;
let powerBlockerId = null;

app.setName('Noite na Mata');
app.setAppUserModelId('com.matheusmonteroggo.noitenamata');

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('ignore-gpu-blocklist');

function writeSmoke(data) {
  if (!IS_SMOKE) return;
  const out = SMOKE_OUT || path.join(app.getPath('userData'), 'smoke-result.json');
  try {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, JSON.stringify(data, null, 2), 'utf8');
  } catch (error) {
    try {
      fs.writeFileSync(path.join(app.getPath('temp'), 'noite-na-mata-smoke-error.txt'), String(error), 'utf8');
    } catch {
      // last resort: nothing else we can do
    }
  }
}

function quitSmoke(data) {
  if (smokeDone) return;
  smokeDone = true;
  if (smokeTimer) {
    clearTimeout(smokeTimer);
    smokeTimer = null;
  }
  writeSmoke(data);
  isQuitting = true;
  app.quit();
}

function isGameUrl(rawUrl) {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.hostname === GAME_HOST || parsed.hostname.endsWith('.onrender.com');
  } catch {
    return false;
  }
}

function allowsMediaPermission(requestingUrl, details) {
  if (!isGameUrl(requestingUrl)) return false;

  const mediaTypes = Array.isArray(details?.mediaTypes) ? details.mediaTypes : null;
  if (mediaTypes && mediaTypes.length > 0) {
    // Voz 3D precisa apenas de audio; camera continua bloqueada.
    return mediaTypes.includes('audio') && !mediaTypes.includes('video');
  }

  return details?.mediaType !== 'video';
}

function comboOf(input) {
  const parts = [];
  if (input.control || input.meta) parts.push('Ctrl');
  if (input.alt) parts.push('Alt');
  if (input.shift) parts.push('Shift');
  let key = input.key || '';
  if (key === ' ') key = 'Space';
  if (key.length === 1) key = key.toUpperCase();
  parts.push(key);
  return parts.join('+');
}

function recordBlocked(event, input) {
  event.preventDefault();
  const combo = comboOf(input);
  blockedKeys.push(combo);
  if (blockedKeys.length > 60) blockedKeys.shift();

  if (!IS_SMOKE && NOTIFY_COMBOS.has(combo) && Date.now() - lastBlockToastAt > 4000) {
    lastBlockToastAt = Date.now();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send(
        'shell:toast',
        'Atalho do navegador desativado. Pressione Alt para abrir o menu do jogo.'
      );
    }
  }
}

function isBlockedShortcut(input) {
  if (input.type === 'mouseWheel') {
    return Boolean(input.control || input.meta);
  }
  if (input.type !== 'keyDown') return false;

  const key = (input.key || '').toLowerCase();
  const ctrl = Boolean(input.control || input.meta);
  const shift = Boolean(input.shift);
  const alt = Boolean(input.alt);

  // Ctrl+Shift+Q is handled before this function (quit confirmation).
  if (ctrl && shift) {
    return key !== 'v';
  }

  if (ctrl) {
    const blocked = [
      'w', 'r', 't', 'n', 'p', 's', 'o', 'u', 'j', 'h', 'd', 'l', 'g',
      'f', 'q', 'e', 'k', '0', '=', '+', '-', 'tab', 'pageup', 'pagedown'
    ];
    if (blocked.includes(key)) return true;
  }

  if (alt && ['left', 'right', 'home'].includes(key)) return true;

  return ['f3', 'f5', 'f6', 'f7', 'f10', 'f11', 'f12'].includes(key);
}

function resetZoom() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.setZoomFactor(1);
  mainWindow.webContents.setVisualZoomLevelLimits(1, 1).catch(() => {});
}

function requestQuit() {
  if (isQuitting) return;
  if (!mainWindow || mainWindow.isDestroyed()) {
    app.quit();
    return;
  }

  const choice = dialog.showMessageBoxSync(mainWindow, {
    type: 'question',
    buttons: ['Sair do jogo', 'Continuar jogando'],
    defaultId: 1,
    cancelId: 1,
    noLink: true,
    title: 'Sair do jogo',
    message: 'Deseja realmente sair?',
    detail:
      'O progresso da partida atual não é salvo. O progresso permanente (XP, perks, skins e diários) continua salvo neste computador.'
  });

  if (choice === 0) {
    isQuitting = true;
    app.quit();
  }
}

function showOffline(errorCode, errorDescription) {
  if (!mainWindow || mainWindow.isDestroyed() || offlineShown) return;
  offlineShown = true;
  mainWindow
    .loadFile(path.join(__dirname, 'offline.html'), {
      query: {
        code: String(errorCode || ''),
        desc: String(errorDescription || '')
      }
    })
    .catch(() => {});
}

function loadGame() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  offlineShown = false;
  mainWindow.loadURL(GAME_URL).catch(() => {
    // did-fail-load handles the visible error state.
  });
}

function attachWebContentsHandlers(win) {
  const wc = win.webContents;

  wc.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      shell.openExternal(url).catch(() => {});
    }
    return { action: 'deny' };
  });

  const guardNavigation = (event, url) => {
    if (url.startsWith('file://')) return;
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      event.preventDefault();
      return;
    }
    if (parsed.hostname === GAME_HOST) return;
    event.preventDefault();
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      shell.openExternal(url).catch(() => {});
    }
  };

  wc.on('will-navigate', guardNavigation);
  wc.on('will-redirect', guardNavigation);

  wc.on('context-menu', (event) => event.preventDefault());

  wc.on('zoom-changed', () => resetZoom());

  wc.on('before-input-event', (event, input) => {
    if (input.type === 'mouseWheel') {
      if (input.control || input.meta) recordBlocked(event, input);
      return;
    }
    if (input.type !== 'keyDown') return;

    const key = (input.key || '').toLowerCase();
    const ctrl = Boolean(input.control || input.meta);
    const shift = Boolean(input.shift);

    if (ctrl && shift && key === 'q') {
      event.preventDefault();
      if (!IS_SMOKE) requestQuit();
      return;
    }

    if (!IS_DEVTOOLS && (key === 'f12' || (ctrl && shift && ['i', 'j', 'c'].includes(key)))) {
      recordBlocked(event, input);
      return;
    }

    if (isBlockedShortcut(input)) {
      recordBlocked(event, input);
    }
  });

  wc.on('did-finish-load', () => {
    const url = wc.getURL();
    if (!url.startsWith('http')) return;

    if (IS_SMOKE) {
      runSmokeChecks();
      return;
    }

    wc.send(
      'shell:toast',
      'Modo desktop ativo • Alt abre o menu • Ctrl+Shift+Q sai do jogo'
    );
  });

  wc.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    if (!isMainFrame) return;
    if (errorCode === -3) return;
    if (!validatedURL || !validatedURL.startsWith('http')) return;

    if (IS_SMOKE) {
      quitSmoke({
        ok: false,
        error: 'did-fail-load',
        errorCode,
        errorDescription,
        url: validatedURL,
        blockedKeys: blockedKeys.slice()
      });
      return;
    }

    showOffline(errorCode, errorDescription);
  });

  wc.on('render-process-gone', (_event, details) => {
    if (IS_SMOKE) {
      quitSmoke({
        ok: false,
        error: 'render-process-gone',
        details,
        blockedKeys: blockedKeys.slice()
      });
      return;
    }
    showOffline('CRASH', `O renderizador do jogo parou (${details.reason}).`);
  });

  wc.setVisualZoomLevelLimits(1, 1).catch(() => {});
}

async function runSmokeChecks() {
  if (smokeDone || !mainWindow || mainWindow.isDestroyed()) return;

  const wc = mainWindow.webContents;
  let info = {};

  try {
    info = await wc.executeJavaScript(`(() => ({
      title: document.title,
      url: location.href,
      hasCanvas: Boolean(document.querySelector('canvas')),
      hasGameShell: Boolean(window.gameShell && window.gameShell.isDesktop),
      hasShellHost: Boolean(document.getElementById('__noite_shell_host__')),
      bodyText: document.body ? document.body.innerText.replace(/\\s+/g, ' ').slice(0, 180) : ''
    }))()`);
  } catch (error) {
    info = { evalError: String(error) };
  }

  const micTestEnabled = process.env.ZS_MIC_TEST === '1';
  let mic = { supported: false, permission: 'unknown', capture: 'skipped' };
  try {
    mic = await wc.executeJavaScript(`(async () => {
      const out = {
        supported: Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
        permission: 'unknown',
        capture: 'skipped'
      };
      try {
        const status = await navigator.permissions.query({ name: 'microphone' });
        out.permission = status.state;
      } catch (error) {
        out.permission = 'query-failed:' + error.name;
      }
      if (out.supported && ${micTestEnabled ? 'true' : 'false'}) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          out.capture = 'ok';
          out.audioTracks = stream.getAudioTracks().length;
          stream.getTracks().forEach((track) => track.stop());
        } catch (error) {
          out.capture = error.name + ': ' + error.message;
        }
      }
      return out;
    })()`);
  } catch (error) {
    mic = { supported: false, permission: 'eval-error', capture: String(error) };
  }

  const blockedBefore = blockedKeys.length;

  const send = (keyCode, modifiers = []) => {
    wc.sendInputEvent({ type: 'keyDown', keyCode, modifiers });
    wc.sendInputEvent({ type: 'keyUp', keyCode, modifiers });
  };

  send('W', ['control']);
  send('R', ['control']);
  send('F5');

  await new Promise((resolve) => setTimeout(resolve, 1200));

  const alive = Boolean(mainWindow && !mainWindow.isDestroyed());
  const blockedNow = blockedKeys.length;

  quitSmoke({
    ok: alive && blockedNow >= blockedBefore + 3,
    ...info,
    mic,
    windowAlive: alive,
    blockedBefore,
    blockedAfter: blockedNow,
    blockedKeys: blockedKeys.slice(),
    checkedAt: new Date().toISOString()
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 720,
    minWidth: 960,
    minHeight: 540,
    show: false,
    frame: false,
    fullscreen: !IS_SMOKE,
    backgroundColor: '#050805',
    title: APP_TITLE,
    icon: path.join(__dirname, 'build', 'icon.ico'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      partition: GAME_PARTITION,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: false,
      spellcheck: false,
      devTools: IS_DEVTOOLS,
      backgroundThrottling: false
    }
  });

  mainWindow.setMenuBarVisibility(false);
  attachWebContentsHandlers(mainWindow);

  mainWindow.on('close', (event) => {
    if (IS_SMOKE) return;
    if (isQuitting) return;
    event.preventDefault();
    requestQuit();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
    if (IS_SMOKE && !smokeDone) {
      smokeDone = true;
      writeSmoke({
        ok: false,
        error: 'window-closed-before-smoke-complete',
        blockedKeys: blockedKeys.slice()
      });
      app.quit();
    }
  });

  mainWindow.once('ready-to-show', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (!IS_SMOKE) {
      mainWindow.show();
      setTimeout(loadGame, 300);
    }
  });

  if (IS_SMOKE) {
    loadGame();
    return;
  }

  mainWindow.loadFile(path.join(__dirname, 'splash.html')).catch(() => {});
}

function registerIpcHandlers() {
  ipcMain.on('shell:quit', () => requestQuit());

  ipcMain.on('shell:retry', () => {
    loadGame();
  });

  ipcMain.on('shell:minimize', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.minimize();
    }
  });

  ipcMain.on('shell:open-browser', () => {
    shell.openExternal(GAME_URL).catch(() => {});
  });
}

function configureSession(gameSession) {
  gameSession.setPermissionRequestHandler((webContents, permission, callback, details) => {
    if (permission === 'media') {
      callback(allowsMediaPermission(webContents?.getURL?.(), details));
      return;
    }
    callback(ALLOWED_PERMISSIONS.has(permission));
  });

  gameSession.setPermissionCheckHandler((webContents, permission, requestingOrigin, details) => {
    if (permission === 'media') {
      const origin = requestingOrigin || details?.requestingUrl || webContents?.getURL?.();
      return allowsMediaPermission(origin, details);
    }
    return ALLOWED_PERMISSIONS.has(permission);
  });

  gameSession.on('will-download', (event, item) => {
    event.preventDefault();
    const url = item.getURL();
    if (url.startsWith('http://') || url.startsWith('https://')) {
      shell.openExternal(url).catch(() => {});
    }
  });
}

const gotSingleInstanceLock = IS_SMOKE ? true : app.requestSingleInstanceLock();

if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });

  app.on('web-contents-created', (_event, contents) => {
    contents.on('will-attach-webview', (event) => event.preventDefault());
  });

  app.on('before-quit', () => {
    isQuitting = true;
  });

  app.on('will-quit', () => {
    if (powerBlockerId !== null) {
      powerSaveBlocker.stop(powerBlockerId);
      powerBlockerId = null;
    }
  });

  app.on('window-all-closed', () => {
    if (!IS_SMOKE) app.quit();
  });

  app.on('activate', () => {
    if (!mainWindow) createWindow();
  });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    registerIpcHandlers();
    configureSession(session.fromPartition(GAME_PARTITION));
    createWindow();

    if (!IS_SMOKE) {
      powerBlockerId = powerSaveBlocker.start('prevent-display-sleep');
    } else {
      smokeTimer = setTimeout(() => {
        quitSmoke({
          ok: false,
          error: 'smoke-timeout',
          blockedKeys: blockedKeys.slice()
        });
      }, SMOKE_TIMEOUT_MS);
    }
  });
}
