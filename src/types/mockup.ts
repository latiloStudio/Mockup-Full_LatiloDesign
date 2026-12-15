export type MockupProductType =
  | 'backdrop'
  | 'led_screen'
  | 'gate_banner'
  | 'banner'
  | 'lanyard'
  | 'booth';

export type MaterialFinish =
  | 'hiflex_delit'
  | 'seg_silk'
  | 'formex_pp'
  | 'led_p25'
  | 'led_p391'
  | 'led_cob'
  | 'hiflex_36'
  | 'hiflex_greyback'
  | 'mesh_wind'
  | 'pp_matte'
  | 'canvas_matte'
  | 'satin_ribbon'
  | 'poly_woven'
  | 'nylon_matte';

export type BadgeCardMaterial =
  | 'pvc_matte'
  | 'pvc_semi'
  | 'paper_laminated'
  | 'metal_matte';

export type HardwareFinish = 'brushed_silver' | 'champagne_gold' | 'matte_black';

export type StudioEnvironment = 'dark_studio' | 'bright_expo' | 'night_stage';

export type CameraPreset = 'hero' | 'closeup' | 'side_angle' | 'rear_tech';

export type ThemeId = 'tech_summit' | 'gala_atelier' | 'eco_future' | 'creative_fest';

export type ColorMode = 'cmyk' | 'rgb';

export type ImageFitMode = 'auto_match' | 'contain' | 'cover';

export type DimensionUnit = 'mm' | 'px';

export interface ProductDimensions {
  width: number;
  height: number;
  strapWidth?: number;
  strapLength?: number;
}

export interface DimensionPreset {
  label: string;
  width: number;
  height: number;
  strapWidth?: number;
  strapLength?: number;
}

export interface UploadedArtwork {
  url: string;
  width: number;
  height: number;
  fileName: string;
}

export interface MaterialOption<T extends string = MaterialFinish> {
  id: T;
  label: string;
  description: string;
}

export interface MockupConfig {
  product: MockupProductType;
  themeId: ThemeId;
  eventName: string;
  subtitle: string;
  dateVenue: string;
  passRole: string;
  attendeeName: string;
  primaryColor: string;
  accentColor: string;
  surfaceColor: string;
  materialsByProduct: Record<MockupProductType, MaterialFinish>;
  badgeCardMaterial: BadgeCardMaterial;
  hardwareFinish: HardwareFinish;
  studioEnv: StudioEnvironment;
  cameraPreset: CameraPreset;
  explodeAmount: number;
  autoRotate: boolean;
  customArtworks: Record<MockupProductType, UploadedArtwork | null>;
  lanyardStrapArtwork: UploadedArtwork | null;
  lanyardStrapFitMode: ImageFitMode;
  colorMode: ColorMode;
  imageFitMode: ImageFitMode;
  dimensionUnit: DimensionUnit;
  dimensions: Record<MockupProductType, ProductDimensions>;
}

export interface ProductSpec {
  id: MockupProductType;
  label: string;
  shortLabel: string;
  defaultRatioLabel: string;
  materialNote: string;
  presetsByUnit: Record<DimensionUnit, DimensionPreset[]>;
  materialOptions: MaterialOption[];
}

export const PRODUCT_ORDER: MockupProductType[] = [
  'backdrop',
  'led_screen',
  'gate_banner',
  'banner',
  'lanyard',
  'booth',
];

export const PX_PER_MM_BY_PRODUCT: Record<MockupProductType, number> = {
  backdrop: 0.4, // 4800x2700 mm <-> 1920x1080 px
  led_screen: 0.3, // 6400x2533 mm <-> 1920x760 px
  gate_banner: 1, // 5500x1000 mm <-> 5500x1000 px
  banner: 1, // 800x2000 mm <-> 800x2000 px
  lanyard: 10, // 54x86 mm <-> 540x860 px
  booth: 0.4, // 4800x2700 mm <-> 1920x1080 px
};

export const DEFAULT_DIMENSIONS_MM: Record<MockupProductType, ProductDimensions> = {
  backdrop: { width: 4800, height: 2700 },
  led_screen: { width: 6400, height: 2533 },
  gate_banner: { width: 5500, height: 1000 },
  banner: { width: 800, height: 2000 },
  lanyard: { width: 54, height: 86, strapWidth: 20, strapLength: 900 },
  booth: { width: 4800, height: 2700 },
};

export const DEFAULT_DIMENSIONS_PX: Record<MockupProductType, ProductDimensions> = {
  backdrop: { width: 1920, height: 1080 },
  led_screen: { width: 1920, height: 760 },
  gate_banner: { width: 5500, height: 1000 },
  banner: { width: 800, height: 2000 },
  lanyard: { width: 540, height: 860, strapWidth: 200, strapLength: 9000 },
  booth: { width: 1920, height: 1080 },
};

export function convertAllDimensions(
  dimsMap: Record<MockupProductType, ProductDimensions>,
  fromUnit: DimensionUnit,
  toUnit: DimensionUnit,
): Record<MockupProductType, ProductDimensions> {
  if (fromUnit === toUnit) return dimsMap;
  const result = {} as Record<MockupProductType, ProductDimensions>;
  for (const product of PRODUCT_ORDER) {
    const scale = PX_PER_MM_BY_PRODUCT[product];
    const factor = toUnit === 'px' ? scale : 1 / scale;
    const d = dimsMap[product];
    result[product] = {
      width: Math.max(10, Math.round(d.width * factor)),
      height: Math.max(10, Math.round(d.height * factor)),
      ...(d.strapWidth !== undefined
        ? { strapWidth: Math.max(5, Math.round(d.strapWidth * factor)) }
        : {}),
      ...(d.strapLength !== undefined
        ? { strapLength: Math.max(50, Math.round(d.strapLength * factor)) }
        : {}),
    };
  }
  return result;
}

export function toPhysicalMm(
  product: MockupProductType,
  dims: ProductDimensions,
  unit: DimensionUnit,
): { widthMm: number; heightMm: number; strapWidthMm: number; strapLengthMm: number } {
  const factor = unit === 'px' ? 1 / PX_PER_MM_BY_PRODUCT[product] : 1;
  return {
    widthMm: dims.width * factor,
    heightMm: dims.height * factor,
    strapWidthMm: (dims.strapWidth ?? (unit === 'px' ? 200 : 20)) * factor,
    strapLengthMm: (dims.strapLength ?? (unit === 'px' ? 9000 : 900)) * factor,
  };
}

export const DEFAULT_MATERIALS: Record<MockupProductType, MaterialFinish> = {
  backdrop: 'hiflex_delit',
  led_screen: 'led_p25',
  gate_banner: 'hiflex_36',
  banner: 'pp_matte',
  lanyard: 'satin_ribbon',
  booth: 'hiflex_delit',
};

export const EMPTY_ARTWORKS: Record<MockupProductType, UploadedArtwork | null> = {
  backdrop: null,
  led_screen: null,
  gate_banner: null,
  banner: null,
  lanyard: null,
  booth: null,
};

export const BADGE_CARD_MATERIALS: MaterialOption<BadgeCardMaterial>[] = [
  { id: 'pvc_matte', label: 'Nhựa PVC cán mờ', description: 'Chống chói đèn sân khấu, bền đẹp' },
  { id: 'pvc_semi', label: 'Nhựa PVC cứng tiêu chuẩn', description: 'Thẻ cứng 0.76mm mịn lì nhẹ' },
  { id: 'paper_laminated', label: 'Giấy C300 ép Plastic mờ', description: 'Mỏng nhẹ, in CMYK sắc nét' },
  { id: 'metal_matte', label: 'Hợp kim nhôm mờ VIP', description: 'Cứng cáp, sang trọng cho khách mời' },
];

export const LANYARD_STRAP_PRESETS_BY_UNIT: Record<
  DimensionUnit,
  { label: string; strapWidth: number; strapLength: number }[]
> = {
  mm: [
    { label: '15 × 880 mm', strapWidth: 15, strapLength: 880 },
    { label: '20 × 900 mm', strapWidth: 20, strapLength: 900 },
    { label: '25 × 920 mm', strapWidth: 25, strapLength: 920 },
    { label: '30 × 950 mm', strapWidth: 30, strapLength: 950 },
  ],
  px: [
    { label: '150 × 8800 px', strapWidth: 150, strapLength: 8800 },
    { label: '200 × 9000 px', strapWidth: 200, strapLength: 9000 },
    { label: '250 × 9200 px', strapWidth: 250, strapLength: 9200 },
    { label: '300 × 9500 px', strapWidth: 300, strapLength: 9500 },
  ],
};

export const PRODUCT_SPECS: Record<MockupProductType, ProductSpec> = {
  backdrop: {
    id: 'backdrop',
    label: 'Backdrop Sự Kiện (1920×1080)',
    shortLabel: 'Backdrop Sự Kiện',
    defaultRatioLabel: '4800×2700 mm · 1920×1080 px · Bục phát biểu',
    materialNote: 'Bạt Hiflex không gân / Vải lụa SEG (CMYK)',
    presetsByUnit: {
      mm: [
        { label: '4800 × 2700 mm', width: 4800, height: 2700 },
        { label: '6000 × 3375 mm', width: 6000, height: 3375 },
        { label: '4000 × 2500 mm', width: 4000, height: 2500 },
        { label: '8000 × 4500 mm', width: 8000, height: 4500 },
      ],
      px: [
        { label: '1920 × 1080 px', width: 1920, height: 1080 },
        { label: '2400 × 1350 px', width: 2400, height: 1350 },
        { label: '1600 × 1000 px', width: 1600, height: 1000 },
        { label: '3200 × 1800 px', width: 3200, height: 1800 },
      ],
    },
    materialOptions: [
      { id: 'hiflex_delit', label: 'Hiflex không gân', description: 'Chuyên sân khấu, chống lóa đèn' },
      { id: 'seg_silk', label: 'Vải lụa SEG', description: 'Căng khung nhôm, mịn hoàn toàn' },
      { id: 'formex_pp', label: 'Formex bồi PP mờ', description: 'Phẳng tuyệt đối, sắc nét' },
    ],
  },
  led_screen: {
    id: 'led_screen',
    label: 'Màn hình LED (1920×760)',
    shortLabel: 'Màn hình LED',
    defaultRatioLabel: '6400×2533 mm · 1920×760 px · Cabinet P2.5',
    materialNote: 'Module LED Indoor chống chói · Khung Truss',
    presetsByUnit: {
      mm: [
        { label: '6400 × 2533 mm', width: 6400, height: 2533 },
        { label: '7680 × 3040 mm', width: 7680, height: 3040 },
        { label: '5760 × 3240 mm', width: 5760, height: 3240 },
        { label: '9600 × 3800 mm', width: 9600, height: 3800 },
      ],
      px: [
        { label: '1920 × 760 px', width: 1920, height: 760 },
        { label: '2304 × 912 px', width: 2304, height: 912 },
        { label: '1920 × 1080 px', width: 1920, height: 1080 },
        { label: '2880 × 1140 px', width: 2880, height: 1140 },
      ],
    },
    materialOptions: [
      { id: 'led_p25', label: 'LED P2.5 Indoor', description: 'Điểm ảnh mịn 2.5mm, chuẩn hội trường' },
      { id: 'led_p391', label: 'LED P3.91 Sự kiện', description: 'Mật độ điểm ảnh sân khấu ngoài trời' },
      { id: 'led_cob', label: 'LED COB Chống chói', description: 'Mặt đen sâu, độ tương phản cao' },
    ],
  },
  gate_banner: {
    id: 'gate_banner',
    label: 'Băng rôn treo cổng (5500×1000)',
    shortLabel: 'Băng rôn treo cổng',
    defaultRatioLabel: '5500 × 1000 mm · Treo cổng chào',
    materialNote: 'Bạt Hiflex dày đóng khoen · Treo cổng chào',
    presetsByUnit: {
      mm: [
        { label: '5500 × 1000 mm', width: 5500, height: 1000 },
        { label: '4000 × 800 mm', width: 4000, height: 800 },
        { label: '6000 × 1200 mm', width: 6000, height: 1200 },
        { label: '8000 × 1000 mm', width: 8000, height: 1000 },
      ],
      px: [
        { label: '5500 × 1000 px', width: 5500, height: 1000 },
        { label: '4000 × 800 px', width: 4000, height: 800 },
        { label: '6000 × 1200 px', width: 6000, height: 1200 },
        { label: '8000 × 1000 px', width: 8000, height: 1000 },
      ],
    },
    materialOptions: [
      { id: 'hiflex_36', label: 'Bạt Hiflex 3.6zem', description: 'Dày dặn chịu gió, đóng khoen chuẩn' },
      { id: 'hiflex_greyback', label: 'Bạt 2 da đế xám', description: 'Cản sáng 100% dưới nắng gắt' },
      { id: 'mesh_wind', label: 'Bạt lưới xuyên gió', description: 'Thoát gió tốt cho cổng lớn' },
    ],
  },
  banner: {
    id: 'banner',
    label: 'Standee Banner Cuốn',
    shortLabel: 'Standee Banner',
    defaultRatioLabel: '800 × 2000 mm · Chân cuốn nhôm',
    materialNote: 'Giấy PP cán mờ chống chói (CMYK)',
    presetsByUnit: {
      mm: [
        { label: '600 × 1600 mm', width: 600, height: 1600 },
        { label: '800 × 1800 mm', width: 800, height: 1800 },
        { label: '800 × 2000 mm', width: 800, height: 2000 },
        { label: '1000 × 2000 mm', width: 1000, height: 2000 },
      ],
      px: [
        { label: '600 × 1600 px', width: 600, height: 1600 },
        { label: '800 × 1800 px', width: 800, height: 1800 },
        { label: '800 × 2000 px', width: 800, height: 2000 },
        { label: '1000 × 2000 px', width: 1000, height: 2000 },
      ],
    },
    materialOptions: [
      { id: 'pp_matte', label: 'PP cán mờ', description: 'Chuẩn Standee cuốn, không phản đèn' },
      { id: 'hiflex_delit', label: 'Hiflex không gân', description: 'Độ bền cao, ít quăn mép' },
      { id: 'canvas_matte', label: 'Canvas mờ', description: 'Có vân vải sang trọng' },
    ],
  },
  lanyard: {
    id: 'lanyard',
    label: 'Dây đeo thẻ & Bao thẻ',
    shortLabel: 'Dây đeo thẻ',
    defaultRatioLabel: 'Thẻ 54×86 mm · Dây 20×900 mm',
    materialNote: 'Satin / Polyester in chuyển nhiệt + Thẻ PVC mờ',
    presetsByUnit: {
      mm: [
        { label: '54 × 86 mm', width: 54, height: 86 },
        { label: '90 × 125 mm', width: 90, height: 125 },
        { label: '100 × 140 mm', width: 100, height: 140 },
        { label: '90 × 60 mm', width: 90, height: 60 },
      ],
      px: [
        { label: '540 × 860 px', width: 540, height: 860 },
        { label: '900 × 1250 px', width: 900, height: 1250 },
        { label: '1000 × 1400 px', width: 1000, height: 1400 },
        { label: '900 × 600 px', width: 900, height: 600 },
      ],
    },
    materialOptions: [
      { id: 'satin_ribbon', label: 'Dây Satin lụa', description: 'Bề mặt mịn nhẹ, in chuyển nhiệt nét' },
      { id: 'poly_woven', label: 'Polyester dệt', description: 'Vân dệt sợi gân nổi chắc chắn' },
      { id: 'nylon_matte', label: 'Nylon ép mờ', description: 'Độ lì cao, chống sờn mép' },
    ],
  },
  booth: {
    id: 'booth',
    label: 'Hội trường Sự Kiện Tổng Thể',
    shortLabel: 'Hội trường Sự Kiện',
    defaultRatioLabel: '4800×2700 mm · Sân khấu & Bàn đại biểu',
    materialNote: 'Tổng thể Sân khấu, Standee, Bục phát biểu & Bàn đại biểu',
    presetsByUnit: {
      mm: [
        { label: '4800 × 2700 mm', width: 4800, height: 2700 },
        { label: '6000 × 3375 mm', width: 6000, height: 3375 },
        { label: '7200 × 3600 mm', width: 7200, height: 3600 },
      ],
      px: [
        { label: '1920 × 1080 px', width: 1920, height: 1080 },
        { label: '2400 × 1350 px', width: 2400, height: 1350 },
        { label: '2880 × 1440 px', width: 2880, height: 1440 },
      ],
    },
    materialOptions: [
      { id: 'hiflex_delit', label: 'Hiflex không gân', description: 'Chuyên sân khấu hội trường' },
      { id: 'seg_silk', label: 'Vải lụa SEG', description: 'Mịn lì, không phản ánh đèn flash' },
      { id: 'formex_pp', label: 'Formex bồi PP mờ', description: 'Phẳng nét chuẩn chụp ảnh' },
    ],
  },
};

export interface ThemePreset {
  id: ThemeId;
  name: string;
  eventName: string;
  subtitle: string;
  dateVenue: string;
  passRole: string;
  attendeeName: string;
  primaryColor: string;
  accentColor: string;
  surfaceColor: string;
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'tech_summit',
    name: 'Công nghệ',
    eventName: 'NEXORA TECH 2026',
    subtitle: 'Diễn đàn Kiến trúc Số & Trí tuệ Nhân tạo',
    dateVenue: '18–20 THÁNG 10 · TP. HỒ CHÍ MINH',
    passRole: 'VIP DELEGATE',
    attendeeName: 'NGUYỄN MINH ANH',
    primaryColor: '#0e1726',
    accentColor: '#3b82f6',
    surfaceColor: '#ffffff',
  },
  {
    id: 'gala_atelier',
    name: 'Gala Đêm',
    eventName: 'AURA GALA NIGHT',
    subtitle: 'Vinh danh Thiết kế & Thương hiệu Xuất sắc',
    dateVenue: '24 THÁNG 11 · GEM CENTER',
    passRole: 'KHÁCH MỜI VIP',
    attendeeName: 'TRẦN THẢO VY',
    primaryColor: '#14110f',
    accentColor: '#d97706',
    surfaceColor: '#faf7f2',
  },
  {
    id: 'eco_future',
    name: 'Xanh Bền Vững',
    eventName: 'VERDANT EXPO',
    subtitle: 'Hội nghị Năng lượng Sạch & Đô thị Xanh',
    dateVenue: '05–07 THÁNG 09 · HÀ NỘI',
    passRole: 'DIỄN GIẢ',
    attendeeName: 'LÊ HOÀNG NAM',
    primaryColor: '#0c1f17',
    accentColor: '#10b981',
    surfaceColor: '#f3faf6',
  },
  {
    id: 'creative_fest',
    name: 'Lễ hội Sáng tạo',
    eventName: 'KINETIC FEST',
    subtitle: 'Tuần lễ Nghệ thuật Thị giác & Truyền thông',
    dateVenue: '12–14 THÁNG 12 · ĐÀ NẴNG',
    passRole: 'BAN TỔ CHỨC',
    attendeeName: 'PHẠM GIA BẢO',
    primaryColor: '#191026',
    accentColor: '#f43f5e',
    surfaceColor: '#ffffff',
  },
];

export const COLOR_SWATCHES: { label: string; hex: string }[] = [
  { label: 'Xanh Cobalt', hex: '#3b82f6' },
  { label: 'Vàng Hổ phách', hex: '#d97706' },
  { label: 'Ngọc lục bảo', hex: '#10b981' },
  { label: 'Đỏ San hô', hex: '#f43f5e' },
  { label: 'Tím Indigo', hex: '#6366f1' },
  { label: 'Trắng Bạch kim', hex: '#e2e8f0' },
];
