import './globals.css';
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: {
    default: 'Planner de horas',
    template: '%s · Planner de horas',
  },
  description:
    'Registre e acompanhe as horas trabalhadas em projetos pessoais, com categorias dinâmicas, mapa de atividade e resumo por período.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body className={inter.className}>{children}</body>
    </html>
  );
}
