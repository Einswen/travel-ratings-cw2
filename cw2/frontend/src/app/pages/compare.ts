import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Subject, catchError, combineLatest, forkJoin, map, of, startWith, switchMap } from 'rxjs';
import { ApiService } from '../core/api.service';
import { SelectionService } from '../core/selection.service';
import { errorMessage, remote } from '../core/remote';
import { Rating } from '../shared/rating';
import { Loading } from '../shared/loading';
@Component({ selector: 'app-compare', imports: [RouterLink, Rating, Loading], template: `
  <section class="page-intro compact"><div><p class="section-label">Your shortlist</p><h1>A closer look, side by side.</h1><p>Compare up to three places. The same details, one clear view.</p></div><a routerLink="/explore" class="button secondary">Find more places ↗</a></section>
  @if (!selection.count()) { <section class="empty"><h2>Your comparison starts with a place</h2><p>Use “Compare place” in Explore to build a shortlist.</p><a class="button" routerLink="/explore">Explore places</a></section> }
  @if (selection.count()) {
    <div class="actions"><button class="secondary" (click)="refresh()">Refresh ratings</button><button class="text-button" (click)="selection.clear()">Clear comparison</button></div>
    @let result = state();
    @if (result.status === 'loading') { <app-loading /> }
    @if (result.status === 'error') { <p class="error" role="alert">{{ result.message }}</p> }
    @if (result.status === 'ready') {
      @for (item of result.data; track item.selection.placeId) { @if (item.error) { <p class="error">{{ item.selection.name }}: {{ item.error }} <button class="text-button" (click)="selection.remove(item.selection.placeId)">Remove unavailable place</button></p> } }
      <div class="table-scroll" role="region" aria-label="Place comparison" tabindex="0"><table class="comparison"><caption>Live place comparison. Scroll horizontally on a small screen.</caption><thead><tr><th scope="col">What matters</th>@for (item of result.data; track item.selection.placeId) { <th scope="col"><a [routerLink]="['/places',item.selection.cityId,item.selection.placeId]" [queryParams]="{from:'/compare'}">{{ item.selection.name }}</a><button class="text-button" [attr.aria-label]="'Remove ' + item.selection.name" (click)="selection.remove(item.selection.placeId)">Remove</button></th> }</tr></thead><tbody>
        <tr><th scope="row">Location</th>@for (item of result.data; track item.selection.placeId) { <td>{{ item.place ? item.place.city_name + ', ' + item.place.country : 'Unavailable' }}</td> }</tr>
        <tr><th scope="row">Category</th>@for (item of result.data; track item.selection.placeId) { <td>{{ item.place?.category || 'Unavailable' }}</td> }</tr>
        <tr><th scope="row">Rating evidence</th>@for (item of result.data; track item.selection.placeId) { <td>@if (item.place; as p) { <app-rating [value]="p.average_rating" [count]="p.review_count" /> } @else { Unavailable }</td> }</tr>
        <tr><th scope="row">Step-free access</th>@for (item of result.data; track item.selection.placeId) { <td>{{ item.place?.accessible === undefined ? 'Not listed' : item.place?.accessible ? 'Available' : 'Limited' }}</td> }</tr>
        <tr><th scope="row">Price level</th>@for (item of result.data; track item.selection.placeId) { <td>{{ item.place?.price_level === undefined ? 'Not listed' : item.place?.price_level === 0 ? 'Free' : item.place?.price_level + ' / 4' }}</td> }</tr>
        <tr><th scope="row">Address</th>@for (item of result.data; track item.selection.placeId) { <td>{{ item.place?.address || 'Unavailable' }}</td> }</tr>
      </tbody></table></div>
    }
  }
` })
export class ComparePage {
  readonly selection = inject(SelectionService); private readonly api = inject(ApiService);
  private readonly refresh$ = new Subject<void>();
  readonly state = toSignal(combineLatest([toObservable(this.selection.items), this.refresh$.pipe(startWith(undefined))]).pipe(
    switchMap(([items]) => remote(items.length ? forkJoin(items.map(selection => this.api.place(selection.cityId, selection.placeId).pipe(
      map(place => ({ selection, place, error: '' })), catchError(error => of({ selection, place: null, error: errorMessage(error) })),
    ))) : of([]))),
  ), { initialValue: { status: 'loading' } as const });
  refresh() { this.refresh$.next(); }
}
