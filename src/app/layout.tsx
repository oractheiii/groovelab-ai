import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GrooveLab AI — Intelligent Drum Composition Studio",
  description:
    "AI-powered drum programming workstation for bassists, producers, and Superior Drummer 3 / REAPER / Reason workflows.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#0d0e12] text-slate-100 antialiased selection:bg-purple-500/30 selection:text-purple-100">
        {children}
      </body>
    </html>
  );
}
