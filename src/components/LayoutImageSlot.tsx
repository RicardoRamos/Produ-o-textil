import { Download, ExternalLink, FileText, Maximize2, Trash2, Upload } from 'lucide-react';
import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  ATTACHMENT_FILE_ACCEPT,
  formatFileSize,
  getAttachmentExtensionLabel,
  isImageAttachment,
  isPdfAttachment,
} from '../domain/productionRules';
import type { LayoutAnexo } from '../domain/types';
import { processLayoutFile } from '../utils/imageAttachment';

interface LayoutImageSlotProps {
  id: string;
  label: string;
  emptyHint: string;
  attachment?: LayoutAnexo | null;
  linkUrl?: string;
  compact?: boolean;
  onAttach: (anexo: LayoutAnexo) => void;
  onRemoveAttachment: () => void;
  onPreview?: (anexo: LayoutAnexo) => void;
  onError?: (message: string) => void;
}

export function LayoutImageSlot({
  id,
  label,
  emptyHint,
  attachment,
  linkUrl,
  compact = false,
  onAttach,
  onRemoveAttachment,
  onPreview,
  onError,
}: LayoutImageSlotProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setLocalError(null);
    setIsProcessing(true);
    try {
      const processed = await processLayoutFile(file);
      onAttach(processed);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Não foi possível anexar o arquivo.';
      setLocalError(message);
      onError?.(message);
    } finally {
      setIsProcessing(false);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    void handleFile(e.target.files?.[0]);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    void handleFile(e.dataTransfer.files?.[0]);
  };

  const triggerPicker = () => {
    inputRef.current?.click();
  };

  const attachedIsImage = attachment ? isImageAttachment(attachment) : false;
  const attachedIsPdf = attachment ? isPdfAttachment(attachment) : false;
  const attachedExt = attachment ? getAttachmentExtensionLabel(attachment) : '';

  return (
    <div className="space-y-1.5 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-600 dark:text-slate-400">{label}</span>
        {attachment && (
          <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
            {attachedExt} · {formatFileSize(attachment.sizeBytes)}
          </span>
        )}
      </div>

      {/* Native file input supporting mobile gallery/camera/files & desktop explorer for images and documents (PDF, DOC, XLS) */}
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={ATTACHMENT_FILE_ACCEPT}
        onChange={handleInputChange}
        aria-label={`Anexar imagem ou documento de ${label}`}
        className="sr-only"
      />

      {attachment ? (
        <div className="border border-slate-200 dark:border-slate-700 rounded-md bg-slate-50/60 dark:bg-slate-800/60 overflow-hidden">
          <div className="flex items-center gap-3 p-2.5">
            {attachedIsImage ? (
              <button
                type="button"
                onClick={() => onPreview?.(attachment)}
                aria-label={`Ampliar imagem ${attachment.name}`}
                className={`relative shrink-0 overflow-hidden rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                  compact ? 'w-14 h-14' : 'w-20 h-16'
                }`}
              >
                <img
                  src={attachment.dataUrl}
                  alt={`${label} — ${attachment.name}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                {onPreview && (
                  <span className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/40 transition-colors flex items-center justify-center">
                    <Maximize2
                      className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                      aria-hidden="true"
                    />
                  </span>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onPreview?.(attachment)}
                aria-label={`Visualizar documento ${attachment.name}`}
                className={`relative shrink-0 rounded border flex flex-col items-center justify-center gap-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                  attachedIsPdf
                    ? 'border-red-200 dark:border-red-800/80 bg-red-50/80 dark:bg-red-950/50 text-red-700 dark:text-red-300 hover:bg-red-100/70 dark:hover:bg-red-900/60'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                } ${compact ? 'w-14 h-14' : 'w-20 h-16'}`}
              >
                <FileText className="w-5 h-5" aria-hidden="true" />
                <span className="text-[10px] font-mono font-semibold leading-none">
                  {attachedExt}
                </span>
              </button>
            )}

            <div className="flex-1 min-w-0 space-y-1.5">
              <p
                className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate"
                title={attachment.name}
              >
                {attachment.name}
              </p>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                {onPreview && (attachedIsImage || attachedIsPdf) && (
                  <button
                    type="button"
                    onClick={() => onPreview(attachment)}
                    className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
                  >
                    {attachedIsPdf ? 'Abrir PDF' : 'Ampliar'}
                  </button>
                )}
                {!attachedIsImage && (
                  <a
                    href={attachment.dataUrl}
                    download={attachment.name}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:underline whitespace-nowrap"
                  >
                    <Download className="w-3 h-3" aria-hidden="true" />
                    Baixar
                  </a>
                )}
                <button
                  type="button"
                  onClick={triggerPicker}
                  disabled={isProcessing}
                  className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:underline whitespace-nowrap"
                >
                  Trocar
                </button>
                <button
                  type="button"
                  onClick={onRemoveAttachment}
                  aria-label={`Remover arquivo de ${label}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-red-700 dark:text-red-400 hover:underline whitespace-nowrap"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                  Remover
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`border border-dashed rounded-md transition-colors ${
            isDragging
              ? 'border-blue-600 dark:border-blue-500 bg-blue-50/70 dark:bg-blue-950/40'
              : 'border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 hover:border-blue-400 dark:hover:border-blue-500 hover:bg-blue-50/30 dark:hover:bg-blue-950/30'
          }`}
        >
          <button
            type="button"
            onClick={triggerPicker}
            disabled={isProcessing}
            className={`w-full text-left flex items-center gap-3 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-60 ${
              compact ? 'px-3 py-2.5' : 'px-3.5 py-3'
            }`}
          >
            <span className="w-8 h-8 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-blue-700 dark:text-blue-400 shrink-0">
              <Upload className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold text-slate-800 dark:text-slate-100 leading-snug">
                {isProcessing ? 'Processando arquivo...' : 'Anexar imagem ou PDF'}
              </span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                {compact
                  ? `Celular ou PC · ${emptyHint}`
                  : `Celular, câmera ou PC · ${emptyHint}`}
              </span>
            </span>
          </button>

          {linkUrl && (
            <div className="mx-3 mb-2.5 pt-2 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono min-w-0">
              <ExternalLink
                className="w-3 h-3 shrink-0 text-slate-400 dark:text-slate-500"
                aria-hidden="true"
              />
              <span className="truncate" title={linkUrl}>
                {linkUrl}
              </span>
            </div>
          )}
        </div>
      )}

      {localError && (
        <p role="alert" className="text-[11px] font-medium text-red-700 dark:text-red-400">
          {localError}
        </p>
      )}
    </div>
  );
}
