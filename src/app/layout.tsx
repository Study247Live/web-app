import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AuthProvider } from "@/providers/auth-provider";
import { ThemeProvider } from "@/providers/theme-provider";
import "./globals.css";
import "@livekit/components-styles";

export const metadata: Metadata = {
  metadataBase: new URL("https://app.study247live.com"),
  title: { default: "study247live", template: "%s | study247live" },
  description: "Learn, practice, and make progress—anytime, anywhere.",
  applicationName: "study247live",
  openGraph: {
    type: "website",
    url: "https://app.study247live.com",
    siteName: "study247live",
    title: "study247live",
    description: "Learn, practice, and make progress—anytime, anywhere.",
  },
  icons: { icon: "/favicon.svg" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#4f46e5",
};

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider>
          <AuthProvider>{children}</AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
