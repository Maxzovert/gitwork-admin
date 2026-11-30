import type { Metadata } from "next";
import { Sofia_Sans } from "next/font/google";

import "./globals.css";

const sofia = Sofia_Sans({
  subsets: ["latin"],
  variable: "--font-sofia",
});

export const metadata: Metadata = {
  title: "Gitwork Admin",
  description: "Platform operations console for Gitwork",
  icons: [{ rel: "icon", url: "/logo.svg" }],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={sofia.variable} suppressHydrationWarning>
      <body className="min-h-screen font-sans antialiased" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
