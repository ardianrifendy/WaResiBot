const qrcode = require('qrcode-terminal');
const { Client, LocalAuth } = require('whatsapp-web.js');

const client = new Client({
    authStrategy: new LocalAuth({ dataPath: './.wwebjs_auth' }),
    puppeteer: {
        headless: true,
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-accelerated-2d-canvas',
            '--no-first-run',
            '--disable-gpu'
        ]
    },
    webVersionCache: {
        type: 'local',
    }
});

// Event: QR Code received
client.on('qr', (qr) => {
    console.log('Scan QR Code ini untuk login bot:');
    qrcode.generate(qr, { small: true });
});

// Event: Client Ready
client.on('ready', () => {
    console.log('Bot WhatsApp sudah terhubung dan siap digunakan!');

    // Mulai Scheduler setelah bot ready
    const scheduler = require('./src/scheduler');
    scheduler.start(client);

    // Mulai Shopee Stock Monitor
    const shopeeMonitor = require('./src/shopee/shopeeMonitor');
    shopeeMonitor.startMonitor(client);
});

// Map commands to their execution files
const commandsMap = {
    '!cekresi': require('./src/commands/cekresi'),
    '!track': require('./src/commands/cekresi'),
    '!cek': require('./src/commands/cekresi'),
    '!history': require('./src/commands/history'),
    '!h': require('./src/commands/history'),
    '!ch': require('./src/commands/historyCheck'),
    '!c': require('./src/commands/clear'),
    '!clear': require('./src/commands/clear'),
    '!delete': require('./src/commands/delete'),
    '!del': require('./src/commands/delete'),
    '!d': require('./src/commands/delete'),
    '!help': require('./src/commands/help'),
    '!bantuan': require('./src/commands/help'),
    '!restartbot': require('./src/commands/restart'),

    // --- Stock Opname Commands ---
    '!adduser': require('./src/commands/adduser'),
    '!addready': require('./src/commands/addstock'),
    '!tambahready': require('./src/commands/addstock'),
    '!addnotready': require('./src/commands/addstock'),
    '!tambahdijalan': require('./src/commands/addstock'),
    '!liststock': require('./src/commands/liststock'),
    '!list': require('./src/commands/liststock'),
    '!l': require('./src/commands/liststock'),
    '!move': require('./src/commands/movestock'),
    '!deletestock': require('./src/commands/deletestock'),
    '!delstok': require('./src/commands/deletestock'),
    '!ds': require('./src/commands/deletestock'),
    '!renameready': require('./src/commands/renamestock'),
    '!renamenotready': require('./src/commands/renamestock'),
    '!summary': require('./src/commands/summary'),
    '!s': require('./src/commands/summary'),
    '!status': require('./src/commands/status'),
    '!ping':   require('./src/commands/status'),

    // --- Stock Auto-Track Commands ---
    '!addtrack':    require('./src/commands/addtrack'),
    '!listtrack':   require('./src/commands/listtrack'),
    '!lt':          require('./src/commands/listtrack'),
    '!removetrack': require('./src/commands/removetrack'),
    '!rmtrack':     require('./src/commands/removetrack'),

    // --- Shopee Stock Monitor ---
    '!cekshopee':    require('./src/commands/cekshopee'),
    '!shopee':       require('./src/commands/cekshopee'),
    '!loginshopee':  require('./src/commands/loginshopee'),
    '!autobeli':     require('./src/commands/autobeli'),
    '!autocheckout': require('./src/commands/autobeli'),
};

// Event: Message received
client.on('message', async (msg) => {
    const text = msg.body;
    const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    if (lines.length === 0) return;

    // Toleransi spasi pada prefix `! command` dengan menghapus spasi pertama setelah tanda seru di awal text
    let firstLine = lines[0];
    if (firstLine.startsWith('! ')) {
        firstLine = '!' + firstLine.slice(2).trim();
    }

    const args = firstLine.split(' ');
    const command = args[0].toLowerCase();

    // Abaikan pesan yang bukan command
    if (!command.startsWith('!')) return;

    // Exception override array check untuk command history delete (!h delete)
    let targetCommand = command;
    if ((command === '!h' || command === '!history') && args[1]?.toLowerCase() === 'delete') {
        targetCommand = '!h delete';
    }

    try {
        if (targetCommand === '!h delete') {
            const historyDelete = require('./src/commands/historyDelete');
            return await historyDelete.execute(msg, args, client, text, lines);
        }

        // Panggil command module jika ada
        if (commandsMap[targetCommand]) {
            return await commandsMap[targetCommand].execute(msg, args, client, text, lines);
        }
    } catch (e) {
        console.error("Terjadi kesalahan sistem saat mengeksekusi komando modul:", e);
    }
});

// ── Event: Member baru masuk grup (Welcome Message) ──────────────────────────
client.on('group_join', async (notification) => {
    try {
        const chat = await notification.getChat();
        if (!chat || !chat.isGroup) return;

        const contactId = notification.recipientIds?.[0] || '';
        let memberName  = contactId.replace('@c.us', '');
        try {
            const contact = await client.getContactById(contactId);
            memberName = contact.pushname || contact.name || memberName;
        } catch (_) {}

        const welcomeMsg =
            `Selamat datang, *${memberName}*! 👋🎉\n` +
            `\n` +
            `Aku adalah *bot asisten* di grup ini.\n` +
            `\n` +
            `📦 *Yang bisa aku bantu:*\n` +
            `• Cek resi pengiriman  → ketik \`!help tracking\`\n` +
            `• Info stok barang     → ketik \`!help stok\`\n` +
            `• Ngobrol dengan AI    → kirim pesan biasa\n` +
            `\n` +
            `Ketik \`!help\` untuk panduan lengkap 🙂\n` +
            `\n` +
            `_— *Bagaskara Cell* 📦_`;

        await chat.sendMessage(welcomeMsg);
        console.log(`[WELCOME] Pesan terkirim ke: ${memberName}`);

    } catch (e) {
        console.error('[WELCOME] Gagal kirim welcome message:', e.message);
    }
});

client.initialize();
