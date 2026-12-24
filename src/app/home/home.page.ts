import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';

export interface Generator {
  /** Generator name on perchance.org. */
  readonly id: string;
  readonly label: string;
  readonly name: string;
}

export const GENERATORS: readonly Generator[] = [
  { id: 'fantasyrandomnamegenerator', label: 'Names', name: 'Random Name Generator' },
  { id: 'random-description-creator', label: 'Descriptions', name: 'Random Description Creator' },
  { id: '9xh8y3o8t0', label: 'Story Titles', name: 'Story and Chapter Name Generator' },
  { id: 'animal-sentence', label: 'Sentences', name: 'Animal Sentence' },
];

/** Official Perchance embed URL. Do not use perchance.org here: that blocks framing. */
const EMBED_BASE = 'https://null.perchance.org/';
const LOAD_TIMEOUT_MS = 25000;

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  imports: [],
})
export class HomePage implements OnInit, OnDestroy {
  private readonly sanitizer = inject(DomSanitizer);

  readonly generators = GENERATORS;
  readonly selected = signal<Generator>(GENERATORS[0]);
  readonly frameSrc = computed(() =>
    this.sanitizer.bypassSecurityTrustResourceUrl(`${EMBED_BASE}${this.selected().id}`),
  );
  readonly perchanceUrl = computed(() => `https://perchance.org/${this.selected().id}`);

  readonly online = signal(navigator.onLine);
  readonly loaded = signal(false);
  readonly frameVisible = signal(true);
  readonly showError = signal(false);

  private loadTimer?: ReturnType<typeof setTimeout>;
  private retryTimer?: ReturnType<typeof setTimeout>;

  private readonly handleOnline = (): void => {
    this.online.set(true);
    if (this.showError()) {
      this.reloadFrame();
    }
  };

  private readonly handleOffline = (): void => {
    this.online.set(false);
    this.showError.set(true);
    this.clearLoadTimer();
  };

  ngOnInit(): void {
    window.addEventListener('online', this.handleOnline);
    window.addEventListener('offline', this.handleOffline);
    this.startLoadTimer();
  }

  ngOnDestroy(): void {
    window.removeEventListener('online', this.handleOnline);
    window.removeEventListener('offline', this.handleOffline);
    this.clearLoadTimer();
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
    }
  }

  select(generator: Generator): void {
    if (generator.id === this.selected().id) {
      return;
    }
    this.selected.set(generator);
    this.showError.set(false);
    this.online.set(navigator.onLine);
    this.reloadFrame();
  }

  onFrameLoad(): void {
    this.loaded.set(true);
    this.showError.set(false);
    this.clearLoadTimer();
  }

  retry(): void {
    this.showError.set(false);
    this.online.set(navigator.onLine);
    this.reloadFrame();
  }

  private reloadFrame(): void {
    this.clearLoadTimer();
    this.loaded.set(false);
    this.frameVisible.set(false);
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
    }
    this.retryTimer = setTimeout(() => {
      this.frameVisible.set(true);
      this.startLoadTimer();
    }, 50);
  }

  private startLoadTimer(): void {
    this.clearLoadTimer();
    this.loadTimer = setTimeout(() => {
      if (!this.loaded()) {
        this.showError.set(true);
      }
    }, LOAD_TIMEOUT_MS);
  }

  private clearLoadTimer(): void {
    if (this.loadTimer) {
      clearTimeout(this.loadTimer);
      this.loadTimer = undefined;
    }
  }
}
