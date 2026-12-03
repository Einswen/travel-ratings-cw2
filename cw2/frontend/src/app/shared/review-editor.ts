import { Component, DestroyRef, OnInit, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ApiService } from '../core/api.service';
import { Review } from '../core/models';
import { errorMessage, isVersionConflict } from '../core/remote';

/** The ETag belongs to the representation loaded into this editor, not a later GET. */
@Component({ selector: 'app-review-editor', imports: [ReactiveFormsModule], template: `
  <section class="editor" aria-labelledby="editor-title">
    <h3 id="editor-title">{{ review() ? 'Edit your review' : 'Share your visit' }}</h3>
    @if (loading()) { <p role="status">Reading the latest review…</p> }
    @if (error()) { <div class="error" role="alert"><p>{{ error() }}</p>@if (conflict() || !ready()) { <button class="secondary" type="button" (click)="load()" [disabled]="pending() || loading()">Load latest version</button> }</div> }
    @if (notice()) { <p class="notice" role="status">{{ notice() }}</p> }
    <form [formGroup]="form" (ngSubmit)="save()" novalidate>
      <fieldset [disabled]="pending() || loading() || !ready()"><legend class="sr-only">Review details</legend>
        <label for="review-rating">Your rating</label><select id="review-rating" formControlName="rating"><option [ngValue]="5">5 · Excellent</option><option [ngValue]="4">4 · Very good</option><option [ngValue]="3">3 · Good</option><option [ngValue]="2">2 · Fair</option><option [ngValue]="1">1 · Poor</option></select>
        <label for="review-comment">Your experience</label><textarea id="review-comment" formControlName="comment" rows="5" maxlength="2000" aria-describedby="comment-help comment-error" [attr.aria-invalid]="form.controls.comment.touched && form.controls.comment.invalid"></textarea>
        <p id="comment-help" class="hint">Describe what helped your visit or what others should know. {{ form.controls.comment.value.length }}/2000 characters.</p>
        <p id="comment-error" class="field-error">@if (form.controls.comment.touched && form.controls.comment.invalid) { Write a review containing at least one non-space character, up to 2,000 characters. }</p>
        @if (review()) { <label for="review-mode">Save method</label><select id="review-mode" formControlName="mode"><option value="PUT">Replace rating and review</option><option value="PATCH">Update rating and review</option></select> }
        <div class="actions"><button type="submit" [disabled]="conflict()">{{ pending() ? 'Saving review…' : (review() ? 'Save changes' : 'Publish review') }}</button></div>
      </fieldset>
      <button class="text-button" type="button" [disabled]="pending()" (click)="requestCancel()">Cancel review</button>
    </form>
  </section>
` })
export class ReviewEditor implements OnInit {
  private readonly api = inject(ApiService);
  private readonly destroy = inject(DestroyRef);
  readonly cityId = input.required<string>(); readonly placeId = input.required<string>(); readonly review = input<Review | null>(null);
  readonly saved = output<void>(); readonly cancelled = output<void>();
  readonly loading = signal(false); readonly pending = signal(false); readonly ready = signal(false); readonly conflict = signal(false); readonly error = signal(''); readonly notice = signal('');
  private etag = '';
  readonly form = inject(FormBuilder).nonNullable.group({ mode: ['PUT' as 'PUT' | 'PATCH'], rating: [5, [Validators.required, Validators.min(1), Validators.max(5)]], comment: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(2000)]] });
  ngOnInit() { this.load(); }
  hasDraft() { return this.form.dirty; }
  load() {
    const review = this.review();
    if (!review) { this.ready.set(true); return; }
    if (this.conflict() && this.form.dirty && !confirm('Load the latest review? This replaces the text in this editor. Copy your draft first if you want to keep it.')) return;
    this.loading.set(true); this.error.set('');
    this.api.review(this.cityId(), this.placeId(), review._id).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: response => {
        if (!response.body || !response.headers.get('ETag')) { this.error.set('The review could not be opened with a version. Try loading it again.'); this.loading.set(false); return; }
        this.etag = response.headers.get('ETag')!;
        this.form.reset({ rating: response.body.rating, comment: response.body.comment });
        this.notice.set(this.conflict() ? 'Latest version loaded. Review it before making your changes.' : '');
        this.conflict.set(false); this.ready.set(true); this.loading.set(false);
      }, error: error => { this.loading.set(false); this.error.set(errorMessage(error)); },
    });
  }
  save() {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.pending() || !this.ready() || this.conflict()) return;
    this.pending.set(true); this.error.set('');
    const input = { rating: this.form.controls.rating.value, comment: this.form.controls.comment.value.trim() };
    const review = this.review();
    const request = review ? this.api.updateReview(this.cityId(), this.placeId(), review._id, input, this.etag, this.form.controls.mode.value) : this.api.addReview(this.cityId(), this.placeId(), input);
    request.pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: () => { this.pending.set(false); this.form.markAsPristine(); this.saved.emit(); },
      error: error => { this.pending.set(false); this.error.set(errorMessage(error)); this.conflict.set(isVersionConflict(error)); },
    });
  }
  requestCancel() { if (!this.form.dirty || confirm('Discard the changes in this review?')) this.cancelled.emit(); }
}
