import type { ReactNode } from "react";
import localFont from "next/font/local";
import "./style.css";
import { origin } from "./seo";
const sans = localFont({
  src: "../../../docs/assets/geist-latin.woff2",
  variable: "--sans",
  weight: "100 900",
});
const editorial = localFont({
  src: "../../../docs/assets/InstrumentSerif-Italic.ttf",
  variable: "--editorial",
  weight: "400",
  style: "italic",
});
const mono = localFont({
  src: "../../../docs/assets/geist-mono-latin.woff2",
  variable: "--mono",
  weight: "100 900",
});
export const metadata = {
  metadataBase: new URL(origin),
  icons: { icon: "/keyvora.svg", apple: "/apple-touch-icon.png" },
  applicationName: "Keyvora",
};
export const viewport = { themeColor: "#10100e" };
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${sans.variable} ${mono.variable} ${editorial.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
