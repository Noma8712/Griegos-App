# Griegos — Modelo de datos

Entidades del MVP (Supabase / PostgreSQL). Roles y entrenador ya previstos para no rehacer
la base en v2. **RLS:** cada usuario solo accede a sus propias filas (`user_id`).

Clave del diseño: separar lo **planificado** (bloque de rutina) de lo **realizado**
(registro). Eso permite medir cumplimiento y reprogramar pendientes sin perder historia.

## Entidades

### Usuario
Cuenta, correo, rol (`alumno` | `entrenador`). → Perfil, Rutinas.

### Perfil
Datos físicos (género, edad, estatura, peso, tipo de cuerpo), nivel, metas (principal + hasta
2), disponibilidad (días/semana, min/sesión, lugar), equipo, **respuestas de salud (PAR-Q+)**,
unidades (kg/lb), consentimiento de datos. → Usuario (1:1).
- `par_q_riesgo: boolean` — si true, la IA no genera (solo manual).

### Ejercicio (catálogo / seed)
Nombre, pilar, subdisciplina, **tipo de medición** (`fuerza` | `intervalos` | `flujo`),
nivel, equipo, músculos, **etiquetas de riesgo**, nombre en inglés, estado, video/animación.
→ Bloques de rutina. (110 ejercicios ya definidos; ver biblioteca.)

### Rutina
Nombre, origen (`manual` | `ia`), duración objetivo, autor. → Usuario, Bloques.
Días de la rutina (1–7, `dias`: nombre opcional de cada uno, p. ej. «Pierna»). Cada día es una
sesión distinta; cada bloque pertenece a un día. Hoy propone el día siguiente al último entrenado.

### Bloque de rutina (PLANIFICADO)
Orden, ejercicio, sección (calentamiento/principal/vuelta a la calma) y valores planificados
según el tipo de medición. → Rutina, Ejercicio.

### Sesión programada
Fecha, hora del recordatorio, rutina asignada, estado
(`pendiente` | `completa` | `parcial` | `no_realizada`). → Usuario, Rutina.

### Registro (REALIZADO)
Valores reales por serie o bloque, marcado hecho/pendiente. → Sesión programada, Bloque.

### Mensaje motivacional
Texto o plantilla, categoría, **trigger** (`recordatorio` | `reenganche` | `racha` |
`al_abrir`), tono. Banco curado + personalización IA de partes variables. → Usuario, Sesión.

### Asignación entrenador-alumno (v2)
Qué entrenador gestiona a qué alumno. → Usuario.

## Tres tipos de medición
- **Fuerza:** series, repeticiones, carga, tempo, descanso.
- **Intervalos (HIIT):** tiempo de trabajo, tiempo de descanso, rondas. En la biblioteca se
  mapea así: Series = rondas, Reps = duración de trabajo (s), Intensidad = %FCmáx, Notas =
  protocolo de descanso (p. ej. ratio 1:2 principiante → 1:1 → 2:1 avanzado tipo Tabata).
- **Flujo (mindfulness, meditación, tai chi):** duración por postura o secuencia. Series = 1,
  Reps vacío, duración recomendada en Notas.

## Biblioteca de ejercicios (seed)
110 ejercicios en 3 pilares. Columnas de la hoja:
`ID, Ejercicio, Grupo muscular, Rol en la sesión, Series mín, Series máx, Reps mín, Reps máx,
Intensidad, Notas, Pilar, Subdisciplina, Tipo de medición, Equipo, Nivel, Músculos
principales, Etiquetas de riesgo, Nombre en inglés, Estado`.
Prefijos de ID por grupo: PIE/ESP/BIC/PEC/HOM/TRI/COR (Fuerza), HIT (HIIT),
MDF/MED/TCH (Cuerpo y mente). Todos en estado "Por validar" — requieren revisión de un
profesional certificado antes de producción.
