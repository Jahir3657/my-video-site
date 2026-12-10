const express = require("express");
const multer = require("multer");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "change-this-password";
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");
const VIDEO_DIR = path.join(DATA_DIR, "videos");
const META_FILE = path.join(DATA_DIR, "videos.json");

fs.mkdirSync(VIDEO_DIR, { recursive: true });
if (!fs.existsSync(META_FILE)) fs.writeFileSync(META_FILE, "[]");

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));
app.use("/videos", express.static(VIDEO_DIR));

function readVideos() {
  try { return JSON.parse(fs.readFileSync(META_FILE, "utf8")); }
  catch { return []; }
}
function saveVideos(videos) {
  fs.writeFileSync(META_FILE, JSON.stringify(videos, null, 2));
}
function requireAdmin(req, res, next) {
  const token = req.headers.authorization || "";
  if (token !== `Bearer ${ADMIN_PASSWORD}`) return res.status(401).json({ error: "অ্যাডমিন পাসওয়ার্ড সঠিক নয়।" });
  next();
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, VIDEO_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2, 9)}${ext}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith("video/")) return cb(new Error("শুধু ভিডিও ফাইল আপলোড করা যাবে।"));
    cb(null, true);
  }
});

app.get("/api/videos", (req, res) => {
  res.json(readVideos().sort((a,b) => b.createdAt - a.createdAt));
});

app.post("/api/upload", requireAdmin, upload.single("video"), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "ভিডিও ফাইল নির্বাচন করুন।" });
  const title = (req.body.title || "").trim().slice(0, 100);
  if (!title) {
    fs.unlinkSync(req.file.path);
    return res.status(400).json({ error: "ভিডিওর নাম লিখুন।" });
  }
  const videos = readVideos();
  const item = {
    id: Date.now().toString(),
    title,
    description: (req.body.description || "").trim().slice(0, 500),
    filename: req.file.filename,
    originalName: req.file.originalname,
    size: req.file.size,
    createdAt: Date.now()
  };
  videos.push(item);
  saveVideos(videos);
  res.json({ ok: true, video: item });
});

app.delete("/api/videos/:id", requireAdmin, (req, res) => {
  const videos = readVideos();
  const item = videos.find(v => v.id === req.params.id);
  if (!item) return res.status(404).json({ error: "ভিডিও পাওয়া যায়নি।" });
  const filePath = path.join(VIDEO_DIR, path.basename(item.filename));
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  saveVideos(videos.filter(v => v.id !== item.id));
  res.json({ ok: true });
});

app.get("/health", (req, res) => res.send("ok"));
app.use((err, req, res, next) => {
  res.status(400).json({ error: err.message || "আপলোড করা যায়নি।" });
});

app.listen(PORT, () => console.log(`Video site running on port ${PORT}`));
