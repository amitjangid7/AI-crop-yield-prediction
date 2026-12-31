"use client";

import {
  AlertCircle,
  BookOpen,
  Code2,
  ExternalLink,
  Globe,
  GraduationCap,
  Rocket,
  ShieldAlert,
  Target,
} from "lucide-react";
import {
  DISSERTATION_META,
  DISSERTATION_PROTOTYPE_ROWS,
  DISSERTATION_REFERENCES,
} from "@/lib/constants";

const PROTOTYPE_PYTHON = `import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.linear_model import LinearRegression

data = {
    'Temperature':   [25, 28, 23, 30, 27, 26, 29, 31],   # °C
    'Rainfall':      [200, 180, 220, 150, 210, 205, 190, 170],  # mm
    'Soil_pH':       [6.5, 6.8, 6.2, 7.0, 6.4, 6.6, 6.7, 6.3],  # pH
    'Soil_Moisture': [35, 40, 32, 28, 36, 37, 33, 30],   # %
    'Yield':         [3.2, 3.5, 3.0, 2.8, 3.4, 3.3, 3.1, 2.9]   # tons/hectare
}

df = pd.DataFrame(data)
X = df[['Temperature', 'Rainfall', 'Soil_pH', 'Soil_Moisture']]
y = df['Yield']

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.25, random_state=42
)

model = LinearRegression()
model.fit(X_train, y_train)

new_data = pd.DataFrame({
    'Temperature': [27], 'Rainfall': [200],
    'Soil_pH': [6.5], 'Soil_Moisture': [34]
})
predicted_yield = model.predict(new_data)
print("Predicted Crop Yield:", round(predicted_yield[0], 2), "tons/hectare")
# Output: Predicted Crop Yield: 3.25 tons/hectare`;

export function ProjectDocs() {
  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-2xl bg-white border border-[#dce4d8] p-6 sm:p-7">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#eef2eb] px-3 py-1 text-[11.5px] font-semibold text-[#143a28]">
              <GraduationCap className="h-3.5 w-3.5" />
              Project Documentation &amp; Research Synthesis
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[#143a28]">
              {DISSERTATION_META.title}
            </h1>
            <p className="text-[13.5px] leading-relaxed text-[#4b5d54]">
              Traditional farming relies on past trends and manual observation, which struggle to model nonlinear interactions among climate, soil chemistry, and crop management. This dissertation builds an interpretable AI framework combining weather and soil data to support precision decision-making, resource sustainability, and food security.
            </p>
          </div>
          <div className="rounded-xl border border-[#dce4d8] bg-[#f5f7f3] p-4 text-[12px] space-y-1 shrink-0 min-w-[230px]">
            <div className="font-bold text-[#143a28]">{DISSERTATION_META.author}</div>
            <div className="text-[#4b5d54]">{DISSERTATION_META.degree}</div>
            <div className="text-[#4b5d54]">Roll No: {DISSERTATION_META.rollNo}</div>
            <div className="text-[#4b5d54]">{DISSERTATION_META.institution}</div>
            <div className="font-mono text-[11px] text-[#16a34a] pt-1">
              Submitted: {DISSERTATION_META.submissionDate}
            </div>
          </div>
        </div>
      </section>

      {/* Scope & Objectives */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="rounded-2xl bg-white border border-[#dce4d8] p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#143a28]">
            <Target className="h-5 w-5 text-[#16a34a]" />
            <h2 className="text-[16px] font-bold">Technical &amp; Practical Objectives</h2>
          </div>
          <ul className="space-y-2 text-[13.5px] text-[#37473f] list-disc pl-5 leading-relaxed">
            <li>Implement and compare multiple ML algorithms (Linear Regression baseline vs. Random Forest ensemble).</li>
            <li>Build a multi-modal data integration framework covering weather, soil, macronutrients, management, and region/crop metadata.</li>
            <li>Create an interpretable AI system providing actionable agricultural recommendations (now enhanced with Groq Cloud AI Copilot).</li>
            <li>Demonstrate scenario-based forecasting and quantify economic benefits (~$620/ha potential, +7.6% yield lift).</li>
          </ul>
        </div>

        <div className="rounded-2xl bg-white border border-[#dce4d8] p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#143a28]">
            <Globe className="h-5 w-5 text-sky-700" />
            <h2 className="text-[16px] font-bold">System Scope &amp; Parameters</h2>
          </div>
          <div className="grid grid-cols-2 gap-3 text-[12.5px]">
            <div className="rounded-xl bg-[#f5f7f3] p-3">
              <div className="font-semibold text-[#143a28]">Weather</div>
              <div className="text-[#4b5d54] mt-0.5">Temperature (°C), Rainfall (mm), Humidity (%), Sunshine Hours</div>
            </div>
            <div className="rounded-xl bg-[#f5f7f3] p-3">
              <div className="font-semibold text-[#143a28]">Soil Health</div>
              <div className="text-[#4b5d54] mt-0.5">Soil pH, Organic Matter (%), Soil Moisture (%), NPK levels</div>
            </div>
            <div className="rounded-xl bg-[#f5f7f3] p-3">
              <div className="font-semibold text-[#143a28]">Management</div>
              <div className="text-[#4b5d54] mt-0.5">Fertilizer application (kg/ha), Pesticide usage (kg/ha)</div>
            </div>
            <div className="rounded-xl bg-[#f5f7f3] p-3">
              <div className="font-semibold text-[#143a28]">Categorical</div>
              <div className="text-[#4b5d54] mt-0.5">Crop Type (Wheat, Rice, Maize, etc.) &amp; Geographic Region</div>
            </div>
          </div>
        </div>
      </section>

      {/* Limitations, Implementation Challenges & Future Directions */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="rounded-2xl bg-white border border-[#dce4d8] p-6 space-y-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-[#d97706]" />
            <h2 className="text-[15.5px] font-bold text-[#143a28]">Current Limitations</h2>
          </div>
          <ul className="space-y-2 text-[13px] text-[#37473f] leading-relaxed">
            <li>• <strong>Data Quality &amp; Completeness:</strong> Prediction fidelity depends heavily on accurate, consistent sensor and weather logs.</li>
            <li>• <strong>Regional Transferability:</strong> Models trained on one agro-climatic belt need local validation before cross-region deployment.</li>
            <li>• <strong>Extreme Weather Events:</strong> Rare droughts, heatwaves, or floods can degrade historical regression accuracy.</li>
            <li>• <strong>System Integration:</strong> Linking with existing farm management ERPs requires additional API adapters.</li>
          </ul>
        </div>

        <div className="rounded-2xl bg-white border border-[#dce4d8] p-6 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-rose-600" />
            <h2 className="text-[15.5px] font-bold text-[#143a28]">Implementation Challenges</h2>
          </div>
          <ul className="space-y-2 text-[13px] text-[#37473f] leading-relaxed">
            <li>• <strong>Rural Infrastructure:</strong> Limited connectivity, power reliability, and automated station density in rural belts.</li>
            <li>• <strong>Adoption Barriers:</strong> Farmer digital literacy, trust in black-box forecasts, and localized language training needs.</li>
            <li>• <strong>Data Privacy &amp; Security:</strong> Protecting farm-level acreage, soil tests, and economic yields from misuse.</li>
            <li>• <strong>Smallholder Cost-Effectiveness:</strong> Keeping hardware and subscription economics viable for small farms.</li>
          </ul>
        </div>

        <div className="rounded-2xl bg-[#143a28] text-white p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Rocket className="h-5 w-5 text-emerald-300" />
            <h2 className="text-[15.5px] font-bold">Future Directions</h2>
          </div>
          <ul className="space-y-2 text-[13px] text-emerald-100/90 leading-relaxed">
            <li>• <strong>Satellite &amp; Remote Sensing:</strong> Fuse NDVI/multispectral imagery for large-scale canopy stress monitoring.</li>
            <li>• <strong>IoT Sensor Networks:</strong> Stream real-time in-situ moisture, pH, and NPK probe telemetry.</li>
            <li>• <strong>Climate Adaptation Modeling:</strong> Multi-decade warming scenario planning and drought resilience curves.</li>
            <li>• <strong>Mobile Farmer Access:</strong> Offline-first mobile apps with regional voice/language advisories.</li>
            <li>• <strong>Broader Crop Coverage:</strong> Expand calibration across specialty horticulture and additional agro-zones.</li>
          </ul>
        </div>
      </section>

      {/* Prototype Python Code & Dataset */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl bg-[#102018] text-emerald-50 border border-[#1d3b2c] overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3 border-b border-white/10 bg-black/20">
            <div className="flex items-center gap-2 text-[12.5px] font-mono text-emerald-200">
              <Code2 className="h-4 w-4" />
              ml_service/train_prototype.py (Dissertation p.8–10)
            </div>
            <span className="text-[10.5px] rounded-full bg-emerald-400/20 text-emerald-200 px-2 py-0.5 font-mono">
              test_size=0.25
            </span>
          </div>
          <pre className="p-5 overflow-x-auto text-[12px] font-mono leading-relaxed">
            <code>{PROTOTYPE_PYTHON}</code>
          </pre>
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-white border border-[#dce4d8] p-5 space-y-3">
          <h3 className="text-[14.5px] font-bold text-[#143a28]">
            Exact 8-Row Prototype Dataset (p.8)
          </h3>
          <p className="text-[12px] text-[#6e8077]">
            Note: In the PDF, the code specifies <code className="font-mono">test_size=0.25</code> (6 train / 2 test rows) while the narrative text describes an 80%/20% split. Our live Data Explorer uses 80%/20% on 360 rows while faithfully reproducing this 8-row benchmark.
          </p>
          <div className="overflow-x-auto rounded-xl border border-[#dce4d8]">
            <table className="w-full text-left font-mono text-[11.5px]">
              <thead className="bg-[#f5f7f3] text-[#4b5d54]">
                <tr>
                  <th className="px-2.5 py-2">Temp</th>
                  <th className="px-2.5 py-2">Rain</th>
                  <th className="px-2.5 py-2">pH</th>
                  <th className="px-2.5 py-2">Moist</th>
                  <th className="px-2.5 py-2">Yield</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef2eb]">
                {DISSERTATION_PROTOTYPE_ROWS.map((r, i) => (
                  <tr key={i}>
                    <td className="px-2.5 py-1.5">{r.Temperature}</td>
                    <td className="px-2.5 py-1.5">{r.Rainfall}</td>
                    <td className="px-2.5 py-1.5">{r.Soil_pH}</td>
                    <td className="px-2.5 py-1.5">{r.Soil_Moisture}</td>
                    <td className="px-2.5 py-1.5 font-semibold text-[#16a34a]">
                      {r.Yield}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Dissertation References */}
      <section className="rounded-2xl bg-white border border-[#dce4d8] p-6 space-y-3">
        <div className="flex items-center gap-2 text-[#143a28]">
          <BookOpen className="h-5 w-5" />
          <h2 className="text-[16px] font-bold">Research References (PDF p.15)</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {DISSERTATION_REFERENCES.map((ref) => (
            <a
              key={ref.id}
              href={ref.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-2 rounded-xl border border-[#dce4d8] bg-[#fafbf9] px-3.5 py-2.5 text-[12px] font-medium text-[#2a3931] hover:border-[#143a28]/40 hover:bg-white transition-colors"
            >
              <span className="truncate">
                {ref.id}. {ref.label}
              </span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#6e8077]" />
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
