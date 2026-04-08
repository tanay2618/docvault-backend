const express = require("express");
const multer = require("multer");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 5000;

// ─── Middleware ────────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ─── Ensure uploads folder exists ─────────────────────────────────────────────
const uploadsDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir);
}

// ─── Serve static files from /uploads ─────────────────────────────────────────
app.use("/uploads", express.static(uploadsDir));

// ─── Multer config: keep original filename, allow only PDFs ───────────────────
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    // Keep original file name as-is
    cb(null, file.originalname);
  },
});

const fileFilter = (req, file, cb) => {
  if (file.mimetype === "application/pdf") {
    cb(null, true);
  } else {
    cb(new Error("Only PDF files are allowed!"), false);
  }
};

const upload = multer({ storage, fileFilter });

// ─── POST /api/upload ──────────────────────────────────────────────────────────
app.post("/api/upload", upload.single("file"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No file uploaded or invalid file type." });
  }

  const fileUrl = `http://localhost:${PORT}/uploads/${req.file.originalname}`;

  res.status(200).json({
    message: "File uploaded successfully!",
    fileName: req.file.originalname,
    url: fileUrl,
  });
});

// ─── GET /api/documents ────────────────────────────────────────────────────────
app.get("/api/documents", (req, res) => {
  fs.readdir(uploadsDir, (err, files) => {
    if (err) {
      return res.status(500).json({ error: "Failed to read uploads folder." });
    }

    const documents = files
      .filter((file) => file.endsWith(".pdf"))
      .map((fileName) => {
        const filePath = path.join(uploadsDir, fileName);
        const stats = fs.statSync(filePath);
        return {
          fileName,
          url: `http://localhost:${PORT}/uploads/${fileName}`,
          uploadedAt: stats.mtime, // last modified time = upload time
        };
      });

    // Sort newest first
    documents.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));

    res.status(200).json(documents);
  });
});

// ─── DELETE /api/documents/:filename ── ✨ NEW ─────────────────────────────────
app.delete("/api/documents/:filename", (req, res) => {
  const filename = decodeURIComponent(req.params.filename);

  // Basic security: prevent path traversal attacks
  if (filename.includes("/") || filename.includes("..")) {
    return res.status(400).json({ error: "Invalid filename." });
  }

  const filePath = path.join(uploadsDir, filename);

  // Check if the file actually exists before trying to delete
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: "File not found." });
  }

  fs.unlink(filePath, (err) => {
    if (err) {
      return res.status(500).json({ error: "Failed to delete file." });
    }
    res.status(200).json({ message: `"${filename}" deleted successfully.` });
  });
});
// ─── END DELETE ────────────────────────────────────────────────────────────────

// ─── Global error handler ──────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  res.status(400).json({ error: err.message });
});

// ─── Start server ──────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`✅ Server running at http://localhost:${PORT}`);
});