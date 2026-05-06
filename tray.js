const SysTray = require('systray2').default;
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');

let botProcess = null;
let isBotRunning = false;

// Pastikan file log tersedia
const logFile = path.join(__dirname, 'bot.log');
const out = fs.openSync(logFile, 'a');

const startBot = () => {
    if (isBotRunning) return;
    botProcess = spawn('node', ['index.js'], {
        cwd: __dirname,
        stdio: ['ignore', out, out] // Redirect stdout & stderr ke bot.log, bukan ke terminal
    });

    isBotRunning = true;
    updateTrayMenu();
};

const stopBot = () => {
    if (!isBotRunning) return;
    if (botProcess) {
        botProcess.kill();
        botProcess = null;
    }
    isBotRunning = false;
    updateTrayMenu();
};

// Gunakan file icon.ico yang baru saja dibuat
const iconPath = path.join(__dirname, 'icon.ico');

let systray = null;

const updateTrayMenu = () => {
    if (!systray) return;

    systray.sendAction({
        type: 'update-item',
        item: {
            title: isBotRunning ? "✅ Bot Aktif (Stop)" : "🔴 Bot Berhenti (Start)",
            tooltip: "Klik untuk ubah status",
            checked: false,
            enabled: true
        },
        seq_id: 0
    });
};

const initTray = async () => {
    systray = new SysTray({
        menu: {
            // Judul di tray icon
            icon: iconPath, // Path ke file .ico
            title: "WaResiBot",
            tooltip: "WhatsApp Resi & Stok Bot",
            items: [
                {
                    title: "✅ Bot Aktif (Stop)",
                    tooltip: "Klik untuk Mematikan atau Menyalakan Bot",
                    checked: false,
                    enabled: true
                },
                {
                    title: "Buka Log Bot",
                    tooltip: "Buka file catatan terminal",
                    checked: false,
                    enabled: true
                },
                {
                    title: "Keluar (Exit)",
                    tooltip: "Matikan bot dan tutup tray",
                    checked: false,
                    enabled: true
                }
            ]
        },
        debug: false,
        copyDir: true // copy to appData to prevent permission issue
    });

    systray.onClick(action => {
        if (action.seq_id === 0) { // Tombol Start/Stop
            if (isBotRunning) {
                stopBot();
            } else {
                startBot();
            }
        } else if (action.seq_id === 1) { // Buka Log
            spawn('notepad', [logFile], { detached: true });
        } else if (action.seq_id === 2) { // Exit
            stopBot();
            systray.kill();
            process.exit(0);
        }
    });

    // Wait for the tray to be strictly initialized by OS before firing updates
    await systray.ready();
    console.log("Tray initialized!");
    startBot(); // Auto start saat di run
};

// Catch kill signals
process.on('SIGINT', () => {
    stopBot();
    if (systray) systray.kill();
    process.exit(0);
});

initTray().catch(console.error);
