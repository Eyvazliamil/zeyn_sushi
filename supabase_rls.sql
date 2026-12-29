-- 3 & 4: Public (anon) açar yalnız aktiv menyunu oxuya bilər, həssas cədvəllər kilidlidir
ALTER TABLE menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public aktiv menyunu gore biler"
ON menu_items FOR SELECT TO anon
USING (is_available = true);

-- Sifarişlər və adminlərə birbaşa anon giriş tam bağlanır (yalnız backend service/RPC ilə)
REVOKE ALL ON orders FROM anon;
REVOKE ALL ON admin_users FROM anon;