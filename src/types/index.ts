export type GlobalRole = 'GLOBAL_ADMIN' | 'USER';

export type OrgRole = 'OWNER' | 'ADMIN' | 'EMPLOYEE';
export type MemberStatus = 'INVITED' | 'ACTIVE' | 'BLOCKED';

export type RoomType = 'MEETING_ROOM' | 'OFFICE' | 'HALL' | 'WAREHOUSE' | 'STUDIO' | 'OTHER';
export type RoomVisibility = 'PUBLIC' | 'EMPLOYEES_ONLY' | 'UNLISTED';
export type RentType = 'HOURLY' | 'DAILY' | 'WEEKLY' | 'MONTHLY';
export type RoomStatus = 'ACTIVE' | 'INACTIVE';

export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'AWAITING_PAYMENT' | 'PAID' | 'COMPLETED' | 'CANCELLED' | 'REJECTED';
export type PaymentMethod = 'ONSITE' | 'INVOICE' | 'BANK_TRANSFER' | 'EXTERNAL_LINK' | 'SBP_QR' | 'MANUAL';
export type PaymentStatus = 'NOT_REQUIRED' | 'PENDING' | 'AWAITING' | 'PAID' | 'REFUNDED';

export type NotificationType = 'BOOKING_CREATED' | 'BOOKING_CONFIRMED' | 'BOOKING_REJECTED' | 'BOOKING_AWAITING_PAYMENT' | 'BOOKING_PAID' | 'BOOKING_CANCELLED';

export type ReviewRating = 1 | 2 | 3 | 4 | 5;
export type ReviewSort = 'newest' | 'highest' | 'lowest';

export interface User {
  id: string;
  email: string;
  passwordHash?: string;
  name: string;
  phone?: string;
  role: GlobalRole;
  createdAt: string;
  updatedAt: string;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  description?: string;
  logo?: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrganizationMember {
  id: string;
  organizationId: string;
  userId: string;
  role: OrgRole;
  invitedAt: string;
  joinedAt?: string;
  status: MemberStatus;
}

export interface Room {
  id: string;
  organizationId: string;
  name: string;
  slug: string;
  description: string;
  address: string;
  city: string;
  capacity: number;
  area?: number;
  roomType: RoomType;
  visibility: RoomVisibility;
  rentType: RentType;
  pricePerHour?: number;
  pricePerDay?: number;
  pricePerWeek?: number;
  pricePerMonth?: number;
  currency: string;
  minBookingDuration: number;
  maxBookingDuration?: number;
  status: RoomStatus;
  photos: RoomPhoto[];
  createdAt: string;
  updatedAt: string;
}

export interface RoomPhoto {
  id: string;
  roomId: string;
  url: string;
  sortOrder: number;
  createdAt: string;
}

export interface Booking {
  id: string;
  roomId: string;
  userId: string;
  organizationId: string;
  startsAt: string;
  endsAt: string;
  status: BookingStatus;
  paymentMethod?: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentInstructions?: string;
  paymentReference?: string;
  totalPrice: number;
  comment?: string;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  readAt?: string;
  createdAt: string;
}

export interface Review {
  id: string;
  roomId: string;
  userId: string;
  bookingId: string;
  rating: ReviewRating;
  text: string;
  createdAt: string;
}

export const REVIEW_SORT_LABELS: Record<ReviewSort, string> = {
  newest: 'Сначала новые',
  highest: 'Сначала высокие',
  lowest: 'Сначала низкие',
};

export interface Session {
  userId: string;
  email: string;
  role: GlobalRole;
}

export const ROOM_TYPE_LABELS: Record<RoomType, string> = {
  MEETING_ROOM: 'Переговорная',
  OFFICE: 'Офис',
  HALL: 'Конференц-зал',
  WAREHOUSE: 'Склад',
  STUDIO: 'Студия',
  OTHER: 'Другое',
};

export const RENT_TYPE_LABELS: Record<RentType, string> = {
  HOURLY: 'Почасовая',
  DAILY: 'Посуточная',
  WEEKLY: 'Понедельная',
  MONTHLY: 'Помесячная',
};

export const RENT_TYPE_UNITS: Record<RentType, string> = {
  HOURLY: 'час',
  DAILY: 'день',
  WEEKLY: 'неделя',
  MONTHLY: 'месяц',
};

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  PENDING: 'Ожидает подтверждения',
  CONFIRMED: 'Подтверждено',
  AWAITING_PAYMENT: 'Ожидает оплату',
  PAID: 'Оплачено',
  COMPLETED: 'Завершено',
  CANCELLED: 'Отменено',
  REJECTED: 'Отклонено',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  NOT_REQUIRED: 'Оплата не требуется',
  PENDING: 'Ожидает решения',
  AWAITING: 'Ожидает оплату',
  PAID: 'Оплачено',
  REFUNDED: 'Возвращено',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  ONSITE: 'На месте',
  INVOICE: 'По счёту',
  BANK_TRANSFER: 'Банковский перевод',
  EXTERNAL_LINK: 'По внешней ссылке',
  SBP_QR: 'QR-код СБП',
  MANUAL: 'Другое',
};

export const ORG_ROLE_LABELS: Record<OrgRole, string> = {
  OWNER: 'Владелец',
  ADMIN: 'Администратор',
  EMPLOYEE: 'Сотрудник',
};

export const VISIBILITY_LABELS: Record<RoomVisibility, string> = {
  PUBLIC: 'Публичное',
  EMPLOYEES_ONLY: 'Только для сотрудников',
  UNLISTED: 'Скрытое',
};
