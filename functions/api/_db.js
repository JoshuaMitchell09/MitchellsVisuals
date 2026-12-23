/* Base de datos (Cloudflare D1). Las tablas se crean solas la primera vez. */
let ready = false;

export async function ensureSchema(db) {
  if (ready) return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      number TEXT NOT NULL, client TEXT NOT NULL, client_email TEXT, client_tax_id TEXT, client_phone TEXT,
      issue_date TEXT NOT NULL, due_date TEXT, currency TEXT NOT NULL DEFAULT 'CRC',
      items TEXT NOT NULL DEFAULT '[]', tax_rate REAL NOT NULL DEFAULT 0, discount REAL NOT NULL DEFAULT 0,
      subtotal REAL NOT NULL DEFAULT 0, tax REAL NOT NULL DEFAULT 0, total REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'borrador', paid_date TEXT, notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')))`),
    db.prepare(`CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL, category TEXT NOT NULL, description TEXT, amount REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'CRC', created_at TEXT NOT NULL DEFAULT (datetime('now')))`),
    db.prepare(`CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT)`),
    // PDF de cada factura para el enlace que se manda por WhatsApp (uno por factura; el enlace no cambia)
    db.prepare(`CREATE TABLE IF NOT EXISTS invoice_files (invoice_id INTEGER PRIMARY KEY, token TEXT NOT NULL UNIQUE, filename TEXT NOT NULL, pdf BLOB NOT NULL, updated_at TEXT NOT NULL DEFAULT (datetime('now')))`),
    db.prepare(`CREATE TABLE IF NOT EXISTS login_attempts (ip TEXT NOT NULL, win INTEGER NOT NULL, fails INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (ip, win))`),
  ]);
  // columnas nuevas de gastos (se agregan solas si la tabla ya existía)
  const cols = (await db.prepare("PRAGMA table_info(expenses)").all()).results.map((c) => c.name);
  const add = [];
  if (!cols.includes("invoice_id")) add.push(db.prepare("ALTER TABLE expenses ADD COLUMN invoice_id INTEGER"));
  if (!cols.includes("method")) add.push(db.prepare("ALTER TABLE expenses ADD COLUMN method TEXT NOT NULL DEFAULT ''"));
  if (!cols.includes("recurring")) add.push(db.prepare("ALTER TABLE expenses ADD COLUMN recurring INTEGER NOT NULL DEFAULT 0"));
  if (add.length) await db.batch(add);
  ready = true;
}

export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8" } });

export async function readJson(request) {
  try { return await request.json(); } catch { return null; }
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
// "Hoy" según la hora de Costa Rica (el servidor de Cloudflare usa UTC, 6 h adelantado)
export const crToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Costa_Rica" });
const STATUSES = ["borrador", "enviada", "pagada", "anulada"];
const CURRENCIES = ["CRC", "USD"];
export const METHODS = ["SINPE Móvil", "Efectivo", "Tarjeta", "Transferencia", "Otro"];
export const TYPES = ["Fotografía", "Video", "Contenido para redes", "Edición", "Diseño / imágenes", "Cobertura de evento", "Otro"];
const str = (v, max = 300) => (v == null ? "" : String(v).trim().slice(0, max));
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : NaN; };
const round2 = (n) => Math.round(n * 100) / 100;

/* Valida una factura y calcula los totales en el servidor (no se confía en el navegador). */
export function cleanInvoice(b) {
  const errors = [];
  const client = str(b.client, 160);
  if (!client) errors.push("Falta el cliente.");
  const issue_date = str(b.issue_date, 10);
  if (!DATE.test(issue_date)) errors.push("Fecha de emisión inválida.");
  const due_date = str(b.due_date, 10);
  if (due_date && !DATE.test(due_date)) errors.push("Fecha de vencimiento inválida.");
  const currency = CURRENCIES.includes(b.currency) ? b.currency : "CRC";
  const status = STATUSES.includes(b.status) ? b.status : "borrador";
  const tax_rate = num(b.tax_rate ?? 0);
  if (!(tax_rate >= 0 && tax_rate <= 100)) errors.push("IVA inválido.");
  const discount = num(b.discount ?? 0);
  if (!(discount >= 0)) errors.push("Descuento inválido.");
  const rawItems = Array.isArray(b.items) ? b.items.slice(0, 60) : [];
  const items = [];
  for (const it of rawItems) {
    const description = str(it.description, 240);
    const qty = num(it.qty), price = num(it.price);
    if (!description && !qty && !price) continue;
    if (!description) { errors.push("Cada línea necesita una descripción."); break; }
    if (!(qty > 0) || !(price >= 0)) { errors.push(`Cantidad o precio inválido en "${description}".`); break; }
    const type = TYPES.includes(it.type) ? it.type : "Otro";
    items.push({ description, qty: round2(qty), price: round2(price), type });
  }
  if (!items.length) errors.push("Agrega al menos una línea.");
  const subtotal = round2(items.reduce((s, it) => s + it.qty * it.price, 0));
  const base = Math.max(0, subtotal - discount);
  const tax = round2(base * tax_rate / 100);
  const total = round2(base + tax);
  let paid_date = str(b.paid_date, 10);
  if (status === "pagada" && !DATE.test(paid_date)) paid_date = crToday();
  if (status !== "pagada") paid_date = "";
  return {
    errors,
    value: {
      client, client_email: str(b.client_email, 160), client_tax_id: str(b.client_tax_id, 40), client_phone: str(b.client_phone, 40),
      issue_date, due_date, currency, items: JSON.stringify(items), tax_rate, discount: round2(discount),
      subtotal, tax, total, status, paid_date, notes: str(b.notes, 1500),
    },
  };
}

export function cleanExpense(b) {
  const errors = [];
  const date = str(b.date, 10);
  if (!DATE.test(date)) errors.push("Fecha inválida.");
  const category = str(b.category, 60);
  if (!category) errors.push("Falta la categoría.");
  const amount = num(b.amount);
  if (!(amount > 0)) errors.push("El monto debe ser mayor a 0.");
  const currency = CURRENCIES.includes(b.currency) ? b.currency : "CRC";
  const inv = Number(b.invoice_id);
  const invoice_id = Number.isInteger(inv) && inv > 0 ? inv : null;
  const method = METHODS.includes(b.method) ? b.method : "";
  const recurring = b.recurring === true || b.recurring === 1 || b.recurring === "1" || b.recurring === "on" ? 1 : 0;
  return { errors, value: { date, category, description: str(b.description, 300), amount: round2(amount), currency, invoice_id, method, recurring } };
}

export const parseInvoice = (r) => r && { ...r, items: JSON.parse(r.items || "[]") };
