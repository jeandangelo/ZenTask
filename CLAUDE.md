# CLAUDE.md — ZenTask

## Qué es
App de Jean para gestionar la **toma de decisiones y el cumplimiento de
objetivos a partir de rutinas**. Es la capa de **Ejecutar** del Segundo
Cerebro (sistema personal de productividad) y, cuando se construya, también
la de **Capturar** (el Buzón). Los diseños llegan como documentos desde
chats de diseño y arquitectura aparte. Ante ambigüedad, preguntar antes
de asumir.

## Modelo conceptual VIEJO (en producción hasta el cambio de versión de la etapa 1)
- **Columnas / listas** (`columns`) = tablero horizontal paginado. Una
  columna cuyo título contiene SHOP o COMPRA es la **SHOPPING LIST**: se
  crea sola y no se puede borrar.
- **Ítems** (`items`) = tareas (`type='task'`) u **objetivos**
  (`type='goal'`). Una tarea puede vincularse a un objetivo
  (`linked_goal_id`).
- **Rutinas** = ítems con `is_template=true` y `recurrence`
  (`daily` / `weekly` / `monthly`, día en `recurrence_day`). Cada día que
  toca se genera una tarea normal a partir de la plantilla
  (`last_generated` evita duplicar en el mismo día).
- Listas virtuales (no existen en la base): **PROGRAMADAS** (tareas
  pendientes con fecha futura) y **MIS OBJETIVOS**.
- **XP y niveles** (`profiles.xp_points`, `profiles.level`): los calcula la
  función `toggle_task_status` en Supabase al tachar o destachar una tarea.
- **Eficiencia** (Perfil): solo cuentan las tareas exigibles. No cuentan
  objetivos, compras ni tareas programadas a futuro.

## Principios del Segundo Cerebro (no se negocian)
1. **Sobrevivir a una semana mala**: nada de rachas que se pierden;
   retomar cuesta cero. Los niveles solo suben, nunca castigan.
2. Registrar algo toma **menos de 10 segundos**; capturar, **menos de 5**.
3. Preferir mejorar lo que ya existe antes que programar algo nuevo
   (construir el sistema no debe volverse la procrastinación).
4. Presupuesto $0 hasta la etapa de IA, donde se revisa ese límite.

## Rediseño en curso — docs/rediseno.md manda
La especificación completa del rediseño está en **docs/rediseno.md**:
leerla entera antes de tocar código del rediseño. ZenTask deja el tablero
de columnas y pasa a: entrada única en el Home (Buzón, luego reglas, al
final IA), barra inferior de 5 pestañas, tres ejes (tipo · cuándo · área),
rutinas como entidad propia y calendario por horas.

**Etapas 1-5 publicadas (25 oct).** Jean usó las etapas 1 y 2 en el día a
día y dijo que "todo bien" (25 oct); las etapas 3 (rutinas), 4 (calendario)
y 5 (Progreso) se publicaron el mismo día y esperan su prueba en el
celular. Jean aprobó la decisión de proyectar solo rutinas de hora fija.
PENDIENTE de ejecutar por Jean: 20261025000000_contraer_modelo_viejo.sql
(quita columnas viejas de items, la tabla columns y toggle_task_status /
add_xp; probada en PGlite contra el respaldo). Después de correrla, borrar
de este archivo la sección "Modelo conceptual VIEJO". La migración contraer es OPCIONAL: la app funciona igual sin ella;
Jean la posterga (25 oct). Etapa 6 (IA): presupuesto $0 (decisión de Jean,
25 oct: ya paga su suscripción de Claude, que no cubre la API). Solo se
construye con un plan gratuito (p. ej. Gemini o Groq) y si Jean lo aprueba;
si no, queda en espera. Las reglas locales (etapa 2) siguen siendo la base.
Migraciones ejecutadas por Jean: 20261009000000, 20261009000100 (8 oct) y
20261009000200 (películas → compras, 9 oct). Las columnas viejas siguen en
la base (fase "expandir"); la migración "contraer" se muestra a Jean antes.
El calendario proyecta en días futuros solo las rutinas de hora fija (día y
semana); la vista mes no muestra rutinas (aprobado por Jean, 25 oct).
Observaciones de Jean al probar: docs/observaciones-pruebas.md. Etapa 0
cerrada el 8 oct; el arranque en frío quedó postergado por decisión de
Jean. Por etapas (sección 8): no se empieza una sin que Jean apruebe la
anterior probándola en su celular.

**Hábitos (16 dic, decisiones de Jean).** Una rutina es HÁBITO si en los
últimos 28 días se cumplió en ≥75 % de los días que tocaba (ventana móvil,
no racha; un día sin marcar = no hecho; si baja, vuelve a "en camino"). Sin
cupos ni "foco": cada persona elige por sí misma. La **Revisión nocturna**
(marcar lo de hoy y planificar mañana) es el único hábito obligatorio: la
app la crea si no existe. Lógica en `src/domain/routines.ts`. Diseño
completo (check-in diario de malos hábitos, señal/recompensa, etc.) en el
doc "ZenTask: evaluación y módulo de hábitos"; lo que necesita tablas
nuevas aún no se construye.

Reglas de trabajo del rediseño (sección 2 del documento):
- Todo SQL se muestra a Jean antes de ejecutarse; nada sin su aprobación.
- La base es compartida con ZenMoney: ninguna migración toca, renombra ni
  borra tablas `fin_`.
- Sin pérdida de datos: se migra, no se borra; respaldo antes de cada
  migración.
- Cada cambio de base queda como archivo en `supabase/migrations/`.
- Entregar archivos completos y comandos exactos para copiar y pegar.
- Móvil primero (PWA), verificado en la web.
- Dependencias nuevas solo con justificación: por qué, peso y alternativa.
- Un commit por paso.
- Si algo no está decidido en el documento, preguntar a Jean.

## Arquitectura
- **Frontend**: Expo SDK 54 / React Native 0.81 / React 19, con soporte
  web. `src/services/api.ts` es la **única** capa que habla con Supabase;
  las pantallas no hacen queries directas.
- **Lógica de dominio pura** (sin red ni UI) en `src/domain/`: tipos del
  modelo, secciones de Tareas, rutinas y fechas.
- **Interfaz del rediseño**: `src/screens/MainTabs.tsx` (5 pestañas),
  `src/state/ZenStore.tsx` (datos + acciones optimistas con Deshacer),
  `src/components/ui/` (piezas genéricas) y `src/components/items/`
  (fila, formulario y menú de ítems). Colores y fuentes SOLO desde
  `src/theme/tokens.ts`.
- **Modo demo**: `EXPO_PUBLIC_DEMO=1` (en un `.env.local`, que no se
  commitea) cambia `api` por `src/services/demoApi.ts`, con datos de
  ejemplo en memoria, para probar la interfaz sin cuenta. En la PWA queda
  apagado. Al agregar algo a `ZenApi`, implementarlo en ambos.
- **Gestos sin librerías**: `SwipeRow` usa PanResponder. En la web, React
  Native dispara el onPress de los hijos al soltar un arrastre: usar
  `wasSwiping` para ignorarlo.
- **Backend**: Supabase. Es la MISMA instancia que ZenMoney (sus tablas
  llevan el prefijo `fin_`). RLS está activo: un cliente anónimo no ve
  filas. Mostrar todo SQL a Jean ANTES de ejecutarlo.
- **Fechas**: toda fecha "del día" se calcula en hora LOCAL con date-fns
  (`format(d, 'yyyy-MM-dd')`), nunca con `toISOString()`, que da el día
  UTC y en Chile se adelanta un día pasadas las ~20:00.
- **Despliegue**: PWA en GitHub Pages (https://jeandangelo.github.io/ZenTask/)
  vía `scripts/deploy-web.ps1`. `experiments.baseUrl` es `/ZenTask`.
- `C:\Proyectos\ZenTask-backend` es un esqueleto sin uso: la app no tiene
  servidor propio.

## Comandos
```powershell
npm run web        # dev server web
npm run android    # dev en celular vía Expo Go
npm run typecheck  # tsc --noEmit — correr antes de cada commit
powershell -ExecutionPolicy Bypass -File scripts\deploy-web.ps1  # publicar PWA
```

## Estilo (reglas del ecosistema Zen)
Comentarios y UI en español. Commits chicos y descriptivos. Cambios
incrementales, no reescrituras. Explicar lo que se hace: Jean está
aprendiendo de su propio sistema. No agregar dependencias sin justificarlas.
Confirmaciones y avisos siempre por `src/services/dialogs.ts` (funciona en
web y en celular; `Alert.alert` solo no funciona en la PWA).
