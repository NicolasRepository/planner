#!/usr/bin/env node
// Gerador de hash de senha para o login único fixo.
//
// Uso:
//   node scripts/gerar-hash-senha.mjs "minha-senha"
//   node scripts/gerar-hash-senha.mjs          (pede a senha sem ecoar)
//   npm run gerar-hash-senha -- "minha-senha"
//
// Imprime o hash serializado para colar em APP_AUTH_PASSWORD_HASH (variável de
// ambiente SERVER-SIDE; NUNCA commite o valor).
//
// FONTE DA VERDADE do formato: lib/auth/password.ts. Como este arquivo é .mjs
// (executável por `node` sem build) e o módulo de runtime é .ts, a lógica de
// scrypt é DUPLICADA aqui com o MESMO formato documentado em ambos:
//   scrypt$<N>$<saltBase64>$<hashBase64>
// Se mudar o formato/parâmetros, mude nos DOIS lugares.

import { randomBytes, scryptSync } from 'node:crypto';
import { createInterface } from 'node:readline';

const SCRYPT_COST = 16384;
const KEY_LENGTH = 64;
const SALT_LENGTH = 16;
const ALGORITHM = 'scrypt';

/** Deriva e serializa o hash de `password` no formato documentado acima. */
function hashPassword(password) {
  const salt = randomBytes(SALT_LENGTH);
  const derived = scryptSync(password, salt, KEY_LENGTH, { cost: SCRYPT_COST });
  return [
    ALGORITHM,
    String(SCRYPT_COST),
    salt.toString('base64'),
    derived.toString('base64'),
  ].join('$');
}

/** Lê a senha de forma interativa, sem ecoar os caracteres digitados. */
function lerSenhaSemEco() {
  return new Promise((resolve, reject) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const output = process.stdout;

    // Suprime o eco: enquanto a pergunta está ativa, não escrevemos os
    // caracteres digitados no terminal.
    const writeOriginal = output.write.bind(output);
    let silenciar = false;
    output.write = (chunk, encoding, callback) => {
      if (silenciar) {
        if (typeof encoding === 'function') encoding();
        else if (typeof callback === 'function') callback();
        return true;
      }
      return writeOriginal(chunk, encoding, callback);
    };

    rl.question('Senha: ', (senha) => {
      output.write = writeOriginal;
      output.write('\n');
      rl.close();
      resolve(senha);
    });
    // Ativa o silêncio só depois de imprimir o rótulo "Senha: ".
    silenciar = true;

    rl.on('error', (error) => {
      output.write = writeOriginal;
      reject(error);
    });
  });
}

async function main() {
  const argSenha = process.argv[2];
  const senha =
    typeof argSenha === 'string' && argSenha.length > 0
      ? argSenha
      : await lerSenhaSemEco();

  if (typeof senha !== 'string' || senha.length === 0) {
    console.error('Erro: nenhuma senha informada.');
    process.exit(1);
  }

  const hash = hashPassword(senha);

  // Não ecoa a senha em texto puro em nenhum momento; só o hash.
  console.log(hash);
  console.error('');
  console.error(
    'Defina este valor em APP_AUTH_PASSWORD_HASH (variável de ambiente ' +
      'SERVER-SIDE, sem prefixo NEXT_PUBLIC_). NUNCA comite o valor.',
  );
}

main().catch((error) => {
  console.error('Erro ao gerar o hash:', error);
  process.exit(1);
});
