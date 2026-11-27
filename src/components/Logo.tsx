import Image from "next/image";

/**
 * Logo Affica thật (từ logo.svg của công ty).
 * - Mặc định: bản cam, dùng trên nền trắng / nền tối.
 * - light: bản trắng, dùng trên nền cam.
 * Đã cắt viewBox sát nội dung: 196×50.1.
 */
export default function Logo({ light = false, size = "md" }: { light?: boolean; size?: "xs" | "sm" | "md" | "lg" }) {
  const h = { xs: 28, sm: 28, md: 34, lg: 44 }[size];
  return (
    <Image
      src={light ? "/logo-white.svg" : "/logo.svg"}
      alt="Affica Global Technology"
      width={Math.round((196 / 50.1) * h)}
      height={h}
      unoptimized
      priority
      style={{ height: h, width: "auto", alignSelf: "flex-start" }}
    />
  );
}
