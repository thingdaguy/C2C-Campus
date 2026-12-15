import type { Metadata } from "next";
import { Suspense } from "react";
import { Fraunces, Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import Footer from "@/components/layout/Footer";
import { CartProvider } from "@/components/cart/CartProvider";
import { UtmTracker } from "@/components/telemetry/UtmTracker";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-sans-ui",
  subsets: ["vietnamese", "latin"],
  weight: ["400", "500", "600", "700"],
});

const fraunces = Fraunces({
  variable: "--font-display",
  subsets: ["vietnamese", "latin"],
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["vietnamese", "latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: {
    default: "CampusC2C — Sàn Trao đổi & Mua bán Giáo trình Sinh viên",
    template: "%s | CampusC2C HCMUTE",
  },
  description:
    "Sàn TMĐT C2C nội bộ sinh viên: trao đổi, mua bán giáo trình, máy tính và bộ kit thực hành theo mã học phần và điểm hẹn trong khuôn viên trường.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={`${plusJakarta.variable} ${fraunces.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-canvas text-foreground">
        <a href="#main-content" className="skip-link">
          Chuyển đến nội dung chính
        </a>
        <CartProvider>
          <Suspense fallback={null}>
            <UtmTracker />
          </Suspense>
          <div className="flex flex-1 flex-col">{children}</div>
        </CartProvider>
        <Footer />
      </body>
    </html>
  );
}
