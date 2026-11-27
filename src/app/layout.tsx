import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin", "latin-ext"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: { default: "Affica AI Film Studio", template: "%s · Affica AI Film Studio" },
  description: "Công cụ dựng phim AI nội bộ của Affica Global Technology",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* Áp trạng thái sidebar đã lưu trước khi vẽ để không bị nháy khi tải trang */}
        <script dangerouslySetInnerHTML={{ __html: "try{if(localStorage.getItem('afs-sb')==='1')document.documentElement.dataset.sb='collapsed'}catch(e){}" }} />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
