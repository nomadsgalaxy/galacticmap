import type { Metadata, Viewport } from "next";
import { SiteShell } from "./_components/SiteShell";

export const metadata: Metadata = {
  title: "Galactic Map",
  description: "Self-hostable hybrid moodboard + mind-map.",
  icons: { icon: "/logo.svg" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // mobile browser chrome matches the app surface (light/dark)
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fffbff" },
    { media: "(prefers-color-scheme: dark)", color: "#1d1b1e" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <SiteShell
      footerLinks={
        <>
          <span className="mx-1.5 text-outline-variant" aria-hidden="true">·</span>
          <a href="/privacy" className="font-medium text-on-surface hover:underline">
            Privacy
          </a>
        </>
      }
    >
      {children}
    </SiteShell>
  );
}
