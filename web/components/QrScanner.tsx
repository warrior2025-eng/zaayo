"use client";
// Camera QR scanner: getUserMedia + jsQR (decodes frames from a canvas). Calls onResult once per code.
import jsQR from "jsqr";
import { Camera, CameraOff } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { Alert, Button } from "./ui";

export default function QrScanner({ onResult }: { onResult: (text: string) => void }) {
  const { t } = useI18n();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const [on, setOn] = useState(false);
  const [error, setError] = useState("");

  const stop = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    setOn(false);
  }, []);

  useEffect(() => stop, [stop]); // camera off when leaving the page

  const tick = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
      const w = video.videoWidth;
      const h = video.videoHeight;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(video, 0, 0, w, h);
        const code = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" });
        if (code?.data) {
          stop();
          onResult(code.data.trim());
          return;
        }
      }
    }
    rafRef.current = requestAnimationFrame(tick);
  }, [onResult, stop]);

  const start = async () => {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia) return setError(t("scan.unsupported"));
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      streamRef.current = stream;
      setOn(true);
      requestAnimationFrame(async () => {
        if (!videoRef.current) return;
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
        rafRef.current = requestAnimationFrame(tick);
      });
    } catch (e: any) {
      setError(e?.name === "NotAllowedError" ? t("scan.denied") : t("scan.unsupported"));
    }
  };

  return (
    <div className="space-y-3">
      {on && (
        <div className="relative overflow-hidden rounded-2xl bg-black">
          <video ref={videoRef} className="aspect-square w-full object-cover" muted playsInline />
          <div className="pointer-events-none absolute inset-8 rounded-2xl border-2 border-white/80" aria-hidden />
          <p className="absolute inset-x-0 bottom-2 text-center text-xs text-white/90">{t("scan.hint")}</p>
        </div>
      )}
      <canvas ref={canvasRef} className="hidden" />
      <Button type="button" variant="secondary" className="w-full" icon={on ? CameraOff : Camera} onClick={on ? stop : start} data-testid="scan-toggle">
        {on ? t("scan.stop") : t("scan.start")}
      </Button>
      {error && <Alert tone="amber">{error}</Alert>}
    </div>
  );
}
