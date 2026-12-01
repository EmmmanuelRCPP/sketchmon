// Windows shell (spec section 9). Loads the built web app (copied into ./web) from disk and adds
// what a browser can't do: a native Save dialog for creature PNGs and a "Leave match?" prompt
// when the window is closed mid-match.

import { app, BrowserWindow, dialog, ipcMain, Menu, nativeImage, net, shell } from 'electron';
import { promises as fs } from 'node:fs';
import path from 'node:path';

const WEB_INDEX = path.join(__dirname, '..', 'web', 'index.html');
const BG = '#4a25a8'; // --color-bg in apps/web/src/theme/tokens.css

let win: BrowserWindow | null = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 640,
    title: 'Sketchmon',
    backgroundColor: BG,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  win.once('ready-to-show', () => win?.show());

  // Links to the outside world (e.g. a join link in the lobby) open in the real browser,
  // and the app window itself never navigates away from the bundled files.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file://')) {
      e.preventDefault();
      if (/^https?:\/\//.test(url)) void shell.openExternal(url);
    }
  });

  // The renderer cancels `beforeunload` while a match is running (lib/nativeShell.ts).
  // Ask the player; preventDefault() here means "ignore the cancel and close anyway".
  win.webContents.on('will-prevent-unload', (e) => {
    const choice = dialog.showMessageBoxSync(win!, {
      type: 'question',
      buttons: ['Leave match', 'Stay'],
      defaultId: 1,
      cancelId: 1,
      title: 'Sketchmon',
      message: 'Leave match?',
      detail: 'You will forfeit if you are not back within 15 seconds.',
    });
    if (choice === 0) e.preventDefault();
  });

  // Dev tools are handy while testing the release build: Ctrl+Shift+I.
  win.webContents.on('before-input-event', (_e, input) => {
    if (input.type === 'keyDown' && input.control && input.shift && input.key.toUpperCase() === 'I') {
      win?.webContents.toggleDevTools();
    }
  });

  void win.loadFile(WEB_INDEX);
  win.on('closed', () => (win = null));
}

/** Image bytes from a data: URL (offline mock, fresh drawings) or an http(s) URL (S3 presigned). */
async function fetchImage(url: string): Promise<Buffer> {
  const m = /^data:([^;,]+)?(;base64)?,(.*)$/s.exec(url);
  if (m) return m[2] ? Buffer.from(m[3]!, 'base64') : Buffer.from(decodeURIComponent(m[3]!));
  if (!/^https?:\/\//.test(url)) throw new Error('Unsupported image URL');
  const res = await net.fetch(url);
  if (!res.ok) throw new Error(`Download failed (${res.status})`);
  return Buffer.from(await res.arrayBuffer());
}

const isPng = (b: Buffer) => b.length > 8 && b.readUInt32BE(0) === 0x89504e47;
const isWebp = (b: Buffer) => b.length > 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP';

ipcMain.handle('save-image', async (_e, url: unknown, suggestedName: unknown) => {
  if (typeof url !== 'string' || typeof suggestedName !== 'string') throw new Error('Bad arguments');
  const safe = suggestedName.replace(/[<>:"/\\|?*\x00-\x1f]+/g, '_').replace(/\.png$/i, '') || 'sketchmon';

  const parent = BrowserWindow.getFocusedWindow() ?? win;
  const opts = {
    title: 'Save creature',
    defaultPath: path.join(app.getPath('pictures'), `${safe}.png`),
    filters: [{ name: 'PNG image', extensions: ['png'] }],
  };
  const { canceled, filePath } = parent ? await dialog.showSaveDialog(parent, opts) : await dialog.showSaveDialog(opts);
  if (canceled || !filePath) return { saved: false };

  // The renderer converts to PNG when it can (lib/platform.ts). If it couldn't, try here, and as
  // a last resort keep the original bytes under their real extension rather than a lying .png.
  let bytes = await fetchImage(url);
  let target = filePath;
  if (!isPng(bytes)) {
    const img = nativeImage.createFromBuffer(bytes);
    if (!img.isEmpty()) bytes = img.toPNG();
    else if (isWebp(bytes)) target = filePath.replace(/\.png$/i, '') + '.webp';
  }
  await fs.writeFile(target, bytes);
  return { saved: true, path: target };
});

// One instance only: a second launch focuses the existing window.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });
  Menu.setApplicationMenu(null);
  app.setAppUserModelId('com.sketchmon.app'); // taskbar grouping + notifications on Windows
  void app.whenReady().then(createWindow);
  app.on('window-all-closed', () => app.quit());
}
