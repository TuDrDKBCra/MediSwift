const PIN_PATTERN = /^\d{4}$/;

export function isValidPin(pin: string): boolean {
  return PIN_PATTERN.test(pin);
}

export async function hashPin(pin: string, staffId: string): Promise<string> {
  if (!isValidPin(pin)) throw new Error('El PIN debe tener 4 dígitos');
  const data = new TextEncoder().encode(`${staffId}:${pin}`);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifyPin(pin: string, staffId: string, storedHash?: string): Promise<boolean> {
  if (!storedHash) return false;
  const computed = await hashPin(pin, staffId);
  return computed === storedHash;
}