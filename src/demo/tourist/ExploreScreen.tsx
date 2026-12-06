// Listado por categoría/subcategoría con filtros comunes (reales) y propios de la categoría (demostrativos).
import { useCallback, useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../components/Icon';
import { colors, radius } from '../../theme';
import type { DemoLanguage, DemoOffer, DemoRootCategory } from '../types';
import { CategoryPicker, ROOT_ICONS, groupCategories, type CategorySelection } from './CategoryPicker';
import { copyFor } from './copy';
import { useOfferDetail } from './OfferDetailScreen';
import { fromPrice, isAvailable, useTouristStore } from './pricing';
import { Chip, DemoRibbon, IconButton, OfferCard, SecondaryButton, ui } from './ui';

type CommonFilter = 'promo' | 'available' | 'topRated' | 'priceAsc';
const COMMON_FILTERS: CommonFilter[] = ['promo', 'available', 'topRated', 'priceAsc'];

export type ExploreScreenProps = {
  language?: DemoLanguage;
  initialRoot?: DemoRootCategory;
  initialCategoryId?: string;
  initialQuery?: string;
  onClose?: () => void;
  onViewOrders?: () => void;
};

export function ExploreScreen({ language = 'pt', initialRoot, initialCategoryId, initialQuery = '', onClose, onViewOrders }: ExploreScreenProps) {
  const copy = copyFor(language);
  const insets = useSafeAreaInsets();
  const { store, revision } = useTouristStore();
  const detail = useOfferDetail();
  const [selection, setSelection] = useState<CategorySelection>({ root: initialRoot, categoryId: initialCategoryId });
  const [query, setQuery] = useState(initialQuery);
  const [active, setActive] = useState<Set<CommonFilter>>(new Set());
  const [visualFilters, setVisualFilters] = useState<Set<string>>(new Set());
  const [pickerOpen, setPickerOpen] = useState(false);

  const categories = store.categories();
  const groups = useMemo(() => groupCategories(categories), [categories]);
  const subcategories = selection.root ? groups.find(g => g.root === selection.root)?.items ?? [] : [];
  const currentCategory = categories.find(c => c.id === selection.categoryId);

  const offers = useMemo(() => {
    let list = store.offers({ root: selection.root, categoryId: selection.categoryId, query: query.trim() || undefined });
    if (active.has('promo')) list = list.filter(o => o.promotion);
    if (active.has('available')) list = list.filter(isAvailable);
    if (active.has('topRated')) list = list.filter(o => (o.rating?.average ?? 0) >= 4.5);
    if (active.has('priceAsc')) {
      const price = new Map(list.map(o => [o.id, fromPrice(store, o)?.totalCents ?? Number.MAX_SAFE_INTEGER]));
      list = [...list].sort((a, b) => (price.get(a.id) ?? 0) - (price.get(b.id) ?? 0));
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, revision, selection, query, active]);

  const toggleCommon = (f: CommonFilter) =>
    setActive(prev => {
      const next = new Set(prev);
      if (next.has(f)) next.delete(f);
      else next.add(f);
      return next;
    });
  const toggleVisual = (key: string) =>
    setVisualFilters(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const sponsoredOfferIds = useMemo(
    () => new Set(store.posts().filter(p => p.sponsored && p.offerId).map(p => p.offerId as string)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store, revision],
  );

  const renderItem = useCallback(
    ({ item }: { item: DemoOffer }) => (
      <OfferCard
        offer={item}
        store={store}
        revision={revision}
        copy={copy}
        language={language}
        onOpen={detail.open}
        sponsored={sponsoredOfferIds.has(item.id)}
      />
    ),
    [store, revision, copy, language, detail.open, sponsoredOfferIds],
  );

  const title = currentCategory ? currentCategory.label[language] : selection.root ? copy.roots[selection.root] : copy.explore;

  const header = (
    <View>
      <View style={styles.searchRow}>
        <View style={styles.search}>
          <Icon name="search" size={18} color={colors.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={copy.search}
            placeholderTextColor={colors.muted}
            style={styles.searchInput}
            accessibilityLabel={copy.search}
            returnKeyType="search"
          />
        </View>
        <IconButton icon="compass" label={copy.categoriesTitle} onPress={() => setPickerOpen(true)} />
      </View>

      <ScrollView horizontal style={ui.hScroller} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip label={copy.allCategories} active={!selection.root} onPress={() => setSelection({})} />
        {groups.map(g => (
          <Chip
            key={g.root}
            icon={ROOT_ICONS[g.root]}
            label={copy.roots[g.root]}
            active={selection.root === g.root}
            onPress={() => setSelection({ root: g.root })}
          />
        ))}
      </ScrollView>
      {subcategories.length ? (
        <ScrollView horizontal style={ui.hScroller} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {subcategories.map(c => (
            <Chip
              key={c.id}
              icon={c.icon}
              label={c.label[language]}
              active={selection.categoryId === c.id}
              onPress={() => setSelection(s => ({ root: s.root, categoryId: s.categoryId === c.id ? undefined : c.id }))}
            />
          ))}
        </ScrollView>
      ) : null}

      <Text style={styles.filterTitle}>{copy.filters}</Text>
      <ScrollView horizontal style={ui.hScroller} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {COMMON_FILTERS.map(f => (
          <Chip key={f} label={copy.commonFilters[f]} active={active.has(f)} onPress={() => toggleCommon(f)} />
        ))}
      </ScrollView>
      {currentCategory?.filters.length ? (
        <>
          <ScrollView horizontal style={ui.hScroller} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {currentCategory.filters.map(f => (
              <Chip key={f.pt} label={f[language]} active={visualFilters.has(f.pt)} onPress={() => toggleVisual(f.pt)} />
            ))}
          </ScrollView>
          <Text style={styles.visualNote}>{copy.visualFilterNote}</Text>
        </>
      ) : null}
      <Text style={styles.count} accessibilityLiveRegion="polite">
        {copy.results(offers.length)}
      </Text>
    </View>
  );

  return (
    <View style={styles.screen}>
      {/* Como pestaña, DemoApp ya consume el área segura superior; a pantalla completa (Modal, onClose) se respeta aquí. */}
      <DemoRibbon copy={copy} style={{ paddingTop: (onClose ? insets.top : 0) + 5 }} />
      <View style={styles.topBar}>
        {onClose ? <IconButton icon="chevron" flip label={copy.back} onPress={onClose} /> : null}
        <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
          {title}
        </Text>
      </View>
      <FlatList
        data={offers}
        keyExtractor={o => o.id}
        renderItem={renderItem}
        ListHeaderComponent={header}
        ItemSeparatorComponent={Separator}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 40 }]}
        initialNumToRender={6}
        windowSize={7}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>{copy.noResults}</Text>
            <SecondaryButton
              label={copy.clearFilters}
              onPress={() => {
                setActive(new Set());
                setQuery('');
                setSelection({});
              }}
            />
          </View>
        }
      />
      <CategoryPicker
        visible={pickerOpen}
        store={store}
        revision={revision}
        copy={copy}
        language={language}
        selection={selection}
        onSelect={setSelection}
        onClose={() => setPickerOpen(false)}
      />
      {detail.modal(language, onViewOrders)}
    </View>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingTop: 10 },
  title: { flex: 1, fontSize: 28, fontFamily: 'Georgia', color: colors.text },
  list: { paddingHorizontal: 20 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  search: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.card },
  searchInput: { flex: 1, minHeight: 44, fontSize: 14, color: colors.text },
  chips: { gap: 8, paddingVertical: 6 },
  filterTitle: { marginTop: 8, fontSize: 12, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.6 },
  visualNote: { fontSize: 11, color: colors.muted, fontStyle: 'italic' },
  count: { marginTop: 10, marginBottom: 10, fontSize: 12, color: colors.muted },
  separator: { height: 14 },
  empty: { alignItems: 'center', paddingVertical: 36 },
  emptyText: { fontSize: 15, color: colors.muted, textAlign: 'center' },
});
