import type { Metadata } from "next";
import { SiteShell } from "./_components/SiteShell";
import { sendFeedback } from "@/app/lib/feedback-actions";

export const metadata: Metadata = {
  title: "Galactic Map",
  description: "Self-hostable hybrid moodboard + mind-map.",
  icons: { icon: "/logo.svg" },
};

export { viewport } from "./_components/SiteShell";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <SiteShell
      sendFeedback={sendFeedback}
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
