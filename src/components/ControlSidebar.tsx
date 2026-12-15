import { useRef, useState, type ChangeEvent } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Download,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Palette,
  RotateCw,
  Ruler,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  BADGE_CARD_MATERIALS,
  COLOR_SWATCHES,
  LANYARD_STRAP_PRESETS_BY_UNIT,
  PRODUCT_SPECS,
  THEME_PRESETS,
  type CameraPreset,
  type ColorMode,
  type DimensionUnit,
  type HardwareFinish,
  type ImageFitMode,
  type MaterialFinish,
  type MockupConfig,
  type MockupProductType,
  type ProductDimensions,
  type StudioEnvironment,
  type ThemePreset,
  type UploadedArtwork,
} from '../types/mockup';

interface ControlSidebarProps {
  config: MockupConfig;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onUpdate: (patch: Partial<MockupConfig>) => void;
  onChangeUnit: (unit: DimensionUnit) => void;
  onUpdateDimensions: (product: MockupProductType, dims: Partial<ProductDimensions>) => void;
  onUpdateMaterial: (product: MockupProductType, finish: MaterialFinish) => void;
  onUpdateArtwork: (product: MockupProductType, artwork: UploadedArtwork | null) => void;
  onUpdateLanyardStrapArtwork: (artwork: UploadedArtwork | null) => void;
  onApplyTheme: (theme: ThemePreset) => void;
  onSelectCamera: (preset: CameraPreset) => void;
  onReset: () => void;
}

type DesignSourceTab = 'existing' | 'ai';
type LanyardAiTarget = 'card' | 'strap';

const HARDWARE_OPTIONS: { id: HardwareFinish; label: string }[] = [
  { id: 'brushed_silver', label: 'Bạc Nhôm' },
  { id: 'champagne_gold', label: 'Vàng Đồng' },
  { id: 'matte_black', label: 'Đen Nhám' },
];

const CAMERA_OPTIONS: { id: CameraPreset; label: string }[] = [
  { id: 'hero', label: 'Toàn cảnh' },
  { id: 'closeup', label: 'Cận cảnh' },
  { id: 'side_angle', label: 'Góc 3/4' },
  { id: 'rear_tech', label: 'Mặt sau' },
];

const STUDIO_OPTIONS: { id: StudioEnvironment; label: string }[] = [
  { id: 'dark_studio', label: 'Studio Tối' },
  { id: 'bright_expo', label: 'Hội trường Sáng' },
  { id: 'night_stage', label: 'Sân khấu Đêm' },
];

const FIT_OPTIONS: { id: ImageFitMode; label: string }[] = [
  { id: 'auto_match', label: 'Khớp tỉ lệ ảnh' },
  { id: 'contain', label: 'Không cắt ảnh' },
  { id: 'cover', label: 'Lấp đầy khung' },
];

const STRAP_FIT_OPTIONS: { id: ImageFitMode; label: string }[] = [
  { id: 'cover', label: 'Lấp đầy dây' },
  { id: 'auto_match', label: 'Khớp 100% dây' },
  { id: 'contain', label: 'Giữ nguyên tỉ lệ' },
];

const AI_STYLE_SUGGESTIONS: { label: string; prompt: string }[] = [
  {
    label: 'Công nghệ AI',
    prompt:
      'Thiết kế đồ họa sự kiện công nghệ cao cấp, nền xanh navy đậm kết hợp dải ánh sáng xanh dương hiện đại, bố cục gọn gàng, khoảng trống trung tâm cân đối để đặt chữ sự kiện',
  },
  {
    label: 'Gala Sang trọng',
    prompt:
      'Thiết kế sân khấu Gala Night sang trọng, tông đen huyền bí kết hợp đường nét vàng đồng gold tinh tế, họa tiết ánh kim tối giản đẳng cấp',
  },
  {
    label: 'Hội thảo Chuyên nghiệp',
    prompt:
      'Bố cục đồ họa hội nghị doanh nghiệp hiện đại, nền trắng xanh thanh lịch, mảng khối hình học sạch sẽ, độ tương phản rõ nét chuẩn in ấn CMYK',
  },
  {
    label: 'Sáng tạo Trẻ trung',
    prompt:
      'Poster nghệ thuật sự kiện sáng tạo, dải màu chuyển sắc sống động san hô và tím indigo, họa tiết trừu tượng đương đại nổi bật',
  },
];

export function ControlSidebar({
  config,
  collapsed,
  onToggleCollapse,
  onUpdate,
  onChangeUnit,
  onUpdateDimensions,
  onUpdateMaterial,
  onUpdateArtwork,
  onUpdateLanyardStrapArtwork,
  onApplyTheme,
  onSelectCamera,
  onReset,
}: ControlSidebarProps) {
  const [activeTab, setActiveTab] = useState<DesignSourceTab>('existing');
  const [lanyardAiTarget, setLanyardAiTarget] = useState<LanyardAiTarget>('card');
  const [aiPrompt, setAiPrompt] = useState(
    'Thiết kế đồ họa sự kiện công nghệ hiện đại, tông xanh dương đậm kết hợp đường nét hình học tinh tế, chuẩn in ấn phẳng sắc nét',
  );
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [lastAiPreview, setLastAiPreview] = useState<string | null>(null);

  const mainFileInputRef = useRef<HTMLInputElement | null>(null);
  const strapFileInputRef = useRef<HTMLInputElement | null>(null);

  const unit = config.dimensionUnit;
  const spec = PRODUCT_SPECS[config.product];
  const dims = config.dimensions[config.product];
  const presets = spec.presetsByUnit[unit];
  const strapPresets = LANYARD_STRAP_PRESETS_BY_UNIT[unit];
  const strapW = dims.strapWidth ?? (unit === 'px' ? 200 : 20);
  const strapL = dims.strapLength ?? (unit === 'px' ? 9000 : 900);
  const activeArtwork = config.customArtworks[config.product];
  const activeMaterial = config.materialsByProduct[config.product];
  const isLanyard = config.product === 'lanyard';

  const handleMainFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const targetProduct = config.product;
    const targetWidth = config.dimensions[targetProduct].width;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const dataUrl = reader.result;
      const probe = new Image();
      probe.onload = () => {
        const imgRatio = probe.width / Math.max(1, probe.height);
        onUpdateArtwork(targetProduct, {
          url: dataUrl,
          width: probe.width,
          height: probe.height,
          fileName: file.name,
        });
        if (config.imageFitMode === 'auto_match') {
          const newHeight = Math.max(10, Math.round(targetWidth / imgRatio));
          if (newHeight >= 10 && newHeight <= 15000) {
            onUpdateDimensions(targetProduct, { height: newHeight });
          }
        }
      };
      probe.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleStrapFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const dataUrl = reader.result;
      const probe = new Image();
      probe.onload = () => {
        const longSide = Math.max(probe.width, probe.height);
        const shortSide = Math.max(1, Math.min(probe.width, probe.height));
        const strapRatio = longSide / shortSide;

        onUpdateLanyardStrapArtwork({
          url: dataUrl,
          width: probe.width,
          height: probe.height,
          fileName: file.name,
        });

        // Full-strip strap files (>= 10:1) fit 1:1 edge-to-edge; shorter strips fill & tile seamlessly
        onUpdate({
          lanyardStrapFitMode: strapRatio >= 10 ? 'auto_match' : 'cover',
        });
      };
      probe.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleMatchUploadedRatio = () => {
    if (!activeArtwork) return;
    const imgRatio = activeArtwork.width / Math.max(1, activeArtwork.height);
    const newHeight = Math.max(10, Math.round(dims.width / imgRatio));
    if (newHeight >= 10 && newHeight <= 15000) {
      onUpdateDimensions(config.product, { height: newHeight });
    }
    onUpdate({ imageFitMode: 'auto_match' });
  };

  const handleGenerateAiDesign = async () => {
    const trimmed = aiPrompt.trim();
    if (!trimmed) {
      setAiError('Vui lòng nhập mô tả ý tưởng thiết kế trước khi tạo.');
      return;
    }

    setAiLoading(true);
    setAiError(null);

    const targetProduct = config.product;
    const targetIsStrap = targetProduct === 'lanyard' && lanyardAiTarget === 'strap';
    const targetWidth = targetIsStrap ? strapL : dims.width;
    const targetHeight = targetIsStrap ? strapW : dims.height;

    try {
      const response = await fetch('/api/ai/generate-design', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          productLabel: targetIsStrap
            ? 'Dây đeo thẻ sự kiện (mẫu dải ngang lặp lại)'
            : isLanyard
              ? 'Thẻ đeo VIP sự kiện'
              : spec.label,
          eventName: config.eventName,
          subtitle: config.subtitle,
          width: targetWidth,
          height: targetHeight,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.imageDataUrl) {
        throw new Error(data.error || 'Không thể tạo thiết kế bằng AI lúc này.');
      }

      const dataUrl: string = data.imageDataUrl;
      const ext = dataUrl.startsWith('data:image/svg+xml') ? 'svg' : 'png';
      const probe = new Image();
      probe.onload = () => {
        const artwork: UploadedArtwork = {
          url: dataUrl,
          width: probe.width,
          height: probe.height,
          fileName: targetIsStrap
            ? `latilo-ai-day-deo.${ext}`
            : `latilo-ai-${targetProduct}.${ext}`,
        };
        if (targetIsStrap) {
          onUpdateLanyardStrapArtwork(artwork);
          onUpdate({ lanyardStrapFitMode: 'cover' });
        } else {
          onUpdateArtwork(targetProduct, artwork);
        }
        setLastAiPreview(dataUrl);
      };
      probe.src = dataUrl;
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Lỗi kết nối dịch vụ AI.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleDownloadAiImage = () => {
    if (!lastAiPreview) return;
    const ext = lastAiPreview.startsWith('data:image/svg+xml') ? 'svg' : 'png';
    const a = document.createElement('a');
    a.href = lastAiPreview;
    a.download = `latilo-ai-${config.product}.${ext}`;
    a.click();
  };

  const aspectRatioText = (dims.width / Math.max(1, dims.height)).toFixed(2);

  if (collapsed) {
    return (
      <div className="fixed top-[68px] right-4 z-20">
        <button
          type="button"
          onClick={onToggleCollapse}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#141821] hover:bg-[#1c2230] border border-white/15 rounded-lg shadow-lg transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4 text-blue-400" aria-hidden="true" />
          <span>Mở bảng điều khiển (H)</span>
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label="Bảng điều khiển bên phải"
      className="w-[290px] sm:w-[340px] lg:w-[376px] h-full shrink-0 bg-[#11151e] border-l border-white/10 flex flex-col z-20"
    >
      {/* Sidebar Header with Global mm / px Unit Switcher */}
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-white/10">
        <div className="min-w-0">
          <h2 className="font-display text-sm font-semibold text-white truncate">
            {spec.shortLabel}
          </h2>
          <p className="text-[11px] text-slate-400 truncate mt-0.5 font-mono">
            {isLanyard
              ? `Thẻ ${dims.width}×${dims.height} ${unit} · Dây ${strapW}×${strapL} ${unit}`
              : `${dims.width}×${dims.height} ${unit} · Tỉ lệ ${aspectRatioText}:1`}
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <div
            role="group"
            aria-label="Đơn vị kích thước đồng bộ"
            className="flex items-center bg-[#0b0d12] p-0.5 rounded-md border border-white/10"
          >
            {(['mm', 'px'] as DimensionUnit[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => onChangeUnit(u)}
                className={`px-2 py-1 text-[11px] font-mono font-semibold rounded transition-colors cursor-pointer ${
                  unit === u
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {u}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Thu gọn bảng điều khiển (H)"
            className="inline-flex items-center gap-1 px-2 py-1.5 text-xs text-slate-300 hover:text-white bg-[#181d29] hover:bg-[#212737] border border-white/10 rounded-md transition-colors cursor-pointer"
          >
            <span>Ẩn</span>
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* 2 Main Tabs: Thiết kế có sẵn & Tạo bằng AI */}
      <div className="px-4 pt-3 pb-2 border-b border-white/10">
        <div
          role="tablist"
          aria-label="Chế độ thiết kế"
          className="grid grid-cols-2 gap-1 p-1 bg-[#0b0d12] rounded-lg border border-white/5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'existing'}
            onClick={() => setActiveTab('existing')}
            className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              activeTab === 'existing'
                ? 'bg-[#1d2433] text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Thiết kế có sẵn</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'ai'}
            onClick={() => setActiveTab('ai')}
            className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              activeTab === 'ai'
                ? 'bg-blue-600/25 text-blue-200 border border-blue-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tạo bằng AI</span>
          </button>
        </div>
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        <input
          ref={mainFileInputRef}
          type="file"
          accept="image/*"
          onChange={handleMainFileChange}
          className="hidden"
        />
        <input
          ref={strapFileInputRef}
          type="file"
          accept="image/*"
          onChange={handleStrapFileChange}
          className="hidden"
        />

        {activeTab === 'existing' ? (
          <>
            {isLanyard ? (
              <>
                {/* 1A. DÂY ĐEO (Separate Image, Dimensions, Material) */}
                <section className="space-y-3 p-3 bg-[#0b0d12] border border-white/10 rounded-xl">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-white">1. Phần Dây đeo</span>
                    <span className="font-mono text-[11px] text-slate-400">
                      {strapW}×{strapL} {unit}
                    </span>
                  </div>

                  {/* Strap Artwork Upload */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => strapFileInputRef.current?.click()}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#1a2233] hover:bg-[#242f46] border border-white/10 rounded-lg transition-colors cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
                      <span>
                        {config.lanyardStrapArtwork ? 'Đổi ảnh dây đeo' : 'Tải ảnh dây đeo'}
                      </span>
                    </button>
                    {config.lanyardStrapArtwork && (
                      <button
                        type="button"
                        onClick={() => onUpdateLanyardStrapArtwork(null)}
                        title="Xóa ảnh dây đeo"
                        className="inline-flex items-center justify-center p-2 text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  {config.lanyardStrapArtwork && (
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-[11px] text-slate-300">
                        <span className="truncate">{config.lanyardStrapArtwork.fileName}</span>
                        <span className="font-mono text-slate-400 shrink-0">
                          {config.lanyardStrapArtwork.width}×{config.lanyardStrapArtwork.height}px
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {STRAP_FIT_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => onUpdate({ lanyardStrapFitMode: opt.id })}
                            className={`px-2 py-1 text-[11px] font-medium rounded border cursor-pointer ${
                              config.lanyardStrapFitMode === opt.id
                                ? 'bg-blue-500/20 border-blue-400/60 text-blue-200'
                                : 'bg-[#131722] border-white/10 text-slate-400'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Strap Dimensions */}
                  <div className="space-y-2 pt-2 border-t border-white/5">
                    <span className="block text-[11px] text-slate-400">
                      Kích thước dây đeo ({unit})
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {strapPresets.map((p) => {
                        const active =
                          Math.abs(strapW - p.strapWidth) <= 1 &&
                          Math.abs(strapL - p.strapLength) <= 1;
                        return (
                          <button
                            key={p.label}
                            type="button"
                            onClick={() =>
                              onUpdateDimensions('lanyard', {
                                strapWidth: p.strapWidth,
                                strapLength: p.strapLength,
                              })
                            }
                            className={`px-2 py-1.5 text-[11px] font-medium rounded border text-left cursor-pointer ${
                              active
                                ? 'bg-blue-500/20 border-blue-400/60 text-blue-200'
                                : 'bg-[#121620] border-white/10 text-slate-300 hover:border-white/25'
                            }`}
                          >
                            {p.label}
                          </button>
                        );
                      })}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block space-y-1">
                        <span className="block text-[10px] text-slate-400">Bản dây ({unit})</span>
                        <input
                          type="number"
                          min={unit === 'px' ? 100 : 10}
                          max={unit === 'px' ? 400 : 40}
                          step={unit === 'px' ? 10 : 1}
                          value={strapW}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            if (val > 0) onUpdateDimensions('lanyard', { strapWidth: val });
                          }}
                          className="w-full px-2.5 py-1 text-xs font-mono tabular-nums text-white bg-[#121620] border border-white/10 rounded focus:outline-none focus:border-blue-400"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="block text-[10px] text-slate-400">Chiều dài ({unit})</span>
                        <input
                          type="number"
                          min={unit === 'px' ? 7000 : 700}
                          max={unit === 'px' ? 12000 : 1200}
                          step={unit === 'px' ? 100 : 10}
                          value={strapL}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            if (val > 0) onUpdateDimensions('lanyard', { strapLength: val });
                          }}
                          className="w-full px-2.5 py-1 text-xs font-mono tabular-nums text-white bg-[#121620] border border-white/10 rounded focus:outline-none focus:border-blue-400"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Strap Material */}
                  <div className="space-y-1.5 pt-2 border-t border-white/5">
                    <span className="block text-[11px] text-slate-400">Chất liệu dây đeo</span>
                    {spec.materialOptions.map((opt) => {
                      const selected = activeMaterial === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onUpdateMaterial('lanyard', opt.id)}
                          className={`w-full px-2.5 py-1.5 text-left rounded-md border transition-colors cursor-pointer ${
                            selected
                              ? 'bg-blue-500/15 border-blue-400/60 text-white'
                              : 'bg-[#121620] border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <div className="text-[11px] font-medium">{opt.label}</div>
                          <div className="text-[10px] text-slate-400">{opt.description}</div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* 1B. THẺ ĐEO (Separate Image, Dimensions, Material) */}
                <section className="space-y-3 p-3 bg-[#0b0d12] border border-white/10 rounded-xl">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-white">2. Phần Thẻ đeo</span>
                    <span className="font-mono text-[11px] text-slate-400">
                      {dims.width}×{dims.height} {unit}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => mainFileInputRef.current?.click()}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{activeArtwork ? 'Đổi ảnh thẻ đeo' : 'Tải ảnh thẻ đeo'}</span>
                    </button>
                    {activeArtwork && (
                      <button
                        type="button"
                        onClick={() => onUpdateArtwork('lanyard', null)}
                        title="Xóa ảnh thẻ đeo"
                        className="inline-flex items-center justify-center p-2 text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  {activeArtwork && (
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-[11px] text-slate-300">
                        <span className="truncate">{activeArtwork.fileName}</span>
                        <span className="font-mono text-slate-400 shrink-0">
                          {activeArtwork.width}×{activeArtwork.height}px
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {FIT_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              onUpdate({ imageFitMode: opt.id });
                              if (opt.id === 'auto_match') {
                                const r = activeArtwork.width / Math.max(1, activeArtwork.height);
                                onUpdateDimensions('lanyard', {
                                  height: Math.max(10, Math.round(dims.width / r)),
                                });
                              }
                            }}
                            className={`px-2 py-1 text-[11px] font-medium rounded border cursor-pointer ${
                              config.imageFitMode === opt.id
                                ? 'bg-blue-500/20 border-blue-400/60 text-blue-200'
                                : 'bg-[#131722] border-white/10 text-slate-400'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={handleMatchUploadedRatio}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-300 hover:text-white bg-[#131722] border border-white/10 rounded cursor-pointer"
                        >
                          <Maximize2 className="w-3 h-3" aria-hidden="true" />
                          <span>Khớp khung</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Card Dimensions */}
                  <div className="space-y-2 pt-2 border-t border-white/5">
                    <span className="block text-[11px] text-slate-400">
                      Kích thước thẻ đeo ({unit})
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {presets.map((preset) => {
                        const active =
                          Math.abs(dims.width - preset.width) <= 1 &&
                          Math.abs(dims.height - preset.height) <= 1;
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() =>
                              onUpdateDimensions('lanyard', {
                                width: preset.width,
                                height: preset.height,
                              })
                            }
                            className={`px-2 py-1.5 text-[11px] font-medium rounded border text-left cursor-pointer ${
                              active
                                ? 'bg-blue-500/20 border-blue-400/60 text-blue-200'
                                : 'bg-[#121620] border-white/10 text-slate-300 hover:border-white/25'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block space-y-1">
                        <span className="block text-[10px] text-slate-400">Rộng thẻ ({unit})</span>
                        <input
                          type="number"
                          min={unit === 'px' ? 200 : 30}
                          max={unit === 'px' ? 3000 : 250}
                          step={unit === 'px' ? 10 : 1}
                          value={dims.width}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            if (val > 0) onUpdateDimensions('lanyard', { width: val });
                          }}
                          className="w-full px-2.5 py-1 text-xs font-mono tabular-nums text-white bg-[#121620] border border-white/10 rounded focus:outline-none focus:border-blue-400"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="block text-[10px] text-slate-400">Cao thẻ ({unit})</span>
                        <input
                          type="number"
                          min={unit === 'px' ? 200 : 30}
                          max={unit === 'px' ? 3000 : 250}
                          step={unit === 'px' ? 10 : 1}
                          value={dims.height}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            if (val > 0) onUpdateDimensions('lanyard', { height: val });
                          }}
                          className="w-full px-2.5 py-1 text-xs font-mono tabular-nums text-white bg-[#121620] border border-white/10 rounded focus:outline-none focus:border-blue-400"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Card Material */}
                  <div className="space-y-1.5 pt-2 border-t border-white/5">
                    <span className="block text-[11px] text-slate-400">Chất liệu thẻ đeo</span>
                    {BADGE_CARD_MATERIALS.map((opt) => {
                      const selected = config.badgeCardMaterial === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onUpdate({ badgeCardMaterial: opt.id })}
                          className={`w-full px-2.5 py-1.5 text-left rounded-md border transition-colors cursor-pointer ${
                            selected
                              ? 'bg-blue-500/15 border-blue-400/60 text-white'
                              : 'bg-[#121620] border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <div className="text-[11px] font-medium">{opt.label}</div>
                          <div className="text-[10px] text-slate-400">{opt.description}</div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </>
            ) : (
              /* STANDARD PRODUCT UPLOAD (Backdrop / LED / Gate / Standee / Booth) */
              <section className="space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-300">
                    File thiết kế ({spec.shortLabel})
                  </span>
                  <span className="text-[11px] font-medium text-blue-300">
                    {config.colorMode === 'cmyk' ? 'CMYK' : 'RGB'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => mainFileInputRef.current?.click()}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {activeArtwork ? 'Thay file ảnh khác' : `Tải ảnh lên (${spec.shortLabel})`}
                    </span>
                  </button>
                  {activeArtwork && (
                    <button
                      type="button"
                      onClick={() => onUpdateArtwork(config.product, null)}
                      title="Xóa ảnh của hạng mục này"
                      className="inline-flex items-center justify-center p-2 text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {activeArtwork && (
                  <div className="p-2.5 bg-[#0b0d12] border border-white/10 rounded-lg space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-slate-200 truncate">{activeArtwork.fileName}</span>
                      <span className="font-mono text-slate-400 tabular-nums shrink-0">
                        {activeArtwork.width}×{activeArtwork.height}px
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {FIT_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            onUpdate({ imageFitMode: opt.id });
                            if (opt.id === 'auto_match') {
                              const r = activeArtwork.width / Math.max(1, activeArtwork.height);
                              onUpdateDimensions(config.product, {
                                height: Math.max(10, Math.round(dims.width / r)),
                              });
                            }
                          }}
                          className={`px-2 py-1 text-[11px] font-medium rounded border transition-colors cursor-pointer ${
                            config.imageFitMode === opt.id
                              ? 'bg-blue-500/20 border-blue-400/60 text-blue-200'
                              : 'bg-[#131722] border-white/10 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={handleMatchUploadedRatio}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-300 hover:text-white bg-[#131722] border border-white/10 rounded cursor-pointer"
                      >
                        <Maximize2 className="w-3 h-3" aria-hidden="true" />
                        <span>Khớp khung</span>
                      </button>
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* Quick Built-in Templates */}
            <section className="space-y-3 pt-3 border-t border-white/10">
              <span className="block text-xs font-medium text-slate-300">
                Mẫu nội dung có sẵn (khi chưa tải ảnh)
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {THEME_PRESETS.map((theme) => {
                  const active = config.themeId === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => onApplyTheme(theme)}
                      className={`inline-flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                        active
                          ? 'bg-white/10 border-blue-400/60 text-white'
                          : 'bg-[#0b0d12] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: theme.accentColor }}
                      />
                      <span className="truncate">{theme.name}</span>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2">
                <label className="block space-y-1">
                  <span className="block text-[11px] text-slate-400">Tên sự kiện / Chương trình</span>
                  <input
                    type="text"
                    value={config.eventName}
                    maxLength={32}
                    onChange={(e) => onUpdate({ eventName: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs text-white bg-[#0b0d12] border border-white/10 rounded-md focus:outline-none focus:border-blue-400"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="block text-[11px] text-slate-400">Chủ đề / Thông điệp</span>
                  <input
                    type="text"
                    value={config.subtitle}
                    maxLength={56}
                    onChange={(e) => onUpdate({ subtitle: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs text-white bg-[#0b0d12] border border-white/10 rounded-md focus:outline-none focus:border-blue-400"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="block text-[11px] text-slate-400">Thời gian & Địa điểm</span>
                  <input
                    type="text"
                    value={config.dateVenue}
                    maxLength={44}
                    onChange={(e) => onUpdate({ dateVenue: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs text-white bg-[#0b0d12] border border-white/10 rounded-md focus:outline-none focus:border-blue-400"
                  />
                </label>

                {isLanyard && (
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block space-y-1">
                      <span className="block text-[11px] text-slate-400">Loại thẻ</span>
                      <input
                        type="text"
                        value={config.passRole}
                        maxLength={16}
                        onChange={(e) => onUpdate({ passRole: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs text-white bg-[#0b0d12] border border-white/10 rounded-md focus:outline-none focus:border-blue-400"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="block text-[11px] text-slate-400">Tên khách mời</span>
                      <input
                        type="text"
                        value={config.attendeeName}
                        maxLength={22}
                        onChange={(e) => onUpdate({ attendeeName: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs text-white bg-[#0b0d12] border border-white/10 rounded-md focus:outline-none focus:border-blue-400"
                      />
                    </label>
                  </div>
                )}
              </div>
            </section>
          </>
        ) : (
          /* TAB 2: TẠO BẰNG AI */
          <section className="space-y-4">
            <div className="p-3 bg-[#0b0d12] border border-blue-500/25 rounded-xl space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white">
                  Tạo thiết kế AI cho {spec.shortLabel}
                </span>
                <span className="text-[11px] font-mono text-blue-300">
                  {isLanyard && lanyardAiTarget === 'strap'
                    ? `${strapL}×${strapW} ${unit}`
                    : `${dims.width}×${dims.height} ${unit}`}
                </span>
              </div>

              {isLanyard && (
                <div className="grid grid-cols-2 gap-1 p-1 bg-[#121620] rounded-lg border border-white/10">
                  <button
                    type="button"
                    onClick={() => setLanyardAiTarget('card')}
                    className={`py-1.5 text-[11px] font-semibold rounded transition-colors cursor-pointer ${
                      lanyardAiTarget === 'card'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Tạo cho Thẻ đeo
                  </button>
                  <button
                    type="button"
                    onClick={() => setLanyardAiTarget('strap')}
                    className={`py-1.5 text-[11px] font-semibold rounded transition-colors cursor-pointer ${
                      lanyardAiTarget === 'strap'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Tạo cho Dây đeo
                  </button>
                </div>
              )}

              <div className="space-y-1.5">
                <span className="block text-[11px] text-slate-400">Gợi ý phong cách nhanh</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {AI_STYLE_SUGGESTIONS.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => setAiPrompt(item.prompt)}
                      className="px-2.5 py-1.5 text-[11px] font-medium text-left text-slate-300 hover:text-white bg-[#131823] hover:bg-[#1a2232] border border-white/10 rounded-md transition-colors cursor-pointer"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block space-y-1">
                <span className="block text-[11px] text-slate-400">
                  Mô tả thiết kế bạn muốn AI tạo
                </span>
                <textarea
                  rows={4}
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="Ví dụ: Backdrop hội nghị công nghệ xanh, ánh sáng sân khấu dịu mắt, sang trọng..."
                  className="w-full px-3 py-2 text-xs text-white bg-[#121620] border border-white/10 rounded-lg focus:outline-none focus:border-blue-400 resize-none"
                />
              </label>

              <button
                type="button"
                disabled={aiLoading}
                onClick={handleGenerateAiDesign}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
              >
                {aiLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Đang tạo thiết kế bằng AI...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    <span>Tạo & Áp dụng lên Mockup 3D</span>
                  </>
                )}
              </button>

              {aiError && (
                <div className="p-2.5 text-[11px] text-rose-200 bg-rose-500/15 border border-rose-500/35 rounded-lg">
                  {aiError}
                </div>
              )}

              {lastAiPreview && (
                <div className="space-y-2 pt-2 border-t border-white/10">
                  <div className="flex items-center justify-between text-[11px] text-slate-300">
                    <span>Ảnh AI vừa tạo (đã gắn vào 3D)</span>
                    <button
                      type="button"
                      onClick={handleDownloadAiImage}
                      className="inline-flex items-center gap-1 text-blue-300 hover:text-blue-200 cursor-pointer"
                    >
                      <Download className="w-3 h-3" aria-hidden="true" />
                      <span>Tải ảnh</span>
                    </button>
                  </div>
                  <img
                    src={lastAiPreview}
                    alt="Xem trước thiết kế AI"
                    className="w-full max-h-36 object-contain rounded-md bg-[#090b10] border border-white/10"
                  />
                </div>
              )}
            </div>
          </section>
        )}

        {/* Shared Dimensions & Material Section (for non-lanyard products) */}
        {!isLanyard && (
          <section className="space-y-3 pt-3 border-t border-white/10">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-300">
                <Ruler className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                <span>Kích thước & Vật liệu</span>
              </span>
              <span className="font-mono text-[11px] text-slate-400">
                {dims.width}×{dims.height} {unit}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {presets.map((preset) => {
                const active =
                  Math.abs(dims.width - preset.width) <= 1 &&
                  Math.abs(dims.height - preset.height) <= 1;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      onUpdateDimensions(config.product, {
                        width: preset.width,
                        height: preset.height,
                      })
                    }
                    className={`px-2.5 py-1.5 text-[11px] font-medium rounded-md border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-blue-500/20 border-blue-400/60 text-blue-200'
                        : 'bg-[#0b0d12] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1">
                <span className="block text-[11px] text-slate-400">
                  Chiều rộng ({unit})
                </span>
                <input
                  type="number"
                  min={200}
                  max={12000}
                  step={10}
                  value={dims.width}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (val > 0) onUpdateDimensions(config.product, { width: val });
                  }}
                  className="w-full px-3 py-1.5 text-xs font-mono tabular-nums text-white bg-[#0b0d12] border border-white/10 rounded-md focus:outline-none focus:border-blue-400"
                />
              </label>

              <label className="block space-y-1">
                <span className="block text-[11px] text-slate-400">
                  Chiều cao ({unit})
                </span>
                <input
                  type="number"
                  min={200}
                  max={8000}
                  step={10}
                  value={dims.height}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (val > 0) onUpdateDimensions(config.product, { height: val });
                  }}
                  className="w-full px-3 py-1.5 text-xs font-mono tabular-nums text-white bg-[#0b0d12] border border-white/10 rounded-md focus:outline-none focus:border-blue-400"
                />
              </label>
            </div>

            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Chất liệu {spec.shortLabel}</span>
                <Palette className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              </div>
              {spec.materialOptions.map((opt) => {
                const selected = activeMaterial === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateMaterial(config.product, opt.id)}
                    className={`w-full px-3 py-2 text-left rounded-lg border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-blue-500/15 border-blue-400/60 text-white'
                        : 'bg-[#0b0d12] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="text-xs font-medium">{opt.label}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{opt.description}</div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Color Mode, Accent & Hardware */}
        <section className="space-y-3 pt-3 border-t border-white/10">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300 font-medium">Hệ màu hiển thị</span>
            <div className="flex items-center gap-1 bg-[#0b0d12] p-0.5 rounded border border-white/10">
              {(['cmyk', 'rgb'] as ColorMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onUpdate({ colorMode: mode })}
                  className={`px-2 py-0.5 text-[11px] font-semibold rounded transition-colors cursor-pointer ${
                    config.colorMode === mode
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {mode === 'cmyk' ? 'CMYK In ấn' : 'RGB Gốc'}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Màu nhấn thương hiệu</span>
              <span className="font-mono text-[11px] text-slate-300 uppercase">
                {config.accentColor}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {COLOR_SWATCHES.map((sw) => {
                const selected = config.accentColor.toLowerCase() === sw.hex.toLowerCase();
                return (
                  <button
                    key={sw.hex}
                    type="button"
                    title={sw.label}
                    onClick={() => onUpdate({ accentColor: sw.hex })}
                    className={`w-6 h-6 rounded-md transition-transform cursor-pointer ${
                      selected
                        ? 'ring-2 ring-white ring-offset-2 ring-offset-[#11151e] scale-110'
                        : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: sw.hex }}
                  />
                );
              })}
              <label className="relative w-6 h-6 rounded-md overflow-hidden border border-white/20 cursor-pointer shrink-0">
                <input
                  type="color"
                  value={config.accentColor}
                  onChange={(e) => onUpdate({ accentColor: e.target.value })}
                  className="absolute inset-0 w-10 h-10 -m-2 cursor-pointer"
                  aria-label="Chọn màu nhấn tùy ý"
                />
              </label>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs text-slate-400">Khung & Phụ kiện kim loại</span>
            <div className="grid grid-cols-3 gap-1.5">
              {HARDWARE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdate({ hardwareFinish: opt.id })}
                  className={`py-1.5 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                    config.hardwareFinish === opt.id
                      ? 'bg-white/15 border-white/40 text-white'
                      : 'bg-[#0b0d12] border-white/10 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Camera & Anti-Glare Studio Environment */}
        <section className="space-y-3 pt-3 border-t border-white/10">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-300">
              <Camera className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              <span>Góc máy & Không gian</span>
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {CAMERA_OPTIONS.map((cam) => (
              <button
                key={cam.id}
                type="button"
                onClick={() => onSelectCamera(cam.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                  config.cameraPreset === cam.id
                    ? 'bg-blue-500/20 border-blue-400/60 text-blue-200'
                    : 'bg-[#0b0d12] border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                {cam.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {STUDIO_OPTIONS.map((env) => (
              <button
                key={env.id}
                type="button"
                onClick={() => onUpdate({ studioEnv: env.id })}
                className={`px-2 py-1.5 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                  config.studioEnv === env.id
                    ? 'bg-white/15 border-white/40 text-white'
                    : 'bg-[#0b0d12] border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                {env.label}
              </button>
            ))}
          </div>

          <label className="block space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Tách lớp cấu tạo (Exploded)</span>
              <span className="font-mono tabular-nums text-blue-300">
                {Math.round(config.explodeAmount * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={config.explodeAmount}
              onChange={(e) => onUpdate({ explodeAmount: Number(e.target.value) })}
              className="studio-range w-full"
            />
          </label>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => onUpdate({ autoRotate: !config.autoRotate })}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                config.autoRotate
                  ? 'bg-blue-500/15 border-blue-400/50 text-blue-300'
                  : 'bg-[#0b0d12] border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Xoay 360°</span>
            </button>

            <button
              type="button"
              onClick={onReset}
              className="px-3 py-2 text-xs font-medium text-slate-300 hover:text-white bg-[#0b0d12] hover:bg-white/5 border border-white/10 rounded-lg transition-colors cursor-pointer"
            >
              Khôi phục gốc
            </button>
          </div>
        </section>
      </div>

      {/* Sidebar Footer Attribution */}
      <div className="px-4 py-3 border-t border-white/10 bg-[#0d1017] text-[11px] text-slate-400">
        <div>
          Website tạo bởi <strong className="text-slate-200 font-semibold">LATILO DESIGN</strong>
        </div>
        <div className="text-[10px] text-slate-500 mt-0.5">
          Phiên bản không giới hạn · Chuẩn CMYK chống chói
        </div>
      </div>
    </aside>
  );
}
