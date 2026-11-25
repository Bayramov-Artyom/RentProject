export const ACTIVE_BOOKING_STATUSES = ['PENDING', 'CONFIRMED', 'AWAITING_PAYMENT', 'PAID'];
export const USER_CANCELLABLE_STATUSES = ['PENDING', 'CONFIRMED', 'AWAITING_PAYMENT'];

export const ROOM_TYPES = ['MEETING_ROOM', 'OFFICE', 'HALL', 'WAREHOUSE', 'STUDIO', 'OTHER'];
export const VISIBILITIES = ['PUBLIC', 'EMPLOYEES_ONLY', 'UNLISTED'];
export const RENT_TYPES = ['HOURLY', 'DAILY', 'WEEKLY', 'MONTHLY'];
export const ROOM_STATUSES = ['ACTIVE', 'INACTIVE'];
export const MEMBER_ROLES = ['OWNER', 'ADMIN', 'EMPLOYEE'];
export const ASSIGNABLE_ROLES = ['ADMIN', 'EMPLOYEE'];
export const PAYMENT_METHODS = ['ONSITE', 'INVOICE', 'BANK_TRANSFER', 'EXTERNAL_LINK', 'SBP_QR', 'MANUAL'];

export const BOOKING_STATUS_LABELS = {
  PENDING: 'Ожидает подтверждения',
  CONFIRMED: 'Подтверждено',
  AWAITING_PAYMENT: 'Ожидает оплату',
  PAID: 'Оплачено',
  COMPLETED: 'Завершено',
  CANCELLED: 'Отменено',
  REJECTED: 'Отклонено',
};

export const PAYMENT_METHOD_LABELS = {
  ONSITE: 'На месте',
  INVOICE: 'По счёту',
  BANK_TRANSFER: 'Банковский перевод',
  EXTERNAL_LINK: 'По внешней ссылке',
  SBP_QR: 'QR-код СБП',
  MANUAL: 'Другое',
};
