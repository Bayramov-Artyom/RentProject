import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import { projectRoot } from './env.js';
import { HttpError } from './db.js';

export const uploadsRoot = path.join(projectRoot, 'uploads', 'egrn');

if (!fs.existsSync(uploadsRoot)) {
  fs.mkdirSync(uploadsRoot, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsRoot),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ['.pdf', '.png', '.jpg', '.jpeg', '.webp'].includes(ext) ? ext : '.bin';
    cb(null, `${crypto.randomUUID()}${safeExt}`);
  },
});

function fileFilter(_req, file, cb) {
  const allowed = new Set([
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
  ]);
  if (!allowed.has(file.mimetype)) {
    cb(new HttpError(400, 'Выписка ЕГРН: допустимы PDF, JPG, PNG или WEBP'));
    return;
  }
  cb(null, true);
}

export const egrnUpload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
});

export function egrnPath(storageKey) {
  const resolved = path.resolve(uploadsRoot, path.basename(String(storageKey || '')));
  if (!resolved.startsWith(path.resolve(uploadsRoot))) {
    throw new HttpError(400, 'Некорректный путь к документу');
  }
  return resolved;
}

export function deleteEgrnFile(storageKey) {
  if (!storageKey) return;
  try {
    const filePath = egrnPath(storageKey);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch {
    /* ignore cleanup errors */
  }
}
