"use client";

import {
  BarChart3,
  BookOpen,
  LayoutDashboard,
  SlidersHorizontal,
  Sparkles,
  Sprout,
} from "lucide-react";
import type { AppTab } from "@/lib/types";

const NAV_ITEMS: Array<{
  id: AppTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "predict", label: "Yield Studio", icon: SlidersHorizontal },
  { id: "analytics", label: "Data Explorer", icon: BarChart3 },
  { id: "copilot", label: "AI Copilot", icon: Sparkles },
  { id: "docs", label: "Docs & Research", icon: BookOpen },
];

export function Navbar({
  activeTab,
  onTabChange,
  groqConfigured,
  groqModel,
}: {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  groqConfigured: boolean | null;
  groqModel: string;
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-[#dce4d8] bg-white/90 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4">
          {/* Brand */}
          <button
            type="button"
            onClick={() => onTabChange("overview")}
            className="flex items-center gap-2.5 text-left group shrink-0"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#143a28] text-white shadow-sm group-hover:bg-[#1c4e36] transition-colors">
              <Sprout className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <div className="text-[15px] font-bold tracking-tight text-[#143a28]">
                AgriYield <span className="text-[#16a34a]">AI</span>
              </div>
              <div className="text-[11px] font-medium text-[#6e8077]">
                Precision Telemetry Suite
              </div>
            </div>
          </button>

          {/* Desktop nav */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-1 rounded-xl bg-[#eef2eb] p-1 border border-[#dce4d8]"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-all ${
                    active
                      ? "bg-[#143a28] text-white shadow-xs"
                      : "text-[#4b5d54] hover:text-[#143a28] hover:bg-white/60"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Status Pill */}
          <button
            type="button"
            onClick={() => onTabChange("copilot")}
            className="hidden sm:flex items-center gap-2 rounded-full border border-[#dce4d8] bg-[#f5f7f3] px-3 py-1.5 text-[11.5px] font-medium text-[#37473f] hover:border-[#143a28]/30 transition-colors shrink-0"
            title={`Active Groq model: ${groqModel}`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                groqConfigured === true
                  ? "bg-[#16a34a]"
                  : groqConfigured === false
                    ? "bg-[#d97706]"
                    : "bg-[#94a3b8]"
              }`}
            />
            <span className="font-mono">
              {groqConfigured === true
                ? "Groq Live"
                : groqConfigured === false
                  ? "Offline Advisor"
                  : "Checking AI"}
            </span>
          </button>
        </div>

        {/* Mobile scrollable nav */}
        <nav
          aria-label="Mobile navigation"
          className="flex md:hidden items-center gap-1.5 overflow-x-auto pb-2.5 -mx-1 px-1"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium border transition-all ${
                  active
                    ? "bg-[#143a28] text-white border-[#143a28]"
                    : "bg-white text-[#4b5d54] border-[#dce4d8]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
