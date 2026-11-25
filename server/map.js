export function iso(value) {
  if (!value) return undefined;
  return new Date(value).toISOString();
}

export function num(value) {
  if (value == null || value === '') return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

export function mapUser(row, { includeEmail = false, includePhone = false } = {}) {
  if (!row) return null;
  const user = {
    id: row.id,
    email: includeEmail ? row.email : '',
    name: row.name,
    role: row.role,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
  if (includePhone && row.phone) user.phone = row.phone;
  return user;
}

export function mapOrganization(row) {
  const org = {
    id: row.id,
    name: row.name,
    slug: row.slug,
    ownerId: row.owner_id,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
  if (row.description) org.description = row.description;
  if (row.logo) org.logo = row.logo;
  return org;
}

export function mapMember(row) {
  const member = {
    id: row.id,
    organizationId: row.organization_id,
    userId: row.user_id,
    role: row.role,
    status: row.status,
    invitedAt: iso(row.invited_at),
  };
  if (row.joined_at) member.joinedAt = iso(row.joined_at);
  return member;
}

export function mapPhoto(row) {
  return {
    id: row.id,
    roomId: row.room_id,
    url: row.url,
    sortOrder: row.sort_order,
    createdAt: iso(row.created_at),
  };
}

export function mapRoom(row, photos = []) {
  const room = {
    id: row.id,
    organizationId: row.organization_id,
    name: row.name,
    slug: row.slug,
    description: row.description || '',
    address: row.address,
    city: row.city,
    capacity: Number(row.capacity),
    roomType: row.room_type,
    visibility: row.visibility,
    rentType: row.rent_type,
    currency: row.currency,
    minBookingDuration: Number(row.min_booking_duration),
    status: row.status,
    photos: photos.map(mapPhoto),
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
  const area = num(row.area);
  if (area != null) room.area = area;
  const hour = num(row.price_per_hour);
  const day = num(row.price_per_day);
  const week = num(row.price_per_week);
  const month = num(row.price_per_month);
  if (hour != null) room.pricePerHour = hour;
  if (day != null) room.pricePerDay = day;
  if (week != null) room.pricePerWeek = week;
  if (month != null) room.pricePerMonth = month;
  if (row.max_booking_duration != null) room.maxBookingDuration = Number(row.max_booking_duration);
  return room;
}

export function mapBooking(row, full) {
  const booking = {
    id: row.id,
    roomId: row.room_id,
    organizationId: row.organization_id,
    userId: full ? row.user_id : '',
    startsAt: iso(row.starts_at),
    endsAt: iso(row.ends_at),
    status: row.status,
    paymentStatus: full ? row.payment_status : 'NOT_REQUIRED',
    totalPrice: full ? Number(row.total_price) : 0,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
  if (!full) return booking;
  if (row.payment_method) booking.paymentMethod = row.payment_method;
  if (row.payment_instructions) booking.paymentInstructions = row.payment_instructions;
  if (row.payment_reference) booking.paymentReference = row.payment_reference;
  if (row.comment) booking.comment = row.comment;
  if (row.rejection_reason) booking.rejectionReason = row.rejection_reason;
  return booking;
}

export function mapReview(row) {
  return {
    id: row.id,
    roomId: row.room_id,
    userId: row.user_id,
    bookingId: row.booking_id,
    rating: Number(row.rating),
    text: row.text || '',
    createdAt: iso(row.created_at),
  };
}

export function mapNotification(row) {
  const notification = {
    id: row.id,
    userId: row.user_id,
    type: row.type,
    title: row.title,
    message: row.message,
    createdAt: iso(row.created_at),
  };
  if (row.read_at) notification.readAt = iso(row.read_at);
  return notification;
}
