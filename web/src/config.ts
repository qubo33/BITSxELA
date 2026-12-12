// Tus datos. Se usan en toda la web y no se traducen.
export const SITE = {
  name: 'BitsxELA',
  email: 'UPC',
};

// Cambia los enlaces por los tuyos.
export const SOCIALS = [
  { id: 'youtube', label: 'YouTube', handle: '@tu-canal', href: 'https://youtube.com/@tu-canal' },
  { id: 'instagram', label: 'Instagram', handle: '@tu-usuario', href: 'https://instagram.com/tu-usuario' },
  { id: 'tiktok', label: 'TikTok', handle: '@tu-usuario', href: 'https://tiktok.com/@tu-usuario' },
];

// Respeta el `base` de astro.config.mjs (necesario en GitHub Pages).
export const url = (p = '') => import.meta.env.BASE_URL.replace(/\/$/, '') + p;
