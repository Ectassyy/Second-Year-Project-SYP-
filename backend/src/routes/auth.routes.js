const router = require("express").Router();
const rateLimit = require("express-rate-limit");
const c = require("../controllers/auth.controller");
const { authenticate, authorize } = require("../middleware/auth");
const { validate, schemas } = require("../middleware/validate");
const { businessDocs } = require("../middleware/upload");

// Rate limiting on every auth endpoint: 20 requests / 15 minutes / IP
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: Number(process.env.AUTH_RATE_LIMIT) || 20, standardHeaders: true, legacyHeaders: false, message: { message: "Too many attempts. Try again later." } });
router.use(limiter);

router.get("/business-types", c.businessTypes);
router.post("/register/consumer", validate(schemas.consumerRegister), c.registerConsumer);
router.post("/register/business", businessDocs, validate(schemas.businessRegister), c.registerBusiness);
router.post("/verify-otp", validate(schemas.otp), c.verifyOtp);
router.post("/resend-otp", validate(schemas.emailOnly), c.resendOtp);
router.post("/login", validate(schemas.login), c.login);
router.post("/logout", c.logout);
router.post("/forgot-password", validate(schemas.emailOnly), c.forgotPassword);
router.post("/reset-password", validate(schemas.resetPassword), c.resetPassword);
router.get("/me", authenticate, c.me);

// Example of role-restricted routes (use on future modules)
router.get("/admin-check", authenticate, authorize("ADMIN"), (_req, res) => res.json({ ok: true, area: "admin" }));
router.get("/business-check", authenticate, authorize("BUSINESS_OWNER"), (_req, res) => res.json({ ok: true, area: "business" }));

module.exports = router;
