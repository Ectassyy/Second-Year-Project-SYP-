const jwt = require("jsonwebtoken");
const prisma = require("../config/prisma");
const cfg = require("../config");
const asyncHandler = require("../utils/asyncHandler");

// Reads the JWT from the httpOnly cookie or the Authorization: Bearer header.
const authenticate = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization;
  const token = req.cookies?.token || (header && header.startsWith("Bearer ") ? header.slice(7) : null);
  if (!token) return res.status(401).json({ message: "Not authenticated." });
  let payload;
  try { payload = jwt.verify(token, cfg.jwtSecret); } catch { return res.status(401).json({ message: "Invalid or expired token." }); }
  const user = await prisma.user.findUnique({ where: { id: payload.sub } });
  if (!user) return res.status(401).json({ message: "Account not found." });
  if (user.status !== "ACTIVE") return res.status(403).json({ message: `Account is ${user.status.toLowerCase()}.` });
  req.user = { id: user.id, role: user.role, email: user.email };
  next();
});

// Role-based access control: authorize("ADMIN"), authorize("BUSINESS_OWNER", "ADMIN") ...
const authorize = (...roles) => (req, res, next) =>
  roles.includes(req.user?.role) ? next() : res.status(403).json({ message: "You do not have access to this resource." });

module.exports = { authenticate, authorize };
