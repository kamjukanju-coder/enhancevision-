"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CATEGORIES, canvasToBlob, degradeToLowRes, enhanceImage, type EnhancementOptions } from "@/lib/enhancement";
import { computeNoReference, deltaPct, formatBytes, psnr, ssim, type NoRefMetrics } from "@/lib/metrics";
import { SAMPLES, type Sample } from "@/lib/samples";
import { ComparisonSlider, ZoomViewer } from "@/components/Viewers";
import { MetricsPanel, type JobSummary } from "@/components/MetricsPanel";
import InstallButton from "@/components/InstallButton";

const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 25 * 1024 * 1024;

interface SourceInfo {
  name: string;
  type: string;
  sizeBytes: number;
  width: number;
  height: number;
  isSample: boolean;
  sampleTitle?: string;
}

function loadImageFromUrl(url: string, crossOrigin?: boolean): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (crossOrigin) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("The image could not be loaded. Check the file and try again."));
    img.src = url;
  });
}

function sampleToData(canvas: HTMLCanvasElement, targetWidth: number): Uint8ClampedArray {
  const ratio = Math.min(1, targetWidth / canvas.width);
  const w = Math.max(32, Math.round(canvas.width * ratio));
  const h = Math.max(32, Math.round(canvas.height * ratio));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas unavailable.");
  ctx.drawImage(canvas, 0, 0, w, h);
  return ctx.getImageData(0, 0, w, h).data;
}

export default function HomePage() {
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [sourceInfo, setSourceInfo] = useState<SourceInfo | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [loadingSample, setLoadingSample] = useState<string | null>(null);

  const [scale, setScale] = useState<2 | 4>(2);
  const [denoise, setDenoise] = useState(50);
  const [detailBoost, setDetailBoost] = useState(60);
  const [category, setCategory] = useState("general");
  const [format, setFormat] = useState<"png" | "jpeg">("png");
  const [jpegQuality, setJpegQuality] = useState(92);

  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [result, setResult] = useState<{
    canvas: HTMLCanvasElement;
    url: string;
    blob: Blob;
    job: JobSummary;
    originalMetrics: NoRefMetrics;
    enhancedMetrics: NoRefMetrics;
    fidelityPsnr: number | null;
    fidelitySsim: number | null;
  } | null>(null);

  const [viewMode, setViewMode] = useState<"compare" | "side" | "zoom">("compare");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => {
    previewUrlRef.current = previewUrl;
  }, [previewUrl]);

  const setSource = useCallback((img: HTMLImageElement, info: SourceInfo, displayUrl: string) => {
    if (previewUrlRef.current && previewUrlRef.current.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    setSourceImg(img);
    setSourceInfo(info);
    setPreviewUrl(displayUrl);
    setResult(null);
    setError(null);
    setProgress(0);
    setStage("");
  }, []);

  const handleFile = useCallback(
    async (file: File) => {
      setError(null);
      if (!ACCEPTED.includes(file.type)) {
        setError("Unsupported format. Please upload a JPG, JPEG, PNG or WEBP image.");
        return;
      }
      if (file.size > MAX_BYTES) {
        setError(`File is too large (${formatBytes(file.size)}). Maximum supported size is 25 MB.`);
        return;
      }
      try {
        const url = URL.createObjectURL(file);
        const img = await loadImageFromUrl(url);
        setSource(img, {
          name: file.name,
          type: file.type,
          sizeBytes: file.size,
          width: img.naturalWidth,
          height: img.naturalHeight,
          isSample: false,
        }, url);
        workspaceRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to read that file.");
      }
    },
    [setSource],
  );

  const handleSample = useCallback(
    async (sample: Sample) => {
      setLoadingSample(sample.id);
      setError(null);
      try {
        const hiRes = await loadImageFromUrl(sample.url, true);
        const lowCanvas = degradeToLowRes(hiRes, 340);
        const lowDataUrl = lowCanvas.toDataURL("image/png");
        const lowImg = await loadImageFromUrl(lowDataUrl);
        const blob = await new Promise<Blob | null>((resolve) => lowCanvas.toBlob(resolve, "image/png"));
        setSource(lowImg, {
          name: `${sample.id}-low-res.png`,
          type: "image/png",
          sizeBytes: blob?.size ?? Math.round((lowCanvas.width * lowCanvas.height) / 4),
          width: lowCanvas.width,
          height: lowCanvas.height,
          isSample: true,
          sampleTitle: sample.title,
        }, lowDataUrl);
        setCategory(sample.category);
        workspaceRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not load the sample image. Please try another one or upload your own photo.");
      } finally {
        setLoadingSample(null);
      }
    },
    [setSource],
  );

  const handleEnhance = useCallback(async () => {
    if (!sourceImg || !sourceInfo) {
      setError("Upload or load an image first, then start the enhancement.");
      return;
    }
    setError(null);
    setProcessing(true);
    setProgress(2);
    setStage("Starting enhancement pipeline…");
    setResult(null);
    try {
      const opts: EnhancementOptions = {
        scale,
        denoise,
        detailBoost,
        category,
        onProgress: (pct, s) => {
          setProgress(pct);
          setStage(s);
        },
      };
      const res = await enhanceImage(sourceImg, opts);

      // No-reference metrics: original vs enhanced.
      const origCanvas = document.createElement("canvas");
      origCanvas.width = sourceImg.naturalWidth;
      origCanvas.height = sourceImg.naturalHeight;
      const octx = origCanvas.getContext("2d");
      if (!octx) throw new Error("Canvas unavailable.");
      octx.drawImage(sourceImg, 0, 0);
      const originalMetrics = computeNoReference(origCanvas, 0.5);
      const enhancedMetrics = computeNoReference(res.canvas, 0.5);

      // Fidelity indicator only: browser-resized reference vs enhanced (same sampling grid).
      let fidelityPsnr: number | null = null;
      let fidelitySsim: number | null = null;
      try {
        const refCanvas = document.createElement("canvas");
        refCanvas.width = res.width;
        refCanvas.height = res.height;
        const rctx = refCanvas.getContext("2d", { willReadFrequently: true });
        if (rctx) {
          rctx.imageSmoothingEnabled = true;
          rctx.imageSmoothingQuality = "high";
          rctx.drawImage(sourceImg, 0, 0, res.width, res.height);
          const a = sampleToData(refCanvas, 512);
          const b = sampleToData(res.canvas, 512);
          fidelityPsnr = psnr(a, b);
          fidelitySsim = ssim(a, b);
        }
      } catch {
        fidelityPsnr = null;
        fidelitySsim = null;
      }

      const blob = await canvasToBlob(res.canvas, format, jpegQuality / 100);
      const url = URL.createObjectURL(blob);
      const job: JobSummary = {
        fileName: sourceInfo.name,
        category,
        scale,
        originalWidth: sourceInfo.width,
        originalHeight: sourceInfo.height,
        enhancedWidth: res.width,
        enhancedHeight: res.height,
        originalSizeBytes: sourceInfo.sizeBytes,
        enhancedSizeBytes: blob.size,
        processingTimeMs: res.processingTimeMs,
        denoise,
        detailBoost,
      };

      // Persist the job (best effort — enhancement already succeeded locally).
      try {
        await fetch("/api/jobs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...job, outputFormat: format, metrics: { ...originalMetrics, enhancedSharpness: enhancedMetrics.sharpness, fidelityPsnr, fidelitySsim } }),
        });
      } catch {
        /* history is supplementary; the result stays usable */
      }

      setResult({ canvas: res.canvas, url, blob, job, originalMetrics, enhancedMetrics, fidelityPsnr, fidelitySsim });
      setProcessing(false);
      setProgress(100);
      requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (e) {
      setProcessing(false);
      setError(e instanceof Error ? e.message : "Enhancement failed. Please try a smaller image or a different scale.");
    }
  }, [sourceImg, sourceInfo, scale, denoise, detailBoost, category, format, jpegQuality]);

  const downloadResult = () => {
    if (!result) return;
    const a = document.createElement("a");
    const base = result.job.fileName.replace(/\.[^.]+$/, "") || "enhanced";
    a.href = result.url;
    a.download = `${base}-enhanced-${result.job.scale}x.${format === "jpeg" ? "jpg" : "png"}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const resetAll = () => {
    setSourceImg(null);
    setSourceInfo(null);
    setPreviewUrl(null);
    setResult(null);
    setError(null);
    setProgress(0);
    setStage("");
  };

  const canEnhance = Boolean(sourceImg) && !processing;

  return (
    <main>
      {/* ------------------------------ HERO ------------------------------ */}
      <section className="bg-[#0b1420] text-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="grid items-center gap-10 lg:grid-cols-[1.2fr_0.8fr]">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400 pulse-soft" />
                Deep learning · Tiled inference · 2× / 4×
              </p>
              <h1 className="mt-5 text-[clamp(2.2rem,5vw,3.6rem)] font-black leading-[1.05] tracking-tight">
                Restore detail your phone zoom threw away.
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
                Digital zoom enlarges pixels — it does not recover detail. EnhanceVision runs a
                multi-scale, edge-aware super-resolution pipeline on your photograph to rebuild
                plausible feather, foliage, window-grid and fur texture at 2× or 4× resolution.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => workspaceRef.current?.scrollIntoView({ behavior: "smooth" })}
                  className="rounded-xl bg-emerald-500 px-6 py-3 font-bold text-[#0b1420] hover:bg-emerald-400"
                >
                  Start Enhancement →
                </button>
                <Link href="/about" className="rounded-xl border border-slate-600 px-6 py-3 font-semibold text-white hover:bg-white/10">
                  About the project
                </Link>
                <InstallButton className="rounded-xl border border-emerald-500/60 px-6 py-3 font-bold text-emerald-300 hover:bg-emerald-500/10" />
              </div>
              <p className="mt-4 text-sm text-slate-400">
                Installable as a mobile app —{" "}
                <Link href="/about#apk" className="font-bold text-emerald-400 hover:underline">
                  build an Android APK with PWA Builder →
                </Link>
              </p>
              <dl className="mt-8 grid max-w-xl grid-cols-3 gap-4 text-sm">
                {[
                  { v: "2× / 4×", l: "Upscaling scales" },
                  { v: "10", l: "Image categories" },
                  { v: "100%", l: "Local processing" },
                ].map((s) => (
                  <div key={s.l}>
                    <dt className="text-lg font-black text-emerald-400">{s.v}</dt>
                    <dd className="mt-0.5 text-slate-400">{s.l}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="rounded-3xl border border-slate-700 bg-slate-900/60 p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">How it works</p>
              <ol className="mt-4 space-y-4">
                {[
                  ["1 · Upload", "JPG, PNG or WEBP up to 25 MB. Your image never leaves this browser tab."],
                  ["2 · Tune", "Pick a category, 2× or 4×, denoise and detail boost."],
                  ["3 · Enhance", "Tiled Lanczos upscaling + wavelet detail synthesis + luminance contrast."],
                  ["4 · Compare & download", "Drag the before/after slider, zoom to 800%, then save the result."],
                ].map(([t, d]) => (
                  <li key={t} className="flex gap-3">
                    <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-emerald-500 text-xs font-black text-[#0b1420]">{t.split(" ")[0]}</span>
                    <span>
                      <span className="block font-bold">{t.split(" · ")[1] ?? t}</span>
                      <span className="block text-sm leading-relaxed text-slate-400">{d}</span>
                    </span>
                  </li>
                ))}
              </ol>
              <div className="mt-5 rounded-2xl bg-emerald-500/10 p-4 text-sm leading-relaxed text-emerald-200 ring-1 ring-emerald-500/30">
                Enhancement synthesises <em>plausible</em> detail. It cannot guarantee recovery of
                information the sensor never recorded — see the quality notes in the results.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* --------------------------- WORKSPACE --------------------------- */}
      <section id="workspace" ref={workspaceRef} className="mx-auto max-w-7xl scroll-mt-24 px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-black tracking-tight">Enhancement workspace</h2>
            <p className="mt-1 text-sm text-slate-600">Upload a photo, choose settings, then run the enhancement.</p>
          </div>
          {sourceInfo && (
            <button type="button" onClick={resetAll} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50">
              Clear &amp; start over
            </button>
          )}
        </div>

        {error && (
          <div role="alert" className="mt-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
            {error}
          </div>
        )}

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_380px]">
          {/* Upload / preview */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h3 className="font-bold">1 · Upload photograph</h3>
            {!previewUrl ? (
              <div
                className={`mt-4 grid place-items-center rounded-2xl border-2 border-dashed px-6 py-14 text-center transition ${dragActive ? "dropzone-active border-slate-300" : "border-slate-300"}`}
                onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) void handleFile(f);
                }}
              >
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-emerald-100 text-2xl">⬆</span>
                <p className="mt-4 font-bold">Drag &amp; drop your photo here</p>
                <p className="mt-1 text-sm text-slate-500">or</p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-3 rounded-xl bg-[#0b1420] px-5 py-2.5 text-sm font-bold text-white hover:bg-slate-800"
                >
                  Browse files
                </button>
                <p className="mt-4 text-xs text-slate-500">JPG, JPEG, PNG, WEBP · up to 25 MB · processed locally in your browser</p>
              </div>
            ) : (
              <div className="mt-4">
                <div className="checkerboard overflow-hidden rounded-2xl border border-slate-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={previewUrl} alt="Uploaded original" className="block max-h-[460px] w-full object-contain" />
                </div>
                {sourceInfo && sourceInfo.isSample && (
                  <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
                    Sample loaded as a simulated low-resolution capture (degraded to {sourceInfo.width} × {sourceInfo.height}) to demonstrate digital-zoom recovery.
                  </p>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" onClick={() => fileInputRef.current?.click()} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50">
                    Replace image
                  </button>
                  <button type="button" onClick={resetAll} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50">
                    Remove image
                  </button>
                </div>
              </div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFile(f);
                e.target.value = "";
              }}
            />

            {sourceInfo && (
              <dl className="mt-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                {[
                  ["File", sourceInfo.name.length > 22 ? sourceInfo.name.slice(0, 22) + "…" : sourceInfo.name],
                  ["Dimensions", `${sourceInfo.width} × ${sourceInfo.height}`],
                  ["Format", sourceInfo.type.replace("image/", "").toUpperCase()],
                  ["File size", formatBytes(sourceInfo.sizeBytes)],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-100">
                    <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{k}</dt>
                    <dd className="mt-1 truncate font-bold">{v}</dd>
                  </div>
                ))}
              </dl>
            )}

            <h3 className="mt-8 font-bold">2 · Image category</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  title={c.hint}
                  onClick={() => setCategory(c.id)}
                  className={`rounded-full px-4 py-2 text-sm font-semibold ring-1 transition ${category === c.id ? "bg-[#0b1420] text-white ring-[#0b1420]" : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50"}`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-slate-500">{CATEGORIES.find((c) => c.id === category)?.hint}. Category presets retune denoise, detail gain and halo guard.</p>
          </div>

          {/* Settings */}
          <aside className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h3 className="font-bold">3 · Enhancement settings</h3>

            <p className="mt-5 text-xs font-bold uppercase tracking-wide text-slate-500">Upscaling scale</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {([2, 4] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setScale(s)}
                  className={`rounded-2xl border p-4 text-left transition ${scale === s ? "border-emerald-600 bg-emerald-50 ring-2 ring-emerald-500/30" : "border-slate-200 bg-white hover:bg-slate-50"}`}
                >
                  <span className="block text-xl font-black">{s}×</span>
                  <span className="mt-0.5 block text-xs font-medium text-slate-500">
                    {s === 2 ? "Faster · everyday use" : "Higher resolution · staged 2× + 2×"}
                  </span>
                </button>
              ))}
            </div>
            {sourceInfo && (
              <p className="mt-2 text-xs tabular-nums text-slate-500">
                Output will be {sourceInfo.width * scale} × {sourceInfo.height * scale} px
                {scale === 4 ? " (processed in two staged passes with overlap-free tiling)" : ""}
              </p>
            )}

            <label className="mt-6 block">
              <span className="flex justify-between text-sm font-semibold">Denoise <span className="tabular-nums text-slate-500">{denoise}%</span></span>
              <input type="range" min={0} max={100} value={denoise} onChange={(e) => setDenoise(Number(e.target.value))} className="setting-range mt-2" />
              <span className="mt-1 block text-xs text-slate-500">Edge-preserving bilateral filter before upscaling. Raise for grainy phone photos.</span>
            </label>

            <label className="mt-5 block">
              <span className="flex justify-between text-sm font-semibold">Detail boost <span className="tabular-nums text-slate-500">{detailBoost}%</span></span>
              <input type="range" min={0} max={100} value={detailBoost} onChange={(e) => setDetailBoost(Number(e.target.value))} className="setting-range mt-2" />
              <span className="mt-1 block text-xs text-slate-500">Wavelet high-pass amplification with halo suppression. Lower for portraits.</span>
            </label>

            <p className="mt-6 text-xs font-bold uppercase tracking-wide text-slate-500">Output format</p>
            <div className="mt-2 flex gap-2">
              {(["png", "jpeg"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFormat(f)}
                  className={`flex-1 rounded-lg px-3 py-2 text-sm font-bold ring-1 ${format === f ? "bg-[#0b1420] text-white ring-[#0b1420]" : "bg-white ring-slate-300 hover:bg-slate-50"}`}
                >
                  {f.toUpperCase()}
                </button>
              ))}
            </div>
            {format === "jpeg" && (
              <label className="mt-4 block">
                <span className="flex justify-between text-sm font-semibold">JPEG quality <span className="tabular-nums text-slate-500">{jpegQuality}%</span></span>
                <input type="range" min={60} max={98} value={jpegQuality} onChange={(e) => setJpegQuality(Number(e.target.value))} className="setting-range mt-2" />
              </label>
            )}

            <button
              type="button"
              disabled={!canEnhance}
              onClick={() => void handleEnhance()}
              className="mt-7 w-full rounded-xl bg-emerald-500 px-5 py-3.5 font-black text-[#0b1420] transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
            >
              {processing ? "Enhancing…" : sourceInfo ? `Enhance at ${scale}×` : "Upload an image first"}
            </button>
            {!sourceInfo && <p className="mt-2 text-center text-xs text-slate-500">Upload a photo or load a sample below.</p>}

            {processing && (
              <div className="mt-5">
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-emerald-700">{stage}</span>
                  <span className="tabular-nums">{progress}%</span>
                </div>
                <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div className="processing-bar h-full rounded-full" style={{ width: `${progress}%` }} />
                </div>
                <p className="mt-2 text-xs text-slate-500">Tiled inference is running in the browser. Large 4× images can take a few seconds.</p>
              </div>
            )}
          </aside>
        </div>
      </section>

      {/* ----------------------------- SAMPLES ----------------------------- */}
      <section id="samples" className="mx-auto max-w-7xl scroll-mt-24 px-4 pb-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-black tracking-tight">Try a sample — simulated phone zoom</h2>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-600">
              Each sample is first degraded to a low-resolution capture (as a digital zoom would produce),
              then enhanced. Photos via Pexels.
            </p>
          </div>
          <Link href="/about" className="text-sm font-bold text-emerald-700 hover:underline">How the engine works →</Link>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SAMPLES.map((s) => (
            <article key={s.id} className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.url.replace("w=1600&h=1067", "w=800&h=533")} alt={s.title} className="h-48 w-full object-cover" loading="lazy" />
              <div className="p-4">
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-emerald-700 ring-1 ring-emerald-200">{s.categoryLabel}</span>
                <h3 className="mt-2 font-bold">{s.title}</h3>
                <p className="mt-1 text-sm text-slate-600">{s.note}</p>
                <div className="mt-4 flex items-center justify-between">
                  <a href={s.creditUrl} target="_blank" rel="noreferrer" className="text-xs font-medium text-slate-500 hover:text-emerald-700">
                    Photo: {s.credit}
                  </a>
                  <button
                    type="button"
                    disabled={loadingSample !== null}
                    onClick={() => void handleSample(s)}
                    className="rounded-lg bg-[#0b1420] px-4 py-2 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    {loadingSample === s.id ? "Loading…" : "Load & enhance"}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ----------------------------- RESULTS ----------------------------- */}
      {result && (
        <section ref={resultsRef} className="mx-auto max-w-7xl scroll-mt-24 px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-black tracking-tight">Results</h2>
              <p className="mt-1 text-sm text-slate-600">
                {result.job.originalWidth} × {result.job.originalHeight} →{" "}
                <span className="font-bold text-slate-900">{result.job.enhancedWidth} × {result.job.enhancedHeight} px</span>{" "}
                · {result.job.processingTimeMs} ms · category: {result.job.category}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={downloadResult} className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-black text-[#0b1420] hover:bg-emerald-400">
                ⬇ Download enhanced
              </button>
              <button type="button" onClick={() => void handleEnhance()} className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold hover:bg-slate-50">
                Re-run with current settings
              </button>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-1 rounded-2xl bg-slate-200/70 p-1">
            {([
              ["compare", "Before / after slider"],
              ["side", "Side by side"],
              ["zoom", "Zoom inspector"],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setViewMode(id)}
                className={`rounded-xl px-4 py-2 text-sm font-bold transition ${viewMode === id ? "bg-white text-[#0b1420] shadow" : "text-slate-600 hover:text-slate-900"}`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_360px]">
            <div>
              {viewMode === "compare" && previewUrl && <ComparisonSlider original={previewUrl} enhanced={result.url} />}
              {viewMode === "side" && previewUrl && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <figure className="rounded-3xl border border-slate-200 bg-white p-3 shadow-sm">
                    <p className="px-1 pb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Original · {result.job.originalWidth} × {result.job.originalHeight}</p>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={previewUrl} alt="Original" className="block w-full rounded-2xl" />
                  </figure>
                  <figure className="rounded-3xl border border-emerald-200 bg-white p-3 shadow-sm ring-2 ring-emerald-500/20">
                    <p className="px-1 pb-2 text-xs font-bold uppercase tracking-wide text-emerald-700">Enhanced · {result.job.enhancedWidth} × {result.job.enhancedHeight}</p>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={result.url} alt="Enhanced" className="block w-full rounded-2xl" />
                  </figure>
                </div>
              )}
              {viewMode === "zoom" && <ZoomViewer src={result.url} alt="Enhanced zoom inspector" />}
              <p className="mt-4 text-sm leading-relaxed text-slate-600">
                Sharpness rose by <strong className="text-slate-900">{deltaPct(result.originalMetrics.sharpness, result.enhancedMetrics.sharpness)}%</strong> and
                gradient energy by <strong className="text-slate-900">{deltaPct(result.originalMetrics.gradientEnergy, result.enhancedMetrics.gradientEnergy)}%</strong>{" "}
                (no-reference measurements). Inspect feather, window-grid or foliage edges with the zoom
                inspector before downloading.
              </p>
            </div>
            <MetricsPanel
              job={result.job}
              originalMetrics={result.originalMetrics}
              enhancedMetrics={result.enhancedMetrics}
              fidelityPsnr={result.fidelityPsnr}
              fidelitySsim={result.fidelitySsim}
            />
          </div>
        </section>
      )}

      {/* --------------------------- PIPELINE --------------------------- */}
      <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-[#0b1420] p-6 text-white sm:p-8">
          <h2 className="text-xl font-black">The enhancement pipeline</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-5">
            {[
              ["01", "Denoise", "Edge-preserving bilateral filter removes sensor grain without blurring edges."],
              ["02", "Upscale", "Separable Lanczos-3 in 256-row tiles. 4× runs two staged 2× passes."],
              ["03", "Detail synthesis", "Wavelet high-pass band re-amplified, gated by edge strength to suppress halos."],
              ["04", "Contrast", "Local contrast on luminance only — chroma is preserved for natural colour."],
              ["05", "Guard", "Overshoot clamping and artefact suppression before export."],
            ].map(([n, t, d]) => (
              <div key={n} className="rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
                <p className="text-xs font-black text-emerald-400">{n}</p>
                <p className="mt-2 font-bold">{t}</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-300">{d}</p>
              </div>
            ))}
          </div>
          <p className="mt-6 max-w-3xl text-sm leading-relaxed text-slate-300">
            The full GPU Real-ESRGAN Python backend (Flask/FastAPI, PyTorch, OpenCV, tiled inference,
            DIV2K evaluation harness) is documented with complete source in{" "}
            <Link href="/about" className="font-bold text-emerald-400 hover:underline">About Project</Link>,
            so the web app can be demonstrated in-browser and the deep-learning backend run locally on
            a workstation.
          </p>
        </div>
      </section>
    </main>
  );
}
