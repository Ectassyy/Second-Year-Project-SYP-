require("dotenv").config();
const need = (k) => { if (!process.env[k]) throw new Error(`Missing env var ${k}`); return process.env[k]; };
module.exports = {
  port: process.env.PORT || 5000,
  clientUrl: process.env.CLIENT_URL || "http://localhost:5173",
  jwtSecret: need("JWT_SECRET"),
  otpSecret: need("OTP_SECRET"),
  otpTtlMinutes: 5,
  otpMaxAttempts: 5,
  isProd: process.env.NODE_ENV === "production",
  smtp: { host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587), user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  mailFrom: process.env.MAIL_FROM || "BizLink <no-reply@bizlink.local>",
};
