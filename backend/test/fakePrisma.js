// Tiny in-memory stand-in for the Prisma client, so the auth API can be tested without a database.
const db = { users: [], businesses: [], types: [], rooms: [], members: [], otps: [], docs: [] };
let seq = 1000; const id = () => seq++;

const TYPE_NAMES = ["Retail", "Manufacturing", "IT Services", "Wholesale", "Food & drink", "Other"];
TYPE_NAMES.forEach((name, i) => { const t = { id: i + 1, name }; db.types.push(t); db.rooms.push({ id: 100 + i, businessTypeId: t.id }); });

function shapeUser(u) {
  if (!u) return null;
  const b = db.businesses.find((x) => x.userId === u.id);
  const business = b && {
    ...b,
    types: b.typeIds.map((tid) => ({ ...db.types.find((t) => t.id === tid), chatRoom: db.rooms.find((r) => r.businessTypeId === tid) || null })),
    documents: db.docs.filter((d) => d.businessId === b.id),
  };
  const rooms = db.members.filter((m) => m.userId === u.id).map((m) => {
    const room = db.rooms.find((r) => r.id === m.roomId);
    return { ...m, room: { ...room, businessType: db.types.find((t) => t.id === room.businessTypeId) } };
  });
  return { ...u, business: business || null, rooms };
}

// Business row with optional include: { user, types, documents }, like Prisma returns it.
function shapeBusiness(b, include) {
  if (!b) return null;
  const { typeIds, ...row } = b;
  const out = { deletedAt: null, rejectionReason: null, panNumber: null, registrationNumber: null, ...row };
  if (include?.user) out.user = db.users.find((u) => u.id === b.userId);
  if (include?.types) out.types = (typeIds || []).map((tid) => db.types.find((t) => t.id === tid));
  if (include?.documents) out.documents = db.docs.filter((d) => d.businessId === b.id);
  return out;
}

const matches = (row, where) => Object.entries(where).every(([k, v]) => (v === null ? row[k] == null : row[k] === v));

module.exports = {
  db,
  user: {
    findUnique: async ({ where }) => shapeUser(db.users.find((u) => matches(u, where))),
    create: async ({ data }) => {
      const { business, ...rest } = data;
      const u = { id: id(), createdAt: new Date(), status: "PENDING_OTP", ...rest }; db.users.push(u);
      if (business) {
        const { types, documents, ...b } = business.create;
        const row = { id: id(), userId: u.id, verificationStatus: "PENDING", ...b, typeIds: types.connect.map((t) => t.id) }; db.businesses.push(row);
        documents.create.forEach((d) => db.docs.push({ id: id(), businessId: row.id, ...d }));
      }
      return u;
    },
    update: async ({ where, data }) => { const u = db.users.find((x) => matches(x, where)); Object.assign(u, data); return u; },
  },
  business: {
    findUnique: async ({ where, include }) => shapeBusiness(db.businesses.find((b) => matches(b, where)), include),
    findMany: async ({ where = {}, include, orderBy } = {}) => {
      const rows = db.businesses.filter((b) => matches(b, where)).map((b) => shapeBusiness(b, include));
      return orderBy?.id === "desc" ? rows.sort((a, b) => b.id - a.id) : rows.sort((a, b) => a.id - b.id);
    },
    update: async ({ where, data }) => { const b = db.businesses.find((x) => matches(x, where)); Object.assign(b, data); return { ...b }; },
  },
  businessDocument: {
    findUnique: async ({ where }) => db.docs.find((d) => matches(d, where)) || null,
    updateMany: async ({ where, data }) => { const rows = db.docs.filter((d) => matches(d, where)); rows.forEach((d) => Object.assign(d, data)); return { count: rows.length }; },
  },
  businessType: {
    count: async ({ where }) => db.types.filter((t) => where.id.in.includes(t.id)).length,
    findMany: async () => [...db.types].sort((a, b) => a.name.localeCompare(b.name)),
  },
  otpCode: {
    updateMany: async ({ where, data }) => { db.otps.filter((o) => matches(o, where)).forEach((o) => Object.assign(o, data)); },
    create: async ({ data }) => { const o = { id: id(), attempts: 0, usedAt: null, createdAt: new Date(), ...data }; db.otps.push(o); return o; },
    findFirst: async ({ where }) => db.otps.filter((o) => matches(o, where)).sort((a, b) => b.createdAt - a.createdAt || b.id - a.id)[0] || null,
    update: async ({ where, data }) => {
      const o = db.otps.find((x) => x.id === where.id);
      if (data.attempts?.increment) o.attempts += data.attempts.increment; else Object.assign(o, data);
      return o;
    },
  },
  chatRoomMember: {
    createMany: async ({ data }) => { data.forEach((m) => { if (!db.members.some((x) => x.roomId === m.roomId && x.userId === m.userId)) db.members.push({ ...m, joinedAt: new Date() }); }); },
  },
  $transaction: async (ops) => Promise.all(ops),
};
