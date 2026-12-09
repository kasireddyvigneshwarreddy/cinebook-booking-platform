import type { EventCategoryType, SeatCategory, ShowSeatStatus, UserRoleName } from './constants.js';

export interface AuthUserDTO {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  avatarUrl?: string | null;
  role: UserRoleName;
  referralCode?: string | null;
}

export interface CityDTO {
  id: string;
  name: string;
  state: string;
  slug: string;
}

export interface MovieSummaryDTO {
  id: string;
  title: string;
  slug: string;
  posterUrl: string;
  bannerUrl?: string | null;
  durationMins: number;
  language: string;
  certificate: string;
  releaseDate: string;
  status: 'NOW_SHOWING' | 'UPCOMING' | 'ARCHIVED';
  ratingAvg: number;
  ratingCount: number;
  genres: string[];
}

export interface SeatMapItemDTO {
  showSeatId: string;
  seatId: string;
  rowLabel: string;
  seatNumber: number;
  code: string;
  category: SeatCategory;
  price: number;
  status: ShowSeatStatus;
  lockedByUserId?: string | null;
  lockedUntil?: string | null;
}

export interface EventSummaryDTO {
  id: string;
  title: string;
  slug: string;
  category: EventCategoryType;
  posterUrl: string;
  venueName: string;
  cityName: string;
  startTime: string;
  minPrice: number;
  isFeatured: boolean;
}
