/* =====================================================================
   GIẢI THÍCH NGẮN CHO TỪNG PHẦN (hiện khi rê chuột hoặc bấm vào dấu "!").
   Viết bằng lời thường, ngắn, đúng với cách tool đang chạy.
   Mỗi mục: tiêu đề, vài đoạn (body), ví dụ (tùy chọn).
   ===================================================================== */

export type HelpItem = { title: string; body: readonly string[]; example?: string };

export const HELP = {
  /* ----- Menu trái ----- */
  "nav.projects": {
    title: "Tất cả dự án",
    body: ["Danh sách mọi phim của công ty. Bấm vào một phim để mở và làm việc trong phim đó."],
  },
  "nav.overview": {
    title: "Tổng quan",
    body: ["Tình hình phim và tập đang chọn: bước nào xong, bước nào còn chờ, việc cần làm hôm nay và chi phí."],
  },
  "nav.prepare": {
    title: "Chuẩn bị",
    body: [
      "Việc làm trước khi tạo video: nhập kịch bản, duyệt ảnh nhân vật, địa điểm, đạo cụ và chuẩn bị giọng tham chiếu.",
      "Ảnh chưa duyệt hết thì chưa được chạy video.",
    ],
  },
  "nav.guide": {
    title: "Hướng dẫn",
    body: ["Quy trình dùng tool từ kịch bản đến video cả tập, cách làm việc trên Canvas, giới hạn cần nhớ và cách xử lý lỗi thường gặp."],
  },
  "nav.canvas": {
    title: "Canvas",
    body: [
      "Bản đồ của cả tập: bên trái là ảnh nhân vật, bối cảnh, đạo cụ và giọng; bên phải là các clip. Đường nối cho biết clip dùng tài sản nào.",
      "Kịch bản nhập xong là tool tự dựng sẵn node clip và nối tài sản theo tên. Mở một clip để soạn mô tả shot: gõ @Tên là tự nối thêm tham chiếu đúng tên tài sản.",
      "Đường liền xanh là ảnh đã duyệt, nét đứt là ảnh chưa duyệt hoặc chưa có. Đường nối luôn khớp với @Tên trong mô tả: bỏ @ là gỡ. Chuột phải vào khoảng trống để thêm node văn bản, ảnh, video, âm thanh. Clip chỉ tạo được khi mọi ảnh đã duyệt và prompt đủ 12 khối.",
    ],
  },
  "nav.clip": {
    title: "Clip",
    body: [
      "Nơi làm việc chính. Một clip là một lần gọi API, dài 4–15 giây, gồm tối đa 5 shot.",
      "Ở đây bạn soạn prompt, gửi, xem khung hình và duyệt khung cuối.",
    ],
    example: "Tập T1 dài khoảng 60 giây gồm 5 clip: T1C01, T1C02…",
  },
  "nav.continuity": {
    title: "Ghép thử",
    body: [
      "Lắp các clip đã chạy xong lại với nhau và phát liền một mạch để xem chỗ nối: nhân vật có nhảy vị trí, đồ vật có biến mất, ánh sáng có lệch không. Chạy ngay trong trình duyệt, không gọi máy chủ và không tốn tiền.",
      "Chọn clip nào vào bản ghép, tua cả bản ghép bằng một thanh, và xem từng mối nối (khung cuối clip trước cạnh khung đầu clip sau). Đánh dấu Ổn hoặc Lệch; mối nối Lệch có nút đi sửa và tạo lại clip sau.",
      "Khác trang Ghép và xuất: trang đó ghép thật thành file mp4 khi mọi clip đã xác nhận. Ghép thử không cần xác nhận khung cuối và chỉ để quyết định có phải tạo lại clip nào không.",
    ],
  },
  "nav.assemble": {
    title: "Ghép và xuất",
    body: ["Ghép các clip đã xong thành video cả tập (khoảng 50–70 giây) rồi xuất ra file."],
  },
  "nav.queue": {
    title: "Hàng đợi API",
    body: [
      "Theo dõi mọi lần gửi lên BytePlus: đang chờ, đang chạy, xong hay lỗi, tốn bao nhiêu token và tiền.",
      "BytePlus chỉ giữ video 24 giờ nên tool tải về storage riêng ngay khi xong.",
    ],
  },
  "nav.notes": {
    title: "Sổ chuẩn",
    body: [
      "Ghi lại sự thật từ video thật: nhân vật đứng đâu, tay cầm gì.",
      "Nếu video khác kịch bản thì video thắng, kịch bản sửa theo. Từ đó viết yêu cầu cho tập sau.",
    ],
  },

  /* ----- Tab trong Clip ----- */
  "tab.compose": {
    title: "Soạn",
    body: ["Soạn và gửi một clip: mô tả các shot, gọi ảnh tham chiếu bằng @, chọn model và độ phân giải, xem giá rồi bấm Tạo clip."],
  },
  "tab.shots": {
    title: "Shots",
    body: ["Danh sách shot của clip: cỡ cảnh, góc máy, hành động, thoại, vị trí nhân vật ở cuối shot, khung đầu và khung cuối."],
  },
  "tab.prompt": {
    title: "Prompt",
    body: ["Prompt đầy đủ của clip gồm 12 khối, tiếng Anh, tối đa 15.000 ký tự. Sửa từng khối và xem kết quả bộ kiểm."],
  },
  "tab.frames": {
    title: "Khung hình",
    body: [
      "Cắt khung cuối của từng shot từ video, tạo thêm góc phụ, rồi chọn những khung làm ảnh tham chiếu cho clip kế.",
      "Khung đã chọn nằm trong gói tham chiếu, có giới hạn số ảnh theo model.",
    ],
  },
  "tab.versions": {
    title: "Phiên bản",
    body: ["Mọi bản prompt đã lưu của clip. Mỗi lần gửi API gắn với đúng một bản. So sánh khác biệt, xem prompt từng shot, quay lại bản cũ."],
  },
  "tab.confirm": {
    title: "Xác nhận cuối clip",
    body: [
      "Người duyệt xem video và xác nhận “Khung cuối thật”.",
      "Chưa xác nhận thì clip kế bị khóa, vì model có thể làm khác prompt và sai lệch sẽ lan sang các clip sau.",
    ],
  },

  /* ----- Tab trong Chuẩn bị và Sổ chuẩn ----- */
  "tab.script": { title: "Kịch bản", body: ["Nhập kịch bản của tập và chia thành clip, shot. Chỗ nào chưa rõ thì ghi vào mục cần xác nhận, không tự bịa."] },
  "tab.assets": { title: "Tài sản và giọng", body: ["Ảnh nhân vật, địa điểm, đạo cụ cần người duyệt, và audio giọng tham chiếu. Ảnh nhân vật nên do model BytePlus tạo hoặc là asset:// đã cấp phép, tránh mặt người thật."] },
  "tab.images": {
    title: "Tạo ảnh bằng Seedream",
    body: [
      "Chọn một tài sản, sửa prompt ảnh nếu cần, tạo 1 đến 4 ảnh bằng Seedream 5.0 lite của BytePlus (khoảng $0,035 mỗi ảnh), rồi chọn ảnh ưng ý làm ảnh của tài sản.",
      "Ảnh mặt người do Seedream 5.0 tạo (cùng tài khoản, trong 30 ngày) được Seedance tin cậy, nên ít bị chặn “mặt người thật” hơn ảnh tải lên. Ảnh lỗi hoặc bị chặn không tính phí.",
      "Ảnh chưa chọn được giữ lại ở mục Ứng viên để chọn sau. Ảnh chọn xong ở trạng thái Chờ duyệt, duyệt ở trang Tài sản và giọng.",
    ],
  },
  "tab.info": { title: "Thông tin cố định", body: ["Quy ước dùng chung cả tập: nhân vật, trang phục, phòng, đồ vật, để các clip không lệch nhau."] },
  "tab.ledger": { title: "Sổ chuẩn và tập sau", body: ["Sự thật rút ra từ video thật và yêu cầu viết tập sau. Video thắng kịch bản."] },
  "tab.log": { title: "Nhật ký", body: ["Mỗi lần chạy một dòng: kết quả, lỗi, cách sửa. Dùng để bàn giao giữa các ca và cập nhật độ tin cậy của quy tắc."] },
  "page.episode": { title: "Tiến trình tập", body: ["Các bước từ nhập kịch bản đến ghép phim. Bước nào xong, bước nào đang chờ, bước nào còn khóa."] },

  /* ----- Khung soạn clip ----- */
  "c.lastFrame": {
    title: "Khung cuối làm bối cảnh",
    body: [
      "Lấy khung cuối của clip trước làm ảnh tham chiếu cho clip này, để model biết ai đứng đâu, nền ra sao rồi tiếp từ đó. Ảnh nhân vật riêng lẻ không cho biết vị trí, nên các shot trung và rộng hay bị lệch.",
      "Seedance 2.0 và 2.5 không nhận ảnh có mặt người thật tải lên. Ngoại lệ: ảnh do chính model BytePlus tạo ra trong tài khoản (ảnh Seedream 5.0, video Seedance, khung cuối của video Seedance), còn nguyên bản và trong vòng 30 ngày, được tin cậy.",
      "Vì vậy tool dùng khung cuối gốc mà BytePlus trả về lúc clip xong (return_last_frame), sao chép nguyên byte. Nếu chụp lại một khung từ video đã nén (nút Chụp khung hình) thì ảnh bị mã hóa lại, không còn là bản gốc, và bị chặn “mặt người thật”.",
      "Khung đầu hoặc khung chụp theo giây không có bản gốc từ BytePlus nên vẫn là ảnh chụp lại, có thể bị chặn nếu có mặt người.",
    ],
  },
  "c.shots": {
    title: "Shot trong clip",
    body: [
      "Shot là một cú cắt trong clip, không phải một lần gọi API riêng. Mỗi clip tối đa 5 shot, số bên cạnh là số shot hiện có.",
      "Mỗi thẻ gồm: tên shot và cỡ cảnh, khoảng giây của shot trong video, và trạng thái khung cuối (xanh là đã duyệt, xám là chưa có).",
    ],
    example: "S2 · Close-up, 2.2–5.2s: cận cảnh, chiếm từ giây 2,2 đến giây 5,2 của clip.",
  },
  "c.describe": {
    title: "Mô tả các shot",
    body: [
      "Đây là khối Event Script của prompt, viết tiếng Anh, mỗi dòng một shot kèm mốc giây.",
      "Gõ @ để gọi ảnh nhân vật, địa điểm, khung cuối clip trước hoặc giọng tham chiếu.",
    ],
  },
  "c.model": {
    title: "Model",
    body: [
      "Seedance 2.5 chất lượng cao nhất và giá cao nhất. Flash rẻ hơn, chỉ có 480p và 720p. 2.0 là bản cũ, tối đa 15 giây mỗi clip.",
      "Giá tính theo số token, mỗi model một mức giá.",
    ],
  },
  "c.omni": {
    title: "Chế độ đầu vào",
    body: [
      "Omni reference (mặc định của dự án): đính kèm nhiều ảnh (nhân vật, đạo cụ, địa điểm, khung cuối clip trước) và audio làm tham chiếu.",
      "Khung đầu, Khung đầu và cuối, Chỉ có chữ là các chế độ khác của API. Chúng loại trừ nhau và không dùng chung audio tham chiếu. Chế độ khung chỉ lấy một hoặc hai ảnh đầu tiên theo thứ tự đính kèm.",
    ],
  },
  "c.duration": { title: "Thời lượng", body: ["Độ dài video gửi lên, tính bằng giây. Mặc định lấy theo clip trong kịch bản. Mỗi model chỉ nhận một khoảng (2.0: 4–15 giây, 2.5: 4–30 giây). Chọn Tự động thì model tự quyết định độ dài.", "Tiền tính theo số giây. Prompt Event Script có mốc giây cố định, nên đổi độ dài khác kịch bản có thể làm lệch các cú cắt."] },
  "c.ratio": { title: "Tỉ lệ khung", body: ["Mặc định lấy theo dự án, đổi được cho từng lần gửi. Tự động (adaptive) để model theo tỉ lệ của ảnh khung đầu; chế độ khung đầu của Seedance 2.5 chỉ nhận Tự động."] },
  "c.format": { title: "Định dạng video", body: ["MP4 dùng chung. MOV chỉ có ở Seedance 2.5, tiện cho dựng và nối dài (H.264, âm thanh PCM)."] },
  "c.resolution": { title: "Độ phân giải", body: ["480p rẻ nhất, 1080p đắt nhất. Giá tính theo số pixel và số giây nên đổi độ phân giải là đổi giá. Mỗi model hỗ trợ một số mức."] },
  "c.draft": {
    title: "Bản thử (draft)",
    body: [
      "Chạy bản thử 480p để xem ý tưởng. Chỉ có ở Seedance 2.5 (Flash và 2.0 không có). Bản thử không rẻ hơn clip 480p thường: tính tiền như một clip 480p.",
      "Lợi ích nằm ở bước sau: ưng bản thử thì bấm “Render bản cuối 1080p” ở phần Kết quả. Bản cuối render từ chính bản thử đó, giữ nguyên prompt, ảnh, audio, độ dài, tỉ lệ, nên không bị ra clip khác như khi chạy lại từ đầu.",
      "Bản cuối chỉ có 1080p và tính tiền riêng theo giá 1080p. Bản thử dùng được để render bản cuối trong 14 ngày.",
    ],
  },
  "c.draftFinal": {
    title: "Render bản cuối từ bản thử",
    body: [
      "Gửi lên BytePlus mã của bản thử (draft_task) thay vì prompt. BytePlus tự lấy lại prompt, ảnh, audio, độ dài, tỉ lệ, âm thanh của bản thử, chỉ đổi độ phân giải lên 1080p.",
      "Mỗi bản thử render bản cuối được một lần trong tool này. Muốn đổi prompt thì tạo bản thử mới. Quá 14 ngày thì mã hết hạn.",
      "Tool chưa gọi thử thật bước này, nên lần đầu hãy theo dõi kết quả và hóa đơn.",
    ],
  },
  "c.audio": { title: "Âm thanh", body: ["Bật thì model tự sinh tiếng động và thoại. Thoại nên đặt trong dấu nháy kép."] },
  "c.cost": {
    title: "Chi phí ước tính",
    body: [
      "Tiền = số token × giá mỗi triệu token. Token = số giây × rộng × cao × 24 ÷ 1024.",
      "Con số thật lấy từ token mà API trả về sau khi chạy xong. Video bị kiểm duyệt chặn không bị tính tiền.",
    ],
  },
  "c.fullPrompt": {
    title: "Prompt đầy đủ và request",
    body: [
      "Xem prompt đủ 12 khối, số từ, số ký tự và nội dung request sẽ gửi BytePlus.",
      "BytePlus khuyến nghị tối đa khoảng 1.000 từ tiếng Anh. Tool giới hạn thêm 15.000 ký tự.",
    ],
  },

  /* ----- Hàng đợi API ----- */
  "q.running": { title: "Đang chạy", body: ["Số tác vụ đang chạy trên BytePlus. Gói cá nhân tối đa 3 cùng lúc, doanh nghiệp 10. Quá mức thì xếp hàng."] },
  "q.queued": { title: "Chờ chạy", body: ["Tác vụ đã gửi, đang xếp hàng. Chỉ hủy được khi còn ở trạng thái này."] },
  "q.succeeded": { title: "Thành công", body: ["Video đã xong và đã tải về storage riêng. BytePlus chỉ giữ link 24 giờ."] },
  "q.spend": { title: "Chi phí hôm nay", body: ["Tổng tiền các tác vụ hôm nay, tính từ token thật. Tác vụ bị kiểm duyệt chặn không tính tiền. Không phải số dư tài khoản."] },
  "q.tasks": { title: "Tác vụ", body: ["Mỗi dòng là một lần gửi API của một phiên bản clip. Cột token và chi phí là số ước tính khi chưa xong, số thật khi đã thành công.", "Mã lỗi hiện kèm cách xử lý."] },
  "q.connection": { title: "Kết nối", body: ["Khóa API chỉ nằm ở máy chủ, không xuống trình duyệt. Kết quả về bằng callback, có polling dự phòng mỗi 10 giây."] },
  "q.total": { title: "Tổng đã tiêu", body: ["Tổng tiền các lần gọi đã xong, tính từ token thật mà API trả về.", "Không phải số dư tài khoản. BytePlus không có API xem số dư, hãy xem số dư trong console BytePlus."] },
  "q.limits": { title: "Giới hạn theo model", body: ["Số ảnh tham chiếu, thời lượng và độ phân giải mỗi model nhận, theo tài liệu BytePlus. Tool kiểm trước khi gửi."] },

  /* ----- Các khối khác ----- */
  "card.timeline": { title: "Timeline", body: ["Thanh dựng cả tập: các clip nối nhau, độ rộng theo thời lượng. Cắt cứng, không chuyển cảnh, khi cùng một cảnh."] },
  "card.clipVersions": { title: "Phiên bản từng clip", body: ["Mỗi clip dùng phiên bản đã chạy thành công nào để ghép. Có thể chọn phiên bản khác."] },
  "card.export": { title: "Thông số xuất", body: ["Độ phân giải, tỉ lệ và định dạng file khi xuất cả tập."] },
  "card.frameTools": { title: "Công cụ khung", body: ["Cắt khung ở giây bất kỳ của shot, tạo góc phụ, duyệt khung, rồi thêm vào gói tham chiếu của clip kế."] },
  "card.capability": { title: "Giới hạn theo model", body: ["Số ảnh, thời lượng, độ phân giải mỗi model nhận. Tool áp các giới hạn này trước khi gửi."] },
  "card.gates": { title: "Quy tắc cổng", body: ["Mỗi bước phải đủ điều kiện thì bước sau mới mở. Ví dụ ảnh duyệt hết mới được chạy video, khung cuối clip trước được xác nhận mới chạy clip sau."] },
  "card.cost": { title: "Chi phí", body: ["Tổng tiền API của tập, tính từ token thật. Video bị kiểm duyệt chặn không tính tiền."] },
  "card.todos": { title: "Việc cần làm", body: ["Những việc đang chờ người xử lý: duyệt ảnh, xác nhận khung cuối, clip bị chặn kiểm duyệt."] },
  "card.inbox": { title: "Cần bạn xử lý", body: ["Gộp từ mọi dự án những việc cần một người quyết định. Bấm vào dòng để đi tới đúng chỗ."] },
} as const satisfies Record<string, HelpItem>;

export type HelpKey = keyof typeof HELP;
