import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors, HttpErrorResponse } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { convertToParamMap } from '@angular/router';
import { ApiService } from './api.service';
import { AuthService, authInterceptor, safeReturnUrl } from './auth.service';
import { DEFAULT_FILTERS, utcTimestamp } from './models';
import { parseFilters } from './filters';
import { readSelections, SelectionService } from './selection.service';
import { errorMessage, remote } from './remote';
import { Subject, throwError } from 'rxjs';

describe('API contract and authentication', () => {
  let http: HttpTestingController;
  let api: ApiService;
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController); api = TestBed.inject(ApiService);
  });
  afterEach(() => { http.verify(); sessionStorage.clear(); });

  it('serializes combined filters and never sends blank filters', () => {
    api.places({ ...DEFAULT_FILTERS, country: 'United Kingdom', category: 'Museum', min_rating: '4', accessible: 'true', page: 2 }).subscribe();
    const req = http.expectOne(r => r.url === '/api/v1/places');
    expect(req.request.params.get('country')).toBe('United Kingdom');
    expect(req.request.params.get('accessible')).toBe('true');
    expect(req.request.params.get('min_rating')).toBe('4');
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.has('q')).toBe(false);
    req.flush({ data: [], page: 2, page_size: 12, total: 0, pages: 0 });
  });
  it('sends a typed review with POST', () => {
    api.addReview('city', 'place', { rating: 5, comment: 'A useful visit.' }).subscribe();
    const req = http.expectOne('/api/v1/cities/city/places/place/reviews');
    expect(req.request.method).toBe('POST'); expect(req.request.body.rating).toBe(5); req.flush({});
  });
  it('sends PUT with the version read by the editor', () => {
    api.updateReview('city', 'place', 'review', { rating: 3, comment: 'Revised.' }, '"12"').subscribe();
    const req = http.expectOne('/api/v1/cities/city/places/place/reviews/review');
    expect(req.request.method).toBe('PUT'); expect(req.request.headers.get('If-Match')).toBe('"12"');
    expect(req.request.body).toEqual({ rating: 3, comment: 'Revised.' }); req.flush({});
  });
  it('protects DELETE with an If-Match header', () => {
    api.deleteReview('city', 'place', 'review', '"5"').subscribe();
    const req = http.expectOne('/api/v1/cities/city/places/place/reviews/review');
    expect(req.request.method).toBe('DELETE'); expect(req.request.headers.get('If-Match')).toBe('"5"'); req.flush(null, { status: 204, statusText: 'No Content' });
  });
  it('normalizes reply and audit timestamps before local date formatting', () => {
    let replyTime='';let auditTime='';
    api.replies('c','p','r').subscribe(result=>replyTime=result.data[0].created_at);
    http.expectOne(r=>r.url==='/api/v1/cities/c/places/p/reviews/r/replies').flush({data:[{created_at:'2026-01-01T23:30:00'}]});
    api.audit().subscribe(result=>auditTime=result.data[0].created_at);
    http.expectOne(r=>r.url==='/api/v1/admin/audit').flush({data:[{created_at:'2026-01-01T23:30:00'}]});
    expect(replyTime).toBe('2026-01-01T23:30:00Z');expect(auditTime).toBe('2026-01-01T23:30:00Z');
  });
  it('preserves reply versions and distinguishes partial from replacement updates', () => {
    api.saveReply('c','p','r','b','Keep this draft','"8"','PATCH').subscribe();
    const req=http.expectOne('/api/v1/cities/c/places/p/reviews/r/replies/b');
    expect(req.request.method).toBe('PATCH'); expect(req.request.headers.get('If-Match')).toBe('"8"'); expect(req.request.body).toEqual({text:'Keep this draft'}); req.flush({});
  });
  it('protects likes with the version read immediately before the operation', () => {
    api.setLike('c','p','r',false,'"19"').subscribe();
    const req=http.expectOne('/api/v1/cities/c/places/p/reviews/r/likes/me');
    expect(req.request.method).toBe('DELETE'); expect(req.request.headers.get('If-Match')).toBe('"19"'); req.flush(null,{status:204,statusText:'No Content'});
  });
  it('keeps a partial city update separate from a full replacement', () => {
    api.saveCity('c',{description:'A new description'},'"11"','PATCH').subscribe();
    const req=http.expectOne('/api/v1/cities/c'); expect(req.request.method).toBe('PATCH'); expect(req.request.body).toEqual({description:'A new description'}); expect(req.request.headers.get('If-Match')).toBe('"11"'); req.flush({});
  });
  it('updates profile identity only after a successful response', () => {
    const auth=TestBed.inject(AuthService);auth.updateProfile('New name').subscribe(); expect(auth.user()).toBeNull();
    const req=http.expectOne('/api/v1/users/me');expect(req.request.method).toBe('PATCH');req.flush({_id:'u',username:'alice',display_name:'New name',role:'user'});expect(auth.user()?.display_name).toBe('New name');
  });
  it('restores identity from the API rather than trusting a stored user profile', () => {
    sessionStorage.setItem('travel-session', JSON.stringify({ token: 'restored-token', expiresAt: Date.now() + 60000, user: { role: 'admin' } }));
    const auth = TestBed.inject(AuthService);
    expect(auth.user()).toBeNull();
    auth.restore().subscribe();
    const req = http.expectOne('/api/v1/users/me');
    expect(req.request.headers.get('Authorization')).toBe('Bearer restored-token');
    req.flush({ _id: 'alice', username: 'alice', display_name: 'Alice', role: 'user' });
    expect(auth.user()?.role).toBe('user');
  });
  it('clears identity and the stored token after a protected 401', () => {
    sessionStorage.setItem('travel-session', JSON.stringify({ token: 'revoked', expiresAt: Date.now() + 60000 }));
    const auth = TestBed.inject(AuthService);
    auth.restore().subscribe(); http.expectOne('/api/v1/users/me').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(auth.user()).toBeNull(); expect(auth.token()).toBe(''); expect(sessionStorage.getItem('travel-session')).toBeNull();
  });
  it('does not restore expired credentials', () => {
    sessionStorage.setItem('travel-session', JSON.stringify({ token: 'expired', expiresAt: Date.now() - 1 }));
    const auth = TestBed.inject(AuthService); auth.restore().subscribe();
    expect(auth.token()).toBe(''); http.expectNone('/api/v1/users/me');
  });
});

describe('deep-link, comparison and error boundaries', () => {
  it('normalizes invalid query parameters instead of forwarding them', () => {
    const filters = parseFilters(convertToParamMap({ page: '-9', sort: '$where', order: 'other', min_rating: '7', accessible: 'yes', q: 'museum' }));
    expect(filters).toEqual({ ...DEFAULT_FILTERS, q: 'museum' });
  });
  it('preserves valid combined search and pagination', () => {
    const filters = parseFilters(convertToParamMap({ page: '3', min_rating: '4', sort: 'rating', order: 'desc', accessible: 'false' }));
    expect(filters.page).toBe(3); expect(filters.min_rating).toBe('4'); expect(filters.accessible).toBe('false');
  });
  it('prevents external and protocol-relative post-login redirects', () => {
    for (const value of ['https://evil.example', '//evil.example', '/\\evil.example', '/\nexample']) expect(safeReturnUrl(value)).toBe('/explore');
    expect(safeReturnUrl('/places/city/place?tab=reviews')).toBe('/places/city/place?tab=reviews');
  });
  it('drops corrupted, duplicated and excessive saved comparison records', () => {
    const row = (n: number) => ({ cityId: 'a'.repeat(24), placeId: String(n).padStart(24, '0'), name: 'Place' });
    expect(readSelections('invalid')).toEqual([]);
    expect(readSelections(JSON.stringify([row(1), row(1), {}, row(2), row(3), row(4)]))).toHaveLength(3);
    expect(readSelections('{}')).toEqual([]);
  });
  it('enforces the three-place limit without silently replacing a selection', () => {
    localStorage.clear(); const service = TestBed.inject(SelectionService);
    for (let i = 0; i < 4; i++) service.toggle({ _id: `${i}`, city_id: 'city', name: `Place ${i}` } as never);
    expect(service.count()).toBe(3); expect(service.has('3')).toBe(false);
    expect(service.notice()).toContain('three'); service.remove('1'); expect(service.count()).toBe(2);
    localStorage.clear();
  });
  it('turns request errors into visible recoverable remote states', () => {
    const values: string[] = [];
    remote(throwError(() => new HttpErrorResponse({ status: 503 }))).subscribe(s => values.push(s.status));
    expect(values).toEqual(['loading', 'error']);
    expect(errorMessage(new HttpErrorResponse({ status: 412 }))).toContain('Your draft is kept');
  });
  it('emits loading before the ready payload', () => {
    const source = new Subject<number>(); const states: string[] = [];
    remote(source).subscribe(s => states.push(s.status)); source.next(7);
    expect(states).toEqual(['loading', 'ready']);
  });
  it('distinguishes a capacity error from a stale edit', () => {
    const error = new HttpErrorResponse({ status: 409, error: { error: { message: 'Place capacity of 200 reviews reached.' } } });
    expect(errorMessage(error)).toBe('Place capacity of 200 reviews reached.');
  });
  it('preserves UTC period boundaries when the API omits a timezone suffix', () => {
    expect(utcTimestamp('2026-01-01T00:00:00')).toBe('2026-01-01T00:00:00Z');
    expect(utcTimestamp('2026-01-01T00:00:00Z')).toBe('2026-01-01T00:00:00Z');
    expect(utcTimestamp('2026-01-01T08:00:00+08:00')).toBe('2026-01-01T08:00:00+08:00');
  });
});
