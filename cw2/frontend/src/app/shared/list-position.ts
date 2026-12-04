import {
  afterNextRender,
  Directive,
  ElementRef,
  HostListener,
  Injectable,
  Injector,
  OnChanges,
  inject,
  input,
} from '@angular/core';
import { Router, Scroll } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Injectable({ providedIn: 'root' })
export class ListPosition {
  private readonly router = inject(Router);
  private readonly locations = new Map<string, { y: number; href: string }>();
  private pending: string | null = null;
  private ready: string | null = null;
  private navigationScrolled = false;
  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event instanceof Scroll) {
        this.navigationScrolled = true;
        this.restore();
      }
    });
  }
  remember(href: string) {
    this.locations.delete(this.router.url);
    this.locations.set(this.router.url, { y: window.scrollY, href });
    if (this.locations.size > 20) this.locations.delete(this.locations.keys().next().value!);
  }
  returnTo(url: string) {
    this.pending = url;
    this.ready = null;
    this.navigationScrolled = false;
    void this.router.navigateByUrl(url, { scroll: 'manual' }).then((ok) => {
      if (!ok) this.pending = null;
    });
  }
  rendered(url: string) {
    this.ready = url;
    this.restore();
  }
  private restore() {
    if (!this.pending || this.ready !== this.pending || !this.navigationScrolled) return;
    const saved = this.locations.get(this.pending);
    this.pending = null;
    if (!saved) return;
    requestAnimationFrame(() => {
      window.scrollTo({ top: saved.y, behavior: 'instant' });
      const link = [...document.querySelectorAll<HTMLAnchorElement>('a[href]')].find(
        (a) => a.getAttribute('href') === saved.href && a.tabIndex >= 0 && a.getAttribute('aria-hidden') !== 'true',
      );
      link?.focus({ preventScroll: true });
    });
  }
}
@Directive({ selector: 'a[appRememberPosition]' })
export class RememberPosition {
  private readonly position = inject(ListPosition);
  private readonly element = inject<ElementRef<HTMLAnchorElement>>(ElementRef);
  @HostListener('click', ['$event']) remember(event: MouseEvent) {
    if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey)
      this.position.remember(this.element.nativeElement.getAttribute('href') || '');
  }
}
@Directive({ selector: 'a[appReturnTo]' })
export class ReturnTo {
  readonly appReturnTo = input.required<string>();
  private readonly position = inject(ListPosition);
  @HostListener('click', ['$event']) go(event: MouseEvent) {
    if (
      event.button === 0 &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.shiftKey &&
      !event.altKey
    ) {
      event.preventDefault();
      this.position.returnTo(this.appReturnTo());
    }
  }
}
@Directive({ selector: '[appListReady]' })
export class ListReady implements OnChanges {
  readonly appListReady = input(false);
  private readonly position = inject(ListPosition);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  ngOnChanges() {
    if (this.appListReady()) {
      const url = this.router.url;
      afterNextRender(() => this.position.rendered(url), { injector: this.injector });
    }
  }
}
