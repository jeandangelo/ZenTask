import type { Session } from '@supabase/supabase-js';
import type { Snapshot, ZenApi } from './api';
import { addDaysKey, localDayKey } from '../domain/dates';
import { datosOcurrencia, recurrenceFrom, routineOccursOn } from '../domain/routines';
import { INICIO_PROGRESO } from '../domain/progress';
import { Area, Entrada, Item, ItemPaso, Objetivo, Perfil, Rutina, RutinaPaso } from '../domain/types';

// Implementación en memoria de ZenApi para el modo demo (EXPO_PUBLIC_DEMO=1).
// Imita las reglas de la base (borrado lógico, XP con nivel que no baja,
// una ocurrencia por rutina y día) con datos de ejemplo. Se pierde al recargar.

let seq = 0;
const uid = () => `demo-${Date.now().toString(36)}-${(seq++).toString(36)}`;
const now = () => new Date().toISOString();
const wait = () => new Promise(r => setTimeout(r, 120)); // simula la red

const today = localDayKey();

const areas: Area[] = [
  ['Universidad', '#6E8BB0'], ['Trabajo', '#C9A15A'], ['Entrenamiento', '#C97A6B'],
  ['Desarrollo', '#5FA8B8'], ['Marca', '#B8679A'], ['Personal', '#6FB59A'], ['Cine', '#9B8AC4'],
].map(([nombre, color], orden) => ({ id: uid(), nombre, color, orden, archivada_at: null }));
const area = (n: string) => areas.find(a => a.nombre === n)!.id;

const objetivos: Objetivo[] = [
  { id: uid(), titulo: 'Aprobar Cálculo II', notas: null, area_id: area('Universidad'), fecha_meta: null, completado_at: null },
  { id: uid(), titulo: 'Banca 100 kg', notas: null, area_id: area('Entrenamiento'), fecha_meta: null, completado_at: null },
];

// Las tres variantes de horario (etapa 3): sin hora con checklist,
// flexible (por planificar) y un turno fijo que solo ocupa tiempo.
const rutina = (p: Partial<Rutina> & Pick<Rutina, 'titulo'>): Rutina => ({
  id: uid(), notas: null, area_id: null, recurrencia: 'diaria', dias_semana: null, dia_mes: null,
  modo_horario: 'sin_hora', hora_inicio: null, duracion_min: null, rango_inicio: null, rango_fin: null,
  marcable: true, objetivo_id: null, pausada_at: null, created_at: '2026-09-01T12:00:00Z', ...p,
});
const rutinas: Rutina[] = [
  rutina({ titulo: 'Rutina mañana', area_id: area('Personal') }),
  rutina({ titulo: 'Entrenar', area_id: area('Entrenamiento'), objetivo_id: objetivos[1].id, modo_horario: 'flexible', rango_inicio: '18:00:00', rango_fin: '22:00:00' }),
  rutina({ titulo: 'Turno', area_id: area('Trabajo'), recurrencia: 'semanal', dias_semana: [1, 2, 3, 4, 5], modo_horario: 'fija', hora_inicio: '09:00:00', duracion_min: 480, marcable: false }),
  rutina({ titulo: 'Revisión semanal', area_id: area('Personal'), recurrencia: 'semanal', dias_semana: [0], modo_horario: 'fija', hora_inicio: '20:00:00', duracion_min: 30 }),
];

const item = (p: Partial<Item> & Pick<Item, 'titulo'>): Item & { deleted?: boolean } => ({
  id: uid(), tipo: 'tarea', notas: null, area_id: null, fecha: null, hora_inicio: null, duracion_min: null,
  objetivo_id: null, rutina_id: null, ocurrencia_fecha: null, entrada_id: null, completada_at: null, created_at: now(), ...p,
});

const items: (Item & { deleted?: boolean })[] = [
  item({ titulo: 'Entregar informe de laboratorio', fecha: addDaysKey(today, -2), area_id: area('Universidad'), objetivo_id: objetivos[0].id }),
  item({ titulo: 'Prueba de cálculo', fecha: addDaysKey(today, 3), hora_inicio: '10:00:00', area_id: area('Universidad'), objetivo_id: objetivos[0].id, notas: 'Capítulos 4 y 5' }),
  item({ titulo: 'Revisar correos', fecha: today, area_id: area('Trabajo') }),
  item({ titulo: 'Levantarme', fecha: today, hora_inicio: '06:00:00' }), // un momento (sin duración)
  item({ titulo: 'Llamar al dentista', fecha: today, hora_inicio: '16:30:00' }),
  item({ titulo: 'Clase de cálculo', tipo: 'evento', fecha: today, hora_inicio: '11:00:00', duracion_min: 90, area_id: area('Universidad') }),
  item({ titulo: 'Estudiar integrales', fecha: today, hora_inicio: '11:30:00', duracion_min: 60, area_id: area('Universidad'), objetivo_id: objetivos[0].id }),
  item({ titulo: 'Cumpleaños de mamá', tipo: 'evento', fecha: addDaysKey(today, 2), area_id: area('Personal') }),
  item({ titulo: 'Publicar post de la marca', fecha: addDaysKey(today, 12), area_id: area('Marca') }),
  item({ titulo: 'Ordenar escritorio' }),
  item({ titulo: 'Leche', tipo: 'compra', area_id: area('Personal') }),
  item({ titulo: 'Proteína', tipo: 'compra', area_id: area('Entrenamiento') }),
  item({ titulo: 'Dune: Parte Dos', area_id: area('Cine') }),
];

const entradas: Entrada[] = [
  { id: uid(), texto: 'idea: widget de captura rápida', origen: 'texto', estado: 'sin_ordenar', regla: null, created_at: now(), procesada_at: null },
];

// Checklist (etapa 3)
const pasos: RutinaPaso[] = ['Tender la cama', 'Ducha', 'Desayuno'].map((texto, orden) => ({ id: uid(), rutina_id: rutinas[0].id, texto, orden }));
const itemPasos: ItemPaso[] = [];

// Historia de ejemplo (Progreso): tareas y rutinas completadas por día,
// desde el inicio del progreso hasta ayer, con un patrón fijo (no aleatorio)
const historial: { completada_at: string; rutina_id: string | null; ocurrencia_fecha: string | null }[] = [];
for (let d = INICIO_PROGRESO, i = 0; d < today; d = addDaysKey(d, 1), i++) {
  const t = `${d}T15:00:00Z`;
  for (let k = 0; k < (i % 4) + 1; k++) historial.push({ completada_at: t, rutina_id: null, ocurrencia_fecha: null });
  // Rutina mañana ~80 %: en Rutinas aparece como Hábito; Entrenar 50 %: en camino
  if (i % 5 !== 4) historial.push({ completada_at: t, rutina_id: rutinas[0].id, ocurrencia_fecha: d });
  if (i % 2 === 0) historial.push({ completada_at: t, rutina_id: rutinas[1].id, ocurrencia_fecha: d });
}

const perfil: Perfil = { id: 'demo', username: 'Demo', avatar_url: null, xp_points: 1680, level: 17 };

const find = (id: string) => {
  const it = items.find(i => i.id === id);
  if (!it) throw new Error('Ítem no encontrado');
  return it;
};
const visible = ({ deleted, ...i }: Item & { deleted?: boolean }) => i;
const fakeSession = { user: { id: 'demo', email: 'demo@zentask' } } as unknown as Session;

export const demoApi: ZenApi = {
  auth: {
    signIn: async () => ({ error: null }),
    signUp: async () => ({ error: null }),
    signOut: async () => undefined,
    getSession: async () => fakeSession,
    onAuthStateChange: () => ({ unsubscribe: () => {} }),
  },

  loadAll: async (): Promise<Snapshot> => {
    await wait();
    const d = new Date();
    const hoy = localDayKey(d);
    for (const r of rutinas.filter(r => routineOccursOn(r, d))) {
      if (!items.some(i => i.rutina_id === r.id && i.ocurrencia_fecha === hoy)) {
        items.push(item({ ...datosOcurrencia(r), rutina_id: r.id, ocurrencia_fecha: hoy, fecha: hoy }));
      }
    }
    return {
      areas: [...areas].sort((a, b) => a.orden - b.orden),
      items: items.filter(i => !i.deleted && !i.completada_at).map(visible),
      entradas: [...entradas].sort((a, b) => b.created_at.localeCompare(a.created_at)),
      objetivos: [...objetivos],
      rutinas: [...rutinas],
      pasos: [...pasos],
      itemPasos: [...itemPasos],
      hechasRecientes: [
        ...historial.filter(h => h.rutina_id && h.ocurrencia_fecha! >= addDaysKey(hoy, -27)).map(h => ({ rutina_id: h.rutina_id!, ocurrencia_fecha: h.ocurrencia_fecha! })),
        ...items.filter(i => i.rutina_id && i.completada_at && !i.deleted).map(i => ({ rutina_id: i.rutina_id!, ocurrencia_fecha: i.ocurrencia_fecha! })),
      ],
      perfil: { ...perfil },
    };
  },

  createItem: async input => {
    await wait();
    const it = item({ titulo: input.titulo ?? '', ...input, tipo: input.tipo ?? 'tarea' });
    items.push(it);
    return visible(it);
  },
  updateItem: async (id, patch) => { await wait(); Object.assign(find(id), patch); },
  setCompleted: async (id, done) => {
    await wait();
    const it = find(id);
    if (done === !!it.completada_at) return;
    it.completada_at = done ? now() : null;
    perfil.xp_points += done ? 10 : -10;
    perfil.level = Math.max(perfil.level, Math.floor(perfil.xp_points / 100) + 1);
  },
  deleteItem: async id => { await wait(); find(id).deleted = true; },
  restoreItem: async id => { await wait(); find(id).deleted = false; },
  reprogramar: async (it, fecha) => {
    await wait();
    const t = find(it.id);
    t.fecha = fecha;
    if (!fecha) t.hora_inicio = null;
  },
  convertToRutina: async (it, recurrencia) => {
    await wait();
    const dia = it.fecha ?? localDayKey();
    const r: Rutina = {
      id: uid(), titulo: it.titulo, notas: it.notas, area_id: it.area_id, objetivo_id: it.objetivo_id,
      modo_horario: it.hora_inicio ? 'fija' : 'sin_hora', hora_inicio: it.hora_inicio, duracion_min: it.duracion_min,
      rango_inicio: null, rango_fin: null, created_at: now(), marcable: true, pausada_at: null,
      ...recurrenceFrom(recurrencia, new Date(dia + 'T12:00:00')),
    };
    rutinas.push(r);
    Object.assign(find(it.id), { rutina_id: r.id, ocurrencia_fecha: dia, fecha: dia });
    return r;
  },

  // Rutinas (etapa 3): versión simple en memoria
  createRutina: async (input, ps) => {
    await wait();
    const r: Rutina = { id: uid(), pausada_at: null, created_at: now(), ...input };
    rutinas.push(r);
    ps.filter(p => p.texto.trim()).forEach((p, orden) => pasos.push({ id: uid(), rutina_id: r.id, texto: p.texto.trim(), orden }));
  },
  updateRutina: async (r, input, ps) => {
    await wait();
    Object.assign(rutinas.find(x => x.id === r.id)!, input);
    for (let i = pasos.length - 1; i >= 0; i--) if (pasos[i].rutina_id === r.id) pasos.splice(i, 1);
    ps.filter(p => p.texto.trim()).forEach((p, orden) => pasos.push({ id: p.id ?? uid(), rutina_id: r.id, texto: p.texto.trim(), orden }));
    const hoy = localDayKey();
    for (const it of items) if (it.rutina_id === r.id && (it.ocurrencia_fecha ?? '') >= hoy && !it.completada_at) Object.assign(it, datosOcurrencia({ ...r, ...input }));
  },
  setRutinaPausada: async (id, pausada) => { await wait(); rutinas.find(x => x.id === id)!.pausada_at = pausada ? now() : null; },
  deleteRutina: async id => {
    await wait();
    rutinas.splice(rutinas.findIndex(x => x.id === id), 1);
    for (const it of items) if (it.rutina_id === id && !it.completada_at && (it.ocurrencia_fecha ?? '') >= localDayKey()) it.deleted = true;
  },
  setPaso: async (itemId, pasoId, hecho) => {
    await wait();
    const i = itemPasos.findIndex(p => p.item_id === itemId && p.paso_id === pasoId);
    if (hecho && i < 0) itemPasos.push({ item_id: itemId, paso_id: pasoId });
    if (!hecho && i >= 0) itemPasos.splice(i, 1);
  },

  createEntrada: async (texto, origen = 'texto') => {
    await wait();
    const e: Entrada = { id: uid(), texto, origen, estado: 'sin_ordenar', regla: null, created_at: now(), procesada_at: null };
    entradas.push(e);
    return e;
  },
  setEntradaEstado: async (id, estado, regla = null) => {
    await wait();
    const e = entradas.find(x => x.id === id)!;
    e.estado = estado;
    e.regla = regla;
    e.procesada_at = estado === 'sin_ordenar' ? null : now();
  },

  createArea: async a => {
    await wait();
    if (areas.some(x => !x.archivada_at && x.nombre.toLowerCase() === a.nombre.trim().toLowerCase())) {
      throw new Error('duplicate key value violates unique constraint "areas_nombre_activo_unico"');
    }
    const nueva = { id: uid(), archivada_at: null, ...a };
    areas.push(nueva);
    return nueva;
  },
  updateArea: async (id, patch) => { await wait(); Object.assign(areas.find(a => a.id === id)!, patch); },

  createObjetivo: async titulo => {
    await wait();
    const o: Objetivo = { id: uid(), titulo, notas: null, area_id: null, fecha_meta: null, completado_at: null };
    objetivos.push(o);
    return o;
  },
  updateObjetivo: async (id, patch) => { await wait(); Object.assign(objetivos.find(o => o.id === id)!, patch); },
  deleteObjetivo: async id => {
    await wait();
    objetivos.splice(objetivos.findIndex(o => o.id === id), 1);
    for (const it of items) if (it.objetivo_id === id) it.objetivo_id = null;
  },

  updatePerfil: async patch => { await wait(); Object.assign(perfil, patch); },

  // Historia inventada desde el inicio del progreso, para ver los gráficos
  loadProgreso: async () => {
    await wait();
    const hechas = items.filter(i => i.completada_at && !i.deleted);
    return {
      completadas: [...historial, ...hechas.map(i => ({ completada_at: i.completada_at!, rutina_id: i.rutina_id, ocurrencia_fecha: i.ocurrencia_fecha }))],
      vinculadas: [
        ...items.filter(i => i.objetivo_id && !i.deleted).map(i => ({ objetivo_id: i.objetivo_id!, completada_at: i.completada_at, rutina_id: i.rutina_id })),
        { objetivo_id: objetivos[0].id, completada_at: now(), rutina_id: null },
        { objetivo_id: objetivos[0].id, completada_at: now(), rutina_id: null },
      ],
      reprogramaciones: [{ item_id: 'demo-vencida', fecha_anterior: addDaysKey(today, -9) }],
    };
  },
};
