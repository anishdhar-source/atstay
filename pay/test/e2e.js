// End-to-end test of AtStay Pay against a fake Cashfree server. No keys or network needed.
// Run: npm test (from pay/)
import http from "http";
import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "atstay-pay-"));
const CF_PORT = 4911, APP_PORT = 4912, BASE = `http://localhost:${APP_PORT}`;
Object.assign(process.env, {
  NODE_ENV: "test", PORT: String(APP_PORT), PUBLIC_URL: BASE, DATA_FILE: path.join(tmp, "requests.json"),
  ADMIN_PASSWORD: "test-password", SESSION_SECRET: "s".repeat(64),
  CASHFREE_APP_ID: "TEST_APP", CASHFREE_SECRET_KEY: "TEST_SECRET", CASHFREE_ENVIRONMENT: "sandbox",
  CASHFREE_BASE_URL: `http://localhost:${CF_PORT}`,
});
delete process.env.MONGODB_URI;

// ---------- fake Cashfree ----------
const orders = new Map();
const fake = http.createServer((req, res) => {
  let body = ""; req.on("data", (c) => (body += c));
  req.on("end", () => {
    const send = (code, obj) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(JSON.stringify(obj)); };
    if (req.headers["x-client-id"] !== "TEST_APP" || req.headers["x-client-secret"] !== "TEST_SECRET") return send(401, { message: "auth" });
    if (req.method === "POST" && req.url === "/orders") {
      const o = JSON.parse(body);
      orders.set(o.order_id, { ...o, order_status: "ACTIVE" });
      return send(200, { order_id: o.order_id, payment_session_id: "session_" + o.order_id, order_status: "ACTIVE" });
    }
    let m;
    if ((m = /^\/orders\/([^/]+)\/payments$/.exec(req.url))) {
      const o = orders.get(decodeURIComponent(m[1]));
      return send(200, o && o.order_status === "PAID" ? [{ payment_status: "SUCCESS", cf_payment_id: 555000 + orders.size, payment_group: "upi" }] : []);
    }
    if ((m = /^\/orders\/([^/]+)$/.exec(req.url))) {
      const o = orders.get(decodeURIComponent(m[1]));
      return o ? send(200, { order_id: o.order_id, order_status: o.order_status }) : send(404, { message: "not found" });
    }
    send(404, { message: "?" });
  });
});
const pay = (orderId) => { orders.get(orderId).order_status = "PAID"; };

const log = []; let fails = 0;
const ok = (c, m) => { log.push((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
let cookie = "";
async function req(method, url, { form, json, headers = {}, raw } = {}) {
  const h = { ...headers }; if (cookie) h.cookie = cookie;
  let body;
  if (form) { h["Content-Type"] = "application/x-www-form-urlencoded"; body = new URLSearchParams(form).toString(); }
  if (json) { h["Content-Type"] = "application/json"; body = JSON.stringify(json); }
  if (raw !== undefined) body = raw;
  const r = await fetch(BASE + url, { method, headers: h, body, redirect: "manual" });
  const set = r.headers.get("set-cookie"); if (set) cookie = set.split(";")[0];
  return { status: r.status, location: r.headers.get("location"), text: await r.text(), headers: r.headers };
}
const signWebhook = (body, ts) => crypto.createHmac("sha256", "TEST_SECRET").update(ts + body).digest("base64");

await new Promise((r) => fake.listen(CF_PORT, r));
const { createApp } = await import("../app.js");
const server = createApp().listen(APP_PORT);
await new Promise((r) => server.on("listening", r));

try {
  // Sign-in
  let r = await req("GET", "/admin");
  ok(r.status === 303 && r.location === "/admin/login", "admin needs sign-in");
  r = await req("POST", "/admin/login", { form: { name: "Riya", password: "wrong" } });
  ok(r.status === 401 && !cookie, "wrong password is refused");
  r = await req("POST", "/admin/login", { form: { name: "Riya", password: "test-password" } });
  ok(r.status === 303 && cookie.startsWith("atstay_pay_admin="), "right password signs in");
  r = await req("GET", "/admin");
  ok(r.status === 200 && r.text.includes("Signed in as Riya") && r.text.includes("Test mode"), "dashboard opens, shows test mode");

  // Validation
  r = await req("POST", "/admin/requests", { form: { customerName: "", purpose: "x", amount: "0" } });
  ok(r.status === 400 && r.text.includes("customer name"), "form rejects missing name and bad amount");
  r = await req("POST", "/admin/requests", { form: { customerName: "A", purpose: "x", amount: "100", customerPhone: "12345" } });
  ok(r.status === 400 && r.text.includes("valid Indian mobile"), "form rejects a bad phone number");

  // Create a request (name with HTML to check escaping)
  r = await req("POST", "/admin/requests", { form: { customerName: "Priya <b>Sharma</b>", customerPhone: "+91 98765 43210", purpose: "Advance for Mowgli Town, 12–14 Jan", amount: "4,500", expiresDays: "7", note: "via call" } });
  ok(r.status === 303 && /\/admin\?created=[A-Za-z0-9]{10}$/.test(r.location), "request created");
  const id = r.location.split("=")[1];
  r = await req("GET", "/admin");
  ok(r.text.includes("Priya &lt;b&gt;Sharma&lt;/b&gt;") && !r.text.includes("<b>Sharma</b>"), "names are escaped on the dashboard");
  ok(r.text.includes("₹4,500") && r.text.includes("wa.me/919876543210"), "amount shown, WhatsApp link uses +91 number");
  r = await req("GET", `/admin/r/${id}`);
  ok(r.text.includes(`${BASE}/p/${id}`) && r.text.includes("via call"), "detail page shows the link and internal note");

  // Customer page (no admin cookie)
  const adminCookie = cookie; cookie = "";
  r = await req("GET", `/p/${id}`);
  ok(r.status === 200 && r.text.includes("Pay ₹4,500") && !r.text.includes("via call"), "customer sees amount, not the internal note");
  ok(!r.text.includes('id="phone"'), "no phone box when the team already added a number");
  r = await req("POST", `/p/${id}/order`, { json: {} });
  const o1 = JSON.parse(r.text);
  ok(r.status === 200 && o1.paymentSessionId?.startsWith("session_PAY_" + id) && o1.mode === "sandbox", "order created with Cashfree");
  const order1 = o1.paymentSessionId.replace("session_", "");
  ok(orders.get(order1).customer_details.customer_phone === "9876543210" && orders.get(order1).order_amount === 4500, "Cashfree gets the right phone and amount");
  ok(orders.get(order1).order_meta.return_url === `${BASE}/p/${id}?order_id={order_id}`, "return URL points back to the link");

  // Return without paying
  r = await req("GET", `/p/${id}?order_id=${order1}`);
  ok(r.text.includes("completed. You can try again"), "unpaid return asks to try again");
  // Pay, then return
  pay(order1);
  r = await req("GET", `/p/${id}?order_id=${order1}`);
  ok(r.text.includes("Payment received") && r.text.includes("555"), "paid return shows the receipt with reference");
  r = await req("POST", `/p/${id}/order`, { json: {} });
  ok(JSON.parse(r.text).paid === true, "a paid link can't start a new payment");
  // A made-up order id is ignored
  r = await req("GET", `/p/${id}?order_id=PAY_${id}_1`);
  ok(r.text.includes("Payment received"), "unknown order ids don't change anything");

  // Second request, paid through the webhook only, with a phone typed on the page
  cookie = adminCookie;
  r = await req("POST", "/admin/requests", { form: { customerName: "Arjun Mehta", purpose: "Rafting, 2 people", amount: "2400.50", expiresDays: "0" } });
  const id2 = r.location.split("=")[1];
  cookie = "";
  r = await req("GET", `/p/${id2}`);
  ok(r.text.includes('id="phone"') && r.text.includes("₹2,400.50"), "phone box shown when no number; paise shown");
  r = await req("POST", `/p/${id2}/order`, { json: { phone: "123" } });
  ok(r.status === 400, "bad phone on the payment page is refused");
  r = await req("POST", `/p/${id2}/order`, { json: { phone: "9811122233" } });
  const order2 = JSON.parse(r.text).paymentSessionId.replace("session_", "");
  pay(order2);
  const body = JSON.stringify({ type: "PAYMENT_SUCCESS_WEBHOOK", data: { order: { order_id: order2 }, payment: { payment_status: "SUCCESS" } } });
  const ts = String(Math.floor(Date.now() / 1000));
  r = await req("POST", "/webhook/cashfree", { raw: body, headers: { "Content-Type": "application/json", "x-webhook-timestamp": ts, "x-webhook-signature": "bad" } });
  ok(r.status === 400, "webhook with a bad signature is refused");
  r = await req("POST", "/webhook/cashfree", { raw: body, headers: { "Content-Type": "application/json", "x-webhook-timestamp": ts, "x-webhook-signature": signWebhook(body, ts) } });
  ok(r.status === 200, "signed webhook accepted");
  r = await req("GET", `/p/${id2}`);
  ok(r.text.includes("Payment received"), "webhook marked the request paid");

  // Paid twice: a second order paid on an already-paid request is flagged
  cookie = adminCookie;
  r = await req("POST", "/admin/requests", { form: { customerName: "Sara Khan", customerPhone: "9000000001", purpose: "Yoga class", amount: "299", expiresDays: "1" } });
  const id3 = r.location.split("=")[1];
  cookie = "";
  const a = JSON.parse((await req("POST", `/p/${id3}/order`, { json: {} })).text).paymentSessionId.replace("session_", "");
  const b = JSON.parse((await req("POST", `/p/${id3}/order`, { json: {} })).text).paymentSessionId.replace("session_", "");
  pay(a); pay(b);
  await req("GET", `/p/${id3}?order_id=${a}`);
  const body3 = JSON.stringify({ data: { order: { order_id: b }, payment: { payment_status: "SUCCESS" } } });
  await req("POST", "/webhook/cashfree", { raw: body3, headers: { "x-webhook-timestamp": ts, "x-webhook-signature": signWebhook(body3, ts) } });
  cookie = adminCookie;
  r = await req("GET", `/admin/r/${id3}`);
  ok(r.text.includes("paid more than once") && r.text.includes(b), "a second payment on the same link is flagged for refund");

  // Cancel and expiry
  r = await req("POST", "/admin/requests", { form: { customerName: "Cancel Me", customerPhone: "9000000002", purpose: "Test", amount: "100", expiresDays: "7" } });
  const id4 = r.location.split("=")[1];
  await req("POST", `/admin/r/${id4}/cancel`);
  cookie = "";
  r = await req("GET", `/p/${id4}`);
  ok(r.text.includes("cancelled") && !r.text.includes("payform"), "cancelled link can't be paid");
  r = await req("POST", `/p/${id4}/order`, { json: {} });
  ok(r.status === 409, "cancelled link refuses new orders");
  // Force one pending request into the past
  cookie = adminCookie;
  r = await req("POST", "/admin/requests", { form: { customerName: "Old Link", customerPhone: "9000000003", purpose: "Test", amount: "100", expiresDays: "1" } });
  const id5 = r.location.split("=")[1];
  const data = JSON.parse(fs.readFileSync(process.env.DATA_FILE, "utf8"));
  data.find((d) => d._id === id5).expiresAt = new Date(Date.now() - 1000).toISOString();
  fs.writeFileSync(process.env.DATA_FILE, JSON.stringify(data));
  cookie = "";
  r = await req("GET", `/p/${id5}`);
  ok(r.text.includes("no longer active"), "expired link shows as no longer active");

  // CSV and sign-out
  cookie = adminCookie;
  r = await req("GET", "/admin/export.csv");
  ok(r.headers.get("content-type").startsWith("text/csv") && r.text.includes("Arjun Mehta") && r.text.split("\n").length === 6, "CSV export has every request");
  r = await req("GET", "/admin");
  ok(r.text.includes("₹7,199.50"), "dashboard totals collected money (4,500 + 2,400.50 + 299)");
  // Atraski branding through settings
  process.env.BRAND_NAME = "Atraski"; process.env.BRAND_SITE = "atraski.com";
  cookie = "";
  r = await req("GET", `/p/${id2}`);
  ok(r.text.includes("Payment request") || r.text.includes("Payment received"), "customer page still works with Atraski branding");
  ok(r.text.includes("Atraski <span>Pay</span>") && r.text.includes("Atraski · atraski.com") && !r.text.includes("AtStay"), "pages show Atraski, not AtStay, when BRAND_NAME=Atraski");
  delete process.env.BRAND_NAME; delete process.env.BRAND_SITE;
  cookie = adminCookie;
  await req("POST", "/admin/logout");
  r = await req("GET", "/admin");
  ok(r.status === 303, "signed out");
  r = await req("GET", "/p/doesnotexist");
  ok(r.status === 404, "unknown link shows not found");
} catch (e) {
  ok(false, "crashed: " + e.stack);
}
console.log(log.join("\n"));
console.log(fails ? `\n${fails} failed` : `\nAll ${log.length} checks passed`);
server.close(); fake.close();
process.exit(fails ? 1 : 0);
