import './globals.css';
export const metadata = { title: 'tscloud', description: 'Музыкальный сервис tscloud' };
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#121212' };
export default function RootLayout({ children }) {
  return <html lang="ru"><body>{children}</body></html>;
}
