import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Destino del enlace de confirmación de correo y del login con Google. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/perfilado";
  const destino = next.startsWith("/") && !next.startsWith("//") ? next : "/perfilado";

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // Quien ya completó el perfilado (p. ej. vuelve a entrar con Google) va directo a Hoy.
      if (destino === "/perfilado" && data.user) {
        const { data: perfil } = await supabase.from("perfil").select("nivel").eq("user_id", data.user.id).maybeSingle();
        if (perfil?.nivel) return NextResponse.redirect(`${origin}/hoy?entrada=1`);
      }
      return NextResponse.redirect(`${origin}${destino}`);
    }
  }
  return NextResponse.redirect(`${origin}/login?error=enlace`);
}
