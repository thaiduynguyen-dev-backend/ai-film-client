/** Nền động cho các trang toàn cục: vài quầng sáng xanh trôi chậm cùng lưới chấm mờ. Chỉ dùng transform nên nhẹ, và tắt khi người dùng chọn giảm chuyển động. */
export default function Aurora() {
  return (
    <div aria-hidden className="aurora pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <span className="aurora-blob aurora-a" />
      <span className="aurora-blob aurora-b" />
      <span className="aurora-blob aurora-c" />
      <span className="aurora-grid" />
    </div>
  );
}
