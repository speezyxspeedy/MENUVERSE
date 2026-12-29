import React, { useState } from 'react';
import { jsPDF } from 'jspdf';
import { Copy, Download, ExternalLink, FileText, Trash2 } from 'lucide-react';
import { buildFullQrUrl, buildQrTargetPath } from '../lib/pricing';
import {
  MenuCategory,
  QrCodeRecord,
  QrEyeStyle,
  QrFrameStyle,
  QrType,
  Restaurant,
  RestaurantTable,
} from '../types/menuverse';
import {
  generateQrPngDataUrl,
  generateQrSvgString,
  QrCodeRenderer,
} from './QrCodeRenderer';

interface QrStudioPanelProps {
  restaurant: Restaurant;
  categories: MenuCategory[];
  tables: RestaurantTable[];
  qrCodes: QrCodeRecord[];
  onSaveQr: (
    qr: Omit<QrCodeRecord, 'id' | 'restaurantId' | 'scanCount' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteQr: (qrId: string) => Promise<void>;
  onNavigate: (to: string) => void;
}

export const QrStudioPanel: React.FC<QrStudioPanelProps> = ({
  restaurant,
  categories,
  tables,
  qrCodes,
  onSaveQr,
  onDeleteQr,
  onNavigate,
}) => {
  const [type, setType] = useState<QrType>('restaurant');
  const [label, setLabel] = useState('Main Dining Menu QR');
  const [tableId, setTableId] = useState(tables[0]?.id || '');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || '');
  const [promoCode, setPromoCode] = useState('WELCOME10');
  const [fgColor, setFgColor] = useState(restaurant.brandColor || '#0F766E');
  const [bgColor, setBgColor] = useState('#FFFFFF');
  const [eyeStyle, setEyeStyle] = useState<QrEyeStyle>('rounded');
  const [frameStyle, setFrameStyle] = useState<QrFrameStyle>('card');
  const [ctaText, setCtaText] = useState('Scan to Explore Our Menu');
  const [showLogo, setShowLogo] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const selectedTable = tables.find((t) => t.id === tableId);
  const targetPath = buildQrTargetPath({
    slug: restaurant.slug,
    type,
    tableNumber: type === 'table' ? selectedTable?.number : undefined,
    categoryId: type === 'category' ? categoryId : undefined,
    promoCode: type === 'promo' ? promoCode : undefined,
  });
  const fullUrl = buildFullQrUrl(targetPath);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveQr({
        type,
        label: label.trim() || 'Restaurant QR',
        targetPath,
        ...(type === 'table' && tableId ? { tableId } : {}),
        ...(type === 'category' && categoryId ? { categoryId } : {}),
        fgColor,
        bgColor,
        eyeStyle,
        frameStyle,
        ctaText: ctaText.trim() || 'Scan to View Menu',
        showLogo,
        active: true,
      });
    } finally {
      setSaving(false);
    }
  };

  const downloadPng = async (qr: { targetPath: string; fgColor: string; bgColor: string; label: string }) => {
    const dataUrl = await generateQrPngDataUrl({
      value: buildFullQrUrl(qr.targetPath),
      fgColor: qr.fgColor,
      bgColor: qr.bgColor,
      size: 1024,
    });
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `${restaurant.slug}-${qr.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    link.click();
  };

  const downloadSvg = async (qr: { targetPath: string; fgColor: string; bgColor: string; label: string }) => {
    const svg = await generateQrSvgString({
      value: buildFullQrUrl(qr.targetPath),
      fgColor: qr.fgColor,
      bgColor: qr.bgColor,
      size: 512,
    });
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${restaurant.slug}-${qr.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.svg`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const downloadPrintSheetPdf = async (list: QrCodeRecord[]) => {
    if (list.length === 0) return;
    setExportingPdf(true);
    try {
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const cols = 2;
      const cardW = 85;
      const cardH = 105;
      const marginX = 15;
      const marginY = 18;
      const gapX = 10;
      const gapY = 12;

      for (let i = 0; i < list.length; i++) {
        const slot = i % 4;
        if (i > 0 && slot === 0) pdf.addPage();
        const col = slot % cols;
        const row = Math.floor(slot / cols);
        const x = marginX + col * (cardW + gapX);
        const y = marginY + row * (cardH + gapY);

        const qr = list[i];
        const png = await generateQrPngDataUrl({
          value: buildFullQrUrl(qr.targetPath),
          fgColor: qr.fgColor,
          bgColor: qr.bgColor,
          size: 600,
        });

        pdf.setDrawColor(212, 212, 216);
        pdf.roundedRect(x, y, cardW, cardH, 4, 4);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(13);
        pdf.setTextColor(24, 24, 27);
        pdf.text(restaurant.name, x + cardW / 2, y + 12, { align: 'center' });

        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(10);
        pdf.setTextColor(113, 113, 122);
        pdf.text(qr.label, x + cardW / 2, y + 19, { align: 'center' });

        pdf.addImage(png, 'PNG', x + 15, y + 25, 55, 55);

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(9);
        pdf.setTextColor(15, 118, 110);
        pdf.text(qr.ctaText || 'Scan to Explore Menu', x + cardW / 2, y + 89, {
          align: 'center',
        });

        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(7);
        pdf.setTextColor(113, 113, 122);
        pdf.text(`menuverse.in${qr.targetPath}`, x + cardW / 2, y + 96, { align: 'center' });
      }

      pdf.save(`${restaurant.slug}-qr-print-sheet.pdf`);
    } finally {
      setExportingPdf(false);
    }
  };

  const copyLink = async (id: string, path: string) => {
    try {
      await navigator.clipboard.writeText(buildFullQrUrl(path));
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard errors in restricted frames
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-zinc-900">QR Code Studio</h2>
          <p className="mt-1 text-sm text-zinc-600">
            Generate permanent QR codes pointing to your live menu, tables, categories, or offers.
          </p>
        </div>
        {qrCodes.length > 0 && (
          <button
            onClick={() => downloadPrintSheetPdf(qrCodes)}
            disabled={exportingPdf}
            className="inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-60 cursor-pointer"
          >
            <FileText className="h-4 w-4" />
            {exportingPdf ? 'Generating PDF...' : `Download All QR Sheet (${qrCodes.length})`}
          </button>
        )}
      </div>

      {/* Studio Builder */}
      <div className="grid grid-cols-1 gap-8 rounded-xl border border-zinc-200 bg-white p-6 lg:grid-cols-12">
        <form onSubmit={handleSave} className="space-y-4 lg:col-span-7">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-zinc-700">QR Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as QrType)}
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none"
              >
                <option value="restaurant">Restaurant Full Menu</option>
                <option value="table">Table QR</option>
                <option value="category">Category QR</option>
                <option value="promo">Promotional QR</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-zinc-700">Label</label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none"
                placeholder="e.g., Table T-03 Stand"
              />
            </div>
          </div>

          {type === 'table' && (
            <div>
              <label className="text-xs font-medium text-zinc-700">Assign Table</label>
              <select
                value={tableId}
                onChange={(e) => {
                  setTableId(e.target.value);
                  const found = tables.find((t) => t.id === e.target.value);
                  if (found) {
                    setLabel(`${found.number}${found.label ? ` · ${found.label}` : ''}`);
                    setCtaText(`Order from Table ${found.number}`);
                  }
                }}
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none"
              >
                {tables.length === 0 ? (
                  <option value="">Create a table first</option>
                ) : (
                  tables.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.number} {t.label ? `· ${t.label}` : ''}
                    </option>
                  ))
                )}
              </select>
            </div>
          )}

          {type === 'category' && (
            <div>
              <label className="text-xs font-medium text-zinc-700">Target Category</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {type === 'promo' && (
            <div>
              <label className="text-xs font-medium text-zinc-700">Promo / Coupon Code</label>
              <input
                type="text"
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm font-mono uppercase outline-none"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <label className="text-xs font-medium text-zinc-700">QR Color</label>
              <input
                type="color"
                value={fgColor}
                onChange={(e) => setFgColor(e.target.value)}
                className="mt-1 h-9 w-full cursor-pointer rounded border border-zinc-300"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-zinc-700">Background</label>
              <input
                type="color"
                value={bgColor}
                onChange={(e) => setBgColor(e.target.value)}
                className="mt-1 h-9 w-full cursor-pointer rounded border border-zinc-300"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-zinc-700">Eye Style</label>
              <select
                value={eyeStyle}
                onChange={(e) => setEyeStyle(e.target.value as QrEyeStyle)}
                className="mt-1 w-full rounded-lg border border-zinc-300 px-2.5 py-2 text-sm outline-none"
              >
                <option value="rounded">Rounded</option>
                <option value="square">Square</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-zinc-700">Frame</label>
              <select
                value={frameStyle}
                onChange={(e) => setFrameStyle(e.target.value as QrFrameStyle)}
                className="mt-1 w-full rounded-lg border border-zinc-300 px-2.5 py-2 text-sm outline-none"
              >
                <option value="card">Card</option>
                <option value="banner">Banner</option>
                <option value="none">Minimal</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-zinc-700">Call-to-Action Text</label>
              <input
                type="text"
                value={ctaText}
                onChange={(e) => setCtaText(e.target.value)}
                maxLength={60}
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none"
              />
            </div>
            <label className="flex items-center gap-2 pt-6 text-sm text-zinc-700">
              <input
                type="checkbox"
                checked={showLogo}
                onChange={(e) => setShowLogo(e.target.checked)}
              />
              Show center monogram emblem
            </label>
          </div>

          <p className="font-mono text-xs text-zinc-500 break-all">
            Permanent target: {targetPath}
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-teal-700 px-5 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save QR Code'}
            </button>
            <button
              type="button"
              onClick={() => downloadPng({ targetPath, fgColor, bgColor, label })}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              PNG
            </button>
            <button
              type="button"
              onClick={() => downloadSvg({ targetPath, fgColor, bgColor, label })}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              SVG
            </button>
          </div>
        </form>

        <div className="flex flex-col items-center justify-center rounded-xl bg-zinc-50 p-6 lg:col-span-5">
          <QrCodeRenderer
            value={fullUrl}
            size={190}
            fgColor={fgColor}
            bgColor={bgColor}
            eyeStyle={eyeStyle}
            frameStyle={frameStyle}
            ctaText={ctaText}
            restaurantName={restaurant.name}
            tableLabel={type === 'table' ? selectedTable?.number : undefined}
            showLogo={showLogo}
          />
          <button
            onClick={() => onNavigate(targetPath)}
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-800 cursor-pointer"
          >
            Test target page
            <ExternalLink className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Saved QR Library */}
      <div>
        <h3 className="font-display text-lg font-semibold text-zinc-900">
          Saved QR Codes ({qrCodes.length})
        </h3>
        {qrCodes.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-500">
            No QR codes saved yet. Create your first customized QR code above.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {qrCodes.map((qr) => (
              <div
                key={qr.id}
                className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs text-zinc-500 capitalize">
                      {qr.type} · {qr.scanCount} scans
                    </p>
                    <h4 className="mt-0.5 truncate text-sm font-semibold text-zinc-900">
                      {qr.label}
                    </h4>
                  </div>
                  <button
                    onClick={() => onDeleteQr(qr.id)}
                    className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-red-600 cursor-pointer"
                    aria-label="Delete QR code"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="my-4 flex justify-center">
                  <QrCodeRenderer
                    value={buildFullQrUrl(qr.targetPath)}
                    size={120}
                    fgColor={qr.fgColor}
                    bgColor={qr.bgColor}
                    eyeStyle={qr.eyeStyle}
                    frameStyle="none"
                    showLogo={qr.showLogo}
                  />
                </div>

                <p className="truncate font-mono text-[11px] text-zinc-500">{qr.targetPath}</p>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3 text-xs">
                  <button
                    onClick={() => downloadPng(qr)}
                    className="font-medium text-zinc-700 hover:text-zinc-950 cursor-pointer"
                  >
                    PNG
                  </button>
                  <span className="text-zinc-300">·</span>
                  <button
                    onClick={() => downloadSvg(qr)}
                    className="font-medium text-zinc-700 hover:text-zinc-950 cursor-pointer"
                  >
                    SVG
                  </button>
                  <span className="text-zinc-300">·</span>
                  <button
                    onClick={() => downloadPrintSheetPdf([qr])}
                    className="font-medium text-zinc-700 hover:text-zinc-950 cursor-pointer"
                  >
                    PDF
                  </button>
                  <span className="text-zinc-300">·</span>
                  <button
                    onClick={() => copyLink(qr.id, qr.targetPath)}
                    className="inline-flex items-center gap-1 font-medium text-teal-700 hover:text-teal-800 cursor-pointer"
                  >
                    <Copy className="h-3 w-3" />
                    {copiedId === qr.id ? 'Copied' : 'Copy Link'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
