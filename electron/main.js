const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { createServer } = require('./server');

let mainWindow = null;
let voicesRoot = '';
let httpServer = null;

function configPath() {
  return path.join(app.getPath('userData'), 'config.json');
}

function readConfig() {
  try {
    return JSON.parse(fs.readFileSync(configPath(), 'utf8'));
  } catch {
    return {};
  }
}

function writeConfig(patch) {
  const next = { ...readConfig(), ...patch };
  try {
    fs.mkdirSync(path.dirname(configPath()), { recursive: true });
    fs.writeFileSync(configPath(), JSON.stringify(next, null, 2), 'utf8');
  } catch {
    // 配置写入失败不影响使用
  }
  return next;
}

function isDir(p) {
  try {
    return fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
}

// 目录里有 manifest.json 或至少一个角色 meta.json 才算有效语音目录
function looksLikeVoices(dir) {
  if (!dir || !isDir(dir)) return false;
  try {
    if (fs.existsSync(path.join(dir, 'manifest.json'))) return true;
    return fs
      .readdirSync(dir, { withFileTypes: true })
      .some((d) => d.isDirectory() && fs.existsSync(path.join(dir, d.name, 'meta.json')));
  } catch {
    return false;
  }
}

function resolveVoicesRoot() {
  const saved = readConfig().voicesRoot;
  if (saved && looksLikeVoices(saved)) return saved;

  const exeDir = path.dirname(process.execPath);
  const appDir = app.getAppPath();
  const candidates = [
    process.env.WUWA_VOICES,
    path.join(exeDir, 'voices'),
    path.resolve(exeDir, '..', '..', 'voices'),
    path.resolve(appDir, 'voices'),
    path.resolve(appDir, '..', '..', 'voices'),
    path.join(process.cwd(), 'voices'),
  ];
  for (const c of candidates) {
    if (c && looksLikeVoices(c)) return c;
  }
  return path.join(exeDir, 'voices');
}

function createWindow(port) {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1080,
    minHeight: 660,
    title: 'WuWa Voice Manager',
    icon: path.join(__dirname, '..', 'app', 'icon.png'),
    frame: false,
    backgroundColor: '#f2f4f7',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.loadURL(`http://127.0.0.1:${port}/`);
  mainWindow.on('maximize', () => {
    if (mainWindow) mainWindow.webContents.send('window:state', true);
  });
  mainWindow.on('unmaximize', () => {
    if (mainWindow) mainWindow.webContents.send('window:state', false);
  });
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.setName('WuWa Voice Manager');

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  if (process.platform === 'win32') app.setAppUserModelId('com.wuwa.voicemanager');
  voicesRoot = resolveVoicesRoot();

  const appDir = path.join(app.getAppPath(), 'app');
  httpServer = createServer({ appDir, getVoicesRoot: () => voicesRoot });
  httpServer.listen(0, '127.0.0.1', () => {
    createWindow(httpServer.address().port);
  });

  ipcMain.handle('voices:get-root', () => voicesRoot);

  ipcMain.handle('window:minimize', () => {
    if (mainWindow) mainWindow.minimize();
  });

  ipcMain.handle('window:toggle-maximize', () => {
    if (!mainWindow) return false;
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
    return mainWindow.isMaximized();
  });

  ipcMain.handle('window:is-maximized', () => !!(mainWindow && mainWindow.isMaximized()));

  ipcMain.handle('window:close', () => {
    if (mainWindow) mainWindow.close();
  });

  ipcMain.handle('voices:choose-root', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: '选择语音文件夹',
      properties: ['openDirectory'],
      defaultPath: voicesRoot,
    });
    if (result.canceled || !result.filePaths.length) return null;
    const dir = result.filePaths[0];
    voicesRoot = dir;
    writeConfig({ voicesRoot: dir });
    return dir;
  });

  // 在资源管理器中定位语音文件
  ipcMain.handle('voices:reveal', (event, relPath) => {
    if (typeof relPath !== 'string' || !relPath) return false;
    const root = path.resolve(voicesRoot);
    const full = path.resolve(root, relPath);
    if (full !== root && !full.startsWith(root + path.sep)) return false;
    try {
      if (fs.existsSync(full)) {
        shell.showItemInFolder(full);
        return true;
      }
      const dir = path.dirname(full);
      if (fs.existsSync(dir)) {
        shell.openPath(dir);
        return true;
      }
    } catch {
      return false;
    }
    return false;
  });

  // 导出片段：选择保存位置
  ipcMain.handle('export:choose-path', async (event, options = {}) => {
    const format = options.format === 'mp3' ? 'mp3' : 'wav';
    const filters =
      format === 'mp3'
        ? [{ name: 'MP3 音频', extensions: ['mp3'] }]
        : [{ name: 'WAV 音频', extensions: ['wav'] }];
    const result = await dialog.showSaveDialog(mainWindow, {
      title: '导出语音片段',
      defaultPath: path.join(app.getPath('music'), options.defaultName || `clip.${format}`),
      filters,
      properties: ['showOverwriteConfirmation', 'createDirectory'],
    });
    if (result.canceled || !result.filePath) return null;
    return result.filePath;
  });

  // 导出片段：写入文件
  ipcMain.handle('export:write', (event, payload = {}) => {
    const filePath = payload.filePath;
    if (typeof filePath !== 'string' || !path.isAbsolute(filePath)) {
      return { ok: false, error: '保存路径无效' };
    }
    try {
      fs.writeFileSync(filePath, Buffer.from(payload.data || new Uint8Array()));
      return { ok: true, filePath };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0 && httpServer) {
      createWindow(httpServer.address().port);
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  if (httpServer) httpServer.close();
});
