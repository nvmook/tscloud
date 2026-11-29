import './globals.css';
export const metadata = { title: 'tscloud', description: 'Музыкальный сервис tscloud' };
export default function RootLayout({ children }) {
  return <html lang="ru"><body>{children}</body></html>;
}
