const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const multer = require("multer");
const cfg = require("./config");

const app = express();
app.use(helmet());
app.use(cors({ origin: cfg.clientUrl, credentials: true }));
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());
// Verification documents are NOT served publicly; admins view them through GET /api/admin/documents/:id/file.

app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.use("/api/auth", require("./routes/auth.routes"));
app.use("/api/admin", require("./routes/admin.routes"));

app.use((_req, res) => res.status(404).json({ message: "Not found." }));
app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    const msg = err.code === "LIMIT_FILE_SIZE" ? "Each file must be 5 MB or smaller." : typeof err.field === "string" && err.field.includes("Only") ? err.field : "Invalid file upload.";
    return res.status(400).json({ message: msg });
  }
  console.error(err);
  res.status(500).json({ message: "Something went wrong." });
});
module.exports = app;
