import type { Metadata } from "next";
import "./globals.css";
import "./juanfher.css";
import "./salud.css";
import "./mobile.css";

export const metadata: Metadata = {
  title: "juanfher · Dashboard",
  description: "juanfher — panel personal y de 2º DAM",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <head>
        {/* Fonts loaded by name so the verbatim design CSS (--sans/--mono) resolves */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
