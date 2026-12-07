import { Component, DestroyRef, inject, signal } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { HttpResponse } from '@angular/common/http';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, finalize, forkJoin } from 'rxjs';
import { ApiService } from '../core/api.service';
import {
  Audit,
  City,
  CityInput,
  DEFAULT_FILTERS,
  Page,
  Place,
  PlaceInput,
  User,
} from '../core/models';
import { errorMessage } from '../core/remote';

@Component({
  selector: 'app-manage',
  imports: [ReactiveFormsModule, DatePipe, RouterLink],
  templateUrl: './manage.html',
})
export class ManagePage {
  readonly api = inject(ApiService);
  private readonly destroy = inject(DestroyRef);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly tab = signal<'destinations' | 'users' | 'audit'>('destinations');
  readonly health = signal('Checking connection…');
  readonly cities = signal<Page<City> | null>(null);
  readonly cityPage = signal(1);
  readonly selectedCity = signal<City | null>(null);
  readonly places = signal<Page<Place> | null>(null);
  readonly placePage = signal(1);
  readonly users = signal<Page<User & { active: boolean }> | null>(null);
  readonly audit = signal<Page<Audit> | null>(null);
  readonly userPage = signal(1);
  readonly auditPage = signal(1);
  readonly editing = signal<{
    kind: 'city' | 'place';
    id: string;
    etag: string;
    original: Record<string, unknown>;
  } | null>(null);
  readonly editorKind = signal<'city' | 'place' | null>(null);
  readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(250)]],
    country: ['', [Validators.maxLength(250)]],
    category: ['Park', [Validators.maxLength(250)]],
    address: ['', [Validators.maxLength(250)]],
    description: ['', [Validators.maxLength(2000)]],
    image_url: ['', [Validators.pattern(/^$|^https?:\/\/[^\s]+$/), Validators.maxLength(250)]],
    latitude: [''],
    longitude: [''],
    accessible: [true],
    price_level: [0, [Validators.min(0), Validators.max(4)]],
    mode: ['PATCH' as 'PATCH' | 'PUT'],
  });
  constructor() {
    this.loadCities();
    this.api
      .health()
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (r) => this.health.set(r.status === 'ok' ? 'Connected' : 'Unavailable'),
        error: () => this.health.set('Connection unavailable'),
      });
  }
  hasDraft() {
    return this.form.dirty;
  }
  canLeave() {
    return !this.hasDraft() || confirm('Discard unsaved destination changes?');
  }
  switchTab(tab: 'destinations' | 'users' | 'audit') {
    if (this.busy()) return;
    this.tab.set(tab);
    if (tab === 'users') this.loadUsers();
    if (tab === 'audit') this.loadAudit();
  }
  loadCities(page = this.cityPage()) {
    this.cityPage.set(page);
    this.api
      .cities(page)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (r) => {
          if (page > Math.max(1, r.pages)) this.loadCities(Math.max(1, r.pages));
          else this.cities.set(r);
        },
        error: (e) => this.error.set(errorMessage(e)),
      });
  }
  selectCity(city: City) {
    if (!this.canLeave()) return;
    this.cancelEditor(true);
    this.selectedCity.set(city);
    this.loadPlaces(1);
  }
  loadPlaces(page = this.placePage()) {
    const city = this.selectedCity();
    if (!city) return;
    this.placePage.set(page);
    this.api
      .cityPlaces(city._id, { ...DEFAULT_FILTERS, page })
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (r) => {
          if (page > Math.max(1, r.pages)) this.loadPlaces(Math.max(1, r.pages));
          else this.places.set(r);
        },
        error: (e) => this.error.set(errorMessage(e)),
      });
  }
  loadUsers(page = this.userPage()) {
    this.userPage.set(page);
    this.api
      .users(page)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({ next: (r) => this.users.set(r), error: (e) => this.error.set(errorMessage(e)) });
  }
  setRole(user: User & { active: boolean }, role: 'user' | 'admin') {
    if (user.role === role) return;
    this.changeUser(user, { role }, `Role changed to ${role}.`);
  }
  toggleActive(user: User & { active: boolean }) {
    const next = !user.active;
    if (!confirm(`${next ? 'Reactivate' : 'Deactivate'} ${user.username}?`)) return;
    this.changeUser(user, { active: next }, next ? 'Account reactivated.' : 'Account deactivated.');
  }
  private changeUser(
    user: User & { active: boolean },
    patch: { role?: 'user' | 'admin'; active?: boolean },
    message: string,
  ) {
    this.busy.set(true);
    this.error.set('');
    this.api
      .updateUser(user._id, patch)
      .pipe(
        finalize(() => this.busy.set(false)),
        takeUntilDestroyed(this.destroy),
      )
      .subscribe({
        next: () => {
          this.notice.set(message);
          this.loadUsers();
        },
        error: (e) => this.error.set(errorMessage(e)),
      });
  }
  loadAudit(page = this.auditPage()) {
    this.auditPage.set(page);
    this.api
      .audit(page)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({ next: (r) => this.audit.set(r), error: (e) => this.error.set(errorMessage(e)) });
  }
  newRecord(kind: 'city' | 'place') {
    if (this.busy() || !this.canLeave()) return;
    this.editing.set(null);
    this.editorKind.set(kind);
    this.form.reset();
    this.error.set('');
    this.notice.set('');
  }
  edit(kind: 'city' | 'place', id: string) {
    if (this.busy() || !this.canLeave()) return;
    this.busy.set(true);
    this.error.set('');
    const request: Observable<HttpResponse<City | Place>> =
      kind === 'city' ? this.api.city(id) : this.api.placeVersion(this.selectedCity()!._id, id);
    request
      .pipe(
        finalize(() => this.busy.set(false)),
        takeUntilDestroyed(this.destroy),
      )
      .subscribe({
        next: (r) => {
          const tag = r.headers.get('ETag');
          if (!tag || !r.body) {
            this.error.set('Could not open these details. Refresh and try again.');
            return;
          }
          const data = r.body as City & Place & { image_url?: string };
          this.editorKind.set(kind);
          this.editing.set({ kind, id, etag: tag, original: { ...data } });
          this.form.reset({
            name: data.name,
            country: data.country || '',
            category: data.category || 'Park',
            address: data.address || '',
            description: data.description || '',
            image_url: data.image_url || '',
            latitude: data.location ? String(data.location.coordinates[1]) : '',
            longitude: data.location ? String(data.location.coordinates[0]) : '',
            accessible: data.accessible ?? true,
            price_level: data.price_level ?? 0,
            mode: 'PATCH',
          });
        },
        error: (e) => this.error.set(errorMessage(e)),
      });
  }
  cancelEditor(force = false) {
    if (!force && !this.canLeave()) return;
    this.editorKind.set(null);
    this.editing.set(null);
    this.form.reset();
  }
  save() {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.busy() || !this.editorKind()) return;
    const f = this.form.getRawValue();
    const kind = this.editorKind()!;
    if (
      (kind === 'city' && !f.country.trim()) ||
      (kind === 'place' && (!f.category.trim() || !f.address.trim() || !f.description.trim()))
    ) {
      this.error.set(
        kind === 'city' ? 'Enter a country.' : 'Enter category, address and description.',
      );
      return;
    }
    const data: Record<string, unknown> = { name: f.name.trim() };
    if (kind === 'city') data['country'] = f.country.trim();
    else
      Object.assign(data, {
        category: f.category.trim(),
        address: f.address.trim(),
        description: f.description.trim(),
        accessible: f.accessible,
        price_level: Number(f.price_level),
      });
    if (kind === 'city' && f.description.trim()) data['description'] = f.description.trim();
    if (f.image_url.trim()) data['image_url'] = f.image_url.trim();
    if (f.latitude !== '' || f.longitude !== '') {
      const lat = Number(f.latitude),
        lon = Number(f.longitude);
      if (
        f.latitude === '' ||
        f.longitude === '' ||
        !Number.isFinite(lat) ||
        !Number.isFinite(lon) ||
        lat < -90 ||
        lat > 90 ||
        lon < -180 ||
        lon > 180
      ) {
        this.error.set('Enter valid latitude and longitude together.');
        return;
      }
      data['location'] = { type: 'Point', coordinates: [lon, lat] };
    }
    const target = this.editing();
    let payload = data;
    if (target && f.mode === 'PATCH') {
      payload = Object.fromEntries(
        Object.entries(data).filter(
          ([key, value]) => JSON.stringify(value) !== JSON.stringify(target.original[key]),
        ),
      );
      if (!Object.keys(payload).length) {
        this.notice.set('No changes to save.');
        return;
      }
    }
    this.busy.set(true);
    this.error.set('');
    const request: Observable<unknown> =
      kind === 'city'
        ? target
          ? this.api.saveCity(target.id, payload as Partial<CityInput>, target.etag, f.mode)
          : this.api.createCity(data as unknown as CityInput)
        : target
          ? this.api.savePlace(
              this.selectedCity()!._id,
              target.id,
              payload as Partial<PlaceInput>,
              target.etag,
              f.mode,
            )
          : this.api.createPlace(this.selectedCity()!._id, data as unknown as PlaceInput);
    request
      .pipe(
        finalize(() => this.busy.set(false)),
        takeUntilDestroyed(this.destroy),
      )
      .subscribe({
        next: () => {
          if (kind === 'city' && target?.id === this.selectedCity()?._id)
            this.selectedCity.update((city) =>
              city ? { ...city, name: f.name.trim(), country: f.country.trim() } : city,
            );
          this.form.markAsPristine();
          this.cancelEditor(true);
          this.notice.set(kind === 'city' ? 'City saved.' : 'Place saved.');
          this.loadCities();
          if (this.selectedCity()) this.loadPlaces();
        },
        error: (e) => this.error.set(errorMessage(e)),
      });
  }
  remove(kind: 'city' | 'place', id: string, name: string) {
    if (
      this.busy() ||
      !this.canLeave() ||
      !confirm(
        `Delete ${name}${kind === 'city' ? ' and all its places, reviews and replies' : ' and all its reviews and replies'}? This cannot be undone.`,
      )
    )
      return;
    this.busy.set(true);
    this.error.set('');
    const request: Observable<HttpResponse<City | Place>> =
      kind === 'city' ? this.api.city(id) : this.api.placeVersion(this.selectedCity()!._id, id);
    request.pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: (r) => {
        const tag = r.headers.get('ETag');
        if (!tag) {
          this.busy.set(false);
          this.error.set('Could not read the current version.');
          return;
        }
        const deletion =
          kind === 'city'
            ? this.api.deleteCity(id, tag)
            : this.api.deletePlace(this.selectedCity()!._id, id, tag);
        deletion
          .pipe(
            finalize(() => this.busy.set(false)),
            takeUntilDestroyed(this.destroy),
          )
          .subscribe({
            next: () => {
              this.cancelEditor(true);
              this.notice.set(kind === 'city' ? 'City deleted.' : 'Place deleted.');
              if (kind === 'city' && this.selectedCity()?._id === id) {
                this.selectedCity.set(null);
                this.places.set(null);
              }
              this.loadCities();
              if (this.selectedCity()) this.loadPlaces();
            },
            error: (e) => this.error.set(errorMessage(e)),
          });
      },
      error: (e) => {
        this.busy.set(false);
        this.error.set(errorMessage(e));
      },
    });
  }
}
