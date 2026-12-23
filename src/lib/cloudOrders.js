// ==========================================
// CLOUD ORDER STORAGE (SUPABASE OR GOOGLE SHEETS)
// ==========================================
//
// Security model
// - Customers can only CREATE orders and read the public order COUNT.
// - Reading the full orders list (names, phones, addresses) requires the
//   owner's credentials:
//     * Supabase: an owner account in Supabase Auth (email + password).
//     * Google Sheets: the OWNER_TOKEN set in the Apps Script properties.
// - Nothing secret is ever shipped inside the website bundle.

const CLOUD_CONFIG_STORAGE_KEY = 'risk_cloud_config_v1';
const REQUEST_TIMEOUT_MS = 15000;

/**
 * Load cloud configuration from Vite env vars, or from the owner's
 * device (localStorage) when set through the Owner Dashboard.
 */
export function getCloudConfig() {
  const envSupabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
  const envSupabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
  const envSheetsUrl = import.meta.env.VITE_SHEETS_WEBHOOK_URL || '';

  let stored = {};
  try {
    const raw = localStorage.getItem(CLOUD_CONFIG_STORAGE_KEY);
    if (raw) stored = JSON.parse(raw) || {};
  } catch {
    stored = {};
  }

  const supabaseUrl = (stored.supabaseUrl || envSupabaseUrl || '').trim().replace(/\/+$/, '');
  const supabaseAnonKey = (stored.supabaseAnonKey || envSupabaseKey || '').trim();
  const sheetsWebhookUrl = (stored.sheetsWebhookUrl || envSheetsUrl || '').trim();

  const provider = supabaseUrl && supabaseAnonKey ? 'supabase' : sheetsWebhookUrl ? 'sheets' : 'local';

  return { provider, supabaseUrl, supabaseAnonKey, sheetsWebhookUrl };
}

/**
 * Persist Owner Cloud Sync configuration on this device only.
 */
export function saveCloudConfig(config) {
  try {
    localStorage.setItem(CLOUD_CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Collision-resistant, human-readable order ID, e.g. RSK-261220-7KQ2M.
 */
export function generateOrderId(now = new Date()) {
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I to avoid misreading
  const bytes = new Uint8Array(5);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  const suffix = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
  return `RSK-${yy}${mm}${dd}-${suffix}`;
}

/**
 * fetch() with a timeout and retries on network errors / 5xx responses.
 * 4xx responses are returned immediately (retrying won't help).
 */
async function fetchWithRetry(url, options = {}, { retries = 2, timeoutMs = REQUEST_TIMEOUT_MS } = {}) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { ...options, signal: controller.signal });
      if (res.status < 500) return res;
      lastError = new Error(`Server error (${res.status})`);
    } catch (err) {
      lastError =
        err?.name === 'AbortError'
          ? new Error('The request timed out. Please check your connection.')
          : new Error('Network error. Please check your internet connection.');
    } finally {
      clearTimeout(timer);
    }
    if (attempt < retries) {
      await new Promise((r) => setTimeout(r, 800 * 2 ** attempt));
    }
  }
  throw lastError;
}

async function readError(res, label) {
  const text = await res.text().catch(() => '');
  let detail = text;
  try {
    const parsed = JSON.parse(text);
    detail = parsed.message || parsed.error_description || parsed.error || text;
  } catch {
    // not JSON
  }
  return new Error(`${label} (${res.status})${detail ? `: ${detail}` : ''}`);
}

function supabaseHeaders(cfg, accessToken) {
  return {
    apikey: cfg.supabaseAnonKey,
    Authorization: `Bearer ${accessToken || cfg.supabaseAnonKey}`,
    'Content-Type': 'application/json',
  };
}

/**
 * Build flattened summary strings from order items for DB columns & shipping sheets.
 */
export function summarizeOrderItems(items = []) {
  const colors = items.map((it) => it.color?.name || it.color || '').join(', ');
  const sizes = items.map((it) => it.size || '').join(', ');
  const totalQuantity = items.reduce((acc, it) => acc + (Number(it.quantity) || 0), 0);
  return { colors, sizes, totalQuantity };
}

/**
 * Normalize a cloud row (Supabase or Google Sheets) into the app's order object shape.
 */
function normalizeCloudOrder(row) {
  let items = [];
  if (Array.isArray(row.items)) {
    items = row.items;
  } else if (typeof row.items === 'string') {
    try {
      const parsed = JSON.parse(row.items);
      if (Array.isArray(parsed)) items = parsed;
    } catch {
      items = [];
    }
  }

  const quantity = Number(row.quantity) || 1;
  const fallbackItems =
    items.length > 0
      ? items
      : [
          {
            title: 'RISK ELCLASSICO Performance Tee',
            color: { name: row.color || '' },
            size: row.size || '',
            quantity,
            price: Math.round((Number(row.subtotal) || 0) / quantity),
          },
        ];

  return {
    orderId: String(row.order_id || row.orderId || ''),
    date: row.order_date || row.date || '',
    createdAtIso: row.created_at_iso || row.created_at || row.createdAtIso || '',
    customerName: row.customer_name || row.customerName || '',
    customerPhone: String(row.customer_phone || row.customerPhone || ''),
    governorate: row.governorate || '',
    eta: row.eta || '',
    address: row.address || '',
    customCanisterName: row.custom_canister_name || row.customCanisterName || '',
    notes: row.notes || '',
    paymentMethod: row.payment_method || row.paymentMethod || '',
    items: fallbackItems,
    subtotal: Number(row.subtotal) || 0,
    shipping: Number(row.shipping) || 0,
    savings: Number(row.savings) || 0,
    total: Number(row.total) || 0,
    cloudSynced: true,
  };
}

/**
 * Save a newly placed customer order. Throws if a cloud provider is
 * configured and the order could not be stored, so the UI never tells a
 * customer "order confirmed" when the owner never received it.
 */
export async function saveOrderToCloud(order, overrideConfig = null) {
  const cfg = overrideConfig || getCloudConfig();
  if (cfg.provider === 'local') {
    return { synced: false, provider: 'local', reason: 'No cloud endpoint configured' };
  }

  const { colors, sizes, totalQuantity } = summarizeOrderItems(order.items);
  const payload = {
    order_id: order.orderId,
    order_date: order.date,
    created_at_iso: order.createdAtIso,
    customer_name: order.customerName,
    customer_phone: order.customerPhone,
    governorate: order.governorate,
    address: order.address,
    custom_canister_name: order.customCanisterName || '',
    color: colors,
    size: sizes,
    quantity: totalQuantity,
    items: order.items.map((it) => ({
      title: it.title,
      color: { id: it.color?.id, name: it.color?.name, arabicName: it.color?.arabicName },
      size: it.size,
      quantity: it.quantity,
      price: it.price,
      originalPrice: it.originalPrice,
    })),
    subtotal: order.subtotal,
    shipping: order.shipping,
    savings: order.savings,
    total: order.total,
    payment_method: order.paymentMethod,
    notes: order.notes || '',
    eta: order.eta || '',
  };

  if (cfg.provider === 'supabase') {
    const res = await fetchWithRetry(`${cfg.supabaseUrl}/rest/v1/orders`, {
      method: 'POST',
      headers: { ...supabaseHeaders(cfg), Prefer: 'return=minimal' },
      body: JSON.stringify(payload),
    });
    // 409 = this order_id already exists, i.e. a retry of an order that did save.
    if (!res.ok && res.status !== 409) throw await readError(res, 'Could not save order');
    return { synced: true, provider: 'supabase' };
  }

  if (cfg.provider === 'sheets') {
    // text/plain avoids a CORS preflight on Google Apps Script web apps.
    const res = await fetchWithRetry(cfg.sheetsWebhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw await readError(res, 'Could not save order');
    const data = await res.json().catch(() => null);
    if (!data || data.ok !== true) {
      throw new Error(data?.error ? `Could not save order: ${data.error}` : 'Could not save order: unexpected response from Google Sheets.');
    }
    return { synced: true, provider: 'sheets' };
  }

  return { synced: false, provider: 'local' };
}

/**
 * Public, privacy-safe order count used by the "First 100" counter.
 * Returns null when it can't be determined.
 */
export async function fetchPublicOrderCount(overrideConfig = null) {
  const cfg = overrideConfig || getCloudConfig();
  try {
    if (cfg.provider === 'supabase') {
      const res = await fetchWithRetry(
        `${cfg.supabaseUrl}/rest/v1/rpc/orders_count`,
        { method: 'POST', headers: supabaseHeaders(cfg), body: '{}' },
        { retries: 1 }
      );
      if (!res.ok) return null;
      const value = await res.json();
      return Number.isFinite(Number(value)) ? Number(value) : null;
    }
    if (cfg.provider === 'sheets') {
      const url = `${cfg.sheetsWebhookUrl}${cfg.sheetsWebhookUrl.includes('?') ? '&' : '?'}action=count`;
      const res = await fetchWithRetry(url, {}, { retries: 1 });
      if (!res.ok) return null;
      const data = await res.json();
      return Number.isFinite(Number(data?.count)) ? Number(data.count) : null;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Owner sign-in. Supabase: email + password (Supabase Auth) -> access token.
 * Google Sheets: the owner token is checked by the Apps Script itself.
 */
export async function ownerSignIn({ email, password, token }, overrideConfig = null) {
  const cfg = overrideConfig || getCloudConfig();

  if (cfg.provider === 'supabase') {
    const res = await fetchWithRetry(
      `${cfg.supabaseUrl}/auth/v1/token?grant_type=password`,
      {
        method: 'POST',
        headers: { apikey: cfg.supabaseAnonKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: (email || '').trim(), password: password || '' }),
      },
      { retries: 0 }
    );
    if (!res.ok) {
      if (res.status === 400 || res.status === 401) throw new Error('Incorrect email or password.');
      throw await readError(res, 'Sign-in failed');
    }
    const data = await res.json();
    return { provider: 'supabase', accessToken: data.access_token };
  }

  if (cfg.provider === 'sheets') {
    const session = { provider: 'sheets', ownerToken: (token || '').trim() };
    await fetchOrdersFromCloud(session, cfg); // throws if the token is wrong
    return session;
  }

  throw new Error('Connect Supabase or Google Sheets first (see README).');
}

/**
 * Fetch all orders (owner only).
 */
export async function fetchOrdersFromCloud(session, overrideConfig = null) {
  const cfg = overrideConfig || getCloudConfig();
  if (cfg.provider === 'local' || !session) {
    return { synced: false, provider: 'local', orders: [] };
  }

  if (cfg.provider === 'supabase') {
    const res = await fetchWithRetry(`${cfg.supabaseUrl}/rest/v1/orders?select=*&order=created_at_iso.desc`, {
      headers: supabaseHeaders(cfg, session.accessToken),
    });
    if (res.status === 401) throw new Error('Your owner session expired. Please sign in again.');
    if (!res.ok) throw await readError(res, 'Could not load orders');
    const rows = await res.json();
    return { synced: true, provider: 'supabase', orders: Array.isArray(rows) ? rows.map(normalizeCloudOrder) : [] };
  }

  if (cfg.provider === 'sheets') {
    const sep = cfg.sheetsWebhookUrl.includes('?') ? '&' : '?';
    const url = `${cfg.sheetsWebhookUrl}${sep}action=list&token=${encodeURIComponent(session.ownerToken || '')}`;
    const res = await fetchWithRetry(url);
    if (!res.ok) throw await readError(res, 'Could not load orders');
    const data = await res.json();
    if (data && data.ok === false) throw new Error(data.error === 'unauthorized' ? 'Incorrect owner token.' : data.error || 'Could not load orders.');
    const rows = Array.isArray(data) ? data : data?.orders || [];
    return { synced: true, provider: 'sheets', orders: rows.map(normalizeCloudOrder) };
  }

  return { synced: false, provider: 'local', orders: [] };
}

/**
 * Escape a value safely for CSV export, including protection against
 * spreadsheet formula injection (cells starting with = + - @).
 */
function csvCell(value) {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) str = `'${str}`;
  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * Export orders to a UTF-8 BOM CSV file formatted for Bosta / Mylerz shipping sheets.
 */
export function exportOrdersToCsv(orders, filenamePrefix = 'risk-egypt-orders') {
  const headers = [
    'Order ID',
    'Date',
    'Customer Name',
    'Mobile Number',
    'Governorate',
    'Full Address',
    'Custom Name on Canister',
    'Color',
    'Size',
    'Quantity',
    'Subtotal (EGP)',
    'Shipping (EGP)',
    'COD / Total Amount (EGP)',
    'Payment Method',
    'Delivery ETA',
    'Notes',
  ];

  const rows = orders.map((ord) => {
    const { colors, sizes, totalQuantity } = summarizeOrderItems(ord.items);
    return [
      ord.orderId,
      ord.date,
      ord.customerName,
      ord.customerPhone,
      ord.governorate,
      ord.address,
      ord.customCanisterName || '-',
      colors,
      sizes,
      totalQuantity,
      ord.subtotal,
      ord.shipping,
      ord.total,
      ord.paymentMethod,
      ord.eta || '',
      ord.notes || '',
    ]
      .map(csvCell)
      .join(',');
  });

  const csvContent = '\uFEFF' + [headers.map(csvCell).join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const todayStr = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `${filenamePrefix}-${todayStr}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
