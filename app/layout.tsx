import type { Metadata } from "next";
import { DM_Serif_Display } from "next/font/google";
import { Fredoka, Poppins } from "next/font/google";
import "./globals.css";

const fredoka = Fredoka({
  subsets: ["latin"],
  variable: "--font-fredoka",
  display: "swap",
  weight: ["400", "500", "600", "700"]
});

const poppins = Poppins({
  subsets: ["latin"],
  variable: "--font-poppins",
  display: "swap",
  weight: ["400", "500", "600", "700"]
});

const serif = DM_Serif_Display({
  subsets: ["latin"],
  variable: "--font-serif",
  display: "swap",
  weight: "400"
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
      <body className={`${fredoka.variable} ${poppins.variable} ${serif.variable}`}>{children}</body>
    </html>
  );
}
