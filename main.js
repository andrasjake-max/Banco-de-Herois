const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

// Ensure library directory exists
const libraryPath = path.join(path.dirname(process.execPath), 'library');
if (!fs.existsSync(libraryPath)) {
    // Attempt typically in root first for dev, validation needed on build but simple check covers most
    if (process.env.NODE_ENV === 'development' || !app.isPackaged) {
        const devLib = path.join(__dirname, 'library');
        if (!fs.existsSync(devLib)) fs.mkdirSync(devLib);
    } else {
        fs.mkdirSync(libraryPath);
    }
}

function getLibraryPath() {
    return app.isPackaged
        ? path.join(path.dirname(process.execPath), 'library')
        : path.join(__dirname, 'library');
}

function createWindow() {
    const win = new BrowserWindow({
        width: 1200,
        height: 800,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js')
        },
    });

    win.loadFile('index.html');
}

// --- IPC Handlers ---

ipcMain.handle('lib:list', async () => {
    const dir = getLibraryPath();
    if (!fs.existsSync(dir)) fs.mkdirSync(dir);


    try {
        const files = await fs.promises.readdir(dir);
        const jsonFiles = files.filter(f => f.endsWith('.json'));
        const heroes = [];
        for (const file of jsonFiles) {
            try {
                const content = await fs.promises.readFile(path.join(dir, file), 'utf-8');
                const data = JSON.parse(content);
                // Attach filename for reference
                data.filename = file;
                heroes.push(data);
            } catch (e) {
                console.error(`Error reading ${file}:`, e);
            }
        }
        return heroes;
    } catch (err) {
        console.error("List error:", err);
        return [];
    }
});

ipcMain.handle('lib:save', async (event, { filename, data }) => {
    const dir = getLibraryPath();
    if (!fs.existsSync(dir)) fs.mkdirSync(dir);

    const safeName = filename.replace(/[^a-z0-9\u00C0-\u00FF \-_]/gi, '_');
    const fullPath = path.join(dir, `${safeName}.json`);

    await fs.promises.writeFile(fullPath, JSON.stringify(data, null, 2));
    return { success: true, filename: `${safeName}.json`, fullPath };
});

ipcMain.handle('lib:delete', async (event, filename) => {
    const dir = getLibraryPath();
    const fullPath = path.join(dir, filename);
    if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
        return true;
    }
    return false;
});

app.whenReady().then(() => {
    createWindow();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});
