# ZenTask

App personal para pasar de "tengo mil cosas en la cabeza" a "sé qué hago hoy".
Junta en un solo lugar tareas, rutinas, objetivos, calendario y lista de
compras, y está pensada para usarse desde el celular todos los días.

> Proyecto personal en desarrollo, hecho mientras estudio Ingeniería Civil
> Informática. Lo uso a diario, y eso guía qué se construye después.

**App web (PWA):** https://jeandangelo.github.io/ZenTask/ (requiere cuenta)

<!-- Capturas: descomentar cuando estén en docs/capturas/
## Capturas

| Home | Calendario | Rutinas |
|------|------------|---------|
| ![Home](docs/capturas/home.png) | ![Calendario](docs/capturas/calendario.png) | ![Rutinas](docs/capturas/rutinas.png) |
-->

## Por qué lo hice

Probé varias apps de tareas y siempre las abandonaba por lo mismo: castigan
la semana mala (rachas que se pierden, listas vencidas en rojo) y anotar algo
toma demasiado. ZenTask parte de tres reglas:

- **Sobrevivir a una semana mala:** sin rachas que se rompen. Retomar cuesta
  cero y los niveles solo suben.
- **Registrar algo en menos de 10 segundos**, y capturar una idea en menos de 5.
- **Mejorar lo que ya existe** antes de programar algo nuevo.

## Qué hace

- **Entrada única en el Home:** escribes lo que tengas en mente, como
  "comprar leche, pan, palta" o "dentista el 14 a las 10", y unas reglas
  locales (sin IA) lo interpretan: compras, fecha, hora y área. Lo que no
  entienden queda en un **Buzón** para ordenarlo después.
- **Rutinas** diarias, semanales o mensuales. Una rutina se vuelve **hábito**
  cuando se cumple en el 75 % de los días que tocaba en las últimas 4 semanas
  (ventana móvil, no racha).
- **Revisión nocturna:** marcar lo de hoy y planificar mañana.
- **Calendario por horas** (día, semana y mes) que proyecta las rutinas de hora fija.
- **Progreso:** experiencia y niveles que nunca bajan.
- **Lista de compras** integrada.
- **Deshacer** en todas las acciones, y la interfaz responde al instante
  aunque la red sea lenta (actualizaciones optimistas).

## Con qué está hecho

- **Expo / React Native** (React 19, TypeScript) con soporte web, publicada
  como PWA en GitHub Pages.
- **Supabase** (PostgreSQL) como backend, con Row Level Security en todas las
  tablas: cada usuario ve solo sus filas.
- **date-fns** para fechas en hora local (sin el desfase de `toISOString()`,
  que en Chile adelanta el día pasadas las ~20:00).
- Gestos de deslizar hechos a mano con `PanResponder`, sin librerías extra.

Organización del código:

```
src/
  domain/     lógica pura (rutinas, hábitos, calendario, reglas): sin red ni UI
  services/   api.ts, la ÚNICA capa que habla con Supabase (+ demoApi en memoria)
  state/      ZenStore: datos y acciones optimistas con Deshacer
  screens/    5 pestañas: Home, Tareas, Rutinas, Compras, Perfil
  components/ piezas de interfaz reutilizables
supabase/migrations/   cada cambio de base queda versionado
```

## Lo que aprendí

- Separar la lógica de dominio de la interfaz para poder razonar sobre ella
  y probarla sin levantar la app.
- Migrar una base de datos en uso sin perder datos: primero **expandir**
  (agregar lo nuevo), migrar, y recién después **contraer** (quitar lo viejo),
  con respaldo antes de cada paso.
- Rediseñar una app por etapas, publicando cada una y probándola en el
  celular antes de empezar la siguiente.
- Seguridad básica en el backend: RLS y cero secretos en el código.

## Correrlo localmente

```bash
npm install
npm run web        # servidor de desarrollo web
npm run typecheck  # revisión de tipos
```

Para probar la interfaz sin cuenta, crea un `.env.local` con
`EXPO_PUBLIC_DEMO=1`: la app usa datos de ejemplo en memoria. Para conectarla
a tu propio Supabase, copia `.env.example` a `.env` y completa la URL y la
clave anónima.
