import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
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
} from 'rxjs';
import { ApiService } from '../core/api.service';
import { City } from '../core/models';
import { errorMessage, remote } from '../core/remote';
import { Loading } from '../shared/loading';
import { Rating } from '../shared/rating';

@Component({
  selector: 'app-cities',
  imports: [ReactiveFormsModule, RouterLink, DecimalPipe, Loading],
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
      <div class="city-grid">
        @for (city of result.data.data; track city._id) {
          <article class="city-card">
            <img src="/photos/attraction.jpg" alt="" loading="lazy" width="800" height="450" />
            <div>
              <p>{{ city.country }}</p>
              <h3>
                <a [routerLink]="['/cities', city._id]">{{ city.name }}</a>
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
              <a [routerLink]="['/cities', city._id]">{{ city.name }}, {{ city.country }}</a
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
  private readonly reload$ = new Subject<void>();
  readonly page = signal(1);
  readonly form = inject(FormBuilder).nonNullable.group({
    name: '',
    country: '',
    sort: 'name',
    order: 'asc',
  });
  readonly state = toSignal(
    this.reload$.pipe(
      startWith(null),
      switchMap(() => {
        const f = this.form.getRawValue();
        return remote(this.api.cities(this.page(), f.name, f.country, f.sort, f.order));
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
    this.page.set(page);
    this.reload$.next();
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
  imports: [RouterLink, ReactiveFormsModule, Rating, Loading],
  template: `
    <a class="back-link" routerLink="/cities">← Back to cities</a>
    @let result = state();
    @if (result.status === 'loading') {
      <app-loading />
    }
    @if (result.status === 'error') {
      <p class="error" role="alert">{{ result.message }}</p>
      <button (click)="refresh()">Try again</button>
    }
    @if (result.status === 'ready') {
      <section class="page-intro compact">
        <div>
          <p class="section-label">{{ result.data.city.body?.country }}</p>
          <h1>A little time in {{ result.data.city.body?.name }}.</h1>
          <p>{{ result.data.city.body?.description }}</p>
        </div>
      </section>
      <form [formGroup]="form" class="city-search" (submit)="$event.preventDefault()">
        <label for="city-place-search">Find a place in this city</label
        ><input
          id="city-place-search"
          formControlName="q"
          type="search"
          maxlength="200"
          placeholder="A garden, gallery or café…"
        />
      </form>
      <div class="results-heading">
        <h2>Places to discover</h2>
        <p>{{ result.data.places.total }} places</p>
      </div>
      <div class="places-grid">
        @for (place of result.data.places.data; track place._id) {
          <article class="place-card">
            <a
              class="postcard-scene"
              [routerLink]="['/places', cityId, place._id]"
              tabindex="-1"
              aria-hidden="true"
              ><img [src]="photo(place.category)" alt="" loading="lazy" width="800" height="450"
            /></a>
            <div class="place-content">
              <p class="city-label">{{ place.category }}</p>
              <h3>
                <a [routerLink]="['/places', cityId, place._id]">{{ place.name }}</a>
              </h3>
              <app-rating [value]="place.average_rating" [count]="place.review_count" />
              <p>{{ place.address }}</p>
            </div>
          </article>
        } @empty {
          <p>No places match. Try a broader search.</p>
        }
      </div>
      @if (result.data.places.pages > 1) {
        <nav class="pagination" aria-label="Places in city">
          <button class="secondary" [disabled]="page() <= 1" (click)="refresh(page() - 1)">
            Previous places</button
          ><span>{{ page() }} / {{ result.data.places.pages }}</span
          ><button
            class="secondary"
            [disabled]="page() >= result.data.places.pages"
            (click)="refresh(page() + 1)"
          >
            Next places
          </button>
        </nav>
      }
    }
  `,
})
export class CityPage {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroy = inject(DestroyRef);
  private readonly reload$ = new BehaviorSubject(0);
  readonly page = signal(1);
  readonly form = inject(FormBuilder).nonNullable.group({ q: '' });
  readonly state = toSignal(
    combineLatest([this.route.paramMap, this.reload$]).pipe(
      switchMap(([p]) =>
        remote(
          forkJoin({
            city: this.api.city(p.get('cityId')!),
            places: this.api.cityPlaces(p.get('cityId')!, this.page(), this.form.controls.q.value),
          }),
        ),
      ),
    ),
    { initialValue: { status: 'loading' } as const },
  );
  get cityId() {
    return this.route.snapshot.paramMap.get('cityId')!;
  }
  constructor() {
    this.form.valueChanges
      .pipe(debounceTime(300), takeUntilDestroyed(this.destroy))
      .subscribe(() => this.refresh(1));
  }
  refresh(page = this.page()) {
    this.page.set(page);
    this.reload$.next(this.reload$.value + 1);
  }
  photo(category: string) {
    return (
      '/photos/' +
      (['Park', 'Museum', 'Cafe', 'Restaurant', 'Attraction'].includes(category)
        ? category.toLowerCase()
        : 'attraction') +
      '.jpg'
    );
  }
}
