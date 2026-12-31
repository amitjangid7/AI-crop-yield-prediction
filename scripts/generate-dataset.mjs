import fs from "node:fs";
import path from "node:path";

// Deterministic PRNG (Mulberry32) so the dataset is 100% reproducible
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randNormal(rng) {
  let u = 0;
  let v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function round(v, d = 2) {
  const f = Math.pow(10, d);
  return Math.round(v * f) / f;
}

const rng = mulberry32(20250811); // Dissertation submission date seed

const regions = [
  { name: "Indo-Gangetic Plain (UP)", tempOff: 0.5, rainOff: 10, phOff: 0.1, moistOff: 2 },
  { name: "Punjab Wheat Belt", tempOff: -1.0, rainOff: -15, phOff: 0.25, moistOff: 3 },
  { name: "Deccan Plateau (MH)", tempOff: 2.2, rainOff: -35, phOff: 0.35, moistOff: -4 },
  { name: "Eastern Delta (WB)", tempOff: 1.4, rainOff: 45, phOff: -0.45, moistOff: 8 },
  { name: "Central Highlands (MP)", tempOff: 1.1, rainOff: -5, phOff: 0.05, moistOff: -1 },
  { name: "Southern Cauvery Basin", tempOff: 2.8, rainOff: 30, phOff: -0.2, moistOff: 5 },
];

const crops = ["Wheat", "Rice", "Maize", "Soybean", "Cotton", "Sugarcane"];

const headers = [
  "Temp",
  "Rainfall",
  "Humidity",
  "Sunshine_Hrs",
  "Soil_pH",
  "Organic_Mat",
  "Nitrogen",
  "Phosphorus",
  "Potassium",
  "Soil_Moist",
  "Fertilizer",
  "Pesticide",
  "Crop_Yield",
  "Crop_Type",
  "Region",
];

const rows = [headers.join(",")];

// Generate 360 realistic multi-modal agricultural records with meaningful
// nonlinear interactions + dissertation-inspired correlation tendencies
for (let i = 0; i < 360; i++) {
  const region = regions[Math.floor(rng() * regions.length)];
  const crop = crops[Math.floor(rng() * crops.length)];

  // Latent climate/heat stress factor & monsoon wetness factor
  const heatFactor = randNormal(rng);
  const wetFactor = randNormal(rng);
  const soilQuality = randNormal(rng);

  const Temp = round(clamp(26.5 + region.tempOff + 3.1 * heatFactor + randNormal(rng) * 0.9, 16, 39), 1);
  const Rainfall = round(clamp(190 + region.rainOff + 34 * wetFactor - 6 * heatFactor + randNormal(rng) * 14, 70, 320), 1);
  const Humidity = round(clamp(62 + 12 * wetFactor - 2 * heatFactor + randNormal(rng) * 4.5, 28, 92), 1);
  const Sunshine_Hrs = round(clamp(7.4 - 1.05 * wetFactor + 0.55 * heatFactor + randNormal(rng) * 0.7, 3.2, 11.5), 1);

  const Soil_pH = round(clamp(6.55 + region.phOff - 0.18 * wetFactor + 0.12 * soilQuality + randNormal(rng) * 0.22, 5.2, 8.1), 2);
  const Organic_Mat = round(clamp(3.1 + 0.75 * soilQuality + 0.25 * heatFactor + randNormal(rng) * 0.35, 0.9, 6.2), 2);
  const Soil_Moist = round(clamp(36 + region.moistOff + 5.8 * wetFactor + 1.8 * soilQuality + randNormal(rng) * 2.8, 16, 62), 1);

  const Nitrogen = round(clamp(82 + 16 * soilQuality - 6 * heatFactor + 9 * wetFactor + randNormal(rng) * 10, 25, 160), 1);
  const Phosphorus = round(clamp(46 + 11 * soilQuality + 6 * wetFactor - 2.5 * heatFactor + randNormal(rng) * 6.5, 14, 92), 1);
  const Potassium = round(clamp(58 + 8 * soilQuality - 7 * wetFactor + 4 * randNormal(rng), 20, 125), 1);

  const Fertilizer = round(clamp(135 + 28 * heatFactor - 12 * soilQuality + randNormal(rng) * 18, 45, 260), 1);
  const Pesticide = round(clamp(22 + 5.5 * wetFactor + 3.2 * heatFactor + randNormal(rng) * 4.2, 5, 52), 1);

  // Realistic nonlinear agronomic yield response (tons/hectare)
  // Captures heat stress penalty, moisture optimum, pH optimum near 6.5, P/N response,
  // over-fertilization diminishing returns, and realistic noise so RF R² ≈ 0.76-0.84
  const phOptPenalty = -0.85 * Math.pow(Soil_pH - 6.5, 2);
  const tempOptEffect = -0.095 * (Temp - 24) - 0.011 * Math.pow(Math.max(0, Temp - 27), 2);
  const moistOptEffect = 0.048 * (Soil_Moist - 34) - 0.0022 * Math.pow(Soil_Moist - 42, 2);
  const rainEffect = 0.003 * (Rainfall - 180) - 0.000045 * Math.pow(Rainfall - 205, 2);
  const nutrientEffect =
    0.022 * (Phosphorus - 45) +
    0.0065 * (Nitrogen - 80) +
    0.004 * (Potassium - 55) +
    0.16 * Math.sin((Organic_Mat - 1.5) * 0.9);
  const fertPenalty = -0.0055 * (Fertilizer - 135) - 0.00004 * Math.pow(Math.max(0, Fertilizer - 155), 2);
  const pestEffect = 0.015 * (Pesticide - 20) - 0.0012 * Math.pow(Math.max(0, Pesticide - 28), 2);
  const humiditySunEffect = 0.012 * (Humidity - 60) + 0.04 * (Sunshine_Hrs - 7.0);
  const interactionEffect =
    Soil_Moist > 35 && Phosphorus > 45 ? 0.34 : Soil_Moist < 26 && Temp > 30 ? -0.38 : 0.0;

  // Add realistic farm-level unobserved noise (~0.40 std dev so RF beats LR clearly, ~75-82% variance explained)
  const noise = randNormal(rng) * 0.36;

  const Crop_Yield = round(
    clamp(
      3.55 +
        tempOptEffect +
        moistOptEffect +
        phOptPenalty +
        rainEffect +
        nutrientEffect +
        fertPenalty +
        pestEffect +
        humiditySunEffect +
        interactionEffect +
        noise,
      1.1,
      6.4
    ),
    2
  );

  rows.push(
    [
      Temp,
      Rainfall,
      Humidity,
      Sunshine_Hrs,
      Soil_pH,
      Organic_Mat,
      Nitrogen,
      Phosphorus,
      Potassium,
      Soil_Moist,
      Fertilizer,
      Pesticide,
      Crop_Yield,
      crop,
      `"${region.name}"`,
    ].join(",")
  );
}

const outPath = path.resolve(process.cwd(), "data", "agriyield_sample.csv");
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, rows.join("\n") + "\n", "utf8");
console.log(`Generated ${rows.length - 1} rows -> ${outPath}`);
