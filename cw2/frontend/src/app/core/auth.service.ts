import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, of, tap, throwError } from 'rxjs';
import { Login, User } from './models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  readonly user = signal<User | null>(null);
  readonly notice = signal('');
  private accessToken = '';
  private expiresAt = 0;
  constructor() {
    try {
      const saved = JSON.parse(sessionStorage.getItem('travel-session') || 'null');
      if (saved && typeof saved.token === 'string' && saved.expiresAt > Date.now()) {
        this.accessToken = saved.token; this.expiresAt = saved.expiresAt;
      }
    } catch { /* Invalid or unavailable browser storage starts a signed-out session. */ }
  }
  token() { if (Date.now() >= this.expiresAt) return ''; return this.accessToken; }
  restore() {
    if (!this.token()) return of(null);
    return this.http.get<User>('/api/v1/users/me').pipe(tap(user => this.user.set(user)), catchError(() => { this.clear(); return of(null); }));
  }
  login(username: string, password: string) {
    return this.http.post<Login>('/api/v1/auth/login', { username, password }).pipe(tap(result => {
      this.accessToken = result.access_token; this.expiresAt = Date.now() + result.expires_in * 1000;
      this.user.set(result.user); this.notice.set('');
      try { sessionStorage.setItem('travel-session', JSON.stringify({ token: this.accessToken, expiresAt: this.expiresAt })); } catch { /* Memory session still works. */ }
    }));
  }
  register(username: string, password: string, display_name: string) {
    return this.http.post<User>('/api/v1/auth/register', { username, password, display_name });
  }
  updateProfile(display_name: string) { return this.http.patch<User>('/api/v1/users/me', { display_name }).pipe(tap(user => this.user.set(user))); }
  deactivate() { return this.http.delete<void>('/api/v1/users/me').pipe(tap(() => this.clear())); }
  logout() { return this.http.post<void>('/api/v1/auth/logout', {}).pipe(tap(() => this.clear())); }
  clear(message = '') {
    this.user.set(null); this.accessToken = ''; this.expiresAt = 0; this.notice.set(message);
    try { sessionStorage.removeItem('travel-session'); } catch { /* Storage may be blocked. */ }
  }
}

/** Credentials are only attached to this application's API, never arbitrary URLs. */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith('/api/v1/')) return next(request);
  const auth = inject(AuthService);
  const token = auth.token();
  return next(token ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : request).pipe(
    catchError(error => {
      if (error instanceof HttpErrorResponse && error.status === 401 && !request.url.includes('/auth/login')) auth.clear('Your session ended. Sign in again to continue.');
      return throwError(() => error);
    }),
  );
};

export function safeReturnUrl(value: string | null): string {
  return value && /^\/(?!\/)/.test(value) && !/[\\\r\n]/.test(value) ? value : '/explore';
}
export const accountGuard: CanActivateFn = (_, state) => inject(AuthService).user() ? true : inject(Router).createUrlTree(['/sign-in'], { queryParams: { returnUrl: state.url } });

export const adminGuard: CanActivateFn = () => inject(AuthService).user()?.role === 'admin' ? true : inject(Router).createUrlTree(['/account']);
