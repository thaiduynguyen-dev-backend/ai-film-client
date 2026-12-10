import type { Chat, ChatMessage, Premise } from "./chats";

/**
 * Kịch bản hỏi đáp MẪU cho khâu Kịch bản: các câu hỏi khởi động của skill (số tập, chế độ, thị trường), rồi ba hướng premise.
 * Chỉ để dựng và thử giao diện. Khi nối Agent thật thì bỏ file này, lời Agent đến từ server.
 */
type Reply = Omit<ChatMessage, "id" | "at">;

export const OPENING: Reply = {
  role: "agent",
  text: "Mình nhận ý tưởng rồi. Trước khi viết, mình hỏi vài câu ngắn để định hướng. Phim này dự kiến bao nhiêu tập?",
  chips: ["1 tập (thử)", "5 tập", "10 tập", "20 tập trở lên"],
};

const PREMISES: Premise[] = [
  { title: "Chiếc ví và lời thề", hook: "Ông lão nhận lại ví, nhưng thứ ông giấu trong đó mới là điều khiến cô bé bị cả gia tộc truy tìm." },
  { title: "Người nhặt được sự thật", hook: "Hành động tử tế đầu tiên của cô vô tình lật lại một vụ thừa kế bị chôn từ hai mươi năm trước." },
  { title: "Món nợ ở tiệm bánh", hook: "Cô bán bánh trả ví cho người lạ, người lạ hóa ra là chủ nợ của chính gia đình cô, và ông biết điều cô chưa biết." },
];

/** Trả về các tin Agent kế tiếp và bước mới, dựa vào bước hiện tại của cuộc chat. */
export function nextReply(chat: Chat, userText: string): { messages: Reply[]; step: number; scriptWaiting?: boolean } {
  const t = userText.trim();
  switch (chat.step) {
    case 0:
      return { step: 1, messages: [{ role: "agent", text: `Ghi nhận: ${t}. Câu tiếp: phim này là phim dài nhiều tập mở, hay mini-series kết đóng ngay trong số tập đó?`, chips: ["Phim dài, còn mở", "Mini-series, kết đóng"] }] };
    case 1:
      return { step: 2, messages: [{ role: "agent", text: "Rồi. Phim hướng tới thị trường nào, để mình chọn cách nói và bối cảnh cho hợp?", chips: ["Mỹ (tiếng Anh Mỹ)", "Việt Nam", "Chưa chắc, mình tự đề xuất"] }] };
    case 2:
      return {
        step: 3, scriptWaiting: true,
        messages: [{ role: "agent", text: "Đủ thông tin rồi. Mình đề xuất ba hướng premise. Chọn một hướng, hoặc bảo mình sửa. Chốt xong mình mới dựng bản đồ tập.", premises: PREMISES }],
      };
    case 3:
      return { step: 4, scriptWaiting: true, messages: [{ role: "agent", text: `Đã chốt hướng: ${t}. Bước tiếp là chia khối và dựng bản đồ tập. Bạn bấm Duyệt ở khâu Kịch bản bên phải khi sẵn sàng, hoặc nhắn thêm yêu cầu cho mình.` }] };
    default:
      return { step: chat.step, messages: [{ role: "agent", text: "Đây là bản giao diện mẫu nên mình chưa trả lời thêm được. Khi Agent được nối thật, chỗ này là câu trả lời của model." }] };
  }
}
