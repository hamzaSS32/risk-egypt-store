// RISK EGYPT — Google Sheets order webhook
//
// Setup:
// 1. Open your Google Sheet -> Extensions -> Apps Script, paste this file.
// 2. Project Settings -> Script Properties -> Add property:
//      OWNER_TOKEN = a long random secret (e.g. 24+ letters/numbers).
//    You type this token in the website's Owner Dashboard to view orders.
// 3. Deploy -> New deployment -> Web app
//      Execute as: Me    Who has access: Anyone
// 4. Put the Web App URL in VITE_SHEETS_WEBHOOK_URL.
//
// Customers can only ADD orders and read the order COUNT.
// Listing orders requires ?action=list&token=OWNER_TOKEN.

const SHEET_NAME = 'Orders';
const HEADERS = [
  'order_id',
  'order_date',
  'created_at_iso',
  'customer_name',
  'customer_phone',
  'governorate',
  'address',
  'custom_canister_name',
  'color',
  'size',
  'quantity',
  'items',
  'subtotal',
  'shipping',
  'savings',
  'total',
  'payment_method',
  'notes',
  'eta'
];

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function getOrCreateSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    // Keep phone numbers as text so the leading 0 is not removed.
    sheet.getRange('E:E').setNumberFormat('@');
  }
  return sheet;
}

function clip_(value, max) {
  let s = String(value == null ? '' : value).slice(0, max);
  // Prevent spreadsheet formula injection from customer input.
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function validate_(d) {
  if (!d || typeof d !== 'object') return 'invalid body';
  if (!/^RSK-[A-Z0-9-]{4,30}$/.test(String(d.order_id || ''))) return 'invalid order_id';
  if (!/^01[0125][0-9]{8}$/.test(String(d.customer_phone || ''))) return 'invalid phone';
  if (String(d.customer_name || '').trim().length < 2) return 'invalid name';
  if (String(d.address || '').trim().length < 6) return 'invalid address';
  const q = Number(d.quantity);
  if (!(q >= 1 && q <= 50)) return 'invalid quantity';
  if (!(Number(d.total) >= 0)) return 'invalid total';
  return '';
}

function doPost(e) {
  let data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, error: 'invalid JSON' });
  }

  const problem = validate_(data);
  if (problem) return json_({ ok: false, error: problem });

  // Serialize writes so two orders at the same moment can't clash.
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = getOrCreateSheet_();

    // Ignore duplicates (e.g. a customer's browser retried the request).
    const lastRow = sheet.getLastRow();
    if (lastRow > 1) {
      const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
      for (let i = 0; i < ids.length; i++) {
        if (String(ids[i][0]) === String(data.order_id)) {
          return json_({ ok: true, order_id: data.order_id, duplicate: true });
        }
      }
    }

    sheet.appendRow([
      clip_(data.order_id, 40),
      clip_(data.order_date, 40),
      clip_(data.created_at_iso || new Date().toISOString(), 40),
      clip_(data.customer_name, 120),
      clip_(data.customer_phone, 11),
      clip_(data.governorate, 120),
      clip_(data.address, 500),
      clip_(data.custom_canister_name, 30),
      clip_(data.color, 300),
      clip_(data.size, 100),
      Number(data.quantity) || 1,
      clip_(JSON.stringify(data.items || []), 5000),
      Number(data.subtotal) || 0,
      Number(data.shipping) || 0,
      Number(data.savings) || 0,
      Number(data.total) || 0,
      clip_(data.payment_method, 80),
      clip_(data.notes, 500),
      clip_(data.eta, 40)
    ]);
  } finally {
    lock.releaseLock();
  }

  return json_({ ok: true, order_id: data.order_id });
}

function doGet(e) {
  const params = (e && e.parameter) || {};
  const sheet = getOrCreateSheet_();

  if (params.action === 'count') {
    return json_({ ok: true, count: Math.max(0, sheet.getLastRow() - 1) });
  }

  if (params.action === 'list') {
    const ownerToken = PropertiesService.getScriptProperties().getProperty('OWNER_TOKEN');
    if (!ownerToken || params.token !== ownerToken) {
      return json_({ ok: false, error: 'unauthorized' });
    }
    const values = sheet.getDataRange().getValues();
    if (values.length <= 1) return json_({ ok: true, orders: [] });
    const headers = values[0];
    const rows = values
      .slice(1)
      .reverse()
      .map(function (row) {
        const obj = {};
        headers.forEach(function (h, i) {
          obj[h] = row[i];
        });
        return obj;
      });
    return json_({ ok: true, orders: rows });
  }

  return json_({ ok: false, error: 'unknown action' });
}
