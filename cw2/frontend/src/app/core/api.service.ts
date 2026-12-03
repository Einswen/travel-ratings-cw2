import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { forkJoin, map, shareReplay } from 'rxjs';
import {
  Audit,
  CityInput,
  PlaceInput,
  Reply,
  Like,
  User,
  City,
  Filters,
  Page,
  Place,
  Ranking,
  Review,
  ReviewInput,
  Summary,
  Trend,
  utcTimestamp,
} from './models';

/** One same-origin API boundary; page components never assemble HTTP requests. */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/v1';
  readonly catalog$ = forkJoin({
    cities: this.http.get<Page<City>>(`${this.base}/cities`, { params: { page_size: 100 } }),
    summary: this.http.get<Summary>(`${this.base}/analytics/summary`),
  }).pipe(shareReplay({ bufferSize: 1, refCount: false }));

  places(filters: Filters) {
    let params = new HttpParams().set('page_size', 12);
    for (const [key, value] of Object.entries(filters))
      if (value !== '') params = params.set(key, value);
    return this.http.get<Page<Place>>(`${this.base}/places`, { params });
  }
  placePath(cityId: string, placeId: string) {
    return `${this.base}/cities/${encodeURIComponent(cityId)}/places/${encodeURIComponent(placeId)}`;
  }
  place(cityId: string, placeId: string) {
    return forkJoin({
      place: this.http.get<Place>(this.placePath(cityId, placeId)),
      city: this.http.get<City>(`${this.base}/cities/${encodeURIComponent(cityId)}`),
    }).pipe(
      map(({ place, city }) => ({
        ...place,
        city_id: cityId,
        city_name: city.name,
        country: city.country,
      })),
    );
  }
  reviews(cityId: string, placeId: string, page = 1, sort = 'date') {
    return this.http
      .get<Page<Review>>(`${this.placePath(cityId, placeId)}/reviews`, {
        params: { page, page_size: 6, sort, order: 'desc' },
      })
      .pipe(
        map((result) => ({
          ...result,
          data: result.data.map((review) => ({
            ...review,
            created_at: utcTimestamp(review.created_at),
            updated_at: review.updated_at ? utcTimestamp(review.updated_at) : undefined,
            replies: review.replies.map((reply) => ({
              ...reply,
              created_at: utcTimestamp(reply.created_at),
            })),
          })),
        })),
      );
  }
  review(cityId: string, placeId: string, reviewId: string) {
    return this.http.get<Review>(
      `${this.placePath(cityId, placeId)}/reviews/${encodeURIComponent(reviewId)}`,
      { observe: 'response' },
    );
  }
  addReview(cityId: string, placeId: string, input: ReviewInput) {
    return this.http.post<Review>(`${this.placePath(cityId, placeId)}/reviews`, input);
  }
  updateReview(
    cityId: string,
    placeId: string,
    reviewId: string,
    input: ReviewInput,
    etag: string,
    method: 'PUT' | 'PATCH' = 'PUT',
  ) {
    return this.http.request<Review>(
      method,
      `${this.placePath(cityId, placeId)}/reviews/${encodeURIComponent(reviewId)}`,
      { body: input, headers: new HttpHeaders({ 'If-Match': etag }) },
    );
  }
  deleteReview(cityId: string, placeId: string, reviewId: string, etag: string) {
    return this.http.delete<void>(
      `${this.placePath(cityId, placeId)}/reviews/${encodeURIComponent(reviewId)}`,
      { headers: new HttpHeaders({ 'If-Match': etag }) },
    );
  }
  rankings(minReviews: number, category: string, cityId = '', limit = 10) {
    let params = new HttpParams().set('min_reviews', minReviews).set('limit', limit);
    if (category) params = params.set('category', category);
    if (cityId) params = params.set('city_id', cityId);
    return this.http.get<{ data: Ranking[] }>(`${this.base}/analytics/rankings`, { params });
  }
  trends(category: string, interval: string, cityId = '', dateFrom = '', dateTo = '') {
    let params = new HttpParams().set('interval', interval);
    if (category) params = params.set('category', category);
    if (cityId) params = params.set('city_id', cityId);
    if (dateFrom) params = params.set('date_from', dateFrom);
    if (dateTo) params = params.set('date_to', dateTo);
    return this.http.get<{ data: Trend[] }>(`${this.base}/analytics/trends`, { params }).pipe(
      map((result) => ({
        data: result.data.map((row) => ({ ...row, period: utcTimestamp(row.period) })),
      })),
    );
  }

  cities(page = 1, name = '', country = '', sort = 'name', order = 'asc') {
    return this.http.get<Page<City>>(`${this.base}/cities`, {
      params: {
        page,
        page_size: 12,
        ...(name ? { name } : {}),
        ...(country ? { country } : {}),
        sort,
        order,
      },
    });
  }
  city(id: string) {
    return this.http.get<City>(`${this.base}/cities/${encodeURIComponent(id)}`, {
      observe: 'response',
    });
  }
  cityPlaces(id: string, page = 1, q = '') {
    return this.http.get<Page<Place>>(`${this.base}/cities/${encodeURIComponent(id)}/places`, {
      params: { page, page_size: 12, ...(q ? { q } : {}) },
    });
  }
  nearby(longitude: number, latitude: number, radius_km: number) {
    return this.http.get<{ data: City[] }>(`${this.base}/cities/nearby`, {
      params: { longitude, latitude, radius_km, limit: 100 },
    });
  }
  health() {
    return this.http.get<{ status: string; service: string }>(`${this.base}/health`);
  }
  users(page = 1) {
    return this.http.get<Page<User & { active: boolean }>>(`${this.base}/users`, {
      params: { page, page_size: 20 },
    });
  }
  audit(page = 1) {
    return this.http
      .get<Page<Audit>>(`${this.base}/admin/audit`, {
        params: { page, page_size: 20 },
      })
      .pipe(
        map((result) => ({
          ...result,
          data: result.data.map((row) => ({ ...row, created_at: utcTimestamp(row.created_at) })),
        })),
      );
  }
  createCity(value: CityInput) {
    return this.http.post<City>(`${this.base}/cities`, value);
  }
  saveCity(id: string, value: Partial<CityInput>, etag: string, method: 'PUT' | 'PATCH') {
    return this.http.request<City>(method, `${this.base}/cities/${encodeURIComponent(id)}`, {
      body: value,
      headers: { 'If-Match': etag },
    });
  }
  deleteCity(id: string, etag: string) {
    return this.http.delete<void>(`${this.base}/cities/${encodeURIComponent(id)}`, {
      headers: { 'If-Match': etag },
    });
  }
  placeVersion(city: string, place: string) {
    return this.http.get<Place>(this.placePath(city, place), { observe: 'response' });
  }
  createPlace(city: string, value: PlaceInput) {
    return this.http.post<Place>(`${this.base}/cities/${encodeURIComponent(city)}/places`, value);
  }
  savePlace(
    city: string,
    place: string,
    value: Partial<PlaceInput>,
    etag: string,
    method: 'PUT' | 'PATCH',
  ) {
    return this.http.request<Place>(method, this.placePath(city, place), {
      body: value,
      headers: { 'If-Match': etag },
    });
  }
  deletePlace(city: string, place: string, etag: string) {
    return this.http.delete<void>(this.placePath(city, place), { headers: { 'If-Match': etag } });
  }
  replies(city: string, place: string, review: string, page = 1) {
    return this.http
      .get<Page<Reply>>(
        `${this.placePath(city, place)}/reviews/${encodeURIComponent(review)}/replies`,
        { params: { page, page_size: 10 } },
      )
      .pipe(
        map((result) => ({
          ...result,
          data: result.data.map((row) => ({ ...row, created_at: utcTimestamp(row.created_at) })),
        })),
      );
  }
  replyPath(city: string, place: string, review: string, reply: string) {
    return `${this.placePath(city, place)}/reviews/${encodeURIComponent(review)}/replies/${encodeURIComponent(reply)}`;
  }
  reply(city: string, place: string, review: string, reply: string) {
    return this.http.get<Reply>(this.replyPath(city, place, review, reply), {
      observe: 'response',
    });
  }
  createReply(city: string, place: string, review: string, text: string) {
    return this.http.post<Reply>(
      `${this.placePath(city, place)}/reviews/${encodeURIComponent(review)}/replies`,
      { text },
    );
  }
  saveReply(
    city: string,
    place: string,
    review: string,
    reply: string,
    text: string,
    etag: string,
    method: 'PUT' | 'PATCH',
  ) {
    return this.http.request<Reply>(method, this.replyPath(city, place, review, reply), {
      body: { text },
      headers: { 'If-Match': etag },
    });
  }
  deleteReply(city: string, place: string, review: string, reply: string, etag: string) {
    return this.http.delete<void>(this.replyPath(city, place, review, reply), {
      headers: { 'If-Match': etag },
    });
  }
  likes(city: string, place: string, review: string) {
    return this.http.get<Page<Like>>(
      `${this.placePath(city, place)}/reviews/${encodeURIComponent(review)}/likes`,
      { params: { page_size: 100 } },
    );
  }
  setLike(city: string, place: string, review: string, liked: boolean, etag: string) {
    return this.http.request<void>(
      liked ? 'PUT' : 'DELETE',
      `${this.placePath(city, place)}/reviews/${encodeURIComponent(review)}/likes/me`,
      { ...(liked ? { body: {} } : {}), headers: { 'If-Match': etag } },
    );
  }
}
