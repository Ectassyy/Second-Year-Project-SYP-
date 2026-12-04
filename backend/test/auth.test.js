process.env.JWT_SECRET = "test-secret"; process.env.OTP_SECRET = "test-otp"; process.env.NODE_ENV = "test"; process.env.AUTH_RATE_LIMIT = "1000";
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const bcrypt = require("bcrypt");

// Swap the real Prisma client for the in-memory fake before the app loads.
const fake = require("./fakePrisma");
const prismaPath = require.resolve("../src/config/prisma");
require.cache[prismaPath] = { id: prismaPath, filename: prismaPath, loaded: true, exports: fake };
const app = require("../src/app");

let server, base; const mails = [];
const origLog = console.log;
console.log = (...a) => { const m = String(a[0]).match(/^\[DEV MAIL\] to=(\S+) \| .* \| (\d{6})$/); m ? mails.push({ to: m[1], code: m[2] }) : origLog(...a); };
const lastCode = (to) => mails.filter((m) => m.to === to).pop().code;

test.before(async () => {
  fake.db.users.push({ id: 900, name: "BizLink Admin", email: "admin@bizlink.local", phone: "0000000000", passwordHash: await bcrypt.hash("Admin@12345", 4), role: "ADMIN", status: "ACTIVE" });
  await new Promise((r) => { server = app.listen(0, r); });
  base = `http://localhost:${server.address().port}/api/auth`;
});
test.after(() => server.close());

const post = (p, body) => fetch(base + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
function bizForm(over = {}, withFile = true) {
  const f = new FormData();
  const v = { fullName: "Ram Shrestha", businessName: "Shrestha Traders", email: "ram@shrestha.com", contactNumber: "+9779812345678", password: "Password1", scale: "SMALL", panNumber: "123456789", businessTypes: JSON.stringify([1, 2]), ...over };
  Object.entries(v).forEach(([k, x]) => x !== undefined && f.append(k, x));
  if (withFile) f.append("certificate", new Blob(["%PDF-1.4 test"], { type: "application/pdf" }), "company-registration.pdf");
  return f;
}

test("business types list matches the design", async () => {
  const r = await fetch(base + "/business-types"); const t = await r.json();
  assert.equal(r.status, 200); assert.deepEqual(t.map((x) => x.name).sort(), ["Food & drink", "IT Services", "Manufacturing", "Other", "Retail", "Wholesale"]);
});

test("consumer: validation, register, duplicate, login", async () => {
  let r = await post("/register/consumer", { name: "Sita Karki", email: "sita@test.com", phone: "+9779800000000", password: "short" });
  assert.equal(r.status, 400); assert.equal((await r.json()).errors[0].field, "password");
  r = await post("/register/consumer", { name: "Sita Karki", email: "sita@test.com", phone: "+977 98000", password: "Password1" });
  assert.equal(r.status, 400, "phone with spaces is rejected (front end strips them)");
  r = await post("/register/consumer", { name: "Sita Karki", email: "sita@test.com", phone: "+9779800000000", password: "Password1" });
  assert.equal(r.status, 201);
  r = await post("/register/consumer", { name: "Sita Karki", email: "sita@test.com", phone: "+9779800000000", password: "Password1" });
  assert.equal(r.status, 409);
  r = await post("/login", { email: "sita@test.com", password: "Password1" });
  const d = await r.json(); assert.equal(r.status, 200); assert.equal(d.redirectTo, "/feed"); assert.equal(d.user.role, "CONSUMER");
  r = await post("/login", { email: "sita@test.com", password: "wrong" }); assert.equal(r.status, 401);
});

test("business: rejects bad input and missing documents", async () => {
  let r = await fetch(base + "/register/business", { method: "POST", body: bizForm({ panNumber: "12ab" }) });
  assert.equal(r.status, 400); assert.equal((await r.json()).errors[0].field, "panNumber");
  r = await fetch(base + "/register/business", { method: "POST", body: bizForm({ scale: "HUGE" }) }); assert.equal(r.status, 400);
  r = await fetch(base + "/register/business", { method: "POST", body: bizForm({ businessTypes: "[]" }) }); assert.equal(r.status, 400);
  r = await fetch(base + "/register/business", { method: "POST", body: bizForm({}, false) });
  assert.equal(r.status, 400); assert.match((await r.json()).message, /document/i);
  const f = bizForm({}, false); f.append("pan", new Blob(["MZ"], { type: "application/x-msdownload" }), "virus.exe");
  r = await fetch(base + "/register/business", { method: "POST", body: f }); assert.equal(r.status, 400, "exe upload blocked");
});

test("business: full flow register -> OTP -> auto-join -> login -> /me", async () => {
  let r = await fetch(base + "/register/business", { method: "POST", body: bizForm() });
  assert.equal(r.status, 201);
  assert.equal(fake.db.docs.length, 1); assert.match(fake.db.docs[0].filePath, /^documents\/[0-9a-f-]+\.pdf$/, "server-generated file name");
  assert.equal(fake.db.businesses[0].panNumber, "123456789", "PAN saved in its own column");
  assert.equal(fake.db.businesses[0].registrationNumber, undefined);

  r = await fetch(base + "/register/business", { method: "POST", body: bizForm({ email: "other@shrestha.com" }) });
  assert.equal(r.status, 409, "same PAN cannot register twice");

  r = await post("/login", { email: "ram@shrestha.com", password: "Password1" });
  assert.equal(r.status, 403); assert.equal((await r.json()).needsOtp, true);

  r = await post("/verify-otp", { email: "ram@shrestha.com", code: "000000" }); assert.equal(r.status, 400);
  r = await post("/resend-otp", { email: "ram@shrestha.com" }); assert.equal(r.status, 429, "30 s resend cooldown");

  r = await post("/verify-otp", { email: "ram@shrestha.com", code: lastCode("ram@shrestha.com") });
  const v = await r.json(); assert.equal(r.status, 200); assert.equal(v.joinedRooms, 2);

  r = await post("/login", { email: "ram@shrestha.com", password: "Password1", remember: false });
  const d = await r.json(); assert.equal(r.status, 200); assert.equal(d.redirectTo, "/business/feed"); assert.equal(d.verificationStatus, "PENDING");
  const sessionCookie = r.headers.get("set-cookie"); assert.match(sessionCookie, /HttpOnly/); assert.doesNotMatch(sessionCookie, /Max-Age|Expires/i, "session cookie");
  r = await post("/login", { email: "ram@shrestha.com", password: "Password1", remember: true });
  const rememberCookie = r.headers.get("set-cookie"); assert.match(rememberCookie, /Max-Age=2592000/, "30 day cookie");

  const cookie = rememberCookie.split(";")[0];
  r = await fetch(base + "/me", { headers: { cookie } }); const me = await r.json();
  assert.equal(me.user.name, "Ram Shrestha"); assert.equal(me.business.name, "Shrestha Traders"); assert.deepEqual(me.chatRooms.map((c) => c.name).sort(), ["Manufacturing", "Retail"]);
  r = await fetch(base + "/me"); assert.equal(r.status, 401);
  r = await post("/logout", {}); assert.match(r.headers.get("set-cookie"), /token=;/);
});

test("OTP locks after 5 wrong tries", async () => {
  await fetch(base + "/register/business", { method: "POST", body: bizForm({ email: "lock@test.com", panNumber: "987654321" }) });
  for (let i = 0; i < 5; i++) await post("/verify-otp", { email: "lock@test.com", code: "111111" });
  const r = await post("/verify-otp", { email: "lock@test.com", code: lastCode("lock@test.com") });
  assert.equal(r.status, 400); assert.match((await r.json()).message, /Too many attempts/);
});

test("password reset", async () => {
  await post("/forgot-password", { email: "sita@test.com" });
  let r = await post("/reset-password", { email: "sita@test.com", code: lastCode("sita@test.com"), newPassword: "NewPass123" });
  assert.equal(r.status, 200);
  assert.equal((await post("/login", { email: "sita@test.com", password: "Password1" })).status, 401);
  assert.equal((await post("/login", { email: "sita@test.com", password: "NewPass123" })).status, 200);
  r = await post("/forgot-password", { email: "nobody@test.com" }); assert.equal(r.status, 200, "same answer for unknown email");
});

test("roles: admin area is admin only, and nobody can sign up as admin", async () => {
  let r = await post("/login", { email: "admin@bizlink.local", password: "Admin@12345" });
  const d = await r.json(); assert.equal(d.redirectTo, "/admin");
  const adminCookie = r.headers.get("set-cookie").split(";")[0];
  r = await fetch(base + "/admin-check", { headers: { cookie: adminCookie } }); assert.equal(r.status, 200);
  const bizLogin = await post("/login", { email: "ram@shrestha.com", password: "Password1" });
  r = await fetch(base + "/admin-check", { headers: { cookie: bizLogin.headers.get("set-cookie").split(";")[0] } }); assert.equal(r.status, 403);
  r = await post("/register/consumer", { name: "Evil", email: "evil@test.com", phone: "+9779800000001", password: "Password1", role: "ADMIN" });
  assert.equal(r.status, 201); assert.equal(fake.db.users.find((u) => u.email === "evil@test.com").role, "CONSUMER");
});
