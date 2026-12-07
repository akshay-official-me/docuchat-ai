import type { Metadata, Viewport } from "next";
import { Albert_Sans, Literata, Spline_Sans_Mono } from "next/font/google";
import { AISettingsProvider } from "@/lib/ai-settings";
import { ThemeKeeper, themeInitScript } from "@/components/kit/theme-toggle";
import "./globals.css";

const serif = Literata({ variable: "--f-serif", subsets: ["latin"], axes: ["opsz"] });
const body = Albert_Sans({ variable: "--f-body", subsets: ["latin"] });
const code = Spline_Sans_Mono({ variable: "--f-code", subsets: ["latin"] });

const url = "https://docuchat-ai.pages.dev";
const title = "DocuChat AI — AI knowledge assistant for your documents";
const description = "Stop searching policies and contracts by hand. A RAG-based AI assistant answers from your documents with cited, highlighted sources and says when it does not know. Built demo by Akshay Kumar, AI engineer.";

export const metadata: Metadata = {
  metadataBase: new URL(url),
  title,
  description,
  alternates: { canonical: "/" },
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }, { url: "/favicon.ico" }] },
  openGraph: { type: "website", url, title, description, siteName: title, images: [{ url: url + "/og.png", width: 1200, height: 630, alt: title }] },
  twitter: { card: "summary_large_image", title, description, images: [url + "/og.png"] },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f5f3f0" }, { media: "(prefers-color-scheme: dark)", color: "#130e14" }],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${body.variable} ${code.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="flex min-h-full flex-col">
        {/* Keep this in <body>: a hand-written <head> here made React hydrate <body> from inside <head> on some loads (#418). */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <ThemeKeeper />
        <AISettingsProvider>{children}</AISettingsProvider>
      </body>
    </html>
  );
}
