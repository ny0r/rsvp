import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://bday-ni-gem.vercel.app"),
  title: "Gem's Birthday",
  openGraph: { title: "You’re invited to Gem’s Birthday" },
  description: "Celebrate Gem's birthday. Event details and RSVP information."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
