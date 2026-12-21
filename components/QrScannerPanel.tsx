'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, CameraOff, CheckCircle2, ImageUp, RefreshCw, X } from 'lucide-react';

interface QrScannerPanelProps {
  deskBranchName: string;
  onScan: (decodedText: string) => void;
  onClose: () => void;
}

export function QrScannerPanel({ deskBranchName, onScan, onClose }: QrScannerPanelProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastScanRef = useRef<{ value: string; at: number }>({ value: '', at: 0 });
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraState, setCameraState] = useState<'starting' | 'active' | 'error'>('starting');
  const [cameraError, setCameraError] = useState('');
  const [cameraAttempt, setCameraAttempt] = useState(0);
  const [lastDetected, setLastDetected] = useState('');
  const [uploadStatus, setUploadStatus] = useState('');

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const emitDetection = useCallback(
    (rawValue: string) => {
      const cleaned = rawValue.trim();
      if (!cleaned) return;
      const now = Date.now();
      if (
        lastScanRef.current.value === cleaned &&
        now - lastScanRef.current.at < 2500
      ) {
        return;
      }
      lastScanRef.current = { value: cleaned, at: now };
      setLastDetected(cleaned);
      onScan(cleaned);
    },
    [onScan],
  );

  useEffect(() => {
    let active = true;

    async function initCamera() {
      stopCamera();
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        if (!active) return;
        setCameraState('error');
        setCameraError(
          'Camera access is unavailable in this browser. Upload a member QR pass image or use a USB QR scanner.',
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 640 },
            height: { ideal: 480 },
          },
          audio: false,
        });

        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) {
          stopCamera();
          return;
        }
        video.srcObject = stream;
        await video.play();
        if (!active) {
          stopCamera();
          return;
        }
        setCameraState('active');

        let lastFrameTick = 0;
        const scanLoop = (ts: number) => {
          if (!active || !streamRef.current) return;
          if (ts - lastFrameTick >= 120) {
            lastFrameTick = ts;
            const vid = videoRef.current;
            const canvas = canvasRef.current;
            if (vid && canvas && vid.readyState >= 2 && vid.videoWidth > 0 && vid.videoHeight > 0) {
              canvas.width = vid.videoWidth;
              canvas.height = vid.videoHeight;
              const ctx = canvas.getContext('2d', { willReadFrequently: true });
              if (ctx) {
                ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
                const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
                  inversionAttempts: 'dontInvert',
                });
                if (decoded?.data) {
                  emitDetection(decoded.data);
                }
              }
            }
          }
          rafRef.current = requestAnimationFrame(scanLoop);
        };
        rafRef.current = requestAnimationFrame(scanLoop);
      } catch (err: unknown) {
        stopCamera();
        if (!active) return;
        setCameraState('error');
        const name = err instanceof Error ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setCameraError(
            'Camera permission was denied. Allow camera access or scan a member QR image below.',
          );
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setCameraError(
            'No webcam detected on this device. Upload a customer QR image or scan with a USB QR reader.',
          );
        } else {
          setCameraError(
            'Unable to start live camera feed. You can still upload a customer QR image or enter the QR token.',
          );
        }
      }
    }

    void initCamera();
    return () => {
      active = false;
      stopCamera();
    };
  }, [cameraAttempt, emitDetection, stopCamera]);

  function handleRetryCamera() {
    setCameraState('starting');
    setCameraError('');
    setCameraAttempt((n) => n + 1);
  }

  function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadStatus('Reading QR pass image...');

    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'attemptBoth',
        });
        if (decoded?.data) {
          setUploadStatus(`Decoded QR: ${decoded.data}`);
          emitDetection(decoded.data);
        } else {
          setUploadStatus('No valid QR code found in that image. Try a clearer member pass screenshot.');
        }
      };
      img.onerror = () => {
        setUploadStatus('Could not read the selected image file.');
      };
      img.src = String(reader.result ?? '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  return (
    <div
      data-testid="qr-scanner-panel"
      className="mb-4 rounded-[14px] border border-[#2667FF]/30 bg-[#FAFAFA] p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-black flex items-center gap-1.5">
            <Camera className="h-4 w-4 text-[#2667FF] shrink-0" />
            <span>Live customer QR scanner · {deskBranchName}</span>
          </p>
          <p className="text-[12px] text-[#737373]">
            Point a member&apos;s digital QR pass at the camera or upload a QR screenshot for instant check-in.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            stopCamera();
            onClose();
          }}
          aria-label="Close QR scanner"
          className="mainline-btn-outline flex h-8 w-8 items-center justify-center rounded-[8px] shrink-0"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
        <div className="sm:col-span-7 relative overflow-hidden rounded-[12px] bg-black aspect-[4/3] flex items-center justify-center">
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className={`h-full w-full object-cover ${cameraState === 'active' ? 'block' : 'hidden'}`}
          />
          {cameraState === 'active' && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
            >
              <div className="h-40 w-40 rounded-[12px] border-2 border-[#2667FF] shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
            </div>
          )}

          {cameraState === 'starting' && (
            <p className="px-4 text-center text-[12px] text-white/80">
              Starting front-desk camera...
            </p>
          )}

          {cameraState === 'error' && (
            <div className="px-4 py-5 text-center space-y-2.5">
              <CameraOff className="h-6 w-6 text-white/70 mx-auto" />
              <p className="text-[12px] leading-[1.45] text-white/85">{cameraError}</p>
              <button
                type="button"
                onClick={handleRetryCamera}
                className="inline-flex h-8 items-center gap-1.5 rounded-[8px] bg-white/15 px-3 text-[12px] font-medium text-white hover:bg-white/25"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry camera
              </button>
            </div>
          )}
          <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
        </div>

        <div className="sm:col-span-5 space-y-3">
          <div className="rounded-[12px] bg-white border border-black/[0.08] p-3.5 space-y-2.5">
            <p className="text-[12px] font-medium text-black">Scan QR from image file</p>
            <p className="text-[12px] text-[#737373]">
              Works without a webcam — upload a member&apos;s QR pass PNG/JPG to verify and check in.
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="sr-only"
              aria-label="Upload customer QR pass image"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mainline-btn-outline inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-[10px] px-3 text-[12px] font-medium"
            >
              <ImageUp className="h-3.5 w-3.5" />
              Upload QR pass image
            </button>
            {uploadStatus && (
              <p role="status" className="text-[11px] text-[#24292F] break-all">
                {uploadStatus}
              </p>
            )}
          </div>

          {lastDetected && (
            <div className="rounded-[10px] bg-emerald-50 px-3 py-2 text-[12px] text-[#16A34A] flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span className="font-mono truncate">Last scanned: {lastDetected}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
