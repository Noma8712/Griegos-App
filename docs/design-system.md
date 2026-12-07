# Griegos — Sistema de diseño

Tema oscuro, energético-estoico. **Regla de oro: el lima se reserva para la acción
primaria y el estado activo.** Bordes, campos en reposo y acentos secundarios van en gris.
Un solo elemento lima por pantalla (normalmente el botón principal o la pestaña activa).

## Colores (tokens)

| Token | Hex | Uso |
|---|---|---|
| `--bg` | `#000000` | Fondo base de la app |
| `--surface` | `#292524` | Tarjetas, superficies |
| `--surface-2` | `#1a1816` | Campos de texto, elevaciones sutiles |
| `--surface-3` | `#141210` | Tarjetas internas / listas |
| `--accent` | `#ceff00` | **Lima.** Acción primaria, estado activo, highlights |
| `--text` | `#ebeef5` | Texto principal (mármol) |
| `--text-muted` | `#A8A29E` | Texto secundario |
| `--text-faint` | `#78716C` | Placeholders, hints, inactivo |
| `--border` | `#44403C` | Bordes en reposo |
| `--border-soft` | `#1f1c19` | Divisores internos de tarjetas |
| `--accent-ink` | `#3f4d00` | Texto sobre lima cuando se necesita jerarquía secundaria |

**Contraste:** texto negro sobre lima ✓ · lima sobre negro ✓ · mármol sobre negro ✓ ·
**blanco sobre lima ✗** (nunca). El texto de cuerpo y de preguntas va en `--text`, no en gris.

## Tipografía
- **Castoro** (serif, OFL/Google Fonts) — wordmark y frases épicas (p. ej. frase del día).
  Pesos 400–700. Variable: `Castoro-VariableFont_wght.ttf` + italic.
- **Archivo** (Google Fonts) — títulos de UI y botones. Pesos 700 / 800.
- **Inter** (Google Fonts) — cuerpo y etiquetas. Pesos 400 / 500 / 600.
- Nota: la fuente "Drummond" original era de prueba (trial) y se descartó por licencia.

Escala sugerida: H1 UI 26–30 (Archivo 800) · H2 20–22 (Archivo 700) · cuerpo 15–16 (Inter) ·
caption 12–13 · frase épica 34–40 (Castoro 400).

## Radios y espaciado
- Tarjetas: `12–16px`. Tarjeta grande/hero: `16–18px`.
- Botones: `12–14px`. Chips/pills: `20px`.
- Padding de pantalla: `22–28px` horizontal.
- Targets táctiles ≥ 44px.

## Componentes

**Botón primario:** fondo `--accent`, texto `#000`, Archivo 700, radio 14, padding 16.
**Botón secundario:** transparente, borde `--border`, texto `--text`, Archivo 600.
**Botón fantasma:** solo texto `--accent` o `--text-muted`.
**Botón desactivado:** fondo `--surface`, texto `--text-faint`.

**Campo de texto:** fondo `--surface-2`, borde `--border`, texto `--text`, placeholder
`--text-faint`. **Foco:** borde `--accent` (1.5px).

**Segmentado:** opción activa = fondo lima + texto negro; inactivas = fondo `--surface-2` +
borde `--border` + texto `--text-muted`.

**Chip (multi-select):** activo = borde `--accent` + texto `--accent`, fondo transparente;
inactivo = borde `--border` + texto `--text-muted`.

**Switch:** ON = pista lima, perilla negra a la derecha; OFF = pista `--border`, perilla
`--text-faint` a la izquierda.

**Barra de progreso:** pista `--surface`, relleno `--accent`.

**Tarjeta:** fondo `--surface` (o `--surface-3` para items de lista), radio 14–16.
Acento de pilar: borde izquierdo de 3px en `--accent` (día activo/destacado) o `--border`.

**Barra de pestañas (4):** Hoy · Calendario · Crear · Perfil. Íconos outline.
Activo = `--accent`; inactivo = `--text-faint`. Fondo `#000`, borde superior `--surface`.

## Imagen (estatuas)
- Mármol sobre **fondo negro**, luz lateral dramática, blanco y negro.
- **Siempre** degradado oscuro del lado donde va el texto; nunca texto claro directo sobre
  el mármol. Patrón: `linear-gradient` de `#000` (opaco donde va el texto) a transparente.
- Mapeo por pilar: **Fuerza** = guerrero/torso · **HIIT** = espartano/figura en acción ·
  **Cuerpo y mente** = figura serena/diosa.
- Las imágenes del prototipo son de referencia (reemplazables). Para producción conviene un
  set propio y consistente por pilar (vertical 9:16, mismo tratamiento de luz, figura
  desplazada dejando ~40–50% de negro para texto).

## Logo
App-icon: cuadrado redondeado negro con greca griega (meandro) en lima y una mancuerna
central en lima; wordmark "GRIEGOS" en Castoro + "App" en lima. Usar el archivo de logo
provisto; en fondo oscuro va la versión clara.
