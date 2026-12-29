require('dotenv').config();
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const multer = require('multer');
const { z } = require('zod');

const db = require('./db');
const {
  encryptText,
  decryptText,
  verifyPassword,
  createSessionToken,
  verifySessionToken,
  detectImageMime,
  hashLookupPhone
} = require('./security');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Proxy arxasında IP-ni düzgün görmək (Nginx/Cloudflare/Render)
app.set('trust proxy', 1);

// 19. Production mühitində HTTPS məcburiyyəti
if (IS_PROD && process.env.FORCE_HTTPS === 'true') {
  app.use((req, res, next) => {
    if (req.headers['x-forwarded-proto'] && req.headers['x-forwarded-proto'] !== 'https') {
      return res.redirect(301, `https://${req.headers.host}${req.originalUrl}`);
    }
    next();
  });
}

// 18. Təhlükəsizlik Header-ləri (Strict CSP - inline script yoxdur)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        frameAncestors: ["'none'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"]
      }
    },
    hsts: IS_PROD ? { maxAge: 31536000, includeSubDomains: true, preload: true } : false,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' }
  })
);

app.use((req, res, next) => {
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

// 11. Ümumi API, Login və Sifariş Rate Limiter-ləri
const globalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Çox sayda sorğu göndərildi, zəhmət olmasa bir az gözləyin.' }
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Çox sayda uğursuz giriş cəhdi. 15 dəqiqə sonra yenidən cəhd edin.' }
});

const orderLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Qısa müddətdə çox sifariş göndərildi. Zəhmət olmasa biraz sonra cəhd edin.' }
});

app.use('/api/', globalLimiter);

// Statik fayllar
const uploadDir = path.join(__dirname, '..', 'public', 'uploads', 'menu');
fs.mkdirSync(uploadDir, { recursive: true });
app.use(express.static(path.join(__dirname, '..', 'public'), { dotfiles: 'ignore' }));

// CSRF / Origin yoxlaması (mutasiya edən bütün sorğularda)
function verifySameOrigin(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.headers['x-requested-with'] !== 'ZeynSushiApp') {
    return res.status(403).json({ error: 'Etibarsız sorğu başlığı.' });
  }
  const origin = req.headers.origin;
  if (origin) {
    const host = req.headers.host;
    if (origin !== `https://${host}` && origin !== `http://${host}`) {
      return res.status(403).json({ error: 'Cross-origin sorğu qadağandır.' });
    }
  }
  next();
}
app.use('/api/', verifySameOrigin);

// 6. Server-side Admin Autentifikasiyası
function requireAdmin(req, res, next) {
  const token = req.cookies.zeyn_session;
  const session = verifySessionToken(token);
  if (!session || session.role !== 'admin') {
    return res.status(401).json({ error: 'İcazəsiz giriş. Admin olaraq daxil olun.' });
  }
  const user = db.prepare('SELECT id, username, role FROM admin_users WHERE id = ?').get(session.uid);
  if (!user || user.role !== 'admin') {
    return res.status(401).json({ error: 'Sessiya etibarsızdır.' });
  }
  req.admin = user;
  next();
}

// 17. API Cavablarını Təmizləmə (DTO mapper)
function toPublicMenuDto(row) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    piecesLabel: row.pieces_label,
    description: row.description,
    priceAzn: Number((row.price_qepik / 100).toFixed(2)),
    imageUrl: row.image_url,
    badge: row.badge,
    isAvailable: Boolean(row.is_available)
  };
}

// 14. Zod Validasiya Sxemləri
const orderSchema = z.object({
  customerName: z.string().trim().min(2, 'Ad minimum 2 simvol olmalıdır').max(60),
  phone: z.string().trim().regex(/^(\+994|0)(50|51|55|70|77|99|10)\d{7}$/, 'Düzgün mobil nömrə daxil edin (məs: 0555751015)'),
  deliveryType: z.enum(['delivery', 'pickup']),
  address: z.string().trim().max(200).optional().default(''),
  note: z.string().trim().max(250).optional().default(''),
  items: z.array(z.object({
    id: z.number().int().positive(),
    qty: z.number().int().min(1).max(20)
  })).min(1, 'Səbət boş ola bilməz').max(30),
  // 12. Bot qoruması (Honeypot + Zamanlama)
  hp_website: z.string().max(0).optional().default(''),
  formStartedAt: z.number().int().positive()
});

const menuSchema = z.object({
  name: z.string().trim().min(2).max(80),
  category: z.enum(['set', 'burger', 'snack', 'drink']),
  piecesLabel: z.string().trim().max(40).optional().default(''),
  description: z.string().trim().max(400).optional().default(''),
  priceAzn: z.number().positive().max(1000),
  badge: z.string().trim().max(20).optional().default(''),
  isAvailable: z.boolean().optional().default(true),
  imageUrl: z.string().trim().max(250).optional().default(''),
  sortOrder: z.number().int().min(0).max(9999).optional().default(100)
});

// ================= PUBLIC ENDPOINTS =================

// Aktiv menyunu gətir
app.get('/api/menu', (req, res) => {
  const rows = db
    .prepare('SELECT id, name, category, pieces_label, description, price_qepik, image_url, badge, is_available FROM menu_items WHERE is_available = 1 ORDER BY sort_order ASC, id ASC')
    .all();
  res.json({ items: rows.map(toPublicMenuDto) });
});

// 8 & 13 & 14. Təhlükəsiz Online Sifariş (Qiymət tam serverdə hesablanır!)
app.post('/api/orders', orderLimiter, (req, res) => {
  // Telefonu boşluqsuz normallaşdır
  if (req.body && typeof req.body.phone === 'string') {
    req.body.phone = req.body.phone.replace(/[\s\-()]/g, '');
  }

  const parsed = orderSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Məlumatlar düzgün deyil.' });
  }
  const data = parsed.data;

  // 12. Bot yoxlaması: form minimum 1.5 saniyə açıq qalmalıdır
  if (Date.now() - data.formStartedAt < 1500) {
    return res.status(400).json({ error: 'Sorğu çox sürətli göndərildi, yenidən cəhd edin.' });
  }

  if (data.deliveryType === 'delivery' && data.address.length < 5) {
    return res.status(400).json({ error: 'Çatdırılma üçün ünvanı dəqiq qeyd edin.' });
  }

  // Bütün məhsulları bazadan çək və qiymətləri serverdə hesabla (Field Tampering bloklanır)
  const getMenuStmt = db.prepare('SELECT id, name, price_qepik, is_available FROM menu_items WHERE id = ?');
  const verifiedItems = [];
  let subtotalQepik = 0;

  for (const reqItem of data.items) {
    const dbItem = getMenuStmt.get(reqItem.id);
    if (!dbItem || dbItem.is_available !== 1) {
      return res.status(400).json({ error: 'Seçilən məhsullardan biri hazırda mövcud deyil.' });
    }
    const lineTotal = dbItem.price_qepik * reqItem.qty;
    subtotalQepik += lineTotal;
    verifiedItems.push({
      id: dbItem.id,
      name: dbItem.name,
      qty: reqItem.qty,
      unitPriceAzn: Number((dbItem.price_qepik / 100).toFixed(2)),
      lineTotalAzn: Number((lineTotal / 100).toFixed(2))
    });
  }

  // Yeni Günəşli daxili 12:00-22:00 ödənişsiz çatdırılma
  const deliveryFeeQepik = 0;
  const totalQepik = subtotalQepik + deliveryFeeQepik;
  const trackingCode = `ZYN-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

  const insertOrder = db.prepare(`
    INSERT INTO orders (
      tracking_code, customer_name, phone_encrypted, phone_lookup_hash,
      address_encrypted, delivery_type, note, items_json,
      subtotal_qepik, delivery_fee_qepik, total_qepik
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertOrder.run(
    trackingCode,
    data.customerName,
    encryptText(data.phone),
    hashLookupPhone(data.phone),
    encryptText(data.deliveryType === 'delivery' ? data.address : 'Özü götürmə (Yeni Günəşli)'),
    data.deliveryType,
    data.note,
    JSON.stringify(verifiedItems),
    subtotalQepik,
    deliveryFeeQepik,
    totalQepik
  );

  res.status(201).json({
    trackingCode,
    totalAzn: Number((totalQepik / 100).toFixed(2)),
    items: verifiedItems,
    status: 'new'
  });
});

// 7. Sifariş İzləmə (Record Access Lock: həm kod, həm telefon yoxlanır; PII qaytarılmır)
app.get('/api/orders/track', (req, res) => {
  const code = String(req.query.code || '').trim().toUpperCase();
  const phone = String(req.query.phone || '').replace(/\D/g, '');
  if (!/^ZYN-[0-9A-F]{6}$/.test(code) || phone.length < 9) {
    return res.status(400).json({ error: 'Sifariş kodu və ya telefon formatı yanlışdır.' });
  }

  const order = db
    .prepare('SELECT tracking_code, phone_lookup_hash, delivery_type, items_json, total_qepik, status, created_at FROM orders WHERE tracking_code = ?')
    .get(code);

  if (!order || order.phone_lookup_hash !== hashLookupPhone(phone)) {
    return res.status(404).json({ error: 'Bu məlumatlara uyğun sifariş tapılmadı.' });
  }

  res.json({
    trackingCode: order.tracking_code,
    status: order.status,
    deliveryType: order.delivery_type,
    totalAzn: Number((order.total_qepik / 100).toFixed(2)),
    items: JSON.parse(order.items_json),
    createdAt: order.created_at
  });
});

// ================= ADMIN AUTH =================

app.post('/api/auth/login', loginLimiter, (req, res) => {
  const schema = z.object({
    username: z.string().trim().min(2).max(40),
    password: z.string().min(6).max(100)
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'İstifadəçi adı və ya şifrə formatı yanlışdır.' });
  }

  const user = db
    .prepare('SELECT id, username, password_hash, role FROM admin_users WHERE username = ?')
    .get(parsed.data.username);

  if (!user || !verifyPassword(parsed.data.password, user.password_hash)) {
    return res.status(401).json({ error: 'İstifadəçi adı və ya şifrə səhvdir.' });
  }

  const token = createSessionToken({ uid: user.id, role: user.role });
  res.cookie('zeyn_session', token, {
    httpOnly: true,
    secure: IS_PROD,
    sameSite: 'strict',
    maxAge: 8 * 60 * 60 * 1000,
    path: '/'
  });

  res.json({ username: user.username, role: user.role });
});

app.post('/api/auth/logout', (req, res) => {
  res.clearCookie('zeyn_session', { path: '/' });
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAdmin, (req, res) => {
  res.json({ username: req.admin.username, role: req.admin.role });
});

// ================= ADMIN MENU CRUD & UPLOAD =================

// 16. Şəkil yükləmə məhdudiyyəti (2MB, yalnız JPG/PNG/WEBP magic bytes)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 }
});

app.post('/api/admin/upload', requireAdmin, upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Şəkil faylı seçilməyib.' });
  const detected = detectImageMime(req.file.buffer);
  if (!detected) {
    return res.status(400).json({ error: 'Yalnız real JPG, PNG və ya WEBP şəkillərə icazə verilir.' });
  }
  const safeName = `${crypto.randomUUID()}.${detected.ext}`;
  fs.writeFileSync(path.join(uploadDir, safeName), req.file.buffer);
  res.json({ imageUrl: `/uploads/menu/${safeName}` });
});

app.get('/api/admin/menu', requireAdmin, (req, res) => {
  const rows = db.prepare('SELECT * FROM menu_items ORDER BY sort_order ASC, id ASC').all();
  res.json({
    items: rows.map((r) => ({ ...toPublicMenuDto(r), sortOrder: r.sort_order }))
  });
});

app.post('/api/admin/menu', requireAdmin, (req, res) => {
  const parsed = menuSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Yanlış məlumat.' });
  }
  const d = parsed.data;
  const priceQepik = Math.round(d.priceAzn * 100);
  const info = db
    .prepare(`INSERT INTO menu_items (name, category, pieces_label, description, price_qepik, image_url, badge, is_available, sort_order)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(d.name, d.category, d.piecesLabel, d.description, priceQepik, d.imageUrl, d.badge, d.isAvailable ? 1 : 0, d.sortOrder);

  const created = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ item: toPublicMenuDto(created) });
});

app.put('/api/admin/menu/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Yanlış ID.' });

  const parsed = menuSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Yanlış məlumat.' });
  }
  const d = parsed.data;
  const priceQepik = Math.round(d.priceAzn * 100);

  const result = db
    .prepare(`UPDATE menu_items SET name=?, category=?, pieces_label=?, description=?, price_qepik=?, image_url=?, badge=?, is_available=?, sort_order=?, updated_at=datetime('now') WHERE id=?`)
    .run(d.name, d.category, d.piecesLabel, d.description, priceQepik, d.imageUrl, d.badge, d.isAvailable ? 1 : 0, d.sortOrder, id);

  if (result.changes === 0) return res.status(404).json({ error: 'Məhsul tapılmadı.' });
  const updated = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(id);
  res.json({ item: toPublicMenuDto(updated) });
});

app.delete('/api/admin/menu/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Yanlış ID.' });
  const result = db.prepare('DELETE FROM menu_items WHERE id = ?').run(id);
  if (result.changes === 0) return res.status(404).json({ error: 'Məhsul tapılmadı.' });
  res.json({ ok: true });
});

// ================= ADMIN SİFARİŞ İDARƏETMƏSİ =================

app.get('/api/admin/orders', requireAdmin, (req, res) => {
  const rows = db.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 100').all();
  const orders = rows.map((r) => ({
    id: r.id,
    trackingCode: r.tracking_code,
    customerName: r.customer_name,
    phone: decryptText(r.phone_encrypted),
    address: decryptText(r.address_encrypted),
    deliveryType: r.delivery_type,
    note: r.note,
    items: JSON.parse(r.items_json),
    totalAzn: Number((r.total_qepik / 100).toFixed(2)),
    status: r.status,
    createdAt: r.created_at
  }));
  res.json({ orders });
});

app.patch('/api/admin/orders/:id/status', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const schema = z.object({ status: z.enum(['new', 'preparing', 'on_way', 'completed', 'cancelled']) });
  const parsed = schema.safeParse(req.body);
  if (!Number.isInteger(id) || !parsed.success) return res.status(400).json({ error: 'Yanlış status və ya ID.' });

  db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(parsed.data.status, id);
  res.json({ ok: true });
});

// Səhifə xətaları və multer limit xətaları
app.use((err, req, res, next) => {
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'Şəkil həcmi maksimum 2MB ola bilər.' });
  }
  console.error(err);
  res.status(500).json({ error: 'Server daxili xətası.' });
});

app.listen(PORT, () => {
  console.log(`ZEYN Sushi serveri işləyir: http://localhost:${PORT}`);
});