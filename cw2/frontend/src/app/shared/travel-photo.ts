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
/** Place photograph first, then the city photograph, then the category cover. */
export function placeFallback(place: {
  city_name?: string;
  category?: string;
  _id?: string;
}): string {
  return (
    placePhotoById(place._id) ||
    photoFallback(place.city_name, place.category || 'Attraction')
  );
}
@Directive({ selector: 'img[appTravelPhoto]' })
export class TravelPhoto implements OnChanges {
  readonly appTravelPhoto = input<string | undefined>();
  readonly fallbackPhoto = input('/photos/attraction.jpg');
  private readonly element = inject<ElementRef<HTMLImageElement>>(ElementRef);
  ngOnChanges() {
    this.element.nativeElement.src = travelPhoto(this.appTravelPhoto(), this.fallbackPhoto());
  }
  @HostListener('error') fallback() {
    const image = this.element.nativeElement;
    if (image.getAttribute('src') !== this.fallbackPhoto()) image.src = this.fallbackPhoto();
  }
}
