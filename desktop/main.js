import { app, BrowserWindow, Tray, Menu, globalShortcut, shell, ipcMain, dialog, Notification, } from 'electron';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { fork } from 'child_process';
import http from 'http';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
let mainWindow = null;
let tray = null;
let serverProcess = null;
let serverPort = 8080;
let authToken = '';
// GAP D-04: Single Instance Lock
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
    console.log('Another BigCode Desktop instance is already running. Quitting new instance.');
    app.quit();
}
else {
    app.on('second-instance', () => {
        if (mainWindow) {
            if (mainWindow.isMinimized())
                mainWindow.restore();
            mainWindow.show();
            mainWindow.focus();
        }
    });
}
function getBigCodeDir() {
    const dir = process.env.BIGCODE_DATA_DIR || path.join(os.homedir(), '.bigcode');
    if (!fs.existsSync(dir)) {
        try {
            fs.mkdirSync(dir, { recursive: true });
        }
        catch (e) { }
    }
    return dir;
}
function readAuthToken() {
    try {
        const homeTokenFile = path.join(getBigCodeDir(), '.act-token');
        if (fs.existsSync(homeTokenFile)) {
            return fs.readFileSync(homeTokenFile, 'utf-8').trim();
        }
        const tokenFile = path.resolve(process.cwd(), '.act-token');
        if (fs.existsSync(tokenFile)) {
            return fs.readFileSync(tokenFile, 'utf-8').trim();
        }
    }
    catch (e) {
        console.error('Error reading .act-token file:', e);
    }
    return '';
}
function readServerPort() {
    try {
        const homePortFile = path.join(getBigCodeDir(), '.act-port');
        if (fs.existsSync(homePortFile)) {
            const portStr = fs.readFileSync(homePortFile, 'utf-8').trim();
            const parsed = parseInt(portStr, 10);
            if (!isNaN(parsed) && parsed > 0) {
                return parsed;
            }
        }
        const portFile = path.resolve(process.cwd(), '.act-port');
        if (fs.existsSync(portFile)) {
            const portStr = fs.readFileSync(portFile, 'utf-8').trim();
            const parsed = parseInt(portStr, 10);
            if (!isNaN(parsed) && parsed > 0) {
                return parsed;
            }
        }
    }
    catch (e) {
        console.error('Error reading .act-port file:', e);
    }
    return 8080;
}
// GAP D-01: Active Retry Polling Loop instead of fixed 1500ms timeout
function pollServerReady(port, maxRetries = 150, intervalMs = 100) {
    return new Promise((resolve) => {
        let retries = 0;
        const check = () => {
            retries++;
            const req = http.get(`http://localhost:${port}/api/agents`, (res) => {
                if (res.statusCode === 200 || res.statusCode === 401) {
                    resolve(true);
                }
                else if (retries < maxRetries) {
                    setTimeout(check, intervalMs);
                }
                else {
                    resolve(false);
                }
            });
            req.on('error', () => {
                if (retries < maxRetries) {
                    setTimeout(check, intervalMs);
                }
                else {
                    resolve(false);
                }
            });
            req.end();
        };
        check();
    });
}
import crypto from 'crypto';
function startBackendServer() {
    return new Promise(async (resolve) => {
        const serverScript = path.resolve(__dirname, '../dist/server/index.js');
        const dataDir = getBigCodeDir();
        let token = readAuthToken();
        if (!token) {
            token = crypto.randomBytes(16).toString('hex');
            try {
                fs.writeFileSync(path.join(dataDir, '.act-token'), token, { mode: 0o600 });
            }
            catch (e) { }
        }
        authToken = token;
        if (fs.existsSync(serverScript)) {
            console.log(`Starting embedded BigCode server daemon from ${serverScript}...`);
            serverProcess = fork(serverScript, [], {
                env: {
                    ...process.env,
                    NODE_ENV: 'production',
                    DESKTOP_APP: 'true',
                    ACT_TOKEN: token,
                    BIGCODE_DATA_DIR: dataDir,
                },
                detached: true, // Creates separate process group for clean tree kill
                stdio: 'inherit',
            });
            // Poll until server port is active
            let port = readServerPort();
            const ready = await pollServerReady(port, 150, 100);
            if (!ready) {
                console.warn(`Server polling timed out on port ${port}. Reading fallback port...`);
                port = readServerPort();
            }
            serverPort = port;
            authToken = readAuthToken();
            console.log(`BigCode server ready on port ${serverPort} (Auth Token Length: ${authToken.length})`);
            resolve(serverPort);
        }
        else {
            console.warn(`Server script not found at ${serverScript}. Falling back to default port 8080.`);
            authToken = readAuthToken();
            resolve(8080);
        }
    });
}
async function createWindow() {
    const port = await startBackendServer();
    mainWindow = new BrowserWindow({
        width: 1400,
        height: 900,
        minWidth: 900,
        minHeight: 600,
        title: 'BigCode — Multi-Agent AI Terminal Cockpit',
        backgroundColor: '#0f1419',
        icon: path.resolve(__dirname, '../logo.png'),
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true,
        },
    });
    const appUrl = `http://localhost:${port}`;
    console.log(`Loading BigCode desktop interface from ${appUrl}`);
    mainWindow.loadURL(appUrl);
    // External links open in system default browser
    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
        if (url.startsWith('http:') || url.startsWith('https:')) {
            shell.openExternal(url);
            return { action: 'deny' };
        }
        return { action: 'allow' };
    });
    mainWindow.on('closed', () => {
        mainWindow = null;
    });
}
function createTray() {
    const iconPath = path.resolve(__dirname, '../logo.png');
    if (fs.existsSync(iconPath)) {
        tray = new Tray(iconPath);
        const contextMenu = Menu.buildFromTemplate([
            { label: 'Open BigCode Cockpit', click: () => mainWindow?.show() },
            { type: 'separator' },
            { label: `Server Port: ${serverPort}`, enabled: false },
            { label: 'Quit BigCode', click: () => app.quit() },
        ]);
        tray.setToolTip('BigCode AI Terminal Cockpit');
        tray.setContextMenu(contextMenu);
    }
}
// GAP D-07: Handle IPC Native Dialog & Notification Handlers
ipcMain.handle('dialog:selectDirectory', async () => {
    if (!mainWindow)
        return null;
    const result = await dialog.showOpenDialog(mainWindow, {
        properties: ['openDirectory'],
    });
    if (result.canceled || result.filePaths.length === 0) {
        return null;
    }
    return result.filePaths[0];
});
ipcMain.handle('notification:show', async (_, { title, body }) => {
    if (Notification.isSupported()) {
        new Notification({ title, body, icon: path.resolve(__dirname, '../logo.png') }).show();
        return true;
    }
    return false;
});
app.whenReady().then(async () => {
    await createWindow();
    createTray();
    // GAP D-10: Global Hotkey Fallback Registration
    const hotkey = process.platform === 'darwin' ? 'Command+Shift+B' : 'Control+Alt+B';
    const registered = globalShortcut.register(hotkey, () => {
        if (mainWindow) {
            if (mainWindow.isVisible() && mainWindow.isFocused()) {
                mainWindow.hide();
            }
            else {
                mainWindow.show();
                mainWindow.focus();
            }
        }
    });
    if (!registered) {
        console.warn(`Global hotkey ${hotkey} registration failed. Shortcut may be bound by another app.`);
    }
});
app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});
app.on('activate', () => {
    if (mainWindow === null) {
        createWindow();
    }
});
// GAP D-03: Process Group Tree Cleanup (Kill child PTY processes on quit)
function killServerProcessGroup() {
    if (serverProcess && serverProcess.pid) {
        console.log(`Cleaning up server process group PID: ${serverProcess.pid}...`);
        try {
            if (process.platform !== 'win32') {
                // Kill process group
                process.kill(-serverProcess.pid, 'SIGKILL');
            }
            else {
                serverProcess.kill('SIGTERM');
            }
        }
        catch (e) {
            console.error('Error killing server process group:', e);
        }
        serverProcess = null;
    }
}
app.on('before-quit', () => {
    killServerProcessGroup();
});
app.on('will-quit', () => {
    globalShortcut.unregisterAll();
    killServerProcessGroup();
});
