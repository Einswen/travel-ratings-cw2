import { Directive, ElementRef, HostListener, OnChanges, inject, input } from '@angular/core';
import { cityPhoto } from './city-photos';
import { placePhotoById } from './place-photos';

export function travelPhoto(source: string | undefined, fallback: string): string {
  if (!source) return fallback;
  try {
    const url = new URL(source, 'http://localhost');
    if (!['http:', 'https:'].includes(url.protocol)) return fallback;
    // CW1 stores generated map images here; retain scenic covers for those legacy map records.
    if (url.hostname === 'staticmap.openstreetmap.de' && url.pathname.endsWith('/staticmap.php'))
      return fallback;
    return source;
  } catch {
    return fallback;
  }
}
export function categoryPhoto(category: string): string {
  return (
    '/photos/' +
    (['Park', 'Museum', 'Cafe', 'Restaurant', 'Attraction'].includes(category)
      ? category.toLowerCase()
      : 'attraction') +
    '.jpg'
  );
}
/** City photograph for a fixture destination, falling back to its category cover. */
export function photoFallback(city: string | undefined, category: string): string {
  return cityPhoto(city) || categoryPhoto(category);
}
/** Ordered fallbacks: place photograph, then city, then category cover. */
export function placePhotoChain(place: {
  city_name?: string;
  category?: string;
  _id?: string;
}): string[] {
  return [...new Set([
    placePhotoById(place._id),
    cityPhoto(place.city_name),
    categoryPhoto(place.category || 'Attraction'),
  ].filter((value): value is string => !!value))];
}
/** City photograph then the default cover, for destination cards. */
export function cityPhotoChain(city: string | undefined): string[] {
  return [...new Set([cityPhoto(city), '/photos/attraction.jpg'].filter((value): value is string => !!value))];
}
/** Place photograph first, then the city photograph, then the category cover. */
export function placeFallback(place: {
  city_name?: string;
  category?: string;
  _id?: string;
}): string {
  return placePhotoChain(place)[0] || '/photos/attraction.jpg';
}
@Directive({ selector: 'img[appTravelPhoto]' })
export class TravelPhoto implements OnChanges {
  readonly appTravelPhoto = input<string | undefined>();
  readonly photoChain = input<string[]>([]);
  private readonly element = inject<ElementRef<HTMLImageElement>>(ElementRef);
  private chain(): string[] {
    const list = this.photoChain().filter(Boolean);
    return list.length ? list : ['/photos/attraction.jpg'];
  }
  ngOnChanges() {
    this.element.nativeElement.src = travelPhoto(this.appTravelPhoto(), this.chain()[0]);
  }
  /** Step down one level on each failed load: place, city, category cover. */
  @HostListener('error') fallback() {
    const image = this.element.nativeElement;
    const chain = this.chain();
    const current = image.getAttribute('src') || '';
    const next = chain[chain.indexOf(current) + 1] || (current === chain[0] ? '/photos/attraction.jpg' : '');
    if (next && next !== current) image.src = next;
  }
}
