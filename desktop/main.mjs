import { speakText, stopSpeech } from './speech.mjs';
import {
  app,
  BrowserWindow,
  Menu,
  protocol,
  session,
  dialog,
  ipcMain,
} from 'electron';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveAsset, contentType, isAppPage, CSP } from './security.mjs';
import { desktopText } from './text.mjs';
const here = path.dirname(fileURLToPath(import.meta.url));
const smoke = process.argv.includes('--wordnest-smoke');
if (smoke && process.env.WORDNEST_TEST_USER_DATA)
  app.setPath('userData', path.resolve(process.env.WORDNEST_TEST_USER_DATA));
app.setName('WordNest');
if (process.platform === 'win32') app.setAppUserModelId('vn.wordnest.desktop');
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'wordnest',
    privileges: { standard: true, secure: true, supportFetchAPI: true },
  },
]);
let window;
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => {
    if (window) {
      if (window.isMinimized()) window.restore();
      window.show();
      window.focus();
    } else app.emit('activate');
  });
  app
    .whenReady()
    .then(async () => {
      // getLocale() is only reliable once the app is ready.
      const text = desktopText(app.getLocale());
      ipcMain.handle('wordnest:speak', (event, word) => {
        if (
          event.sender !== window?.webContents ||
          event.senderFrame !== event.sender.mainFrame ||
          !isAppPage(event.senderFrame?.url)
        )
          return { ok: false, error: 'denied' };
        return speakText(
          word,
          smoke
            ? path.join(app.getPath('userData'), 'speech-test.wav')
            : undefined,
        );
      });
      protocol.handle('wordnest', async (request) => {
        const asset = resolveAsset(request.url, path.join(here, '../dist'));
        if (!asset || !['GET', 'HEAD'].includes(request.method))
          return new Response('Not found', { status: 404 });
        try {
          const body = await readFile(asset);
          return new Response(request.method === 'HEAD' ? null : body, {
            headers: {
              'Content-Type': contentType(asset),
              'Content-Security-Policy': CSP,
              'X-Content-Type-Options': 'nosniff',
            },
          });
        } catch {
          return new Response('Not found', { status: 404 });
        }
      });
      session.defaultSession.setPermissionRequestHandler(
        (_webContents, _permission, callback) => callback(false),
      );
      session.defaultSession.setPermissionCheckHandler(() => false);
      session.defaultSession.webRequest.onBeforeRequest((details, callback) =>
        callback({
          cancel: !/^(wordnest:|blob:|data:|devtools:)/.test(details.url),
        }),
      );
      session.defaultSession.on('will-download', (_event, item) => {
        item.setSaveDialogOptions({
          title: text.saveTitle,
          defaultPath: path.join(
            app.getPath('downloads'),
            path.basename(item.getFilename()),
          ),
        });
      });
      const createWindow = () => {
        window = new BrowserWindow({
          width: 1240,
          height: 850,
          minWidth: 760,
          minHeight: 620,
          title: 'WordNest',
          backgroundColor: '#f8f9fc',
          show: !smoke,
          icon: path.join(here, '../dist/wordnest-icon.png'),
          webPreferences: {
            preload: path.join(here, 'preload.cjs'),
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true,
            webSecurity: true,
            spellcheck: false,
            devTools: !app.isPackaged || smoke,
          },
        });
        window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
        window.webContents.on('will-navigate', (event, url) => {
          if (!isAppPage(url)) event.preventDefault();
        });
        window.webContents.on('will-attach-webview', (event) =>
          event.preventDefault(),
        );
        window.on('closed', () => {
          stopSpeech();
          window = undefined;
        });
        void window.loadURL('wordnest://app/');
      };
      Menu.setApplicationMenu(
        Menu.buildFromTemplate([
          ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []),
          {
            label: text.file,
            submenu: [
              {
                id: 'import-txt',
                label: text.importTxt,
                accelerator: 'CmdOrCtrl+O',
                click: () => {
                  if (!window) {
                    createWindow();
                    window.webContents.once('did-finish-load', () =>
                      window?.webContents.send('wordnest:import'),
                    );
                  } else window.webContents.send('wordnest:import');
                },
              },
              { type: 'separator' },
              process.platform === 'darwin'
                ? { label: text.closeWindow, role: 'close' }
                : { label: text.quit, role: 'quit' },
            ],
          },
          {
            label: text.edit,
            submenu: [
              { label: text.undo, role: 'undo' },
              { label: text.redo, role: 'redo' },
              { type: 'separator' },
              { label: text.cut, role: 'cut' },
              { label: text.copy, role: 'copy' },
              { label: text.paste, role: 'paste' },
              { label: text.selectAll, role: 'selectAll' },
            ],
          },
          {
            label: text.view,
            submenu: [
              { label: text.zoomIn, role: 'zoomIn' },
              { label: text.zoomOut, role: 'zoomOut' },
              { label: text.resetZoom, role: 'resetZoom' },
              { type: 'separator' },
              { label: text.fullscreen, role: 'togglefullscreen' },
            ],
          },
          ...(process.platform === 'darwin' ? [{ role: 'windowMenu' }] : []),
          {
            label: text.help,
            submenu: [
              {
                label: text.about,
                click: () => {
                  void dialog.showMessageBox({
                    type: 'info',
                    title: 'WordNest',
                    message: `WordNest ${app.getVersion()}`,
                    detail: text.aboutDetail,
                  });
                },
              },
            ],
          },
        ]),
      );
      createWindow();
      app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
      });
    })
    .catch((error) => {
      dialog.showErrorBox(
        desktopText(app.getLocale()).openFailed,
        error.message,
      );
      app.quit();
    });
}
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', stopSpeech);
