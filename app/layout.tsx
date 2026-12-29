import type { Metadata } from "next";
import { Pacifico, Quicksand } from "next/font/google";
import { getCelebrantName } from "@/lib/share-preview";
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

export async function generateMetadata(): Promise<Metadata> {
  const name = await getCelebrantName();
  return {
    metadataBase: new URL("https://bday-ni-gem.vercel.app"),
    title: name + "’s Birthday",
    openGraph: { title: "You’re invited to " + name + "’s Birthday" },
    description: "Celebrate " + name + "'s birthday. Event details and RSVP information."
  };
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${script.variable} ${body.variable}`}>{children}</body>
    </html>
  );
}
