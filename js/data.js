// ============================================================================
// CỜ TỶ PHÚ 34 TỈNH VIỆT NAM - DỮ LIỆU BÀN CỜ 44 Ô & 32 THẺ BÀI
// ============================================================================

export const GAME_CONFIG = {
  STARTING_MONEY: 2500,
  GO_SALARY: 200,
  BAIL_COST: 100,
  MAX_JAIL_TURNS: 3,
  MAX_HOUSES_BANK: 32,
  MAX_HOTELS_BANK: 12,
  AUCTION_START_BID: 10,
  AUCTION_BID_STEP: 10,
  AUCTION_TIMER_MS: 10000,
  STEP_ANIMATION_MS: 220,
  HEARTBEAT_INTERVAL_MS: 2000,
  HOST_TIMEOUT_MS: 4500,
  BOARD_SIZE: 44,
  JAIL_TILE: 11,
  GO_TO_JAIL_TILE: 33,
  FREE_PARKING_TILE: 22,
};

export const PHASES = {
  WAITING_LOBBY: 'WAITING_LOBBY',
  PRE_ROLL: 'PRE_ROLL',
  MOVING_ANIMATION: 'MOVING_ANIMATION',
  BUY_OR_PASS: 'BUY_OR_PASS',
  AUCTION_ACTIVE: 'AUCTION_ACTIVE',
  CARD_RESOLUTION: 'CARD_RESOLUTION',
  DEBT_RESOLUTION: 'DEBT_RESOLUTION',
  TRADE_NEGOTIATION: 'TRADE_NEGOTIATION',
  POST_ROLL_IDLE: 'POST_ROLL_IDLE',
  GAME_OVER: 'GAME_OVER',
};

export const TOKEN_OPTIONS = [
  { id: 'red', name: 'Lữ Khách Nón Lá', color: '#e11d48', icon: '★', image: './assets/tokens/token_red.png' },
  { id: 'blue', name: 'Xích Lô Cổ', color: '#2563eb', icon: '⚓', image: './assets/tokens/token_blue.png' },
  { id: 'emerald', name: 'Chú Trâu Chibi', color: '#059669', icon: '❖', image: './assets/tokens/token_green.png' },
  { id: 'amber', name: 'Thuyền Trái Cây', color: '#eab308', icon: '♛', image: './assets/tokens/token_yellow.png' },
  { id: 'purple', name: 'Rồng Vàng Chibi', color: '#7c3aed', icon: '✦', image: './assets/tokens/token_purple.png' },
  { id: 'pink', name: 'Hoa Sen Hội An', color: '#ec4899', icon: '✿', image: './assets/tokens/token_pink.png' },
];

export const GROUPS = {
  tay_bac: { id: 'tay_bac', name: 'Tây Bắc', color: '#8e44ad', tiles: [1, 3, 4] },
  dong_bac: { id: 'dong_bac', name: 'Đông Bắc', color: '#16a085', tiles: [6, 7, 9, 10] },
  trung_du: { id: 'trung_du', name: 'Trung du Bắc Bộ', color: '#27ae60', tiles: [12, 13, 14, 15] },
  nam_dbsh: { id: 'nam_dbsh', name: 'Nam ĐB Sông Hồng', color: '#2980b9', tiles: [17, 18, 19] },
  bac_trung_bo: { id: 'bac_trung_bo', name: 'Bắc Trung Bộ', color: '#f39c12', tiles: [20, 21, 23, 24] },
  trung_trung_bo: { id: 'trung_trung_bo', name: 'Trung Trung Bộ', color: '#d35400', tiles: [26, 27, 28] },
  tay_nguyen: { id: 'tay_nguyen', name: 'Tây Nguyên & Nam TB', color: '#e67e22', tiles: [29, 30, 31, 32] },
  tnb_bien_dao: { id: 'tnb_bien_dao', name: 'Tây Nam Bộ - Biên & Đảo', color: '#1abc9c', tiles: [34, 35, 36] },
  tnb_song_tien: { id: 'tnb_song_tien', name: 'Tây Nam Bộ - Sông Tiền & Hậu', color: '#3498db', tiles: [37, 38] },
  dnb_thu_do: { id: 'dnb_thu_do', name: 'Đông Nam Bộ & Thủ đô', color: '#c0392b', tiles: [40, 41, 42, 43] },
};

// 44 ô bàn cờ (0..43)
export const TILES = [
  { id: 0, type: 'go', name: 'XUẤT PHÁT', shortName: 'XUẤT PHÁT', desc: 'Nhận +200 tỷ VNĐ khi đi qua hoặc dừng lại.' },
  {
    id: 1, type: 'province', group: 'tay_bac', name: 'Lai Châu', shortName: 'Lai Châu',
    price: 60, houseCost: 50, rent: [4, 20, 60, 180, 320, 450],
    landmark: 'Đèo Ô Quy Hồ & Cao nguyên Sìn Hồ', specialty: 'Lợn cắp nách, Xôi tím'
  },
  { id: 2, type: 'chest', name: 'Khí Vận', shortName: 'Khí Vận', desc: 'Rút 1 thẻ Khí Vận.' },
  {
    id: 3, type: 'province', group: 'tay_bac', name: 'Điện Biên', shortName: 'Điện Biên',
    price: 60, houseCost: 50, rent: [4, 20, 60, 180, 320, 450],
    landmark: 'Đồi A1 & Hầm Đờ Cát', specialty: 'Gạo tám Điện Biên, Thịt trâu gác bếp'
  },
  {
    id: 4, type: 'province', group: 'tay_bac', name: 'Sơn La', shortName: 'Sơn La',
    price: 80, houseCost: 50, rent: [6, 30, 90, 270, 400, 550],
    landmark: 'Cao nguyên Mộc Châu & Thủy điện Sơn La', specialty: 'Bê chao, Mận hậu Mộc Châu'
  },
  { id: 5, type: 'tax', name: 'Thuế Tài Nguyên', shortName: 'Thuế TN', amount: 150, desc: 'Nộp 150 tỷ VNĐ Thuế Tài Nguyên cho Ngân sách.' },
  {
    id: 6, type: 'province', group: 'dong_bac', name: 'Cao Bằng', shortName: 'Cao Bằng',
    price: 100, houseCost: 50, rent: [8, 40, 100, 300, 450, 600],
    landmark: 'Thác Bản Giốc & Hang Pác Bó', specialty: 'Bánh cuốn Cao Bằng, Hạt dẻ Trùng Khánh'
  },
  {
    id: 7, type: 'province', group: 'dong_bac', name: 'Lạng Sơn', shortName: 'Lạng Sơn',
    price: 100, houseCost: 50, rent: [8, 40, 100, 300, 450, 600],
    landmark: 'Đỉnh Mẫu Sơn & Động Tam Thanh', specialty: 'Vịt quay Lạng Sơn, Phở chua'
  },
  { id: 8, type: 'chance', name: 'Cơ Hội', shortName: 'Cơ Hội', desc: 'Rút 1 thẻ Cơ Hội.' },
  {
    id: 9, type: 'province', group: 'dong_bac', name: 'Tuyên Quang', shortName: 'Tuyên Quang',
    price: 110, houseCost: 60, rent: [9, 45, 110, 330, 490, 650],
    landmark: 'Khu di tích Tân Trào & Hồ Na Hang', specialty: 'Cam sành Hàm Yên, Bánh gai Chiêm Hóa'
  },
  {
    id: 10, type: 'province', group: 'dong_bac', name: 'Lào Cai', shortName: 'Lào Cai',
    price: 120, houseCost: 60, rent: [10, 50, 130, 360, 520, 700],
    landmark: 'Đỉnh Fansipan & Thị xã Sa Pa', specialty: 'Thắng cố, Cá hồi Sa Pa'
  },
  { id: 11, type: 'jail', name: 'TẠM GIAM / THĂM TÙ', shortName: 'TẠM GIAM', desc: 'Đi ngang là Thăm tù. Bị giam tối đa 3 lượt.' },
  {
    id: 12, type: 'province', group: 'trung_du', name: 'Thái Nguyên', shortName: 'Thái Nguyên',
    price: 140, houseCost: 100, rent: [12, 60, 160, 450, 650, 820],
    landmark: 'Hồ Núi Cốc & Đồi chè Tân Cương', specialty: 'Trà Tân Cương, Bánh chưng Bờ Đậu'
  },
  {
    id: 13, type: 'province', group: 'trung_du', name: 'Phú Thọ', shortName: 'Phú Thọ',
    price: 140, houseCost: 100, rent: [12, 60, 160, 450, 650, 820],
    landmark: 'Đền Hùng & Đồi chè Long Cốc', specialty: 'Thịt chua Thanh Sơn, Bưởi Đoan Hùng'
  },
  {
    id: 14, type: 'province', group: 'trung_du', name: 'Bắc Ninh', shortName: 'Bắc Ninh',
    price: 150, houseCost: 100, rent: [14, 70, 180, 480, 700, 880],
    landmark: 'Chùa Dâu & Làng tranh Đông Hồ', specialty: 'Bánh phu thê Đình Bảng, Nem Bùi'
  },
  {
    id: 15, type: 'province', group: 'trung_du', name: 'Quảng Ninh', shortName: 'Quảng Ninh',
    price: 160, houseCost: 100, rent: [16, 80, 200, 520, 750, 950],
    landmark: 'Vịnh Hạ Long & Yên Tử', specialty: 'Chả mực Hạ Long, Sá sùng Vân Đồn'
  },
  { id: 16, type: 'chest', name: 'Khí Vận', shortName: 'Khí Vận', desc: 'Rút 1 thẻ Khí Vận.' },
  {
    id: 17, type: 'province', group: 'nam_dbsh', name: 'Hưng Yên', shortName: 'Hưng Yên',
    price: 180, houseCost: 100, rent: [18, 90, 220, 560, 800, 1000],
    landmark: 'Phố Hiến cổ kính & Chùa Nôm', specialty: 'Nhãn lồng Hưng Yên, Gà Đông Tảo'
  },
  {
    id: 18, type: 'province', group: 'nam_dbsh', name: 'Ninh Bình', shortName: 'Ninh Bình',
    price: 180, houseCost: 100, rent: [18, 90, 220, 560, 800, 1000],
    landmark: 'Quần thể Tràng An & Tam Cốc', specialty: 'Cơm cháy Ninh Bình, Thịt dê núi'
  },
  {
    id: 19, type: 'province', group: 'nam_dbsh', name: 'Hải Phòng', shortName: 'Hải Phòng',
    price: 200, houseCost: 120, rent: [20, 100, 250, 620, 860, 1100],
    landmark: 'Đảo Cát Bà & Nhà hát lớn Hải Phòng', specialty: 'Bánh đa cua, Nem cua bể'
  },
  {
    id: 20, type: 'province', group: 'bac_trung_bo', name: 'Thanh Hóa', shortName: 'Thanh Hóa',
    price: 220, houseCost: 150, rent: [22, 110, 300, 700, 920, 1150],
    landmark: 'Thành nhà Hồ & Biển Sầm Sơn', specialty: 'Nem chua Thanh Hóa, Chả tôm'
  },
  {
    id: 21, type: 'province', group: 'bac_trung_bo', name: 'Nghệ An', shortName: 'Nghệ An',
    price: 220, houseCost: 150, rent: [22, 110, 300, 700, 920, 1150],
    landmark: 'Làng Sen Kim Liên & Biển Cửa Lò', specialty: 'Cháo lươn Vinh, Nhút Thanh Chương'
  },
  { id: 22, type: 'free_parking', name: 'TRẠM DỪNG CHÂN XUYÊN VIỆT', shortName: 'TRẠM DỪNG', desc: 'Ô an toàn miễn phí. Nghỉ ngơi ngắm cảnh xuyên Việt.' },
  {
    id: 23, type: 'province', group: 'bac_trung_bo', name: 'Hà Tĩnh', shortName: 'Hà Tĩnh',
    price: 230, houseCost: 150, rent: [24, 120, 320, 740, 960, 1200],
    landmark: 'Chùa Hương Tích & Ngã ba Đồng Lộc', specialty: 'Kẹo cu đơ, Bưởi Phúc Trạch'
  },
  {
    id: 24, type: 'province', group: 'bac_trung_bo', name: 'Quảng Trị', shortName: 'Quảng Trị',
    price: 240, houseCost: 150, rent: [26, 130, 350, 780, 1000, 1250],
    landmark: 'Thành cổ Quảng Trị & Cầu Hiền Lương', specialty: 'Cháo vạt giường, Thịt trâu lá trơng'
  },
  { id: 25, type: 'chance', name: 'Cơ Hội', shortName: 'Cơ Hội', desc: 'Rút 1 thẻ Cơ Hội.' },
  {
    id: 26, type: 'province', group: 'trung_trung_bo', name: 'Thừa Thiên Huế', shortName: 'Huế',
    price: 260, houseCost: 150, rent: [28, 140, 380, 820, 1050, 1300],
    landmark: 'Kinh thành Huế & Sông Hương', specialty: 'Bún bò Huế, Cơm hến, Mè xửng'
  },
  {
    id: 27, type: 'province', group: 'trung_trung_bo', name: 'Đà Nẵng', shortName: 'Đà Nẵng',
    price: 260, houseCost: 150, rent: [28, 140, 380, 820, 1050, 1300],
    landmark: 'Cầu Vàng Bà Nà & Cầu Rồng', specialty: 'Mì Quảng, Bánh tráng cuốn thịt heo'
  },
  {
    id: 28, type: 'province', group: 'trung_trung_bo', name: 'Quảng Ngãi', shortName: 'Quảng Ngãi',
    price: 280, houseCost: 160, rent: [30, 150, 400, 860, 1100, 1360],
    landmark: 'Đảo Lý Sơn & Núi Ấn Sông Trà', specialty: 'Don Quảng Ngãi, Tỏi Lý Sơn'
  },
  {
    id: 29, type: 'province', group: 'tay_nguyen', name: 'Gia Lai', shortName: 'Gia Lai',
    price: 300, houseCost: 180, rent: [32, 160, 440, 920, 1160, 1420],
    landmark: 'Biển Hồ T\'Nưng & Núi lửa Chư Đăng Ya', specialty: 'Phở khô Gia Lai, Cà phê Pleiku'
  },
  {
    id: 30, type: 'province', group: 'tay_nguyen', name: 'Đắk Lắk', shortName: 'Đắk Lắk',
    price: 300, houseCost: 180, rent: [32, 160, 440, 920, 1160, 1420],
    landmark: 'Buôn Đôn & Thác Dray Nur', specialty: 'Cà phê Buôn Ma Thuột, Gà nướng cơm lam'
  },
  {
    id: 31, type: 'province', group: 'tay_nguyen', name: 'Lâm Đồng', shortName: 'Lâm Đồng',
    price: 310, houseCost: 180, rent: [34, 170, 460, 960, 1200, 1480],
    landmark: 'Hồ Xuân Hương & Đỉnh Langbiang', specialty: 'Bánh căn Đà Lạt, Dâu tây, Atiso'
  },
  {
    id: 32, type: 'province', group: 'tay_nguyen', name: 'Khánh Hòa', shortName: 'Khánh Hòa',
    price: 320, houseCost: 200, rent: [36, 180, 480, 1000, 1260, 1550],
    landmark: 'Vịnh Nha Trang & Tháp Bà Ponagar', specialty: 'Yến sào Khánh Hòa, Bún chả cá'
  },
  { id: 33, type: 'go_to_jail', name: 'VÀO TÙ', shortName: 'VÀO TÙ', desc: 'Chuyển thẳng sang ô Tạm Giam (11), kết thúc lượt ngay, không nhận lương.' },
  {
    id: 34, type: 'province', group: 'tnb_bien_dao', name: 'An Giang', shortName: 'An Giang',
    price: 340, houseCost: 200, rent: [38, 190, 520, 1060, 1340, 1650],
    landmark: 'Rừng tràm Trà Sư & Miếu Bà Chúa Xứ', specialty: 'Bún cá Long Xuyên, Thốt nốt'
  },
  {
    id: 35, type: 'province', group: 'tnb_bien_dao', name: 'Cà Mau', shortName: 'Cà Mau',
    price: 340, houseCost: 200, rent: [38, 190, 520, 1060, 1340, 1650],
    landmark: 'Mũi Cà Mau & Rừng U Minh Hạ', specialty: 'Cua Năm Căn, Lẩu mắm U Minh'
  },
  {
    id: 36, type: 'province', group: 'tnb_bien_dao', name: 'Đồng Tháp', shortName: 'Đồng Tháp',
    price: 350, houseCost: 200, rent: [40, 200, 550, 1100, 1380, 1700],
    landmark: 'Vườn Quốc gia Tràm Chim & Làng hoa Sa Đéc', specialty: 'Hủ tiếu Sa Đéc, Nem Lai Vung'
  },
  {
    id: 37, type: 'province', group: 'tnb_song_tien', name: 'Vĩnh Long', shortName: 'Vĩnh Long',
    price: 360, houseCost: 200, rent: [42, 210, 580, 1160, 1440, 1780],
    landmark: 'Cù lao An Bình & Cầu Mỹ Thuận', specialty: 'Bưởi Năm Roi, Cá tai tượng chiên xù'
  },
  {
    id: 38, type: 'province', group: 'tnb_song_tien', name: 'Cần Thơ', shortName: 'Cần Thơ',
    price: 370, houseCost: 200, rent: [44, 220, 600, 1200, 1500, 1850],
    landmark: 'Chợ nổi Cái Răng & Bến Ninh Kiều', specialty: 'Bánh xèo củ hủ dừa, Lẩu vịt nấu chao'
  },
  { id: 39, type: 'tax', name: 'Thuế Thu Nhập DN', shortName: 'Thuế TNDN', amount: 250, desc: 'Nộp 250 tỷ VNĐ Thuế Thu Nhập Doanh Nghiệp.' },
  {
    id: 40, type: 'province', group: 'dnb_thu_do', name: 'Tây Ninh', shortName: 'Tây Ninh',
    price: 380, houseCost: 220, rent: [46, 230, 640, 1260, 1580, 1950],
    landmark: 'Núi Bà Đen & Tòa Thánh Tây Ninh', specialty: 'Bánh tráng phơi sương, Muối tôm'
  },
  {
    id: 41, type: 'province', group: 'dnb_thu_do', name: 'Đồng Nai', shortName: 'Đồng Nai',
    price: 400, houseCost: 220, rent: [50, 250, 680, 1340, 1660, 2050],
    landmark: 'Vườn Quốc gia Cát Tiên & Sân bay Long Thành', specialty: 'Bưởi Tân Triều, Gỏi cá Biên Hòa'
  },
  {
    id: 42, type: 'province', group: 'dnb_thu_do', name: 'TP. Hồ Chí Minh', shortName: 'TP.HCM',
    price: 450, houseCost: 250, rent: [60, 300, 780, 1500, 1850, 2300],
    landmark: 'Dinh Độc Lập, Bến Nhà Rồng & Landmark 81', specialty: 'Cơm tấm Sài Gòn, Hủ tiếu Nam Vang'
  },
  {
    id: 43, type: 'province', group: 'dnb_thu_do', name: 'Thủ đô Hà Nội', shortName: 'Hà Nội',
    price: 500, houseCost: 250, rent: [70, 350, 900, 1700, 2100, 2600],
    landmark: 'Hồ Hoàn Kiếm, Văn Miếu & Hoàng Thành Thăng Long', specialty: 'Phở Hà Nội, Bún chả, Cốm Làng Vòng'
  },
];

// 16 Thẻ Cơ Hội (Chance)
export const CHANCE_CARDS = [
  { id: 'ch_1', deck: 'chance', title: 'Chuyến bay thẳng ra Thủ đô', text: 'Di chuyển thẳng tới Thủ đô Hà Nội (ô 43). Nếu đi qua Xuất Phát, nhận +200 tỷ.', action: 'MOVE_TO', target: 43, collectGo: true },
  { id: 'ch_2', deck: 'chance', title: 'Đầu tư trung tâm kinh tế', text: 'Tiến tới TP. Hồ Chí Minh (ô 42). Nếu đi qua Xuất Phát, nhận +200 tỷ.', action: 'MOVE_TO', target: 42, collectGo: true },
  { id: 'ch_3', deck: 'chance', title: 'Lễ hội Pháo hoa Quốc tế', text: 'Di chuyển tới Đà Nẵng (ô 27). Nếu đi qua Xuất Phát, nhận +200 tỷ.', action: 'MOVE_TO', target: 27, collectGo: true },
  { id: 'ch_4', deck: 'chance', title: 'Du lịch Di sản Thế giới', text: 'Tiến tới Quảng Ninh (ô 15). Nếu đi qua Xuất Phát, nhận +200 tỷ.', action: 'MOVE_TO', target: 15, collectGo: true },
  { id: 'ch_5', deck: 'chance', title: 'Về điểm Xuất Phát', text: 'Tiến thẳng về ô XUẤT PHÁT (ô 0) và nhận +200 tỷ VNĐ.', action: 'MOVE_TO', target: 0, collectGo: true },
  { id: 'ch_6', deck: 'chance', title: 'Kẹt xe cao tốc Bắc - Nam', text: 'Lùi lại 3 ô.', action: 'MOVE_REL', steps: -3 },
  { id: 'ch_7', deck: 'chance', title: 'Cổ tức tăng trưởng đột biến', text: 'Ngân hàng chi trả cổ tức +150 tỷ VNĐ.', action: 'COLLECT', amount: 150 },
  { id: 'ch_8', deck: 'chance', title: 'Trúng thầu dự án hạ tầng', text: 'Bạn nhận thưởng tiến độ +200 tỷ VNĐ.', action: 'COLLECT', amount: 200 },
  { id: 'ch_9', deck: 'chance', title: 'Phạt vi phạm tốc độ', text: 'Nộp phạt giao thông 50 tỷ VNĐ.', action: 'PAY', amount: 50 },
  { id: 'ch_10', deck: 'chance', title: 'Chi phí xúc tiến thương mại', text: 'Đóng 100 tỷ VNĐ quảng bá thương hiệu toàn quốc.', action: 'PAY', amount: 100 },
  { id: 'ch_11', deck: 'chance', title: 'Bảo trì hệ thống chi nhánh', text: 'Nộp 25 tỷ VNĐ cho mỗi Chi nhánh và 100 tỷ VNĐ cho mỗi Tổ hợp bạn sở hữu.', action: 'REPAIR', perHouse: 25, perHotel: 100 },
  { id: 'ch_12', deck: 'chance', title: 'Đắc cử Chủ tịch Hiệp hội DN', text: 'Chiêu đãi mỗi người chơi khác 50 tỷ VNĐ.', action: 'PAY_ALL', amount: 50 },
  { id: 'ch_13', deck: 'chance', title: 'Thanh tra đột xuất!', text: 'Vào thẳng Tạm Giam (ô 11). Không nhận lương qua Xuất Phát.', action: 'GO_TO_JAIL' },
  { id: 'ch_14', deck: 'chance', title: 'Lệnh Ân Xá', text: 'Giữ thẻ này để thoát khỏi Tạm Giam miễn phí hoặc dùng để giao dịch.', action: 'JAIL_CARD' },
  { id: 'ch_15', deck: 'chance', title: 'Chợ nổi miền Tây gọi tên', text: 'Di chuyển tới Cần Thơ (ô 38). Nếu đi qua Xuất Phát, nhận +200 tỷ.', action: 'MOVE_TO', target: 38, collectGo: true },
  { id: 'ch_16', deck: 'chance', title: 'Cổ phiếu công nghệ tăng trần', text: 'Thu lợi nhuận +120 tỷ VNĐ.', action: 'COLLECT', amount: 120 },
];

// 16 Thẻ Khí Vận (Community Chest)
export const CHEST_CARDS = [
  { id: 'cs_1', deck: 'chest', title: 'Lỗi hạch toán ngân hàng có lợi', text: 'Nhận ngay +200 tỷ VNĐ.', action: 'COLLECT', amount: 200 },
  { id: 'cs_2', deck: 'chest', title: 'Thưởng Doanh nhân tiêu biểu', text: 'Nhận giải thưởng +100 tỷ VNĐ.', action: 'COLLECT', amount: 100 },
  { id: 'cs_3', deck: 'chest', title: 'Hoàn thuế xuất nhập khẩu', text: 'Kho bạc hoàn lại +80 tỷ VNĐ.', action: 'COLLECT', amount: 80 },
  { id: 'cs_4', deck: 'chest', title: 'Mùa du lịch bội thu', text: 'Nhận doanh thu đột xuất +150 tỷ VNĐ.', action: 'COLLECT', amount: 150 },
  { id: 'cs_5', deck: 'chest', title: 'Bán cổ phần quỹ đầu tư', text: 'Thu về +100 tỷ VNĐ.', action: 'COLLECT', amount: 100 },
  { id: 'cs_6', deck: 'chest', title: 'Quỹ từ thiện cộng đồng', text: 'Đóng góp 100 tỷ VNĐ xây cầu dân sinh.', action: 'PAY', amount: 100 },
  { id: 'cs_7', deck: 'chest', title: 'Phí bảo hiểm tài sản', text: 'Thanh toán 75 tỷ VNĐ phí bảo hiểm định kỳ.', action: 'PAY', amount: 75 },
  { id: 'cs_8', deck: 'chest', title: 'Đào tạo nhân lực cao cấp', text: 'Chi 120 tỷ VNĐ nâng cấp đội ngũ quản lý.', action: 'PAY', amount: 120 },
  { id: 'cs_9', deck: 'chest', title: 'Mừng khai trương chi nhánh mới', text: 'Mỗi người chơi khác gửi tặng bạn 50 tỷ VNĐ.', action: 'COLLECT_ALL', amount: 50 },
  { id: 'cs_10', deck: 'chest', title: 'Nâng cấp tiêu chuẩn xanh ESG', text: 'Nộp 40 tỷ VNĐ cho mỗi Chi nhánh và 115 tỷ VNĐ cho mỗi Tổ hợp.', action: 'REPAIR', perHouse: 40, perHotel: 115 },
  { id: 'cs_11', deck: 'chest', title: 'Về điểm Xuất Phát', text: 'Tiến thẳng về ô XUẤT PHÁT (ô 0) và nhận +200 tỷ VNĐ.', action: 'MOVE_TO', target: 0, collectGo: true },
  { id: 'cs_12', deck: 'chest', title: 'Vi phạm quy định thuế', text: 'Vào thẳng Tạm Giam (ô 11). Không nhận lương qua Xuất Phát.', action: 'GO_TO_JAIL' },
  { id: 'cs_13', deck: 'chest', title: 'Lệnh Ân Xá', text: 'Giữ thẻ này để thoát khỏi Tạm Giam miễn phí hoặc dùng để giao dịch.', action: 'JAIL_CARD' },
  { id: 'cs_14', deck: 'chest', title: 'Lãi suất tiền gửi kỳ hạn', text: 'Nhận +60 tỷ VNĐ tiền lãi ngân hàng.', action: 'COLLECT', amount: 60 },
  { id: 'cs_15', deck: 'chest', title: 'Hành hương đất Tổ', text: 'Di chuyển tới Phú Thọ (ô 13). Nếu đi qua Xuất Phát, nhận +200 tỷ.', action: 'MOVE_TO', target: 13, collectGo: true },
  { id: 'cs_16', deck: 'chest', title: 'Thu hồi công nợ thành công', text: 'Nhận lại +180 tỷ VNĐ.', action: 'COLLECT', amount: 180 },
];

export const CARD_MAP = Object.fromEntries(
  [...CHANCE_CARDS, ...CHEST_CARDS].map((c) => [c.id, c])
);

// Helper: Tính tọa độ CSS Grid (1..12, 1..12) và cạnh ('bottom' | 'left' | 'top' | 'right' | 'corner') cho mỗi ô 0..43
export function getTileGridPosition(tileId) {
  if (tileId === 0) return { row: 12, col: 12, side: 'corner' };
  if (tileId >= 1 && tileId <= 10) return { row: 12, col: 12 - tileId, side: 'bottom' };
  if (tileId === 11) return { row: 12, col: 1, side: 'corner' };
  if (tileId >= 12 && tileId <= 21) return { row: 12 - (tileId - 11), col: 1, side: 'left' };
  if (tileId === 22) return { row: 1, col: 1, side: 'corner' };
  if (tileId >= 23 && tileId <= 32) return { row: 1, col: 1 + (tileId - 22), side: 'top' };
  if (tileId === 33) return { row: 1, col: 12, side: 'corner' };
  // 34..43
  return { row: 1 + (tileId - 33), col: 12, side: 'right' };
}

export function formatMoney(amount) {
  return `${Math.round(amount).toLocaleString('vi-VN')} tỷ`;
}

const ART_TILE_IDS = new Set([
  0, 11, 22, 33,
  1, 3, 4, 6, 7, 9, 10, 12, 13, 14, 15, 17, 18, 19,
  20, 21, 23, 24, 26, 27, 28, 29, 30, 31, 32, 34, 35, 36, 37, 38, 40, 41, 42, 43,
]);

export function getTileImagePath(tileId) {
  return ART_TILE_IDS.has(tileId) ? `./assets/tiles/tile_${tileId}.jpg` : null;
}

