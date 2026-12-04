import { Component, input } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, ValidatorFn } from '@angular/forms';
import { Filters } from '../core/models';
export type PlaceFilterForm = FormGroup<{
  [K in Exclude<keyof Filters, 'page'>]: FormControl<string>;
}>;
export function ratingRangeError(value: Pick<Filters, 'min_rating' | 'max_rating'>): string {
  return value.min_rating !== '' &&
    value.max_rating !== '' &&
    Number(value.min_rating) > Number(value.max_rating)
    ? 'Minimum rating must not exceed maximum rating.'
    : '';
}
export const validRatingRange: ValidatorFn = (control) =>
  ratingRangeError(control.getRawValue()) ? { ratingRange: true } : null;
@Component({
  selector: 'app-place-filters',
  imports: [ReactiveFormsModule],
  templateUrl: './place-filters.html',
})
export class PlaceFilters {
  readonly form = input.required<PlaceFilterForm>();
  readonly countries = input<string[]>([]);
  readonly categories = input<string[]>([]);
  readonly showCountry = input(true);
  readonly prefix = input('');
}
