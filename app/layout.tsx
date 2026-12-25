import type { Metadata } from "next";
import "./globals.css";
import { OpeningScreen } from "@/components/opening-screen";
import { APP_NAME } from "@/lib/constants";

export const metadata: Metadata = {
  title: APP_NAME,
  description: "Theo dõi lượng dầu Xưởng Sửa chữa nhận và sử dụng",
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    shortcut: "/icon.svg",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi">
      <body>
        <OpeningScreen name="Dầu Diesel – XSC" />
        {children}
      </body>
    </html>
  );
}
