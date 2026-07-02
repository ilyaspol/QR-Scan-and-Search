import React, { useState, useCallback, useEffect } from 'react';
import {
    StyleSheet, Text, View, TouchableOpacity, SafeAreaView, ScrollView, Alert
} from 'react-native';
import { Image } from 'expo-image';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { goBackOrHome } from '../../utils/navigation';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { getCart, setQty, removeFromCart, clearCart, CartItem } from '../../services/cartService';
import { fetchPricesFromFirebase } from '../../services/priceService';

const MARKET_COLORS: { [key: string]: string } = {
    'Metropol': '#4A7C2E', 'Şokmar': '#0092D0', 'Macro': '#E8642C',
    'Dima': '#1B7A4A', 'Erülkü': '#A02C5E', 'Ünimar': '#E55C00'
};

const MARKET_LOGOS: { [key: string]: any } = {
    'Metropol': require('../../../assets/logos/metropol_market.png'),
    'Şokmar': require('../../../assets/logos/sokmar_market.jpg'),
    'Macro': require('../../../assets/logos/macro_market.png'),
    'Dima': require('../../../assets/logos/dima_market.png'),
    'Erülkü': require('../../../assets/logos/erulku_market.jpg'),
    'Ünimar': require('../../../assets/logos/unimar_market.jpg')
};

// ---------------------------------------------------------------
// Market adı standartlaştırma (case-insensitive + Türkçe→ASCII katlama).
// Web'den senkronlanan sepet öğeleri marketi küçük harfli id ile (erulku, sokmar...)
// saklarken app düzgün isimle (Erülkü, Şokmar...) saklıyor; bu ikisi AYNI markettir.
// foldKey her iki biçimi de aynı anahtara indirger; böylece market listede TEK kez,
// logolu ve düzgün isimle görünür.
const foldKey = (s: string): string =>
    String(s || '').toLowerCase().trim()
        .replace(/ş/g, 's').replace(/ı/g, 'i').replace(/ü/g, 'u')
        .replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/ğ/g, 'g')
        .replace(/[^a-z0-9]/g, '');

// Kanonik (düzgün, logolu) market adları. foldKey('Şokmar')==='sokmar' olduğundan
// bu liste hem küçük harfli id'leri hem düzgün isimleri otomatik karşılar.
const CANONICAL_MARKETS = ['Metropol', 'Şokmar', 'Dima', 'Macro', 'Erülkü', 'Ünimar'];
const MARKET_CANON: { [foldedKey: string]: string } = {};
CANONICAL_MARKETS.forEach(name => { MARKET_CANON[foldKey(name)] = name; });

const canonicalMarket = (market: string): string => MARKET_CANON[foldKey(market)] || market;

// Bir ürünün fiyat haritasını kanonik market adlarına indirger; aynı markete birden
// çok değer gelirse en düşüğünü tutar. (Depolanan sepet DEĞİŞTİRİLMEZ; yalnızca
// görüntüleme/hesaplama için türetilmiş kopya üretilir.)
const normalizePrices = (prices?: { [market: string]: number }): { [market: string]: number } => {
    const out: { [market: string]: number } = {};
    Object.entries(prices || {}).forEach(([m, p]) => {
        if (typeof p !== 'number') return;
        const c = canonicalMarket(m);
        if (out[c] === undefined || p < out[c]) out[c] = p;
    });
    return out;
};

// Market logosu (yoksa renkli yuvarlak)
const MarketLogo = ({ market }: { market: string }) =>
    MARKET_LOGOS[market] ? (
        <View style={styles.logoBox}>
            <Image source={MARKET_LOGOS[market]} style={styles.logoImg} contentFit="cover" transition={150} />
        </View>
    ) : (
        <View style={[styles.marketDot, { backgroundColor: MARKET_COLORS[market] || '#888' }]} />
    );

/**
 * Bir görsel URL'si için denenecek alternatif biçimleri üretir (ProductDetails ile aynı).
 */
function buildImageCandidates(url?: string | null): string[] {
    const u = String(url || '').trim();
    if (!u) return [];
    const list: string[] = [];
    const add = (x: string) => { if (x && !list.includes(x)) list.push(x); };

    add(u);
    if (/^http:\/\//i.test(u)) add('https://' + u.slice(7));
    if (!/^https?:\/\//i.test(u) && !/^gs:\/\//i.test(u)) add('https://' + u.replace(/^\/+/, ''));
    const gs = u.match(/^gs:\/\/([^/]+)\/(.+)$/i);
    if (gs) add(`https://firebasestorage.googleapis.com/v0/b/${gs[1]}/o/${encodeURIComponent(gs[2])}?alt=media`);

    return list;
}

/**
 * Sepet ürün görseli. Görsel yoksa/bozuksa: alternatif URL biçimlerini dener,
 * hepsi başarısızsa barkodla Firebase'den TEKRAR çeker; o da olmazsa kutu ikonunu
 * gösterir. (Tasarım/stil değişmedi — aynı itemImage stili ve 📦 fallback'i.)
 */
const CartItemImage: React.FC<{ barcode: string; image?: string }> = ({ barcode, image }) => {
    const [uri, setUri] = useState<string | undefined | null>(image);
    const [idx, setIdx] = useState(0);
    const [refetched, setRefetched] = useState(false);
    const candidates = React.useMemo(() => buildImageCandidates(uri), [uri]);

    // Sepet öğesi değişirse durumu sıfırla
    useEffect(() => { setUri(image); setIdx(0); setRefetched(false); }, [image, barcode]);

    // Barkodla Firebase'den görseli bir kez yeniden çekmeyi dener
    const tryRefetch = useCallback(async () => {
        if (refetched || !barcode) return;
        setRefetched(true);
        try {
            const data = await fetchPricesFromFirebase(barcode);
            if (data?.imageUrl) { setUri(data.imageUrl); setIdx(0); }
        } catch { /* yut: kutu ikonuna düşülür */ }
    }, [refetched, barcode]);

    // Hiç aday yoksa (görsel boş geldiyse) doğrudan Firebase'den çekmeyi dene
    useEffect(() => {
        if (candidates.length === 0 && !refetched) tryRefetch();
    }, [candidates.length, refetched, tryRefetch]);

    if (candidates.length === 0 || idx >= candidates.length) {
        return <Text style={{ fontSize: 24 }}>📦</Text>;
    }

    return (
        <Image
            source={candidates[idx]}
            style={styles.itemImage}
            contentFit="contain"
            transition={200}
            onError={() => {
                if (idx + 1 < candidates.length) {
                    setIdx(idx + 1);            // sonraki URL biçimini dene
                } else {
                    setIdx(candidates.length); // adaylar bitti → kutu ikonu
                    tryRefetch();              // ve Firebase'den tekrar çekmeyi dene
                }
            }}
        />
    );
};

interface MarketTotal { market: string; total: number; covered: number; }

export default function CartScreen() {
    const navigation = useNavigation<any>();
    const { colors, theme } = useTheme();
    const { language } = useLanguage();
    const L = (tr: string, en: string) => (language === 'en' ? en : tr);

    const [cart, setCart] = useState<CartItem[]>([]);

    const loadCart = useCallback(async () => {
        setCart(await getCart());
    }, []);

    useFocusEffect(useCallback(() => { loadCart(); }, [loadCart]));

    const changeQty = async (id: string, qty: number) => { await setQty(id, qty); loadCart(); };
    const remove = async (id: string) => { await removeFromCart(id); loadCart(); };
    const onClear = () => {
        Alert.alert(L('Sepeti temizle', 'Clear cart'), L('Sepetteki tüm ürünler silinsin mi?', 'Remove all items from cart?'), [
            { text: L('Vazgeç', 'Cancel'), style: 'cancel' },
            { text: L('Temizle', 'Clear'), style: 'destructive', onPress: async () => { await clearCart(); loadCart(); } },
        ]);
    };

    const N = cart.length;

    // Market adları kanonikleştirilmiş türetilmiş sepet (depolanan veri değişmez).
    // Tüm market gruplama/hesaplama ve gösterim bu kopya üzerinden yapılır → aynı market
    // (küçük harfli id vs düzgün isim) tek kez, logolu görünür.
    const normCart = cart.map(i => ({ ...i, prices: normalizePrices(i.prices) }));

    // Market başına toplam + kapsama
    const allMarkets = new Set<string>();
    normCart.forEach(i => Object.keys(i.prices || {}).forEach(m => allMarkets.add(m)));
    const marketTotals: MarketTotal[] = [];
    allMarkets.forEach(m => {
        let total = 0, covered = 0;
        normCart.forEach(i => {
            const p = i.prices ? i.prices[m] : undefined;
            if (typeof p === 'number') { total += p * (i.qty || 1); covered++; }
        });
        if (covered > 0) marketTotals.push({ market: m, total, covered });
    });
    const maxCoverage = marketTotals.reduce((mx, x) => Math.max(mx, x.covered), 0);
    const comparable = marketTotals.filter(x => x.covered === maxCoverage).sort((a, b) => a.total - b.total);
    const cheapest = comparable[0];
    const expensive = comparable[comparable.length - 1];
    const savings = comparable.length >= 2 ? expensive.total - cheapest.total : 0;
    const ordered = [
        ...comparable,
        ...marketTotals.filter(x => x.covered !== maxCoverage).sort((a, b) => a.total - b.total)
    ];

    // Akıllı dağıtılmış plan: her ürünü BİREYSEL en ucuz markete ata
    interface SplitGroup { market: string; items: { name: string; qty: number; price: number }[]; total: number; }
    const splitMap: { [m: string]: SplitGroup } = {};
    let splitTotal = 0;
    normCart.forEach(item => {
        const entries = Object.entries(item.prices || {}).sort((a, b) => a[1] - b[1]);
        if (!entries.length) return;
        const qty = item.qty || 1;
        const [m, price] = entries[0];
        if (!splitMap[m]) splitMap[m] = { market: m, items: [], total: 0 };
        splitMap[m].items.push({ name: item.name, qty, price });
        splitMap[m].total += price * qty;
        splitTotal += price * qty;
    });
    const splitGroups = Object.values(splitMap).sort((a, b) => b.total - a.total);
    const splitSavings = cheapest ? cheapest.total - splitTotal : 0;

    const header = (
        <View style={styles.header}>
            <TouchableOpacity onPress={() => goBackOrHome(navigation)} style={styles.backButton}>
                <Text style={[styles.backButtonText, { color: colors.text }]}>←</Text>
            </TouchableOpacity>
            <Text style={[styles.headerTitle, { color: colors.text }]}>{L('Sepetim', 'My Cart')}</Text>
            <View style={{ width: 40 }} />
        </View>
    );

    if (N === 0) {
        return (
            <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
                {header}
                <View style={styles.emptyContainer}>
                    <Text style={styles.emptyIcon}>🛒</Text>
                    <Text style={[styles.emptyTitle, { color: colors.text }]}>{L('Sepetin boş', 'Your cart is empty')}</Text>
                    <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>
                        {L('Sepetinin tamamı için en ucuz marketi görmek üzere ürün ekle.', 'Add products to see which market is cheapest for your whole basket.')}
                    </Text>
                    <TouchableOpacity style={[styles.browseBtn, { backgroundColor: colors.primary }]} onPress={() => goBackOrHome(navigation)}>
                        <Text style={styles.browseBtnText}>{L('Ürünlere göz at', 'Browse products')}</Text>
                    </TouchableOpacity>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            {header}
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: cheapest ? 110 : 40 }} showsVerticalScrollIndicator={false}>

                {/* ÜRÜNLERİM — sepette ilk görülen yer */}
                <View style={styles.itemsHead}>
                    <Text style={[styles.sectionTitle, { color: colors.text, marginBottom: 0 }]}>{L('Ürünlerim', 'My Products')}</Text>
                    <View style={[styles.countPill, { backgroundColor: colors.primary }]}>
                        <Text style={styles.countPillText}>{N}</Text>
                    </View>
                    <View style={{ flex: 1 }} />
                    <TouchableOpacity onPress={onClear} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                        <Text style={{ color: colors.negative, fontWeight: '700', fontSize: 13 }}>{L('Temizle', 'Clear')}</Text>
                    </TouchableOpacity>
                </View>

                {normCart.map(item => {
                    const entries = Object.entries(item.prices || {}).sort((a, b) => a[1] - b[1]);
                    const best = entries.length ? entries[0] : null;
                    const qty = item.qty || 1;
                    return (
                        <View key={item.id} style={[styles.itemRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                            <View style={styles.itemImageWrap}>
                                <CartItemImage barcode={item.id} image={item.image} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.itemName, { color: colors.text }]} numberOfLines={2}>{item.name}</Text>
                                {best && (
                                    <View style={[styles.bestChip, { backgroundColor: theme === 'dark' ? 'rgba(61,214,140,0.15)' : 'rgba(27,122,74,0.10)' }]}>
                                        <Text style={[styles.bestChipText, { color: colors.positive }]} numberOfLines={1}>
                                            {best[1].toFixed(2)} TL · {best[0]}
                                        </Text>
                                    </View>
                                )}
                                <View style={styles.qtyRow}>
                                    <View style={[styles.qtyStepper, { borderColor: colors.border }]}>
                                        <TouchableOpacity style={styles.qtyBtn} onPress={() => changeQty(item.id, qty - 1)}>
                                            <Text style={[styles.qtyBtnText, { color: colors.text }]}>−</Text>
                                        </TouchableOpacity>
                                        <Text style={[styles.qtyNum, { color: colors.text }]}>{qty}</Text>
                                        <TouchableOpacity style={styles.qtyBtn} onPress={() => changeQty(item.id, qty + 1)}>
                                            <Text style={[styles.qtyBtnText, { color: colors.text }]}>+</Text>
                                        </TouchableOpacity>
                                    </View>
                                    {best && (
                                        <Text style={[styles.lineTotal, { color: colors.text }]}>{(best[1] * qty).toFixed(2)} TL</Text>
                                    )}
                                </View>
                            </View>
                            <TouchableOpacity onPress={() => remove(item.id)} style={styles.removeBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                                <Text style={{ color: colors.negative, fontSize: 18 }}>×</Text>
                            </TouchableOpacity>
                        </View>
                    );
                })}

                {/* Market karşılaştırması */}
                <Text style={[styles.sectionTitle, { color: colors.text, marginTop: 22 }]}>{L('Marketlere göre toplam', 'Totals by market')}</Text>
                {ordered.map((x, idx) => {
                    const isBest = cheapest && x.market === cheapest.market;
                    const showDiff = !isBest && x.covered === maxCoverage;
                    return (
                        <View key={x.market} style={[
                            styles.compareRow,
                            { backgroundColor: colors.surface, borderColor: isBest ? colors.positive : colors.border }
                        ]}>
                            <Text style={[styles.rank, { color: isBest ? colors.positive : colors.textSecondary }]}>{idx + 1}</Text>
                            <MarketLogo market={x.market} />
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.compareMarket, { color: colors.text }]}>{x.market}</Text>
                                {x.covered < N && (
                                    <Text style={[styles.compareMeta, { color: colors.textSecondary }]}>
                                        {x.covered} / {N} {L('ürün mevcut', 'items available')}
                                    </Text>
                                )}
                            </View>
                            <View style={{ alignItems: 'flex-end' }}>
                                <Text style={[styles.compareTotal, { color: isBest ? colors.positive : colors.text }]}>{x.total.toFixed(2)} TL</Text>
                                {isBest ? (
                                    <Text style={[styles.compareDiff, { color: colors.positive }]}>✓ {L('En düşük', 'Lowest')}</Text>
                                ) : showDiff ? (
                                    <Text style={[styles.compareDiff, { color: colors.negative }]}>+{(x.total - cheapest!.total).toFixed(2)} TL</Text>
                                ) : null}
                            </View>
                        </View>
                    );
                })}

                {/* Akıllı dağıtılmış alışveriş planı */}
                {splitGroups.length >= 2 && (
                    <View style={[styles.splitCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <Text style={[styles.splitTitle, { color: colors.text }]}>🛒 {L('Akıllı alışveriş planı', 'Smart shopping plan')}</Text>
                        <Text style={[styles.splitSub, { color: colors.textSecondary }]}>{L('Her ürünü en ucuz olduğu marketten al', 'Buy each item where it is cheapest')}</Text>
                        {splitGroups.map(g => (
                            <View key={g.market} style={[styles.splitGroup, { borderColor: colors.border, backgroundColor: colors.background }]}>
                                <View style={styles.splitGroupHead}>
                                    <MarketLogo market={g.market} />
                                    <View style={{ flex: 1 }}>
                                        <Text style={[styles.splitMarket, { color: colors.text }]}>{g.market}</Text>
                                        <Text style={[styles.splitCount, { color: colors.textSecondary }]}>{g.items.length} {L('ürün', 'items')}</Text>
                                    </View>
                                    <Text style={[styles.splitGroupTotal, { color: colors.positive }]}>{g.total.toFixed(2)} TL</Text>
                                </View>
                                <View style={[styles.splitList, { borderTopColor: colors.border }]}>
                                    {g.items.map((it, idx) => (
                                        <View key={idx} style={styles.splitItem}>
                                            <Text style={[styles.splitItemName, { color: colors.textSecondary }]} numberOfLines={1}>
                                                {it.name}{it.qty > 1 ? ` ×${it.qty}` : ''}
                                            </Text>
                                            <Text style={[styles.splitItemPrice, { color: colors.text }]}>{(it.price * it.qty).toFixed(2)} TL</Text>
                                        </View>
                                    ))}
                                </View>
                            </View>
                        ))}
                        <View style={[styles.splitFoot, { borderTopColor: colors.border }]}>
                            <Text style={[styles.splitFootLabel, { color: colors.text }]}>{L('Dağıtılmış toplam', 'Split total')}</Text>
                            <Text style={[styles.splitFootVal, { color: colors.text }]}>{splitTotal.toFixed(2)} TL</Text>
                        </View>
                        {splitSavings > 0.001 ? (
                            <View style={[styles.splitSaveBadge, { backgroundColor: colors.positive }]}>
                                <Text style={styles.splitSaveText}>💸 {L('Tek markete göre', 'Save')} {splitSavings.toFixed(2)} TL {L('daha ucuz', 'more vs a single store')}</Text>
                            </View>
                        ) : (
                            <Text style={[styles.splitNote, { color: colors.textSecondary }]}>{L('En ucuz tek markete eşit', 'Same as the cheapest single store')}</Text>
                        )}
                    </View>
                )}

            </ScrollView>

            {/* Sabit alt özet — en ucuz sepet her zaman görünür (akıllı + modern) */}
            {cheapest && (
                <View style={[styles.bottomBar, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
                    <MarketLogo market={cheapest.market} />
                    <View style={{ flex: 1, marginLeft: 10 }}>
                        <Text style={[styles.bottomLabel, { color: colors.textSecondary }]}>{L('En ucuz sepet', 'Cheapest basket')} · {cheapest.market}</Text>
                        {savings > 0 ? (
                            <Text style={[styles.bottomSave, { color: colors.positive }]}>💰 {savings.toFixed(2)} TL {L('tasarruf', 'saved')}</Text>
                        ) : (
                            <Text style={[styles.bottomSave, { color: colors.textSecondary }]}>{N} {L('ürün', 'items')}</Text>
                        )}
                    </View>
                    <Text style={[styles.bottomTotal, { color: colors.positive }]}>{cheapest.total.toFixed(2)} TL</Text>
                </View>
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10 },
    backButton: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
    backButtonText: { fontSize: 22, fontWeight: 'bold' },
    headerTitle: { fontSize: 18, fontWeight: 'bold' },

    emptyContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
    emptyIcon: { fontSize: 56, marginBottom: 14 },
    emptyTitle: { fontSize: 20, fontWeight: '700', marginBottom: 6 },
    emptyDesc: { fontSize: 13, textAlign: 'center', marginBottom: 20, lineHeight: 19 },
    browseBtn: { paddingHorizontal: 24, paddingVertical: 12, borderRadius: 100 },
    browseBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },

    sectionTitle: { fontSize: 16, fontWeight: '700', marginBottom: 10, marginTop: 4 },
    compareRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 12, borderWidth: 1, marginBottom: 8 },
    rank: { width: 18, textAlign: 'center', fontWeight: '700', fontSize: 13 },
    marketDot: { width: 12, height: 12, borderRadius: 6 },
    logoBox: { width: 30, height: 30, borderRadius: 8, backgroundColor: 'white', borderWidth: 1, borderColor: '#e5e5e5', justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
    logoImg: { width: '85%', height: '85%' },
    compareMarket: { fontSize: 15, fontWeight: '600' },
    compareMeta: { fontSize: 11, marginTop: 1 },
    compareTotal: { fontSize: 16, fontWeight: '800' },
    compareDiff: { fontSize: 11, fontWeight: '600', marginTop: 1 },

    splitCard: { borderRadius: 16, borderWidth: 1, padding: 16, marginTop: 18 },
    splitTitle: { fontSize: 16, fontWeight: '800' },
    splitSub: { fontSize: 12, marginTop: 3, marginBottom: 12 },
    splitGroup: { borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 10 },
    splitGroupHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    splitMarket: { fontSize: 14, fontWeight: '700' },
    splitCount: { fontSize: 11, marginTop: 1 },
    splitGroupTotal: { fontSize: 15, fontWeight: '800' },
    splitList: { borderTopWidth: 1, marginTop: 10, paddingTop: 10, gap: 6 },
    splitItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
    splitItemName: { fontSize: 13, flex: 1 },
    splitItemPrice: { fontSize: 13, fontWeight: '600' },
    splitFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, marginTop: 4, paddingTop: 12 },
    splitFootLabel: { fontSize: 13, fontWeight: '600' },
    splitFootVal: { fontSize: 20, fontWeight: '800' },
    splitSaveBadge: { marginTop: 12, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 100, alignSelf: 'center' },
    splitSaveText: { color: '#fff', fontSize: 12, fontWeight: '700', textAlign: 'center' },
    splitNote: { marginTop: 12, fontSize: 12, textAlign: 'center' },

    itemsHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
    countPill: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 7, justifyContent: 'center', alignItems: 'center', marginLeft: 8 },
    countPillText: { color: '#fff', fontSize: 12, fontWeight: '800' },
    itemRow: {
        flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14, borderWidth: 1, marginBottom: 10,
        shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1,
    },
    itemImageWrap: { width: 56, height: 56, borderRadius: 12, backgroundColor: 'white', justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
    itemImage: { width: '90%', height: '90%' },
    itemName: { fontSize: 14, fontWeight: '600', lineHeight: 18 },
    bestChip: { alignSelf: 'flex-start', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, marginTop: 5 },
    bestChipText: { fontSize: 12, fontWeight: '700' },
    qtyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
    qtyStepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 10 },
    qtyBtn: { width: 32, height: 30, justifyContent: 'center', alignItems: 'center' },
    qtyBtnText: { fontSize: 18, fontWeight: '700' },
    qtyNum: { minWidth: 34, textAlign: 'center', fontSize: 14, fontWeight: '700' },
    lineTotal: { fontSize: 15, fontWeight: '800' },
    removeBtn: { width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center', alignSelf: 'flex-start' },

    bottomBar: {
        flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1,
        shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: -2 }, elevation: 8,
    },
    bottomLabel: { fontSize: 12, fontWeight: '600' },
    bottomSave: { fontSize: 13, fontWeight: '700', marginTop: 2 },
    bottomTotal: { fontSize: 22, fontWeight: '800' },
});
