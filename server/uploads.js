import multer from 'multer';
import { mkdirSync, unlink } from 'node:fs';
import { join, basename } from 'node:path';
import { randomUUID } from 'node:crypto';
import { config } from './config.js';
import { HttpError } from './http.js';

mkdirSync(config.uploadDir, { recursive: true });

const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

export const imageUpload = multer({
  storage: multer.diskStorage({
    destination: config.uploadDir,
    filename: (_req, file, cb) => cb(null, randomUUID() + EXT[file.mimetype]),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) =>
    EXT[file.mimetype] ? cb(null, true) : cb(new HttpError(400, 'Envie uma imagem JPG, PNG ou WEBP.')),
});

export const publicUrl = (file) => `/uploads/${file.filename}`;

/** Remove um arquivo enviado anteriormente (ignora URLs externas). */
export function removeUpload(url) {
  if (!url || !url.startsWith('/uploads/')) return;
  unlink(join(config.uploadDir, basename(url)), () => {});
}
