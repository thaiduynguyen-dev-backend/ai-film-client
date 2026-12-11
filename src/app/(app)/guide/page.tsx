"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, Camera, Download, Scissors, FlaskConical, MousePointerClick, Pencil, TriangleAlert, Waypoints } from "lucide-react";
import type { ReactNode } from "react";
import { Badge, Card, Page, PageHeader } from "@/components/ui";

type Step = { n: number; title: string; where: string; href: string; body: ReactNode; tip?: string };

const STEPS: Step[] = [
  {
    n: 1, title: "Tạo dự án và chọn tập", where: "Tất cả dự án", href: "/projects",
    body: <>Mỗi phim là một dự án, mỗi dự án có nhiều tập. Bấm <b>Tạo dự án</b>, đặt tên và chọn tỉ lệ khung hình (thường là 9:16). Menu bên trái và canvas luôn làm việc trong dự án và tập đang chọn.</>,
  },
  {
    n: 2, title: "Chạy skill dựng phim để ra file xlsx", where: "Ngoài tool (Claude)", href: "/prepare/script",
    body: <>Đưa kịch bản tập cho skill <b>dung-phim-seedance</b>. Skill viết sẵn danh sách tài sản, prompt ảnh, mô tả giọng và <b>prompt video 12 khối</b> cho từng clip, rồi lưu hết vào một file <b>.xlsx</b>. Tool đọc file này, không tự viết prompt. Mỗi phim chạy skill một lần để ra một file xlsx riêng, phim nào khác kịch bản thì chỉ khác nội dung file, không cần cấu hình hay API key thêm. Ở bước 3, chọn đúng skill đã tạo file ở ô <b>Skill dựng phim</b>; thêm skill mới bằng nút <b>Thêm skill (.skill)</b>.</>,
    tip: "File .md nhập được nhân vật, đạo cụ, bối cảnh, giọng và các cảnh, nhưng không có prompt hay shot của clip (muốn có thì nhập xlsx của skill).",
  },
  {
    n: 3, title: "Nhập kịch bản vào tool", where: "Chuẩn bị › Kịch bản", href: "/prepare/script",
    body: <>Bấm <b>Nhập xlsx</b> rồi chọn file. Tool kiểm bằng script Python của skill và hiện lỗi, cảnh báo nếu có. Hết lỗi thì bấm nút xác nhận để dựng tập: tool tạo sẵn các clip, tài sản và giọng của tập đó.</>,
    tip: "Nếu file do bản skill mới hơn tạo ra, tool báo lệch phiên bản. Chỉ khi chắc các lỗi đó là do lệch bản thì mới bấm “Vẫn tiếp tục dù có lỗi”.",
  },
  {
    n: 4, title: "Tải ảnh tài sản và audio giọng, rồi duyệt", where: "Chuẩn bị › Tài sản và giọng, hoặc ngay trên Canvas", href: "/prepare/assets",
    body: <>Mỗi nhân vật, địa điểm, đạo cụ, trang phục cần một ảnh. Dùng prompt ảnh của skill để tạo ảnh ở nơi khác, rồi tải lên. Ảnh vừa tải ở trạng thái <b>Chờ duyệt</b>; xem kỹ rồi bấm <b>Duyệt</b>. Giọng cần file audio <b>WAV hoặc MP3</b> (tối đa 15 MB).</>,
    tip: "Ảnh PNG/JPG/WEBP dưới 30 MB, mỗi cạnh 300 đến 6000 px, tỉ lệ rộng/cao từ 0,4 đến 2,5. Ảnh mặt người thật bị BytePlus chặn.",
  },
  {
    n: 5, title: "Soạn và kiểm clip trên Canvas", where: "Canvas", href: "/canvas",
    body: <>Mở một clip để xem mô tả shot, gõ hoặc dán <b>@Tên</b> để nối tài sản vào clip. Dưới bảng soạn có danh sách điều kiện: thiếu khối, thiếu ảnh, chưa duyệt, tên @ sai… Hết lỗi thì nút <b>Tạo clip</b> mới sáng.</>,
  },
  {
    n: 6, title: "Tạo bản thử rồi tạo clip thật", where: "Canvas", href: "/canvas",
    body: <>Bật <b>Chế độ thử</b> để tạo bản 480p rẻ, xem prompt có ổn không. Ổn thì bỏ chế độ thử và bấm <b>Tạo clip</b> để ra bản thật. Xem video ngay trên node hoặc ở bảng bên phải, rồi bấm <b>Xác nhận khung cuối</b>.</>,
    tip: "Mặc định là mô phỏng (video giả, không tốn tiền). Muốn gửi thật, bấm nhãn ở thanh đầu Canvas để bật “Gửi thật BytePlus”; mỗi lần gửi đều hỏi xác nhận kèm số tiền ước tính.",
  },
  {
    n: 7, title: "Xem lại từng clip", where: "Clip › Shots, Khung hình, Xác nhận cuối clip", href: "/clip/edit?view=shots",
    body: <>Trang Clip cho xem từng shot, lấy khung hình, và duyệt khung cuối của clip. Muốn chụp ảnh hoặc cắt ngắn video thì dùng trình xem trên Canvas (mục “Thao tác trên Canvas”). Clip nào lỗi thì sửa prompt rồi tạo lại, các bản cũ vẫn còn trong lịch sử.</>,
  },
  {
    n: 8, title: "Ghép và xuất cả tập", where: "Ghép và xuất", href: "/assemble",
    body: <>Khi đủ clip, trang Ghép và xuất cho xem lần lượt cả tập, chọn bản của từng clip rồi xuất ra một file video. Canvas cũng hiện nút tắt sang đây khi đã đủ clip.</>,
  },
  {
    n: 9, title: "Ghi Sổ chuẩn để viết tập sau", where: "Sổ chuẩn", href: "/notes/ledger",
    body: <>Video thật luôn thắng kịch bản: điều gì xảy ra trên màn hình thì ghi vào Sổ chuẩn (diễn biến, đạo cụ, vị trí…). Tab Yêu cầu kịch bản của file xlsx dùng sổ này để viết tập tiếp theo cho khớp.</>,
  },
];

const CANVAS_TIPS: { icon: ReactNode; title: string; body: ReactNode }[] = [
  { icon: <MousePointerClick size={16} />, title: "Chuột phải vào khoảng trống", body: <>Mở menu thêm node: <b>Văn bản</b>, <b>Hình ảnh</b>, <b>Video</b>, <b>Âm thanh</b>. Node Video là một clip tự do, bạn dán cả prompt vào được, không cần đủ 12 khối.</> },
  { icon: <Waypoints size={16} />, title: "@Tên là nối, bỏ @ là gỡ", body: <>Đường nối luôn khớp với các <b>@Tên</b> trong mô tả. Kéo dây từ tài sản vào clip thì tool thêm @Tên vào mô tả; xóa dây thì tool bỏ @. Gõ <b>@</b> để có danh sách gợi ý. Tên gõ không khớp tài sản nào sẽ khóa nút Tạo clip.</> },
  { icon: <Pencil size={16} />, title: "Đổi tên tài sản", body: <>Bấm đúp tên (hoặc bấm biểu tượng bút) trên node. Hữu ích khi ảnh chụp màn hình đặt tên khác tên trong kịch bản. Tên chỉ gồm chữ và số không dấu, và không trùng tên khác. Chỉ đổi trên canvas.</> },
  { icon: <Scissors size={16} />, title: "Cắt ngắn video", body: <>Mở clip đã có video, bấm <b>Chụp khung hình, cắt ngắn</b> (hoặc chuột phải vào node clip, chọn <b>Trình xem</b>). Kéo hai tay nắm cam trên dải khung hình để chọn đoạn giữ lại, rồi bấm <b>Xác nhận</b>. Video gốc không bị mất, cắt lại hoặc bấm <b>Bỏ cắt</b> bất cứ lúc nào. Ghép và xuất phát đúng đoạn đã cắt.</> },
  { icon: <Camera size={16} />, title: "Chụp khung hình từ video", body: <>Chuột phải vào node video đã có kết quả, chọn <b>Khung đầu</b>, <b>Khung cuối</b>, hoặc mở trình xem, dừng ở đâu rồi bấm <b>Chụp</b>. Ảnh chụp thành node ảnh tính là tài sản đã duyệt. Clip sau chỉ dùng khung cuối clip trước khi bạn nối nó vào, không tự nối.</> },
  { icon: <Download size={16} />, title: "Tải xuống", body: <>Rê chuột vào node để hiện nút tải: văn bản ra .txt, ảnh, video và audio ra file gốc.</> },
  { icon: <FlaskConical size={16} />, title: "Phím tắt", body: <><b>Esc</b> đóng bảng soạn và menu. <b>Delete</b> xóa node tự tạo hoặc đường nối đang chọn. Con lăn để phóng to thu nhỏ, kéo nền để di chuyển. Nút <b>Xếp lại bố cục</b> đưa mọi node về chỗ mặc định.</> },
];

const LIMITS: [string, string][] = [
  ["Một clip", "4 đến 15 giây, tối đa 5 shot, là một lần gọi API."],
  ["Prompt", "Tối đa 15.000 ký tự; BytePlus khuyến nghị dưới 1.000 từ. Tiếng Anh, đủ 12 khối với clip theo kịch bản."],
  ["Ảnh tham chiếu", "Số ảnh tối đa tùy model; vượt thì tool báo ở danh sách điều kiện."],
  ["Audio giọng", "WAV hoặc MP3, tối đa 15 MB."],
  ["Link video", "Link tải video từ BytePlus chỉ sống khoảng 24 giờ, nên video thật phải lưu về kho của mình."],
];

const FIXES: [string, string][] = [
  ["Nút Tạo clip bị khóa", "Đọc các dòng đỏ dưới bảng soạn: chúng nói rõ thiếu gì (ảnh, duyệt ảnh, khối prompt, @ sai). Di chuột lên nút cũng hiện lý do."],
  ["“@Tên không khớp tài sản nào”", "Tên trong prompt phải trùng đúng tên tài sản (phân biệt hoa thường). Gõ @ rồi chọn trong danh sách gợi ý để khỏi sai."],
  ["Đã gỡ một nhân vật nhưng clip vẫn nối", "Đường nối chỉ mất khi không còn @Tên đó ở bất kỳ chỗ nào trong mô tả. Bấm X trên chip tham chiếu để gỡ hết một lượt."],
  ["Nhập xlsx báo lỗi E", "Mở danh sách lỗi ở trang Kịch bản. Nếu chỉ do lệch phiên bản skill thì dùng “Vẫn tiếp tục dù có lỗi”; còn lại thì sửa trong skill rồi xuất lại file."],
  ["Không tải được ảnh hoặc audio", "Xem thông báo lỗi: thường do sai định dạng hoặc quá giới hạn. Nếu báo không kết nối được máy chủ thì báo người quản trị."],
];

export default function Guide() {
  return (
    <Page>
      <PageHeader
        eyebrow="Hướng dẫn"
        icon={BookOpen}
        title="Cách dùng tool dựng phim"
        desc="Từ kịch bản đến video cả tập, theo từng bước. Làm lần lượt từ trên xuống; mỗi bước có nút đưa bạn tới đúng chỗ."
      />

      <div className="mb-8 rounded-xl border border-warn/30 bg-warn/10 px-5 py-4 text-[13.5px] leading-relaxed text-fg">
        <div className="mb-1 flex items-center gap-2 font-semibold text-warn"><TriangleAlert size={16} /> Điều cần biết về chế độ mô phỏng và gửi thật</div>
        Mặc định <b>Tạo clip</b> chỉ chạy thử vài giây rồi ra video mẫu: <b>không gọi BytePlus, không tốn tiền</b>. Nhãn ở thanh đầu Canvas cho biết đang ở chế độ nào; bấm nhãn để bật <b>Gửi thật BytePlus</b> (cần máy chủ đã có khóa và R2, mọi ảnh và audio tham chiếu phải đã tải lên). Gửi thật <b>tốn tiền thật</b>, mỗi lần đều hỏi xác nhận kèm số tiền ước tính. Ghép và xuất vẫn ra file mẫu (FFmpeg chưa nối).
      </div>

      <h2 className="mb-3 text-[17px] font-semibold tracking-tight">Quy trình 9 bước</h2>
      <ol className="mb-10 space-y-3">
        {STEPS.map((s) => (
          <li key={s.n} className="surface flex gap-4 rounded-xl p-4 sm:p-5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,var(--accent-2),var(--accent))] text-[14px] font-bold text-accent-ink">{s.n}</span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-[15px] font-semibold">{s.title}</h3>
                <Badge tone="idle" dot={false}>{s.where}</Badge>
              </div>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{s.body}</p>
              {s.tip && <p className="mt-2 rounded-lg bg-surface-2 px-3 py-2 text-[12.5px] leading-relaxed text-muted"><b className="font-medium text-fg">Lưu ý: </b>{s.tip}</p>}
            </div>
            <Link href={s.href} className="hidden shrink-0 self-center rounded-lg border border-line-strong px-3 py-1.5 text-[12.5px] font-medium text-accent transition hover:bg-surface-2 sm:inline-flex sm:items-center sm:gap-1">
              Mở <ArrowRight size={13} />
            </Link>
          </li>
        ))}
      </ol>

      <h2 className="mb-3 text-[17px] font-semibold tracking-tight">Thao tác trên Canvas</h2>
      <div className="mb-10 grid gap-3 md:grid-cols-2">
        {CANVAS_TIPS.map((t) => (
          <div key={t.title} className="surface rounded-xl p-4">
            <div className="mb-1.5 flex items-center gap-2 text-[14px] font-semibold"><span className="grid h-7 w-7 place-items-center rounded-lg bg-accent/10 text-accent">{t.icon}</span>{t.title}</div>
            <p className="text-[13px] leading-relaxed text-muted">{t.body}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Giới hạn cần nhớ" pad>
          <dl className="space-y-3">
            {LIMITS.map(([k, v]) => (
              <div key={k} className="text-[13px] leading-relaxed"><dt className="font-semibold">{k}</dt><dd className="text-muted">{v}</dd></div>
            ))}
          </dl>
        </Card>
        <Card title="Gặp lỗi thì làm gì" pad>
          <dl className="space-y-3">
            {FIXES.map(([k, v]) => (
              <div key={k} className="text-[13px] leading-relaxed"><dt className="font-semibold">{k}</dt><dd className="text-muted">{v}</dd></div>
            ))}
          </dl>
        </Card>
      </div>
    </Page>
  );
}
