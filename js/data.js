// ============================================================================
// CỜ TỶ PHÚ 34 TỈNH VIỆT NAM - BÀN CỜ 44 Ô CHUẨN FOXI (12x12)
// 34 Tỉnh/Thành lồng ghép: 28 Tỉnh Cụm Màu + 4 Điểm Đặc Biệt + 2 Nhà Máy Điện/Nước
// ============================================================================

export const GAME_CONFIG = {
  STARTING_MONEY: 500,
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
  FREE_PARKING_TILE: 22,
  GO_TO_JAIL_TILE: 33,
};

export const STATION_RENTS = [50, 100, 200, 400]; // 1->50t, 2->100t, 3->200t, 4->400t
export const UTILITY_MULTIPLIERS = [10, 25]; // 1 nhà máy -> 10x xúc xắc, 2 nhà máy -> 25x xúc xắc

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
  tay_bac: { id: 'tay_bac', name: 'Tây Bắc', color: '#8e44ad', tiles: [1, 3] },
  dong_bac: { id: 'dong_bac', name: 'Đông Bắc', color: '#16a085', tiles: [5, 8, 9] },
  duyen_hai: { id: 'duyen_hai', name: 'Kinh Bắc & Miền Trung', color: '#0284c7', tiles: [6, 10] },
  bac_trung_bo: { id: 'bac_trung_bo', name: 'Bắc Trung Bộ', color: '#d35400', tiles: [12, 13] },
  cao_nguyen: { id: 'cao_nguyen', name: 'Núi Rừng & Cao Nguyên', color: '#e67e22', tiles: [15, 21] },
  trung_nam: { id: 'trung_nam', name: 'Trà & Đất Mũi', color: '#27ae60', tiles: [17, 18, 19] },
  mien_tay_1: { id: 'mien_tay_1', name: 'Xứ Nghệ & Miệt Vườn', color: '#10b981', tiles: [23, 25, 26] },
  mien_tay_2: { id: 'mien_tay_2', name: 'Tây Nam Bộ', color: '#ec4899', tiles: [29, 31, 32] },
  bac_bo_vang: { id: 'bac_bo_vang', name: 'Di Sản Bắc Bộ', color: '#f59e0b', tiles: [34, 35, 36] },
  trung_bac_xanh: { id: 'trung_bac_xanh', name: 'Cố Đô & Đông Nam', color: '#2563eb', tiles: [37, 39, 41] },
  thu_do_hcm: { id: 'thu_do_hcm', name: 'Thủ Đô & TP.HCM', color: '#b91c1c', tiles: [42, 43] },
};

export const STATION_GROUP = {
  id: 'stations',
  name: '4 Điểm Giao Thông & Du Lịch',
  color: '#0369a1',
  tiles: [7, 16, 28, 38],
};

export const UTILITY_GROUP = {
  id: 'utilities',
  name: '2 Nhà Máy Điện & Nước',
  color: '#0f766e',
  tiles: [4, 27],
};

// 44 ô bàn cờ (0..43) trên lưới 12x12 (thang giá mượt 100 -> 370 hợp vốn 500)
export const TILES = [
  { id: 0, type: 'go', name: 'XUẤT PHÁT', shortName: 'XUẤT PHÁT', artPath: './assets/tiles/tile_0.jpg', desc: 'Nhận +200 tỷ VNĐ khi đi qua hoặc dừng lại.' },
  {
    id: 1, type: 'province', group: 'tay_bac', name: 'Lai Châu', shortName: 'Lai Châu', artPath: './assets/tiles/tile_1.jpg',
    price: 100, houseCost: 50, rent: [8, 35, 90, 220, 340, 460],
    landmark: 'Đèo Ô Quy Hồ & Cao nguyên Sìn Hồ', specialty: 'Lợn cắp nách, Xôi tím'
  },
  { id: 2, type: 'chance', name: 'Cơ Hội', shortName: 'Cơ Hội', desc: 'Xào & bốc ngẫu nhiên 1 trong 16 thẻ Cơ Hội.' },
  {
    id: 3, type: 'province', group: 'tay_bac', name: 'Điện Biên', shortName: 'Điện Biên', artPath: './assets/tiles/tile_3.jpg',
    price: 100, houseCost: 50, rent: [8, 35, 90, 220, 340, 460],
    landmark: 'Đồi A1 & Hầm Đờ Cát', specialty: 'Gạo tám Điện Biên, Thịt trâu gác bếp'
  },
  {
    id: 4, type: 'utility', name: 'Thủy Điện Sơn La', shortName: 'TĐ Sơn La', artPath: './assets/tiles/tile_4.jpg',
    price: 150, landmark: 'Nhà máy Thủy điện lớn nhất Đông Nam Á (Sơn La)', specialty: 'Nhà máy Điện — Thu 10x / 25x tổng xúc xắc'
  },
  {
    id: 5, type: 'province', group: 'dong_bac', name: 'Cao Bằng', shortName: 'Cao Bằng', artPath: './assets/tiles/tile_6.jpg',
    price: 120, houseCost: 60, rent: [10, 45, 110, 260, 400, 540],
    landmark: 'Thác Bản Giốc & Hang Pác Bó', specialty: 'Bánh cuốn Cao Bằng, Hạt dẻ Trùng Khánh'
  },
  {
    id: 6, type: 'province', group: 'duyen_hai', name: 'TP. Du Lịch Đà Nẵng', shortName: 'Đà Nẵng', artPath: './assets/tiles/tile_27.jpg',
    price: 160, houseCost: 80, rent: [14, 65, 160, 360, 520, 700],
    landmark: 'Cầu Vàng Bà Nà & Cầu Rồng sông Hàn', specialty: 'Mì Quảng, Bánh tráng cuốn thịt heo'
  },
  {
    id: 7, type: 'station', name: 'Cảng Biển Hải Phòng', shortName: 'Cảng H.Phòng', artPath: './assets/tiles/station_haiphong.jpg',
    price: 200, landmark: 'Cảng biển nước sâu Lạch Huyện & Đảo Cát Bà (Hải Phòng)', specialty: 'Điểm đặc biệt — Thu 50 → 100 → 200 → 400 tỷ'
  },
  {
    id: 8, type: 'province', group: 'dong_bac', name: 'Lạng Sơn', shortName: 'Lạng Sơn', artPath: './assets/tiles/tile_7.jpg',
    price: 120, houseCost: 60, rent: [10, 45, 110, 260, 400, 540],
    landmark: 'Đỉnh Mẫu Sơn & Động Tam Thanh', specialty: 'Vịt quay Lạng Sơn, Phở chua'
  },
  {
    id: 9, type: 'province', group: 'dong_bac', name: 'Tuyên Quang', shortName: 'Tuyên Quang', artPath: './assets/tiles/tile_9.jpg',
    price: 130, houseCost: 60, rent: [11, 50, 120, 280, 420, 580],
    landmark: 'Khu di tích Tân Trào & Hồ Na Hang', specialty: 'Cam sành Hàm Yên, Bánh gai Chiêm Hóa'
  },
  {
    id: 10, type: 'province', group: 'duyen_hai', name: 'Bắc Ninh', shortName: 'Bắc Ninh', artPath: './assets/tiles/tile_14.jpg',
    price: 160, houseCost: 80, rent: [14, 65, 160, 360, 520, 700],
    landmark: 'Chùa Dâu & Làng tranh Đông Hồ', specialty: 'Bánh phu thê Đình Bảng, Nem Bùi'
  },
  { id: 11, type: 'jail', name: 'TẠM GIAM / THĂM TÙ', shortName: 'TẠM GIAM', artPath: './assets/tiles/tile_11.jpg', desc: 'Đi ngang là Thăm tù. Bị giam tối đa 3 lượt.' },
  {
    id: 12, type: 'province', group: 'bac_trung_bo', name: 'Hà Tĩnh', shortName: 'Hà Tĩnh', artPath: './assets/tiles/tile_23.jpg',
    price: 140, houseCost: 80, rent: [12, 55, 140, 320, 480, 650],
    landmark: 'Chùa Hương Tích & Ngã ba Đồng Lộc', specialty: 'Kẹo cu đơ, Bưởi Phúc Trạch'
  },
  {
    id: 13, type: 'province', group: 'bac_trung_bo', name: 'Quảng Trị', shortName: 'Quảng Trị', artPath: './assets/tiles/tile_24.jpg',
    price: 140, houseCost: 80, rent: [12, 55, 140, 320, 480, 650],
    landmark: 'Thành cổ Quảng Trị & Cầu Hiền Lương', specialty: 'Cháo vạt giường, Thịt trâu lá trơng'
  },
  { id: 14, type: 'chest', name: 'Khí Vận', shortName: 'Khí Vận', desc: 'Xào & bốc ngẫu nhiên 1 trong 16 thẻ Khí Vận.' },
  {
    id: 15, type: 'province', group: 'cao_nguyen', name: 'Lào Cai', shortName: 'Lào Cai', artPath: './assets/tiles/tile_10.jpg',
    price: 150, houseCost: 90, rent: [14, 65, 160, 380, 540, 720],
    landmark: 'Đỉnh Fansipan & Thị xã Sa Pa', specialty: 'Thắng cố, Cá hồi Sa Pa'
  },
  {
    id: 16, type: 'station', name: 'TP. Du Lịch Nha Trang', shortName: 'Nha Trang', artPath: './assets/tiles/tile_32.jpg',
    price: 200, landmark: 'Vịnh Nha Trang & Tháp Bà Ponagar (Khánh Hòa)', specialty: 'Điểm đặc biệt — Thu 50 → 100 → 200 → 400 tỷ'
  },
  {
    id: 17, type: 'province', group: 'trung_nam', name: 'Cà Mau', shortName: 'Cà Mau', artPath: './assets/tiles/tile_35.jpg',
    price: 160, houseCost: 100, rent: [15, 70, 180, 420, 580, 760],
    landmark: 'Mũi Cà Mau & Rừng U Minh Hạ', specialty: 'Cua Năm Căn, Lẩu mắm U Minh'
  },
  {
    id: 18, type: 'province', group: 'trung_nam', name: 'Quảng Ngãi', shortName: 'Quảng Ngãi', artPath: './assets/tiles/tile_28.jpg',
    price: 170, houseCost: 100, rent: [16, 75, 190, 440, 610, 800],
    landmark: 'Đảo Lý Sơn & Núi Ấn Sông Trà', specialty: 'Don Quảng Ngãi, Tỏi Lý Sơn'
  },
  {
    id: 19, type: 'province', group: 'trung_nam', name: 'Thái Nguyên', shortName: 'Thái Nguyên', artPath: './assets/tiles/tile_12.jpg',
    price: 180, houseCost: 100, rent: [18, 85, 210, 480, 650, 850],
    landmark: 'Hồ Núi Cốc & Đồi chè Tân Cương', specialty: 'Trà Tân Cương, Bánh chưng Bờ Đậu'
  },
  { id: 20, type: 'chance', name: 'Cơ Hội', shortName: 'Cơ Hội', desc: 'Xào & bốc ngẫu nhiên 1 trong 16 thẻ Cơ Hội.' },
  {
    id: 21, type: 'province', group: 'cao_nguyen', name: 'Đắk Lắk', shortName: 'Đắk Lắk', artPath: './assets/tiles/tile_30.jpg',
    price: 190, houseCost: 100, rent: [18, 90, 220, 500, 680, 880],
    landmark: 'Buôn Đôn & Thác Dray Nur', specialty: 'Cà phê Buôn Ma Thuột, Gà nướng cơm lam'
  },
  { id: 22, type: 'free_parking', name: 'TRẠM DỪNG MIỄN PHÍ', shortName: 'TRẠM DỪNG', artPath: './assets/tiles/tile_22.jpg', desc: 'Ô an toàn miễn phí. Nghỉ ngơi ngắm cảnh xuyên Việt.' },
  {
    id: 23, type: 'province', group: 'mien_tay_1', name: 'Nghệ An', shortName: 'Nghệ An', artPath: './assets/tiles/tile_21.jpg',
    price: 200, houseCost: 120, rent: [20, 100, 250, 560, 740, 950],
    landmark: 'Làng Sen Kim Liên & Biển Cửa Lò', specialty: 'Cháo lươn Vinh, Nhút Thanh Chương'
  },
  { id: 24, type: 'chest', name: 'Khí Vận', shortName: 'Khí Vận', desc: 'Xào & bốc ngẫu nhiên 1 trong 16 thẻ Khí Vận.' },
  {
    id: 25, type: 'province', group: 'mien_tay_1', name: 'Gia Lai', shortName: 'Gia Lai', artPath: './assets/tiles/tile_29.jpg',
    price: 210, houseCost: 120, rent: [22, 110, 270, 600, 780, 1000],
    landmark: 'Biển Hồ T\'Nưng & Núi lửa Chư Đăng Ya', specialty: 'Phở khô Gia Lai, Cà phê Pleiku'
  },
  {
    id: 26, type: 'province', group: 'mien_tay_1', name: 'Vĩnh Long', shortName: 'Vĩnh Long', artPath: './assets/tiles/tile_37.jpg',
    price: 210, houseCost: 120, rent: [22, 110, 270, 600, 780, 1000],
    landmark: 'Cù lao An Bình & Cầu Mỹ Thuận', specialty: 'Bưởi Năm Roi, Cá tai tượng chiên xù'
  },
  {
    id: 27, type: 'utility', name: 'Nhà Máy Nước Phú Thọ', shortName: 'NM Nước PT', artPath: './assets/tiles/tile_13.jpg',
    price: 150, landmark: 'Hệ thống cấp nước sạch sông Đà & Đền Hùng (Phú Thọ)', specialty: 'Nhà máy Nước — Thu 10x / 25x tổng xúc xắc'
  },
  {
    id: 28, type: 'station', name: 'TP. Du Lịch Đà Lạt', shortName: 'Đà Lạt', artPath: './assets/tiles/tile_31.jpg',
    price: 200, landmark: 'Hồ Xuân Hương & Cao nguyên Langbiang (Lâm Đồng)', specialty: 'Điểm đặc biệt — Thu 50 → 100 → 200 → 400 tỷ'
  },
  {
    id: 29, type: 'province', group: 'mien_tay_2', name: 'Đồng Tháp', shortName: 'Đồng Tháp', artPath: './assets/tiles/tile_36.jpg',
    price: 230, houseCost: 140, rent: [24, 120, 300, 660, 860, 1100],
    landmark: 'Vườn Quốc gia Tràm Chim & Làng hoa Sa Đéc', specialty: 'Hủ tiếu Sa Đéc, Nem Lai Vung'
  },
  { id: 30, type: 'chance', name: 'Cơ Hội', shortName: 'Cơ Hội', desc: 'Xào & bốc ngẫu nhiên 1 trong 16 thẻ Cơ Hội.' },
  {
    id: 31, type: 'province', group: 'mien_tay_2', name: 'An Giang', shortName: 'An Giang', artPath: './assets/tiles/tile_34.jpg',
    price: 240, houseCost: 140, rent: [26, 130, 320, 700, 900, 1150],
    landmark: 'Rừng tràm Trà Sư & Miếu Bà Chúa Xứ', specialty: 'Bún cá Long Xuyên, Thốt nốt'
  },
  {
    id: 32, type: 'province', group: 'mien_tay_2', name: 'Cần Thơ', shortName: 'Cần Thơ', artPath: './assets/tiles/tile_38.jpg',
    price: 250, houseCost: 150, rent: [28, 140, 350, 740, 950, 1200],
    landmark: 'Chợ nổi Cái Răng & Bến Ninh Kiều', specialty: 'Bánh xèo củ hủ dừa, Lẩu vịt nấu chao'
  },
  { id: 33, type: 'go_to_jail', name: 'VÀO TÙ', shortName: 'VÀO TÙ', artPath: './assets/tiles/tile_33.jpg', desc: 'Chuyển thẳng sang ô Tạm Giam (11), kết thúc lượt ngay, không nhận lương.' },
  {
    id: 34, type: 'province', group: 'bac_bo_vang', name: 'Hưng Yên', shortName: 'Hưng Yên', artPath: './assets/tiles/tile_17.jpg',
    price: 260, houseCost: 150, rent: [28, 140, 360, 780, 1000, 1250],
    landmark: 'Phố Hiến cổ kính & Chùa Nôm', specialty: 'Nhãn lồng Hưng Yên, Gà Đông Tảo'
  },
  {
    id: 35, type: 'province', group: 'bac_bo_vang', name: 'Quảng Ninh', shortName: 'Quảng Ninh', artPath: './assets/tiles/tile_15.jpg',
    price: 270, houseCost: 150, rent: [30, 150, 380, 820, 1040, 1300],
    landmark: 'Vịnh Hạ Long & Yên Tử', specialty: 'Chả mực Hạ Long, Sá sùng Vân Đồn'
  },
  {
    id: 36, type: 'province', group: 'bac_bo_vang', name: 'Ninh Bình', shortName: 'Ninh Bình', artPath: './assets/tiles/tile_18.jpg',
    price: 280, houseCost: 160, rent: [32, 160, 400, 860, 1080, 1350],
    landmark: 'Quần thể Tràng An & Tam Cốc', specialty: 'Cơm cháy Ninh Bình, Thịt dê núi'
  },
  {
    id: 37, type: 'province', group: 'trung_bac_xanh', name: 'Tây Ninh', shortName: 'Tây Ninh', artPath: './assets/tiles/tile_40.jpg',
    price: 290, houseCost: 160, rent: [34, 170, 420, 900, 1120, 1400],
    landmark: 'Núi Bà Đen & Tòa Thánh Tây Ninh', specialty: 'Bánh tráng phơi sương, Muối tôm'
  },
  {
    id: 38, type: 'station', name: 'Sân Bay Long Thành', shortName: 'SB Long Thành', artPath: './assets/tiles/tile_41.jpg',
    price: 200, landmark: 'Siêu sân bay quốc tế Long Thành & Rừng Cát Tiên (Đồng Nai)', specialty: 'Điểm đặc biệt — Thu 50 → 100 → 200 → 400 tỷ'
  },
  {
    id: 39, type: 'province', group: 'trung_bac_xanh', name: 'Thanh Hóa', shortName: 'Thanh Hóa', artPath: './assets/tiles/tile_20.jpg',
    price: 300, houseCost: 180, rent: [36, 180, 450, 940, 1180, 1480],
    landmark: 'Thành nhà Hồ & Biển Sầm Sơn', specialty: 'Nem chua Thanh Hóa, Chả tôm'
  },
  { id: 40, type: 'chest', name: 'Khí Vận', shortName: 'Khí Vận', desc: 'Xào & bốc ngẫu nhiên 1 trong 16 thẻ Khí Vận.' },
  {
    id: 41, type: 'province', group: 'trung_bac_xanh', name: 'Thừa Thiên Huế', shortName: 'Huế', artPath: './assets/tiles/tile_26.jpg',
    price: 310, houseCost: 180, rent: [38, 190, 480, 980, 1240, 1550],
    landmark: 'Kinh thành Huế & Sông Hương', specialty: 'Bún bò Huế, Cơm hến, Mè xửng'
  },
  {
    id: 42, type: 'province', group: 'thu_do_hcm', name: 'Thủ đô Hà Nội', shortName: 'Hà Nội', artPath: './assets/tiles/tile_43.jpg',
    price: 350, houseCost: 200, rent: [45, 220, 580, 1180, 1480, 1850],
    landmark: 'Hồ Hoàn Kiếm, Văn Miếu & Hoàng Thành Thăng Long', specialty: 'Phở Hà Nội, Bún chả, Cốm Làng Vòng'
  },
  {
    id: 43, type: 'province', group: 'thu_do_hcm', name: 'TP. Hồ Chí Minh', shortName: 'TP.HCM', artPath: './assets/tiles/tile_42.jpg',
    price: 370, houseCost: 200, rent: [50, 250, 640, 1300, 1650, 2050],
    landmark: 'Dinh Độc Lập, Bến Nhà Rồng & Landmark 81', specialty: 'Cơm tấm Sài Gòn, Hủ tiếu Nam Vang'
  },
];

// 16 Thẻ Cơ Hội (Chance)
export const CHANCE_CARDS = [
  { id: 'ch_1', deck: 'chance', title: 'Chuyến bay thẳng ra Thủ đô', text: 'Di chuyển thẳng tới Thủ đô Hà Nội (ô 42). Nếu đi qua Xuất Phát, nhận +200 tỷ.', action: 'MOVE_TO', target: 42, collectGo: true },
  { id: 'ch_2', deck: 'chance', title: 'Đầu tư trung tâm kinh tế', text: 'Tiến tới TP. Hồ Chí Minh (ô 43). Nếu đi qua Xuất Phát, nhận +200 tỷ.', action: 'MOVE_TO', target: 43, collectGo: true },
  { id: 'ch_3', deck: 'chance', title: 'Lễ hội Pháo hoa Quốc tế', text: 'Di chuyển tới TP. Du Lịch Đà Nẵng (ô 6). Nếu đi qua Xuất Phát, nhận +200 tỷ.', action: 'MOVE_TO', target: 6, collectGo: true },
  { id: 'ch_4', deck: 'chance', title: 'Du lịch Di sản Thế giới', text: 'Tiến tới Quảng Ninh (ô 35). Nếu đi qua Xuất Phát, nhận +200 tỷ.', action: 'MOVE_TO', target: 35, collectGo: true },
  { id: 'ch_5', deck: 'chance', title: 'Về điểm Xuất Phát', text: 'Tiến thẳng về ô XUẤT PHÁT (ô 0) và nhận +200 tỷ VNĐ.', action: 'MOVE_TO', target: 0, collectGo: true },
  { id: 'ch_6', deck: 'chance', title: 'Kẹt xe cao tốc Bắc - Nam', text: 'Lùi lại 3 ô.', action: 'MOVE_REL', steps: -3 },
  { id: 'ch_7', deck: 'chance', title: 'Cổ tức tăng trưởng đột biến', text: 'Ngân hàng chi trả cổ tức +150 tỷ VNĐ.', action: 'COLLECT', amount: 150 },
  { id: 'ch_8', deck: 'chance', title: 'Trúng thầu dự án hạ tầng', text: 'Bạn nhận thưởng tiến độ +200 tỷ VNĐ.', action: 'COLLECT', amount: 200 },
  { id: 'ch_9', deck: 'chance', title: 'Phạt vi phạm tốc độ', text: 'Nộp phạt giao thông 50 tỷ VNĐ.', action: 'PAY', amount: 50 },
  { id: 'ch_10', deck: 'chance', title: 'Chi phí xúc tiến thương mại', text: 'Đóng 100 tỷ VNĐ quảng bá thương hiệu toàn quốc.', action: 'PAY', amount: 100 },
  { id: 'ch_11', deck: 'chance', title: 'Bảo trì hệ thống chi nhánh', text: 'Nộp 25 tỷ VNĐ cho mỗi Chi nhánh và 100 tỷ VNĐ cho mỗi Tổ hợp bạn sở hữu.', action: 'REPAIR', perHouse: 25, perHotel: 100 },
  { id: 'ch_12', deck: 'chance', title: 'Đắc cử Chủ tịch Hiệp hội DN', text: 'Chiêu đãi mỗi người chơi khác 50 tỷ VNĐ.', action: 'PAY_ALL', amount: 50 },
  { id: 'ch_13', deck: 'chance', title: 'Thanh tra đột xuất!', text: 'Vào thẳng Tạm Giam (ô 11). Không nhận lương qua Xuất Phát.', action: 'GO_TO_JAIL' },
  { id: 'ch_14', deck: 'chance', title: 'Lệnh Ân Xá', text: 'Giữ thẻ này để thoát khỏi Tạm Giam miễn phí.', action: 'JAIL_CARD' },
  { id: 'ch_15', deck: 'chance', title: 'Cất cánh Sân Bay Long Thành', text: 'Di chuyển tới Sân Bay Long Thành (ô 38). Nếu đi qua Xuất Phát, nhận +200 tỷ.', action: 'MOVE_TO', target: 38, collectGo: true },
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
  { id: 'cs_13', deck: 'chest', title: 'Lệnh Ân Xá', text: 'Giữ thẻ này để thoát khỏi Tạm Giam miễn phí.', action: 'JAIL_CARD' },
  { id: 'cs_14', deck: 'chest', title: 'Lãi suất tiền gửi kỳ hạn', text: 'Nhận +60 tỷ VNĐ tiền lãi ngân hàng.', action: 'COLLECT', amount: 60 },
  { id: 'cs_15', deck: 'chest', title: 'Nghỉ dưỡng Đà Lạt ngàn hoa', text: 'Di chuyển tới TP. Du Lịch Đà Lạt (ô 28). Nếu đi qua Xuất Phát, nhận +200 tỷ.', action: 'MOVE_TO', target: 28, collectGo: true },
  { id: 'cs_16', deck: 'chest', title: 'Thu hồi công nợ thành công', text: 'Nhận lại +180 tỷ VNĐ.', action: 'COLLECT', amount: 180 },
];

export const CARD_MAP = Object.fromEntries(
  [...CHANCE_CARDS, ...CHEST_CARDS].map((c) => [c.id, c])
);

// Helper: Tính tọa độ CSS Grid (1..12, 1..12) cho 44 ô (0..43)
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

export function getTileImagePath(tileId) {
  return TILES[tileId]?.artPath || null;
}
