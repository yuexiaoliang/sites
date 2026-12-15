import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
export async function hashPassword(password: string, salt = randomBytes(16).toString('hex')) {
  const key = await new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 32, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, (error, key) =>
      error ? reject(error) : resolve(key),
    );
  });
  return `scrypt-v1$${salt}$${key.toString('hex')}`;
}

export async function verifyPassword(value: unknown, encoded: string | null) {
  if (!encoded) return false;
  if (typeof value !== 'string' || value.length === 0 || value.length > 256) return false;
  const [algorithm, salt] = encoded.split('$');
  if (algorithm !== 'scrypt-v1' || !salt) return false;
  const actual = await hashPassword(value, salt);
  return (
    actual.length === encoded.length && timingSafeEqual(Buffer.from(actual), Buffer.from(encoded))
  );
}
