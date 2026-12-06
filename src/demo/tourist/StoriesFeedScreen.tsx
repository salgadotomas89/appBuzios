// Feed vertical a pantalla completa de historias y publicaciones (FlatList paginada).
import { memo, useCallback, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  Share,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../components/Icon';
import { colors, radius } from '../../theme';
import type { DemoStore } from '../storeContract';
import type { DemoLanguage, DemoPost } from '../types';
import { copyFor, type TouristCopy } from './copy';
import { useOfferDetail } from './OfferDetailScreen';
import { demoLink, fromPrice, initials, isAvailable, money, promoInfo, realUnitsLeft, useTouristStore } from './pricing';
import { Badge, IconButton, ToneArt, palette } from './ui';

export type StoriesFeedScreenProps = {
  language?: DemoLanguage;
  /** Publicación con la que abre el feed (desde el carrusel de historias). */
  initialPostId?: string;
  kind?: 'story' | 'post';
  onClose?: () => void;
  onViewOrders?: () => void;
};

const NETWORK: Record<string, string> = { instagram: 'Instagram', tiktok: 'TikTok' };

export function StoriesFeedScreen({ language = 'pt', initialPostId, kind, onClose, onViewOrders }: StoriesFeedScreenProps) {
  const copy = copyFor(language);
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { store, revision } = useTouristStore();
  const detail = useOfferDetail();
  // Cada página mide lo que mide el contenedor (onLayout): dentro de la pestaña, DemoApp ya descontó la barra
  // superior y la inferior; a pantalla completa (Modal, con onClose) se respetan aquí las áreas seguras.
  const [height, setHeight] = useState(window.height);
  const [measured, setMeasured] = useState(false);
  const indexRef = useRef(0);
  const topInset = onClose ? insets.top : 0;
  const bottomInset = onClose ? insets.bottom : 0;

  const posts = useMemo(
    () => [...store.posts(kind ? { kind } : undefined)].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store, revision, kind],
  );
  const initialIndex = Math.max(0, posts.findIndex(p => p.id === initialPostId));
  if (!measured) indexRef.current = initialIndex;

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const h = Math.round(e.nativeEvent.layout.height);
    if (h > 0) {
      setHeight(h);
      setMeasured(true);
    }
  }, []);

  const onScrollEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (height > 0) indexRef.current = Math.round(e.nativeEvent.contentOffset.y / height);
    },
    [height],
  );

  const renderItem = useCallback(
    ({ item }: { item: DemoPost }) => (
      <FeedItem
        post={item}
        height={height}
        topInset={topInset}
        bottomInset={bottomInset}
        store={store}
        revision={revision}
        copy={copy}
        language={language}
        onOpenOffer={detail.open}
        onClose={onClose}
      />
    ),
    [height, topInset, bottomInset, store, revision, copy, language, detail.open, onClose],
  );

  return (
    <View style={styles.screen} onLayout={onLayout}>
      <FlatList
        // Si cambia la altura medida, se rehace la lista en la misma página (si no, el desplazamiento inicial queda
        // calculado con la altura anterior y las páginas se ven cortadas).
        key={`feed-${height}`}
        data={posts}
        keyExtractor={p => p.id}
        renderItem={renderItem}
        pagingEnabled
        showsVerticalScrollIndicator={false}
        snapToInterval={height}
        decelerationRate="fast"
        initialScrollIndex={Math.min(indexRef.current, Math.max(0, posts.length - 1))}
        onMomentumScrollEnd={onScrollEnd}
        getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
        initialNumToRender={2}
        maxToRenderPerBatch={2}
        windowSize={3}
        extraData={revision}
      />
      {detail.modal(language, onViewOrders)}
    </View>
  );
}

const FeedItem = memo(function FeedItemView({
  post,
  height,
  topInset,
  bottomInset,
  store,
  revision: _revision,
  copy,
  language,
  onOpenOffer,
  onClose,
}: {
  post: DemoPost;
  height: number;
  topInset: number;
  bottomInset: number;
  store: DemoStore;
  revision: number;
  copy: TouristCopy;
  language: DemoLanguage;
  onOpenOffer: (offerId: string, originPostId?: string) => void;
  onClose?: () => void;
}) {
  const establishment = store.establishment(post.establishmentId);
  const offer = post.offerId ? store.offer(post.offerId) : undefined;
  const quote = offer ? fromPrice(store, offer) : undefined;
  const liked = store.isLiked(post.id);
  const saved = offer ? store.isFavorite(offer.id) : false;
  const external = post.source === 'instagram' || post.source === 'tiktok';
  const promo = offer ? promoInfo(offer, quote, store.today(), language) : ({ state: 'none' } as const);
  const network = NETWORK[post.source];
  const available = offer ? isAvailable(offer) : false;
  const likeCount = post.likes + (liked ? 1 : 0);

  const share = () => {
    const link = demoLink('post', post.id);
    Share.share({ message: `${establishment?.name ?? ''}: ${post.caption[language]} ${link}`, url: link }).catch(() => undefined);
  };

  return (
    <View style={[styles.item, { height }]} accessibilityLabel={`${establishment?.name ?? ''}. ${post.caption[language]}`}>
      <ToneArt tone={post.image.tone} icon={post.image.icon} height="100%" rounded={0} iconSize={64} style={StyleSheet.absoluteFill} />
      <View style={styles.shadeTop} pointerEvents="none" />
      <View style={styles.shadeBottom} pointerEvents="none" />

      <View style={[styles.top, { paddingTop: topInset + 8 }]}>
        <View style={styles.estRow}>
          <View style={[styles.avatar, { borderColor: post.kind === 'story' ? palette.promo : colors.onDark }]}>
            <Text style={styles.avatarText}>{establishment ? initials(establishment.name) : '?'}</Text>
          </View>
          <View style={styles.flex}>
            <Text style={styles.estName} numberOfLines={1}>
              {establishment?.name}
            </Text>
            <Text style={styles.estMeta} numberOfLines={1}>
              {establishment?.neighborhood} · {post.kind === 'story' ? copy.stories : copy.feedTitle} · {copy.demoBanner}
            </Text>
          </View>
          {onClose ? <IconButton icon="plus" rotate="45deg" dark label={copy.close} onPress={onClose} /> : null}
        </View>
        {post.sponsored ? (
          <View style={styles.sponsored}>
            <Badge label={copy.sponsored} tone="sponsored" />
          </View>
        ) : null}
      </View>

      <View style={styles.actions}>
        <Action icon="heart" label={liked ? copy.liked : copy.like} value={String(likeCount)} active={liked} onPress={() => store.toggleLike(post.id)} />
        {offer ? <Action icon="bag" label={saved ? copy.saved : copy.save} value={saved ? copy.saved : copy.save} active={saved} onPress={() => store.toggleFavorite(offer.id)} /> : null}
        <Action icon="share" label={copy.share} value={copy.share} onPress={share} />
      </View>

      <View style={[styles.bottom, { paddingBottom: bottomInset + 18 }]}>
        <Text style={styles.caption}>{post.caption[language]}</Text>

        {external ? (
          // Ejemplo sin enlace: en la versión final abrirá la publicación oficial del establecimiento.
          <View style={styles.external} accessible accessibilityLabel={copy.externalExample(network)} testID="external-example">
            <Icon name="share" size={18} color={colors.text} />
            <View style={styles.flex}>
              <Text style={styles.externalTitle}>{network}</Text>
              <Text style={styles.externalNote}>{copy.externalExample(network)}</Text>
            </View>
          </View>
        ) : null}

        {offer ? (
          <View style={styles.offerCard}>
            <View style={styles.flex}>
              <Text style={styles.offerTitle} numberOfLines={1}>
                {offer.title[language]}
              </Text>
              <Text style={styles.offerPrice}>{quote ? `${copy.from} ${money(quote.totalCents)}` : copy.unavailable}</Text>
              <View style={styles.offerMeta}>
                {promo.state === 'applied' ? <Badge label={promo.label} /> : null}
                {promo.state === 'condition' ? <Text style={styles.condition}>{promo.label}</Text> : null}
                {(offer.minAge ?? 0) >= 18 ? <Badge label="+18" tone="adult" /> : null}
                <Text style={[styles.availability, !available && styles.unavailable]}>
                  {available
                    ? offer.priceMode === 'product'
                      ? copy.inStock(realUnitsLeft(offer))
                      : copy.spotsLeft(realUnitsLeft(offer))
                    : copy.unavailable}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={() => onOpenOffer(offer.id, post.id)}
              accessibilityRole="button"
              accessibilityLabel={`${offer.priceMode === 'product' ? copy.buy : copy.reserve}: ${offer.title[language]}`}
              style={({ pressed }) => [styles.cta, pressed && styles.pressed]}>
              <Text style={styles.ctaText}>{offer.priceMode === 'product' ? copy.buy : copy.reserve}</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </View>
  );
});

function Action({ icon, label, value, active, onPress }: { icon: IconName; label: string; value: string; active?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: Boolean(active) }}
      style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
      <View style={[styles.actionIcon, active && styles.actionIconOn]}>
        <Icon name={icon} size={24} color={active ? palette.promo : colors.onDark} />
      </View>
      <Text style={styles.actionText}>{value}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.night },
  flex: { flex: 1 },
  pressed: { opacity: 0.8 },
  item: { width: '100%', overflow: 'hidden', justifyContent: 'space-between' },
  shadeTop: { position: 'absolute', top: 0, left: 0, right: 0, height: 140, backgroundColor: 'rgba(0,0,0,0.22)' },
  shadeBottom: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 300, backgroundColor: 'rgba(0,0,0,0.35)' },
  top: { paddingHorizontal: 16 },
  estRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.35)' },
  avatarText: { color: colors.onDark, fontWeight: '800' },
  estName: { fontSize: 15, fontWeight: '800', color: colors.onDark },
  estMeta: { marginTop: 2, fontSize: 11, color: colors.sand },
  sponsored: { marginTop: 10 },
  actions: { position: 'absolute', right: 12, bottom: 250, gap: 14, alignItems: 'center' },
  action: { minWidth: 56, minHeight: 56, alignItems: 'center' },
  actionIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.35)' },
  actionIconOn: { backgroundColor: colors.onDark },
  actionText: { marginTop: 3, fontSize: 11, fontWeight: '700', color: colors.onDark },
  bottom: { paddingHorizontal: 16, paddingRight: 84, gap: 10 },
  caption: { fontSize: 16, lineHeight: 22, fontWeight: '600', color: colors.onDark },
  external: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, borderRadius: 14, backgroundColor: colors.card },
  externalTitle: { fontSize: 14, fontWeight: '800', color: colors.text },
  externalNote: { fontSize: 11, color: colors.muted },
  offerCard: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 16, backgroundColor: 'rgba(255,253,246,0.96)', marginRight: -68 },
  offerTitle: { fontSize: 14, fontWeight: '800', color: colors.text },
  offerPrice: { marginTop: 2, fontSize: 15, fontWeight: '800', color: colors.dark },
  offerMeta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  condition: { fontSize: 11, fontWeight: '700', color: colors.sea },
  availability: { fontSize: 11, fontWeight: '700', color: colors.sea },
  unavailable: { color: palette.danger },
  cta: { minHeight: 48, minWidth: 104, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: colors.accent },
  ctaText: { fontSize: 15, fontWeight: '800', color: colors.onDark },
});
