import { ChevronLeft, ChevronRight, FileText, ZoomIn, ZoomOut } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { useEffect, useRef, useState } from 'react';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfCanvasViewerProps {
  dataUrl: string;
  fileName: string;
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 2.5;
const ZOOM_STEP = 0.25;

export function PdfCanvasViewer({ dataUrl, fileName }: PdfCanvasViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);

  const [numPages, setNumPages] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [isLoadingDoc, setIsLoadingDoc] = useState(true);
  const [isRenderingPage, setIsRenderingPage] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load PDF document from base64 dataUrl
  useEffect(() => {
    let cancelled = false;
    setIsLoadingDoc(true);
    setError(null);
    setNumPages(0);
    setPageNumber(1);
    setZoom(1);

    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;
    try {
      const bytes = dataUrlToUint8Array(dataUrl);
      loadingTask = pdfjsLib.getDocument({ data: bytes });
      loadingTask.promise
        .then((doc) => {
          if (cancelled) {
            void doc.cleanup();
            return;
          }
          pdfDocRef.current = doc;
          setNumPages(doc.numPages);
          setIsLoadingDoc(false);
        })
        .catch(() => {
          if (!cancelled) {
            setError('Não foi possível renderizar este arquivo PDF. Use o botão Baixar acima.');
            setIsLoadingDoc(false);
          }
        });
    } catch {
      setError('Arquivo PDF inválido ou corrompido. Use o botão Baixar acima.');
      setIsLoadingDoc(false);
    }

    return () => {
      cancelled = true;
      if (pdfDocRef.current) {
        void pdfDocRef.current.cleanup();
        pdfDocRef.current = null;
      }
      if (loadingTask) {
        void loadingTask.destroy();
      }
    };
  }, [dataUrl]);

  // Render current page onto canvas with crisp HiDPI scaling
  useEffect(() => {
    const doc = pdfDocRef.current;
    const canvas = canvasRef.current;
    if (!doc || !canvas || numPages === 0) return;

    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;
    setIsRenderingPage(true);

    doc
      .getPage(pageNumber)
      .then((page) => {
        if (cancelled) return;
        const baseViewport = page.getViewport({ scale: 1 });
        const availableWidth = Math.max(
          280,
          (containerRef.current?.clientWidth ?? 760) - 32
        );
        const fitScale = Math.min(1.6, availableWidth / baseViewport.width);
        const effectiveScale = Math.max(0.4, fitScale * zoom);

        const viewport = page.getViewport({ scale: effectiveScale });
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, viewport.width, viewport.height);

        renderTask = page.render({
          canvasContext: ctx,
          viewport,
          canvas,
        });

        return renderTask.promise;
      })
      .then(() => {
        if (!cancelled) {
          setIsRenderingPage(false);
        }
      })
      .catch((err: unknown) => {
        if (
          !cancelled &&
          !(err instanceof Error && err.name === 'RenderingCancelledException')
        ) {
          setError('Erro ao exibir esta página do PDF. Use o botão Baixar acima.');
          setIsRenderingPage(false);
        }
      });

    return () => {
      cancelled = true;
      if (renderTask) {
        renderTask.cancel();
      }
    };
  }, [numPages, pageNumber, zoom]);

  if (error) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-8 text-center max-w-sm space-y-2.5">
        <div className="w-11 h-11 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/80 flex items-center justify-center mx-auto text-red-700 dark:text-red-400">
          <FileText className="w-5 h-5" aria-hidden="true" />
        </div>
        <p className="text-sm font-semibold text-slate-900 dark:text-white break-all">{fileName}</p>
        <p className="text-xs text-slate-600 dark:text-slate-400">{error}</p>
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col gap-3">
      {/* Toolbar: Pagination + Zoom */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md text-xs">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
            disabled={isLoadingDoc || pageNumber <= 1}
            aria-label="Página anterior"
            className="p-1 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>
          <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200 px-1.5">
            {isLoadingDoc ? 'Carregando...' : `Página ${pageNumber} de ${numPages}`}
          </span>
          <button
            type="button"
            onClick={() => setPageNumber((p) => Math.min(numPages, p + 1))}
            disabled={isLoadingDoc || pageNumber >= numPages}
            aria-label="Próxima página"
            className="p-1 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(MIN_ZOOM, Number((z - ZOOM_STEP).toFixed(2))))}
            disabled={isLoadingDoc || zoom <= MIN_ZOOM}
            aria-label="Diminuir zoom"
            className="p-1 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ZoomOut className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            disabled={isLoadingDoc}
            className="px-2 py-0.5 font-mono tabular-nums text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded"
            title="Restaurar zoom para 100%"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(MAX_ZOOM, Number((z + ZOOM_STEP).toFixed(2))))}
            disabled={isLoadingDoc || zoom >= MAX_ZOOM}
            aria-label="Aumentar zoom"
            className="p-1 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ZoomIn className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Scrollable Canvas Stage */}
      <div
        ref={containerRef}
        className="w-full max-h-[64vh] overflow-auto bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-4 flex justify-center items-start"
      >
        {isLoadingDoc ? (
          <div className="py-16 text-xs text-slate-500 dark:text-slate-400">
            Renderizando documento PDF...
          </div>
        ) : (
          <div className="relative inline-block shadow-sm">
            <canvas
              ref={canvasRef}
              aria-label={`Conteúdo da página ${pageNumber} de ${fileName}`}
              className="block bg-white rounded-xs"
            />
            {isRenderingPage && (
              <div className="absolute inset-0 bg-white/60 flex items-center justify-center text-xs font-medium text-slate-600">
                Atualizando página...
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
