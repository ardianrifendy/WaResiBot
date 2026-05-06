/**
 * test_checkout.js — Live test: scan workshirt ukuran M, add to cart, checkout VA BCA
 * Hasil dikirim ke WA bot via HTTP atau langsung ke nomor di .env
 *
 * Jalankan:
 *   node test_checkout.js            → DRY RUN (tidak jadi beli)
 *   node test_checkout.js --live     → LIVE (benar-benar beli!)
 *   node test_checkout.js --max 3    → Batasi 3 produk
 */
require('dotenv').config();

const session  = require('./src/shopee/shopeeSession');
const shopee   = require('./src/shopee/shopeeChecker');
const checkout = require('./src/shopee/shopeeCheckout');
const http     = require('http');

const IS_LIVE   = process.argv.includes('--live');
const DRY_RUN   = !IS_LIVE;
const MAX_IDX   = process.argv.indexOf('--max');
const MAX_ITEMS = MAX_IDX !== -1 ? parseInt(process.argv[MAX_IDX + 1]) || 10 : 10;
const SIZE      = 'M';

// ─── Kirim laporan ke WA Bot (via localhost webhook jika bot jalan) ───────────
async function sendToBot(text) {
    // Simpan ke file agar bot bisa baca (jika tidak ada webhook)
    const fs   = require('fs');
    const path = require('path');
    const file = path.join(__dirname, 'data/checkout_result.txt');
    if (!fs.existsSync(path.dirname(file))) fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
    console.log('\n[BOT] 📄 Laporan tersimpan di:', file);
    console.log('[BOT] 📲 Isi laporan (copy untuk dikirim ke WA):\n');
    console.log('─'.repeat(50));
    console.log(text);
    console.log('─'.repeat(50));
}

async function main() {
    console.log('╔═══════════════════════════════════════════════╗');
    console.log('║   Auto Checkout — Von Dutch Workshirt         ║');
    console.log(`║   Ukuran M | ${DRY_RUN ? 'DRY RUN (aman)' : '🔴 LIVE (BELI NYATA!)'}`.padEnd(48) + '║');
    console.log('╚═══════════════════════════════════════════════╝\n');

    if (IS_LIVE) {
        console.log('⚠️  LIVE MODE — Bot akan BENAR-BENAR memesan!');
        console.log('   Tekan ENTER untuk lanjut, Ctrl+C untuk batal...\n');
        await waitForEnter();
    }

    try {
        // ── Login ─────────────────────────────────────────────────────────────
        console.log('🔐 Cek session Shopee...');
        let loggedIn = await session.initialize();

        if (!loggedIn) {
            console.log('📱 Perlu login QR...');
            loggedIn = await session.loginWithQR(
                () => {
                    console.log('📷 Scan QR di browser! (Shopee App → ikon kamera)');
                    console.log('⏳ Tunggu scan...\n');
                },
                () => console.log('✅ Login berhasil!\n')
            );
            if (!loggedIn) { console.error('❌ Login gagal.'); process.exit(1); }
        } else {
            console.log('✅ Session aktif.\n');
        }

        // ── Scan stok ukuran M ────────────────────────────────────────────────
        console.log(`🔍 Scan workshirt ukuran ${SIZE}...`);
        const availableItems = await shopee.scanCollectionForSize(SIZE);

        if (availableItems.length === 0) {
            const msg = `❌ Tidak ada stok ukuran ${SIZE} saat ini.\nCoba lagi nanti.`;
            console.log(msg);
            await sendToBot(msg);
            return;
        }

        console.log(`✅ ${availableItems.length} produk punya stok ${SIZE}\n`);
        const limited = availableItems.slice(0, MAX_ITEMS);

        // ── Add to Cart semua produk ──────────────────────────────────────────
        console.log(`🛒 Menambahkan ${limited.length} produk ke keranjang...\n`);
        const addResults = [];

        for (const [i, item] of limited.entries()) {
            console.log(`[${i + 1}/${limited.length}] ${item.name}`);
            const r = await checkout.addToCart(item.url, SIZE);
            r.productName = item.name;
            addResults.push(r);
            await new Promise(res => setTimeout(res, 1500));
        }

        const addedOk = addResults.filter(r => r.added);
        console.log(`\n✅ ${addedOk.length}/${limited.length} produk berhasil ditambahkan ke keranjang.\n`);

        if (addedOk.length === 0) {
            const msg = `❌ Tidak ada produk berhasil ditambah ke keranjang.`;
            await sendToBot(msg);
            return;
        }

        // ── Checkout dari keranjang ───────────────────────────────────────────
        console.log('💳 Proses checkout dari keranjang...');
        const checkoutResult = await checkout.checkoutFromCart(DRY_RUN, (status) => {
            console.log(`[STATUS] ${status}`);
        });

        // ── Format & kirim laporan ────────────────────────────────────────────
        const report = checkout.formatReport(addResults, checkoutResult, SIZE, DRY_RUN);
        await sendToBot(report);

        if (DRY_RUN) {
            console.log('\n🧪 DRY RUN selesai. Gunakan --live untuk beli nyata.');
        } else if (checkoutResult.success) {
            console.log(`\n🎉 Order ID: ${checkoutResult.orderId || '-'}`);
        }

    } catch (err) {
        console.error('\n❌ ERROR:', err.message);
        await sendToBot(`❌ Error checkout: ${err.message}`);
    } finally {
        await session.close();
        console.log('\nSelesai.');
    }
}

function waitForEnter() {
    return new Promise(resolve => {
        process.stdin.setEncoding('utf8');
        process.stdin.once('data', () => { process.stdin.pause(); resolve(); });
        process.stdin.resume();
    });
}

main();
