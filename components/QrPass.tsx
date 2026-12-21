'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrPassProps {
  value: string;
  size?: number;
  label?: string;
}

export function QrPass({ value, size = 148, label }: QrPassProps) {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 1,
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch((err) => {
        console.error('QR generation failed:', err);
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  return (
    <div className="inline-flex flex-col items-center gap-2 rounded-[12px] bg-white p-3 mainline-surface">
      {dataUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={dataUrl}
          alt={label ? `QR pass for ${label}` : `Member QR pass ${value}`}
          width={size}
          height={size}
          className="block rounded-[6px]"
          referrerPolicy="no-referrer"
        />
      ) : (
        <div
          style={{ width: size, height: size }}
          className="rounded-[6px] bg-[#F5F5F7] animate-pulse"
          aria-hidden="true"
        />
      )}
      <span className="font-mono text-[11px] text-[#24292F] tracking-tight tabular-nums">
        {value}
      </span>
    </div>
  );
}
