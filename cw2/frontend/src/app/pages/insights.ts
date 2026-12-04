import { Component, DestroyRef, inject, Pipe, PipeTransform } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { Subject, debounceTime, forkJoin, map, merge, of, switchMap, tap } from 'rxjs';
import { ApiService } from '../core/api.service';
import { Trend, Summary } from '../core/models';
import { remote } from '../core/remote';
import { trendPeriod } from '../core/trend-period';
import { RememberPosition, ListReady } from '../shared/list-position';
import { Loading } from '../shared/loading';
@Pipe({ name: 'starCount' })
export class StarCount implements PipeTransform {
  transform(rows: Summary['star_distribution'], star: number) {
    return rows.find((row) => row._id === star)?.count || 0;
  }
}
@Component({
  selector: 'app-insights',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    DecimalPipe,
    Loading,
    StarCount,
    RememberPosition,
    ListReady,
  ],
  templateUrl: './insights.html',
})
export class InsightsPage {
  readonly api = inject(ApiService);
  private readonly retry$ = new Subject<void>();
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroy = inject(DestroyRef);
  readonly form = inject(FormBuilder).nonNullable.group(
    {
      category: 'Museum',
      minReviews: [
        3,
        [Validators.required, Validators.min(1), Validators.max(200), Validators.pattern(/^\d+$/)],
      ],
      interval: 'month',
      city: '',
      dateFrom: '',
      dateTo: '',
      limit: [
        10,
        [Validators.required, Validators.min(1), Validators.max(100), Validators.pattern(/^\d+$/)],
      ],
    },
    {
      validators: (control) => {
        const f = control.getRawValue();
        return f.dateFrom && f.dateTo && f.dateFrom > f.dateTo ? { dateRange: true } : null;
      },
    },
  );
  readonly catalogState = toSignal(this.api.catalogState$, {
    initialValue: { status: 'loading' } as const,
  });
  readonly catalog = toSignal(this.api.catalog$, { initialValue: null });
  readonly state = toSignal(
    merge(
      this.route.queryParamMap,
      this.retry$.pipe(map(() => this.route.snapshot.queryParamMap)),
    ).pipe(
      tap((params) => {
        const integer = (key: string, fallback: number, max: number) => {
          const n = Number(params.get(key) || fallback);
          return Number.isInteger(n) && n >= 1 && n <= max ? n : fallback;
        };
        this.form.reset(
          {
            category: params.has('category') ? params.get('category')! : 'Museum',
            city: params.get('city') || '',
            interval: ['day', 'week', 'month', 'quarter'].includes(params.get('interval') || '')
              ? params.get('interval')!
              : 'month',
            minReviews: integer('minReviews', 3, 200),
            limit: integer('limit', 10, 100),
            dateFrom: params.get('dateFrom') || '',
            dateTo: params.get('dateTo') || '',
          },
          { emitEvent: false },
        );
      }),
      switchMap(() => {
        const f = this.form.getRawValue();
        return this.form.invalid
          ? of({
              status: 'error',
              message: 'Check the date range and ranking limits before updating insights.',
            } as const)
          : remote(
              forkJoin({
                rankings: this.api.rankings(f.minReviews, f.category, f.city, f.limit),
                trends: this.api.trends(f.category, f.interval, f.city, f.dateFrom, f.dateTo),
              }),
            );
      }),
    ),
    { initialValue: { status: 'loading' } as const },
  );
  constructor() {
    this.form.valueChanges
      .pipe(debounceTime(250), takeUntilDestroyed(this.destroy))
      .subscribe(() => {
        if(this.form.invalid) return;
        void this.router.navigate([], { relativeTo:this.route, queryParams:this.form.getRawValue(), replaceUrl:true, scroll:'manual' });
      });
  }

  get returnUrl() {
    return this.router.url;
  }
  retry() {
    this.retry$.next();
  }
  refreshOverview() {
    this.api.refreshCatalog();
  }
  total(summary: Summary, key: 'places' | 'reviews') {
    return summary.categories.reduce((n, c) => n + c[key], 0);
  }
  groups(rows: Trend[]) {
    return [...new Set(rows.map((r) => r.category))].map((category) => ({
      category,
      rows: rows.filter((r) => r.category === category),
    }));
  }
  label(period: string) {
    return trendPeriod(period, this.form.controls.interval.value);
  }
  points(rows: Trend[], key: 'average_rating' | 'rolling_average_rating') {
    return rows.map((r) => `${this.x(r.period, rows)},${this.y(r[key])}`).join(' ');
  }
  x(period: string, rows: Trend[]) {
    const start = Date.parse(rows[0].period),
      end = Date.parse(rows[rows.length - 1].period);
    return start === end ? 320 : 40 + ((Date.parse(period) - start) * 560) / (end - start);
  }
  y(rating: number) {
    return 235 - rating * 40;
  }
  ticks(rows: Trend[]) {
    return [...new Set([0, Math.floor((rows.length - 1) / 2), rows.length - 1])].map(
      (index) => rows[index],
    );
  }
}
