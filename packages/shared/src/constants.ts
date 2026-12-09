export const SUPPORTED_CITIES = [
  { name: 'Hyderabad', state: 'Telangana', slug: 'hyderabad' },
  { name: 'Vijayawada', state: 'Andhra Pradesh', slug: 'vijayawada' },
  { name: 'Guntur', state: 'Andhra Pradesh', slug: 'guntur' },
  { name: 'Bengaluru', state: 'Karnataka', slug: 'bengaluru' },
  { name: 'Chennai', state: 'Tamil Nadu', slug: 'chennai' },
  { name: 'Mumbai', state: 'Maharashtra', slug: 'mumbai' },
] as const;

export const USER_ROLES = ['CUSTOMER', 'THEATRE_MANAGER', 'ADMIN'] as const;
export type UserRoleName = (typeof USER_ROLES)[number];

export const SEAT_CATEGORIES = ['SILVER', 'GOLD', 'PREMIUM'] as const;
export type SeatCategory = (typeof SEAT_CATEGORIES)[number];

export const SHOW_SEAT_STATUSES = ['AVAILABLE', 'LOCKED', 'BOOKED', 'BLOCKED'] as const;
export type ShowSeatStatus = (typeof SHOW_SEAT_STATUSES)[number];

export const EVENT_CATEGORIES = [
  'CONCERTS',
  'SPORTS',
  'COMEDY',
  'THEATRE',
  'FESTIVALS',
  'SPECIAL_EVENTS',
] as const;
export type EventCategoryType = (typeof EVENT_CATEGORIES)[number];

export const BOOKING_CONFIG = {
  MAX_SEATS_PER_BOOKING: 10,
  SEAT_LOCK_TTL_SECONDS: 600,
  CONVENIENCE_FEE_RATE: 0.08,
  MIN_CONVENIENCE_FEE: 20,
  GST_RATE_ON_CONVENIENCE: 0.18,
} as const;
