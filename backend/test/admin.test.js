process.env.JWT_SECRET = "test-secret"; process.env.OTP_SECRET = "test-otp"; process.env.NODE_ENV = "test"; process.env.AUTH_RATE_LIMIT = "1000";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const bcrypt = require("bcrypt");

// Swap the real Prisma client for the in-memory fake before the app loads.
const fake = require("./fakePrisma");
const prismaPath = require.resolve("../src/config/prisma");
require.cache[prismaPath] = { id: prismaPath, filename: prismaPath, loaded: true, exports: fake };
const app = require("../src/app");

const DOC_DIR = path.join(__dirname, "..", "uploads", "documents");
const TEST_FILE = "admin-test-0000.pdf";
let server, root, adminToken, ownerToken, consumerToken;
const DAY = 24 * 3600 * 1000;

const call = (p, { token, method = "GET", body } = {}) => fetch(root + p, {
  method,
  headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body && { "Content-Type": "application/json" }) },
  body: body && JSON.stringify(body),
});
const loginToken = async (email, password) => {
  const r = await call("/api/auth/login", { method: "POST", body: { email, password } });
  return (await r.json()).token;
};

test.before(async () => {
  const hash = await bcrypt.hash("Password1", 4);
  const { db } = fake;
  db.users.push(
    { id: 1, name: "BizLink Admin", email: "admin@test.com", phone: "0000000000", passwordHash: hash, role: "ADMIN", status: "ACTIVE", createdAt: new Date() },
    { id: 2, name: "Ram Shrestha", email: "ram@test.com", phone: "+9779800000001", passwordHash: hash, role: "BUSINESS_OWNER", status: "ACTIVE", createdAt: new Date(Date.now() - 3 * DAY) },
    { id: 3, name: "Sita Karki", email: "sita@test.com", phone: "+9779800000002", passwordHash: hash, role: "BUSINESS_OWNER", status: "ACTIVE", createdAt: new Date() },
    { id: 4, name: "Hari Consumer", email: "hari@test.com", phone: "+9779800000003", passwordHash: hash, role: "CONSUMER", status: "ACTIVE", createdAt: new Date() },
  );
  db.businesses.push(
    { id: 10, userId: 2, name: "Shrestha Traders", contactNumber: "+9779800000001", scale: "SMALL", panNumber: "123456789", verificationStatus: "PENDING", typeIds: [1, 2] },
    { id: 11, userId: 3, name: "Karki Foods", contactNumber: "+9779800000002", scale: "MEDIUM", panNumber: "987654321", verificationStatus: "PENDING", typeIds: [5] },
  );
  db.docs.push(
    { id: 20, businessId: 10, kind: "certificate", filePath: `documents/${TEST_FILE}`, status: "PENDING", createdAt: new Date() },
    { id: 21, businessId: 10, kind: "pan", filePath: "documents/missing-file.pdf", status: "PENDING", createdAt: new Date() },
    { id: 22, businessId: 11, kind: "citizenship", filePath: "../../package.json", status: "PENDING", createdAt: new Date() },
  );
  fs.mkdirSync(DOC_DIR, { recursive: true });
  fs.writeFileSync(path.join(DOC_DIR, TEST_FILE), "%PDF-1.4 admin test");

  await new Promise((r) => { server = app.listen(0, r); });
  root = `http://localhost:${server.address().port}`;
  adminToken = await loginToken("admin@test.com", "Password1");
  ownerToken = await loginToken("ram@test.com", "Password1");
  consumerToken = await loginToken("hari@test.com", "Password1");
});
test.after(() => { server.close(); fs.rmSync(path.join(DOC_DIR, TEST_FILE), { force: true }); });

test("admin routes: 401 without login, 403 for owners and consumers", async () => {
  assert.equal((await call("/api/admin/stats")).status, 401);
  assert.equal((await call("/api/admin/stats", { token: ownerToken })).status, 403);
  assert.equal((await call("/api/admin/businesses", { token: consumerToken })).status, 403);
  assert.equal((await call("/api/admin/stats", { token: adminToken })).status, 200);
});

test("stats: totals, pending, older than 48 h, new this week", async () => {
  const s = await (await call("/api/admin/stats", { token: adminToken })).json();
  assert.equal(s.totalBusinesses, 2);
  assert.equal(s.pendingVerification, 2);
  assert.equal(s.pendingOlderThan48h, 1, "Ram signed up 3 days ago");
  assert.equal(s.newThisWeek, 2);
  assert.equal(s.flaggedContent, null);
});

test("list pending businesses with owner, types and documents", async () => {
  let r = await call("/api/admin/businesses?status=PENDING", { token: adminToken });
  const list = await r.json();
  assert.equal(r.status, 200); assert.equal(list.length, 2);
  const ram = list.find((b) => b.id === 10);
  assert.equal(ram.owner.email, "ram@test.com"); assert.equal(ram.panNumber, "123456789");
  assert.deepEqual(ram.types.sort(), ["Manufacturing", "Retail"]);
  assert.deepEqual(ram.documents.map((d) => d.kind), ["certificate", "pan"]);
  assert.equal(ram.owner.passwordHash, undefined, "password hash is never sent");
  r = await call("/api/admin/businesses?status=nope", { token: adminToken }); assert.equal(r.status, 400);
  r = await call("/api/admin/businesses/abc", { token: adminToken }); assert.equal(r.status, 400);
  r = await call("/api/admin/businesses/999", { token: adminToken }); assert.equal(r.status, 404);
});

test("reject needs a reason, then marks business and documents rejected", async () => {
  let r = await call("/api/admin/businesses/10/verification", { token: adminToken, method: "PATCH", body: { decision: "REJECTED" } });
  assert.equal(r.status, 400); assert.equal((await r.json()).errors[0].field, "reason");
  r = await call("/api/admin/businesses/10/verification", { token: adminToken, method: "PATCH", body: { decision: "MAYBE" } });
  assert.equal(r.status, 400);
  r = await call("/api/admin/businesses/10/verification", { token: adminToken, method: "PATCH", body: { decision: "REJECTED", reason: "PAN certificate is blurry" } });
  const d = await r.json();
  assert.equal(r.status, 200); assert.equal(d.business.verificationStatus, "REJECTED"); assert.equal(d.business.rejectionReason, "PAN certificate is blurry");
  const docs = fake.db.docs.filter((x) => x.businessId === 10);
  assert.ok(docs.every((x) => x.status === "REJECTED" && x.reviewedById === 1 && x.reviewNote === "PAN certificate is blurry"));
  assert.equal(fake.db.businesses.find((b) => b.id === 10).verifiedById, 1);
});

test("owner sees the rejection reason on /me, and approval clears it", async () => {
  let me = await (await call("/api/auth/me", { token: ownerToken })).json();
  assert.equal(me.business.verificationStatus, "REJECTED"); assert.equal(me.business.rejectionReason, "PAN certificate is blurry");
  const r = await call("/api/admin/businesses/10/verification", { token: adminToken, method: "PATCH", body: { decision: "VERIFIED" } });
  assert.equal(r.status, 200);
  me = await (await call("/api/auth/me", { token: ownerToken })).json();
  assert.equal(me.business.verificationStatus, "VERIFIED"); assert.equal(me.business.rejectionReason, null);
  const list = await (await call("/api/admin/businesses?status=VERIFIED", { token: adminToken })).json();
  assert.deepEqual(list.map((b) => b.id), [10]);
});

test("documents: admin can open a file, bad paths and missing files are refused", async () => {
  let r = await call("/api/admin/documents/20/file", { token: adminToken });
  assert.equal(r.status, 200); assert.equal(r.headers.get("content-type"), "application/pdf");
  assert.equal(await r.text(), "%PDF-1.4 admin test");
  assert.equal((await call("/api/admin/documents/20/file", { token: ownerToken })).status, 403);
  assert.equal((await call("/api/admin/documents/21/file", { token: adminToken })).status, 404, "file missing on disk");
  assert.equal((await call("/api/admin/documents/22/file", { token: adminToken })).status, 404, "path outside uploads is refused");
  assert.equal((await call("/api/admin/documents/999/file", { token: adminToken })).status, 404);
});
