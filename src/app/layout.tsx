import type { Metadata, Viewport } from "next";
import { Archivo, Castoro, Inter } from "next/font/google";
import { PortadaAlAbrir } from "@/components/PortadaAlAbrir";
import "./globals.css";

const castoro = Castoro({
  variable: "--font-castoro",
  subsets: ["latin", "latin-ext"],
  weight: ["400"],
  style: ["normal", "italic"],
});

const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin", "latin-ext"],
  weight: ["700", "800"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "Griegos",
  description: "Entrena como un guerrero. Respira como un filósofo.",
  appleWebApp: { capable: true, title: "Griegos", statusBarStyle: "black" },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es-CO"
      className={`${castoro.variable} ${archivo.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-bg text-text">
        <PortadaAlAbrir />
        <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col">{children}</div>
      </body>
    </html>
  );
}
