import { pool } from './db.js';
import { ACTIVE_BOOKING_STATUSES } from './constants.js';
import {
  mapBooking,
  mapBookingMessage,
  mapMember,
  mapNotification,
  mapOrganization,
  mapReview,
  mapRoom,
  mapUser,
} from './map.js';

const active = new Set(ACTIVE_BOOKING_STATUSES);

function keepUser(bucket, row, options) {
  if (!row) return;
  const mapped = mapUser(row, options);
  const previous = bucket.get(row.id);
  if (!previous) {
    bucket.set(row.id, mapped);
    return;
  }
  if (!previous.email && mapped.email) previous.email = mapped.email;
  if (!previous.phone && mapped.phone) previous.phone = mapped.phone;
  if (previous.blocked == null && mapped.blocked != null) previous.blocked = mapped.blocked;
}

export async function buildSnapshot(user) {
  const [users, organizations, members, rooms, photos, bookings, notifications, reviews, messages] = await Promise.all([
    pool.query('SELECT id, email, name, phone, entity_type, role, blocked, totp_enabled, created_at, updated_at FROM users'),
    pool.query('SELECT * FROM organizations'),
    pool.query('SELECT * FROM organization_members'),
    pool.query('SELECT * FROM rooms'),
    pool.query(
      `SELECT id, room_id, url, sort_order, created_at, mime_type, (data IS NOT NULL) AS has_data
       FROM room_photos
       ORDER BY sort_order, created_at`,
    ),
    pool.query('SELECT * FROM bookings'),
    pool.query('SELECT * FROM notifications ORDER BY created_at DESC'),
    pool.query('SELECT * FROM reviews'),
    pool.query('SELECT * FROM booking_messages ORDER BY created_at ASC'),
  ]);

  const photosByRoom = new Map();
  for (const photo of photos.rows) {
    const list = photosByRoom.get(photo.room_id) || [];
    list.push(photo);
    photosByRoom.set(photo.room_id, list);
  }

  const freshUser = user?.id ? users.rows.find((row) => row.id === user.id) || null : null;
  const isSiteAdmin = freshUser?.role === 'GLOBAL_ADMIN';
  const myMemberships = freshUser ? members.rows.filter((row) => row.user_id === freshUser.id) : [];
  const activeMemberships = myMemberships.filter((row) => row.status === 'ACTIVE');
  const memberOrgIds = new Set(activeMemberships.map((row) => row.organization_id));
  const managedOrgIds = new Set(
    activeMemberships.filter((row) => row.role === 'OWNER' || row.role === 'ADMIN').map((row) => row.organization_id),
  );
  const ownedOrgIds = new Set(
    activeMemberships.filter((row) => row.role === 'OWNER').map((row) => row.organization_id),
  );

  const ownBookingRoomIds = new Set(
    freshUser ? bookings.rows.filter((row) => row.user_id === freshUser.id).map((row) => row.room_id) : [],
  );

  const visibleRoomRows = rooms.rows.filter((room) => {
    if (isSiteAdmin) return true;
    if (memberOrgIds.has(room.organization_id)) return true;
    if (ownBookingRoomIds.has(room.id)) return true;
    // Каталог для гостей: все публичные одобренные активные помещения
    return room.visibility === 'PUBLIC'
      && room.status === 'ACTIVE'
      && (room.publication_status === 'APPROVED' || !room.publication_status);
  });
  const visibleRoomIds = new Set(visibleRoomRows.map((room) => room.id));

  const fullBookingRows = freshUser
    ? bookings.rows.filter((booking) => (
      isSiteAdmin
      || booking.user_id === freshUser.id
      || memberOrgIds.has(booking.organization_id)
    ))
    : [];
  const fullBookingIds = new Set(fullBookingRows.map((booking) => booking.id));
  const redactedBookingRows = bookings.rows.filter((booking) => (
    visibleRoomIds.has(booking.room_id) &&
    active.has(booking.status) &&
    !fullBookingIds.has(booking.id)
  ));

  const visibleOrgIds = new Set([
    ...visibleRoomRows.map((room) => room.organization_id),
    ...myMemberships.map((member) => member.organization_id),
    ...fullBookingRows.map((booking) => booking.organization_id),
  ]);
  if (isSiteAdmin) {
    for (const org of organizations.rows) visibleOrgIds.add(org.id);
  }

  const visibleMemberRows = freshUser
    ? members.rows.filter((member) => (
      isSiteAdmin
      || member.user_id === freshUser.id
      || ownedOrgIds.has(member.organization_id)
      || managedOrgIds.has(member.organization_id)
    ))
    : [];

  const visibleReviews = reviews.rows.filter((review) => (
    visibleRoomIds.has(review.room_id) && (isSiteAdmin || !review.hidden)
  ));
  const visibleMessages = messages.rows.filter((message) => fullBookingIds.has(message.booking_id));

  const userBucket = new Map();
  if (freshUser) {
    keepUser(userBucket, freshUser, { includeEmail: true, includePhone: true, includeBlocked: true });
  }
  const privilegedIds = new Set([
    ...fullBookingRows.map((booking) => booking.user_id),
    ...visibleMemberRows.map((member) => member.user_id),
    ...visibleMessages.map((message) => message.sender_id),
  ]);
  if (isSiteAdmin) {
    for (const org of organizations.rows) privilegedIds.add(org.owner_id);
    for (const row of users.rows) privilegedIds.add(row.id);
  }
  for (const row of users.rows) {
    if (privilegedIds.has(row.id)) {
      keepUser(userBucket, row, {
        includeEmail: true,
        includePhone: isSiteAdmin || row.id === freshUser?.id,
        includeBlocked: isSiteAdmin,
      });
    }
  }
  for (const review of visibleReviews) {
    const author = users.rows.find((row) => row.id === review.user_id);
    keepUser(userBucket, author, { includeEmail: privilegedIds.has(review.user_id) });
  }

  return {
    user: freshUser ? mapUser(freshUser, { includeEmail: true, includePhone: true, includeTotp: true, includeBlocked: true }) : null,
    state: {
      users: [...userBucket.values()],
      organizations: organizations.rows.filter((org) => visibleOrgIds.has(org.id)).map(mapOrganization),
      members: visibleMemberRows.map(mapMember),
      rooms: visibleRoomRows.map((room) => mapRoom(
        room,
        photosByRoom.get(room.id) || [],
        { includeEgrnMeta: isSiteAdmin || ownedOrgIds.has(room.organization_id) },
      )),
      bookings: [
        ...fullBookingRows.map((booking) => mapBooking(booking, true)),
        ...redactedBookingRows.map((booking) => mapBooking(booking, false)),
      ],
      bookingMessages: visibleMessages.map(mapBookingMessage),
      notifications: freshUser
        ? (isSiteAdmin
          ? notifications.rows.map(mapNotification)
          : notifications.rows.filter((row) => row.user_id === freshUser.id).map(mapNotification))
        : [],
      reviews: visibleReviews.map(mapReview),
    },
  };
}
