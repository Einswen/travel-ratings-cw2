import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DecimalPipe } from '@angular/common';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  BehaviorSubject,
  Subject,
  combineLatest,
  debounceTime,
  forkJoin,
  startWith,
  switchMap,
  map,
  tap,
  merge,
  of,
  scan,
  distinctUntilChanged,
  catchError,
} from 'rxjs';
import { ApiService } from '../core/api.service';
import { RememberPosition, ReturnTo, ListReady } from '../shared/list-position';
import { TravelPhoto, cityPhotoChain, photoFallback, placePhotoChain } from '../shared/travel-photo';
import { PlaceFilters, validRatingRange, ratingRangeError } from '../shared/place-filters';
import { parseFilters } from '../core/filters';
import { DEFAULT_FILTERS, Filters, Page, Place, City } from '../core/models';
import { errorMessage, remote } from '../core/remote';
import { Loading } from '../shared/loading';
import { Rating } from '../shared/rating';

@Component({
  selector: 'app-cities',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    DecimalPipe,
    Loading,
    TravelPhoto,
    RememberPosition,
    ListReady,
  ],
  template: `
    <section class="page-intro compact">
      <div>
        <p class="section-label">Follow your curiosity</p>
        <h1>Every city, a new chapter.</h1>
        <p>Browse destinations or find a place within reach of your next stop.</p>
      </div>
    </section>
    <form class="insight-filters" [formGroup]="form" (submit)="$event.preventDefault()">
      <div>
        <label for="city-name">City name</label
        ><input id="city-name" formControlName="name" type="search" maxlength="200" />
      </div>
      <div>
        <label for="city-country">Country name</label
        ><input id="city-country" formControlName="country" maxlength="200" />
      </div>
      <div>
        <label for="city-sort">Sort cities</label
        ><select id="city-sort" formControlName="sort">
          <option value="name">City name</option>
          <option value="country">Country</option>
        </select>
      </div>
      <div>
        <label for="city-order">City order</label
        ><select id="city-order" formControlName="order">
          <option value="asc">A to Z</option>
          <option value="desc">Z to A</option>
        </select>
      </div>
    </form>
    @let result = state();
    @if (result.status === 'loading') {
      <app-loading />
    }
    @if (result.status === 'error') {
      <p class="error" role="alert">{{ result.message }}</p>
      <button (click)="refresh()">Try again</button>
    }
    @if (result.status === 'ready') {
      <div class="results-heading">
        <h2>Choose a destination</h2>
        <p>{{ result.data.total }} cities</p>
      </div>
      <div class="city-grid" [appListReady]="true">
        @for (city of result.data.data; track city._id) {
          <article class="city-card">
            <img
              [appTravelPhoto]="city.image_url"
              [photoChain]="cityChain(city.name)"
              alt=""
              loading="lazy"
              width="800"
              height="450"
            />
            <div>
              <p>{{ city.country }}</p>
              <h3>
                <a
                  appRememberPosition
                  [routerLink]="['/cities', city._id]"
                  [queryParams]="{ from: currentUrl }"
                  >{{ city.name }}</a
                >
              </h3>
              <p>{{ city.description }}</p>
            </div>
          </article>
        } @empty {
          <p>No cities match. Try another name or country.</p>
        }
      </div>
      @if (result.data.pages > 1) {
        <nav class="pagination" aria-label="City pages">
          <button class="secondary" [disabled]="page() <= 1" (click)="refresh(page() - 1)">
            Previous cities</button
          ><span>{{ page() }} / {{ result.data.pages }}</span
          ><button
            class="secondary"
            [disabled]="page() >= result.data.pages"
            (click)="refresh(page() + 1)"
          >
            Next cities
          </button>
        </nav>
      }
    }
    <section class="account-panel nearby-panel" aria-labelledby="nearby-title">
      <h2 id="nearby-title">Somewhere nearby</h2>
      <p>Pick your starting coordinates and how far you would like to wander.</p>
      <form [formGroup]="nearbyForm" (ngSubmit)="findNearby()" class="nearby-form">
        <div>
          <label for="nearby-lat">Latitude</label
          ><input
            id="nearby-lat"
            formControlName="latitude"
            type="number"
            min="-90"
            max="90"
            step="any"
          />
        </div>
        <div>
          <label for="nearby-lon">Longitude</label
          ><input
            id="nearby-lon"
            formControlName="longitude"
            type="number"
            min="-180"
            max="180"
            step="any"
          />
        </div>
        <div>
          <label for="nearby-radius">Within kilometres</label
          ><input
            id="nearby-radius"
            formControlName="radius"
            type="number"
            min="0.1"
            max="20000"
            step="any"
          />
        </div>
        <button [disabled]="nearbyBusy()">
          {{ nearbyBusy() ? 'Looking nearby…' : 'Find nearby cities' }}
        </button>
      </form>
      @if (nearbyForm.touched && nearbyForm.invalid) {
        <p class="field-error">
          Enter latitude from −90 to 90, longitude from −180 to 180 and a radius from 0.1 to 20,000
          km.
        </p>
      }
      @if (nearbyError()) {
        <p class="error" role="alert">{{ nearbyError() }}</p>
      }
      @if (nearbyCities(); as cities) {
        <ul class="nearby-results">
          @for (city of cities; track city._id) {
            <li>
              <a
                appRememberPosition
                [routerLink]="['/cities', city._id]"
                [queryParams]="{ from: currentUrl }"
                >{{ city.name }}, {{ city.country }}</a
              ><span>{{ (city.distance_metres || 0) / 1000 | number: '1.1-1' }} km away</span>
            </li>
          } @empty {
            <li>No cities in this radius. Try a wider area.</li>
          }
        </ul>
      }
    </section>
  `,
})
export class CitiesPage {
  private readonly api = inject(ApiService);
  private readonly destroy = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  get currentUrl() {
    return this.router.url;
  }
  photo(category: string, city?: string) {
    return photoFallback(city, category);
  }
  chain(place: Place) {
    return placePhotoChain(place);
  }
  cityChain(name: string) {
    return cityPhotoChain(name);
  }
  private readonly reload$ = new Subject<void>();
  readonly page = signal(1);
  readonly form = inject(FormBuilder).nonNullable.group({
    name: '',
    country: '',
    sort: 'name',
    order: 'asc',
  });
  readonly state = toSignal(
    merge(
      this.route.queryParamMap,
      this.reload$.pipe(map(() => this.route.snapshot.queryParamMap)),
    ).pipe(
      tap((params) => {
        const page = Number(params.get('page') || 1);
        this.page.set(Number.isSafeInteger(page) && page > 0 ? page : 1);
        this.form.patchValue(
          {
            name: params.get('name') || '',
            country: params.get('country') || '',
            sort: params.get('sort') === 'country' ? 'country' : 'name',
            order: params.get('order') === 'desc' ? 'desc' : 'asc',
          },
          { emitEvent: false },
        );
      }),
      switchMap(() => {
        const f = this.form.getRawValue();
        return remote(this.api.cities(this.page(), f.name, f.country, f.sort, f.order));
      }),
      tap((result) => {
        if (result.status === 'ready' && result.data.pages > 0 && this.page() > result.data.pages)
          this.refresh(result.data.pages);
      }),
    ),
    { initialValue: { status: 'loading' } as const },
  );
  readonly nearbyForm = inject(FormBuilder).nonNullable.group({
    latitude: [51.5074, [Validators.required, Validators.min(-90), Validators.max(90)]],
    longitude: [-0.1278, [Validators.required, Validators.min(-180), Validators.max(180)]],
    radius: [200, [Validators.required, Validators.min(0.1), Validators.max(20000)]],
  });
  readonly nearbyBusy = signal(false);
  readonly nearbyError = signal('');
  readonly nearbyCities = signal<City[] | null>(null);
  constructor() {
    this.form.valueChanges
      .pipe(debounceTime(300), takeUntilDestroyed(this.destroy))
      .subscribe(() => this.refresh(1));
  }
  refresh(page = this.page()) {
    const queryParams = { ...this.form.getRawValue(), page };
    const target = this.router
      .createUrlTree([], { relativeTo: this.route, queryParams })
      .toString();
    if (target === this.router.url) this.reload$.next();
    else void this.router.navigate([], { relativeTo: this.route, queryParams, scroll: 'manual' });
  }
  findNearby() {
    this.nearbyForm.markAllAsTouched();
    if (this.nearbyForm.invalid || this.nearbyBusy()) return;
    const f = this.nearbyForm.getRawValue();
    this.nearbyBusy.set(true);
    this.nearbyError.set('');
    this.api
      .nearby(f.longitude, f.latitude, f.radius)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (r) => {
          this.nearbyCities.set(r.data);
          this.nearbyBusy.set(false);
        },
        error: (e) => {
          this.nearbyBusy.set(false);
          this.nearbyError.set(errorMessage(e));
        },
      });
  }
}

@Component({
  selector: 'app-city',
  imports: [
    RouterLink,
    ReactiveFormsModule,
    Rating,
    Loading,
    TravelPhoto,
    PlaceFilters,
    RememberPosition,
    ReturnTo,
    ListReady,
  ],
  template: `
    <a class="back-link" [href]="backUrl" [appReturnTo]="backUrl">← Back to cities</a>
    @let context = cityState();
    @if (context.status === 'loading') {
      <app-loading />
    }
    @if (context.status === 'error') {
      <section class="empty" role="alert">
        <h1>This city could not be loaded</h1>
        <p>{{ context.message }}</p>
        <div class="actions">
          <button (click)="retry()">Try again</button
          ><a class="button secondary" routerLink="/cities">Browse cities</a>
        </div>
      </section>
    }
    @if (context.status === 'ready') {
      <section class="page-intro compact">
        <div>
          <p class="section-label">{{ context.data.body?.country }}</p>
          <h1>A little time in {{ context.data.body?.name }}.</h1>
          <p>{{ context.data.body?.description }}</p>
        </div>
      </section>
      <app-place-filters
        [form]="form"
        [showCountry]="false"
        [categories]="categories()"
        prefix="city-"
      />
      @if (catalogState().status === 'error') {
        <p class="error" role="alert">
          Filter options could not be loaded.
          <button (click)="reloadCatalog()">Retry filter options</button>
        </p>
      }
      @let result = state();
      <div class="discovery-status" role="status">
        @if (result.status === 'loading' && result.data) {
          Updating places…
        }
      </div>
      @if (result.status === 'loading' && !result.data) {
        <app-loading />
      }
      @if (result.status === 'error') {
        <p class="error" role="alert">{{ result.message }}</p>
        <button (click)="retry()">Try again</button>
      }
      @if (result.data; as data) {
        <section
          class="discovery-results"
          [appListReady]="result.status === 'ready'"
          aria-label="Places in this city"
          [attr.aria-busy]="result.status === 'loading'"
          [class.is-updating]="result.status === 'loading'"
        >
          <div class="results-heading">
            <h2>Places to discover</h2>
            <p>{{ data.total }} places</p>
            <button class="text-button" (click)="reset()">Reset city filters</button>
          </div>
          <div class="places-grid" [attr.inert]="result.status !== 'ready' ? '' : null">
            @for (place of data.data; track place._id) {
              <article class="place-card">
                <a
                  appRememberPosition
                  class="postcard-scene"
                  [routerLink]="['/places', cityId, place._id]"
                  [queryParams]="{ from: currentUrl }"
                  tabindex="-1"
                  aria-hidden="true"
                  ><img
                    [appTravelPhoto]="place.image_url"
                    [photoChain]="chain(place)"
                    alt=""
                    loading="lazy"
                    width="800"
                    height="450"
                /></a>
                <div class="place-content">
                  <p class="city-label">{{ place.category }}</p>
                  <h3>
                    <a
                      appRememberPosition
                      [routerLink]="['/places', cityId, place._id]"
                      [queryParams]="{ from: currentUrl }"
                      >{{ place.name }}</a
                    >
                  </h3>
                  <app-rating [value]="place.average_rating" [count]="place.review_count" />
                  <p>{{ place.address }}</p>
                </div>
              </article>
            } @empty {
              <section class="empty">
                <h3>No places match these filters</h3>
                <p>Try a broader search to explore this city.</p>
                <button (click)="reset()">Show all city places</button>
              </section>
            }
          </div>
          @if (data.pages > 1) {
            <nav class="pagination" aria-label="Places in city">
              <button
                class="secondary"
                [disabled]="result.status !== 'ready' || data.page <= 1"
                (click)="changePage(data.page - 1)"
              >
                Previous places</button
              ><span>{{ data.page }} / {{ data.pages }}</span
              ><button
                class="secondary"
                [disabled]="result.status !== 'ready' || data.page >= data.pages"
                (click)="changePage(data.page + 1)"
              >
                Next places
              </button>
            </nav>
          }
        </section>
      }
    }
  `,
})
export class CityPage {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroy = inject(DestroyRef);
  private readonly reload$ = new Subject<void>();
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
  readonly catalogState = toSignal(this.api.catalogState$, {
    initialValue: { status: 'loading' } as const,
  });
  readonly catalog = toSignal(this.api.catalog$, { initialValue: null });
  readonly cityState = toSignal(
    merge(this.route.paramMap, this.reload$.pipe(map(() => this.route.snapshot.paramMap))).pipe(
      switchMap((params) => remote(this.api.city(params.get('cityId')!))),
    ),
    { initialValue: { status: 'loading' } as const },
  );
  readonly state = toSignal(
    combineLatest([
      this.route.paramMap,
      merge(
        this.route.queryParamMap,
        this.reload$.pipe(map(() => this.route.snapshot.queryParamMap)),
      ),
    ]).pipe(
      map(([params, query]) => ({
        city: params.get('cityId')!,
        filters: { ...parseFilters(query), country: '' },
      })),
      tap(({ filters }) => {
        this.filters.set(filters);
        this.form.patchValue(filters, { emitEvent: false });
      }),
      switchMap(({ city, filters }) =>
        ratingRangeError(filters)
          ? of({ status: 'error', message: ratingRangeError(filters) } as const)
          : remote(this.api.cityPlaces(city, filters)),
      ),
      tap((result) => {
        if (result.status === 'ready' && result.data.page !== this.filters().page)
          this.navigate({ ...this.filters(), page: result.data.page });
      }),
      scan(
        (previous: { status: string; data: Page<Place> | null; message: string }, result) => ({
          status: result.status,
          data: result.status === 'ready' ? result.data : previous.data,
          message: result.status === 'error' ? result.message : '',
        }),
        { status: 'loading', data: null, message: '' },
      ),
    ),
    { initialValue: { status: 'loading', data: null as Page<Place> | null, message: '' } },
  );
  constructor() {
    merge(
      this.form.controls.q.valueChanges.pipe(debounceTime(300)),
      ...Object.entries(this.form.controls)
        .filter(([key]) => key !== 'q')
        .map(([, control]) => control.valueChanges),
    )
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe(() => this.navigate({ ...this.form.getRawValue(), page: 1 }));
  }
  get cityId() {
    return this.route.snapshot.paramMap.get('cityId')!;
  }
  get currentUrl() {
    return this.router.url;
  }
  get backUrl() {
    const from = this.route.snapshot.queryParamMap.get('from');
    return from && /^\/cities(?:\?|$)/.test(from) ? from : '/cities';
  }
  private navigate(filters: Filters) {
    const queryParams = {
      ...Object.fromEntries(
        Object.entries(filters).filter(
          ([key, value]) => value !== '' && value !== DEFAULT_FILTERS[key as keyof Filters],
        ),
      ),
      from: this.route.snapshot.queryParamMap.get('from'),
    };
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      replaceUrl: true,
      scroll: 'manual',
    });
  }
  categories() {
    return this.catalog()?.summary.categories.map((c) => c._id) || [];
  }
  reloadCatalog() {
    this.api.refreshCatalog();
  }
  changePage(page: number) {
    this.navigate({ ...this.filters(), page });
  }
  reset() {
    this.navigate(DEFAULT_FILTERS);
  }
  retry() {
    this.reload$.next();
  }
  photo(category: string, city?: string) {
    return photoFallback(city, category);
  }
  chain(place: Place) {
    return placePhotoChain(place);
  }
  cityChain(name: string) {
    return cityPhotoChain(name);
  }
}
