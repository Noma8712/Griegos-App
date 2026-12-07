# Griegos

PWA de entrenamiento (Fuerza · HIIT · Cuerpo y mente). Contexto completo en `CLAUDE.md` y `docs/`.

```bash
cp .env.example .env.local   # completar Supabase
npm install
npm run dev
```

Sin variables de Supabase la app corre en **modo demo** (login y perfilado sin guardar en BD).
En Vercel ya están configuradas `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
Esquema de base de datos: `supabase/migrations/0001_init.sql` (aplicar con `supabase db push` o en el SQL editor).

## Biblioteca de ejercicios
Fuente: `data/ejercicios.csv` (exportado de la hoja). Tras editarla:

```bash
npm run seed   # regenera supabase/seed.sql y src/data/ejercicios.json; falla si hay equipo o riesgo sin clasificar
npm test
```
