const nodemailer = require("nodemailer");
const cfg = require("../config");

const transport = cfg.smtp.host
  ? nodemailer.createTransport({ host: cfg.smtp.host, port: cfg.smtp.port, auth: { user: cfg.smtp.user, pass: cfg.smtp.pass } })
  : null;

async function sendOtpEmail(to, code, purpose) {
  const subject = purpose === "RESET_PASSWORD" ? "BizLink password reset code" : "BizLink verification code";
  const text = `Your BizLink code is ${code}. It expires in ${cfg.otpTtlMinutes} minutes.`;
  if (!transport) { console.log(`[DEV MAIL] to=${to} | ${subject} | ${code}`); return; }
  await transport.sendMail({ from: cfg.mailFrom, to, subject, text });
}
module.exports = { sendOtpEmail };
