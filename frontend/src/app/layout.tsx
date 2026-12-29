import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "DocAudit AI — Cuadro Comparativo Inteligente de Cotizaciones y TDRs",
  description:
    "Plataforma B2B para gerencias de compras, logística y legal. Compara de 2 a 4 cotizaciones en PDF con IA, pondera puntajes en tiempo real y exporta a Excel con fórmulas vivas.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body className="min-h-screen bg-[#F4F6F5] font-sans text-[#0F172A] antialiased selection:bg-emerald-100 selection:text-emerald-900">
        {children}
      </body>
    </html>
  );
}
