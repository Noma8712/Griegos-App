/**
 * Miniaturas de la biblioteca de ejercicios.
 *
 * Cada imagen vive en `public/ejercicios/<ID>.webp` (por ejemplo `PIE-001.webp`),
 * cuadrada, 256×256, fondo negro. Para sumar una nueva: copia el archivo y agrega
 * su ID a esta lista. Los ejercicios sin imagen muestran un espacio vacío.
 */
const CON_MINIATURA = new Set<string>(["PIE-001"]);

export function miniatura(id: string): string | null {
  return CON_MINIATURA.has(id) ? `/ejercicios/${id}.webp` : null;
}
