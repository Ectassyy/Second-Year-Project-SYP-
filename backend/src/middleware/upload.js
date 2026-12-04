const multer = require("multer");
const path = require("path");
const crypto = require("crypto");

const UPLOAD_DIR = path.join(__dirname, "..", "..", "uploads", "documents");
const ALLOWED = { ".pdf": "application/pdf", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png" };

// Server-generated file names: the client's file name is never used in the path (blocks directory traversal).
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => { require("fs").mkdirSync(UPLOAD_DIR, { recursive: true }); cb(null, UPLOAD_DIR); },
  filename: (_req, file, cb) => cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase()),
});

const fileFilter = (_req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (ALLOWED[ext] && ALLOWED[ext] === file.mimetype) return cb(null, true);
  cb(new multer.MulterError("LIMIT_UNEXPECTED_FILE", "Only PDF, JPG or PNG files are allowed."));
};

// Fields: certificate, pan, citizenship (one file each)
const businessDocs = multer({ storage, fileFilter, limits: { fileSize: 5 * 1024 * 1024, files: 3 } }).fields([
  { name: "certificate", maxCount: 1 }, { name: "pan", maxCount: 1 }, { name: "citizenship", maxCount: 1 },
]);
module.exports = { businessDocs };
