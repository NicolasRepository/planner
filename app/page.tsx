import { LogoutButton } from '@/components/auth/LogoutButton';
import { PlannerApp } from '@/components/planner/PlannerApp';

export default function HomePage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:py-12">
      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Planner de horas
          </h1>
          <p className="max-w-prose text-muted-foreground">
            Registre as horas dedicadas aos seus projetos pessoais, organize por
            categorias e acompanhe sua constância num mapa de atividade no estilo
            do GitHub.
          </p>
        </div>
        <LogoutButton />
      </header>

      <PlannerApp />
    </main>
  );
}
