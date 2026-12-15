import { useCallback, useEffect, useRef, useState } from 'react';
import { ControlSidebar } from './components/ControlSidebar';
import { TopBar } from './components/TopBar';
import { Viewport3D } from './components/Viewport3D';
import {
  convertAllDimensions,
  DEFAULT_DIMENSIONS_MM,
  DEFAULT_MATERIALS,
  EMPTY_ARTWORKS,
  THEME_PRESETS,
  type CameraPreset,
  type DimensionUnit,
  type MaterialFinish,
  type MockupConfig,
  type MockupProductType,
  type ProductDimensions,
  type ThemePreset,
  type UploadedArtwork,
} from './types/mockup';

const DEFAULT_THEME = THEME_PRESETS[0];

const INITIAL_CONFIG: MockupConfig = {
  product: 'backdrop',
  themeId: DEFAULT_THEME.id,
  eventName: DEFAULT_THEME.eventName,
  subtitle: DEFAULT_THEME.subtitle,
  dateVenue: DEFAULT_THEME.dateVenue,
  passRole: DEFAULT_THEME.passRole,
  attendeeName: DEFAULT_THEME.attendeeName,
  primaryColor: DEFAULT_THEME.primaryColor,
  accentColor: DEFAULT_THEME.accentColor,
  surfaceColor: DEFAULT_THEME.surfaceColor,
  materialsByProduct: { ...DEFAULT_MATERIALS },
  badgeCardMaterial: 'pvc_matte',
  hardwareFinish: 'brushed_silver',
  studioEnv: 'dark_studio',
  cameraPreset: 'hero',
  explodeAmount: 0,
  autoRotate: false,
  customArtworks: { ...EMPTY_ARTWORKS },
  lanyardStrapArtwork: null,
  lanyardStrapFitMode: 'cover',
  colorMode: 'cmyk',
  imageFitMode: 'auto_match',
  dimensionUnit: 'mm',
  dimensions: { ...DEFAULT_DIMENSIONS_MM },
};

export default function App() {
  const [config, setConfig] = useState<MockupConfig>(INITIAL_CONFIG);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [cameraRequestNonce, setCameraRequestNonce] = useState(0);
  const exportFnRef = useRef<(() => void) | null>(null);

  const handleUpdate = useCallback((patch: Partial<MockupConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSelectProduct = useCallback((product: MockupProductType) => {
    setConfig((prev) => ({
      ...prev,
      product,
      cameraPreset: 'hero',
      explodeAmount: 0,
    }));
    setCameraRequestNonce((n) => n + 1);
  }, []);

  const handleChangeUnit = useCallback((nextUnit: DimensionUnit) => {
    setConfig((prev) => {
      if (prev.dimensionUnit === nextUnit) return prev;
      return {
        ...prev,
        dimensionUnit: nextUnit,
        dimensions: convertAllDimensions(prev.dimensions, prev.dimensionUnit, nextUnit),
      };
    });
  }, []);

  const handleUpdateDimensions = useCallback(
    (product: MockupProductType, dimsPatch: Partial<ProductDimensions>) => {
      setConfig((prev) => ({
        ...prev,
        dimensions: {
          ...prev.dimensions,
          [product]: {
            ...prev.dimensions[product],
            ...dimsPatch,
          },
        },
      }));
    },
    [],
  );

  const handleUpdateMaterial = useCallback(
    (product: MockupProductType, finish: MaterialFinish) => {
      setConfig((prev) => ({
        ...prev,
        materialsByProduct: {
          ...prev.materialsByProduct,
          [product]: finish,
        },
      }));
    },
    [],
  );

  const handleUpdateArtwork = useCallback(
    (product: MockupProductType, artwork: UploadedArtwork | null) => {
      setConfig((prev) => ({
        ...prev,
        customArtworks: {
          ...prev.customArtworks,
          [product]: artwork,
        },
      }));
    },
    [],
  );

  const handleUpdateLanyardStrapArtwork = useCallback((artwork: UploadedArtwork | null) => {
    setConfig((prev) => ({
      ...prev,
      lanyardStrapArtwork: artwork,
    }));
  }, []);

  const handleApplyTheme = useCallback((theme: ThemePreset) => {
    setConfig((prev) => ({
      ...prev,
      themeId: theme.id,
      eventName: theme.eventName,
      subtitle: theme.subtitle,
      dateVenue: theme.dateVenue,
      passRole: theme.passRole,
      attendeeName: theme.attendeeName,
      primaryColor: theme.primaryColor,
      accentColor: theme.accentColor,
      surfaceColor: theme.surfaceColor,
    }));
  }, []);

  const handleSelectCamera = useCallback((preset: CameraPreset) => {
    setConfig((prev) => ({ ...prev, cameraPreset: preset }));
    setCameraRequestNonce((n) => n + 1);
  }, []);

  const handleReset = useCallback(() => {
    setConfig((prev) => ({
      ...INITIAL_CONFIG,
      product: prev.product,
      dimensionUnit: 'mm',
      dimensions: { ...DEFAULT_DIMENSIONS_MM },
      materialsByProduct: { ...DEFAULT_MATERIALS },
      customArtworks: { ...EMPTY_ARTWORKS },
      lanyardStrapArtwork: null,
      lanyardStrapFitMode: 'cover',
    }));
    setCameraRequestNonce((n) => n + 1);
  }, []);

  const handleRegisterExport = useCallback((fn: () => void) => {
    exportFnRef.current = fn;
  }, []);

  const handleExportPng = useCallback(() => {
    exportFnRef.current?.();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'h' || e.key === 'H') {
        setSidebarCollapsed((c) => !c);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="flex flex-col w-screen h-screen overflow-hidden bg-[#0f1219]">
      <TopBar
        activeProduct={config.product}
        activeDimensions={config.dimensions[config.product]}
        dimensionUnit={config.dimensionUnit}
        onSelectProduct={handleSelectProduct}
        onExportPng={handleExportPng}
      />

      <div className="flex flex-1 min-h-0 pt-[54px]">
        <main className="relative flex-1 min-w-0 h-full">
          <Viewport3D
            config={config}
            cameraRequestNonce={cameraRequestNonce}
            onRegisterExport={handleRegisterExport}
          />

          <div
            className={`fixed top-[66px] left-6 z-10 pointer-events-none select-none transition-opacity duration-200 ${
              sidebarCollapsed ? 'opacity-0' : 'opacity-100'
            }`}
          >
            <p
              className={`text-xs font-medium ${
                config.studioEnv === 'bright_expo' ? 'text-slate-600' : 'text-slate-400'
              }`}
            >
              Kéo chuột xoay 360° · Cuộn thu phóng · Chuột phải di chuyển
            </p>
          </div>
        </main>

        <ControlSidebar
          config={config}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          onUpdate={handleUpdate}
          onChangeUnit={handleChangeUnit}
          onUpdateDimensions={handleUpdateDimensions}
          onUpdateMaterial={handleUpdateMaterial}
          onUpdateArtwork={handleUpdateArtwork}
          onUpdateLanyardStrapArtwork={handleUpdateLanyardStrapArtwork}
          onApplyTheme={handleApplyTheme}
          onSelectCamera={handleSelectCamera}
          onReset={handleReset}
        />
      </div>
    </div>
  );
}
