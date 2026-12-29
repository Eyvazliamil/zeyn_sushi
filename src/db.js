const path = require('path');
const sqlite = require('node:sqlite');

const Database = sqlite.Database || sqlite.DatabaseSync;
const dbPath = path.join(__dirname, '..', 'zeyn_sushi.db');
const db = new Database(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS admin_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'admin',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS menu_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL CHECK(category IN ('set', 'burger', 'snack', 'drink')),
    pieces_label TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    price_qepik INTEGER NOT NULL CHECK(price_qepik > 0),
    image_url TEXT NOT NULL DEFAULT '',
    badge TEXT NOT NULL DEFAULT '',
    is_available INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 100,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tracking_code TEXT NOT NULL UNIQUE,
    customer_name TEXT NOT NULL,
    phone_encrypted TEXT NOT NULL,
    phone_lookup_hash TEXT NOT NULL,
    address_encrypted TEXT NOT NULL,
    delivery_type TEXT NOT NULL CHECK(delivery_type IN ('delivery', 'pickup')),
    note TEXT NOT NULL DEFAULT '',
    items_json TEXT NOT NULL,
    subtotal_qepik INTEGER NOT NULL,
    delivery_fee_qepik INTEGER NOT NULL DEFAULT 0,
    total_qepik INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new', 'preparing', 'on_way', 'completed', 'cancelled')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

module.exports = db;