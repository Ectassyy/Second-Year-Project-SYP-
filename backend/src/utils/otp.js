const crypto = require("crypto");
const prisma = require("../config/prisma");
const cfg = require("../config");

const hash = (code) => crypto.createHmac("sha256", cfg.otpSecret).update(code).digest("hex");
const generateCode = () => String(crypto.randomInt(0, 1000000)).padStart(6, "0");

// Creates a fresh OTP (invalidating older ones for the same purpose) and returns the plain code.
async function issueOtp(userId, purpose) {
  await prisma.otpCode.updateMany({ where: { userId, purpose, usedAt: null }, data: { usedAt: new Date() } });
  const code = generateCode();
  await prisma.otpCode.create({
    data: { userId, purpose, codeHash: hash(code), expiresAt: new Date(Date.now() + cfg.otpTtlMinutes * 60000) },
  });
  return code;
}

// Returns { ok, reason }. Counts attempts and locks the code after too many wrong tries.
async function checkOtp(userId, purpose, code) {
  const rec = await prisma.otpCode.findFirst({ where: { userId, purpose, usedAt: null }, orderBy: { createdAt: "desc" } });
  if (!rec) return { ok: false, reason: "No active code. Request a new one." };
  if (rec.expiresAt < new Date()) return { ok: false, reason: "Code expired. Request a new one." };
  if (rec.attempts >= cfg.otpMaxAttempts) return { ok: false, reason: "Too many attempts. Request a new code." };
  const a = Buffer.from(hash(code)), b = Buffer.from(rec.codeHash);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    await prisma.otpCode.update({ where: { id: rec.id }, data: { attempts: { increment: 1 } } });
    return { ok: false, reason: "Incorrect code." };
  }
  await prisma.otpCode.update({ where: { id: rec.id }, data: { usedAt: new Date() } });
  return { ok: true };
}
module.exports = { issueOtp, checkOtp };
