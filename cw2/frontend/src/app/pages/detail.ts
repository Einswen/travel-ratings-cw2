import { Component, DestroyRef, inject, signal, viewChild, viewChildren } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DatePipe, DecimalPipe } from '@angular/common';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { BehaviorSubject, combineLatest, forkJoin, switchMap, tap } from 'rxjs';
import { ApiService } from '../core/api.service';
import { AuthService, safeReturnUrl } from '../core/auth.service';
import { ReturnTo } from '../shared/list-position';
import { TravelPhoto, photoFallback } from '../shared/travel-photo';
import { Review } from '../core/models';
import { errorMessage, isVersionConflict, remote } from '../core/remote';
import { SelectionService } from '../core/selection.service';
import { Rating } from '../shared/rating';
import { Loading } from '../shared/loading';
import { ReviewConversation } from '../shared/review-conversation';
import { ReviewEditor } from '../shared/review-editor';

@Component({
  selector: 'app-detail',
  imports: [
    RouterLink,
    DatePipe,
    DecimalPipe,
    Rating,
    Loading,
    ReviewEditor,
    ReviewConversation,
    TravelPhoto,
    ReturnTo,
  ],
  templateUrl: './detail.html',
})
export class DetailPage {
  readonly api = inject(ApiService);
  readonly auth = inject(AuthService);
  readonly selection = inject(SelectionService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroy = inject(DestroyRef);
  readonly editor = viewChild(ReviewEditor);
  readonly conversations = viewChildren(ReviewConversation);
  readonly showEditor = signal(false);
  readonly editing = signal<Review | null>(null);
  readonly feedback = signal('');
  readonly error = signal('');
  readonly busy = signal(false);
  readonly deleting = signal<{ review: Review; etag: string } | null>(null);
  readonly page = signal(1);
  readonly sort = signal('date');
  private readonly query$ = new BehaviorSubject({ page: 1, sort: 'date' });
  readonly state = toSignal(
    combineLatest([
      this.route.paramMap.pipe(
        tap(() => {
          this.showEditor.set(false);
          this.deleting.set(null);
        }),
      ),
      this.query$,
    ]).pipe(
      switchMap(([params, query]) =>
        remote(
          forkJoin({
            place: this.api.place(params.get('cityId')!, params.get('placeId')!),
            reviews: this.api.reviews(
              params.get('cityId')!,
              params.get('placeId')!,
              query.page,
              query.sort,
            ),
          }),
        ),
      ),
    ),
    { initialValue: { status: 'loading' } as const },
  );
  get cityId() {
    return this.route.snapshot.paramMap.get('cityId')!;
  }
  get placeId() {
    return this.route.snapshot.paramMap.get('placeId')!;
  }
  get returnUrl() {
    const value = safeReturnUrl(this.route.snapshot.queryParamMap.get('from'));
    return /^\/(?:explore|insights|compare|manage)(?:\?|$)/.test(value) ||
      /^\/cities(?:\/[a-f0-9]{24})?(?:\?|$)/.test(value)
      ? value
      : '/explore';
  }
  get backLabel() {
    return this.returnUrl.startsWith('/compare')
      ? 'comparison'
      : this.returnUrl.startsWith('/insights')
        ? 'insights'
        : this.returnUrl.startsWith('/cities/')
          ? 'city places'
          : this.returnUrl.startsWith('/cities')
            ? 'cities'
            : this.returnUrl.startsWith('/manage')
              ? 'destination desk'
              : 'places';
  }
  photo(category: string, city?: string) {
    return photoFallback(city, category);
  }
  get backLink() {
    return this.router.parseUrl(this.returnUrl);
  }
  get currentUrl() {
    return this.router.url;
  }
  canLeave() {
    return (
      (!this.editor()?.hasDraft() && !this.conversations().some((c) => c.hasDraft())) ||
      confirm('Leave this place and discard your unsaved review?')
    );
  }
  refresh(page = this.page(), sort = this.sort()) {
    if (
      this.conversations().some((c) => c.hasDraft()) &&
      !confirm('Discard your unsaved reply and refresh these reviews?')
    )
      return;
    this.page.set(page);
    this.sort.set(sort);
    this.query$.next({ page, sort });
  }
  canEdit(review: Review) {
    return (
      !!this.auth.user() &&
      (review.user_id === this.auth.user()?._id || this.auth.user()?.role === 'admin')
    );
  }
  openEditor(review: Review | null = null) {
    if (this.conversations().some((c) => c.hasDraft())) {
      this.feedback.set('Finish or cancel your reply before editing a review.');
      return;
    }
    this.editing.set(review);
    this.showEditor.set(true);
    this.feedback.set('');
  }
  saved() {
    this.showEditor.set(false);
    this.feedback.set('Your review was saved. Ratings and reviews have been refreshed.');
    this.refresh(1);
  }
  prepareDelete(review: Review) {
    if (this.busy()) return;
    if (this.conversations().some((c) => c.hasDraft())) {
      this.feedback.set('Finish or cancel your reply before deleting a review.');
      return;
    }
    this.busy.set(true);
    this.error.set('');
    this.api
      .review(this.cityId, this.placeId, review._id)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (response) => {
          this.busy.set(false);
          const etag = response.headers.get('ETag');
          if (etag) this.deleting.set({ review, etag });
          else this.error.set('The review version could not be read. Try again.');
        },
        error: (error) => {
          this.busy.set(false);
          this.error.set(errorMessage(error));
        },
      });
  }
  deleteReview() {
    const target = this.deleting();
    if (!target || this.busy()) return;
    this.busy.set(true);
    this.api
      .deleteReview(this.cityId, this.placeId, target.review._id, target.etag)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.deleting.set(null);
          this.feedback.set('Review deleted. Ratings have been refreshed.');
          this.refresh(1);
        },
        error: (error) => {
          this.busy.set(false);
          this.deleting.set(null);
          this.error.set(
            isVersionConflict(error)
              ? 'This review changed before deletion. Read it again before confirming a new deletion.'
              : errorMessage(error),
          );
        },
      });
  }
  author(userId: string) {
    return userId === this.auth.user()?._id ? 'You' : `Traveller ${userId.slice(-6)}`;
  }
}
