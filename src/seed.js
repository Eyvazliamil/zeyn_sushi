require('dotenv').config();
const db = require('./db');
const { hashPassword } = require('./security');

const adminUsername = process.env.ADMIN_USERNAME || 'zeyn_admin';
const adminPassword = process.env.ADMIN_INITIAL_PASSWORD || 'Guclu!Parol#2026Zeyn';

const existingAdmin = db.prepare('SELECT id FROM admin_users WHERE username = ?').get(adminUsername);
if (!existingAdmin) {
  db.prepare('INSERT INTO admin_users (username, password_hash, role) VALUES (?, ?, ?)').run(
    adminUsername,
    hashPassword(adminPassword),
    'admin'
  );
  console.log(`Admin yaradıldı: ${adminUsername}`);
}

const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM menu_items').get();
if (countRow.cnt === 0) {
  const menuSeed = [
    // SETLƏR (17 ədəd - şəkillərdəki tam menyu)
    { name: 'Zeyn Set', category: 'set', pieces_label: '26 ədəd', price_qepik: 1990, badge: 'Hit', sort_order: 1,
      description: 'Philadelphia Roll (8 ədəd), California Roll (8 ədəd), Hot Roll (krab) (10 ədəd)' },
    { name: 'Osaka Set', category: 'set', pieces_label: '28 ədəd', price_qepik: 1990, badge: '', sort_order: 2,
      description: 'Cheese Roll (8 ədəd), Hot Roll (krab) (10 ədəd), Hot Roll (nuggets) (10 ədəd)' },
    { name: 'Tokyo Set', category: 'set', pieces_label: '26 ədəd', price_qepik: 1990, badge: '', sort_order: 3,
      description: 'Philadelphia Roll (8 ədəd), Salmon Maki (10 ədəd), Hot Roll (baked) (8 ədəd)' },
    { name: 'Sunny Set', category: 'set', pieces_label: '30 ədəd', price_qepik: 2290, badge: 'İsti', sort_order: 4,
      description: 'Hot Roll (nuggets) (10 ədəd), Hot Roll (krab) (10 ədəd), Hot Roll (salmon) (10 ədəd)' },
    { name: 'Sakura Set', category: 'set', pieces_label: '34 ədəd', price_qepik: 2490, badge: '', sort_order: 5,
      description: 'Philadelphia Roll (8 ədəd), Hot Roll (baked) (8 ədəd), Alyaska Roll (8 ədəd), Hot Roll (nuggets) (10 ədəd)' },
    { name: 'Samurai Set', category: 'set', pieces_label: '34 ədəd', price_qepik: 2490, badge: '', sort_order: 6,
      description: 'Philadelphia Roll (8 ədəd), Salmon Maki (8 ədəd), California Roll (8 ədəd), Hot Roll (nuggets) (10 ədəd)' },
    { name: 'Golden Dragon Set', category: 'set', pieces_label: '42 ədəd', price_qepik: 2890, badge: '', sort_order: 7,
      description: 'Philadelphia Roll (8 ədəd), Dragon Roll (8 ədəd), Baked Roll (8 ədəd), Krab Maki (8 ədəd), Hot Roll (krab) (10 ədəd)' },
    { name: 'Special Set + Fri', category: 'set', pieces_label: '44 ədəd + Fri', price_qepik: 2990, badge: '+ Fri', sort_order: 8,
      description: 'Philadelphia Roll (8 ədəd), Baked Roll (8 ədəd), Alyaska Roll (8 ədəd), Hot Roll (nuggets) (10 ədəd), Hot Roll (krab) (10 ədəd), (1 pors) Fri' },
    { name: 'Vip Set', category: 'set', pieces_label: '42 ədəd', price_qepik: 2990, badge: 'VIP', sort_order: 9,
      description: 'Maguri Roll (8 ədəd), Alyaska Roll (8 ədəd), Chips Roll (8 ədəd), Salmon Maki (8 ədəd), Hot Roll (salmon) (10 ədəd)' },
    { name: 'Zeyn Burger Set', category: 'set', pieces_label: '24 ədəd + Burger', price_qepik: 2990, badge: 'Özəl', sort_order: 10,
      description: 'Maguri Roll (8 ədəd), Hot Roll (Baked) (8 ədəd), Hot Roll (Krevetka) (8 ədəd), Suşi Burger (Nuggets)' },
    { name: 'Viking Set', category: 'set', pieces_label: '44 ədəd', price_qepik: 2990, badge: '', sort_order: 11,
      description: 'Xırt-Xırt Roll (8 ədəd), Alyaska Roll (8 ədəd), California Roll (8 ədəd), Hot Roll (krab) (10 ədəd), Hot Roll (nuggets) (10 ədəd)' },
    { name: 'Chill Set + 1lt Cola', category: 'set', pieces_label: '44 ədəd + 1lt Cola', price_qepik: 2990, badge: '+ Cola', sort_order: 12,
      description: 'California Roll (8 ədəd), Cheese Roll (8 ədəd), Baked Roll (8 ədəd), Hot Roll (krab) (10 ədəd), Hot Roll (nuggets) (10 ədəd), 1lt Cola' },
    { name: 'Family Set + Fri', category: 'set', pieces_label: '44 ədəd + Fri', price_qepik: 3190, badge: 'Ailə', sort_order: 13,
      description: 'Philadelphia Roll (8 ədəd), California Roll (8 ədəd), Baked Roll (8 ədəd), Hot Roll (krab) (10 ədəd), Hot Roll (nuggets) (10 ədəd), (1 pors) Fri' },
    { name: 'Tempura Set', category: 'set', pieces_label: '50 ədəd', price_qepik: 3290, badge: 'Tam İsti', sort_order: 14,
      description: 'Hot Roll (krevetka) (10 ədəd), Hot Roll (krab) (10 ədəd), Hot Roll (salmon) (10 ədəd), Hot Roll (nuggets) (10 ədəd), Hot Roll (baked) (10 ədəd)' },
    { name: 'Prestige Set + 1lt Cola', category: 'set', pieces_label: '54 ədəd + 1lt Cola', price_qepik: 3490, badge: '+ Cola', sort_order: 15,
      description: 'Philadelphia Roll (8 ədəd), Cheese Roll (8 ədəd), Chips Roll (8 ədəd), Hot Roll (nuggets) (10 ədəd), Hot Roll (krab) (10 ədəd), Hot Roll (krevetka) (10 ədəd), 1lt Cola' },
    { name: 'Premium Set + 1lt Cola', category: 'set', pieces_label: '62 ədəd + 1lt Cola', price_qepik: 3790, badge: 'Premium', sort_order: 16,
      description: 'Philadelphia Roll (8 ədəd), Chips Roll (8 ədəd), Fresh Roll (8 ədəd), Krab Maki (8 ədəd), Hot Roll (nuggets) (10 ədəd), Hot Roll (krab) (10 ədəd), Hot Roll (cheese) (10 ədəd), 1lt Cola' },
    { name: 'Elite Mix Set', category: 'set', pieces_label: '72 ədəd', price_qepik: 4390, badge: 'Böyük', sort_order: 17,
      description: 'Philadelphia Roll (8 ədəd), Chips Roll (8 ədəd), Cheese Roll (8 ədəd), California Roll (8 ədəd), Hot Roll (nuggets) (10 ədəd), Hot Roll (baked) (10 ədəd), Hot Roll (cheese) (10 ədəd), Hot Roll (krab) (10 ədəd)' },

    // SUŞİ BURGERLƏR (4 ədəd)
    { name: 'Suşi Burger (Nuggets)', category: 'burger', pieces_label: '1 ədəd', price_qepik: 1100, badge: '', sort_order: 20,
      description: 'Xırtıldayan düyü çörəyi, nuggets, krem pendir, xüsusi sous' },
    { name: 'Suşi Burger (Krab)', category: 'burger', pieces_label: '1 ədəd', price_qepik: 1200, badge: '', sort_order: 21,
      description: 'Xırtıldayan düyü çörəyi, krab, krem pendir, xüsusi sous' },
    { name: 'Suşi Burger (Krevetka)', category: 'burger', pieces_label: '1 ədəd', price_qepik: 1200, badge: '', sort_order: 22,
      description: 'Xırtıldayan düyü çörəyi, tempura krevetka, krem pendir, xüsusi sous' },
    { name: 'Suşi Burger (Salmon)', category: 'burger', pieces_label: '1 ədəd', price_qepik: 1300, badge: 'Sevimli', sort_order: 23,
      description: 'Xırtıldayan düyü çörəyi, təzə qızılbalıq, krem pendir, xüsusi sous' },

    // SNAKLAR (3 ədəd)
    { name: 'Fri (kartof)', category: 'snack', pieces_label: '1 pors', price_qepik: 290, badge: '', sort_order: 30,
      description: 'Qızılı və xırtıldayan kartof fri' },
    { name: 'Nuggets', category: 'snack', pieces_label: '5 ədəd', price_qepik: 390, badge: '', sort_order: 31,
      description: '5 ədəd toyuq nuggets' },
    { name: 'Tempura', category: 'snack', pieces_label: '4 ədəd', price_qepik: 590, badge: '', sort_order: 32,
      description: '4 ədəd qızılı tempura krevetka' },

    // İÇKİLƏR (6 ədəd)
    { name: 'Coca-Cola 0.5 lt', category: 'drink', pieces_label: '0.5 lt', price_qepik: 200, badge: '', sort_order: 40, description: 'Sərinləşdirici içki' },
    { name: 'Coca-Cola 1 lt', category: 'drink', pieces_label: '1 lt', price_qepik: 300, badge: '', sort_order: 41, description: 'Sərinləşdirici içki' },
    { name: 'Fanta 0.5 lt', category: 'drink', pieces_label: '0.5 lt', price_qepik: 200, badge: '', sort_order: 42, description: 'Sərinləşdirici içki' },
    { name: 'Fanta 1 lt', category: 'drink', pieces_label: '1 lt', price_qepik: 300, badge: '', sort_order: 43, description: 'Sərinləşdirici içki' },
    { name: 'Sprite 0.5 lt', category: 'drink', pieces_label: '0.5 lt', price_qepik: 200, badge: '', sort_order: 44, description: 'Sərinləşdirici içki' },
    { name: 'Sprite 1 lt', category: 'drink', pieces_label: '1 lt', price_qepik: 300, badge: '', sort_order: 45, description: 'Sərinləşdirici içki' }
  ];

  const insert = db.prepare(`
    INSERT INTO menu_items (name, category, pieces_label, description, price_qepik, badge, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  db.exec('BEGIN');
  try {
    for (const item of menuSeed) {
      insert.run(
        item.name,
        item.category,
        item.pieces_label,
        item.description,
        item.price_qepik,
        item.badge,
        item.sort_order
      );
    }
    db.exec('COMMIT');
    console.log(`${menuSeed.length} menyu məhsulu uğurla əlavə edildi.`);
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}