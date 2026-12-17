import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { addDays } from 'date-fns';
import { colors, fonts, radius, space, type } from '../../theme/tokens';
import { useAreas, useZen } from '../../state/ZenStore';
import { Item } from '../../domain/types';
import { addDaysKey, localDayKey, shortTime } from '../../domain/dates';
import { esRevisionNocturna, routineOccursOn } from '../../domain/routines';
import { Sheet } from '../ui/Sheet';
import { PrimaryButton, webSinContorno } from '../ui/Fields';

// Revisión nocturna (primer hábito, obligatorio): en menos de un minuto,
// 1) marcar lo que se hizo hoy (lo que no se marca cuenta como no hecho),
// 2) mover a mañana las tareas que no alcanzaron, 3) anotar lo de mañana,
// y 4) "Terminar revisión" completa la rutina Revisión nocturna de hoy.
export default function RevisionNocturna({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { items, rutinas, hechasRecientes, complete, reprogramar, addItem } = useZen();
  const { byId } = useAreas();
  const [nueva, setNueva] = useState('');
  const hoy = localDayKey();
  const manana = addDaysKey(hoy, 1);

  const revision = rutinas.find(esRevisionNocturna);
  const ocurrenciaRevision = revision ? items.find(i => i.rutina_id === revision.id && i.ocurrencia_fecha === hoy) : undefined;
  const revisionHecha = !!revision && hechasRecientes.some(h => h.rutina_id === revision.id && h.ocurrencia_fecha === hoy);

  const { pendientesHoy, deManana, rutinasManana } = useMemo(() => {
    const noMarcables = new Set(rutinas.filter(r => !r.marcable).map(r => r.id));
    const esDeHoy = (i: Item) =>
      i.tipo !== 'compra' && !!i.fecha &&
      (i.fecha === hoy || (i.fecha < hoy && !i.rutina_id)) && // vencidas sí; rutinas de días pasados no
      !(i.rutina_id && (noMarcables.has(i.rutina_id) || i.rutina_id === revision?.id));
    const orden = (a: Item, b: Item) => (a.hora_inicio ?? '99').localeCompare(b.hora_inicio ?? '99');
    const d = addDays(new Date(), 1);
    return {
      pendientesHoy: items.filter(esDeHoy).sort(orden),
      deManana: items.filter(i => i.fecha === manana && !i.rutina_id).sort(orden),
      rutinasManana: rutinas.filter(r => r.marcable && !esRevisionNocturna(r) && routineOccursOn(r, d)),
    };
  }, [items, rutinas, hoy, manana, revision?.id]);

  const hechasHoy = hechasRecientes.filter(h => h.ocurrencia_fecha === hoy && h.rutina_id !== revision?.id).length;

  const agregar = async () => {
    const t = nueva.trim();
    if (!t) return;
    setNueva('');
    await addItem({ tipo: 'tarea', titulo: t, fecha: manana });
  };

  const terminar = () => {
    if (ocurrenciaRevision && !revisionHecha) complete(ocurrenciaRevision);
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Revisión nocturna">
      {/* 1 · Hoy */}
      <Text style={[type.label, styles.seccion]}>Hoy</Text>
      <Text style={styles.ayuda}>
        Marca lo que hiciste. Lo que no marques cuenta como no hecho, sin castigo.
        {hechasHoy > 0 ? ` Ya llevas ${hechasHoy} ${hechasHoy === 1 ? 'rutina hecha' : 'rutinas hechas'} hoy.` : ''}
      </Text>
      {pendientesHoy.length === 0 && <Text style={styles.vacio}>No queda nada pendiente de hoy.</Text>}
      {pendientesHoy.map(it => {
        const area = it.area_id ? byId.get(it.area_id) : undefined;
        const detalle = [it.fecha && it.fecha < hoy ? 'vencida' : null, shortTime(it.hora_inicio), area?.nombre].filter(Boolean).join(' · ');
        return (
          <View key={it.id} style={styles.fila}>
            <TouchableOpacity onPress={() => complete(it)} hitSlop={8} accessibilityLabel={`Hecho: ${it.titulo}`}>
              <MaterialCommunityIcons name="checkbox-blank-circle-outline" size={24} color={colors.metal} />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={styles.titulo} numberOfLines={2}>{it.rutina_id ? '↻ ' : ''}{it.titulo}</Text>
              {detalle ? <Text style={type.meta}>{detalle}</Text> : null}
            </View>
            {/* Las ocurrencias de rutina no se mueven: mañana tendrán la suya */}
            {!it.rutina_id && (
              <TouchableOpacity style={styles.mover} onPress={() => reprogramar(it, manana)} accessibilityLabel={`Pasar a mañana: ${it.titulo}`}>
                <Text style={styles.moverText}>Mañana</Text>
              </TouchableOpacity>
            )}
          </View>
        );
      })}

      {/* 2 · Mañana */}
      <Text style={[type.label, styles.seccion]}>Mañana</Text>
      {rutinasManana.length > 0 && (
        <Text style={styles.ayuda}>Rutinas: {rutinasManana.map(r => r.titulo).join(', ')}.</Text>
      )}
      {deManana.map(it => (
        <View key={it.id} style={styles.fila}>
          <MaterialCommunityIcons name="arrow-right" size={18} color={colors.textMuted} />
          <Text style={[styles.titulo, { flex: 1 }]} numberOfLines={2}>{it.titulo}</Text>
          {it.hora_inicio ? <Text style={type.meta}>{shortTime(it.hora_inicio)}</Text> : null}
        </View>
      ))}
      <View style={styles.inputRow}>
        <TextInput
          style={[styles.input, webSinContorno]}
          value={nueva}
          onChangeText={setNueva}
          placeholder="Agregar algo para mañana"
          placeholderTextColor={colors.textFaint}
          returnKeyType="done"
          onSubmitEditing={agregar}
          blurOnSubmit={false}
          accessibilityLabel="Agregar para mañana"
        />
        {!!nueva.trim() && (
          <TouchableOpacity style={styles.add} onPress={agregar} accessibilityLabel="Agregar">
            <MaterialCommunityIcons name="plus" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        )}
      </View>

      <View style={{ marginTop: space.lg }}>
        <PrimaryButton label={revisionHecha ? 'Listo (revisión de hoy hecha)' : 'Terminar revisión'} onPress={terminar} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  seccion: { marginTop: space.md, marginBottom: 4 },
  ayuda: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: 13, marginBottom: space.sm },
  vacio: { color: colors.textFaint, fontFamily: fonts.regular, fontSize: 14, paddingVertical: space.sm },
  fila: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  titulo: { color: colors.text, fontFamily: fonts.medium, fontSize: 15 },
  mover: { paddingHorizontal: space.md, paddingVertical: 6, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border },
  moverText: { color: colors.accentLight, fontFamily: fonts.semibold, fontSize: 12 },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.sm },
  input: {
    flex: 1, backgroundColor: colors.surface, color: colors.text, borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.border, paddingHorizontal: space.lg, paddingVertical: 10,
    fontFamily: fonts.regular, fontSize: 15,
  },
  add: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
});
