import { HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, map, of, startWith } from 'rxjs';

export type Remote<T> = { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error'; message: string };

/** Keep expected request failures in the stream so a later retry still works. */
export function remote<T>(source: Observable<T>): Observable<Remote<T>> {
  return source.pipe(
    map(data => ({ status: 'ready', data }) as Remote<T>),
    catchError(error => of({ status: 'error', message: errorMessage(error) } as Remote<T>)),
    startWith({ status: 'loading' } as Remote<T>),
  );
}

export function errorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (isVersionConflict(error)) return 'This record changed since you opened it. Your draft is kept. Load the latest version before trying again.';
    if (error.status === 0 || error.status >= 500) return 'The service is unavailable. Check that the API is running, then try again.';
    if (error.status === 401) return 'Your session is unavailable. Sign in again to continue.';
    if (error.status === 403) return 'You do not have permission to change this contribution.';
    if (error.status === 404) return 'This record no longer exists. Return to Explore to find another place.';
    const message = error.error?.error?.message;
    if (typeof message === 'string') return message;
  }
  return 'The request could not be completed. Please try again.';
}

export function isVersionConflict(error: unknown): boolean {
  return error instanceof HttpErrorResponse && (error.status === 412 || (error.status === 409 && /concurrent|changed/i.test(error.error?.error?.message || '')));
}
