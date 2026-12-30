import "./globals.css";
import { connection } from "next/server";
import { Header } from "@/components/Header";
import type { Metadata, Viewport } from "next";
export const viewport: Viewport = {
  themeColor: "#080d24",
  viewportFit: "cover",
};
export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_BASE_URL || "http://localhost:3000"),
  title: "Memora · A jar of memories, a sky of wishes.",
  description: "Share New Year memories and open a sky of wishes at midnight.",
  openGraph: {
    title: "Memora",
    description: "A jar of memories, a sky of wishes.",
    images: ["/assets/preview.jpg"],
  },
};
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <head>
        {["cormorant-garamond", "dm-sans"].map((n) => (
          <link
            key={n}
            rel="preload"
            href={"/assets/fonts/" + n + ".woff2"}
            as="font"
            type="font/woff2"
            crossOrigin="anonymous"
          />
        ))}
      </head>
      <body>
        <Header />
        {children}
      </body>
    </html>
  );
}
