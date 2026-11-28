import { Fraunces, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import type { Metadata } from "next";
import { Providers } from "@/components/workbench/providers";
import { SafetyBanner } from "@/components/workbench/safety-banner";
import "./globals.css";

const plex = IBM_Plex_Sans({
  variable: "--font-plex",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const mono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

const display = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "ExpertDesk",
    template: "%s · ExpertDesk",
  },
  description: "Turn any sharp operator into an expert.",
  applicationName: "ExpertDesk",
  openGraph: {
    title: "ExpertDesk",
    description: "Turn any sharp operator into an expert.",
    siteName: "ExpertDesk",
    type: "website",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${plex.variable} ${mono.variable} ${display.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full bg-background text-foreground">
        <Providers>
          <SafetyBanner />
          {children}
        </Providers>
      </body>
    </html>
  );
}
