// Template được dựng lại mỗi lần chuyển trang nên animation vào trang chạy lại đúng lúc.
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-in h-full">{children}</div>;
}
