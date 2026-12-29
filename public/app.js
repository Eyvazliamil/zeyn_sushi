(() => {
  'use strict';

  const CAT_LABELS = { set: 'Set', burger: 'Suşi Burger', snack: 'Snak', drink: 'İçki' };
  const STATUS_LABELS = {
    new: 'Yeni (Qəbul edilib)',
    preparing: 'Hazırlanır',
    on_way: 'Kuryerdədir',
    completed: 'Çatdırıldı',
    cancelled: 'Ləğv edilib'
  };

  let allMenu = [];
  let activeCategory = 'all';
  let cart = loadCart();
  const formStartedAt = Date.now();

  const el = {
    menuGrid: document.getElementById('menuGrid'),
    menuSearch: document.getElementById('menuSearch'),
    categoryTabs: document.getElementById('categoryTabs'),
    cartBadge: document.getElementById('cartCountBadge'),
    cartDrawer: document.getElementById('cartDrawer'),
    cartItems: document.getElementById('cartItems'),
    cartTotal: document.getElementById('cartTotal'),
    orderForm: document.getElementById('orderForm'),
    orderError: document.getElementById('orderError'),
    deliveryType: document.getElementById('deliveryType'),
    addressRow: document.getElementById('addressRow'),
    custAddress: document.getElementById('custAddress'),
    successModal: document.getElementById('successModal'),
    legalModal: document.getElementById('legalModal'),
    cookieBanner: document.getElementById('cookieBanner')
  };

  function loadCart() {
    try {
      const raw = localStorage.getItem('zeyn_cart');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveCart() {
    localStorage.setItem('zeyn_cart', JSON.stringify(cart));
    renderCart();
  }

  async function fetchMenu() {
    try {
      const res = await fetch('/api/menu');
      const data = await res.json();
      allMenu = data.items || [];
      renderMenu();
    } catch {
      el.menuGrid.textContent = 'Menyu yüklənərkən xəta baş verdi.';
    }
  }

  function renderMenu() {
    const query = el.menuSearch.value.trim().toLowerCase();
    const filtered = allMenu.filter((item) => {
      const matchCat = activeCategory === 'all' || item.category === activeCategory;
      const matchText =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query);
      return matchCat && matchText;
    });

    el.menuGrid.innerHTML = '';
    if (filtered.length === 0) {
      const empty = document.createElement('p');
      empty.textContent = 'Axtarışa uyğun məhsul tapılmadı.';
      el.menuGrid.appendChild(empty);
      return;
    }

    for (const item of filtered) {
      const card = document.createElement('article');
      card.className = 'menu-card';

      const top = document.createElement('div');
      top.className = 'card-top';

      const left = document.createElement('div');
      const title = document.createElement('h3');
      title.className = 'card-title';
      title.textContent = item.name;
      left.appendChild(title);

      if (item.piecesLabel) {
        const pieces = document.createElement('span');
        pieces.className = 'pieces-tag';
        pieces.textContent = `(${item.piecesLabel})`;
        left.appendChild(pieces);
      }
      if (item.badge) {
        const badge = document.createElement('span');
        badge.className = 'card-badge';
        badge.textContent = item.badge;
        left.appendChild(badge);
      }

      const price = document.createElement('div');
      price.className = 'price-ribbon';
      price.textContent = `${item.priceAzn.toFixed(2)} ₼`;

      top.append(left, price);
      card.appendChild(top);

      if (item.imageUrl) {
        const img = document.createElement('img');
        img.className = 'card-img';
        img.src = item.imageUrl;
        img.alt = item.name;
        img.loading = 'lazy';
        card.appendChild(img);
      }

      const desc = document.createElement('p');
      desc.className = 'card-desc';
      desc.textContent = item.description || CAT_LABELS[item.category] || '';
      card.appendChild(desc);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-add';
      btn.textContent = 'Səbətə əlavə et +';
      btn.addEventListener('click', () => addToCart(item));
      card.appendChild(btn);

      el.menuGrid.appendChild(card);
    }
  }

  function addToCart(item) {
    const existing = cart.find((c) => c.id === item.id);
    if (existing) {
      if (existing.qty < 20) existing.qty += 1;
    } else {
      cart.push({ id: item.id, name: item.name, priceAzn: item.priceAzn, qty: 1 });
    }
    saveCart();
    openCart();
  }

  function updateQty(id, delta) {
    const idx = cart.findIndex((c) => c.id === id);
    if (idx === -1) return;
    cart[idx].qty += delta;
    if (cart[idx].qty <= 0) cart.splice(idx, 1);
    saveCart();
  }

  function renderCart() {
    const totalCount = cart.reduce((s, c) => s + c.qty, 0);
    el.cartBadge.textContent = String(totalCount);

    el.cartItems.innerHTML = '';
    if (cart.length === 0) {
      const p = document.createElement('p');
      p.textContent = 'Səbətiniz hələ boşdur.';
      el.cartItems.appendChild(p);
      el.cartTotal.textContent = '0.00 ₼';
      return;
    }

    let total = 0;
    for (const c of cart) {
      total += c.priceAzn * c.qty;
      const row = document.createElement('div');
      row.className = 'cart-row';

      const info = document.createElement('div');
      const name = document.createElement('strong');
      name.textContent = c.name;
      const sub = document.createElement('div');
      sub.textContent = `${(c.priceAzn * c.qty).toFixed(2)} ₼`;
      info.append(name, sub);

      const ctrl = document.createElement('div');
      ctrl.className = 'qty-ctrl';
      const minus = document.createElement('button');
      minus.type = 'button';
      minus.textContent = '-';
      minus.addEventListener('click', () => updateQty(c.id, -1));

      const qty = document.createElement('span');
      qty.textContent = String(c.qty);

      const plus = document.createElement('button');
      plus.type = 'button';
      plus.textContent = '+';
      plus.addEventListener('click', () => updateQty(c.id, 1));

      ctrl.append(minus, qty, plus);
      row.append(info, ctrl);
      el.cartItems.appendChild(row);
    }
    el.cartTotal.textContent = `${total.toFixed(2)} ₼`;
  }

  function openCart() { el.cartDrawer.classList.remove('hidden'); }
  function closeCart() { el.cartDrawer.classList.add('hidden'); }

  el.categoryTabs.addEventListener('click', (e) => {
    const btn = e.target.closest('.tab-btn');
    if (!btn) return;
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    activeCategory = btn.dataset.cat;
    renderMenu();
  });

  el.menuSearch.addEventListener('input', renderMenu);
  document.getElementById('openCartBtn').addEventListener('click', openCart);
  document.getElementById('closeCartBtn').addEventListener('click', closeCart);
  document.getElementById('cartBackdrop').addEventListener('click', closeCart);

  el.deliveryType.addEventListener('change', () => {
    const isDelivery = el.deliveryType.value === 'delivery';
    el.addressRow.classList.toggle('hidden', !isDelivery);
    el.custAddress.required = isDelivery;
  });

  el.orderForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    el.orderError.classList.add('hidden');

    if (cart.length === 0) {
      el.orderError.textContent = 'Səbətiniz boşdur.';
      el.orderError.classList.remove('hidden');
      return;
    }

    const payload = {
      customerName: document.getElementById('custName').value.trim(),
      phone: document.getElementById('custPhone').value.trim(),
      deliveryType: el.deliveryType.value,
      address: el.custAddress.value.trim(),
      note: document.getElementById('custNote').value.trim(),
      items: cart.map((c) => ({ id: c.id, qty: c.qty })),
      hp_website: document.getElementById('hpWebsite').value,
      formStartedAt
    };

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'ZeynSushiApp'
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) {
        el.orderError.textContent = data.error || 'Sifariş göndərilmədi.';
        el.orderError.classList.remove('hidden');
        return;
      }

      document.getElementById('modalTrackingCode').textContent = data.trackingCode;
      document.getElementById('modalTotal').textContent = `${data.totalAzn.toFixed(2)} ₼`;

      const summaryText = data.items.map((i) => `${i.name} x${i.qty}`).join(', ');
      const waMsg = encodeURIComponent(
        `Salam ZEYN Sushi! Yeni online sifariş: ${data.trackingCode}\nMəhsullar: ${summaryText}\nCəmi: ${data.totalAzn.toFixed(2)} AZN\nÜnvan: ${payload.deliveryType === 'delivery' ? payload.address : 'Özü götürmə'}`
      );
      document.getElementById('whatsappConfirmLink').href = `https://wa.me/994555751015?text=${waMsg}`;

      cart = [];
      saveCart();
      closeCart();
      el.orderForm.reset();
      el.successModal.classList.remove('hidden');
    } catch {
      el.orderError.textContent = 'Şəbəkə xətası baş verdi.';
      el.orderError.classList.remove('hidden');
    }
  });

  document.getElementById('closeSuccessModalBtn').addEventListener('click', () => {
    el.successModal.classList.add('hidden');
  });

  // Sifariş İzləmə
  document.getElementById('trackForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = encodeURIComponent(document.getElementById('trackCode').value.trim());
    const phone = encodeURIComponent(document.getElementById('trackPhone').value.trim());
    const box = document.getElementById('trackResult');
    box.classList.remove('hidden');

    try {
      const res = await fetch(`/api/orders/track?code=${code}&phone=${phone}`);
      const data = await res.json();
      if (!res.ok) {
        box.textContent = data.error || 'Sifariş tapılmadı.';
        return;
      }
      box.textContent = `Kod: ${data.trackingCode} | Status: ${STATUS_LABELS[data.status] || data.status} | Məbləğ: ${data.totalAzn.toFixed(2)} ₼`;
    } catch {
      box.textContent = 'Yoxlama zamanı xəta baş verdi.';
    }
  });

  // Məxfilik və Kuki siyasətləri
  function openLegal(type) {
    const title = document.getElementById('legalTitle');
    const body = document.getElementById('legalBody');
    body.innerHTML = '';
    const p1 = document.createElement('p');
    const p2 = document.createElement('p');
    if (type === 'privacy') {
      title.textContent = 'Məxfilik Siyasəti — ZEYN Sushi';
      p1.textContent = 'Sifariş zamanı daxil etdiyiniz ad, mobil nömrə və çatdırılma ünvanı yalnız sifarişin hazırlanması və ünvana çatdırılması məqsədilə toplanır.';
      p2.textContent = 'Telefon nömrəniz və ünvanınız verilənlər bazasında AES-256-GCM alqoritmi ilə şifrələnmiş şəkildə saxlanılır və üçüncü tərəflərə ötürülmür.';
    } else {
      title.textContent = 'Kuki (Cookie) Siyasəti';
      p1.textContent = 'Saytımız səbət məlumatlarının saxlanması (localStorage) və Admin sessiyasının təhlükəsizliyi (HttpOnly, SameSite=Strict) üçün zəruri texniki mexanizmlərdən istifadə edir.';
      p2.textContent = 'Reklam və ya üçüncü tərəf izləmə kukiləri istifadə edilmir.';
    }
    body.append(p1, p2);
    el.legalModal.classList.remove('hidden');
  }

  document.getElementById('openPrivacyBtn').addEventListener('click', () => openLegal('privacy'));
  document.getElementById('openCookieBtn').addEventListener('click', () => openLegal('cookie'));
  document.getElementById('bannerCookieLink').addEventListener('click', () => openLegal('cookie'));
  document.getElementById('closeLegalBtn').addEventListener('click', () => el.legalModal.classList.add('hidden'));

  if (!localStorage.getItem('zeyn_cookie_consent')) {
    el.cookieBanner.classList.remove('hidden');
  }
  document.getElementById('acceptCookiesBtn').addEventListener('click', () => {
    localStorage.setItem('zeyn_cookie_consent', 'all');
    el.cookieBanner.classList.add('hidden');
  });
  document.getElementById('essentialCookiesBtn').addEventListener('click', () => {
    localStorage.setItem('zeyn_cookie_consent', 'essential');
    el.cookieBanner.classList.add('hidden');
  });

  renderCart();
  fetchMenu();
})();