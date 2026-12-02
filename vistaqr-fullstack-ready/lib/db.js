const fs = require("fs");
const path = require("path");

const DATA_DIR = path.join(__dirname, "..", "data");
const DB_PATH  = path.join(DATA_DIR, "db.json");

const INITIAL_DB = {
  venue: {
    name: "Brew & Bite",
    city: "Gulberg III, Lahore",
    tagline: "Point your camera to see every dish life-size on your table"
  },
  dishes: [
    {
      id: "signature-smash-burger",
      nameEn: "Double Smash Brioche Burger",
      nameUr: "ڈبل سمیش برگر اور فرائز",
      pricePkr: 1450,
      scale: "25 × 25 × 11 cm",
      badge: "Bestseller",
      category: "Mains",
      descEn: "Two seared beef patties, melted aged cheddar, crisp lettuce, smoky house sauce, and seasoned fries on a 25 cm ceramic plate.",
      descUr: "دو بیف پیٹیز، پگھلی چیڈر چیز، تازہ سلاد، اسموکی ساس اور کرسپی فرائز کے ساتھ۔",
      modelUrl: "/models/signature-smash-burger.glb",
      sourceType: "3d-glb",
      scans: 0,
      arTaps: 0,
      createdAt: "2026-12-01T00:00:00.000Z"
    },
    {
      id: "molten-lava-cake",
      nameEn: "Belgian Molten Lava Cake",
      nameUr: "بیلجیئن مولٹن لاوا کیک",
      pricePkr: 980,
      scale: "21 × 21 × 7.4 cm",
      badge: "High Upsell",
      category: "Desserts",
      descEn: "Warm 70% dark chocolate fondant with flowing lava core, vanilla bean gelato, fresh berries, and mint on slate stoneware.",
      descUr: "گرم ڈارک چاکلیٹ کیک، پگھلتی چاکلیٹ، وینیلا جیلاٹو اور تازہ بیریز کے ساتھ۔",
      modelUrl: "/models/molten-lava-cake.glb",
      sourceType: "3d-glb",
      scans: 0,
      arTaps: 0,
      createdAt: "2026-12-01T00:00:00.000Z"
    },
    {
      id: "lahori-tikka-platter",
      nameEn: "Lahori Tikka Sizzler Platter",
      nameUr: "لاہوری تکہ سزلر پلیٹر",
      pricePkr: 1850,
      scale: "28 × 19 × 6 cm",
      badge: "Chef Special",
      category: "Mains",
      descEn: "Two charcoal-grilled chicken tikka skewers over aromatic saffron rice, buttered garlic naan, and copper-bowl mint raita.",
      descUr: "کوئلے پر تیار چکن تکہ سیخیں، زعفرانی چاول، گارلک نان اور پودینہ رائتہ کے ساتھ۔",
      modelUrl: "/models/lahori-tikka-platter.glb",
      sourceType: "3d-glb",
      scans: 0,
      arTaps: 0,
      createdAt: "2026-12-01T00:00:00.000Z"
    },
    {
      id: "artisan-iced-latte",
      nameEn: "Salted Caramel Iced Latte",
      nameUr: "آئسڈ کیرامل لاٹے",
      pricePkr: 690,
      scale: "10 × 10 × 21.7 cm",
      badge: "Cafe Favorite",
      category: "Drinks",
      descEn: "Double-shot Arabica espresso poured over chilled milk, house salted caramel swirl, crystal ice, and brushed steel straw.",
      descUr: "ڈبل شاٹ عریبیکا ایسپریسو، ٹھنڈا دودھ اور سالٹڈ کیرامل سوئرل کے ساتھ۔",
      modelUrl: "/models/artisan-iced-latte.glb",
      sourceType: "3d-glb",
      scans: 0,
      arTaps: 0,
      createdAt: "2026-12-01T00:00:00.000Z"
    }
  ],
  events: []
};

function ensureDb() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify(INITIAL_DB, null, 2), "utf8");
  }
}

function readDb() {
  ensureDb();
  try {
    return JSON.parse(fs.readFileSync(DB_PATH, "utf8"));
  } catch {
    return JSON.parse(JSON.stringify(INITIAL_DB));
  }
}

function writeDb(data) {
  ensureDb();
  const tmpPath = DB_PATH + ".tmp";
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmpPath, DB_PATH);
}

module.exports = { readDb, writeDb };
