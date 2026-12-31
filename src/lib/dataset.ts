import fs from "node:fs";
import path from "node:path";
import type { CropType, DatasetRow } from "./types";
import { parseCsvLine } from "./validation";

let cachedRows: DatasetRow[] | null = null;

export function loadSampleDataset(): DatasetRow[] {
  if (cachedRows) return cachedRows;

  const csvPath = path.resolve(process.cwd(), "data", "agriyield_sample.csv");
  const raw = fs.readFileSync(csvPath, "utf8");
  const lines = raw
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new Error("agriyield_sample.csv is empty or missing rows.");
  }

  const headers = parseCsvLine(lines[0]);
  const indexOf = (name: string) => headers.indexOf(name);

  const rows: DatasetRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const getNum = (col: string) => {
      const idx = indexOf(col);
      return idx >= 0 ? Number(cols[idx]) : 0;
    };
    const getStr = (col: string) => {
      const idx = indexOf(col);
      return idx >= 0 ? (cols[idx] ?? "").replace(/^"|"$/g, "") : "";
    };

    const row: DatasetRow = {
      Temp: getNum("Temp"),
      Rainfall: getNum("Rainfall"),
      Humidity: getNum("Humidity"),
      Sunshine_Hrs: getNum("Sunshine_Hrs"),
      Soil_pH: getNum("Soil_pH"),
      Organic_Mat: getNum("Organic_Mat"),
      Nitrogen: getNum("Nitrogen"),
      Phosphorus: getNum("Phosphorus"),
      Potassium: getNum("Potassium"),
      Soil_Moist: getNum("Soil_Moist"),
      Fertilizer: getNum("Fertilizer"),
      Pesticide: getNum("Pesticide"),
      Crop_Yield: getNum("Crop_Yield"),
      Crop_Type: (getStr("Crop_Type") || "Wheat") as CropType,
      Region: getStr("Region") || "Indo-Gangetic Plain (UP)",
    };

    if (Number.isFinite(row.Crop_Yield)) {
      rows.push(row);
    }
  }

  cachedRows = rows;
  return rows;
}
