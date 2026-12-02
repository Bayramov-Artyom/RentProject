import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, formatDistanceToNow } from 'date-fns';
import { ru } from 'date-fns/locale';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(dateStr: string, fmt = 'dd.MM.yyyy HH:mm'): string {
  return format(new Date(dateStr), fmt, { locale: ru });
}

export function formatDateShort(dateStr: string): string {
  return format(new Date(dateStr), 'dd.MM.yyyy', { locale: ru });
}

// Локальная дата в формате YYYY-MM-DD для <input type="date">; toISOString сдвигает дату в UTC.
export function toDateInputValue(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export function formatTime(dateStr: string): string {
  return format(new Date(dateStr), 'HH:mm');
}

export function formatRelative(dateStr: string): string {
  return formatDistanceToNow(new Date(dateStr), { addSuffix: true, locale: ru });
}

export function formatPrice(price: number, currency = 'RUB'): string {
  if (price === 0) return 'Бесплатно';
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(price);
}

export function generateId(): string {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
}

export function generateSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[а-яё]/gi, (char) => {
      const map: Record<string, string> = {
        'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'е': 'e', 'ё': 'yo',
        'ж': 'zh', 'з': 'z', 'и': 'i', 'й': 'y', 'к': 'k', 'л': 'l', 'м': 'm',
        'н': 'n', 'о': 'o', 'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u',
        'ф': 'f', 'х': 'kh', 'ц': 'ts', 'ч': 'ch', 'ш': 'sh', 'щ': 'shch',
        'ъ': '', 'ы': 'y', 'ь': '', 'э': 'e', 'ю': 'yu', 'я': 'ya',
      };
      return map[char.toLowerCase()] || char;
    })
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function hashPassword(password: string): string {
  // Simple hash for client-side demo (in real app use bcrypt on server)
  let hash = 0;
  const str = password + 'rentslot_salt_2024';
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return 'hash_' + Math.abs(hash).toString(36);
}

export function verifyPassword(password: string, hash: string): boolean {
  return hashPassword(password) === hash;
}

export function getRentPriceLabel(rentType: string, price: number): string {
  const labels: Record<string, string> = {
    HOURLY: '/час',
    DAILY: '/день',
    WEEKLY: '/нед',
    MONTHLY: '/мес',
  };
  if (price === 0) return 'Бесплатно';
  return `${formatPrice(price)}${labels[rentType] || ''}`;
}
