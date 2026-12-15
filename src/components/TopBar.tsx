import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Download, List } from 'lucide-react';
import {
  PRODUCT_ORDER,
  PRODUCT_SPECS,
  type DimensionUnit,
  type MockupProductType,
  type ProductDimensions,
} from '../types/mockup';

interface TopBarProps {
  activeProduct: MockupProductType;
  activeDimensions: ProductDimensions;
  dimensionUnit: DimensionUnit;
  onSelectProduct: (product: MockupProductType) => void;
  onExportPng: () => void;
}

export function TopBar({
  activeProduct,
  activeDimensions,
  dimensionUnit,
  onSelectProduct,
  onExportPng,
}: TopBarProps) {
  const [listOpen, setListOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const currentSpec = PRODUCT_SPECS[activeProduct];

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setListOpen(false);
      }
    };
    window.addEventListener('mousedown', onClickOutside);
    return () => window.removeEventListener('mousedown', onClickOutside);
  }, []);

  return (
    <header className="fixed top-0 left-0 right-0 z-30 flex items-center justify-between gap-8 px-6 py-2.5 bg-[#10131a]/95 border-b border-white/10">
      {/* Zone 1: LATILO DESIGN Brand Lockup */}
      <button
        type="button"
        onClick={() => onSelectProduct('backdrop')}
        className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded-sm"
      >
        <img
          src="/assets/aistudio/Artboard_1_20951216.png"
          alt="Logo LATILO DESIGN"
          referrerPolicy="no-referrer"
          className="w-8 h-8 rounded-md bg-white object-contain p-0.5 shrink-0"
        />
        <span className="font-display text-base font-bold tracking-tight text-white">
          LATILO DESIGN
        </span>
      </button>

      {/* Zone 2: Clean Product List Selector */}
      <div ref={menuRef} className="relative">
        <button
          type="button"
          onClick={() => setListOpen((o) => !o)}
          aria-expanded={listOpen}
          className="inline-flex items-center gap-2.5 px-3.5 py-1.5 text-sm font-medium text-white bg-[#171c26] hover:bg-[#1e2432] border border-white/15 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
        >
          <List className="w-4 h-4 text-blue-400" aria-hidden="true" />
          <span>{currentSpec.label}</span>
          <span className="hidden sm:inline text-xs font-mono tabular-nums text-slate-400">
            · {activeDimensions.width}×{activeDimensions.height} {dimensionUnit}
          </span>
          <ChevronDown
            className={`w-4 h-4 text-slate-400 transition-transform ${listOpen ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>

        {listOpen && (
          <div
            role="listbox"
            aria-label="Danh sách loại mockup 3D"
            className="absolute left-1/2 -translate-x-1/2 mt-2 w-[340px] sm:w-[390px] bg-[#121620] border border-white/15 rounded-xl shadow-2xl overflow-hidden py-1.5"
          >
            <div className="px-3.5 py-1.5 text-[11px] font-medium text-slate-400 border-b border-white/10">
              Chọn hạng mục hiển thị 3D
            </div>
            <ul className="divide-y divide-white/5 max-h-[65vh] overflow-y-auto">
              {PRODUCT_ORDER.map((id) => {
                const spec = PRODUCT_SPECS[id];
                const isActive = activeProduct === id;
                return (
                  <li key={id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onClick={() => {
                        onSelectProduct(id);
                        setListOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                        isActive ? 'bg-blue-600/20 text-white' : 'text-slate-300 hover:bg-white/5'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">{spec.label}</div>
                        <div className="text-xs text-slate-400 truncate mt-0.5">
                          {spec.presetsByUnit[dimensionUnit][0]?.label ?? spec.defaultRatioLabel}
                        </div>
                      </div>
                      {isActive && (
                        <Check className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>

      {/* Zone 3: Single Primary Action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onExportPng}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Xuất ảnh PNG</span>
        </button>
      </div>
    </header>
  );
}
