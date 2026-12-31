import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AgriYield AI — Precision Crop Yield Prediction & Groq Agronomist",
  description:
    "Full-stack precision agriculture platform based on 'AI for Crop Yield Prediction using Weather and Soil Data' by Amit (KCC Institute of Technology and Management, Gr. Noida).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans antialiased min-h-screen bg-[#f5f7f3] text-[#16211c]">
        {children}
      </body>
    </html>
  );
}
