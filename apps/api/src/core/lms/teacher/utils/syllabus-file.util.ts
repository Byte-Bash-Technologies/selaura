import { BadRequestException } from '@nestjs/common';

/**
 * Minimal structural shape of a multer upload (Selaura has no @types/multer).
 * Mirrors the fields of Express.Multer.File used by the legacy util.
 */
export interface SyllabusUploadFile {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

const MAX_BYTES = 10 * 1024 * 1024;

const TEXT_MIMES = new Set([
  'text/plain',
  'text/markdown',
  'application/octet-stream',
]);

const IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

export function isSyllabusImage(file: SyllabusUploadFile): boolean {
  const name = file.originalname.toLowerCase();
  return IMAGE_MIMES.has(file.mimetype) || /\.(jpe?g|png|webp|gif)$/.test(name);
}

async function loadPdfParse(): Promise<(buffer: Buffer) => Promise<{ text?: string }>> {
  try {
    const mod: any = await import('pdf-parse' as any);
    const fn = mod?.default ?? mod;
    if (typeof fn !== 'function') throw new Error('unexpected pdf-parse shape');
    return fn;
  } catch {
    throw new BadRequestException(
      'syllabus text extraction dependency not installed: pdf-parse is required to parse PDF syllabi',
    );
  }
}

async function loadMammoth(): Promise<{
  extractRawText: (input: { buffer: Buffer }) => Promise<{ value?: string }>;
}> {
  try {
    const mod: any = await import('mammoth' as any);
    const mammoth = mod?.default ?? mod;
    if (!mammoth || typeof mammoth.extractRawText !== 'function') {
      throw new Error('unexpected mammoth shape');
    }
    return mammoth;
  } catch {
    throw new BadRequestException(
      'syllabus text extraction dependency not installed: mammoth is required to parse DOCX syllabi',
    );
  }
}

export async function extractSyllabusText(
  file: SyllabusUploadFile,
  visionExtract?: (buffer: Buffer, mimeType: string) => Promise<string>,
): Promise<string> {
  if (!file?.buffer?.length) {
    throw new BadRequestException('Syllabus file is required');
  }

  if (file.size > MAX_BYTES) {
    throw new BadRequestException('Syllabus file must be 10 MB or smaller');
  }

  const name = file.originalname.toLowerCase();

  if (isSyllabusImage(file)) {
    if (!visionExtract) {
      throw new BadRequestException(
        'Image syllabus requires AI vision extraction',
      );
    }
    return visionExtract(file.buffer, file.mimetype || 'image/jpeg');
  }

  if (file.mimetype === 'application/pdf' || name.endsWith('.pdf')) {
    const pdfParse = await loadPdfParse();
    const parsed = await pdfParse(file.buffer);
    const text = parsed.text?.trim();
    if (!text || text.length < 50) {
      throw new BadRequestException(
        'Could not extract enough text from the PDF syllabus',
      );
    }
    return text;
  }

  if (
    file.mimetype ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    name.endsWith('.docx')
  ) {
    const mammoth = await loadMammoth();
    const result = await mammoth.extractRawText({ buffer: file.buffer });
    const text = result.value?.trim();
    if (!text || text.length < 50) {
      throw new BadRequestException(
        'Could not extract enough text from the DOCX syllabus',
      );
    }
    return text;
  }

  if (
    TEXT_MIMES.has(file.mimetype) ||
    name.endsWith('.txt') ||
    name.endsWith('.md')
  ) {
    const text = file.buffer.toString('utf-8').trim();
    if (text.length < 50) {
      throw new BadRequestException(
        'Syllabus file must contain at least 50 characters',
      );
    }
    return text;
  }

  throw new BadRequestException(
    'Unsupported file type. Upload PDF, DOCX, TXT, MD, or an image of your syllabus',
  );
}
