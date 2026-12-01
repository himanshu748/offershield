export interface OcrProgress {
  status: string;
  progress: number;
}

export async function recognizeImageText(image: Blob, onProgress?: (progress: OcrProgress) => void): Promise<string> {
  const tesseract = await import('tesseract.js');
  const result = await tesseract.recognize(image, 'eng', {
    logger: (message: { status?: string; progress?: number }) => {
      onProgress?.({
        status: message.status ?? 'recognizing',
        progress: typeof message.progress === 'number' ? message.progress : 0,
      });
    },
  });
  return result.data.text.trim();
}
