import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { getBaseUrl } from "@/lib/utils";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const baseUrl = getBaseUrl();

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title: {
    default: "TokenWise — Free LLM Cost Optimizer by Meterline",
    template: "%s | TokenWise",
  },
  description:
    "Stop overpaying frontier prices for routine LLM calls. Compare 21 models across 6 providers with deterministic caching, batch, and routing math.",
  openGraph: {
    type: "website",
    siteName: "TokenWise by Meterline",
    title: "TokenWise — Free LLM Cost Optimizer",
    description:
      "Describe your LLM workload in plain English and get an instant, defensible cost breakdown across OpenAI, Anthropic, Gemini, Mistral, DeepSeek, and Groq.",
  },
  twitter: {
    card: "summary_large_image",
    title: "TokenWise — Free LLM Cost Optimizer",
    description:
      "Find out how much you're overpaying on LLM APIs with zero double-counting.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="flex min-h-screen flex-col font-sans bg-background text-foreground">
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
