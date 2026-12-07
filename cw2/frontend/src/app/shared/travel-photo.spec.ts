import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TravelPhoto } from './travel-photo';

@Component({
  imports: [TravelPhoto],
  template: '<img [appTravelPhoto]="source()" [photoChain]="chain()">',
})
class PhotoHost {
  readonly source = signal('/custom.jpg');
  chain() { return ['/place.jpg', '/city.jpg', '/category.jpg']; }
}

describe('Travel photo loading', () => {
  it('continues through failed sources without restarting when bindings are recreated', () => {
    const fixture = TestBed.createComponent(PhotoHost);
    fixture.detectChanges();
    const image: HTMLImageElement = fixture.nativeElement.querySelector('img');
    expect(image.getAttribute('src')).toBe('/custom.jpg');
    for (const expected of ['/place.jpg', '/city.jpg', '/category.jpg']) {
      image.dispatchEvent(new Event('error'));
      fixture.detectChanges();
      expect(image.getAttribute('src')).toBe(expected);
    }
    // Exhausted candidates must not cause an error/request loop.
    image.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(image.getAttribute('src')).toBe('/category.jpg');
    fixture.componentInstance.source.set('/replacement.jpg');
    fixture.detectChanges();
    expect(image.getAttribute('src')).toBe('/replacement.jpg');
  });
});
