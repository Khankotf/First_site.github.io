const fs = require("fs");
const http = require("http");
const path = require("path");
const tls = require("tls");
const crypto = require("crypto");

const port = Number(process.env.PORT || 3000);
const rootDir = __dirname;
const dataDir = path.join(rootDir, "data");
const ordersFile = path.join(dataDir, "orders.json");
const outboxDir = path.join(dataDir, "outbox");
const ownerEmail = process.env.ORDER_EMAIL_TO || "khankovv@gmail.com";

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
};

ensureStorage();

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);

    if (req.method === "GET" && url.pathname === "/api/orders") {
      return sendJson(res, readOrders());
    }

    if (req.method === "POST" && url.pathname === "/api/orders") {
      return createOrder(req, res);
    }

    const confirmMatch = url.pathname.match(/^\/api\/orders\/([^/]+)\/confirm$/);
    if (req.method === "GET" && confirmMatch) {
      return confirmOrder(confirmMatch[1], url.searchParams.get("token"), res);
    }

    const completeMatch = url.pathname.match(/^\/api\/orders\/([^/]+)\/complete$/);
    if (req.method === "POST" && completeMatch) {
      return completeOrder(completeMatch[1], res);
    }

    return serveStatic(url.pathname, res);
  } catch (error) {
    console.error(error);
    sendJson(res, { error: "Server error" }, 500);
  }
});

server.listen(port, () => {
  console.log(`iSpace работает: http://localhost:${port}/index.html`);
  console.log(`Заявки отправляются на: ${ownerEmail}`);
});

function ensureStorage() {
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(outboxDir, { recursive: true });

  if (!fs.existsSync(ordersFile)) {
    fs.writeFileSync(ordersFile, "[]", "utf8");
  }
}

function readOrders() {
  try {
    return JSON.parse(fs.readFileSync(ordersFile, "utf8"));
  } catch {
    return [];
  }
}

function writeOrders(orders) {
  fs.writeFileSync(ordersFile, JSON.stringify(orders, null, 2), "utf8");
}

async function createOrder(req, res) {
  const body = await readBody(req);
  const incoming = JSON.parse(body || "{}");
  const orders = readOrders();
  const order = {
    ...incoming,
    id: incoming.id || crypto.randomUUID().slice(0, 8).toUpperCase(),
    status: "pending",
    token: crypto.randomBytes(24).toString("hex"),
    createdAt: incoming.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  orders.unshift(order);
  writeOrders(orders);
  await notifyOwner(order, req);

  sendJson(res, publicOrder(order), 201);
}

function confirmOrder(orderId, token, res) {
  const orders = readOrders();
  const order = orders.find((item) => item.id === orderId);

  if (!order || order.token !== token) {
    return sendHtml(res, statusPage("Ссылка недействительна", "Заказ не найден или ссылка подтверждения устарела."), 404);
  }

  order.status = "in_work";
  order.updatedAt = new Date().toISOString();
  writeOrders(orders);

  sendHtml(res, statusPage("Заказ подтвержден", `Заказ ${order.id} переведен в статус «В работе».`));
}

function completeOrder(orderId, res) {
  const orders = readOrders();
  const order = orders.find((item) => item.id === orderId);

  if (!order) {
    return sendJson(res, { error: "Order not found" }, 404);
  }

  order.status = "completed";
  order.updatedAt = new Date().toISOString();
  writeOrders(orders);
  sendJson(res, orders.map(publicOrder));
}

async function notifyOwner(order, req) {
  const baseUrl = process.env.PUBLIC_BASE_URL || `http://${req.headers.host}`;
  const confirmUrl = `${baseUrl}/api/orders/${order.id}/confirm?token=${order.token}`;
  const text = orderEmailText(order, confirmUrl);
  const html = orderEmailHtml(order, confirmUrl);

  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    fs.writeFileSync(path.join(outboxDir, `order-${order.id}.txt`), text, "utf8");
    fs.writeFileSync(path.join(outboxDir, `order-${order.id}.html`), html, "utf8");
    console.log(`SMTP не настроен. Письмо сохранено: ${path.join(outboxDir, `order-${order.id}.html`)}`);
    return;
  }

  await sendSmtpMail({
    to: ownerEmail,
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    subject: `Новый заказ iSpace ${order.id}`,
    text,
    html,
  });
}

function orderEmailText(order, confirmUrl) {
  const items = order.items.map((item) => `${item.name} x ${item.qty} - ${formatRub(item.price * item.qty)}`).join("\n");

  return [
    `Новый заказ ${order.id}`,
    `Статус: Ожидает подтверждения`,
    `Покупатель: ${order.customer.name}`,
    `Телефон: ${order.customer.phone}`,
    `Email: ${order.customer.email}`,
    `Адрес: ${order.customer.address}`,
    "",
    items,
    "",
    `Итого: ${formatRub(order.totals.total)}`,
    `Подтвердить заказ: ${confirmUrl}`,
  ].join("\n");
}

function orderEmailHtml(order, confirmUrl) {
  const items = order.items.map((item) => `
    <tr>
      <td style="padding:8px 0;border-bottom:1px solid #eee;">${escapeHtml(item.name)} x ${item.qty}</td>
      <td style="padding:8px 0;border-bottom:1px solid #eee;text-align:right;">${formatRub(item.price * item.qty)}</td>
    </tr>
  `).join("");

  return `
    <div style="font-family:Arial,sans-serif;color:#1d1d1f;max-width:640px;">
      <h1>Новый заказ ${escapeHtml(order.id)}</h1>
      <p><strong>Статус:</strong> Ожидает подтверждения</p>
      <p><strong>Покупатель:</strong> ${escapeHtml(order.customer.name)}<br>
      <strong>Телефон:</strong> ${escapeHtml(order.customer.phone)}<br>
      <strong>Email:</strong> ${escapeHtml(order.customer.email)}<br>
      <strong>Адрес:</strong> ${escapeHtml(order.customer.address)}</p>
      <table style="width:100%;border-collapse:collapse;">${items}</table>
      <p style="font-size:20px;"><strong>Итого: ${formatRub(order.totals.total)}</strong></p>
      <p><a href="${confirmUrl}" style="display:inline-block;padding:12px 18px;background:#1d1d1f;color:#fff;text-decoration:none;border-radius:8px;">Подтвердить заказ</a></p>
    </div>
  `;
}

async function sendSmtpMail({ to, from, subject, text, html }) {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 465);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const socket = tls.connect(port, host, { servername: host });

  const read = createSmtpReader(socket);
  const command = async (line) => {
    socket.write(`${line}\r\n`);
    return read();
  };

  await read();
  await command(`EHLO localhost`);
  await command("AUTH LOGIN");
  await command(Buffer.from(user).toString("base64"));
  await command(Buffer.from(pass).toString("base64"));
  await command(`MAIL FROM:<${from}>`);
  await command(`RCPT TO:<${to}>`);
  await command("DATA");

  const boundary = `ispace-${crypto.randomBytes(12).toString("hex")}`;
  const message = [
    `From: ${from}`,
    `To: ${to}`,
    `Subject: =?UTF-8?B?${Buffer.from(subject).toString("base64")}?=`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: 8bit",
    "",
    text,
    `--${boundary}`,
    "Content-Type: text/html; charset=utf-8",
    "Content-Transfer-Encoding: 8bit",
    "",
    html,
    `--${boundary}--`,
    ".",
  ].join("\r\n");

  socket.write(`${message}\r\n`);
  await read();
  await command("QUIT");
  socket.end();
}

function createSmtpReader(socket) {
  let buffer = "";

  return () => new Promise((resolve, reject) => {
    const onData = (chunk) => {
      buffer += chunk.toString("utf8");
      const lines = buffer.split(/\r?\n/);
      const lastLine = lines.findLast((line) => /^\d{3} /.test(line));

      if (!lastLine) return;

      socket.off("data", onData);
      socket.off("error", reject);
      const response = buffer;
      buffer = "";
      const code = Number(lastLine.slice(0, 3));

      if (code >= 400) {
        reject(new Error(response));
      } else {
        resolve(response);
      }
    };

    socket.on("data", onData);
    socket.once("error", reject);
  });
}

function publicOrder(order) {
  const { token, ...safeOrder } = order;
  return safeOrder;
}

function serveStatic(requestPath, res) {
  const cleanPath = decodeURIComponent(requestPath === "/" ? "/index.html" : requestPath);
  const filePath = path.normalize(path.join(rootDir, cleanPath));

  if (!filePath.startsWith(rootDir)) {
    return sendHtml(res, "Forbidden", 403);
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      return sendHtml(res, "Not found", 404);
    }

    res.writeHead(200, { "Content-Type": contentTypes[path.extname(filePath)] || "application/octet-stream" });
    res.end(content);
  });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        req.destroy();
        reject(new Error("Request body is too large"));
      }
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

function sendJson(res, data, status = 200) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

function sendHtml(res, html, status = 200) {
  res.writeHead(status, { "Content-Type": "text/html; charset=utf-8" });
  res.end(html);
}

function statusPage(title, message) {
  return `
    <!DOCTYPE html>
    <html lang="ru">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${escapeHtml(title)} - iSpace</title>
      <link rel="stylesheet" href="/style.css">
    </head>
    <body>
      <main>
        <section class="page-title">
          <p class="eyebrow">Статус заказа</p>
          <h1>${escapeHtml(title)}</h1>
          <p>${escapeHtml(message)}</p>
          <a class="button primary" href="/account.html">Открыть кабинет</a>
        </section>
      </main>
    </body>
    </html>
  `;
}

function formatRub(value) {
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 0,
  }).format(value);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
