import { Component, DestroyRef, inject, signal } from '@angular/core';
import { ReactiveFormsModule, FormBuilder } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { Subject, catchError, debounceTime, distinctUntilChanged, map, merge, of, switchMap, tap } from 'rxjs';
import { ApiService } from '../core/api.service';
import { DEFAULT_FILTERS, Filters } from '../core/models';
import { parseFilters } from '../core/filters';
import { remote } from '../core/remote';
import { SelectionService } from '../core/selection.service';
import { Rating } from '../shared/rating';
import { Loading } from '../shared/loading';
import { TravelIcon } from '../shared/travel-icon';

@Component({ selector: 'app-explore', imports: [ReactiveFormsModule, RouterLink, Rating, Loading, TravelIcon], templateUrl: './explore.html' })
export class ExplorePage {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly selection = inject(SelectionService);
  readonly filters = signal<Filters>(DEFAULT_FILTERS);
  readonly form = inject(FormBuilder).nonNullable.group({ q: '', country: '', category: '', min_rating: '', max_rating: '', accessible: '', sort: 'name', order: 'asc' });
  private readonly retry$ = new Subject<void>();
  readonly catalog = toSignal(this.api.catalog$.pipe(catchError(() => of(null))), { initialValue: null });
  readonly state = toSignal(merge(this.route.queryParamMap, this.retry$.pipe(map(() => this.route.snapshot.queryParamMap))).pipe(
    map(parseFilters), tap(filters => { this.filters.set(filters); this.form.patchValue(filters, { emitEvent: false }); }),
    switchMap(filters => remote(this.api.places(filters))),
  ), { initialValue: { status: 'loading' } as const });
  constructor() {
    this.form.valueChanges.pipe(debounceTime(300), distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      void this.router.navigate([], { relativeTo: this.route, queryParams: { ...this.form.getRawValue(), page: 1 }, replaceUrl: true });
    });
  }
  get returnUrl() { return this.router.url; }
  countries() { return [...new Set(this.catalog()?.cities.data.map(c => c.country) || [])].sort(); }
  changePage(page: number) { void this.router.navigate([], { relativeTo: this.route, queryParams: { ...this.filters(), page } }); }
  reset() { this.form.reset({ ...DEFAULT_FILTERS }, { emitEvent: false }); void this.router.navigate(['/explore']); }
  retry() { this.retry$.next(); }
  hasFilters() { const f = this.filters(); return !!(f.q || f.country || f.category || f.min_rating || f.max_rating || f.accessible); }
  chooseCategory(category: string) { this.form.controls.category.setValue(category); }
  categoryArt(category: string) { return '/photos/' + (['Park', 'Museum', 'Cafe', 'Restaurant', 'Attraction'].includes(category) ? category.toLowerCase() : 'attraction') + '.jpg'; }
}
