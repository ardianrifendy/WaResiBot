const { google } = require('googleapis');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config();

const SPREADSHEET_ID = process.env.GOOGLE_SHEETS_ID;
const CREDENTIALS_PATH = path.resolve(process.env.GOOGLE_CREDENTIALS_PATH || './credentials.json');

// Sheet tab names
const SHEETS = {
    HISTORY:      'History',
    ACTIVE_TRACKS:'ActiveTracks',
    USERS:        'Users',
    STOCKS:       'Stocks',
    STOCK_TRACKS: 'StockTracks'   // Resi yang di-link ke item stok Di Jalan
};

// Headers for each sheet
const HEADERS = {
    [SHEETS.HISTORY]:       ['user_jid', 'courier', 'awb', 'hp', 'created_at'],
    [SHEETS.ACTIVE_TRACKS]: ['user_jid', 'courier', 'awb', 'hp', 'last_status', 'last_checked'],
    [SHEETS.USERS]:         ['id', 'name'],
    [SHEETS.STOCKS]:        ['id', 'user_id', 'item_name', 'status', 'created_at'],
    [SHEETS.STOCK_TRACKS]:  ['id', 'stock_id', 'user_name', 'item_name', 'courier', 'awb', 'hp', 'last_status', 'added_by_jid', 'added_at']
};

let sheetsApi = null;
let isInitialized = false;

/**
 * Inisialisasi koneksi ke Google Sheets API via Service Account
 */
const initialize = async () => {
    if (isInitialized) return;

    try {
        const auth = new google.auth.GoogleAuth({
            keyFile: CREDENTIALS_PATH,
            scopes: ['https://www.googleapis.com/auth/spreadsheets']
        });

        const authClient = await auth.getClient();
        sheetsApi = google.sheets({ version: 'v4', auth: authClient });

        // Buat sheet tabs jika belum ada
        await ensureSheetTabs();
        isInitialized = true;
        console.log('[SHEETS] Google Sheets berhasil terkoneksi.');
    } catch (error) {
        console.error('[SHEETS] Gagal menginisialisasi Google Sheets:', error.message);
        throw error;
    }
};

/**
 * Pastikan semua sheet tab exist. Jika belum, tambahkan beserta header row.
 */
const ensureSheetTabs = async () => {
    const spreadsheet = await sheetsApi.spreadsheets.get({
        spreadsheetId: SPREADSHEET_ID
    });

    const existingSheets = spreadsheet.data.sheets.map(s => s.properties.title);

    for (const sheetName of Object.values(SHEETS)) {
        if (!existingSheets.includes(sheetName)) {
            // Tambah sheet tab baru
            await sheetsApi.spreadsheets.batchUpdate({
                spreadsheetId: SPREADSHEET_ID,
                requestBody: {
                    requests: [{ addSheet: { properties: { title: sheetName } } }]
                }
            });

            // Tambah header row
            await sheetsApi.spreadsheets.values.update({
                spreadsheetId: SPREADSHEET_ID,
                range: `${sheetName}!A1`,
                valueInputOption: 'RAW',
                requestBody: {
                    values: [HEADERS[sheetName]]
                }
            });

            console.log(`[SHEETS] Sheet tab '${sheetName}' berhasil dibuat.`);
        }
    }
};

/**
 * Ambil semua data dari sheet (skip header row)
 */
const getAll = async (sheetName) => {
    await initialize();
    const res = await sheetsApi.spreadsheets.values.get({
        spreadsheetId: SPREADSHEET_ID,
        range: `${sheetName}!A:Z`
    });

    const rows = res.data.values || [];
    if (rows.length <= 1) return []; // Hanya header atau kosong

    const headers = rows[0];
    return rows.slice(1).map(row => {
        const obj = {};
        headers.forEach((h, i) => { obj[h] = row[i] || ''; });
        return obj;
    });
};

/**
 * Tambah satu baris data ke sheet
 */
const appendRow = async (sheetName, values) => {
    await initialize();
    await sheetsApi.spreadsheets.values.append({
        spreadsheetId: SPREADSHEET_ID,
        range: `${sheetName}!A:Z`,
        valueInputOption: 'RAW',
        insertDataOption: 'INSERT_ROWS',
        requestBody: {
            values: [values]
        }
    });
};

/**
 * Update satu cell di baris tertentu (1-indexed row number, termasuk header)
 */
const updateCell = async (sheetName, rowIndex, colIndex, value) => {
    await initialize();
    const colLetter = String.fromCharCode(65 + colIndex); // A=0, B=1, etc
    const range = `${sheetName}!${colLetter}${rowIndex}`;
    await sheetsApi.spreadsheets.values.update({
        spreadsheetId: SPREADSHEET_ID,
        range,
        valueInputOption: 'RAW',
        requestBody: { values: [[value]] }
    });
};

/**
 * Update seluruh baris di row tertentu
 */
const updateRow = async (sheetName, rowIndex, values) => {
    await initialize();
    const range = `${sheetName}!A${rowIndex}`;
    await sheetsApi.spreadsheets.values.update({
        spreadsheetId: SPREADSHEET_ID,
        range,
        valueInputOption: 'RAW',
        requestBody: { values: [values] }
    });
};

/**
 * Hapus satu baris berdasarkan row index (1-indexed).
 * Menggunakan batchUpdate untuk delete row.
 */
const deleteRow = async (sheetName, rowIndex) => {
    await initialize();

    // Dapatkan sheetId dari nama sheet
    const spreadsheet = await sheetsApi.spreadsheets.get({
        spreadsheetId: SPREADSHEET_ID
    });
    const sheet = spreadsheet.data.sheets.find(s => s.properties.title === sheetName);
    if (!sheet) return;

    await sheetsApi.spreadsheets.batchUpdate({
        spreadsheetId: SPREADSHEET_ID,
        requestBody: {
            requests: [{
                deleteDimension: {
                    range: {
                        sheetId: sheet.properties.sheetId,
                        dimension: 'ROWS',
                        startIndex: rowIndex - 1, // 0-indexed
                        endIndex: rowIndex         // exclusive
                    }
                }
            }]
        }
    });
};

/**
 * Cari baris yang cocok berdasarkan kondisi. Return array of { data, rowIndex }
 * rowIndex adalah 1-indexed (termasuk header di row 1)
 */
const findRows = async (sheetName, matchFn) => {
    const allData = await getAll(sheetName);
    const results = [];
    allData.forEach((row, idx) => {
        if (matchFn(row)) {
            results.push({ data: row, rowIndex: idx + 2 }); // +2: 1 for header, 1 for 0-index
        }
    });
    return results;
};

/**
 * Cari satu baris pertama yang cocok
 */
const findRow = async (sheetName, matchFn) => {
    const results = await findRows(sheetName, matchFn);
    return results.length > 0 ? results[0] : null;
};

/**
 * Generate auto-increment ID berdasarkan data existing di sheet
 */
const getNextId = async (sheetName) => {
    const allData = await getAll(sheetName);
    if (allData.length === 0) return 1;
    const maxId = Math.max(...allData.map(r => parseInt(r.id) || 0));
    return maxId + 1;
};

module.exports = {
    initialize,
    SHEETS,
    HEADERS,
    getAll,
    appendRow,
    updateCell,
    updateRow,
    deleteRow,
    findRows,
    findRow,
    getNextId
};
