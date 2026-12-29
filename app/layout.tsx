import type { Metadata } from "next";
import { Pacifico, Quicksand } from "next/font/google";
import { Analytics } from '@vercel/analytics/next';
import "./globals.css";

const script = Pacifico({
  subsets: ["latin"],
  variable: "--font-script",
  display: "swap",
  weight: "400"
});

const body = Quicksand({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
  weight: ["400", "500", "600", "700"]
});

export const metadata: Metadata = {
  metadataBase: new URL("https://bday-ni-gem.vercel.app"),
  title: "Gem's Birthday",
  openGraph: { title: "You’re invited to Gem’s Birthday" },
  description: "Celebrate Gem's birthday. Event details and RSVP information."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${script.variable} ${body.variable}`}>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
