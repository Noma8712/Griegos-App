# Griegos: mapa del flujo (para validar)

Cómo se mueve una persona por la app, de principio a fin. Las **decisiones** marcadas con 🔶 son
las que necesito que confirmes; cada una trae mi recomendación.

---

## Vista general

```mermaid
flowchart TD
  A([Abre la app]) --> B{¿Tiene sesión?}
  B -- No --> I[Intro] --> L[Crear cuenta / Ingresar]
  L --> P{¿Perfilado completo?}
  B -- Sí --> P
  P -- No --> PF[Perfilado: datos → PAR-Q+ → nivel y metas]
  PF --> R{¿PAR-Q+ con riesgo?}
  R -- Sí --> M[Aviso: solo modo manual<br/>consulta a un profesional]
  R -- No --> IA[Hoy: armar a mano<br/>después: rutina con IA]
  M --> C[Constructor: días y ejercicios]
  IA --> C
  C --> G[Guardar] --> SD[Elegir días de entrenamiento<br/>p. ej. L · Mi · V]
  SD --> N[¿Activar recordatorios?]
  N --> H[Hoy]
  P -- Sí --> FR{¿Frase al abrir activada?}
  FR -- Sí --> F[Frase del día] --> H
  FR -- No --> H
  H --> S[Sesión: checklist] --> T[Terminar: completa / parcial / no realizada] --> H
  H <--> CAL[Calendario]
  H <--> CR[Crear / Mi rutina]
  H <--> PE[Perfil]
```

---

## Recorrido 1: primera vez

1. **Intro** → «Comenzar».
2. **Crear cuenta** (correo y contraseña, o Google).
3. **Perfilado** en 3 pasos: datos → PAR-Q+ → nivel, metas y equipo.
4. **Bifurcación PAR-Q+** (obligatoria):
   - Con riesgo: aviso de modo manual y recomendación de consultar a un profesional → Constructor.
   - Sin riesgo: hoy → Constructor, con el mensaje «muy pronto Griegos armará tu rutina». Cuando
     conectemos la IA (último paso), aquí aparecerá la rutina generada, ya editable.
   - ✅ Corrige un error actual: sin riesgo, la pantalla quedaba sin botón para seguir.
5. **Constructor**: arma los días (Día 1, Día 2…) y sus ejercicios → Guardar.
6. 🔶 **Elegir días de entrenamiento** (nuevo): «¿Qué días entrenas?» L · M · Mi · J · V · S · D.
   Viene marcado según los días por semana que pusiste en el perfilado.
7. **Permiso de notificaciones** (priming): «No dependas de la motivación…» → Activar / Ahora no.
8. **Hoy**.

## Recorrido 2: un día normal

1. Abre la app → (si activó la **frase al abrir**: frase estoica + «Empezar sesión» / «Hoy no») → **Hoy**.
2. **Hoy** muestra:
   - Día de entrenamiento: «Te toca Día 2 · Pierna», duración y ejercicios, y **Empezar sesión**.
   - Día de descanso: «Hoy descansas. Tu próxima sesión: Día 2, el miércoles», y la opción
     «Entrenar de todos modos».
   - Ya entrenó hoy: «✓ Hoy cumpliste».
   - Racha y sesiones de la semana, y la lista de los días de la rutina.
3. **Sesión** → marcar ejercicios, reps, carga y descanso → **Terminar** → resumen → Hoy.

## Recorrido 3: se salta un día

🔶 **Qué pasa con la sesión que no hizo.** Recomiendo que **no se pierda**: el Día 2 sigue
siendo el siguiente hasta que lo haga (la rotación no avanza sola). En el calendario las sesiones
futuras se recorren.
- Al día siguiente, si tiene avisos activos: «Ayer no entrenaste. Hoy toca Día 2: 35 min».
- Tras 2 días o más sin entrenar: mensaje de re-enganche (máximo 1–2 avisos al día y nunca en
  horas de silencio).

## Recorrido 4: calendario

- Vista **mensual** y **semanal**. Días con sesión: punto lima. Hoy: resaltado en lima.
  Días hechos: ✓.
- Al tocar un día: qué día de la rutina toca y botón para entrenarlo.
- **Mover una sesión** a otra fecha («Mover al jueves»). En el celular, tocar y elegir la fecha
  es más fácil que arrastrar; propongo eso y dejar el arrastre como extra.
- Toggle **Recordatorios** y hora del aviso.

## Recorrido 5: cambiar la rutina

🔶 **Qué abre la pestaña «Crear».** Hoy abre la biblioteca de ejercicios, y eso confunde cuando
ya tienes rutina. Recomiendo:
- Sin rutina: abre la biblioteca (como ahora).
- Con rutina: abre **Mi rutina** (días y ejercicios) y desde ahí «+ Agregar ejercicios».
  La pestaña se llamaría **«Rutina»**.

## Recorrido 6: perfil

Ajustes (unidades, datos de salud, notificaciones, frase al abrir, horas de silencio),
privacidad, borrar cuenta, cerrar sesión. Ya existe; se suman los ajustes de avisos.

---

## Orden de construcción (un pull request por pieza)

1. Correcciones de flujo: pantalla sin salida tras el perfilado, días de entrenamiento y pestaña Rutina.
2. Calendario.
3. Notificaciones: permiso, ajustes de avisos, recordatorio y re-enganche.
4. Frase al abrir.
5. App instalable y sin conexión.
6. Rutina con IA (al final, como acordamos).

Al terminar el punto 5 te aviso para la **revisión completa** en el celular.
