import { z } from "zod";
import type { CropInput, CropType, RegionName } from "./types";
import { CROP_PROFILES, DEFAULT_CROP_INPUT, REGIONS } from "./constants";

const cropTypes = Object.keys(CROP_PROFILES) as [CropType, ...CropType[]];
const regionNames = REGIONS.map((r) => r.name) as [RegionName, ...RegionName[]];

export const cropInputSchema = z.object({
  temperature: z.number().finite().min(0).max(55),
  rainfall: z.number().finite().min(0).max(600),
  humidity: z.number().finite().min(5).max(100),
  sunshineHours: z.number().finite().min(0).max(16),
  soilPh: z.number().finite().min(3.5).max(9.5),
  organicMatter: z.number().finite().min(0.1).max(12),
  soilMoisture: z.number().finite().min(5).max(95),
  nitrogen: z.number().finite().min(0).max(250),
  phosphorus: z.number().finite().min(0).max(150),
  potassium: z.number().finite().min(0).max(250),
  fertilizer: z.number().finite().min(0).max(350),
  pesticide: z.number().finite().min(0).max(80),
  cropType: z.enum(cropTypes).default("Wheat"),
  region: z.enum(regionNames).default("Indo-Gangetic Plain (UP)"),
});

export const predictRequestSchema = z.union([
  z.object({
    mode: z.literal("batch"),
    rows: z.array(cropInputSchema).min(1).max(200),
  }),
  z.object({
    mode: z.literal("single").optional(),
    input: cropInputSchema.optional(),
    // Allow direct flat fields too for convenient API calls
    temperature: z.number().finite().min(0).max(55).optional(),
    rainfall: z.number().finite().min(0).max(600).optional(),
    humidity: z.number().finite().min(5).max(100).optional(),
    sunshineHours: z.number().finite().min(0).max(16).optional(),
    soilPh: z.number().finite().min(3.5).max(9.5).optional(),
    organicMatter: z.number().finite().min(0.1).max(12).optional(),
    soilMoisture: z.number().finite().min(5).max(95).optional(),
    nitrogen: z.number().finite().min(0).max(250).optional(),
    phosphorus: z.number().finite().min(0).max(150).optional(),
    potassium: z.number().finite().min(0).max(250).optional(),
    fertilizer: z.number().finite().min(0).max(350).optional(),
    pesticide: z.number().finite().min(0).max(80).optional(),
    cropType: z.enum(cropTypes).optional(),
    region: z.enum(regionNames).optional(),
  }),
]);

export function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function getNumeric(record: Record<string, string>, keys: string[], fallback: number): number {
  for (const k of keys) {
    const raw = record[k.toLowerCase()];
    if (raw !== undefined && raw !== "") {
      const n = Number(raw);
      if (Number.isFinite(n)) return n;
    }
  }
  return fallback;
}

export function parseUploadedCsv(csvText: string): { rows: CropInput[]; warnings: string[] } {
  const lines = csvText
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return { rows: [], warnings: ["CSV must contain a header row and at least one data row."] };
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase().trim());
  const warnings: string[] = [];
  const rows: CropInput[] = [];

  for (let i = 1; i < Math.min(lines.length, 201); i++) {
    const values = parseCsvLine(lines[i]);
    const rec: Record<string, string> = {};
    headers.forEach((h, idx) => {
      rec[h] = values[idx] ?? "";
    });

    const rawCrop = (rec["crop_type"] || rec["croptype"] || rec["crop"] || "").trim();
    const matchedCrop =
      cropTypes.find((c) => c.toLowerCase() === rawCrop.toLowerCase()) ??
      DEFAULT_CROP_INPUT.cropType;

    const rawRegion = (rec["region"] || "").trim();
    const matchedRegion =
      regionNames.find((r) => r.toLowerCase() === rawRegion.toLowerCase()) ??
      DEFAULT_CROP_INPUT.region;

    const candidate: CropInput = {
      temperature: getNumeric(rec, ["temp", "temperature"], DEFAULT_CROP_INPUT.temperature),
      rainfall: getNumeric(rec, ["rainfall", "rain"], DEFAULT_CROP_INPUT.rainfall),
      humidity: getNumeric(rec, ["humidity"], DEFAULT_CROP_INPUT.humidity),
      sunshineHours: getNumeric(rec, ["sunshine_hrs", "sunshinehours", "sunshine"], DEFAULT_CROP_INPUT.sunshineHours),
      soilPh: getNumeric(rec, ["soil_ph", "soilph", "ph"], DEFAULT_CROP_INPUT.soilPh),
      organicMatter: getNumeric(rec, ["organic_mat", "organicmatter", "organic_matter"], DEFAULT_CROP_INPUT.organicMatter),
      soilMoisture: getNumeric(rec, ["soil_moist", "soil_moisture", "soilmoisture", "moisture"], DEFAULT_CROP_INPUT.soilMoisture),
      nitrogen: getNumeric(rec, ["nitrogen", "n"], DEFAULT_CROP_INPUT.nitrogen),
      phosphorus: getNumeric(rec, ["phosphorus", "p"], DEFAULT_CROP_INPUT.phosphorus),
      potassium: getNumeric(rec, ["potassium", "k"], DEFAULT_CROP_INPUT.potassium),
      fertilizer: getNumeric(rec, ["fertilizer"], DEFAULT_CROP_INPUT.fertilizer),
      pesticide: getNumeric(rec, ["pesticide"], DEFAULT_CROP_INPUT.pesticide),
      cropType: matchedCrop,
      region: matchedRegion,
    };

    const parsed = cropInputSchema.safeParse(candidate);
    if (parsed.success) {
      rows.push(parsed.data);
    } else {
      warnings.push(`Row ${i} skipped: ${parsed.error.issues[0]?.message ?? "invalid values"}`);
    }
  }

  if (lines.length > 201) {
    warnings.push("Batch limited to first 200 rows for instant sub-second inference.");
  }

  return { rows, warnings };
}
