// ============================================================================
// CỜ TỶ PHÚ 34 TỈNH VIỆT NAM - BÀN CỜ 48 Ô (34 TỈNH + 4 SÂN BAY/CẢNG ĐẶC BIỆT)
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
  BOARD_SIZE: 48,
  JAIL_TILE: 12,
  FREE_PARKING_TILE: 24,
  GO_TO_JAIL_TILE: 36,
};

export const STATION_RENTS = [50, 100, 200, 400]; // 1->50t, 2->100t, 3->200t, 4->400t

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
  dong_bac: { id: 'dong_bac', name: 'Đông Bắc', color: '#16a085', tiles: [7, 8, 10, 11] },
  trung_du: { id: 'trung_du', name: 'Trung du Bắc Bộ', color: '#27ae60', tiles: [13, 14, 15, 16] },
  nam_dbsh: { id: 'nam_dbsh', name: 'Nam ĐB Sông Hồng', color: '#2980b9', tiles: [19, 20, 21] },
  bac_trung_bo: { id: 'bac_trung_bo', name: 'Bắc Trung Bộ', color: '#f39c12', tiles: [22, 23, 25, 26] },
  trung_trung_bo: { id: 'trung_trung_bo', name: 'Trung Trung Bộ', color: '#d35400', tiles: [28, 29, 31] },
  tay_nguyen: { id: 'tay_nguyen', name: 'Tây Nguyên & Nam TB', color: '#e67e22', tiles: [32, 33, 34, 35] },
  tnb_bien_dao: { id: 'tnb_bien_dao', name: 'Tây Nam Bộ - Biên & Đảo', color: '#1abc9c', tiles: [37, 38, 39] },
  tnb_song_tien: { id: 'tnb_song_tien', name: 'Tây Nam Bộ - Sông Tiền & Hậu', color: '#3498db', tiles: [40, 41] },
  dnb_thu_do: { id: 'dnb_thu_do', name: 'Đông Nam Bộ & Thủ đô', color: '#c0392b', tiles: [44, 45, 46, 47] },
};

export const STATION_GROUP = {
  id: 'stations',
  name: '4 Cảng & Sân Bay Quốc Tế',
  color: '#0284c7',
  tiles: [6, 18, 30, 42],
};

// 48 ô bàn cờ (0..47) trên lưới 13x13
export const TILES = [
  { id: 0, type: 'go', name: 'XUẤT PHÁT', shortName: 'XUẤT PHÁT', artPath: './assets/tiles/tile_0.jpg', desc: 'Nhận +200 tỷ VNĐ khi đi qua hoặc dừng lại.' },
  {
    id: 1, type: 'province', group: 'tay_bac', name: 'Lai Châu', shortName: 'Lai Châu', artPath: './assets/tiles/tile_1.jpg',
    price: 60, houseCost: 50, rent: [4, 20, 60, 180, 320, 450],
    landmark: 'Đèo Ô Quy Hồ & Cao nguyên Sìn Hồ', specialty: 'Lợn cắp nách, Xôi tím'
  },
  { id: 2, type: 'chest', name: 'Khí Vận', shortName: 'Khí Vận', desc: 'Rút ngẫu nhiên 1 trong 16 thẻ Khí Vận.' },
  {
    id: 3, type: 'province', group: 'tay_bac', name: 'Điện Biên', shortName: 'Điện Biên', artPath: './assets/tiles/tile_3.jpg',
    price: 60, houseCost: 50, rent: [4, 20, 60, 180, 320, 450],
    landmark: 'Đồi A1 & Hầm Đờ Cát', specialty: 'Gạo tám Điện Biên, Thịt trâu gác bếp'
  },
  {
    id: 4, type: 'province', group: 'tay_bac', name: 'Sơn La', shortName: 'Sơn La', artPath: './assets/tiles/tile_4.jpg',
    price: 80, houseCost: 50, rent: [6, 30, 90, 270, 400, 550],
    landmark: 'Cao nguyên Mộc Châu & Thủy điện Sơn La', specialty: 'Bê chao, Mận hậu Mộc Châu'
  },
  { id: 5, type: 'tax', name: 'Thuế Tài Nguyên', shortName: 'Thuế TN', amount: 150, desc: 'Nộp 150 tỷ VNĐ Thuế Tài Nguyên cho Ngân sách.' },
  {
    id: 6, type: 'station', name: 'Sân bay Nội Bài', shortName: 'SB Nội Bài', artPath: './assets/tiles/station_noibai.jpg',
    price: 200, landmark: 'Cảng hàng không quốc tế cửa ngõ Thủ đô Hà Nội', specialty: 'Điểm giao thông huyết mạch miền Bắc'
  },
  {
    id: 7, type: 'province', group: 'dong_bac', name: 'Cao Bằng', shortName: 'Cao Bằng', artPath: './assets/tiles/tile_6.jpg',
    price: 100, houseCost: 50, rent: [8, 40, 100, 300, 450, 600],
    landmark: 'Thác Bản Giốc & Hang Pác Bó', specialty: 'Bánh cuốn Cao Bằng, Hạt dẻ Trùng Khánh'
  },
  {
    id: 8, type: 'province', group: 'dong_bac', name: 'Lạng Sơn', shortName: 'Lạng Sơn', artPath: './assets/tiles/tile_7.jpg',
    price: 100, houseCost: 50, rent: [8, 40, 100, 300, 450, 600],
    landmark: 'Đỉnh Mẫu Sơn & Động Tam Thanh', specialty: 'Vịt quay Lạng Sơn, Phở chua'
  },
  { id: 9, type: 'chance', name: 'Cơ Hội', shortName: 'Cơ Hội', desc: 'Rút ngẫu nhiên 1 trong 16 thẻ Cơ Hội.' },
  {
    id: 10, type: 'province', group: 'dong_bac', name: 'Tuyên Quang', shortName: 'Tuyên Quang', artPath: './assets/tiles/tile_9.jpg',
    price: 110, houseCost: 60, rent: [9, 45, 110, 330, 490, 650],
    landmark: 'Khu di tích Tân Trào & Hồ Na Hang', specialty: 'Cam sành Hàm Yên, Bánh gai Chiêm Hóa'
  },
  {
    id: 11, type: 'province', group: 'dong_bac', name: 'Lào Cai', shortName: 'Lào Cai', artPath: './assets/tiles/tile_10.jpg',
    price: 120, houseCost: 60, rent: [10, 50, 130, 360, 520, 700],
    landmark: 'Đỉnh Fansipan & Thị xã Sa Pa', specialty: 'Thắng cố, Cá hồi Sa Pa'
  },
  { id: 12, type: 'jail', name: 'TẠM GIAM / THĂM TÙ', shortName: 'TẠM GIAM', artPath: './assets/tiles/tile_11.jpg', desc: 'Đi ngang là Thăm tù. Bị giam tối đa 3 lượt.' },
  {
    id: 13, type: 'province', group: 'trung_du', name: 'Thái Nguyên', shortName: 'Thái Nguyên', artPath: './assets/tiles/tile_12.jpg',
    price: 140, houseCost: 100, rent: [12, 60, 160, 450, 650, 820],
    landmark: 'Hồ Núi Cốc & Đồi chè Tân Cương', specialty: 'Trà Tân Cương, Bánh chưng Bờ Đậu'
  },
  {
    id: 14, type: 'province', group: 'trung_du', name: 'Phú Thọ', shortName: 'Phú Thọ', artPath: './assets/tiles/tile_13.jpg',
    price: 140, houseCost: 100, rent: [12, 60, 160, 450, 650, 820],
    landmark: 'Đền Hùng & Đồi chè Long Cốc', specialty: 'Thịt chua Thanh Sơn, Bưởi Đoan Hùng'
  },
  {
    id: 15, type: 'province', group: 'trung_du', name: 'Bắc Ninh', shortName: 'Bắc Ninh', artPath: './assets/tiles/tile_14.jpg',
    price: 150, houseCost: 100, rent: [14, 70, 180, 480, 700, 880],
    landmark: 'Chùa Dâu & Làng tranh Đông Hồ', specialty: 'Bánh phu thê Đình Bảng, Nem Bùi'
  },
  {
    id: 16, type: 'province', group: 'trung_du', name: 'Quảng Ninh', shortName: 'Quảng Ninh', artPath: './assets/tiles/tile_15.jpg',
    price: 160, houseCost: 100, rent: [16, 80, 200, 520, 750, 950],
    landmark: 'Vịnh Hạ Long & Yên Tử', specialty: 'Chả mực Hạ Long, Sá sùng Vân Đồn'
  },
  { id: 17, type: 'chest', name: 'Khí Vận', shortName: 'Khí Vận', desc: 'Rút ngẫu nhiên 1 trong 16 thẻ Khí Vận.' },
  {
    id: 18, type: 'station', name: 'Cảng Hải Phòng', shortName: 'Cảng H.Phòng', artPath: './assets/tiles/station_haiphong.jpg',
    price: 200, landmark: 'Cảng biển nước sâu Lạch Huyện & Cảng Hải Phòng', specialty: 'Cửa ngõ giao thương hàng hải lớn nhất miền Bắc'
  },
  {
    id: 19, type: 'province', group: 'nam_dbsh', name: 'Hưng Yên', shortName: 'Hưng Yên', artPath: './assets/tiles/tile_17.jpg',
    price: 180, houseCost: 100, rent: [18, 90, 220, 560, 800, 1000],
    landmark: 'Phố Hiến cổ kính & Chùa Nôm', specialty: 'Nhãn lồng Hưng Yên, Gà Đông Tảo'
  },
  {
    id: 20, type: 'province', group: 'nam_dbsh', name: 'Ninh Bình', shortName: 'Ninh Bình', artPath: './assets/tiles/tile_18.jpg',
    price: 180, houseCost: 100, rent: [18, 90, 220, 560, 800, 1000],
    landmark: 'Quần thể Tràng An & Tam Cốc', specialty: 'Cơm cháy Ninh Bình, Thịt dê núi'
  },
  {
    id: 21, type: 'province', group: 'nam_dbsh', name: 'Hải Phòng', shortName: 'Hải Phòng', artPath: './assets/tiles/tile_19.jpg',
    price: 200, houseCost: 120, rent: [20, 100, 250, 620, 860, 1100],
    landmark: 'Đảo Cát Bà & Nhà hát lớn Hải Phòng', specialty: 'Bánh đa cua, Nem cua bể'
  },
  {
    id: 22, type: 'province', group: 'bac_trung_bo', name: 'Thanh Hóa', shortName: 'Thanh Hóa', artPath: './assets/tiles/tile_20.jpg',
    price: 220, houseCost: 150, rent: [22, 110, 300, 700, 920, 1150],
    landmark: 'Thành nhà Hồ & Biển Sầm Sơn', specialty: 'Nem chua Thanh Hóa, Chả tôm'
  },
  {
    id: 23, type: 'province', group: 'bac_trung_bo', name: 'Nghệ An', shortName: 'Nghệ An', artPath: './assets/tiles/tile_21.jpg',
    price: 220, houseCost: 150, rent: [22, 110, 300, 700, 920, 1150],
    landmark: 'Làng Sen Kim Liên & Biển Cửa Lò', specialty: 'Cháo lươn Vinh, Nhút Thanh Chương'
  },
  { id: 24, type: 'free_parking', name: 'TRẠM DỪNG CHÂN XUYÊN VIỆT', shortName: 'TRẠM DỪNG', artPath: './assets/tiles/tile_22.jpg', desc: 'Ô an toàn miễn phí. Nghỉ ngơi ngắm cảnh xuyên Việt.' },
  {
    id: 25, type: 'province', group: 'bac_trung_bo', name: 'Hà Tĩnh', shortName: 'Hà Tĩnh', artPath: './assets/tiles/tile_23.jpg',
    price: 230, houseCost: 150, rent: [24, 120, 320, 740, 960, 1200],
    landmark: 'Chùa Hương Tích & Ngã ba Đồng Lộc', specialty: 'Kẹo cu đơ, Bưởi Phúc Trạch'
  },
  {
    id: 26, type: 'province', group: 'bac_trung_bo', name: 'Quảng Trị', shortName: 'Quảng Trị', artPath: './assets/tiles/tile_24.jpg',
    price: 240, houseCost: 150, rent: [26, 130, 350, 780, 1000, 1250],
    landmark: 'Thành cổ Quảng Trị & Cầu Hiền Lương', specialty: 'Cháo vạt giường, Thịt trâu lá trơng'
  },
  { id: 27, type: 'chance', name: 'Cơ Hội', shortName: 'Cơ Hội', desc: 'Rút ngẫu nhiên 1 trong 16 thẻ Cơ Hội.' },
  {
    id: 28, type: 'province', group: 'trung_trung_bo', name: 'Thừa Thiên Huế', shortName: 'Huế', artPath: './assets/tiles/tile_26.jpg',
    price: 260, houseCost: 150, rent: [28, 140, 380, 820, 1050, 1300],
    landmark: 'Kinh thành Huế & Sông Hương', specialty: 'Bún bò Huế, Cơm hến, Mè xửng'
  },
  {
    id: 29, type: 'province', group: 'trung_trung_bo', name: 'Đà Nẵng', shortName: 'Đà Nẵng', artPath: './assets/tiles/tile_27.jpg',
    price: 260, houseCost: 150, rent: [28, 140, 380, 820, 1050, 1300],
    landmark: 'Cầu Vàng Bà Nà & Cầu Rồng', specialty: 'Mì Quảng, Bánh tráng cuốn thịt heo'
  },
  {
    id: 30, type: 'station', name: 'Sân bay Đà Nẵng', shortName: 'SB Đà Nẵng', artPath: './assets/tiles/station_danang.jpg',
    price: 200, landmark: 'Cảng hàng không quốc tế trung tâm miền Trung', specialty: 'Kết nối hành trình di sản miền Trung'
  },
  {
    id: 31, type: 'province', group: 'trung_trung_bo', name: 'Quảng Ngãi', shortName: 'Quảng Ngãi', artPath: './assets/tiles/tile_28.jpg',
    price: 280, houseCost: 160, rent: [30, 150, 400, 860, 1100, 1360],
    landmark: 'Đảo Lý Sơn & Núi Ấn Sông Trà', specialty: 'Don Quảng Ngãi, Tỏi Lý Sơn'
  },
  {
    id: 32, type: 'province', group: 'tay_nguyen', name: 'Gia Lai', shortName: 'Gia Lai', artPath: './assets/tiles/tile_29.jpg',
    price: 300, houseCost: 180, rent: [32, 160, 440, 920, 1160, 1420],
    landmark: 'Biển Hồ T\'Nưng & Núi lửa Chư Đăng Ya', specialty: 'Phở khô Gia Lai, Cà phê Pleiku'
  },
  {
    id: 33, type: 'province', group: 'tay_nguyen', name: 'Đắk Lắk', shortName: 'Đắk Lắk', artPath: './assets/tiles/tile_30.jpg',
    price: 300, houseCost: 180, rent: [32, 160, 440, 920, 1160, 1420],
    landmark: 'Buôn Đôn & Thác Dray Nur', specialty: 'Cà phê Buôn Ma Thuột, Gà nướng cơm lam'
  },
  {
    id: 34, type: 'province', group: 'tay_nguyen', name: 'Lâm Đồng', shortName: 'Lâm Đồng', artPath: './assets/tiles/tile_31.jpg',
    price: 310, houseCost: 180, rent: [34, 170, 460, 960, 1200, 1480],
    landmark: 'Hồ Xuân Hương & Đỉnh Langbiang', specialty: 'Bánh căn Đà Lạt, Dâu tây, Atiso'
  },
  {
    id: 35, type: 'province', group: 'tay_nguyen', name: 'Khánh Hòa', shortName: 'Khánh Hòa', artPath: './assets/tiles/tile_32.jpg',
    price: 320, houseCost: 200, rent: [36, 180, 480, 1000, 1260, 1550],
    landmark: 'Vịnh Nha Trang & Tháp Bà Ponagar', specialty: 'Yến sào Khánh Hòa, Bún chả cá'
  },
  { id: 36, type: 'go_to_jail', name: 'VÀO TÙ', shortName: 'VÀO TÙ', artPath: './assets/tiles/tile_33.jpg', desc: 'Chuyển thẳng sang ô Tạm Giam (12), kết thúc lượt ngay, không nhận lương.' },
  {
    id: 37, type: 'province', group: 'tnb_bien_dao', name: 'An Giang', shortName: 'An Giang', artPath: './assets/tiles/tile_34.jpg',
    price: 340, houseCost: 200, rent: [38, 190, 520, 1060, 1340, 1650],
    landmark: 'Rừng tràm Trà Sư & Miếu Bà Chúa Xứ', specialty: 'Bún cá Long Xuyên, Thốt nốt'
  },
  {
    id: 38, type: 'province', group: 'tnb_bien_dao', name: 'Cà Mau', shortName: 'Cà Mau', artPath: './assets/tiles/tile_35.jpg',
    price: 340, houseCost: 200, rent: [38, 190, 520, 1060, 1340, 1650],
    landmark: 'Mũi Cà Mau & Rừng U Minh Hạ', specialty: 'Cua Năm Căn, Lẩu mắm U Minh'
  },
  {
    id: 39, type: 'province', group: 'tnb_bien_dao', name: 'Đồng Tháp', shortName: 'Đồng Tháp', artPath: './assets/tiles/tile_36.jpg',
    price: 350, houseCost: 200, rent: [40, 200, 550, 1100, 1380, 1700],
    landmark: 'Vườn Quốc gia Tràm Chim & Làng hoa Sa Đéc', specialty: 'Hủ tiếu Sa Đéc, Nem Lai Vung'
  },
  {
    id: 40, type: 'province', group: 'tnb_song_tien', name: 'Vĩnh Long', shortName: 'Vĩnh Long', artPath: './assets/tiles/tile_37.jpg',
    price: 360, houseCost: 200, rent: [42, 210, 580, 1160, 1440, 1780],
    landmark: 'Cù lao An Bình & Cầu Mỹ Thuận', specialty: 'Bưởi Năm Roi, Cá tai tượng chiên xù'
  },
  {
    id: 41, type: 'province', group: 'tnb_song_tien', name: 'Cần Thơ', shortName: 'Cần Thơ', artPath: './assets/tiles/tile_38.jpg',
    price: 370, houseCost: 200, rent: [44, 220, 600, 1200, 1500, 1850],
    landmark: 'Chợ nổi Cái Răng & Bến Ninh Kiều', specialty: 'Bánh xèo củ hủ dừa, Lẩu vịt nấu chao'
  },
  {
    id: 42, type: 'station', name: 'Sân bay Tân Sơn Nhất', shortName: 'SB Tân Sơn Nhất', artPath: './assets/tiles/station_tansonnhat.jpg',
    price: 200, landmark: 'Cảng hàng không quốc tế nhộn nhịp nhất Việt Nam', specialty: 'Cửa ngõ hàng không trung tâm phía Nam'
  },
  { id: 43, type: 'tax', name: 'Thuế Thu Nhập DN', shortName: 'Thuế TNDN', amount: 250, desc: 'Nộp 250 tỷ VNĐ Thuế Thu Nhập Doanh Nghiệp.' },
  {
    id: 44, type: 'province', group: 'dnb_thu_do', name: 'Tây Ninh', shortName: 'Tây Ninh', artPath: './assets/tiles/tile_40.jpg',
    price: 380, houseCost: 220, rent: [46, 230, 640, 1260, 1580, 1950],
    landmark: 'Núi Bà Đen & Tòa Thánh Tây Ninh', specialty: 'Bánh tráng phơi sương, Muối tôm'
  },
  {
    id: 45, type: 'province', group: 'dnb_thu_do', name: 'Đồng Nai', shortName: 'Đồng Nai', artPath: './assets/tiles/tile_41.jpg',
    price: 400, houseCost: 220, rent: [50, 250, 680, 1340, 1660, 2050],
    landmark: 'Vườn Quốc gia Cát Tiên & Sân bay Long Thành', specialty: 'Bưởi Tân Triều, Gỏi cá Biên Hòa'
  },
  {
    id: 46, type: 'province', group: 'dnb_thu_do', name: 'TP. Hồ Chí Minh', shortName: 'TP.HCM', artPath: './assets/tiles/tile_42.jpg',
    price: 450, houseCost: 250, rent: [60, 300, 780, 1500, 1850, 2300],
    landmark: 'Dinh Độc Lập, Bến Nhà Rồng & Landmark 81', specialty: 'Cơm tấm Sài Gòn, Hủ tiếu Nam Vang'
  },
  {
    id: 47, type: 'province', group: 'dnb_thu_do', name: 'Thủ đô Hà Nội', shortName: 'Hà Nội', artPath: './assets/tiles/tile_43.jpg',
    price: 500, houseCost: 250, rent: [70, 350, 900, 1700, 2100, 2600],
    landmark: 'Hồ Hoàn Kiếm, Văn Miếu & Hoàng Thành Thăng Long', specialty: 'Phở Hà Nội, Bún chả, Cốm Làng Vòng'
  },
];

// 16 Thẻ Cơ Hội (Chance)
export const CHANCE_CARDS = [
  { id: 'ch_1', deck: 'chance', title: 'Chuyến bay thẳng ra Thủ đô', text: 'Di chuyển thẳng tới Thủ đô Hà Nội (ô 47). Nếu đi qua Xuất Phát, nhận +200 tỷ.', action: 'MOVE_TO', target: 47, collectGo: true },
  { id: 'ch_2', deck: 'chance', title: 'Đầu tư trung tâm kinh tế', text: 'Tiến tới TP. Hồ Chí Minh (ô 46). Nếu đi qua Xuất Phát, nhận +200 tỷ.', action: 'MOVE_TO', target: 46, collectGo: true },
  { id: 'ch_3', deck: 'chance', title: 'Lễ hội Pháo hoa Quốc tế', text: 'Di chuyển tới Đà Nẵng (ô 29). Nếu đi qua Xuất Phát, nhận +200 tỷ.', action: 'MOVE_TO', target: 29, collectGo: true },
  { id: 'ch_4', deck: 'chance', title: 'Du lịch Di sản Thế giới', text: 'Tiến tới Quảng Ninh (ô 16). Nếu đi qua Xuất Phát, nhận +200 tỷ.', action: 'MOVE_TO', target: 16, collectGo: true },
  { id: 'ch_5', deck: 'chance', title: 'Về điểm Xuất Phát', text: 'Tiến thẳng về ô XUẤT PHÁT (ô 0) và nhận +200 tỷ VNĐ.', action: 'MOVE_TO', target: 0, collectGo: true },
  { id: 'ch_6', deck: 'chance', title: 'Kẹt xe cao tốc Bắc - Nam', text: 'Lùi lại 3 ô.', action: 'MOVE_REL', steps: -3 },
  { id: 'ch_7', deck: 'chance', title: 'Cổ tức tăng trưởng đột biến', text: 'Ngân hàng chi trả cổ tức +150 tỷ VNĐ.', action: 'COLLECT', amount: 150 },
  { id: 'ch_8', deck: 'chance', title: 'Trúng thầu dự án hạ tầng', text: 'Bạn nhận thưởng tiến độ +200 tỷ VNĐ.', action: 'COLLECT', amount: 200 },
  { id: 'ch_9', deck: 'chance', title: 'Phạt vi phạm tốc độ', text: 'Nộp phạt giao thông 50 tỷ VNĐ.', action: 'PAY', amount: 50 },
  { id: 'ch_10', deck: 'chance', title: 'Chi phí xúc tiến thương mại', text: 'Đóng 100 tỷ VNĐ quảng bá thương hiệu toàn quốc.', action: 'PAY', amount: 100 },
  { id: 'ch_11', deck: 'chance', title: 'Bảo trì hệ thống chi nhánh', text: 'Nộp 25 tỷ VNĐ cho mỗi Chi nhánh và 100 tỷ VNĐ cho mỗi Tổ hợp bạn sở hữu.', action: 'REPAIR', perHouse: 25, perHotel: 100 },
  { id: 'ch_12', deck: 'chance', title: 'Đắc cử Chủ tịch Hiệp hội DN', text: 'Chiêu đãi mỗi người chơi khác 50 tỷ VNĐ.', action: 'PAY_ALL', amount: 50 },
  { id: 'ch_13', deck: 'chance', title: 'Thanh tra đột xuất!', text: 'Vào thẳng Tạm Giam (ô 12). Không nhận lương qua Xuất Phát.', action: 'GO_TO_JAIL' },
  { id: 'ch_14', deck: 'chance', title: 'Lệnh Ân Xá', text: 'Giữ thẻ này để thoát khỏi Tạm Giam miễn phí.', action: 'JAIL_CARD' },
  { id: 'ch_15', deck: 'chance', title: 'Bay thẳng Tân Sơn Nhất', text: 'Di chuyển tới Sân bay Tân Sơn Nhất (ô 42). Nếu đi qua Xuất Phát, nhận +200 tỷ.', action: 'MOVE_TO', target: 42, collectGo: true },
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
  { id: 'cs_12', deck: 'chest', title: 'Vi phạm quy định thuế', text: 'Vào thẳng Tạm Giam (ô 12). Không nhận lương qua Xuất Phát.', action: 'GO_TO_JAIL' },
  { id: 'cs_13', deck: 'chest', title: 'Lệnh Ân Xá', text: 'Giữ thẻ này để thoát khỏi Tạm Giam miễn phí.', action: 'JAIL_CARD' },
  { id: 'cs_14', deck: 'chest', title: 'Lãi suất tiền gửi kỳ hạn', text: 'Nhận +60 tỷ VNĐ tiền lãi ngân hàng.', action: 'COLLECT', amount: 60 },
  { id: 'cs_15', deck: 'chest', title: 'Hành hương đất Tổ', text: 'Di chuyển tới Phú Thọ (ô 14). Nếu đi qua Xuất Phát, nhận +200 tỷ.', action: 'MOVE_TO', target: 14, collectGo: true },
  { id: 'cs_16', deck: 'chest', title: 'Thu hồi công nợ thành công', text: 'Nhận lại +180 tỷ VNĐ.', action: 'COLLECT', amount: 180 },
];

export const CARD_MAP = Object.fromEntries(
  [...CHANCE_CARDS, ...CHEST_CARDS].map((c) => [c.id, c])
);

// Helper: Tính tọa độ CSS Grid (1..13, 1..13) cho 48 ô (0..47)
export function getTileGridPosition(tileId) {
  if (tileId === 0) return { row: 13, col: 13, side: 'corner' };
  if (tileId >= 1 && tileId <= 11) return { row: 13, col: 13 - tileId, side: 'bottom' };
  if (tileId === 12) return { row: 13, col: 1, side: 'corner' };
  if (tileId >= 13 && tileId <= 23) return { row: 13 - (tileId - 12), col: 1, side: 'left' };
  if (tileId === 24) return { row: 1, col: 1, side: 'corner' };
  if (tileId >= 25 && tileId <= 35) return { row: 1, col: 1 + (tileId - 24), side: 'top' };
  if (tileId === 36) return { row: 1, col: 13, side: 'corner' };
  // 37..47
  return { row: 1 + (tileId - 36), col: 13, side: 'right' };
}

export function formatMoney(amount) {
  return `${Math.round(amount).toLocaleString('vi-VN')} tỷ`;
}

export function getTileImagePath(tileId) {
  return TILES[tileId]?.artPath || null;
}
