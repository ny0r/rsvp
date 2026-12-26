import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Birthday RSVP",
  description: "Event details and RSVP for a birthday celebration."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
