const products = [
  {
    id: "iphone-15-pro",
    name: "iPhone 15 Pro",
    category: "iphone",
    categoryLabel: "iPhone",
    price: 129990,
    badge: "Хит",
    popular: 1,
    description: "Компактный флагман с ярким дисплеем, мощным чипом и камерой для фото и видео каждый день.",
    specs: ["256 ГБ памяти", "Дисплей Super Retina XDR", "Титановый корпус", "USB-C"],
  },
  {
    id: "iphone-15",
    name: "iPhone 15",
    category: "iphone",
    categoryLabel: "iPhone",
    price: 94990,
    badge: "Баланс",
    popular: 4,
    description: "Легкий iPhone для повседневных задач, съемки, общения и быстрых платежей.",
    specs: ["128 ГБ памяти", "Dynamic Island", "Основная камера 48 Мп", "До 20 часов видео"],
  },
  {
    id: "macbook-air-13",
    name: "MacBook Air 13",
    category: "mac",
    categoryLabel: "Mac",
    price: 119990,
    badge: "Для учебы",
    popular: 2,
    description: "Тонкий ноутбук для учебы, работы с документами, дизайна и длительной автономной работы.",
    specs: ["13,6-дюймовый дисплей", "8 ГБ объединенной памяти", "256 ГБ SSD", "До 18 часов работы"],
  },
  {
    id: "macbook-pro-14",
    name: "MacBook Pro 14",
    category: "mac",
    categoryLabel: "Mac",
    price: 219990,
    badge: "Pro",
    popular: 6,
    description: "Производительная модель для монтажа, кода, 3D-графики и сложных рабочих проектов.",
    specs: ["14,2-дюймовый Liquid Retina XDR", "18 ГБ памяти", "512 ГБ SSD", "Активное охлаждение"],
  },
  {
    id: "ipad-air",
    name: "iPad Air",
    category: "ipad",
    categoryLabel: "iPad",
    price: 79990,
    badge: "Творчество",
    popular: 3,
    description: "Планшет для заметок, презентаций, рисования, фильмов и легкой работы в дороге.",
    specs: ["11-дюймовый дисплей", "Wi-Fi", "128 ГБ памяти", "Поддержка Apple Pencil"],
  },
  {
    id: "apple-watch",
    name: "Apple Watch Series 9",
    category: "watch",
    categoryLabel: "Watch",
    price: 44990,
    badge: "Здоровье",
    popular: 5,
    description: "Умные часы для тренировок, уведомлений, сна и контроля активности в течение дня.",
    specs: ["45 мм корпус", "Защита от воды", "Датчики здоровья", "Быстрая зарядка"],
  },
  {
    id: "airpods-pro",
    name: "AirPods Pro",
    category: "audio",
    categoryLabel: "Аудио",
    price: 29990,
    badge: "Шумоподавление",
    popular: 7,
    description: "Беспроводные наушники с активным шумоподавлением для звонков, музыки и поездок.",
    specs: ["Активное шумоподавление", "Прозрачный режим", "Кейс MagSafe", "USB-C"],
  },
  {
    id: "ipad-pro",
    name: "iPad Pro",
    category: "ipad",
    categoryLabel: "iPad",
    price: 139990,
    badge: "Pro",
    popular: 8,
    description: "Мощный планшет для иллюстраций, монтажа, презентаций и многозадачности.",
    specs: ["13-дюймовый дисплей", "256 ГБ памяти", "Face ID", "Поддержка Magic Keyboard"],
  },
];

const cartKey = "ispace-cart";
const ordersKey = "ispace-orders";
const orderStatuses = {
  pending: "Ожидает подтверждения",
  in_work: "В работе",
  completed: "Выполнен",
};
const money = new Intl.NumberFormat("ru-RU", {
  style: "currency",
  currency: "RUB",
  maximumFractionDigits: 0,
});
const rateFormat = new Intl.NumberFormat("ru-RU", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

document.addEventListener("DOMContentLoaded", () => {
  updateCartCount();
  renderFeatured();
  initCatalog();
  renderProductDetail();
  renderCart();
  renderCheckout();
  renderAccount();
  renderCurrencyRates();
  bindAddButtons(document);
});

function getCart() {
  try {
    return JSON.parse(localStorage.getItem(cartKey)) || [];
  } catch {
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem(cartKey, JSON.stringify(cart));
  updateCartCount();
}

function addToCart(productId) {
  const cart = getCart();
  const item = cart.find((entry) => entry.id === productId);

  if (item) {
    item.qty += 1;
  } else {
    cart.push({ id: productId, qty: 1 });
  }

  saveCart(cart);
}

function updateQty(productId, delta) {
  const cart = getCart()
    .map((item) => item.id === productId ? { ...item, qty: item.qty + delta } : item)
    .filter((item) => item.qty > 0);

  saveCart(cart);
  renderCart();
  renderCheckout();
}

function removeFromCart(productId) {
  saveCart(getCart().filter((item) => item.id !== productId));
  renderCart();
  renderCheckout();
}

function clearCart() {
  saveCart([]);
  renderCart();
  renderCheckout();
}

function cartItems() {
  return getCart()
    .map((item) => {
      const product = products.find((entry) => entry.id === item.id);
      return product ? { ...product, qty: item.qty } : null;
    })
    .filter(Boolean);
}

function cartTotal(items = cartItems()) {
  return items.reduce((sum, item) => sum + item.price * item.qty, 0);
}

function orderTotals(items = cartItems()) {
  const subtotal = cartTotal(items);
  const delivery = subtotal > 0 && subtotal < 100000 ? 900 : 0;

  return {
    subtotal,
    delivery,
    total: subtotal + delivery,
    totalQty: items.reduce((sum, item) => sum + item.qty, 0),
  };
}

function isServerMode() {
  return window.location.protocol === "http:" || window.location.protocol === "https:";
}

function createOrderId() {
  if (window.crypto && crypto.randomUUID) {
    return crypto.randomUUID().slice(0, 8).toUpperCase();
  }

  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.toUpperCase();
}

function getLocalOrders() {
  try {
    return JSON.parse(localStorage.getItem(ordersKey)) || [];
  } catch {
    return [];
  }
}

function saveLocalOrders(orders) {
  localStorage.setItem(ordersKey, JSON.stringify(orders));
}

function addLocalOrder(order) {
  const orders = getLocalOrders();
  saveLocalOrders([order, ...orders]);
}

function updateLocalOrderStatus(orderId, status) {
  const orders = getLocalOrders().map((order) => {
    return order.id === orderId ? { ...order, status, updatedAt: new Date().toISOString() } : order;
  });
  saveLocalOrders(orders);
}

function updateCartCount() {
  const count = getCart().reduce((sum, item) => sum + item.qty, 0);
  document.querySelectorAll("[data-cart-count]").forEach((node) => {
    node.textContent = count;
  });
}

function bindAddButtons(root) {
  root.querySelectorAll("[data-add-to-cart]").forEach((button) => {
    if (button.dataset.bound) return;

    button.dataset.bound = "true";
    button.addEventListener("click", () => {
      addToCart(button.dataset.addToCart);
      button.textContent = "Добавлено";
      setTimeout(() => {
        button.textContent = "В корзину";
      }, 900);
    });
  });
}

function renderFeatured() {
  const root = document.querySelector("[data-featured-products]");
  if (!root) return;

  root.innerHTML = products
    .slice()
    .sort((a, b) => a.popular - b.popular)
    .slice(0, 3)
    .map(productCard)
    .join("");

  bindAddButtons(root);
}

async function renderCurrencyRates() {
  const root = document.querySelector("[data-currency-rates]");
  const note = document.querySelector("[data-currency-note]");
  if (!root) return;

  try {
    const response = await fetch("https://www.cbr-xml-daily.ru/daily_json.js", { cache: "no-store" });
    if (!response.ok) throw new Error("Не удалось загрузить курсы");

    const rates = await response.json();
    const codes = ["USD", "EUR", "CNY"];
    root.innerHTML = codes.map((code) => currencyCard(code, rates.Valute[code])).join("");

    if (note) {
      const date = new Date(rates.Date).toLocaleDateString("ru-RU");
      note.innerHTML = `Источник: <a href="https://www.cbr-xml-daily.ru/" target="_blank" rel="noreferrer">курсы ЦБ РФ в XML и JSON</a>, дата: ${date}`;
    }
  } catch {
    root.innerHTML = `
      <article class="currency-card wide">
        <span>Курсы временно недоступны</span>
        <strong>Попробуйте обновить страницу позже</strong>
      </article>
    `;
  }
}

function currencyCard(code, rate) {
  const diff = rate.Value - rate.Previous;
  const trendClass = diff > 0 ? "up" : diff < 0 ? "down" : "";
  const trend = diff === 0 ? "0,00" : `${diff > 0 ? "+" : ""}${rateFormat.format(diff)}`;

  return `
    <article class="currency-card">
      <span>${code} · ${rate.Nominal} ед.</span>
      <strong>${rateFormat.format(rate.Value)} ₽</strong>
      <em class="${trendClass}">${trend}</em>
    </article>
  `;
}

function initCatalog() {
  const root = document.querySelector("[data-catalog-products]");
  if (!root) return;

  const search = document.querySelector("[data-search-input]");
  const category = document.querySelector("[data-category-filter]");
  const sort = document.querySelector("[data-sort-filter]");
  const empty = document.querySelector("[data-empty-state]");

  const render = () => {
    const query = search.value.trim().toLowerCase();
    let list = products.filter((product) => {
      const matchesSearch = product.name.toLowerCase().includes(query) || product.description.toLowerCase().includes(query);
      const matchesCategory = category.value === "all" || product.category === category.value;
      return matchesSearch && matchesCategory;
    });

    list = sortProducts(list, sort.value);
    root.innerHTML = list.map(productCard).join("");
    empty.hidden = list.length > 0;
    bindAddButtons(root);
  };

  [search, category, sort].forEach((control) => {
    control.addEventListener("input", render);
    control.addEventListener("change", render);
  });

  render();
}

function sortProducts(list, mode) {
  const sorted = list.slice();

  if (mode === "price-asc") return sorted.sort((a, b) => a.price - b.price);
  if (mode === "price-desc") return sorted.sort((a, b) => b.price - a.price);
  if (mode === "name") return sorted.sort((a, b) => a.name.localeCompare(b.name, "ru"));

  return sorted.sort((a, b) => a.popular - b.popular);
}

function productCard(product) {
  return `
    <article class="product-card">
      ${productArt(product)}
      <div class="product-meta">
        <span>${product.categoryLabel}</span>
        <span>${product.badge}</span>
      </div>
      <h3>${product.name}</h3>
      <p>${product.description}</p>
      <div class="product-meta">
        <span class="price">${money.format(product.price)}</span>
      </div>
      <div class="card-actions">
        <button class="button primary" type="button" data-add-to-cart="${product.id}">В корзину</button>
        <a class="link-button" href="product.html?id=${product.id}">Подробнее</a>
      </div>
    </article>
  `;
}

function productArt(product, extraClass = "") {
  return `
    <div class="product-art ${extraClass}" aria-hidden="true">
      <div class="product-visual ${product.category}"></div>
    </div>
  `;
}

function renderProductDetail() {
  const root = document.querySelector("[data-product-detail]");
  if (!root) return;

  const id = new URLSearchParams(window.location.search).get("id") || products[0].id;
  const product = products.find((entry) => entry.id === id);

  if (!product) {
    root.innerHTML = `
      <div class="page-title">
        <p class="eyebrow">Товар</p>
        <h1>Товар не найден</h1>
        <p>Вернитесь в каталог и выберите доступную модель.</p>
        <a class="button primary" href="catalog.html">В каталог</a>
      </div>
    `;
    return;
  }

  document.title = `${product.name} - iSpace`;
  root.innerHTML = `
    <div class="detail-art">${productArt(product)}</div>
    <div class="detail-info">
      <p class="eyebrow">${product.categoryLabel}</p>
      <h1>${product.name}</h1>
      <p>${product.description}</p>
      <div class="price">${money.format(product.price)}</div>
      <ul class="spec-list">
        ${product.specs.map((spec) => `<li>${spec}</li>`).join("")}
      </ul>
      <div class="hero-actions">
        <button class="button primary" type="button" data-add-to-cart="${product.id}">В корзину</button>
        <a class="button ghost" href="catalog.html">Назад в каталог</a>
      </div>
    </div>
  `;

  bindAddButtons(root);
}

function renderCart() {
  const listRoot = document.querySelector("[data-cart-list]");
  const summaryRoot = document.querySelector("[data-order-summary]");
  if (!listRoot || !summaryRoot) return;

  const items = cartItems();

  if (!items.length) {
    listRoot.innerHTML = `
      <div class="empty-state">
        Корзина пока пуста. Перейдите в каталог и добавьте подходящую технику.
      </div>
    `;
    summaryRoot.innerHTML = summaryHtml(items);
    return;
  }

  listRoot.innerHTML = items.map((item) => `
    <article class="cart-item">
      ${productArt(item)}
      <div>
        <h3>${item.name}</h3>
        <p>${item.categoryLabel} · ${money.format(item.price)}</p>
      </div>
      <div class="cart-actions">
        <div class="qty-control" aria-label="Количество ${item.name}">
          <button type="button" data-qty="${item.id}" data-delta="-1">-</button>
          <span>${item.qty}</span>
          <button type="button" data-qty="${item.id}" data-delta="1">+</button>
        </div>
        <button class="remove-button" type="button" data-remove="${item.id}">Удалить</button>
      </div>
    </article>
  `).join("");

  summaryRoot.innerHTML = summaryHtml(items);
  bindCartControls();
}

function bindCartControls() {
  document.querySelectorAll("[data-qty]").forEach((button) => {
    button.addEventListener("click", () => updateQty(button.dataset.qty, Number(button.dataset.delta)));
  });

  document.querySelectorAll("[data-remove]").forEach((button) => {
    button.addEventListener("click", () => removeFromCart(button.dataset.remove));
  });

  document.querySelectorAll("[data-clear-cart]").forEach((button) => {
    button.addEventListener("click", clearCart);
  });
}

function summaryHtml(items) {
  const { totalQty, subtotal, delivery, total } = orderTotals(items);
  const hasItems = items.length > 0;

  return `
    <h2>Итого</h2>
    <div class="summary-line">
      <span>Товары</span>
      <strong>${totalQty}</strong>
    </div>
    <div class="summary-line">
      <span>Сумма</span>
      <strong>${money.format(subtotal)}</strong>
    </div>
    <div class="summary-line">
      <span>Доставка</span>
      <strong>${delivery ? money.format(delivery) : "Бесплатно"}</strong>
    </div>
    <div class="summary-line summary-total">
      <span>К оплате</span>
      <strong>${money.format(total)}</strong>
    </div>
    ${hasItems ? `<a class="button primary full" href="checkout.html">Оформить заказ</a><button class="button ghost full" type="button" data-clear-cart>Очистить корзину</button>` : `<a class="button primary full" href="catalog.html">В каталог</a>`}
  `;
}

function renderCheckout() {
  const summaryRoot = document.querySelector("[data-checkout-summary]");
  const form = document.querySelector("[data-checkout-form]");
  if (!summaryRoot || !form) return;

  const items = cartItems();
  summaryRoot.innerHTML = summaryHtml(items);
  bindCartControls();

  if (form.dataset.bound) return;

  form.dataset.bound = "true";
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const status = document.querySelector("[data-form-status]");
    const submit = form.querySelector("button[type='submit']");
    const items = cartItems();

    if (!items.length) {
      status.textContent = "Добавьте товары в корзину перед оформлением.";
      return;
    }

    const formData = new FormData(form);
    const order = {
      id: createOrderId(),
      status: "pending",
      createdAt: new Date().toISOString(),
      customer: {
        name: formData.get("name"),
        phone: formData.get("phone"),
        email: formData.get("email"),
        address: formData.get("address"),
      },
      payment: formData.get("payment"),
      items: items.map((item) => ({
        id: item.id,
        name: item.name,
        categoryLabel: item.categoryLabel,
        price: item.price,
        qty: item.qty,
      })),
      totals: orderTotals(items),
    };

    status.textContent = "Создаем заказ...";
    submit.disabled = true;

    try {
      const savedOrder = await createOrder(order);
      status.innerHTML = `Заказ ${savedOrder.id} принят. Статус доступен в <a href="account.html">личном кабинете</a>.`;
      clearCart();
      form.reset();
    } catch (error) {
      status.textContent = error.message || "Не удалось оформить заказ. Попробуйте еще раз.";
    } finally {
      submit.disabled = false;
    }
  });
}

async function createOrder(order) {
  if (!isServerMode()) {
    addLocalOrder(order);
    return order;
  }

  try {
    const response = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(order),
    });

    if (!response.ok) throw new Error("Сервер не принял заказ");

    const savedOrder = await response.json();
    addLocalOrder(savedOrder);
    return savedOrder;
  } catch {
    addLocalOrder(order);
    return order;
  }
}

async function renderAccount() {
  const root = document.querySelector("[data-orders-list]");
  if (!root) return;

  root.innerHTML = `<div class="empty-state">Загружаем историю заказов...</div>`;

  const orders = await loadOrders();
  if (!orders.length) {
    root.innerHTML = `
      <div class="empty-state">
        Заказов пока нет. Перейдите в каталог и оформите первую покупку.
      </div>
    `;
    return;
  }

  root.innerHTML = orders.map(orderCard).join("");
  bindOrderControls(root);
}

async function loadOrders() {
  if (!isServerMode()) {
    return getLocalOrders();
  }

  try {
    const response = await fetch("/api/orders", { cache: "no-store" });
    if (!response.ok) throw new Error("История недоступна");

    const serverOrders = await response.json();
    saveLocalOrders(serverOrders);
    return serverOrders;
  } catch {
    return getLocalOrders();
  }
}

function orderCard(order) {
  const date = new Date(order.createdAt).toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const statusLabel = orderStatuses[order.status] || order.status;
  const items = order.items.map((item) => `
    <li>
      <span>${item.name} × ${item.qty}</span>
      <strong>${money.format(item.price * item.qty)}</strong>
    </li>
  `).join("");
  const completeButton = order.status === "in_work"
    ? `<button class="button primary" type="button" data-complete-order="${order.id}">Заказ получен</button>`
    : "";

  return `
    <article class="order-card">
      <div class="order-card-head">
        <div>
          <p class="eyebrow">Заказ ${order.id}</p>
          <h2>${date}</h2>
        </div>
        <span class="status-badge ${order.status}">${statusLabel}</span>
      </div>
      <div class="order-customer">
        <span>${order.customer.name}</span>
        <span>${order.customer.phone}</span>
        <span>${order.customer.address}</span>
      </div>
      <ul class="order-items">${items}</ul>
      <div class="summary-line summary-total">
        <span>Итого</span>
        <strong>${money.format(order.totals.total)}</strong>
      </div>
      ${completeButton}
    </article>
  `;
}

function bindOrderControls(root) {
  root.querySelectorAll("[data-complete-order]").forEach((button) => {
    button.addEventListener("click", async () => {
      button.disabled = true;

      try {
        await completeOrder(button.dataset.completeOrder);
      } finally {
        renderAccount();
      }
    });
  });
}

async function completeOrder(orderId) {
  if (!isServerMode()) {
    updateLocalOrderStatus(orderId, "completed");
    return;
  }

  try {
    const response = await fetch(`/api/orders/${orderId}/complete`, { method: "POST" });
    if (!response.ok) throw new Error("Не удалось обновить статус");

    const orders = await response.json();
    saveLocalOrders(orders);
  } catch {
    updateLocalOrderStatus(orderId, "completed");
  }
}
