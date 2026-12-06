import { validateLayoutFileMeta } from '../domain/productionRules';
import type { LayoutAnexo } from '../domain/types';

const MAX_DIMENSION_PX = 1400;
const COMPRESSION_QUALITY = 0.82;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Não foi possível ler o arquivo selecionado.'));
      }
    };
    reader.onerror = () => reject(new Error('Erro ao ler o arquivo selecionado.'));
    reader.readAsDataURL(file);
  });
}

function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx < 0) return dataUrl.length;
  const base64Len = dataUrl.length - commaIdx - 1;
  return Math.round((base64Len * 3) / 4);
}

function inferMimeType(file: File, kind: 'image' | 'document'): string {
  if (file.type) return file.type;
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.docx')) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  if (lower.endsWith('.doc')) return 'application/msword';
  if (lower.endsWith('.xlsx')) {
    return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  }
  if (lower.endsWith('.xls')) return 'application/vnd.ms-excel';
  return kind === 'image' ? 'image/jpeg' : 'application/octet-stream';
}

function compressRasterImage(dataUrl: string, mimeType: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const { width, height } = img;
        const scale =
          width > MAX_DIMENSION_PX || height > MAX_DIMENSION_PX
            ? Math.min(MAX_DIMENSION_PX / width, MAX_DIMENSION_PX / height)
            : 1;

        const targetW = Math.max(1, Math.round(width * scale));
        const targetH = Math.max(1, Math.round(height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }

        // White background for transparent PNGs converted to JPEG when large
        const keepPng = mimeType === 'image/png' && estimateDataUrlBytes(dataUrl) < 300_000;
        const outputType = keepPng ? 'image/png' : 'image/jpeg';
        if (outputType === 'image/jpeg') {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, targetW, targetH);
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const compressed = canvas.toDataURL(outputType, COMPRESSION_QUALITY);
        // Keep whichever representation is smaller
        resolve(compressed.length < dataUrl.length ? compressed : dataUrl);
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

/**
 * Reads an image or document (such as PDF, DOC, XLS) from mobile or desktop,
 * validates type and size, and optimizes raster images for localStorage persistence.
 */
export async function processLayoutFile(file: File): Promise<LayoutAnexo> {
  const check = validateLayoutFileMeta({
    name: file.name,
    type: file.type,
    size: file.size,
  });

  if (!check.valid || !check.kind) {
    throw new Error(check.error ?? 'Arquivo inválido.');
  }

  const mimeType = inferMimeType(file, check.kind);
  const rawDataUrl = await readFileAsDataUrl(file);

  const shouldCompress =
    check.kind === 'image' && mimeType !== 'image/svg+xml' && mimeType !== 'image/gif';

  const finalDataUrl = shouldCompress
    ? await compressRasterImage(rawDataUrl, mimeType)
    : rawDataUrl;

  return {
    name: file.name,
    dataUrl: finalDataUrl,
    mimeType,
    sizeBytes: estimateDataUrlBytes(finalDataUrl),
    uploadedAt: new Date().toISOString(),
  };
}

export const processLayoutImageFile = processLayoutFile;
