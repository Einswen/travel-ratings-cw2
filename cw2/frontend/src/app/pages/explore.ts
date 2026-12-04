import { Component, DestroyRef, inject, signal } from '@angular/core';
import { ReactiveFormsModule, FormBuilder } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  Subject,
  catchError,
  debounceTime,
  distinctUntilChanged,
  map,
  merge,
  of,
  scan,
  switchMap,
  tap,
} from 'rxjs';
import { ApiService } from '../core/api.service';
import { DEFAULT_FILTERS, Filters, Page, Place } from '../core/models';
import { RememberPosition, ListReady } from '../shared/list-position';
import { TravelPhoto } from '../shared/travel-photo';
import { PlaceFilters, validRatingRange, ratingRangeError } from '../shared/place-filters';
import { parseFilters } from '../core/filters';
import { Remote, remote } from '../core/remote';
import { SelectionService } from '../core/selection.service';
import { Rating } from '../shared/rating';
import { Loading } from '../shared/loading';
import { TravelIcon } from '../shared/travel-icon';

interface DiscoveryState {
  status: 'loading' | 'ready' | 'error';
  data: Page<Place> | null;
  filters: Filters | null;
  message: string;
}
const INITIAL_STATE: DiscoveryState = { status: 'loading', data: null, filters: null, message: '' };

@Component({
  selector: 'app-explore',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    Rating,
    Loading,
    TravelIcon,
    TravelPhoto,
    PlaceFilters,
    RememberPosition,
    ListReady,
  ],
  templateUrl: './explore.html',
})
export class ExplorePage {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly selection = inject(SelectionService);
  readonly filters = signal<Filters>(DEFAULT_FILTERS);
  readonly form = inject(FormBuilder).nonNullable.group(
    {
      q: '',
      country: '',
      category: '',
      min_rating: '',
      max_rating: '',
      accessible: '',
      sort: 'name',
      order: 'asc',
    },
    { validators: validRatingRange },
  );
  private readonly retry$ = new Subject<void>();
  readonly catalogState = toSignal(this.api.catalogState$, {
    initialValue: { status: 'loading' } as const,
  });
  readonly catalog = toSignal(this.api.catalog$, { initialValue: null });
  categories() {
    return this.catalog()?.summary.categories.map((c) => c._id) || [];
  }
  reloadCatalog() {
    this.api.refreshCatalog();
  }
  readonly state = toSignal(
    merge(
      this.route.queryParamMap.pipe(
        map(parseFilters),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
      ),
      this.retry$.pipe(map(() => parseFilters(this.route.snapshot.queryParamMap))),
    ).pipe(
      tap((filters) => {
        this.filters.set(filters);
        this.form.patchValue(filters, { emitEvent: false });
      }),
      switchMap((filters) =>
        (ratingRangeError(filters)
          ? of<Remote<Page<Place>>>({ status: 'error', message: ratingRangeError(filters) })
          : remote(this.api.places(filters))
        ).pipe(map((result) => ({ result, filters }))),
      ),
      // Keep the last successful result and its query together while the next request runs.
      tap(({ result, filters }) => {
        if (result.status === 'ready' && result.data.page !== filters.page)
          this.navigate({ ...filters, page: result.data.page }, true);
      }),
      scan(
        (
          { data, filters: previousFilters }: DiscoveryState,
          { result, filters },
        ): DiscoveryState => ({
          status: result.status,
          data: result.status === 'ready' ? result.data : data,
          filters: result.status === 'ready' ? filters : previousFilters,
          message: result.status === 'error' ? result.message : '',
        }),
        INITIAL_STATE,
      ),
    ),
    { initialValue: INITIAL_STATE },
  );
  constructor() {
    // Typing is debounced; native selects and category shortcuts respond immediately.
    const choices = Object.entries(this.form.controls)
      .filter(([name]) => name !== 'q')
      .map(([, control]) => control.valueChanges);
    merge(this.form.controls.q.valueChanges.pipe(debounceTime(300)), ...choices)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.navigate({ ...this.form.getRawValue(), page: 1 }, true);
      });
  }
  private navigate(filters: Filters, replaceUrl = false) {
    const queryParams = Object.fromEntries(
      Object.entries(filters).filter(
        ([key, value]) => value !== '' && value !== DEFAULT_FILTERS[key as keyof Filters],
      ),
    );
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      replaceUrl,
      scroll: 'manual',
    });
  }
  get returnUrl() {
    return this.router.url;
  }
  countries() {
    return [...new Set(this.catalog()?.cities.data.map((c) => c.country) || [])].sort();
  }
  changePage(page: number) {
    this.navigate({ ...this.filters(), page });
  }
  reset() {
    this.form.reset({ ...DEFAULT_FILTERS }, { emitEvent: false });
    this.navigate(DEFAULT_FILTERS);
  }
  retry() {
    this.retry$.next();
  }
  hasFilters() {
    const f = this.filters();
    return !!(f.q || f.country || f.category || f.min_rating || f.max_rating || f.accessible);
  }
  chooseCategory(category: string) {
    this.form.controls.category.setValue(category);
  }
  categoryArt(category: string) {
    return (
      '/photos/' +
      (['Park', 'Museum', 'Cafe', 'Restaurant', 'Attraction'].includes(category)
        ? category.toLowerCase()
        : 'attraction') +
      '.jpg'
    );
  }
}
