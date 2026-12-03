import { ParamMap } from '@angular/router';
import { DEFAULT_FILTERS, Filters } from './models';

/** Canonicalise untrusted deep-link parameters before they reach the API. */
export function parseFilters(params: ParamMap): Filters {
  const page = Number(params.get('page') || 1);
  const rating = params.get('min_rating') || '';
  return {
    ...DEFAULT_FILTERS,
    q: (params.get('q') || '').slice(0, 200), country: (params.get('country') || '').slice(0, 200), category: (params.get('category') || '').slice(0, 200),
    min_rating: ['1', '2', '3', '4', '5'].includes(rating) ? rating : '',
    max_rating: ['1','2','3','4','5'].includes(params.get('max_rating') || '') ? params.get('max_rating')! : '',
    accessible: ['true', 'false'].includes(params.get('accessible') || '') ? params.get('accessible')! : '',
    sort: ['name', 'rating', 'review_count'].includes(params.get('sort') || '') ? params.get('sort')! : 'name',
    order: params.get('order') === 'desc' ? 'desc' : 'asc',
    page: Number.isSafeInteger(page) && page > 0 && page <= 1000000 ? page : 1,
  };
}
