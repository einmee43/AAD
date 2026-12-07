import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, IBM_Plex_Sans_Thai, Outfit } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  weight: ["400", "600", "700"],
});

const ibmPlexSansThai = IBM_Plex_Sans_Thai({
  variable: "--font-thai",
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://aad-hazel.vercel.app"),
  title: {
    default: "Nexty Hub - Logs",
    template: "%s | Nexty Hub",
  },
  description: "Anime Adventures Farm & Loot Command Center — Real-time multi-bot telemetry, unit inventory, and drop analytics.",
  openGraph: {
    title: "Nexty Hub - Anime Adventures Command Center",
    description: "Real-time multi-bot farm status, loot drops, unit collection, and tower tracker.",
    type: "website",
    locale: "th_TH",
    siteName: "Nexty Hub",
  },
  twitter: {
    card: "summary",
    title: "Nexty Hub - Logs",
    description: "Anime Adventures Farm & Loot Command Center",
  },
};

export const viewport: Viewport = {
  themeColor: "#05060b",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="th"
      className={`${geistSans.variable} ${geistMono.variable} ${outfit.variable} ${ibmPlexSansThai.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
      </body>
    </html>
  );
}
