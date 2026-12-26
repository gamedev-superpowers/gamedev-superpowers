// Draws a link preview: the words on the left, the art on the right.
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import satori from 'satori';
import sharp, { type OverlayOptions, type Sharp } from 'sharp';
import type { Card, CardArt } from './cards';
import { pixelPath } from './chapter-icons';
import { posterFile, type CaseStudy } from './handbook';

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

const MARGIN = 64;
const TEXT_WIDTH = 500;
/** The box the art is centered in. */
const ART = { left: 590, top: 45, width: 570, height: 540 };

const COLORS = { page: '#101112', light: '#5c5147', text: '#f6f4ec', muted: '#b6b9ba', plastic: '#34363a', paper: '#ece8dd', ink: '#1d1a17', stage: '#050607' };

/** Pictures on their way to the next step are not worth compressing. */
const QUICK = { compressionLevel: 0 };

const LOGO = resolve('../design/logo/lockup-dark.svg');
const asset = (path: string) => resolve('src/assets', path);
const cover = (name: string) => resolve(`public/covers/${name}.webp`);
const FONTS = {
  Serif: 'source-serif-4/files/source-serif-4-latin-600-normal.woff',
  'Serif Extended': 'source-serif-4/files/source-serif-4-latin-ext-600-normal.woff',
  Sans: 'host-grotesk/files/host-grotesk-latin-400-normal.woff',
  'Sans Extended': 'host-grotesk/files/host-grotesk-latin-ext-400-normal.woff',
};
const fonts = Object.entries(FONTS).map(([name, file]) => ({ name, data: readFileSync(resolve('node_modules/@fontsource', file)) }));

const element = (style: Record<string, unknown>, children: unknown) => ({ type: 'div', props: { style, children } });
const draw = (tree: unknown, width: number, height: number) => satori(tree as Parameters<typeof satori>[0], { width, height, fonts });

const once = <Value>(make: () => Promise<Value>) => {
  let value: Promise<Value> | undefined;
  return () => (value ??= make());
};

const backdrop = once(() =>
  sharp(
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${CARD_HEIGHT}">
      <radialGradient id="light" gradientUnits="userSpaceOnUse" cx="875" cy="300" r="560">
        <stop offset="0" stop-color="${COLORS.light}"/><stop offset="1" stop-color="${COLORS.page}"/>
      </radialGradient>
      <rect width="100%" height="100%" fill="url(#light)"/>
    </svg>`),
  )
    .composite([{ input: LOGO, density: 60, left: MARGIN, top: 56 }])
    .png(QUICK)
    .toBuffer(),
);

/** The width of a word of the title for a font size of 1. A little too much, because a word that is too wide gets cut. */
const roomFor = (word: string) =>
  [...word].reduce((sum, letter) => sum + (/[mw]/i.test(letter) ? 0.92 : /[fijlrtI]/.test(letter) ? 0.42 : /[A-Z]/.test(letter) ? 0.7 : 0.59), 0);

function words({ title, line }: Card) {
  const parts = title.split(/\s+/);
  const longest = Math.max(...parts.map((word) => word.length));
  const widest = Math.max(...parts.flatMap((word) => word.split('-')).map(roomFor));
  const size = Math.min(title.length > 48 ? 50 : title.length > 28 || longest > 12 ? 60 : 78, TEXT_WIDTH / widest);
  return draw(
    element({ display: 'flex', flexDirection: 'column', justifyContent: 'center', width: '100%', height: '100%', gap: 24 }, [
      element({ display: 'block', color: COLORS.text, fontFamily: 'Serif, Serif Extended', fontSize: size, lineHeight: 1.08, letterSpacing: '-0.02em', textWrap: 'balance', lineClamp: 5 }, title),
      element({ display: 'block', color: COLORS.muted, fontFamily: 'Sans, Sans Extended', fontSize: 30, lineHeight: 1.35, textWrap: 'balance', lineClamp: 4 }, line),
    ]),
    TEXT_WIDTH,
    CARD_HEIGHT - 190,
  );
}

// Where the glass is in the picture of the monitor. media/retro/monitor.py prints these numbers.
const GLASS = { left: 0.0979, top: 0.1116, width: 0.8042, height: 0.6093 };

const monitor = once(async () => {
  const { data, info } = await sharp(asset('monitor.png')).resize(ART.width).png(QUICK).toBuffer({ resolveWithObject: true });
  const width = Math.round(info.width * GLASS.width);
  const height = Math.round(info.height * GLASS.height);
  const corner = `width="${width}" height="${height}" rx="${width * 0.07}" ry="${height * 0.11}"`;
  const svg = (body: string) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${body}</svg>`);
  return {
    data,
    glass: { left: Math.round(info.width * GLASS.left), top: Math.round(info.height * GLASS.top), width, height },
    glare: svg(`<linearGradient id="g" x2="0.4" y2="1"><stop stop-color="#fff" stop-opacity=".12"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/></linearGradient><rect ${corner} fill="url(#g)"/>`),
    mask: svg(`<rect ${corner}/>`),
  };
});

/** The sign of a chapter in glowing pixels. */
function signOnGlass(rows: string[], { width, height }: { width: number; height: number }) {
  const pixel = Math.round((height * 0.56) / rows.length);
  const sign = `<path transform="translate(${(width - rows[0].length * pixel) / 2} ${(height - rows.length * pixel) / 2}) scale(${pixel})" d="${pixelPath(rows)}"/>`;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <radialGradient id="light"><stop stop-color="${COLORS.plastic}"/><stop offset="1" stop-color="${COLORS.stage}"/></radialGradient>
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${pixel / 2}"/></filter>
    <rect width="100%" height="100%" fill="url(#light)"/>
    <g fill="${COLORS.text}"><g filter="url(#glow)" opacity=".5">${sign}</g>${sign}</g>
  </svg>`);
}

async function screenArt(card: Extract<CardArt, { kind: 'demo' | 'sign' }>) {
  const { data, glass, glare, mask } = await monitor();
  const picture = await sharp(card.kind === 'demo' ? posterFile(card.slug) : signOnGlass(card.rows, glass))
    .resize(glass.width, glass.height, { fit: 'contain', background: COLORS.stage })
    .composite([{ input: glare }, { input: mask, blend: 'dest-in' }])
    .png(QUICK)
    .toBuffer();
  return sharp(data).composite([{ input: picture, left: glass.left, top: glass.top }]);
}

const SHELL = { width: 344, height: 493 };
const LABEL = { left: 46, top: 59, width: 252, height: 367 };
const shell = once(() => sharp(asset('cartridge-shell.webp')).resize(SHELL.width, SHELL.height).png(QUICK).toBuffer());

async function cartridge({ game, cartridge: look }: CaseStudy) {
  const body = await shell();
  const label = look?.cover
    ? await sharp(cover(look.cover)).resize(LABEL.width, LABEL.height).png(QUICK).toBuffer()
    : Buffer.from(
        await draw(
          element(
            { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%', background: COLORS.paper },
            element({ maxWidth: LABEL.width - 32, color: COLORS.ink, textAlign: 'center', fontFamily: 'Serif, Serif Extended', fontSize: 34, lineHeight: 1.15 }, game),
          ),
          LABEL.width,
          LABEL.height,
        ),
      );
  const plastic = { create: { ...SHELL, channels: 4 as const, background: look?.shell ?? COLORS.plastic } };
  return sharp(body)
    .composite([{ input: plastic, blend: 'multiply' }, { input: body, blend: 'dest-in' }, { input: label, left: LABEL.left, top: LABEL.top }])
    .png(QUICK)
    .toBuffer();
}

async function cartridgeArt(studies: CaseStudy[]) {
  const drawn = await Promise.all(studies.map(cartridge));
  if (drawn.length === 1) return sharp(drawn[0]);
  const place = [
    { turn: -13, left: 0, top: 30 },
    { turn: 12, left: 330, top: 20 },
    { turn: 0, left: 208, top: 70 },
  ];
  const layers = await Promise.all(
    drawn.map(async (input, index): Promise<OverlayOptions> => {
      const { turn, left, top } = place[index];
      return { input: await sharp(input).rotate(turn, { background: '#0000' }).png(QUICK).toBuffer(), left, top };
    }),
  );
  return sharp({ create: { width: 780, height: 600, channels: 4, background: '#0000' } }).composite(layers);
}

/** The files the art is made of. */
function pictures(card: CardArt): string[] {
  switch (card.kind) {
    case 'demo':
      return [asset('monitor.png'), posterFile(card.slug)].filter((file) => file !== undefined);
    case 'sign':
      return [asset('monitor.png')];
    case 'cartridges':
      return [asset('cartridge-shell.webp'), ...card.studies.flatMap(({ cartridge: look }) => (look?.cover ? cover(look.cover) : []))];
    case 'console':
      return [asset(`consoles/${card.slug}.webp`)];
    case 'object':
      return [asset(`studio-${card.name}.png`)];
    case 'pc':
      return [asset('og-pc.webp')];
  }
}

function art(card: CardArt): Promise<Sharp> | Sharp {
  switch (card.kind) {
    case 'demo':
    case 'sign':
      return screenArt(card);
    case 'cartridges':
      return cartridgeArt(card.studies);
    default: {
      const picture = sharp(pictures(card)[0]);
      return card.kind === 'object' ? picture.trim() : picture;
    }
  }
}

async function drawCard(card: Card) {
  const [base, text, picture] = await Promise.all([backdrop(), words(card), art(card.art)]);
  const flat = await picture.png(QUICK).toBuffer();
  const { data, info } = await sharp(flat).resize(ART.width, ART.height, { fit: 'inside' }).png(QUICK).toBuffer({ resolveWithObject: true });
  return sharp(base)
    .composite([
      { input: data, left: Math.round(ART.left + (ART.width - info.width) / 2), top: Math.round(ART.top + (ART.height - info.height) / 2) },
      { input: Buffer.from(text), left: MARGIN, top: 130 },
    ])
    .jpeg({ quality: 82, progressive: true })
    .toBuffer();
}

const KEPT = resolve('.astro/cache/cards');
const digest = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');
const digests = new Map<string, string>();
function digestOf(file: string) {
  const known = digests.get(file) ?? digest(readFileSync(file));
  digests.set(file, known);
  return known;
}
const drawing = [
  ...['src/lib/card-image.ts', LOGO, 'node_modules/satori/package.json', 'node_modules/sharp/package.json'].map((file) => digestOf(resolve(file))),
  ...fonts.map(({ data }) => digest(data)),
];

/** The card as a JPEG. A build keeps it, and draws it again when the card, one of its pictures or the way it is drawn changes. */
export async function cardImage(card: Card) {
  if (!import.meta.env.PROD) return drawCard(card);
  const kept = resolve(KEPT, `${digest(JSON.stringify([drawing, card, pictures(card.art).map(digestOf)]))}.jpg`);
  if (existsSync(kept)) return readFileSync(kept);
  const image = await drawCard(card);
  const part = `${kept}.${randomUUID()}`;
  mkdirSync(KEPT, { recursive: true });
  writeFileSync(part, image);
  renameSync(part, kept);
  return image;
}
