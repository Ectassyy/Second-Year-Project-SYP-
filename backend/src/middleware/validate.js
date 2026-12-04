const { z } = require("zod");

const password = z.string().min(8, "Use 8 or more characters").regex(/[A-Za-z]/, "Include a letter").regex(/\d/, "Include a number");
const phone = z.string().regex(/^\+?\d{7,15}$/, "Enter a valid phone number");
const email = z.string().trim().toLowerCase().email("Enter a valid email address");

const consumerRegister = z.object({ name: z.string().trim().min(2, "Enter your full name"), email, phone, password });

const businessRegister = z.object({
  fullName: z.string().trim().min(2, "Enter your full name"),
  businessName: z.string().trim().min(2, "Enter your business name"),
  email,
  contactNumber: phone,
  password,
  scale: z.enum(["SMALL", "MEDIUM", "LARGE"]),
  // PAN / VAT numbers in Nepal are 9 digits. Optional, but validated when given.
  panNumber: z.preprocess((v) => (v === "" ? undefined : v), z.string().trim().regex(/^\d{9}$/, "PAN / VAT must be 9 digits").optional()),
  // multipart sends arrays as JSON text or repeated fields
  businessTypes: z.preprocess((v) => {
    if (typeof v === "string") { try { const p = JSON.parse(v); return Array.isArray(p) ? p : [p]; } catch { return [v]; } }
    return v;
  }, z.array(z.coerce.number().int().positive()).min(1, "Pick at least one industry")),
});

const login = z.object({ email, password: z.string().min(1), remember: z.boolean().optional() });
const otp = z.object({ email, code: z.string().regex(/^\d{6}$/, "Code must be 6 digits") });
const emailOnly = z.object({ email });
const resetPassword = otp.extend({ newPassword: password });

// Admin approve / reject. A reason is required when rejecting so the owner knows what to fix.
const verifyDecision = z.object({
  decision: z.enum(["VERIFIED", "REJECTED"], { errorMap: () => ({ message: "Decision must be VERIFIED or REJECTED" }) }),
  reason: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().max(500, "Keep the reason under 500 characters").optional()),
}).refine((d) => d.decision !== "REJECTED" || (d.reason && d.reason.length >= 5), { message: "Give a reason of at least 5 characters when rejecting", path: ["reason"] });

const validate = (schema) => (req, res, next) => {
  const r = schema.safeParse(req.body);
  if (!r.success) {
    const errors = r.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }));
    return res.status(400).json({ message: errors[0].message, errors });
  }
  req.body = r.data; next();
};
module.exports = { validate, schemas: { consumerRegister, businessRegister, login, otp, emailOnly, resetPassword, verifyDecision } };
