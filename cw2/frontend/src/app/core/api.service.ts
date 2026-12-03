import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { forkJoin, map, shareReplay } from 'rxjs';
import { City, Filters, Page, Place, Ranking, Review, ReviewInput, Summary, Trend, utcTimestamp } from './models';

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
    for (const [key, value] of Object.entries(filters)) if (value !== '') params = params.set(key, value);
    return this.http.get<Page<Place>>(`${this.base}/places`, { params });
  }
  placePath(cityId: string, placeId: string) { return `${this.base}/cities/${encodeURIComponent(cityId)}/places/${encodeURIComponent(placeId)}`; }
  place(cityId: string, placeId: string) {
    return forkJoin({
      place: this.http.get<Place>(this.placePath(cityId, placeId)),
      city: this.http.get<City>(`${this.base}/cities/${encodeURIComponent(cityId)}`),
    }).pipe(map(({ place, city }) => ({ ...place, city_id: cityId, city_name: city.name, country: city.country })));
  }
  reviews(cityId: string, placeId: string, page = 1, sort = 'date') {
    return this.http.get<Page<Review>>(`${this.placePath(cityId, placeId)}/reviews`, { params: { page, page_size: 6, sort, order: 'desc' } }).pipe(map(result => ({ ...result, data: result.data.map(review => ({ ...review, created_at: utcTimestamp(review.created_at), updated_at: review.updated_at ? utcTimestamp(review.updated_at) : undefined, replies: review.replies.map(reply => ({ ...reply, created_at: utcTimestamp(reply.created_at) })) })) })));
  }
  review(cityId: string, placeId: string, reviewId: string) {
    return this.http.get<Review>(`${this.placePath(cityId, placeId)}/reviews/${encodeURIComponent(reviewId)}`, { observe: 'response' });
  }
  addReview(cityId: string, placeId: string, input: ReviewInput) {
    return this.http.post<Review>(`${this.placePath(cityId, placeId)}/reviews`, input);
  }
  updateReview(cityId: string, placeId: string, reviewId: string, input: ReviewInput, etag: string) {
    return this.http.put<Review>(`${this.placePath(cityId, placeId)}/reviews/${encodeURIComponent(reviewId)}`, input, { headers: new HttpHeaders({ 'If-Match': etag }) });
  }
  deleteReview(cityId: string, placeId: string, reviewId: string, etag: string) {
    return this.http.delete<void>(`${this.placePath(cityId, placeId)}/reviews/${encodeURIComponent(reviewId)}`, { headers: new HttpHeaders({ 'If-Match': etag }) });
  }
  rankings(minReviews: number, category: string) {
    let params = new HttpParams().set('min_reviews', minReviews).set('limit', 10);
    if (category) params = params.set('category', category);
    return this.http.get<{ data: Ranking[] }>(`${this.base}/analytics/rankings`, { params });
  }
  trends(category: string, interval: string) {
    let params = new HttpParams().set('interval', interval);
    if (category) params = params.set('category', category);
    return this.http.get<{ data: Trend[] }>(`${this.base}/analytics/trends`, { params }).pipe(map(result => ({ data: result.data.map(row => ({ ...row, period: utcTimestamp(row.period) })) })));
  }
}
