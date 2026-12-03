import { Injectable, computed, signal } from '@angular/core';
import { Place, Selection } from './models';

const VALID_ID = /^[0-9a-f]{24}$/;
export function readSelections(raw: string | null): Selection[] {
  try {
    const value: unknown = JSON.parse(raw || '[]');
    if (!Array.isArray(value)) return [];
    const seen = new Set<string>();
    return value.filter((x): x is Selection => {
      if (!x || typeof x !== 'object' || !VALID_ID.test(x.cityId) || !VALID_ID.test(x.placeId) || typeof x.name !== 'string' || x.name.length > 250 || seen.has(x.placeId)) return false;
      seen.add(x.placeId); return true;
    }).slice(0, 3);
  } catch { return []; }
}
@Injectable({ providedIn: 'root' })
export class SelectionService {
  readonly items = signal<Selection[]>(this.read());
  readonly count = computed(() => this.items().length);
  readonly notice = signal('');
  has(id: string) { return this.items().some(item => item.placeId === id); }
  toggle(place: Place) {
    if (this.has(place._id)) this.remove(place._id);
    else if (this.count() >= 3) this.notice.set('Compare up to three places. Remove one to add another.');
    else { this.items.update(items => [...items, { cityId: place.city_id, placeId: place._id, name: place.name }]); this.persist(); this.notice.set(`${place.name} added to comparison.`); }
  }
  remove(id: string) { this.items.update(items => items.filter(x => x.placeId !== id)); this.persist(); this.notice.set('Place removed from comparison.'); }
  clear() { this.items.set([]); this.persist(); this.notice.set('Comparison cleared.'); }
  private read() { try { return readSelections(localStorage.getItem('travel-compare')); } catch { return []; } }
  private persist() { try { localStorage.setItem('travel-compare', JSON.stringify(this.items())); } catch { this.notice.set('Browser storage is unavailable. Your selection is kept for this visit.'); } }
}
