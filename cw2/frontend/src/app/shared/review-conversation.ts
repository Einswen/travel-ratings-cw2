import { Component, DestroyRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, switchMap } from 'rxjs';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Page, Reply, Review } from '../core/models';
import { errorMessage, isVersionConflict } from '../core/remote';

@Component({
  selector: 'app-review-conversation',
  imports: [ReactiveFormsModule, DatePipe, RouterLink],
  template: `
    <div class="review-social actions">
      <button
        class="secondary"
        [attr.aria-pressed]="liked()"
        [disabled]="busy() || !auth.user()"
        (click)="toggleLike()"
      >
        {{ liked() ? '♥ Helpful' : '♡ Helpful' }} · {{ likeCount() }}</button
      ><button
        class="text-button"
        [attr.aria-expanded]="expanded()"
        [disabled]="busy()"
        (click)="toggleReplies()"
      >
        {{ expanded() ? 'Hide discussion' : 'Replies · ' + replyCount() }}
      </button>
    </div>
    @if (error()) {
      <div class="error" role="alert">
        <p>{{ error() }}</p>
        @if (conflict() && editing()) {
          <button class="secondary" [disabled]="busy()" (click)="editReply(editing()!)">
            Reload saved reply
          </button>
        }
      </div>
    }
    @if (notice()) {
      <p class="notice" role="status">{{ notice() }}</p>
    }
    @if (expanded()) {
      <section class="conversation" [attr.aria-label]="'Discussion for review ' + review()._id">
        @if (loading()) {
          <p role="status">Loading replies…</p>
        }
        @if (!loading() && !replies()?.data?.length) {
          <p>No replies yet. Start a conversation.</p>
        }
        @for (reply of replies()?.data || []; track reply._id) {
          <article class="reply">
            <strong>{{
              reply.user_id === auth.user()?._id ? 'You' : 'Traveller ' + reply.user_id.slice(-6)
            }}</strong><time [attr.datetime]="reply.created_at">{{
              reply.created_at | date: 'mediumDate'
            }}</time>
            <p>{{ reply.text }}</p>
            @if (canEdit(reply)) {
              <div class="actions">
                <button
                  class="text-button"
                  [disabled]="busy() || editing() !== null"
                  (click)="editReply(reply)"
                >
                  Edit reply</button
                ><button
                  class="text-button danger-text"
                  [disabled]="busy()"
                  (click)="removeReply(reply)"
                >
                  Delete reply
                </button>
              </div>
            }
          </article>
        }
        @if ((replies()?.pages || 0) > 1) {
          <nav class="pagination" aria-label="Reply pages">
            <button
              class="secondary"
              [disabled]="page() <= 1 || loading() || hasDraft()"
              (click)="loadReplies(page() - 1)"
            >
              Previous replies</button
            ><span>{{ page() }} / {{ replies()?.pages }}</span
            ><button
              class="secondary"
              [disabled]="page() >= (replies()?.pages || 1) || loading() || hasDraft()"
              (click)="loadReplies(page() + 1)"
            >
              Next replies
            </button>
          </nav>
        }
        @if (auth.user()) {
          <form [formGroup]="form" (ngSubmit)="saveReply()" class="reply-form">
            <label [for]="'reply-' + review()._id">{{
              editing() ? 'Edit your reply' : 'Your reply'
            }}</label><textarea
              [id]="'reply-' + review()._id"
              rows="3"
              formControlName="text"
              maxlength="2000"
              [attr.aria-invalid]="form.controls.text.touched && form.controls.text.invalid"
            ></textarea>
            @if (form.controls.text.touched && form.controls.text.invalid) {
              <p class="field-error">
                Write 1–2,000 characters, including at least one non-space character.
              </p>
            }
            @if (editing()) {
              <label [for]="'reply-mode-' + review()._id">Save method</label
              ><select [id]="'reply-mode-' + review()._id" formControlName="mode">
                <option value="PATCH">Update reply text</option>
                <option value="PUT">Replace reply text</option>
              </select>
            }
            <div class="actions">
              <button [disabled]="busy() || loading() || conflict()">
                {{ busy() ? 'Saving…' : editing() ? 'Save reply' : 'Post reply' }}
              </button>
              @if (editing()) {
                <button
                  type="button"
                  class="text-button"
                  [disabled]="busy()"
                  (click)="cancelEdit()"
                >
                  Cancel edit
                </button>
              }
            </div>
          </form>
        } @else {
          <a routerLink="/sign-in" [queryParams]="{ returnUrl: returnUrl }"
            >Sign in to reply or mark a review helpful</a
          >
        }
        <button class="text-button" [disabled]="loading() || busy()" (click)="loadReplies(page())">
          Refresh replies
        </button>
      </section>
    }
  `,
})
export class ReviewConversation implements OnInit {
  readonly cityId = input.required<string>();
  readonly placeId = input.required<string>();
  readonly review = input.required<Review>();
  readonly api = inject(ApiService);
  readonly auth = inject(AuthService);
  private readonly destroy = inject(DestroyRef);
  readonly conflict = signal(false);
  private readonly ownLike = signal<string | null>(null);
  readonly liked = computed(() => this.ownLike() === this.auth.user()?._id && !!this.auth.user());
  private readonly router = inject(Router);
  get returnUrl() {
    return this.router.url;
  }
  readonly likeCount = signal(0);
  readonly replyCount = signal(0);
  readonly expanded = signal(false);
  readonly busy = signal(false);
  readonly loading = signal(false);
  readonly replies = signal<Page<Reply> | null>(null);
  readonly page = signal(1);
  readonly editing = signal<Reply | null>(null);
  readonly error = signal('');
  readonly notice = signal('');
  private etag = '';
  readonly form = inject(FormBuilder).nonNullable.group({
    text: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(2000)]],
    mode: ['PATCH' as 'PATCH' | 'PUT'],
  });
  ngOnInit() {
    this.likeCount.set(this.review().likes.length);
    this.replyCount.set(this.review().replies.length);
    this.ownLike.set(
      this.review().likes.find((x) => x.user_id === this.auth.user()?._id)?.user_id || null,
    );
  }
  hasDraft() {
    return this.form.dirty;
  }
  canEdit(reply: Reply) {
    return (
      !!this.auth.user() &&
      (reply.user_id === this.auth.user()?._id || this.auth.user()?.role === 'admin')
    );
  }
  toggleReplies() {
    if (this.expanded() && this.hasDraft() && !confirm('Discard your unsaved reply?')) return;
    if (this.expanded()) {
      this.form.reset({ text: '', mode: 'PATCH' });
      this.editing.set(null);
    }
    this.expanded.update((x) => !x);
    if (this.expanded()) {
      this.loadReplies();
      this.api
        .likes(this.cityId(), this.placeId(), this.review()._id)
        .pipe(takeUntilDestroyed(this.destroy))
        .subscribe({
          next: (result) => this.likeCount.set(result.total),
          error: (e) => this.error.set(errorMessage(e)),
        });
    }
  }
  loadReplies(page = this.page()) {
    this.page.set(page);
    this.loading.set(true);
    this.error.set('');
    this.api
      .replies(this.cityId(), this.placeId(), this.review()._id, page)
      .pipe(
        finalize(() => this.loading.set(false)),
        takeUntilDestroyed(this.destroy),
      )
      .subscribe({
        next: (value) => {
          if (page > Math.max(1, value.pages)) {
            this.loadReplies(Math.max(1, value.pages));
            return;
          }
          this.replies.set(value);
          this.replyCount.set(value.total);
        },
        error: (e) => this.error.set(errorMessage(e)),
      });
  }
  toggleLike() {
    if (!this.auth.user() || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    let nextLiked = false;
    let count = 0;
    this.api
      .review(this.cityId(), this.placeId(), this.review()._id)
      .pipe(
        switchMap((response) => {
          const tag = response.headers.get('ETag');
          if (!tag || !response.body) throw new Error('No review version');
          nextLiked = !response.body.likes.some((x) => x.user_id === this.auth.user()?._id);
          count = response.body.likes.length + (nextLiked ? 1 : -1);
          return this.api.setLike(this.cityId(), this.placeId(), this.review()._id, nextLiked, tag);
        }),
        finalize(() => this.busy.set(false)),
        takeUntilDestroyed(this.destroy),
      )
      .subscribe({
        next: () => {
          this.ownLike.set(nextLiked ? this.auth.user()!._id : null);
          this.likeCount.set(count);
        },
        error: (e) => this.error.set(errorMessage(e)),
      });
  }
  editReply(reply: Reply) {
    if (this.busy()) return;
    if (this.hasDraft() && !confirm('Discard the reply in the editor?')) return;
    this.busy.set(true);
    this.error.set('');
    this.api
      .reply(this.cityId(), this.placeId(), this.review()._id, reply._id)
      .pipe(
        finalize(() => this.busy.set(false)),
        takeUntilDestroyed(this.destroy),
      )
      .subscribe({
        next: (response) => {
          const tag = response.headers.get('ETag');
          if (!tag || !response.body) {
            this.error.set('Reply could not be opened. Refresh and try again.');
            return;
          }
          this.etag = tag;
          this.conflict.set(false);
          this.editing.set(response.body);
          this.form.reset({ text: response.body.text, mode: 'PATCH' });
        },
        error: (e) => this.error.set(errorMessage(e)),
      });
  }
  cancelEdit() {
    if (this.hasDraft() && !confirm('Discard your unsaved reply?')) return;
    this.editing.set(null);
    this.conflict.set(false);
    this.form.reset({ text: '', mode: 'PATCH' });
  }
  saveReply() {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.busy() || this.conflict()) return;
    this.busy.set(true);
    this.error.set('');
    const text = this.form.controls.text.value.trim();
    const reply = this.editing();
    const request = reply
      ? this.api.saveReply(
          this.cityId(),
          this.placeId(),
          this.review()._id,
          reply._id,
          text,
          this.etag,
          this.form.controls.mode.value,
        )
      : this.api.createReply(this.cityId(), this.placeId(), this.review()._id, text);
    request
      .pipe(
        finalize(() => this.busy.set(false)),
        takeUntilDestroyed(this.destroy),
      )
      .subscribe({
        next: () => {
          this.editing.set(null);
          this.form.reset({ text: '', mode: 'PATCH' });
          this.notice.set('Reply saved.');
          this.loadReplies(1);
        },
        error: (e) => {
          this.error.set(errorMessage(e));
          this.conflict.set(isVersionConflict(e));
        },
      });
  }
  removeReply(reply: Reply) {
    if (this.busy() || !confirm('Delete this reply? This cannot be undone.')) return;
    this.busy.set(true);
    this.error.set('');
    this.api
      .reply(this.cityId(), this.placeId(), this.review()._id, reply._id)
      .pipe(
        switchMap((response) => {
          const tag = response.headers.get('ETag');
          if (!tag) throw new Error('No reply version');
          return this.api.deleteReply(
            this.cityId(),
            this.placeId(),
            this.review()._id,
            reply._id,
            tag,
          );
        }),
        finalize(() => this.busy.set(false)),
        takeUntilDestroyed(this.destroy),
      )
      .subscribe({
        next: () => {
          this.notice.set('Reply deleted.');
          this.loadReplies(1);
        },
        error: (e) => this.error.set(errorMessage(e)),
      });
  }
}
