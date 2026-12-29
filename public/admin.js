(() => {
  'use strict';

  const headersMutate = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'ZeynSushiApp'
  };

  const loginSection = document.getElementById('loginSection');
  const dashboardSection = document.getElementById('dashboardSection');
  const logoutBtn = document.getElementById('logoutBtn');
  const loginError = document.getElementById('loginError');
  const crudMsg = document.getElementById('crudMsg');

  async function checkAuth() {
    const res = await fetch('/api/auth/me');
    if (res.ok) {
      loginSection.classList.add('hidden');
      dashboardSection.classList.remove('hidden');
      logoutBtn.classList.remove('hidden');
      await Promise.all([loadAdminMenu(), loadAdminOrders()]);
    }
  }

  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.classList.add('hidden');
    const username = document.getElementById('admUser').value.trim();
    const password = document.getElementById('admPass').value;

    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: headersMutate,
      body: JSON.stringify({ username, password })
    });
    const data = await res.json();
    if (!res.ok) {
      loginError.textContent = data.error || 'Giriş uğursuz oldu.';
      loginError.classList.remove('hidden');
      return;
    }
    await checkAuth();
  });

  logoutBtn.addEventListener('click', async () => {
    await fetch('/api/auth/logout', { method: 'POST', headers: headersMutate });
    location.reload();
  });

  // Şəkil yükləmə
  document.getElementById('mFile').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('image', file);

    const res = await fetch('/api/admin/upload', {
      method: 'POST',
      headers: { 'X-Requested-With': 'ZeynSushiApp' },
      body: fd
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || 'Şəkil yüklənmədi.');
      e.target.value = '';
      return;
    }
    document.getElementById('mImageUrl').value = data.imageUrl;
  });

  // CRUD: Yarat / Yenilə
  document.getElementById('menuCrudForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    crudMsg.classList.add('hidden');
    const editId = document.getElementById('editItemId').value;

    const payload = {
      name: document.getElementById('mName').value.trim(),
      category: document.getElementById('mCategory').value,
      piecesLabel: document.getElementById('mPieces').value.trim(),
      priceAzn: Number(document.getElementById('mPrice').value),
      badge: document.getElementById('mBadge').value.trim(),
      description: document.getElementById('mDesc').value.trim(),
      imageUrl: document.getElementById('mImageUrl').value.trim(),
      isAvailable: document.getElementById('mAvailable').checked
    };

    const url = editId ? `/api/admin/menu/${editId}` : '/api/admin/menu';
    const method = editId ? 'PUT' : 'POST';

    const res = await fetch(url, {
      method,
      headers: headersMutate,
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    crudMsg.classList.remove('hidden');
    if (!res.ok) {
      crudMsg.textContent = data.error || 'Əməliyyat xətası.';
      return;
    }
    crudMsg.textContent = editId ? 'Məhsul yeniləndi!' : 'Yeni məhsul əlavə edildi!';
    resetCrudForm();
    await loadAdminMenu();
  });

  function resetCrudForm() {
    document.getElementById('menuCrudForm').reset();
    document.getElementById('editItemId').value = '';
    document.getElementById('formHeading').textContent = 'Yeni Menyu Məhsulu Əlavə Et';
    document.getElementById('cancelEditBtn').classList.add('hidden');
  }
  document.getElementById('cancelEditBtn').addEventListener('click', resetCrudForm);

  async function loadAdminMenu() {
    const res = await fetch('/api/admin/menu');
    const data = await res.json();
    const list = document.getElementById('adminMenuList');
    list.innerHTML = '';

    for (const item of data.items || []) {
      const row = document.createElement('div');
      row.className = 'cart-row';

      const info = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = `${item.name} — ${item.priceAzn.toFixed(2)} ₼`;
      const meta = document.createElement('div');
      meta.textContent = `[${item.category}] ${item.piecesLabel} ${item.isAvailable ? '• Aktiv' : '• Deaktiv'}`;
      info.append(title, meta);

      const actions = document.createElement('div');
      actions.className = 'cookie-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn-gold';
      editBtn.textContent = 'Düzəliş';
      editBtn.addEventListener('click', () => {
        document.getElementById('editItemId').value = item.id;
        document.getElementById('mName').value = item.name;
        document.getElementById('mCategory').value = item.category;
        document.getElementById('mPieces').value = item.piecesLabel;
        document.getElementById('mPrice').value = item.priceAzn;
        document.getElementById('mBadge').value = item.badge;
        document.getElementById('mDesc').value = item.description;
        document.getElementById('mImageUrl').value = item.imageUrl;
        document.getElementById('mAvailable').checked = item.isAvailable;
        document.getElementById('formHeading').textContent = `Redaktə: ${item.name}`;
        document.getElementById('cancelEditBtn').classList.remove('hidden');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn-crimson';
      delBtn.textContent = 'Sil';
      delBtn.addEventListener('click', async () => {
        if (!confirm(`"${item.name}" silinsin?`)) return;
        await fetch(`/api/admin/menu/${item.id}`, { method: 'DELETE', headers: headersMutate });
        await loadAdminMenu();
      });

      actions.append(editBtn, delBtn);
      row.append(info, actions);
      list.appendChild(row);
    }
  }

  async function loadAdminOrders() {
    const res = await fetch('/api/admin/orders');
    const data = await res.json();
    const list = document.getElementById('adminOrdersList');
    list.innerHTML = '';

    for (const ord of data.orders || []) {
      const row = document.createElement('div');
      row.className = 'cart-row';

      const info = document.createElement('div');
      const head = document.createElement('strong');
      head.textContent = `${ord.trackingCode} | ${ord.customerName} (${ord.phone}) — ${ord.totalAzn.toFixed(2)} ₼`;
      const addr = document.createElement('div');
      addr.textContent = `Ünvan: ${ord.address} | Qeyd: ${ord.note || '-'}`;
      const itemsText = document.createElement('div');
      itemsText.textContent = ord.items.map((i) => `${i.name} x${i.qty}`).join(', ');
      info.append(head, addr, itemsText);

      const sel = document.createElement('select');
      ['new', 'preparing', 'on_way', 'completed', 'cancelled'].forEach((st) => {
        const opt = document.createElement('option');
        opt.value = st;
        opt.textContent = st;
        if (ord.status === st) opt.selected = true;
        sel.appendChild(opt);
      });
      sel.addEventListener('change', async () => {
        await fetch(`/api/admin/orders/${ord.id}/status`, {
          method: 'PATCH',
          headers: headersMutate,
          body: JSON.stringify({ status: sel.value })
        });
      });

      row.append(info, sel);
      list.appendChild(row);
    }
  }

  checkAuth();
})();