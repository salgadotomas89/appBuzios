// Selector desplegable «inteligente»: raíces con sus subcategorías y el número de ofertas de cada una.
import { useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../components/Icon';
import { colors, radius } from '../../theme';
import type { DemoStore } from '../storeContract';
import type { DemoCategory, DemoLanguage, DemoRootCategory } from '../types';
import type { TouristCopy } from './copy';
import { IconButton } from './ui';

export const ROOT_ICONS: Record<DemoRootCategory, IconName> = {
  hospedaje: 'bed',
  barcos: 'boat',
  noche: 'music',
  gastronomia: 'food',
  experiencias: 'compass',
  actividades: 'wave',
  tiendas: 'bag',
  traslados: 'car',
};

export type CategorySelection = { root?: DemoRootCategory; categoryId?: string };

export function groupCategories(categories: DemoCategory[]): { root: DemoRootCategory; items: DemoCategory[] }[] {
  const order: DemoRootCategory[] = [];
  const map = new Map<DemoRootCategory, DemoCategory[]>();
  [...categories]
    .sort((a, b) => a.order - b.order)
    .forEach(c => {
      if (!map.has(c.root)) {
        map.set(c.root, []);
        order.push(c.root);
      }
      map.get(c.root)?.push(c);
    });
  return order.map(root => ({ root, items: map.get(root) ?? [] }));
}

export function CategoryPicker({
  visible,
  store,
  revision,
  copy,
  language,
  selection,
  onSelect,
  onClose,
}: {
  visible: boolean;
  store: DemoStore;
  revision: number;
  copy: TouristCopy;
  language: DemoLanguage;
  selection: CategorySelection;
  onSelect: (selection: CategorySelection) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const groups = useMemo(() => {
    const offers = store.offers();
    return groupCategories(store.categories()).map(g => ({
      ...g,
      count: offers.filter(o => g.items.some(i => i.id === o.categoryId)).length,
      counts: Object.fromEntries(g.items.map(i => [i.id, offers.filter(o => o.categoryId === i.id).length])),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, revision]);

  const pick = (next: CategorySelection) => {
    onSelect(next);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={styles.title} accessibilityRole="header">
              {copy.categoriesTitle}
            </Text>
            <IconButton icon="plus" rotate="45deg" label={copy.close} onPress={onClose} />
          </View>
          <ScrollView contentContainerStyle={styles.list}>
            <Pressable
              onPress={() => pick({})}
              accessibilityRole="button"
              accessibilityState={{ selected: !selection.root }}
              style={[styles.rootRow, !selection.root && styles.rowActive]}>
              <Icon name="compass" size={22} color={colors.sea} />
              <Text style={styles.rootLabel}>{copy.allCategories}</Text>
            </Pressable>
            {groups.map(g => (
              <View key={g.root} style={styles.group}>
                <Pressable
                  onPress={() => pick({ root: g.root })}
                  accessibilityRole="button"
                  accessibilityLabel={`${copy.allIn} ${copy.roots[g.root]}, ${copy.results(g.count)}`}
                  accessibilityState={{ selected: selection.root === g.root && !selection.categoryId }}
                  style={[styles.rootRow, selection.root === g.root && !selection.categoryId && styles.rowActive]}>
                  <View style={styles.rootIcon}>
                    <Icon name={ROOT_ICONS[g.root]} size={20} color={colors.onDark} />
                  </View>
                  <Text style={styles.rootLabel}>{copy.roots[g.root]}</Text>
                  <Text style={styles.count}>{g.count}</Text>
                </Pressable>
                <View style={styles.subs}>
                  {g.items.map(c => {
                    const active = selection.categoryId === c.id;
                    return (
                      <Pressable
                        key={c.id}
                        onPress={() => pick({ root: g.root, categoryId: c.id })}
                        accessibilityRole="button"
                        accessibilityLabel={`${c.label[language]}, ${copy.results(g.counts[c.id] ?? 0)}`}
                        accessibilityState={{ selected: active }}
                        style={[styles.sub, active && styles.subActive]}>
                        <Icon name={c.icon} size={15} color={active ? colors.onDark : colors.sea} />
                        <Text style={[styles.subText, active && styles.subTextActive]}>
                          {c.label[language]} · {g.counts[c.id] ?? 0}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(10,25,20,0.45)' },
  sheet: { maxHeight: '86%', borderTopLeftRadius: 22, borderTopRightRadius: 22, backgroundColor: colors.background },
  handle: { alignSelf: 'center', width: 42, height: 5, marginTop: 8, borderRadius: 3, backgroundColor: colors.sand },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 8 },
  title: { fontSize: 22, fontFamily: 'Georgia', color: colors.text },
  list: { paddingHorizontal: 20, paddingBottom: 12 },
  group: { marginTop: 10 },
  rootRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, borderRadius: 14, backgroundColor: colors.card },
  rowActive: { borderWidth: 2, borderColor: colors.sea },
  rootIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sea },
  rootLabel: { flex: 1, fontSize: 15, fontWeight: '700', color: colors.text },
  count: { fontSize: 12, fontWeight: '700', color: colors.muted },
  subs: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8, paddingLeft: 12 },
  sub: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: colors.iconSoft },
  subActive: { backgroundColor: colors.sea },
  subText: { fontSize: 13, fontWeight: '600', color: colors.dark },
  subTextActive: { color: colors.onDark },
});
