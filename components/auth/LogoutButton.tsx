'use client';

import * as React from 'react';

import { Button } from '@/components/ui/button';

// Botão de logout da UI autenticada. Faz POST em /api/auth/logout (rota mutante
// com checagem same-origin) e, ao concluir, volta para /login. Desabilita
// durante a requisição para dar feedback e evitar clique duplo.
//
// Vive em app/page.tsx (home protegida), fora de /login — então nunca aparece
// na tela de login. Fica aqui, e não dentro de PlannerApp.tsx, para não alterar
// o container nem os testes de integração existentes do planner.

export function LogoutButton() {
  const [saindo, setSaindo] = React.useState(false);

  async function handleLogout() {
    if (saindo) return;
    setSaindo(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Mesmo se a chamada falhar, mandamos o usuário para a tela de login; o
      // middleware barra o acesso se o cookie ainda for válido.
    } finally {
      window.location.assign('/login');
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      onClick={handleLogout}
      disabled={saindo}
      aria-label="Sair da conta"
    >
      {saindo ? 'Saindo…' : 'Sair'}
    </Button>
  );
}
