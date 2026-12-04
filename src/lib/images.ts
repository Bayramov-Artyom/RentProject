/** Сжимает фото с устройства до JPEG для быстрой загрузки каталога. */
export async function compressImageFile(
  file: File,
  options: { maxSide?: number; quality?: number; maxBytes?: number } = {},
): Promise<string> {
  const maxSide = options.maxSide ?? 1280;
  const quality = options.quality ?? 0.72;
  const maxBytes = options.maxBytes ?? 450_000;

  if (!file.type.startsWith('image/')) {
    throw new Error('Можно загружать только изображения');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('Файл слишком большой (макс. 12 МБ до сжатия)');
  }

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('Не удалось обработать изображение');
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  let q = quality;
  let dataUrl = canvas.toDataURL('image/jpeg', q);
  while (dataUrl.length * 0.75 > maxBytes && q > 0.4) {
    q -= 0.08;
    dataUrl = canvas.toDataURL('image/jpeg', q);
  }
  if (dataUrl.length * 0.75 > maxBytes) {
    throw new Error('Не удалось сжать фото до допустимого размера. Выберите другое изображение');
  }
  return dataUrl;
}
