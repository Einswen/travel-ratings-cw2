import { Component, input } from '@angular/core';

/** Original local icon sprite; the adjacent control text supplies its accessible name. */
@Component({
  selector: 'app-travel-icon',
  template: `<svg class="travel-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use [attr.href]="'/art/icons.svg#' + name()" /></svg>`,
})
export class TravelIcon { readonly name = input.required<string>(); }
