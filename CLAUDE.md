# Griegos — Contexto del proyecto (CLAUDE.md)

Este archivo es el contexto maestro para construir **Griegos** en código con Claude Code.
Léelo al inicio de cada sesión. Los detalles están en:
`docs/design-system.md`, `docs/screens.md`, `docs/data-model.md`.

## Qué es
App web (PWA) para que una persona arme, programe y cumpla rutinas de entrenamiento
en tres pilares: **Fuerza y acondicionamiento**, **Alta intensidad y cardio (HIIT)** y
**Cuerpo y mente** (mindfulness, meditación, tai chi). La IA propone una rutina inicial
según el perfil y las metas; el usuario la ajusta con libertad y lleva el control diario
con un checklist.

- **MVP = solo alumno.** El módulo de entrenador es v2.
- **Plataforma:** app web instalable en el celular (PWA). Nativo (Expo) después.
- **Idioma:** español (Colombia).
- **Tono de marca:** estoico-épico. "Entrena como un guerrero. Respira como un filósofo."

## Stack
- **Frontend:** Next.js + TypeScript + Tailwind CSS. PWA (manifest + service worker).
- **Backend/datos:** Supabase (PostgreSQL, Auth, Row-Level Security, Storage).
- **IA:** API de Claude con salida estructurada en JSON (generación de rutinas).
- **Notificaciones:** Web Push (en iPhone requiere la app instalada en pantalla de inicio).
- **Animación intro:** Lottie o Rive.
- **Deploy:** Vercel.
- **Nativo (después):** React Native + Expo, reutilizando lógica y base de datos.

## Convenciones
- Mobile-first, diseño a 390×844 (ver prototipo). Todo responsive.
- Cada usuario solo ve sus propios datos (RLS por `user_id` en todas las tablas).
- La UI sigue estrictamente `design-system.md` (negro + lima dosificado, Castoro/Archivo/Inter).
- Accesibilidad: `<button>`/`<a>`/`<input>`+`<label>` reales; nunca texto blanco sobre lima;
  targets ≥44px; texto de cuerpo en `#ebeef5`, nunca en gris apagado sobre negro.

## Reglas de seguridad y salud (no negociables)
- **PAR-Q+:** al perfilarse, si alguna respuesta de salud marca riesgo (corazón/presión,
  lesión, cirugía, mareos, medicación), **la IA NO autogenera**: solo se habilita el modo
  manual, con aviso de consultar a un profesional. Esta bifurcación es obligatoria.
- **Contraindicaciones:** cada ejercicio tiene etiquetas de riesgo; el perfil excluye o
  marca ejercicios ANTES de llamar a la IA.
- **Datos de salud = datos sensibles** (Ley 1581 de 2012, Colombia): consentimiento expreso,
  política de tratamiento de datos, opción de borrar cuenta y datos. Revisión legal antes
  de lanzar comercialmente.
- La app es una guía de entrenamiento, **no** un servicio médico (aviso visible).

## Pipeline de IA (generación de rutina)
1. **Filtrar:** quitar del catálogo los ejercicios contraindicados, fuera de nivel o sin equipo.
2. **Generar:** enviar a Claude el perfil resumido + metas + disponibilidad + lista de IDs
   permitidos. Devuelve el plan semanal en JSON (días, bloques, ejercicios, series, reps,
   tempo, descanso, duración).
3. **Validar:** verificar que todo ejercicio exista en la lista permitida, que la duración
   cuadre y el volumen sea razonable. Si falla, corregir o re-pedir.
4. **Entregar:** abrir en el constructor manual, editable, con una línea de por qué se armó así.
5. **Recalcular:** si el usuario cambia la duración, reajustar series y bloques.
- **Control de costos:** límite de generaciones en el plan gratis; datos mínimos por llamada;
  registrar costo por generación desde el día uno.

## Modelo de negocio
Freemium. Gratis: perfil, biblioteca, constructor manual, calendario, checklist,
recordatorios, 1 rutina IA de prueba. Premium: generación IA ilimitada, ajuste automático
por progreso, estadísticas e historial. El cobro se activa cuando haya retención (no desde
el día 1). Rango hipótesis: 4–7 USD/mes.

## Biblioteca de ejercicios
110 ejercicios ya definidos (3 pilares) en una hoja aparte, listos para cargar como datos
semilla (seed). Columnas: ID, Ejercicio, Grupo muscular, Rol en la sesión, Series mín/máx,
Reps mín/máx, Intensidad, Notas, Pilar, Subdisciplina, Tipo de medición, Equipo, Nivel,
Músculos principales, Etiquetas de riesgo, Nombre en inglés, Estado. Todos marcados
"Por validar"; la app no filtra por ese estado (decisión del producto).

## Estado del diseño
Prototipo de 14 pantallas en alta fidelidad terminado (Claude Design). Las imágenes de
estatuas son de referencia y se pueden cambiar sobre la marcha. La fuente del wordmark
(Castoro) es open-source (OFL), apta para producción.

## Preguntas abiertas (decidir en el camino)
- Validación técnica del contenido (entrenador certificado + instructor de yoga/pilates).
- Videos de ejercicios: grabación propia vs banco licenciado.
- Unidades de carga: kg, lb o ambas (el perfil debería permitir elegir).
- Primeros 30–50 usuarios de prueba.

@AGENTS.md
