import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { QrEyeStyle, QrFrameStyle } from '../types/menuverse';

interface QrCodeRendererProps {
  value: string;
  size?: number;
  fgColor?: string;
  bgColor?: string;
  eyeStyle?: QrEyeStyle;
  frameStyle?: QrFrameStyle;
  ctaText?: string;
  restaurantName?: string;
  tableLabel?: string;
  showLogo?: boolean;
  onDataUrlReady?: (dataUrl: string) => void;
}

export async function generateQrSvgString(params: {
  value: string;
  fgColor: string;
  bgColor: string;
  size?: number;
}): Promise<string> {
  return QRCode.toString(params.value, {
    type: 'svg',
    width: params.size || 512,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: {
      dark: params.fgColor,
      light: params.bgColor,
    },
  });
}

export async function generateQrPngDataUrl(params: {
  value: string;
  fgColor: string;
  bgColor: string;
  size?: number;
}): Promise<string> {
  return QRCode.toDataURL(params.value, {
    width: params.size || 1024,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: {
      dark: params.fgColor,
      light: params.bgColor,
    },
  });
}

export const QrCodeRenderer: React.FC<QrCodeRendererProps> = ({
  value,
  size = 200,
  fgColor = '#111827',
  bgColor = '#FFFFFF',
  eyeStyle = 'square',
  frameStyle = 'card',
  ctaText = 'Scan to Explore Menu',
  restaurantName,
  tableLabel,
  showLogo = true,
  onDataUrlReady,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    if (!canvasRef.current) return;
    setError(false);
    QRCode.toCanvas(
      canvasRef.current,
      value,
      {
        width: size,
        margin: 2,
        errorCorrectionLevel: 'H',
        color: {
          dark: fgColor,
          light: bgColor,
        },
      },
      (err) => {
        if (!active) return;
        if (err) {
          setError(true);
          return;
        }
        if (canvasRef.current && onDataUrlReady) {
          onDataUrlReady(canvasRef.current.toDataURL('image/png'));
        }
      }
    );
    return () => {
      active = false;
    };
  }, [value, size, fgColor, bgColor, onDataUrlReady]);

  const initials = (restaurantName || 'MV')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  const qrCore = (
    <div
      className="relative inline-flex items-center justify-center overflow-hidden"
      style={{
        backgroundColor: bgColor,
        borderRadius: eyeStyle === 'rounded' ? '14px' : '4px',
        padding: '8px',
      }}
    >
      {error ? (
        <div
          className="flex items-center justify-center text-xs text-zinc-500"
          style={{ width: size, height: size }}
        >
          Unable to render QR
        </div>
      ) : (
        <canvas
          ref={canvasRef}
          width={size}
          height={size}
          className={eyeStyle === 'rounded' ? 'rounded-lg block' : 'block'}
        />
      )}
      {showLogo && !error && (
        <div
          className="pointer-events-none absolute flex h-10 w-10 items-center justify-center border-2 border-white text-xs font-semibold tracking-tight text-white shadow-sm"
          style={{
            backgroundColor: fgColor,
            borderRadius: eyeStyle === 'rounded' ? '9999px' : '6px',
          }}
        >
          {initials}
        </div>
      )}
    </div>
  );

  if (frameStyle === 'none') {
    return qrCore;
  }

  if (frameStyle === 'banner') {
    return (
      <div className="inline-flex flex-col items-center overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
        <div className="p-4 flex flex-col items-center">
          {restaurantName && (
            <p className="mb-1 font-display text-sm font-semibold text-zinc-900">
              {restaurantName}
            </p>
          )}
          {tableLabel && (
            <p className="mb-2 text-xs font-medium text-zinc-500 tabular-nums">{tableLabel}</p>
          )}
          {qrCore}
        </div>
        <div
          className="w-full px-4 py-2.5 text-center text-xs font-semibold tracking-wide text-white"
          style={{ backgroundColor: fgColor }}
        >
          {ctaText || 'Scan to View Menu'}
        </div>
      </div>
    );
  }

  return (
    <div className="inline-flex flex-col items-center rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
      {restaurantName && (
        <p className="font-display text-sm font-semibold text-zinc-900">{restaurantName}</p>
      )}
      {tableLabel && (
        <p className="mt-0.5 text-xs font-medium text-zinc-500 tabular-nums">{tableLabel}</p>
      )}
      <div className="mt-3">{qrCore}</div>
      {ctaText && (
        <p className="mt-3 text-center text-xs font-medium text-zinc-600">{ctaText}</p>
      )}
    </div>
  );
};
