const express = require("express");
const multer  = require("multer");
const crypto  = require("crypto");
const fs      = require("fs");
const path    = require("path");

const { readDb, writeDb } = require("./lib/db");
const { createPhotoArFrameGlb } = require("./lib/photoToGlb");

const app  = express();
const PORT = process.env.PORT || 5000;
const ADMIN_PIN = process.env.ADMIN_PIN || "2026";
const TOKEN_SECRET = process.env.TOKEN_SECRET || crypto.randomBytes(24).toString("hex");

const PUBLIC_DIR  = path.join(__dirname, "public");
const UPLOADS_DIR = path.join(__dirname, "uploads");
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

app.use(express.json({ limit: "2mb" }));

// CORS & exact WebAR MIME headers for .glb / .usdz models
app.use((req, res, next) => {
  if (req.path.endsWith(".glb")) {
    res.setHeader("Content-Type", "model/gltf-binary");
    res.setHeader("Access-Control-Allow-Origin", "*");
  } else if (req.path.endsWith(".usdz")) {
    res.setHeader("Content-Type", "model/vnd.usdz+zip");
    res.setHeader("Access-Control-Allow-Origin", "*");
  }
  next();
});

app.use(express.static(PUBLIC_DIR));
app.use("/uploads", express.static(UPLOADS_DIR));

// Auth Helpers (Stateless HMAC Token signed with server secret)
function signToken(pin) {
  const payload = `admin:${Date.now()}`;
  const sig = crypto.createHmac("sha256", TOKEN_SECRET + pin).update(payload).digest("hex");
  return Buffer.from(`${payload}:${sig}`).toString("base64");
}

function verifyToken(token) {
  if (!token) return false;
  try {
    const decoded = Buffer.from(token, "base64").toString("utf8");
    const parts = decoded.split(":");
    if (parts.length !== 3 || parts[0] !== "admin") return false;
    const payload = `${parts[0]}:${parts[1]}`;
    const expected = crypto.createHmac("sha256", TOKEN_SECRET + ADMIN_PIN).update(payload).digest("hex");
    return crypto.timingSafeEqual(Buffer.from(parts[2]), Buffer.from(expected));
  } catch {
    return false;
  }
}

function requireAdmin(req, res, next) {
  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : (req.query.token || "");
  if (!verifyToken(token)) {
    return res.status(401).json({ error: "Unauthorized. Please log in with your Owner PIN." });
  }
  next();
}

// File Upload Config (Memory buffer so we can inspect/convert 2D photos -> 3D AR Frame .glb!)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 } // 15 MB max
});

// ===========================================================================
// REST API ENDPOINTS
// ===========================================================================

app.get("/api/health", (req, res) => {
  res.json({ ok: true, service: "VistaQR Full-Stack Restaurant AR Menu", time: new Date().toISOString() });
});

// Admin Login
app.post("/api/auth/login", (req, res) => {
  const pin = String((req.body && req.body.pin) || "").trim();
  if (pin !== ADMIN_PIN) {
    return res.status(401).json({ error: "Incorrect Owner PIN." });
  }
  return res.json({ ok: true, token: signToken(pin) });
});

// Public: Get Venue + All Dishes
app.get("/api/catalog", (req, res) => {
  const db = readDb();
  res.json({ venue: db.venue, dishes: db.dishes });
});

// Public: Get Single Dish
app.get("/api/dishes/:id", (req, res) => {
  const db = readDb();
  const dish = db.dishes.find(d => d.id === req.params.id);
  if (!dish) return res.status(404).json({ error: "Dish not found" });
  res.json({ venue: db.venue, dish, dishes: db.dishes });
});

// Public: Track Real Customer QR Scan or AR Launch
app.post("/api/dishes/:id/track", (req, res) => {
  const db = readDb();
  const dish = db.dishes.find(d => d.id === req.params.id);
  if (!dish) return res.status(404).json({ error: "Dish not found" });

  const type = (req.body && req.body.type) === "ar_tap" ? "ar_tap" : "scan";
  if (type === "ar_tap") dish.arTaps = (dish.arTaps || 0) + 1;
  else dish.scans = (dish.scans || 0) + 1;

  db.events.push({
    timestamp: new Date().toISOString(),
    dishId: dish.id,
    dishName: dish.nameEn,
    type
  });
  if (db.events.length > 2000) db.events.splice(0, db.events.length - 2000);
  writeDb(db);
  res.json({ ok: true, scans: dish.scans, arTaps: dish.arTaps });
});

// Admin: Update Venue Info
app.put("/api/venue", requireAdmin, (req, res) => {
  const db = readDb();
  const { name, city, tagline } = req.body || {};
  db.venue = {
    name: (name || db.venue.name).trim(),
    city: (city || db.venue.city).trim(),
    tagline: (tagline || db.venue.tagline).trim()
  };
  writeDb(db);
  res.json({ ok: true, venue: db.venue });
});

// Admin: Create Dish with REAL .glb OR 2D Photo -> Auto-Converted 3D AR Frame .glb!
app.post("/api/dishes", requireAdmin, upload.single("file"), (req, res) => {
  const db = readDb();
  const body = req.body || {};
  const nameEn = (body.nameEn || "").trim();
  if (!nameEn) return res.status(400).json({ error: "Dish name is required." });

  const slug = nameEn.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 36);
  const id = `${slug || "dish"}-${Date.now().toString(36).slice(-4)}`;

  let modelUrl = "/models/molten-lava-cake.glb";
  let sourceType = "3d-glb";
  let thumbUrl = "";

  if (req.file) {
    const ext = path.extname(req.file.originalname || "").toLowerCase();
    if (ext === ".glb") {
      const glbFilename = `${id}.glb`;
      fs.writeFileSync(path.join(UPLOADS_DIR, glbFilename), req.file.buffer);
      modelUrl = `/uploads/${glbFilename}`;
      sourceType = "3d-glb";
    } else if ([".jpg", ".jpeg", ".png"].includes(ext)) {
      // Save original photo + AUTO-CONVERT into a real 3D AR Tabletop Frame (.glb)!
      const imgFilename = `${id}${ext}`;
      fs.writeFileSync(path.join(UPLOADS_DIR, imgFilename), req.file.buffer);
      thumbUrl = `/uploads/${imgFilename}`;

      const mime = ext === ".png" ? "image/png" : "image/jpeg";
      const frameGlb = createPhotoArFrameGlb(req.file.buffer, mime);
      const glbFilename = `${id}-arframe.glb`;
      fs.writeFileSync(path.join(UPLOADS_DIR, glbFilename), frameGlb);
      modelUrl = `/uploads/${glbFilename}`;
      sourceType = "photo-ar-frame";
    } else {
      return res.status(400).json({ error: "Upload a .glb 3D model or a .jpg/.png dish photo." });
    }
  } else if (body.templateModel) {
    const allowed = [
      "/models/signature-smash-burger.glb",
      "/models/molten-lava-cake.glb",
      "/models/lahori-tikka-platter.glb",
      "/models/artisan-iced-latte.glb"
    ];
    if (allowed.includes(body.templateModel)) modelUrl = body.templateModel;
  }

  const newDish = {
    id,
    nameEn,
    nameUr: (body.nameUr || "").trim(),
    pricePkr: Math.max(0, Number(body.pricePkr) || 950),
    scale: (body.scale || (sourceType === "photo-ar-frame" ? "20 × 20 cm AR Frame" : "22 × 22 × 9 cm")).trim(),
    badge: (body.badge || (sourceType === "photo-ar-frame" ? "AR Photo Frame" : "New Dish")).trim(),
    category: (body.category || "Specials").trim(),
    descEn: (body.descEn || "Scan and place life-size on your restaurant table in Augmented Reality.").trim(),
    descUr: (body.descUr || "میز پر اصلی سائز میں 3D اور AR دیکھیں۔").trim(),
    modelUrl,
    thumbUrl,
    sourceType,
    scans: 0,
    arTaps: 0,
    createdAt: new Date().toISOString()
  };

  db.dishes.unshift(newDish);
  writeDb(db);
  res.status(201).json({ ok: true, dish: newDish });
});

// Admin: Edit Dish Metadata
app.put("/api/dishes/:id", requireAdmin, (req, res) => {
  const db = readDb();
  const dish = db.dishes.find(d => d.id === req.params.id);
  if (!dish) return res.status(404).json({ error: "Dish not found" });

  const fields = ["nameEn", "nameUr", "scale", "badge", "category", "descEn", "descUr"];
  fields.forEach(f => {
    if (typeof req.body[f] === "string") dish[f] = req.body[f].trim();
  });
  if (req.body.pricePkr !== undefined) dish.pricePkr = Math.max(0, Number(req.body.pricePkr) || 0);

  writeDb(db);
  res.json({ ok: true, dish });
});

// Admin: Delete Dish
app.delete("/api/dishes/:id", requireAdmin, (req, res) => {
  const db = readDb();
  const idx = db.dishes.findIndex(d => d.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Dish not found" });
  const [removed] = db.dishes.splice(idx, 1);
  // Clean up uploaded files if any
  [removed.modelUrl, removed.thumbUrl].forEach(u => {
    if (u && u.startsWith("/uploads/")) {
      const fp = path.join(UPLOADS_DIR, path.basename(u));
      if (fs.existsSync(fp)) fs.unlinkSync(fp);
    }
  });
  writeDb(db);
  res.json({ ok: true });
});

// Admin: Real Analytics CSV Export (for Power BI / SPSS)
app.get("/api/analytics/csv", requireAdmin, (req, res) => {
  const db = readDb();
  const rows = [
    "timestamp,dish_id,dish_name,event_type",
    ...db.events.map(e => `"${e.timestamp}","${e.dishId}","${(e.dishName || "").replace(/"/g, '""')}","${e.type}"`)
  ];
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="vistaqr-scans-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send(rows.join("\n"));
});

// ===========================================================================
// TWO COMPLETELY SEPARATE INTERFACES (DEDICATED CLEAN ROUTES)
// ===========================================================================

// INTERFACE 1: Restaurant Owner / User Admin Portal
app.get(["/admin", "/admin/"], (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, "admin.html"));
});

// INTERFACE 2: Customer AR Viewer (Root & Clean Short QR Links /c/:id)
app.get(["/", "/c/:id", "/view/:id", "/menu", "/menu.html"], (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, "customer.html"));
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`VistaQR Full-Stack Server running on http://localhost:${PORT}`);
  console.log(`  Customer AR Interface -> http://localhost:${PORT}/`);
  console.log(`  Owner Admin Portal    -> http://localhost:${PORT}/admin  (Default PIN: ${ADMIN_PIN})`);
});
