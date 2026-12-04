const path = require("path");
const fs = require("fs");
const prisma = require("../config/prisma");
const asyncHandler = require("../utils/asyncHandler");

// Uploaded files live in backend/uploads; BusinessDocument.filePath is stored as "documents/<generated name>".
const UPLOAD_ROOT = path.resolve(__dirname, "..", "..", "uploads");
const STATUSES = ["PENDING", "VERIFIED", "REJECTED"];
const DAY_MS = 24 * 3600 * 1000;
const MIME = { ".pdf": "application/pdf", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png" };

// The shape the admin pages receive. Business has no createdAt column, so the owner's
// sign-up time is used as the "submitted" time.
const shapeBusiness = (b) => ({
  id: b.id,
  name: b.name,
  panNumber: b.panNumber,
  registrationNumber: b.registrationNumber,
  contactNumber: b.contactNumber,
  scale: b.scale,
  verificationStatus: b.verificationStatus,
  rejectionReason: b.rejectionReason,
  verifiedAt: b.verifiedAt,
  submittedAt: b.user.createdAt,
  owner: { id: b.user.id, name: b.user.name, email: b.user.email, phone: b.user.phone, status: b.user.status },
  types: b.types.map((t) => t.name),
  documents: b.documents.map((d) => ({ id: d.id, kind: d.kind, status: d.status, uploadedAt: d.createdAt, reviewNote: d.reviewNote })),
});
const INCLUDE = { user: true, types: true, documents: true };

const parseId = (value) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

// GET /api/admin/stats
// Counts for the dashboard cards. Fine for a student-sized database; switch to count() queries if it grows large.
exports.stats = asyncHandler(async (_req, res) => {
  const all = await prisma.business.findMany({ where: { deletedAt: null }, include: { user: true } });
  const now = Date.now();
  const pending = all.filter((b) => b.verificationStatus === "PENDING");
  res.json({
    totalBusinesses: all.length,
    newThisWeek: all.filter((b) => now - new Date(b.user.createdAt).getTime() < 7 * DAY_MS).length,
    pendingVerification: pending.length,
    pendingOlderThan48h: pending.filter((b) => now - new Date(b.user.createdAt).getTime() > 2 * DAY_MS).length,
    verified: all.filter((b) => b.verificationStatus === "VERIFIED").length,
    rejected: all.filter((b) => b.verificationStatus === "REJECTED").length,
    // Not available until the moderation and activity features exist.
    flaggedContent: null,
    activeUsersToday: null,
  });
});

// GET /api/admin/businesses?status=PENDING|VERIFIED|REJECTED  (default PENDING, oldest first)
exports.listBusinesses = asyncHandler(async (req, res) => {
  const status = String(req.query.status || "PENDING").toUpperCase();
  if (!STATUSES.includes(status)) return res.status(400).json({ message: "Status must be PENDING, VERIFIED or REJECTED." });
  const rows = await prisma.business.findMany({ where: { verificationStatus: status, deletedAt: null }, include: INCLUDE, orderBy: { id: "asc" } });
  res.json(rows.map(shapeBusiness));
});

// GET /api/admin/businesses/:id
exports.getBusiness = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ message: "Invalid business id." });
  const b = await prisma.business.findUnique({ where: { id }, include: INCLUDE });
  if (!b || b.deletedAt) return res.status(404).json({ message: "Business not found." });
  res.json(shapeBusiness(b));
});

// PATCH /api/admin/businesses/:id/verification   body: { decision: "VERIFIED" | "REJECTED", reason? }
// Sets the business status and marks every document with the same result, the reviewing admin and the time.
exports.decide = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ message: "Invalid business id." });
  const b = await prisma.business.findUnique({ where: { id } });
  if (!b || b.deletedAt) return res.status(404).json({ message: "Business not found." });

  const { decision, reason } = req.body;
  const now = new Date();
  await prisma.$transaction([
    prisma.business.update({
      where: { id },
      data: { verificationStatus: decision, verifiedById: req.user.id, verifiedAt: now, rejectionReason: decision === "REJECTED" ? reason : null },
    }),
    prisma.businessDocument.updateMany({
      where: { businessId: id },
      data: { status: decision, reviewedById: req.user.id, reviewedAt: now, reviewNote: decision === "REJECTED" ? reason : null },
    }),
  ]);
  const updated = await prisma.business.findUnique({ where: { id }, include: INCLUDE });
  res.json({ message: decision === "VERIFIED" ? "Business approved." : "Business rejected.", business: shapeBusiness(updated) });
});

// GET /api/admin/documents/:id/file
// Streams a verification document to an admin only. Files are never served publicly.
exports.documentFile = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ message: "Invalid document id." });
  const doc = await prisma.businessDocument.findUnique({ where: { id } });
  if (!doc) return res.status(404).json({ message: "Document not found." });

  const abs = path.resolve(UPLOAD_ROOT, doc.filePath);
  // Refuse anything that would point outside the uploads folder.
  if (!abs.startsWith(UPLOAD_ROOT + path.sep) || !fs.existsSync(abs)) return res.status(404).json({ message: "File not found." });
  const ext = path.extname(abs).toLowerCase();
  res.set({
    "Content-Type": MIME[ext] || "application/octet-stream",
    "Content-Disposition": `inline; filename="${doc.kind}-${doc.businessId}${ext}"`,
    "Cache-Control": "private, no-store",
    "Cross-Origin-Resource-Policy": "cross-origin",
  });
  res.sendFile(abs);
});
