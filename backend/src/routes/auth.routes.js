const router = require("express").Router();
const rateLimit = require("express-rate-limit");
const c = require("../controllers/auth.controller");
const { authenticate, authorize } = require("../middleware/auth");
const { validate, schemas } = require("../middleware/validate");
const { businessDocs } = require("../middleware/upload");

// Rate limiting protects only the actions someone could abuse (guessing passwords or codes, spamming sign-ups).
// Only FAILED attempts count. Limit per IP per 15 minutes: AUTH_RATE_LIMIT in .env, otherwise
// 20 in production and 100 while developing. /me, /business-types and /logout are not limited,
// because the app calls them on every page load.
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.AUTH_RATE_LIMIT) || (process.env.NODE_ENV === "production" ? 20 : 100),
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many attempts. Try again later." },
});

router.get("/business-types", c.businessTypes);
router.post("/register/consumer", limiter, validate(schemas.consumerRegister), c.registerConsumer);
router.post("/register/business", limiter, businessDocs, validate(schemas.businessRegister), c.registerBusiness);
router.post("/verify-otp", limiter, validate(schemas.otp), c.verifyOtp);
router.post("/resend-otp", limiter, validate(schemas.emailOnly), c.resendOtp);
router.post("/login", limiter, validate(schemas.login), c.login);
router.post("/logout", c.logout);
router.post("/forgot-password", limiter, validate(schemas.emailOnly), c.forgotPassword);
router.post("/reset-password", limiter, validate(schemas.resetPassword), c.resetPassword);
router.get("/me", authenticate, c.me);

// Example of role-restricted routes (use on future modules)
router.get("/admin-check", authenticate, authorize("ADMIN"), (_req, res) => res.json({ ok: true, area: "admin" }));
router.get("/business-check", authenticate, authorize("BUSINESS_OWNER"), (_req, res) => res.json({ ok: true, area: "business" }));

module.exports = router;
