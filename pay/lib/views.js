// Server-rendered pages. Every value from users goes through esc().
// The name and website shown to customers come from settings, so the same portal can run as
// AtStay (default) or Atraski, e.g. BRAND_NAME=Atraski BRAND_SITE=atraski.com.
const brand = () => process.env.BRAND_NAME || "AtStay";
const footer = () => process.env.BRAND_FOOTER || (brand() === "AtStay" ? "AtStay · by Atraski · atstay.in" : `${brand()}${process.env.BRAND_SITE ? " · " + process.env.BRAND_SITE : ""}`);
export const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const rupees = (n) => "₹" + Number(n).toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(Number(n)) ? 0 : 2, maximumFractionDigits: 2 });
const when = (d) => (d ? new Date(d).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "");

const CSS = `
:root{--forest:#0E3B34;--teal:#3A9A8C;--brand:#67C7B9;--mint:#EAF5F2;--ink:#0F1D1A;--muted:#5D6B68;--line:#D8E4E1;--bg:#F6F9F8;--warn:#9A5B00;--warn-bg:#FFF4DD;--bad:#A23B2C;--good:#1E7A4F;--good-bg:#E4F5EC}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 "Helvetica Neue",Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased}
a{color:var(--teal)}
.top{background:var(--forest);color:#fff}
.top .in{max-width:1080px;margin:0 auto;padding:14px 20px;display:flex;align-items:center;justify-content:space-between;gap:12px}
.logo{font-weight:700;font-size:20px;letter-spacing:-.3px;color:#fff;text-decoration:none}.logo span{color:var(--brand)}
.top form{margin:0}.top button{background:transparent;color:#cfe7e1;border:1px solid #2c5e56;border-radius:6px;padding:6px 12px;font:inherit;font-size:14px;cursor:pointer}
main{max-width:1080px;margin:0 auto;padding:28px 20px 60px}
h1{font-size:28px;letter-spacing:-.5px;margin:0 0 6px;color:var(--forest)}
h2{font-size:19px;margin:0 0 14px;color:var(--forest)}
.sub{color:var(--muted);margin:0 0 22px}
.card{background:#fff;border:1px solid var(--line);border-radius:12px;padding:22px}
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.grid .full{grid-column:1/-1}
label{display:block;font-size:14px;font-weight:600;margin-bottom:6px}
label small{font-weight:400;color:var(--muted)}
input,select,textarea{width:100%;font:inherit;padding:10px 12px;border:1px solid #c6d6d2;border-radius:8px;background:#fff;color:var(--ink)}
input:focus,select:focus,textarea:focus{outline:2px solid var(--brand);border-color:var(--teal)}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;background:var(--forest);color:#fff;border:0;border-radius:8px;padding:11px 18px;font:inherit;font-weight:700;cursor:pointer;text-decoration:none}
.btn.alt{background:#fff;color:var(--forest);border:1px solid var(--line)}
.btn.wa{background:#1F8F5A}
.btn.small{padding:7px 11px;font-size:14px}
.btn:focus-visible{outline:3px solid var(--brand);outline-offset:2px}
.stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin:0 0 22px}
.stat{background:#fff;border:1px solid var(--line);border-radius:12px;padding:16px 18px}
.stat b{display:block;font-size:24px;color:var(--forest);font-variant-numeric:tabular-nums}
.stat span{color:var(--muted);font-size:14px}
.tbl{overflow-x:auto;border:1px solid var(--line);border-radius:12px;background:#fff}
table{border-collapse:collapse;width:100%;min-width:760px;font-size:15px}
th,td{text-align:left;padding:11px 14px;border-bottom:1px solid var(--line);vertical-align:middle}
th{font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);background:#FAFCFB}
tr:last-child td{border-bottom:0}
td.n{font-variant-numeric:tabular-nums;white-space:nowrap}
.pill{display:inline-block;font-size:12px;font-weight:700;padding:3px 9px;border-radius:999px;text-transform:uppercase;letter-spacing:.04em}
.pill.paid{background:var(--good-bg);color:var(--good)}.pill.pending{background:var(--warn-bg);color:var(--warn)}
.pill.cancelled,.pill.expired{background:#EEF1F0;color:var(--muted)}
.actions{display:flex;gap:6px;flex-wrap:wrap}
.notice{border-radius:10px;padding:12px 14px;margin:0 0 18px;font-size:15px}
.notice.warn{background:var(--warn-bg);color:var(--warn)}.notice.good{background:var(--good-bg);color:var(--good)}.notice.bad{background:#FBEAE7;color:var(--bad)}
.linkbox{display:flex;gap:8px;margin:14px 0}.linkbox input{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:14px}
.muted{color:var(--muted)}
/* customer page */
.pay{max-width:460px;margin:0 auto;padding:28px 18px 50px}
.pay .card{padding:26px}
.amount{font-size:44px;font-weight:700;letter-spacing:-1.5px;color:var(--forest);margin:6px 0 2px;font-variant-numeric:tabular-nums}
.row{display:flex;justify-content:space-between;gap:16px;padding:10px 0;border-top:1px solid var(--line);font-size:15px}
.row span:first-child{color:var(--muted)}
.row span:last-child{text-align:right;overflow-wrap:anywhere}
.tick{width:58px;height:58px;border-radius:50%;background:var(--good-bg);color:var(--good);display:flex;align-items:center;justify-content:center;font-size:30px;margin-bottom:10px}
.foot{text-align:center;color:var(--muted);font-size:13px;margin-top:18px}
@media (max-width:640px){.grid,.stats{grid-template-columns:1fr}.amount{font-size:38px}}
`;

export function page(title, body, { admin } = {}) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · ${esc(brand())} Pay</title><meta name="robots" content="noindex"><style>${CSS}</style></head><body>
<header class="top"><div class="in"><a class="logo" href="${admin ? "/admin" : "#"}">${esc(brand())} <span>Pay</span></a>${admin ? `<form method="post" action="/admin/logout"><button type="submit">Sign out</button></form>` : ""}</div></header>
${body}</body></html>`;
}

export function loginPage(error) {
  return page("Sign in", `<main style="max-width:420px"><h1>Team sign-in</h1><p class="sub">Create and track ${esc(brand())} payment links.</p>
${error ? `<div class="notice bad">${esc(error)}</div>` : ""}
<form class="card" method="post" action="/admin/login">
<label for="name">Your name</label><input id="name" name="name" required maxlength="40" autocomplete="name">
<div style="height:14px"></div>
<label for="password">Team password</label><input id="password" name="password" type="password" required autocomplete="current-password">
<div style="height:18px"></div><button class="btn" type="submit" style="width:100%">Sign in</button></form></main>`);
}

const statusPill = (s) => `<span class="pill ${esc(s)}">${esc(s)}</span>`;

export function waLink(r, url) {
  const digits = String(r.customerPhone || "").replace(/\D/g, "");
  const phone = digits.length === 10 ? "91" + digits : digits;
  const text = `Hi ${r.customerName.split(" ")[0]}, here is your ${brand()} payment link for ${r.purpose}: ${rupees(r.amount)}\n${url}`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

export function adminHome({ requests, flash, cfReady, mode, baseUrl, me }) {
  const paid = requests.filter((r) => r.status === "paid");
  const pending = requests.filter((r) => r.status === "pending");
  const sum = (xs) => xs.reduce((a, r) => a + Number(r.amount), 0);
  const rows = requests.map((r) => {
    const url = `${baseUrl}/p/${r._id}`;
    return `<tr><td><b>${esc(r.customerName)}</b><br><span class="muted" style="font-size:13px">${esc(r.customerPhone || r.customerEmail || "")}</span></td>
<td>${esc(r.purpose)}${r.note ? `<br><span class="muted" style="font-size:13px">Note: ${esc(r.note)}</span>` : ""}</td>
<td class="n"><b>${rupees(r.amount)}</b></td><td>${statusPill(r.status)}${(r.extraPaidOrders || []).length ? ` <span class="pill cancelled" style="background:#FBEAE7;color:var(--bad)">paid twice</span>` : ""}${r.paidAt ? `<br><span class="muted" style="font-size:13px">${when(r.paidAt)}</span>` : ""}</td>
<td class="n muted" style="font-size:13px">${when(r.createdAt)}<br>${esc(r.createdBy)}</td>
<td><div class="actions"><a class="btn alt small" href="/admin/r/${esc(r._id)}">Open</a>${r.status === "pending" ? `<button class="btn alt small" type="button" data-copy="${esc(url)}">Copy link</button><a class="btn wa small" href="${esc(waLink(r, url))}" target="_blank" rel="noopener">WhatsApp</a>` : ""}</div></td></tr>`;
  }).join("");
  return page("Payment links", `<main>
${!cfReady ? `<div class="notice warn">Cashfree keys aren't set yet, so customers can't pay. Add CASHFREE_APP_ID and CASHFREE_SECRET_KEY in the hosting settings.</div>` : mode === "sandbox" ? `<div class="notice warn">Test mode: payments use Cashfree's sandbox and no real money moves.</div>` : ""}
${flash ? `<div class="notice good">${flash}</div>` : ""}
<h1>Payment links</h1><p class="sub">Signed in as ${esc(me)}. Create a request, send the link, and it's marked paid when the customer pays.</p>
<div class="stats"><div class="stat"><b>${rupees(sum(paid))}</b><span>collected · ${paid.length} paid</span></div>
<div class="stat"><b>${rupees(sum(pending))}</b><span>waiting · ${pending.length} pending</span></div>
<div class="stat"><b>${requests.length}</b><span>requests in total</span></div></div>
<div class="card" style="margin-bottom:26px"><h2>New payment request</h2>
<form method="post" action="/admin/requests"><div class="grid">
<div><label for="customerName">Customer name</label><input id="customerName" name="customerName" required maxlength="80"></div>
<div><label for="amount">Amount (₹) <small>final amount the customer pays</small></label><input id="amount" name="amount" required inputmode="decimal" pattern="[0-9]+(\\.[0-9]{1,2})?" placeholder="4500"></div>
<div><label for="customerPhone">Mobile <small>for WhatsApp and Cashfree</small></label><input id="customerPhone" name="customerPhone" inputmode="tel" maxlength="15" placeholder="98XXXXXXXX"></div>
<div><label for="customerEmail">Email <small>optional</small></label><input id="customerEmail" name="customerEmail" type="email" maxlength="120"></div>
<div class="full"><label for="purpose">What it's for <small>shown to the customer</small></label><input id="purpose" name="purpose" required maxlength="140" placeholder="Advance for Mowgli Town, 12–14 Jan, 2 guests"></div>
<div><label for="expiresDays">Link expires</label><select id="expiresDays" name="expiresDays"><option value="1">In 1 day</option><option value="3">In 3 days</option><option value="7" selected>In 7 days</option><option value="30">In 30 days</option><option value="0">Never</option></select></div>
<div><label for="note">Internal note <small>only your team sees this</small></label><input id="note" name="note" maxlength="200"></div>
</div><div style="height:16px"></div><button class="btn" type="submit">Create payment link</button></form></div>
<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><h2 style="margin:0">All requests</h2><a class="btn alt small" href="/admin/export.csv">Download CSV</a></div>
${requests.length ? `<div class="tbl"><table><thead><tr><th>Customer</th><th>For</th><th>Amount</th><th>Status</th><th>Created</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : `<div class="card muted">No payment requests yet. Create the first one above.</div>`}
</main>${COPY_JS}`, { admin: true });
}

export function adminDetail({ r, baseUrl }) {
  const url = `${baseUrl}/p/${r._id}`;
  return page(r.customerName, `<main style="max-width:720px"><p><a href="/admin">← All requests</a></p>
<h1>${esc(r.customerName)} · ${rupees(r.amount)}</h1><p class="sub">${statusPill(r.status)}&nbsp; ${esc(r.purpose)}</p>
${(r.extraPaidOrders || []).length ? `<div class="notice bad">The customer paid more than once. Refund these extra payments from the Cashfree dashboard: ${r.extraPaidOrders.map(esc).join(", ")}</div>` : ""}
${r.status === "pending" ? `<div class="card"><h2>Share the link</h2><div class="linkbox"><input id="link" value="${esc(url)}" readonly><button class="btn alt" type="button" data-copy="${esc(url)}">Copy</button></div>
<div class="actions"><a class="btn wa" href="${esc(waLink(r, url))}" target="_blank" rel="noopener">Send on WhatsApp</a><a class="btn alt" href="${esc(url)}" target="_blank" rel="noopener">Preview the customer page</a></div></div><div style="height:16px"></div>` : ""}
<div class="card"><h2>Details</h2>
<div class="row"><span>Customer</span><span>${esc(r.customerName)}</span></div>
<div class="row"><span>Mobile</span><span>${esc(r.customerPhone || "–")}</span></div>
<div class="row"><span>Email</span><span>${esc(r.customerEmail || "–")}</span></div>
<div class="row"><span>Amount</span><span>${rupees(r.amount)}</span></div>
<div class="row"><span>Created</span><span>${when(r.createdAt)} by ${esc(r.createdBy || "–")}</span></div>
<div class="row"><span>Expires</span><span>${r.expiresAt ? when(r.expiresAt) : "Never"}</span></div>
${r.note ? `<div class="row"><span>Internal note</span><span>${esc(r.note)}</span></div>` : ""}
${r.status === "paid" ? `<div class="row"><span>Paid</span><span>${when(r.paidAt)}</span></div><div class="row"><span>Method</span><span>${esc(r.paymentGroup || "–")}</span></div><div class="row"><span>Cashfree payment ID</span><span>${esc(r.cfPaymentId || "–")}</span></div><div class="row"><span>Order ID</span><span>${esc(r.paidOrderId || "–")}</span></div>` : ""}
<div class="row"><span>Checkout attempts</span><span>${r.orders.length}</span></div>
</div>
${r.status === "pending" ? `<form method="post" action="/admin/r/${esc(r._id)}/cancel" style="margin-top:16px"><button class="btn alt" type="submit">Cancel this request</button> <span class="muted" style="font-size:14px">The link stops working. Use this if the customer paid another way.</span></form>` : ""}
</main>${COPY_JS}`, { admin: true });
}

const COPY_JS = `<script>document.addEventListener("click",function(e){var b=e.target.closest("[data-copy]");if(!b)return;var t=b.getAttribute("data-copy"),o=b.textContent;function done(){b.textContent="Copied";setTimeout(function(){b.textContent=o},1500)}if(navigator.clipboard)navigator.clipboard.writeText(t).then(done,function(){prompt("Copy this link",t)});else prompt("Copy this link",t)});</script>`;

// ---------------- Customer page ----------------
export function payPage({ r, state, mode, message }) {
  const head = `<div class="muted" style="font-size:14px">Payment request from <b style="color:var(--forest)">${esc(brand())}</b></div>`;
  const details = `<div class="row"><span>For</span><span>${esc(r.purpose)}</span></div><div class="row"><span>Name</span><span>${esc(r.customerName)}</span></div>`;
  let body;
  if (state === "paid") {
    body = `<div class="tick">✓</div><h1>Payment received</h1><div class="amount">${rupees(r.amount)}</div><p class="muted" style="margin-top:0">Thank you, ${esc(r.customerName.split(" ")[0])}. You can close this page or screenshot it as your receipt.</p>
${details}<div class="row"><span>Paid on</span><span>${when(r.paidAt)}</span></div><div class="row"><span>Reference</span><span>${esc(r.cfPaymentId || r.paidOrderId || "")}</span></div>`;
  } else if (state === "cancelled" || state === "expired") {
    body = `${head}<h1 style="margin-top:10px">This link is ${state === "expired" ? "no longer active" : "cancelled"}</h1><p class="muted">Please ask ${esc(brand())} for a new payment link.</p>${details}`;
  } else if (state === "unavailable") {
    body = `${head}<div class="amount">${rupees(r.amount)}</div>${details}<div class="notice warn" style="margin-top:16px">Online payment isn't switched on yet. Please contact ${esc(brand())}.</div>`;
  } else {
    body = `${head}<div class="amount">${rupees(r.amount)}</div>${details}
${message ? `<div class="notice ${message.kind}" style="margin-top:16px">${esc(message.text)}</div>` : ""}
<form id="payform" style="margin-top:18px">
${r.customerPhone ? "" : `<label for="phone">Your mobile number <small>needed by the payment gateway</small></label><input id="phone" name="phone" inputmode="tel" required pattern="[0-9+ ]{10,15}" maxlength="15" style="margin-bottom:14px">`}
<button class="btn" id="paybtn" type="submit" style="width:100%;padding:14px;font-size:17px">Pay ${rupees(r.amount)}</button></form>
<p class="muted" style="font-size:13px;margin:12px 0 0;text-align:center">UPI, cards and net banking · secured by Cashfree${mode === "sandbox" ? " · test mode, no real money" : ""}</p>
<script src="https://sdk.cashfree.com/js/v3/cashfree.js"></script>
<script>
document.getElementById("payform").addEventListener("submit", async function (e) {
  e.preventDefault();
  var btn = document.getElementById("paybtn"); var label = btn.textContent;
  btn.disabled = true; btn.textContent = "Opening secure checkout…";
  try {
    var phone = document.getElementById("phone");
    var res = await fetch(location.pathname + "/order", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phone: phone ? phone.value : "" }) });
    var data = await res.json();
    if (!res.ok) throw new Error(data.message || "Couldn't start the payment.");
    if (data.paid) { location.reload(); return; }
    var cashfree = Cashfree({ mode: data.mode });
    cashfree.checkout({ paymentSessionId: data.paymentSessionId, redirectTarget: "_self" });
  } catch (err) { alert(err.message); btn.disabled = false; btn.textContent = label; }
});
</script>`;
  }
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pay ${esc(rupees(r.amount))} · ${esc(brand())}</title><meta name="robots" content="noindex"><style>${CSS}</style></head><body>
<header class="top"><div class="in" style="max-width:460px"><span class="logo">${esc(brand())} <span>Pay</span></span></div></header>
<div class="pay"><div class="card">${body}</div><p class="foot">${esc(footer())}</p></div></body></html>`;
}

export function notFoundPage() {
  return page("Link not found", `<main style="max-width:460px"><h1>Link not found</h1><p class="sub">Check the link, or ask ${esc(brand())} to send it again.</p></main>`);
}
