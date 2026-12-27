import type { Metadata } from "next";
import { Andika, Baloo_2, Figtree, Fredoka, Gochi_Hand, Nunito_Sans, Outfit } from "next/font/google";
import "./globals.css";

const andika = Andika({ variable: "--font-andika", weight: ["400", "700"], subsets: ["latin"] });
const gochi = Gochi_Hand({ variable: "--font-gochi", weight: "400", subsets: ["latin"] });
const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin"] });
const fredoka = Fredoka({ variable: "--font-fredoka", subsets: ["latin"] });
const nunito = Nunito_Sans({ variable: "--font-nunito", subsets: ["latin"] });
const baloo = Baloo_2({ variable: "--font-baloo", subsets: ["latin"] });
const outfit = Outfit({ variable: "--font-outfit", subsets: ["latin"] });

const fontVars = [andika, gochi, figtree, fredoka, nunito, baloo, outfit].map((f) => f.variable).join(" ");

export const metadata: Metadata = {
  title: { default: "Slate & Chalk", template: "%s · Slate & Chalk" },
  description: "Plan, teach and keep records for home education.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" data-theme="chalkboard" data-mode="system" className={`${fontVars} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
