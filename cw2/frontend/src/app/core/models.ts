/** Public API representations. Identifiers remain strings at the HTTP boundary. */
export interface Page<T> {
  data: T[];
  page: number;
  page_size: number;
  total: number;
  pages: number;
}
export interface User {
  _id: string;
  username: string;
  display_name: string;
  role: 'admin' | 'user';
}
export interface Login {
  access_token: string;
  expires_in: number;
  user: User;
}
export interface City {
  _id: string;
  name: string;
  country: string;
  description?: string;
  location?: { type: 'Point'; coordinates: [number, number] };
  image_url?: string;
  places?: Place[];
  distance_metres?: number;
}
export interface Place {
  _id: string;
  city_id: string;
  city_name: string;
  country: string;
  name: string;
  category: string;
  address: string;
  description: string;
  image_url?: string;
  accessible?: boolean;
  price_level?: number;
  average_rating: number | null;
  review_count: number;
  star_distribution: Record<string, number>;
  location?: { type: 'Point'; coordinates: [number, number] };
  synthetic?: boolean;
}
export interface Review {
  _id: string;
  user_id: string;
  rating: number;
  comment: string;
  created_at: string;
  updated_at?: string;
  replies: Reply[];
  likes: { user_id: string }[];
  synthetic?: boolean;
}
export interface Reply {
  _id: string;
  user_id: string;
  text: string;
  created_at: string;
}
export interface ReviewInput {
  rating: number;
  comment: string;
}
export interface Summary {
  cities: number;
  categories: { _id: string; places: number; reviews: number }[];
  star_distribution: { _id: number; count: number }[];
}
export interface Ranking {
  _id: string;
  city_id: string;
  city: string;
  name: string;
  category: string;
  review_count: number;
  average_rating: number;
}
export interface Trend {
  category: string;
  period: string;
  review_count: number;
  average_rating: number;
  rolling_average_rating: number;
  cumulative_reviews: number;
}
export interface Selection {
  cityId: string;
  placeId: string;
  name: string;
}
export interface Filters {
  q: string;
  country: string;
  category: string;
  min_rating: string;
  max_rating: string;
  accessible: string;
  sort: string;
  order: string;
  page: number;
}
export const DEFAULT_FILTERS: Filters = {
  q: '',
  country: '',
  category: '',
  min_rating: '',
  max_rating: '',
  accessible: '',
  sort: 'name',
  order: 'asc',
  page: 1,
};

/** PyMongo returns naive UTC datetimes; make the API's UTC meaning explicit for browsers. */
export function utcTimestamp(value: string): string {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(value) ? value + 'Z' : value;
}

export interface Audit {
  _id: string;
  action: string;
  target: string;
  actor_id: string;
  created_at: string;
}
export interface Like {
  _id: string;
  user_id: string;
  created_at: string;
}
export interface CityInput {
  name: string;
  country: string;
  description?: string;
  image_url?: string;
  location?: { type: 'Point'; coordinates: [number, number] };
}
export interface PlaceInput {
  name: string;
  category: string;
  address: string;
  description: string;
  accessible?: boolean;
  price_level?: number;
  image_url?: string;
  location?: { type: 'Point'; coordinates: [number, number] };
}
