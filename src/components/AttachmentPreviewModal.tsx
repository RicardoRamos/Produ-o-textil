import { Download, FileText, X } from 'lucide-react';
import { useEffect } from 'react';
import {
  formatFileSize,
  getAttachmentExtensionLabel,
  isImageAttachment,
  isPdfAttachment,
} from '../domain/productionRules';
import type { LayoutAnexo } from '../domain/types';
import { PdfCanvasViewer } from './PdfCanvasViewer';

interface AttachmentPreviewModalProps {
  title: string;
  subtitle?: string;
  anexo: LayoutAnexo | null;
  onClose: () => void;
}

export function AttachmentPreviewModal({
  title,
  subtitle,
  anexo,
  onClose,
}: AttachmentPreviewModalProps) {
  useEffect(() => {
    if (!anexo) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [anexo, onClose]);

  if (!anexo) return null;

  const isImg = isImageAttachment(anexo);
  const isPdf = isPdfAttachment(anexo);
  const extLabel = getAttachmentExtensionLabel(anexo);

  return (
    <div
      className="fixed inset-0 z-60 flex items-center justify-center bg-slate-950/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="attachment-preview-title"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2
              id="attachment-preview-title"
              className="text-sm font-semibold text-slate-900 dark:text-white truncate"
            >
              {title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {subtitle ? (
                <>
                  <strong className="font-semibold text-slate-800 dark:text-slate-200">
                    {subtitle}
                  </strong>{' '}
                  ·{' '}
                </>
              ) : null}
              {anexo.name} ({formatFileSize(anexo.sizeBytes)})
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={anexo.dataUrl}
              download={anexo.name}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Baixar
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar visualização do anexo"
              className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-slate-800 dark:hover:text-white rounded-md"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-slate-100 dark:bg-slate-950 flex flex-col items-center justify-center p-4 min-h-[320px]">
          {isImg ? (
            <img
              src={anexo.dataUrl}
              alt={`${title} — ${anexo.name}`}
              referrerPolicy="no-referrer"
              className="max-h-[72vh] max-w-full object-contain rounded border border-slate-200 dark:border-slate-800 bg-white"
            />
          ) : isPdf ? (
            <PdfCanvasViewer dataUrl={anexo.dataUrl} fileName={anexo.name} />
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-8 text-center max-w-sm space-y-3">
              <div className="w-12 h-12 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center mx-auto text-slate-600 dark:text-slate-300">
                <FileText className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-900 dark:text-white break-all">
                  {anexo.name}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Documento {extLabel} · {formatFileSize(anexo.sizeBytes)}
                </p>
              </div>
              <a
                href={anexo.dataUrl}
                download={anexo.name}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 dark:bg-blue-600 hover:bg-blue-800 dark:hover:bg-blue-500 rounded-md transition-colors"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Baixar documento
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
