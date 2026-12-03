import { Component, inject } from '@angular/core';
import { DecimalPipe, DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { Subject, catchError, debounceTime, forkJoin, merge, of, startWith, switchMap } from 'rxjs';
import { ApiService } from '../core/api.service';
import { Trend } from '../core/models';
import { remote } from '../core/remote';
import { Loading } from '../shared/loading';
@Component({ selector: 'app-insights', imports: [ReactiveFormsModule, RouterLink, DecimalPipe, DatePipe, Loading], templateUrl: './insights.html' })
export class InsightsPage {
  private readonly api = inject(ApiService); private readonly retry$ = new Subject<void>();
  readonly form = inject(FormBuilder).nonNullable.group({ category: 'Museum', minReviews: 3, interval: 'month', city: '', dateFrom: '', dateTo: '', limit: 10 });
  readonly catalog = toSignal(this.api.catalog$.pipe(catchError(() => of(null))), { initialValue: null });
  readonly state = toSignal(merge(this.form.valueChanges.pipe(debounceTime(250)), this.retry$).pipe(startWith(null), switchMap(() => {
    const value = this.form.getRawValue();
    return remote(forkJoin({ rankings: this.api.rankings(Number(value.minReviews), value.category, value.city, Number(value.limit)), trends: this.api.trends(value.category, value.interval, value.city, value.dateFrom, value.dateTo) }));
  })), { initialValue: { status: 'loading' } as const });
  retry() { this.retry$.next(); }
  points(rows: Trend[], key: 'average_rating' | 'rolling_average_rating') { return rows.map((r, i) => `${this.x(i, rows.length)},${this.y(r[key])}`).join(' '); }
  x(index: number, count: number) { return count < 2 ? 320 : 40 + index * 560 / (count - 1); }
  y(rating: number) { return 235 - rating * 40; }
}
