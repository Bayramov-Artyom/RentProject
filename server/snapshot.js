import { pool } from './db.js';
import { ACTIVE_BOOKING_STATUSES } from './constants.js';
import {
  mapBooking,
  mapMember,
  mapNotification,
  mapOrganization,
  mapReview,
  mapRoom,
  mapUser,
} from './map.js';

const active = new Set(ACTIVE_BOOKING_STATUSES);

function rememberUser(bucket, row, options) {
  if (!row) return;
  const mapped = mapUser(row, options);
  const previous = bucket.get(row.id);
  if (!previous) {
    bucket.set(row.id, mapped);
    return;
  }
  if (!previous.email && mapped.email) previous.email = mapped.email;
  if (!previous.phone && mapped.phone) previous.phone = mapped.phone;
}

export async function buildSnapshot(user) {
  const [users, organizations, members, rooms, photos, bookings, notifications, reviews] = await Promise.all([
    pool.query('SELECT id, email, name, phone, role, created_at, updated_at FROM users'),
    pool.query('SELECT * FROM organizations'),
    pool.query('SELECT * FROM organization_members'),
    pool.query('SELECT * FROM rooms'),
    pool.query('SELECT * FROM room_photos ORDER BY sort_order, created_at'),
    pool.query('SELECT * FROM bookings'),
    pool.query('SELECT * FROM notifications ORDER BY created_at DESC'),
    pool.query('SELECT * FROM reviews'),
  ]);

  const photosByRoom = new Map();
  for (const photo of photos.rows) {
    const list = photosByRoom.get(photo.room_id) || [];
    list.push(photo);
    photosByRoom.set(photo.room_id, list);
  }

  const freshUser = user?.id ? users.rows.find((row) => row.id === user.id) || null : null;
  const myMemberships = freshUser ? members.rows.filter((row) => row.user_id === freshUser.id) : [];
  const activeMemberships = myMemberships.filter((row) => row.status === 'ACTIVE');
  const memberOrgIds = new Set(activeMemberships.map((row) => row.organization_id));
  const managedOrgIds = new Set(
    activeMemberships.filter((row) => row.role === 'OWNER' || row.role === 'ADMIN').map((row) => row.organization_id),
  );

  const ownBookingRoomIds = new Set(
    freshUser ? bookings.rows.filter((row) => row.user_id === freshUser.id).map((row) => row.room_id) : [],
  );

  const visibleRoomRows = rooms.rows.filter((room) => {
    if (memberOrgIds.has(room.organization_id)) return true;
    if (ownBookingRoomIds.has(room.id)) return true;
    return room.visibility === 'PUBLIC' && room.status === 'ACTIVE';
  });
  const visibleRoomIds = new Set(visibleRoomRows.map((room) => room.id));

  const fullBookingRows = freshUser
    ? bookings.rows.filter((booking) => booking.user_id === freshUser.id || memberOrgIds.has(booking.organization_id))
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

  const visibleMemberRows = freshUser
    ? members.rows.filter((member) => member.user_id === freshUser.id || managedOrgIds.has(member.organization_id))
    : [];

  const visibleReviews = reviews.rows.filter((review) => visibleRoomIds.has(review.room_id));
  const userBucket = new Map();
  if (freshUser) rememberUser(userBucket, freshUser, { includeEmail: true, includePhone: true });
  const privilegedIds = new Set([
    ...fullBookingRows.map((booking) => booking.user_id),
    ...visibleMemberRows.map((member) => member.user_id),
  ]);
  for (const row of users.rows) {
    if (privilegedIds.has(row.id)) rememberUser(userBucket, row, { includeEmail: true, includePhone: row.id === freshUser?.id });
  }
  for (const review of visibleReviews) {
    const author = users.rows.find((row) => row.id === review.user_id);
    rememberUser(userBucket, author, { includeEmail: privilegedIds.has(review.user_id) });
  }

  return {
    user: freshUser ? mapUser(freshUser, { includeEmail: true, includePhone: true }) : null,
    state: {
      users: [...userBucket.values()],
      organizations: organizations.rows.filter((org) => visibleOrgIds.has(org.id)).map(mapOrganization),
      members: visibleMemberRows.map(mapMember),
      rooms: visibleRoomRows.map((room) => mapRoom(room, photosByRoom.get(room.id) || [])),
      bookings: [
        ...fullBookingRows.map((booking) => mapBooking(booking, true)),
        ...redactedBookingRows.map((booking) => mapBooking(booking, false)),
      ],
      notifications: freshUser
        ? notifications.rows.filter((row) => row.user_id === freshUser.id).map(mapNotification)
        : [],
      reviews: visibleReviews.map(mapReview),
    },
  };
}
