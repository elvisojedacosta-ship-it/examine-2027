/**
 * Local-first AES-GCM 256-bit encryption using Web Crypto API.
 * Derives an encryption key locally via PBKDF2 (SHA-256) from a device-local
 * secret & salt stored in IndexedDB so personal notes are always encrypted at rest.
 */

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export interface LocalKeyMaterial {
  id: 'device_master_key_material';
  secretBase64: string;
  saltBase64: string;
  createdAt: string;
}

export function generateKeyMaterial(): LocalKeyMaterial {
  const secretBytes = crypto.getRandomValues(new Uint8Array(32));
  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  return {
    id: 'device_master_key_material',
    secretBase64: toBase64(secretBytes),
    saltBase64: toBase64(saltBytes),
    createdAt: new Date().toISOString(),
  };
}

export async function deriveAesGcmKey(material: LocalKeyMaterial): Promise<CryptoKey> {
  const secretBytes = fromBase64(material.secretBase64);
  const saltBytes = fromBase64(material.saltBase64);

  const baseKey = await crypto.subtle.importKey(
    'raw',
    secretBytes.buffer as ArrayBuffer,
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer as ArrayBuffer,
      iterations: 120000,
      hash: 'SHA-256',
    },
    baseKey,
    {
      name: 'AES-GCM',
      length: 256,
    },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptNoteText(
  key: CryptoKey,
  plaintext: string
): Promise<{ iv: string; ciphertext: string }> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);

  const encryptedBuffer = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
    },
    key,
    encoded
  );

  return {
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(encryptedBuffer)),
  };
}

export async function decryptNoteText(
  key: CryptoKey,
  ivBase64: string,
  ciphertextBase64: string
): Promise<string> {
  const iv = fromBase64(ivBase64);
  const ciphertext = fromBase64(ciphertextBase64);

  const decryptedBuffer = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: iv.buffer as ArrayBuffer,
    },
    key,
    ciphertext.buffer as ArrayBuffer
  );

  return new TextDecoder().decode(decryptedBuffer);
}
