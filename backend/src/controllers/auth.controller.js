const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const fs = require("fs");
const prisma = require("../config/prisma");
const cfg = require("../config");
const asyncHandler = require("../utils/asyncHandler");
const { issueOtp, checkOtp } = require("../utils/otp");
const { sendOtpEmail } = require("../utils/mailer");

const cookieBase = { httpOnly: true, sameSite: "lax", secure: cfg.isProd };
const REMEMBER_DAYS = 30;
// "Keep me signed in" = 30 day token and persistent cookie. Otherwise a 1 day token in a session cookie.
const signToken = (user, remember) => jwt.sign({ sub: user.id, role: user.role }, cfg.jwtSecret, { expiresIn: remember ? `${REMEMBER_DAYS}d` : "1d" });
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, status: u.status });
const removeFiles = (files) => Object.values(files || {}).flat().forEach((f) => fs.unlink(f.path, () => {}));
const RESEND_COOLDOWN_MS = 30 * 1000;
const GENERIC_AUTH_ERROR = "Invalid email or password.";

// POST /api/auth/register/consumer
exports.registerConsumer = asyncHandler(async (req, res) => {
  const { name, email, phone, password } = req.body;
  if (await prisma.user.findUnique({ where: { email } })) return res.status(409).json({ message: "Email is already registered." });
  const user = await prisma.user.create({
    data: { name, email, phone, passwordHash: await bcrypt.hash(password, 12), role: "CONSUMER", status: "ACTIVE" },
  });
  res.status(201).json({ message: "Account created. You can sign in now.", user: publicUser(user) });
});

// POST /api/auth/register/business  (multipart/form-data)
// Creates the owner + business + documents in one transaction, then emails an OTP.
exports.registerBusiness = asyncHandler(async (req, res) => {
  const { fullName, businessName, email, contactNumber, password, scale, panNumber, businessTypes } = req.body;
  const files = req.files || {};
  const fail = (code, message) => { removeFiles(files); return res.status(code).json({ message }); };

  if (!Object.keys(files).length) return fail(400, "Upload at least one verification document (certificate, PAN or citizenship).");
  if (await prisma.user.findUnique({ where: { email } })) return fail(409, "Email is already registered.");
  if (panNumber && (await prisma.business.findUnique({ where: { panNumber } }))) return fail(409, "This PAN / VAT number is already registered.");
  const typeIds = [...new Set(businessTypes)];
  const found = await prisma.businessType.count({ where: { id: { in: typeIds } } });
  if (found !== typeIds.length) return fail(400, "One or more business types are invalid.");

  const docs = Object.entries(files).map(([kind, [f]]) => ({ kind, filePath: `documents/${f.filename}` })); // store the path only
  const user = await prisma.user.create({
    data: {
      name: fullName, email, phone: contactNumber, passwordHash: await bcrypt.hash(password, 12), role: "BUSINESS_OWNER", status: "PENDING_OTP",
      business: { create: { name: businessName, contactNumber, scale, panNumber, types: { connect: typeIds.map((id) => ({ id })) }, documents: { create: docs } } },
    },
  });
  await sendOtpEmail(email, await issueOtp(user.id, "VERIFY_ACCOUNT"), "VERIFY_ACCOUNT");
  res.status(201).json({ message: "Business registered. Enter the OTP sent to your email.", email });
});

// POST /api/auth/verify-otp
// Activates the account and AUTO-JOINS the chatroom of every business type the owner selected.
exports.verifyOtp = asyncHandler(async (req, res) => {
  const { email, code } = req.body;
  const user = await prisma.user.findUnique({ where: { email }, include: { business: { include: { types: { include: { chatRoom: true } } } } } });
  if (!user || user.status !== "PENDING_OTP") return res.status(400).json({ message: "Nothing to verify for this email." });
  const result = await checkOtp(user.id, "VERIFY_ACCOUNT", code);
  if (!result.ok) return res.status(400).json({ message: result.reason });

  const roomIds = (user.business?.types || []).map((t) => t.chatRoom?.id).filter(Boolean);
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { status: "ACTIVE" } }),
    prisma.chatRoomMember.createMany({ data: roomIds.map((roomId) => ({ roomId, userId: user.id })), skipDuplicates: true }),
  ]);
  res.json({ message: "Account verified. Please sign in.", joinedRooms: roomIds.length });
});

// POST /api/auth/resend-otp
exports.resendOtp = asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({ where: { email: req.body.email } });
  if (user && user.status === "PENDING_OTP") {
    const last = await prisma.otpCode.findFirst({ where: { userId: user.id, purpose: "VERIFY_ACCOUNT" }, orderBy: { createdAt: "desc" } });
    if (last && Date.now() - new Date(last.createdAt).getTime() < RESEND_COOLDOWN_MS) return res.status(429).json({ message: "Please wait 30 seconds before asking for another code." });
    await sendOtpEmail(user.email, await issueOtp(user.id, "VERIFY_ACCOUNT"), "VERIFY_ACCOUNT");
  }
  res.json({ message: "If this account is waiting for verification, a new code has been sent." });
});

// POST /api/auth/login
exports.login = asyncHandler(async (req, res) => {
  const { email, password, remember } = req.body;
  const user = await prisma.user.findUnique({ where: { email }, include: { business: true } });
  const ok = user && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) return res.status(401).json({ message: GENERIC_AUTH_ERROR });
  if (user.status === "PENDING_OTP") return res.status(403).json({ message: "Verify your account with the OTP first.", needsOtp: true });
  if (user.status !== "ACTIVE") return res.status(403).json({ message: `Account is ${user.status.toLowerCase()}.` });

  const token = signToken(user, remember);
  const cookie = remember ? { ...cookieBase, maxAge: REMEMBER_DAYS * 24 * 3600 * 1000 } : cookieBase;
  res.cookie("token", token, cookie).json({
    token,
    user: publicUser(user),
    verificationStatus: user.business?.verificationStatus ?? null,
    redirectTo: { ADMIN: "/admin", BUSINESS_OWNER: "/business/feed", CONSUMER: "/feed" }[user.role],
  });
});

// POST /api/auth/logout  (JWTs are stateless: clearing the cookie ends the session; the client drops any stored token)
exports.logout = (_req, res) => res.clearCookie("token", cookieBase).json({ message: "Signed out." });

// GET /api/auth/me
exports.me = asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    include: { business: { include: { types: true } }, rooms: { include: { room: { include: { businessType: true } } } } },
  });
  res.json({
    user: publicUser(user),
    business: user.business && { name: user.business.name, scale: user.business.scale, verificationStatus: user.business.verificationStatus, rejectionReason: user.business.rejectionReason ?? null, types: user.business.types.map((t) => t.name) },
    chatRooms: user.rooms.map((m) => ({ id: m.room.id, name: m.room.businessType.name })),
  });
});

// POST /api/auth/forgot-password  (same response whether or not the email exists)
exports.forgotPassword = asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({ where: { email: req.body.email } });
  if (user && user.status === "ACTIVE") await sendOtpEmail(user.email, await issueOtp(user.id, "RESET_PASSWORD"), "RESET_PASSWORD");
  res.json({ message: "If the email is registered, a reset code has been sent." });
});

// POST /api/auth/reset-password
exports.resetPassword = asyncHandler(async (req, res) => {
  const { email, code, newPassword } = req.body;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return res.status(400).json({ message: "Invalid code." });
  const result = await checkOtp(user.id, "RESET_PASSWORD", code);
  if (!result.ok) return res.status(400).json({ message: result.reason });
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(newPassword, 12) } });
  res.json({ message: "Password updated. Please sign in." });
});

// GET /api/auth/business-types  (public: fills the onboarding chips)
exports.businessTypes = asyncHandler(async (_req, res) => {
  res.json(await prisma.businessType.findMany({ orderBy: { name: "asc" } }));
});
