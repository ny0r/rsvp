import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gem's Birthday",
  description: "Celebrate Gem's birthday. Event details and RSVP information."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
