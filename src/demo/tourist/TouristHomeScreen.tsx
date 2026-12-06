// Inicio del turista: buscador, categorías, historias, Ofertas Flow, Agora, patrocinados y tiendas.
import { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../components/Icon';
import { colors, radius } from '../../theme';
import type { DemoLanguage, DemoOffer, DemoPost } from '../types';
import {
  CategoryPicker,
  ROOT_ICONS,
  groupCategories,
  type CategorySelection,
} from './CategoryPicker';
import { copyFor } from './copy';
import { ExploreScreen } from './ExploreScreen';
import { useOfferDetail } from './OfferDetailScreen';
import { fromPrice, initials, shortDate, useTouristStore } from './pricing';
import { StoriesFeedScreen } from './StoriesFeedScreen';
import { Chip, DemoRibbon, OfferCard, SectionHeader, palette, ui } from './ui';

export type TouristHomeScreenProps = {
  language?: DemoLanguage;
  /** Si se pasa, el idioma lo controla el contenedor; si no, la pantalla lo alterna por su cuenta. */
  onLanguageChange?: (language: DemoLanguage) => void;
  onViewOrders?: () => void;
};

type ExploreTarget = CategorySelection & { query?: string };

export function TouristHomeScreen({
  language: languageProp,
  onLanguageChange,
  onViewOrders,
}: TouristHomeScreenProps) {
  const [localLanguage, setLocalLanguage] = useState<DemoLanguage>(
    languageProp ?? 'pt',
  );
  // Con idioma fijado por el contenedor (DemoApp) se sigue la prop y se oculta el selector propio.
  const controlled = languageProp !== undefined && !onLanguageChange;
  const language = languageProp ?? localLanguage;
  const copy = copyFor(language);
  const insets = useSafeAreaInsets();
  const { store, revision } = useTouristStore();
  const detail = useOfferDetail();
  const [query, setQuery] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [explore, setExplore] = useState<ExploreTarget | null>(null);
  const [feedPostId, setFeedPostId] = useState<string | null>(null);

  const setLanguage = (next: DemoLanguage) => {
    if (onLanguageChange) onLanguageChange(next);
    else setLocalLanguage(next);
  };

  const data = useMemo(() => {
    const posts = store.posts();
    const stories = store.posts({ kind: 'story' });
    // Solo ofertas con ahorro real comprobado (precio de referencia acreditado y total menor).
    const flowOffers = store
      .offers({ onlyFlowOffers: true })
      .filter(o => (fromPrice(store, o)?.savingsCents ?? 0) > 0);
    const lastMinute = store.offers({ lastMinute: true });
    const sponsoredPosts = posts.filter(p => p.sponsored && p.offerId);
    const sponsored: DemoOffer[] = [];
    sponsoredPosts.forEach(p => {
      const offer = store.offer(p.offerId as string);
      if (offer && !sponsored.some(o => o.id === offer.id))
        sponsored.push(offer);
    });
    const shops = store.offers({ root: 'tiendas' });
    return {
      stories,
      flowOffers,
      lastMinute,
      sponsored,
      shops,
      groups: groupCategories(store.categories()),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, revision]);

  const renderCompact = useCallback(
    ({ item }: { item: DemoOffer }) => (
      <OfferCard
        offer={item}
        store={store}
        revision={revision}
        copy={copy}
        language={language}
        onOpen={detail.open}
        layout="compact"
      />
    ),
    [store, revision, copy, language, detail.open],
  );

  const renderStory = useCallback(
    ({ item }: { item: DemoPost }) => {
      const est = store.establishment(item.establishmentId);
      return (
        <Pressable
          onPress={() => setFeedPostId(item.id)}
          accessibilityRole="button"
          accessibilityLabel={`${copy.stories}: ${est?.name ?? ''}${
            item.sponsored ? `, ${copy.sponsored}` : ''
          }`}
          style={styles.story}
        >
          <View
            style={[
              styles.storyRing,
              {
                borderColor: item.sponsored ? palette.sponsored : colors.accent,
              },
            ]}
          >
            <View
              style={[styles.storyInner, { backgroundColor: item.image.tone }]}
            >
              <Text style={styles.storyInitials}>
                {est ? initials(est.name) : '•'}
              </Text>
            </View>
          </View>
          {/* Nombre completo, con «Demo»: deja claro que el negocio es ficticio. */}
          <Text style={styles.storyName} numberOfLines={2}>
            {est?.name ?? ''}
          </Text>
        </Pressable>
      );
    },
    [store, copy],
  );

  return (
    <View style={styles.screen}>
      {/* Sin insets.top: DemoApp ya consume el área segura superior con su barra. */}
      <DemoRibbon copy={copy} />
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <View style={styles.flex}>
            <Text style={styles.brand} accessibilityRole="header">
              {copy.brand}
            </Text>
            <Text style={styles.tagline}>{copy.tagline}</Text>
          </View>
          {controlled ? null : (
            <View
              style={styles.langToggle}
              accessibilityRole="radiogroup"
              accessibilityLabel={copy.language}
            >
              {(['pt', 'es'] as DemoLanguage[]).map(l => (
                <Pressable
                  key={l}
                  onPress={() => setLanguage(l)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: language === l }}
                  accessibilityLabel={l === 'pt' ? 'Português' : 'Español'}
                  style={[
                    styles.langButton,
                    language === l && styles.langButtonOn,
                  ]}
                >
                  <Text
                    style={[
                      styles.langText,
                      language === l && styles.langTextOn,
                    ]}
                  >
                    {l.toUpperCase()}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>

        <View style={styles.pad}>
          <View style={styles.search}>
            <Icon name="search" size={18} color={colors.muted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={() => setExplore({ query })}
              placeholder={copy.search}
              placeholderTextColor={colors.muted}
              returnKeyType="search"
              accessibilityLabel={copy.search}
              style={styles.searchInput}
            />
          </View>
        </View>

        <ScrollView
          horizontal

          style={ui.hScroller}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          <Chip
            icon="compass"
            label={copy.allCategories}
            onPress={() => setPickerOpen(true)}
            accessibilityLabel={`${copy.categoriesTitle} (${copy.allCategories})`}
          />
          {data.groups.map(g => (
            <Chip
              key={g.root}
              icon={ROOT_ICONS[g.root]}
              label={copy.roots[g.root]}
              onPress={() => setExplore({ root: g.root })}
            />
          ))}
        </ScrollView>

        {data.stories.length ? (
          <FlatList
            horizontal
            style={ui.hScroller}
            data={data.stories}
            keyExtractor={p => p.id}
            renderItem={renderStory}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.stories}
          />
        ) : null}

        <View style={styles.pad}>
          <SectionHeader title={copy.flowOffers} hint={copy.flowOffersHint} />
        </View>
        <FlatList
          horizontal
          style={ui.hScroller}
          data={data.flowOffers}
          keyExtractor={o => o.id}
          renderItem={renderCompact}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.hList}
          initialNumToRender={3}
        />

        {data.lastMinute.length ? (
          <View style={styles.pad}>
            <SectionHeader title={copy.now} hint={copy.nowHint} />
            <View style={styles.vList}>
              {data.lastMinute.map(o => (
                <OfferCard
                  key={o.id}
                  offer={o}
                  store={store}
                  revision={revision}
                  copy={copy}
                  language={language}
                  onOpen={detail.open}
                  layout="row"
                  footer={
                    o.promotion ? (
                      <View style={styles.clockRow}>
                        <Icon name="clock" size={13} color={colors.muted} />
                        <Text style={styles.clockText}>
                          {copy.validUntil(
                            shortDate(o.promotion.endsOn, language),
                          )}
                        </Text>
                      </View>
                    ) : null
                  }
                />
              ))}
            </View>
          </View>
        ) : null}

        {data.sponsored.length ? (
          <View style={styles.pad}>
            <SectionHeader title={copy.featured} hint={copy.sponsored} />
            <View style={styles.vList}>
              {data.sponsored.map(o => (
                <OfferCard
                  key={o.id}
                  offer={o}
                  store={store}
                  revision={revision}
                  copy={copy}
                  language={language}
                  onOpen={detail.open}
                  sponsored
                />
              ))}
            </View>
          </View>
        ) : null}

        {data.shops.length ? (
          <>
            <View style={styles.pad}>
              <SectionHeader
                title={copy.shops}
                action={copy.seeAll}
                onAction={() => setExplore({ root: 'tiendas' })}
              />
            </View>
            <FlatList
              horizontal
              style={ui.hScroller}
              data={data.shops}
              keyExtractor={o => o.id}
              renderItem={renderCompact}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.hList}
              initialNumToRender={3}
            />
          </>
        ) : null}

        <View style={styles.pad}>
          <Pressable
            onPress={() => setExplore({})}
            accessibilityRole="button"
            accessibilityLabel={copy.explore}
            style={({ pressed }) => [
              styles.exploreAll,
              pressed && styles.pressed,
            ]}
          >
            <Icon name="compass" size={20} color={colors.onDark} />
            <Text style={styles.exploreAllText}>{copy.explore}</Text>
          </Pressable>
        </View>
      </ScrollView>

      <CategoryPicker
        visible={pickerOpen}
        store={store}
        revision={revision}
        copy={copy}
        language={language}
        selection={{}}
        onSelect={sel => setExplore(sel)}
        onClose={() => setPickerOpen(false)}
      />
      <Modal
        visible={Boolean(explore)}
        animationType="slide"
        onRequestClose={() => setExplore(null)}
      >
        {explore ? (
          <ExploreScreen
            language={language}
            initialRoot={explore.root}
            initialCategoryId={explore.categoryId}
            initialQuery={explore.query}
            onClose={() => setExplore(null)}
            onViewOrders={onViewOrders}
          />
        ) : null}
      </Modal>
      <Modal
        visible={Boolean(feedPostId)}
        animationType="fade"
        onRequestClose={() => setFeedPostId(null)}
      >
        {feedPostId ? (
          <StoriesFeedScreen
            language={language}
            initialPostId={feedPostId}
            onClose={() => setFeedPostId(null)}
            onViewOrders={onViewOrders}
          />
        ) : null}
      </Modal>
      {detail.modal(language, onViewOrders)}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  pressed: { opacity: 0.8 },
  pad: { paddingHorizontal: 20 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 12,
  },
  brand: { fontSize: 30, fontFamily: 'Georgia', color: colors.dark },
  tagline: { marginTop: 2, fontSize: 12, color: colors.muted },
  langToggle: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
  },
  langButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  langButtonOn: { backgroundColor: colors.dark },
  langText: { fontSize: 12, fontWeight: '800', color: colors.muted },
  langTextOn: { color: colors.onDark },
  search: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
  },
  searchInput: { flex: 1, minHeight: 44, fontSize: 14, color: colors.text },
  chips: { gap: 8, paddingHorizontal: 20, paddingVertical: 12 },
  stories: { gap: 14, paddingHorizontal: 20, paddingVertical: 4 },
  story: { width: 72, alignItems: 'center' },
  storyRing: {
    width: 70,
    height: 70,
    borderRadius: 35,
    borderWidth: 3,
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storyInner: {
    width: '100%',
    height: '100%',
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storyInitials: { fontSize: 17, fontWeight: '800', color: colors.onDark },
  storyName: { marginTop: 5, fontSize: 11, lineHeight: 14, textAlign: 'center', color: colors.text },
  hList: { gap: 12, paddingHorizontal: 20, paddingBottom: 4 },
  vList: { gap: 12 },
  clockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  clockText: { fontSize: 11, color: colors.muted },
  exploreAll: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 28,
    borderRadius: radius.pill,
    backgroundColor: colors.dark,
  },
  exploreAllText: { fontSize: 16, fontWeight: '700', color: colors.onDark },
});
