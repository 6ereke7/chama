// Admin product image uploads (DOC/06-constraints.md).

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024
const directory = new URL('../../uploads/products/', import.meta.url)

/** Decide the type from the file's first bytes, not from what the browser claims. */
export function imageExtension(bytes: Uint8Array): 'jpg' | 'png' | 'webp' | null {
  const starts = (signature: number[], at = 0) => signature.every((byte, i) => bytes[at + i] === byte)
  if (starts([0xff, 0xd8, 0xff])) return 'jpg'
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png'
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return 'webp'
  return null
}

export async function saveProductImage(file: File): Promise<string | null> {
  if (file.size > MAX_UPLOAD_BYTES) return null
  const bytes = new Uint8Array(await file.arrayBuffer())
  const extension = imageExtension(bytes)
  if (!extension) return null
  // never starts with "seed-", so seed images can't be overwritten
  const filename = `upload-${crypto.randomUUID()}.${extension}`
  await Bun.write(new URL(filename, directory), bytes)
  return `/api/uploads/products/${filename}`
}
