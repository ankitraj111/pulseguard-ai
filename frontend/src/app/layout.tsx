import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "PulseGuard AI — Risk & Decision Intelligence",
  description:
    "Enterprise real-time risk scoring, SHAP explainability, and policy-grounded autonomous decision engine.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`} suppressHydrationWarning>
      <body className="min-h-screen font-sans antialiased selection:bg-indigo-500/15 selection:text-indigo-900 dark:selection:bg-indigo-500/30 dark:selection:text-indigo-100">
        {children}
      </body>
    </html>
  );
}
