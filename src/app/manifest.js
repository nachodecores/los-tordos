export default function manifest() {
  return {
    id: '/admin',
    name: 'Los Tordos',
    short_name: 'Los Tordos',
    description: 'Gestión de Los Tordos',
    lang: 'es-UY',
    start_url: '/admin/dashboard',
    scope: '/',
    display: 'standalone',
    background_color: '#351c35',
    theme_color: '#351c35',
    icons: [
      { src: '/pwa/icon-192.png?v=2', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/pwa/icon-512.png?v=2', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/pwa/icon-maskable-512.png?v=2', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
