import { getCollection } from 'astro:content';
import { url } from './config';

export const LANGS = ['es', 'ca', 'en'] as const;
export type Lang = (typeof LANGS)[number];

export const href = (lang: Lang, p = '/') => url(`/${lang}${p}`);
export const langPaths = () => LANGS.map((lang) => ({ params: { lang } }));
export const fmt = (d: Date, locale = 'es-ES') =>
  d.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export type Post = {
  id: string;
  data: { title: string; date: Date; summary?: string; draft: boolean };
};

// Entradas de un idioma. Los borradores solo se ven con `npm run dev`.
export async function postsFor(lang: Lang): Promise<Post[]> {
  const all = (await getCollection('blog')) as unknown as Post[];
  return all
    .filter((e) => e.id.startsWith(`${lang}/`) && (import.meta.env.DEV || !e.data.draft))
    .sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

// Una palabra con *asteriscos* sale en el color de acento.
export const T = {
  es: {
    locale: 'es-ES',
    headline: '*BitsxELA*',
    intro: 'La investigación es una aproximación al mundo real.',
    blog: 'Log',
    latest: 'Últimas entradas',
    all: 'Ver todas',
    blogDesc: 'Nostros y la hackathon.',
    back: 'Volver al blog',
    empty: 'Aún no hay entradas en este idioma.',
    theme: 'Tema',
    write: 'Aún no ahy nada',
  },
  ca: {
    locale: 'ca-ES',
    headline: '*BitsxELA*',
    intro: "L'investigació és una aproximació al món real.",
    blog: 'Log',
    latest: 'Últimes entrades',
    all: 'Veure-les totes',
    blogDesc: 'Nosaltres i la hackathon.',
    back: 'Tornar al blog',
    empty: 'Encara no hi ha entrades en aquest idioma.',
    theme: 'Tema',
    write: 'Encara no hi ha res',
  },
  en: {
    locale: 'en-US',
    headline: '*BitsxELA*',
    intro: "Research is an approach to the real world.",
    blog: 'Log',
    latest: 'Latest posts',
    all: 'See all',
    blogDesc: 'What I learn, what I film and what I think.',
    back: 'Back to the blog',
    empty: 'There are no posts in this language yet.',
    theme: 'Theme',
    write: 'Get in touch',
  },
} as const;
