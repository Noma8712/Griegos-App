# Griegos — Pantallas (MVP, alumno)

14 pantallas. El prototipo de alta fidelidad está en Claude Design; esta es la
especificación funcional. Dispositivo base 390×844.

## Flujo principal
Intro → Login (rol: Alumno) → Perfilado (Datos → PAR-Q+ → Nivel y metas) →
**bifurcación PAR-Q+** → (sin riesgo: IA genera rutina · con riesgo: solo modo manual) →
Rutina editable → uso diario (Home · Calendario · Checklist · Constructor · Perfil).
El permiso de notificaciones se pide **después** de generar la primera rutina.

## 1. Intro
Splash con animación ligera (saltable, solo primera vez). Estatua a sangre + logo centrado
+ tagline. Botones: **Comenzar** (primario) y **Ya tengo cuenta**.

## 2. Login
Título "Ingresar" + "¿Cómo vas a usar Griegos?". Selector de rol: **Alumno** (activo) /
**Entrenador** (dashed, "Próximamente · v2"). Campos correo y contraseña. Botón **Entrar**.
Divisor "o". **Continuar con Google**. Pie: "¿Nuevo aquí? Crear cuenta" (una sola vez).

## 3. Perfilado — Datos (paso 1 de 3)
Barra de progreso (1/3). Campos: nombre, género (segmentado H/M/Otro), edad, tipo de cuerpo
(delgado/promedio/robusto). Botón **Siguiente**. (También: estatura y peso en backend.)

## 4. Perfilado — PAR-Q+ (paso 2 de 3) — COMPUERTA DE SEGURIDAD
Preguntas de salud (texto legible en `--text`): corazón/presión, lesión de rodilla,
cirugías recientes, mareos/equilibrio, medicación crónica (Sí/No). Aviso en lima:
"Si marcas algún «Sí», activamos solo el modo manual y te sugerimos consultar a un
profesional." **Si hay algún Sí → la IA no genera; solo modo manual.** Botón **Siguiente**.

## 5. Perfilado — Nivel y metas (paso 3 de 3)
Nivel (principiante/intermedio/avanzado, con descripción). Objetivos (chips multi: fuerza,
perder grasa, resistencia, movilidad, calma mental — 1 principal + hasta 2). Equipo
disponible (chips: peso corporal, mancuernas, gimnasio). También: días/semana y min/sesión.
Botón **Generar mi rutina**.

## 6. Rutina generada
Encabezado "Tu rutina" + badge IA. Tarjeta de **duración** con stepper (p. ej. 45 min) y
nota "la IA recalcula los bloques". Lista de días (día · pilar · duración · nº ejercicios),
con borde izquierdo lima en los días destacados. Botones: **Guardar y empezar** y
**Editar manualmente** (abre el constructor). La rutina IA siempre abre editable.

## 7. Home · Hoy
Saludo. Tarjeta de **sesión de hoy** (pilar, duración, progreso, estatua con overlay) con
botón **Empezar sesión**. Stats: racha (días seguidos) y sesiones de la semana. Lista
"Próximas". Barra de pestañas (Hoy activo).

## 8. Checklist de sesión
Encabezado: pilar, progreso (p. ej. 3/6), temporizador. Lista de ejercicios con lo
planificado: **series, reps, carga, tempo, descanso**. Estados: hecho (check lima, tachado),
activo (borde lima + chips editar reps/carga/⏱ descanso), pendiente. Al cerrar: completa /
parcial / no realizada; lo pendiente vuelve al calendario. Botón **Terminar sesión**.
Temporizador de descanso e intervalos integrado.

## 9. Calendario
Vista mensual (y semanal). Días con sesión marcados con punto lima; hoy resaltado en lima.
Toggle **Recordatorios**. Lista de la sesión de hoy. Arrastrar una sesión a otro día.
Barra de pestañas (Calendario activo).

## 10. Constructor libre
"Crear rutina". Pestañas de pilar (Fuerza / HIIT / Cuerpo y mente). Buscar/filtrar por
músculo. Lista de ejercicios con botón **+** para agregar; agregados con check lima y **−**.
Pie: "Mi rutina · N ejercicios" + **Guardar**. Bloques: calentamiento, principal, vuelta a
la calma. Reordenar, duplicar, cálculo automático de duración. Barra de pestañas (Crear).

## 11. Perfil y ajustes
Encabezado con banner (estatua) + avatar + nombre + nivel. Tarjeta de **plan** (Gratis →
**Pasar a Pro**). Ajustes: Notificaciones, Datos de salud, Unidades (kg/lb), Privacidad ·
Ley 1581. **Cerrar sesión**. Barra de pestañas (Perfil activo).

## 12. Permiso de notificaciones (priming)
Aparece **después de generar la primera rutina**, no al entrar. Estatua + titular
("No dependas de la motivación. Deja que Griegos te empuje."), 3 beneficios (aviso 1 h antes,
empujón si fallas, máx. 1–2/día). Botones: **Activar recordatorios** / **Ahora no**.
Dispara el permiso nativo de notificaciones.

## 13. Mensaje al abrir (módulo de motivación)
Estatua a sangre + overlay. "FRASE DEL DÍA", frase en Castoro + autor (banco estoico),
divisor, línea "Hoy te espera [pilar] · [min]". Botones: **Empezar sesión** / **Hoy no**.
Apagada por defecto (se activa en ajustes).

## 14. Ajustes de motivación y avisos
Tipos de mensaje (toggles): Recordatorio de sesión (on), Empújame si fallo (on), Rachas y
logros (on), Frase al abrir (**off** por defecto). Frecuencia (segmentado Mínima/Normal/Alta;
Normal = máx. 1–2/día). Horas de silencio (no molestar, p. ej. 10pm–6am).

## Módulo de motivación — lógica
Mensajes disparados por **comportamiento**, no por reloj:
- **Recordatorio de sesión** (1 h antes de lo agendado).
- **Re-enganche / anti-excusa** (tras 2+ días sin entrenar).
- **Refuerzo de racha** (al cumplir).
- **Frase al abrir** (según el pilar del día).
Motor **híbrido**: banco de frases curado por categoría (cubre la mayoría) + la IA solo
personaliza partes variables (nombre, racha, hora, pilar). Voz estoico-épica. Respeto:
máx. 1–2/día, horas de silencio, cada tipo apagable, permiso pedido tras la primera rutina.
