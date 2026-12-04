export function iso(value) {
  if (!value) return undefined;
  return new Date(value).toISOString();
}

export function num(value) {
  if (value == null || value === '') return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

export function mapUser(row, { includeEmail = false, includePhone = false, includeTotp = false, includeBlocked = false } = {}) {
  if (!row) return null;
  const user = {
    id: row.id,
    email: includeEmail ? row.email : '',
    name: row.name,
    entityType: row.entity_type || 'INDIVIDUAL',
    role: row.role,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
  if (includePhone && row.phone) user.phone = row.phone;
  if (includeTotp) user.totpEnabled = Boolean(row.totp_enabled);
  if (includeBlocked) user.blocked = Boolean(row.blocked);
  return user;
}

export function mapOrganization(row) {
  const org = {
    id: row.id,
    name: row.name,
    slug: row.slug,
    entityType: row.entity_type || 'INDIVIDUAL',
    ownerId: row.owner_id,
    trusted: Boolean(row.trusted),
    employeeDiscountPercent: Number(row.employee_discount_percent || 0),
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
  if (row.description) org.description = row.description;
  if (row.logo) org.logo = row.logo;
  if (row.trusted_at) org.trustedAt = iso(row.trusted_at);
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
  const hasData = Boolean(row.has_data ?? row.data);
  return {
    id: row.id,
    roomId: row.room_id,
    url: hasData ? `/api/photos/${row.id}` : row.url,
    sortOrder: row.sort_order,
    createdAt: iso(row.created_at),
  };
}

export function mapRoom(row, photos = [], { includeEgrnMeta = false } = {}) {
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
    minBookingDuration: Number(row.min_booking_duration || 60),
    openTime: row.open_time || '09:00',
    closeTime: row.close_time || '21:00',
    status: row.status,
    publicationStatus: row.publication_status || 'DRAFT',
    photos: photos.map(mapPhoto),
    egrnVerified: Boolean(row.not_apartment_confirmed && row.egrn_storage_key),
    notApartmentConfirmed: Boolean(row.not_apartment_confirmed),
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
  if (row.publication_note) room.publicationNote = row.publication_note;
  if (row.reviewed_at) room.reviewedAt = iso(row.reviewed_at);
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

  // Путь к файлу ЕГРН никогда не отдаём. Менеджерам — только метаданные.
  if (includeEgrnMeta) {
    room.hasEgrnDocument = Boolean(row.egrn_storage_key);
    if (row.egrn_file_name) room.egrnFileName = row.egrn_file_name;
    if (row.egrn_uploaded_at) room.egrnUploadedAt = iso(row.egrn_uploaded_at);
  }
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
  if (row.original_price != null) booking.originalPrice = Number(row.original_price);
  booking.discountPercent = Number(row.discount_percent || 0);
  if (row.chat_claimed_by) booking.chatClaimedBy = row.chat_claimed_by;
  if (row.chat_claimed_at) booking.chatClaimedAt = iso(row.chat_claimed_at);
  return booking;
}

export function mapBookingMessage(row) {
  return {
    id: row.id,
    bookingId: row.booking_id,
    senderId: row.sender_id,
    body: row.body,
    createdAt: iso(row.created_at),
  };
}

export function mapReview(row) {
  const review = {
    id: row.id,
    roomId: row.room_id,
    userId: row.user_id,
    bookingId: row.booking_id,
    rating: Number(row.rating),
    text: row.text || '',
    createdAt: iso(row.created_at),
  };
  if (row.hidden != null) review.hidden = Boolean(row.hidden);
  return review;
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
  if (row.booking_id) notification.bookingId = row.booking_id;
  if (row.read_at) notification.readAt = iso(row.read_at);
  return notification;
}
