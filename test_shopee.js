/**
 * Test Script — Shopee QR Login & Stock Check
 *
 * Cara pakai:
 *   node test_shopee.js         → Login QR + cek stok
 *   node test_shopee.js --reuse → Pakai session lama (skip QR jika masih valid)
 */
require('dotenv').config();
const session = require('./src/shopee/shopeeSession');
const shopee  = require('./src/shopee/shopeeChecker');

const TARGET_SIZE = (process.env.SHOPEE_TARGET_SIZE || 'S').toUpperCase();

async function main() {
    console.log('╔══════════════════════════════════════════╗');
    console.log('║  Shopee Von Dutch Workshirt Bot — Test   ║');
    console.log(`║  Target ukuran: ${TARGET_SIZE.padEnd(25)}║`);
    console.log('╚══════════════════════════════════════════╝\n');

    let loggedIn = false;

    try {
        // ── Step 1: Coba pakai session lama ─────────────────────────────────
        console.log('🔐 [1] Memeriksa session tersimpan...');
        loggedIn = await session.initialize();

        if (!loggedIn) {
            // ── Step 2: Login via QR ─────────────────────────────────────────
            console.log('\n📱 [2] Session tidak ada/expired. Mulai QR Login...');
            console.log('    Browser akan terbuka secara otomatis.\n');

            loggedIn = await session.loginWithQR(
                // onQR
                () => {
                    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
                    console.log('📷 QR Code sudah tampil di browser!');
                    console.log('');
                    console.log('Cara scan:');
                    console.log('  1. Buka Shopee App di HP');
                    console.log('  2. Tap ikon 📷 (kamera) di pojok kanan atas');
                    console.log('  3. Arahkan ke QR di layar komputer');
                    console.log('');
                    console.log('⏳ Menunggu scan QR... (batas: 3 menit)');
                    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
                },
                // onReady
                () => {
                    console.log('\n✅ Login berhasil! Session disimpan.\n');
                }
            );

            if (!loggedIn) {
                console.error('\n❌ Login gagal atau timeout. Coba jalankan ulang.');
                process.exit(1);
            }
        }

        // ── Step 3: Scan stok koleksi workshirt ──────────────────────────────
        console.log(`\n🔍 [3] Scan stok ukuran ${TARGET_SIZE} di koleksi workshirt...`);
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

        const availableItems = await shopee.scanCollectionForSize(TARGET_SIZE);

        // ── Step 4: Tampilkan hasil ───────────────────────────────────────────
        console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log(`📊 HASIL: Ukuran ${TARGET_SIZE} di Von Dutch Workshirt\n`);

        if (availableItems.length === 0) {
            console.log(`❌ Tidak ada stok ukuran ${TARGET_SIZE} yang tersedia saat ini.`);
            console.log('   Bot akan tetap memantau secara otomatis.\n');
        } else {
            console.log(`✅ ${availableItems.length} produk TERSEDIA:\n`);
            for (const item of availableItems) {
                const harga = typeof item.price === 'number'
                    ? `Rp ${item.price.toLocaleString('id-ID')}`
                    : (item.price || '-');
                console.log(`  👕 ${item.name}`);
                console.log(`     📦 Stok: ${item.stock} | 💰 ${harga}`);
                console.log(`     🔗 ${item.url}\n`);
            }
        }

        // Preview pesan WA
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('📱 Preview pesan WhatsApp:\n');
        console.log(shopee.formatNotification(availableItems, TARGET_SIZE));

        console.log('\n🎉 Bot sudah siap! Jalankan: node index.js');
        console.log('   Lalu kirim WA: !loginshopee → !cekshopee');

    } catch (err) {
        console.error('\n❌ ERROR:', err.message);
        if (process.env.DEBUG) console.error(err.stack);
    } finally {
        await session.close();
    }
}

main();
