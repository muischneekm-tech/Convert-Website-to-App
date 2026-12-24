import { Component, OnDestroy, computed, signal } from '@angular/core';

export interface Ratio {
  readonly id: string;
  readonly label: string;
  readonly hint: string;
  readonly width: number;
  readonly height: number;
}

export interface Style {
  readonly id: string;
  readonly label: string;
  readonly suffix: string;
}

export interface Creation {
  readonly id: string;
  readonly url: string;
  readonly prompt: string;
  readonly width: number | null;
  readonly height: number | null;
  readonly seed: string;
  readonly engine: string;
  readonly model: string;
  readonly adult: boolean;
}

export const RATIOS: readonly Ratio[] = [
  { id: 'square', label: 'Square', hint: '1:1', width: 1024, height: 1024 },
  { id: 'portrait', label: 'Portrait', hint: '2:3', width: 832, height: 1216 },
  { id: 'landscape', label: 'Landscape', hint: '3:2', width: 1216, height: 832 },
  { id: 'wide', label: 'Wide', hint: '16:9', width: 1024, height: 576 },
  { id: 'tall', label: 'Tall', hint: '9:16', width: 768, height: 1344 },
];

export const STYLES: readonly Style[] = [
  { id: 'none', label: 'No style', suffix: '' },
  {
    id: 'photo',
    label: 'Photo',
    suffix: 'photorealistic, 35mm photo, natural light, sharp focus, high detail',
  },
  {
    id: 'cinematic',
    label: 'Cinematic',
    suffix: 'cinematic film still, dramatic lighting, anamorphic lens, 35mm, highly detailed',
  },
  {
    id: 'anime',
    label: 'Anime',
    suffix: 'anime key visual, vibrant colors, clean line art, highly detailed',
  },
  {
    id: 'fantasy',
    label: 'Fantasy',
    suffix: 'epic fantasy art, painterly, glowing atmosphere, intricate detail',
  },
  {
    id: 'neon',
    label: 'Cyberpunk',
    suffix: 'cyberpunk, neon magenta and cyan lighting, futuristic city, cinematic',
  },
  {
    id: 'render3d',
    label: '3D render',
    suffix: '3D render, soft studio lighting, stylized, detailed materials, octane render',
  },
  {
    id: 'oil',
    label: 'Oil paint',
    suffix: 'oil painting on canvas, expressive brushstrokes, rich color, fine art',
  },
  {
    id: 'product',
    label: 'Product shot',
    suffix: 'studio product photography, softbox lighting, clean background, sharp focus',
  },
  {
    id: 'ink',
    label: 'Ink',
    suffix: 'black ink illustration, bold lines, white background, high contrast',
  },
];

export const IDEAS: readonly string[] = [
  'A lighthouse on a stormy coast at sunset, waves crashing on black rocks',
  'A cozy bookshop on a rainy Paris street, warm window light, reflections in puddles',
  'An astronaut floating above a purple nebula, cinematic wide shot',
  'A white cat wearing tiny sunglasses on a neon Tokyo rooftop at night',
  'A floating island with a waterfall falling into the clouds, fantasy art',
  'A bowl of ramen with steam rising, studio product photo, dark background',
];

/** Perchance's own AI image generator. It only runs on perchance.org. */
export const PERCHANCE_IMAGE_URL = 'https://perchance.org/ai-text-to-image-generator';

export const ADULT_PROMPT_PATTERN =
  /\b(nude|naked|nsfw|sex|sexy|sexual|porn|erotic|hentai|nudity|topless|lingerie|bra|panties|underwear|explicit|fetish|milf|boobs|breasts|seductive|boudoir|bikini)\b/i;

export const BANNED_PROMPT_PATTERN =
  /\b(child|children|kid|kids|toddler|baby|infant|minor|minors|underage|teen|teens|teenage|teenager|loli|lolita|shota|schoolgirl|schoolboy|preteen|pre-teen)\b/i;

const CREATIVE_STATUS = [
  'Sketching the idea…',
  'Blocking in the lights…',
  'Adding detail…',
  'Mixing the colors…',
  'Sharpening the focus…',
  'Almost there…',
];

const ADULT_CONSENT_KEY = 'pg_adult_ok_v1';
const MAX_GALLERY = 24;
const LIVE_ORIGIN = 'https://perchance-generator-i3rg9p.freebuff.site';

/** Same origin on the hosted site; the live site from the iOS app or a local dev server. */
function resolveApiBase(): string {
  const { protocol, hostname } = window.location;
  if (protocol !== 'http:' && protocol !== 'https:') {
    return LIVE_ORIGIN;
  }
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return LIVE_ORIGIN;
  }
  return '';
}

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  imports: [],
})
export class HomePage implements OnDestroy {
  readonly ratios = RATIOS;
  readonly styles = STYLES;
  readonly ideas = IDEAS;
  readonly perchanceUrl = PERCHANCE_IMAGE_URL;

  readonly prompt = signal('');
  readonly styleId = signal('none');
  readonly ratioId = signal('square');
  readonly negative = signal('');
  readonly seedText = signal('');
  readonly count = signal(1);
  readonly showAdvanced = signal(false);

  readonly adult = signal(false);
  readonly adultConsent = signal(this.readConsent());
  readonly showAgeGate = signal(false);

  readonly premium = signal(false);
  readonly hordeFast = signal(false);
  readonly configReady = signal(false);

  readonly generating = signal(false);
  readonly statusText = signal('');
  readonly error = signal('');
  readonly notice = signal('');
  readonly cooldown = signal(0);

  readonly creations = signal<Creation[]>([]);
  readonly lightbox = signal<Creation | null>(null);
  readonly copiedId = signal('');

  readonly ratio = computed(() => RATIOS.find((r) => r.id === this.ratioId()) ?? RATIOS[0]);
  readonly style = computed(() => STYLES.find((s) => s.id === this.styleId()) ?? STYLES[0]);

  readonly engineBadge = computed(() => {
    if (!this.configReady()) {
      return 'Checking engines…';
    }
    if (this.adult()) {
      return this.hordeFast() ? '18+ Adult · Fast queue' : '18+ Adult · Free queue';
    }
    return this.premium() ? 'Clean mode · HD FLUX' : 'Clean mode · Free 768 px';
  });

  readonly pixelHint = computed(() => {
    const r = this.ratio();
    if (this.adult() || this.premium()) {
      return `${r.width} × ${r.height} px`;
    }
    // Free clean mode fits the image into a 768 × 768 pixel budget and keeps the ratio.
    const scale = Math.min(1, Math.sqrt((768 * 768) / (r.width * r.height)));
    const round = (value: number) => Math.round(value * scale);
    return `${round(r.width)} × ${round(r.height)} px`;
  });

  readonly canGenerate = computed(
    () => !this.generating() && this.cooldown() === 0 && this.prompt().trim().length >= 2,
  );

  private readonly apiBase = resolveApiBase();
  private destroyed = false;
  private statusTimer?: ReturnType<typeof setInterval>;
  private cooldownTimer?: ReturnType<typeof setInterval>;

  constructor() {
    fetch(`${this.apiBase}/api/config`)
      .then((res) => (res.ok ? res.json() : null))
      .then((cfg) => {
        if (cfg) {
          this.premium.set(Boolean(cfg.premium));
          this.hordeFast.set(Boolean(cfg.hordeFast));
        }
      })
      .catch(() => undefined)
      .finally(() => this.configReady.set(true));
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.stopStatusTimer();
    if (this.cooldownTimer) {
      clearInterval(this.cooldownTimer);
    }
  }

  onPrompt(event: Event): void {
    this.prompt.set((event.target as HTMLTextAreaElement).value);
    this.error.set('');
  }

  onNegative(event: Event): void {
    this.negative.set((event.target as HTMLInputElement).value);
  }

  onSeed(event: Event): void {
    this.seedText.set((event.target as HTMLInputElement).value.replace(/[^0-9]/g, '').slice(0, 10));
  }

  surprise(): void {
    const current = this.prompt().trim();
    const pick = IDEAS.filter((idea) => idea !== current);
    const idea = pick[Math.floor(Math.random() * pick.length)];
    this.prompt.set(idea);
    this.error.set('');
  }

  useIdea(idea: string): void {
    this.prompt.set(idea);
    this.error.set('');
  }

  setCount(delta: number): void {
    const max = this.adult() ? 2 : this.premium() ? 4 : 1;
    this.count.set(Math.min(max, Math.max(1, this.count() + delta)));
  }

  toggleAdvanced(): void {
    this.showAdvanced.set(!this.showAdvanced());
  }

  toggleAdult(): void {
    this.error.set('');
    if (this.adult()) {
      this.adult.set(false);
      this.count.set(1);
      return;
    }
    if (this.adultConsent()) {
      this.adult.set(true);
      return;
    }
    this.showAgeGate.set(true);
  }

  confirmAdult(): void {
    try {
      localStorage.setItem(ADULT_CONSENT_KEY, '1');
    } catch {
      // Private mode: consent lasts for this session only.
    }
    this.adultConsent.set(true);
    this.showAgeGate.set(false);
    this.adult.set(true);
  }

  cancelAdult(): void {
    this.showAgeGate.set(false);
  }

  openPerchance(): void {
    const prompt = this.prompt().trim();
    if (prompt) {
      navigator.clipboard?.writeText(this.fullPrompt(prompt)).catch(() => undefined);
      this.notice.set('Prompt copied. Paste it on Perchance.');
    }
  }

  async generate(): Promise<void> {
    if (this.generating()) {
      return;
    }

    const prompt = this.prompt().trim();
    if (prompt.length < 2) {
      this.error.set('Type a prompt first. Describe the image you want.');
      return;
    }
    if (BANNED_PROMPT_PATTERN.test(prompt)) {
      this.error.set('Prompts about minors are never allowed.');
      return;
    }
    if (!this.adult() && ADULT_PROMPT_PATTERN.test(prompt)) {
      this.error.set('This prompt needs 18+ Adult mode. Turn it on to continue.');
      return;
    }

    this.error.set('');
    this.notice.set('');
    this.generating.set(true);

    const adultMode = this.adult();
    this.startStatusTimer(adultMode);

    try {
      if (adultMode) {
        await this.runAdult(prompt);
      } else if (this.premium()) {
        await this.runHd(prompt);
      } else {
        await this.runFree(prompt);
      }
    } catch (error) {
      if (!this.destroyed) {
        this.error.set(this.messageOf(error));
      }
    } finally {
      if (!this.destroyed) {
        this.generating.set(false);
        this.stopStatusTimer();
        this.statusText.set('');
      }
    }
  }

  private fullPrompt(prompt: string): string {
    const suffix = this.style().suffix;
    return suffix ? `${prompt}, ${suffix}` : prompt;
  }

  private resolveSeed(): number {
    const typed = Number.parseInt(this.seedText(), 10);
    if (Number.isFinite(typed) && typed > 0) {
      return typed;
    }
    return Math.floor(Math.random() * 2000000000);
  }

  private async runFree(prompt: string): Promise<void> {
    const ratio = this.ratio();
    const seed = this.resolveSeed();
    this.statusText.set('Painting your image…');

    const url =
      `https://image.pollinations.ai/prompt/${encodeURIComponent(this.fullPrompt(prompt))}` +
      `?width=${ratio.width}&height=${ratio.height}&seed=${seed}&model=sana&nologo=true`;

    let res: Response;
    try {
      res = await fetch(url);
    } catch {
      throw new Error('Could not reach the image service. Check your connection and try again.');
    }

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      let message = '';
      try {
        message = JSON.parse(text)?.error?.message || '';
      } catch {
        message = '';
      }
      if (res.status === 402) {
        const retry = this.retrySeconds(res.headers.get('retry-after'), message);
        this.startCooldown(retry);
        throw new Error(
          `Free limit reached. You can generate again in ${retry} seconds. Clean mode gives one image per 45 seconds.`,
        );
      }
      throw new Error('The free engine is busy. Try again in a moment.');
    }

    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const size = await this.measure(objectUrl);
    this.addCreations([
      {
        id: this.newId(),
        url: objectUrl,
        prompt,
        width: size.width,
        height: size.height,
        seed: String(seed),
        engine: 'free',
        model: 'sana',
        adult: false,
      },
    ]);
  }

  private async runHd(prompt: string): Promise<void> {
    const ratio = this.ratio();
    const seed = this.resolveSeed();
    this.statusText.set('Rendering in HD…');

    const res = await fetch(`${this.apiBase}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        adult: false,
        prompt: this.fullPrompt(prompt),
        negative: this.negative().trim(),
        width: ratio.width,
        height: ratio.height,
        seed,
        count: this.count(),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Generation failed. Try again.');
    }
    const images = Array.isArray(data.images) ? data.images : [];
    this.addCreations(
      images.map(
        (img: { dataUrl: string; seed: string; width: number; height: number }) => ({
          id: this.newId(),
          url: img.dataUrl,
          prompt,
          width: img.width ?? ratio.width,
          height: img.height ?? ratio.height,
          seed: String(img.seed ?? seed),
          engine: 'hd',
          model: 'FLUX',
          adult: false,
        }),
      ),
    );
  }

  private async runAdult(prompt: string): Promise<void> {
    const ratio = this.ratio();
    this.statusText.set('Sending to the adult queue…');

    const res = await fetch(`${this.apiBase}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        adult: true,
        confirmAdult: true,
        prompt: this.fullPrompt(prompt),
        negative: this.negative().trim(),
        width: ratio.width,
        height: ratio.height,
        seed: this.seedText() ? this.resolveSeed() : undefined,
        count: this.count(),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.jobId) {
      throw new Error(data.error || 'The adult queue did not accept the request. Try again.');
    }

    const deadline = Date.now() + 30 * 60 * 1000;
    for (;;) {
      await this.sleep(3000);
      if (this.destroyed) {
        throw new Error('Cancelled.');
      }
      if (Date.now() > deadline) {
        throw new Error(
          'The free adult queue is very busy. Try again later, or add a Horde key for a faster queue.',
        );
      }

      const poll = await fetch(`${this.apiBase}/api/job?id=${encodeURIComponent(data.jobId)}`);
      const job = await poll.json().catch(() => ({}));
      if (!poll.ok) {
        throw new Error(job.error || 'The adult queue did not answer. Try again.');
      }

      if (job.status === 'queued' || job.status === 'running') {
        if (job.status === 'running') {
          this.statusText.set('Generating on a worker…');
        } else {
          const wait = job.waitTime ? ` · about ${this.formatWait(job.waitTime)}` : '';
          const position = job.position ? `${job.position} requests ahead` : 'Waiting for a worker';
          this.statusText.set(`${position}${wait}`);
        }
        continue;
      }

      if (job.status === 'error') {
        throw new Error(job.error || 'The adult queue failed. Try again.');
      }

      const images = Array.isArray(job.images) ? job.images : [];
      if (!images.length) {
        throw new Error('The worker sent no image. Try again.');
      }
      this.addCreations(
        images.map(
          (img: { dataUrl: string; seed: string; width: number | null; height: number | null }) => ({
            id: this.newId(),
            url: img.dataUrl,
            prompt,
            width: img.width ?? ratio.width,
            height: img.height ?? ratio.height,
            seed: String(img.seed ?? ''),
            engine: 'adult',
            model: 'AI Horde',
            adult: true,
          }),
        ),
      );
      return;
    }
  }

  private addCreations(next: Creation[]): void {
    this.creations.update((list) => [...next, ...list].slice(0, MAX_GALLERY));
    this.notice.set(next.length > 1 ? `${next.length} images ready.` : 'Image ready.');
  }

  openLightbox(item: Creation): void {
    this.lightbox.set(item);
  }

  closeLightbox(): void {
    this.lightbox.set(null);
  }

  async download(item: Creation): Promise<void> {
    try {
      const res = await fetch(item.url);
      const blob = await res.blob();
      const type = blob.type || 'image/jpeg';
      const ext = type.includes('png') ? 'png' : type.includes('webp') ? 'webp' : 'jpg';
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `perchance-generator-${item.seed || item.id}.${ext}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch {
      window.open(item.url, '_blank', 'noopener');
    }
  }

  async copyPrompt(item: Creation): Promise<void> {
    try {
      await navigator.clipboard.writeText(item.prompt);
      this.copiedId.set(item.id);
      setTimeout(() => {
        if (this.copiedId() === item.id) {
          this.copiedId.set('');
        }
      }, 1500);
    } catch {
      this.notice.set('Copy failed. Select the prompt text instead.');
    }
  }

  reusePrompt(item: Creation): void {
    this.prompt.set(item.prompt);
    this.adult.set(item.adult);
    this.error.set('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  sizeLabel(item: Creation): string {
    return item.width && item.height ? `${item.width} × ${item.height} px` : '';
  }

  private startStatusTimer(adultMode: boolean): void {
    this.stopStatusTimer();
    if (adultMode) {
      return;
    }
    let i = 0;
    this.statusText.set(CREATIVE_STATUS[0]);
    this.statusTimer = setInterval(() => {
      if (this.generating()) {
        i = (i + 1) % CREATIVE_STATUS.length;
        this.statusText.set(CREATIVE_STATUS[i]);
      }
    }, 4500);
  }

  private stopStatusTimer(): void {
    if (this.statusTimer) {
      clearInterval(this.statusTimer);
      this.statusTimer = undefined;
    }
  }

  private startCooldown(seconds: number): void {
    if (this.cooldownTimer) {
      clearInterval(this.cooldownTimer);
    }
    this.cooldown.set(seconds);
    this.cooldownTimer = setInterval(() => {
      const next = this.cooldown() - 1;
      this.cooldown.set(Math.max(0, next));
      if (next <= 0 && this.cooldownTimer) {
        clearInterval(this.cooldownTimer);
        this.cooldownTimer = undefined;
      }
    }, 1000);
  }

  private retrySeconds(header: string | null, message: string): number {
    const fromHeader = Number.parseInt(header || '', 10);
    if (Number.isFinite(fromHeader) && fromHeader > 0) {
      return fromHeader;
    }
    const match = /retry after (\d+)/i.exec(message || '');
    if (match) {
      return Math.min(120, Math.max(1, Number.parseInt(match[1], 10)));
    }
    return 45;
  }

  private formatWait(seconds: number): string {
    if (seconds < 90) {
      return `${Math.max(5, Math.round(seconds / 5) * 5)} s`;
    }
    const minutes = Math.round(seconds / 60);
    if (minutes >= 60) {
      const hours = Math.floor(minutes / 60);
      const rest = minutes % 60;
      return rest ? `${hours} h ${rest} min` : `${hours} h`;
    }
    return `${minutes} min`;
  }

  private measure(url: string): Promise<{ width: number | null; height: number | null }> {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
      img.onerror = () => resolve({ width: null, height: null });
      img.src = url;
    });
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private messageOf(error: unknown): string {
    if (error instanceof Error && error.message) {
      return error.message;
    }
    return 'Something went wrong. Try again.';
  }

  private newId(): string {
    return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  }

  private readConsent(): boolean {
    try {
      return localStorage.getItem(ADULT_CONSENT_KEY) === '1';
    } catch {
      return false;
    }
  }
}
