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
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // Google entra siempre por aquí: si ya hizo el perfilado, no repetirlo.
      if (destino === "/perfilado") {
        const { data: auth } = await supabase.auth.getUser();
        const { data: perfil } = auth.user
          ? await supabase.from("perfil").select("nivel").eq("user_id", auth.user.id).maybeSingle()
          : { data: null };
        if (perfil?.nivel) {
          const { count } = await supabase.from("bloque_rutina").select("id", { count: "exact", head: true });
          return NextResponse.redirect(`${origin}${(count ?? 0) > 0 ? "/hoy" : "/crear"}`);
        }
      }
      return NextResponse.redirect(`${origin}${destino}`);
    }
  }
  return NextResponse.redirect(`${origin}/login?error=enlace`);
}
