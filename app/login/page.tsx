'use client';

import * as React from 'react';

import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

// Tela de login do planner (componente client). Submete as credenciais para
// /api/auth/login e, em sucesso, vai para a home. A mensagem de erro é ÚNICA e
// genérica (não revela se o usuário ou a senha falhou) e é anunciada por
// role="alert" (ver docs/prevencao-de-erros.md). O botão desabilita durante a
// requisição para dar feedback e proteger contra clique duplo.

export default function LoginPage() {
  const [username, setUsername] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [enviando, setEnviando] = React.useState(false);
  const [erro, setErro] = React.useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (enviando) return; // proteção extra contra clique/submit duplo
    setEnviando(true);
    setErro(null);

    try {
      const resposta = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      if (resposta.ok) {
        // Recarrega na home para que o middleware reconheça a nova sessão.
        window.location.assign('/');
        return;
      }

      // Qualquer falha vira uma mensagem genérica (sem distinguir o campo).
      setErro('Usuário ou senha inválidos.');
    } catch {
      setErro('Não foi possível conectar. Verifique sua conexão e tente novamente.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 py-8">
      <Card>
        <CardHeader className="space-y-2">
          <h1 className="text-2xl font-bold leading-none tracking-tight">
            Entrar
          </h1>
          <CardDescription>
            Informe suas credenciais para acessar o planner de horas.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={handleSubmit} noValidate>
            {erro !== null && (
              <div
                role="alert"
                aria-live="assertive"
                className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {erro}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="username">Usuário</Label>
              <Input
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                disabled={enviando}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Senha</Label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={enviando}
                required
              />
            </div>

            <Button type="submit" className="w-full" disabled={enviando}>
              {enviando ? 'Entrando…' : 'Entrar'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
