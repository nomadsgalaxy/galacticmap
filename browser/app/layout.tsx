import type { Metadata } from "next";
import { SiteShell } from "@/app/_components/SiteShell";
import { SaveWarning } from "../_components/SaveWarning";
import logo from "@/public/logo.svg";

export { viewport } from "@/app/_components/SiteShell";

export const metadata: Metadata = {
  title: "Galactic Map",
  description: "A moodboard and mind-map canvas that runs in your browser and keeps your boards there.",
  icons: { icon: logo.src },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <SiteShell>
      {children}
      <SaveWarning />
    </SiteShell>
  );
}
