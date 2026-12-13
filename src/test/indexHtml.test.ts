import { describe, it, expect } from 'vitest';
import html from '../../index.html?raw';

const page = new DOMParser().parseFromString(html, 'text/html');
const meta = (name: string) => page.querySelector(`meta[name="${name}"], meta[property="${name}"]`)?.getAttribute('content');

describe('index.html', () => {
  it('describes the site to search engines and link previews', () => {
    expect(meta('description')).toMatch(/never leave your device/);
    for (const name of ['og:title', 'og:description', 'og:url', 'og:image:alt']) expect(meta(name)).toBeTruthy();
    expect(meta('twitter:card')).toBe('summary_large_image');
  });

  it('gives the share image as a full address to a PNG, as previews need', () => {
    expect(meta('og:image')).toBe('https://viveknaskar.github.io/enhancr/og-image.png');
  });
});
