// Geração de ids sem dependências externas.

/**
 * Gera um id único. Usa `crypto.randomUUID()` quando disponível
 * (navegadores modernos e Node >= 19); caso contrário, cai num fallback
 * baseado em `Math.random`. Não substitui um UUID criptográfico, mas é
 * suficiente para identificar entidades locais do planner.
 */
export function newId(): string {
  const cryptoObj = globalThis.crypto as Crypto | undefined;
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    return cryptoObj.randomUUID();
  }

  // Fallback: formato semelhante a UUID v4 usando Math.random.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const rand = (Math.random() * 16) | 0;
    const value = char === 'x' ? rand : (rand & 0x3) | 0x8;
    return value.toString(16);
  });
}
