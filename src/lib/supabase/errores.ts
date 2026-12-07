/** Mensajes de Supabase Auth en español. */
export function mensajeAuth(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes("invalid login credentials")) return "Correo o contraseña incorrectos.";
  if (m.includes("email not confirmed")) return "Confirma tu correo: te enviamos un enlace.";
  if (m.includes("already registered")) return "Ese correo ya tiene cuenta. Ingresa en lugar de crearla.";
  if (m.includes("password should be")) return "La contraseña debe tener al menos 8 caracteres.";
  if (m.includes("rate limit")) return "Demasiados intentos. Espera un momento e inténtalo de nuevo.";
  if (m.includes("provider is not enabled")) return "El ingreso con Google aún no está activado.";
  return "No pudimos completar el ingreso. Inténtalo de nuevo.";
}
