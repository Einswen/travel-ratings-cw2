import { Component, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
@Component({ selector: 'app-rating', imports: [DecimalPipe], template: `<span class="rating"><span aria-hidden="true">★</span> {{ value() === null ? 'Unrated' : (value() | number:'1.1-1') }} <span class="muted">({{ count() }} {{ count() === 1 ? 'review' : 'reviews' }})</span></span>` })
export class Rating { readonly value = input.required<number | null>(); readonly count = input.required<number>(); }
