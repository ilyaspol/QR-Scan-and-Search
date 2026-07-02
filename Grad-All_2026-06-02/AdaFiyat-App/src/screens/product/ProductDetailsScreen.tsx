import React, { useState, useEffect, useCallback } from 'react';
import {
    StyleSheet,
    Text,
    View,
    TouchableOpacity,
    SafeAreaView,
    Alert,
    ScrollView,
    ActivityIndicator
} from 'react-native';
import { Image } from 'expo-image';
import { useNavigation, useRoute, RouteProp, useFocusEffect } from '@react-navigation/native';
import { goBackOrHome } from '../../utils/navigation';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Product } from '../../services/productService';
import { addToFavorites, removeFromFavorites, isFavorite } from '../../services/favoritesService';
import { getCategoryDisplayName } from '../../services/categoryService';
import { addToCart, getCartCount } from '../../services/cartService';

type ProductDetailsRouteProp = RouteProp<{
    ProductDetails: { product: Product };
}, 'ProductDetails'>;



const MARKET_COLORS: { [key: string]: string } = {
    'Metropol': '#4A7C2E',
    'Şokmar': '#0092D0',
    'Macro': '#E8642C',
    'Dima': '#1B7A4A',
    'Erülkü': '#A02C5E',
    'Ünimar': '#E55C00'
};

const MARKET_LOGOS: { [key: string]: any } = {
    'Metropol': require('../../../assets/logos/metropol_market.png'),
    'Şokmar': require('../../../assets/logos/sokmar_market.jpg'),
    'Macro': require('../../../assets/logos/macro_market.png'),
    'Dima': require('../../../assets/logos/dima_market.png'),
    'Erülkü': require('../../../assets/logos/erulku_market.jpg'),
    'Ünimar': require('../../../assets/logos/unimar_market.jpg')
};

/**
 * Bir görsel URL'si için denenecek alternatif biçimleri üretir.
 * Yükleme başarısız olursa sırayla bu adaylar denenir; hepsi başarısızsa
 * varsayılan kutu ikonuna düşülür.
 */
function buildImageCandidates(url?: string | null): string[] {
    const u = String(url || '').trim();
    if (!u) return [];
    const list: string[] = [];
    const add = (x: string) => { if (x && !list.includes(x)) list.push(x); };

    add(u);
    // http → https (karışık içerik/engelli http kaynakları için)
    if (/^http:\/\//i.test(u)) add('https://' + u.slice(7));
    // protokolsüz ("//host/..." veya "host/...") → https ekle
    if (!/^https?:\/\//i.test(u) && !/^gs:\/\//i.test(u)) {
        add('https://' + u.replace(/^\/+/, ''));
    }
    // Firebase Storage gs://bucket/path → indirilebilir https URL
    const gs = u.match(/^gs:\/\/([^/]+)\/(.+)$/i);
    if (gs) add(`https://firebasestorage.googleapis.com/v0/b/${gs[1]}/o/${encodeURIComponent(gs[2])}?alt=media`);

    return list;
}

/**
 * Ürün görselini gösterir. URL yüklenemezse alternatif biçimleri dener,
 * hepsi başarısız olursa varsayılan kutu ikonunu gösterir. (Tasarım/stil değişmedi.)
 */
const ProductImage: React.FC<{ uri?: string | null; colors: any }> = ({ uri, colors }) => {
    const candidates = React.useMemo(() => buildImageCandidates(uri), [uri]);
    const [idx, setIdx] = useState(0);
    useEffect(() => { setIdx(0); }, [uri]);

    if (candidates.length === 0 || idx >= candidates.length) {
        return (
            <View style={[styles.imageCard, { borderColor: colors.border, backgroundColor: colors.surfaceAlt }]}>
                <Text style={styles.noImageIcon}>📦</Text>
            </View>
        );
    }

    return (
        <View style={styles.imageCard}>
            <Image
                source={candidates[idx]}
                style={styles.productImage}
                contentFit="contain"
                transition={300}
                onError={() => {
                    console.log(`[IMAGE] failed candidate[${idx}]="${candidates[idx]}" → fallback dene`);
                    setIdx((i) => i + 1);
                }}
            />
        </View>
    );
};

export default function ProductDetailsScreen() {
    const navigation = useNavigation();
    const route = useRoute<ProductDetailsRouteProp>();
    const { colors, theme } = useTheme();
    const { user, exitGuest } = useAuth();
    const { t, language } = useLanguage();
    const product = route.params?.product;
    const [isFavorited, setIsFavorited] = useState(false);
    const [loading, setLoading] = useState(false);
    const [pricesLoading, setPricesLoading] = useState(true);
    const [cartCount, setCartCount] = useState(0);
    // Görsel URL'si: başta route'tan gelen değer; eksikse Firebase'den tekrar sorgulanır.
    const [imageUri, setImageUri] = useState<string | undefined | null>(product?.imageUrl);

    useFocusEffect(useCallback(() => { getCartCount().then(setCartCount); }, []));
    const handleAddToCart = async () => {
        if (!product) return;
        if (!user) { exitGuest(); return; }   // giriş yoksa → hesap açma ekranına yönlendir
        await addToCart(product);
        setCartCount(await getCartCount());
        Alert.alert(language === 'en' ? 'Added to cart' : 'Sepete eklendi', product.name);
    };
    const [categoryInfo, setCategoryInfo] = useState<{ name: string; name_en?: string; icon: string; slug: string }>({ name: 'Genel', name_en: 'General', icon: '🛍️', slug: '' });

    useEffect(() => {
        const loadCategoryInfo = async () => {
            if (product?.category) {
                try {
                    const { fetchCategories } = require('../../services/categoryService');
                    const allCategories = await fetchCategories();
                    const matched = allCategories.find((c: any) => c.slug === product.category);
                    if (matched) {
                        setCategoryInfo({ name: matched.name, name_en: matched.name_en, icon: matched.icon, slug: matched.slug });
                    } else {
                        // Formatting raw slug as name if not found in categories metadata collection
                        const formattedName = product.category.split('-').map((word: string) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
                        setCategoryInfo({ name: formattedName, name_en: formattedName, icon: '🛍️', slug: product.category });
                    }
                } catch (error) {
                    console.error('Error loading category info:', error);
                }
            }
        };
        loadCategoryInfo();
    }, [product?.category]);

    useEffect(() => {
        const checkFavoriteStatus = async () => {
            if (user && product) {
                const favoriteStatus = await isFavorite(user.id, product.barcode);
                setIsFavorited(favoriteStatus);
            }
        };
        checkFavoriteStatus();
    }, [user, product?.barcode]);

    const handleToggleFavorite = async () => {
        if (!user || !product || loading) return;

        setLoading(true);
        try {
            if (isFavorited) {
                const success = await removeFromFavorites(user.id, product.barcode);
                if (success) {
                    setIsFavorited(false);
                    Alert.alert(
                        t('favoriteRemoved'),
                        `${product.name} ${t('favoriteRemovedMsg')}`
                    );
                } else {
                    Alert.alert(t('error'), t('favoriteRemoveError'));
                }
            } else {
                const success = await addToFavorites(user.id, product);
                if (success) {
                    setIsFavorited(true);
                    Alert.alert(
                        t('favoriteAdded'),
                        `${product.name} ${t('favoriteAddedMsg')}`
                    );
                } else {
                    Alert.alert(t('error'), t('favoriteAddError'));
                }
            }
        } catch (error: any) {
            console.error('Failed to update favorites:', error);
            Alert.alert(t('error'), error.message || t('favoriteUpdateError'));
        } finally {
            setLoading(false);
        }
    };

    // Sayfa açıldığında güncel fiyatları getir
    useEffect(() => {
        const loadPrices = async () => {
            if (product) {
                setPricesLoading(true);
                try {
                    const { fetchPricesFromFirebase } = require('../../services/priceService');
                    const firebaseData = await fetchPricesFromFirebase(product.barcode);

                    // Görsel URL kontrolü: route'tan gelmediyse veya DB'de farklıysa DB değerini kullan.
                    console.log(
                        `[IMAGE] details barcode=${product.barcode} ` +
                        `route.imageUrl=${product.imageUrl ? 'var' : 'YOK'} ` +
                        `db.imageUrl=${firebaseData.imageUrl ? firebaseData.imageUrl : 'YOK'}`
                    );
                    if (firebaseData.imageUrl && firebaseData.imageUrl !== product.imageUrl) {
                        setImageUri(firebaseData.imageUrl);
                    }

                    if (firebaseData.prices && firebaseData.prices.length > 0) {
                        // Ürün fiyatlarını güncelle
                        const updatedProduct = {
                            ...product,
                            marketPrices: firebaseData.prices,
                            cheapestPrice: firebaseData.prices[0].price,
                            cheapestMarket: firebaseData.prices[0].market,
                            category: firebaseData.category || product.category,
                            imageUrl: firebaseData.imageUrl || product.imageUrl,
                        };
                        // Sayfayı yenilemek için parametreleri güncelle
                        navigation.setParams({ product: updatedProduct } as any);
                    }
                } catch (error) {
                    console.error('Error loading prices:', error);
                } finally {
                    setPricesLoading(false);
                }
            }
        };
        loadPrices();
    }, [product?.barcode]);

    if (!product) {
        return (
            <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
                <Text style={{ color: colors.text }}>No product data</Text>
            </SafeAreaView>
        );
    }

    const detailsTitle = t('searchTitle') === 'Ürün Ara' ? 'Ürün Detayları' : 'Product Details';

    // Calculate cheapest and expensive price from marketPrices
    let cheapestPrice = product.cheapestPrice;
    let cheapestMarket = product.cheapestMarket;
    let expensivePrice = cheapestPrice;
    let saving = 0;

    const sortedPrices = product.marketPrices ? [...product.marketPrices].sort((a, b) => a.price - b.price) : [];
    if (sortedPrices.length > 0) {
        cheapestPrice = sortedPrices[0].price;
        cheapestMarket = sortedPrices[0].market;
        expensivePrice = sortedPrices[sortedPrices.length - 1].price;
        saving = expensivePrice - cheapestPrice;
    }

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => goBackOrHome(navigation)} style={styles.backButton}>
                    <Text style={[styles.backButtonText, { color: colors.text }]}>←</Text>
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.text }]}>{detailsTitle}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <TouchableOpacity onPress={() => (navigation as any).navigate('Cart')} style={styles.favoriteButton}>
                        <Text style={styles.favoriteIcon}>🛒</Text>
                        {cartCount > 0 && (
                            <View style={styles.cartBadge}><Text style={styles.cartBadgeText}>{cartCount}</Text></View>
                        )}
                    </TouchableOpacity>
                    <TouchableOpacity onPress={handleToggleFavorite} style={styles.favoriteButton} disabled={loading}>
                        <Text style={styles.favoriteIcon}>{isFavorited ? '❤️' : '🤍'}</Text>
                    </TouchableOpacity>
                </View>
            </View>

            <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
                <ProductImage uri={imageUri} colors={colors} />

                <View style={styles.infoContainer}>
                    <View style={[styles.categoryPill, { backgroundColor: colors.surfaceAlt }]}>
                        <Text style={styles.categoryIcon}>{categoryInfo.icon}</Text>
                        <Text style={[styles.categoryName, { color: colors.text }]}>
                            {getCategoryDisplayName(categoryInfo as any, language)}
                        </Text>
                    </View>

                    {product.brand && product.brand !== 'Unknown' && product.brand !== 'Bilinmeyen Marka' ? (
                        <Text style={[styles.brandText, { color: colors.primary }]}>
                            {product.brand.toUpperCase()}
                        </Text>
                    ) : null}

                    <Text style={[styles.productName, { color: colors.text }]}>{product.name}</Text>

                    <View style={styles.metaRow}>
                        {product.quantity ? (
                            <View style={[styles.metaPill, { backgroundColor: colors.surfaceAlt }]}>
                                <Text style={[styles.metaPillText, { color: colors.textSecondary }]}>⚖️ {product.quantity}</Text>
                            </View>
                        ) : null}
                        {product.barcode ? (
                            <View style={[styles.metaPill, { backgroundColor: colors.surfaceAlt }]}>
                                <Text style={[styles.metaPillText, { color: colors.textSecondary }]}>📋 {product.barcode}</Text>
                            </View>
                        ) : null}
                    </View>
                </View>

                {pricesLoading ? (
                    <View style={{ padding: 40, alignItems: 'center', justifyContent: 'center' }}>
                        <ActivityIndicator size="large" color={colors.primary} />
                        <Text style={{ color: colors.textSecondary, marginTop: 16 }}>{t('pricesLoading')}</Text>
                    </View>
                ) : (
                    <>
                        {sortedPrices.length > 0 && cheapestPrice !== undefined && (
                            <View style={[styles.priceHero, { backgroundColor: colors.surfaceAlt }]}>
                                <View style={styles.priceHeroLeft}>
                                    <Text style={[styles.bestPriceLabel, { color: colors.textSecondary }]}>{t('bestPrice')}</Text>
                                    <Text style={[styles.bestPriceValue, { color: colors.primary }]}>{cheapestPrice.toFixed(2)} TL</Text>
                                    <Text style={[styles.bestPriceMarket, { color: colors.textSecondary }]}>
                                        {cheapestMarket} {t('inMarket')}
                                    </Text>
                                </View>
                                <View style={styles.priceHeroRight}>
                                    {saving > 1 ? (
                                        <View style={[styles.savingsBadge, { backgroundColor: theme === 'dark' ? 'rgba(61, 214, 140, 0.15)' : 'rgba(27, 122, 74, 0.1)' }]}>
                                            <Text style={[styles.savingsBadgeText, { color: colors.positive }]}>
                                                💰 ₺{saving.toFixed(2)} {t('savings')}
                                            </Text>
                                        </View>
                                    ) : null}
                                </View>
                            </View>
                        )}


                        {sortedPrices.length > 0 && (
                            <TouchableOpacity style={[styles.addToCartButton, { backgroundColor: colors.primary }]} onPress={handleAddToCart} activeOpacity={0.85}>
                                <Text style={styles.addToCartText}>🛒  {language === 'en' ? 'Add to Cart' : 'Sepete Ekle'}</Text>
                            </TouchableOpacity>
                        )}

                        {sortedPrices.length > 0 ? (
                            <View style={styles.comparisonContainer}>
                                <Text style={[styles.comparisonTitle, { color: colors.text }]}>{t('priceComparison')}</Text>
                                {sortedPrices.map((marketPrice, index) => {
                                    const isCheapest = index === 0;
                                    const marketColor = MARKET_COLORS[marketPrice.market] || colors.primaryDark;
                                    const diffText = isCheapest ? t('cheapest') : `+₺${(marketPrice.price - cheapestPrice).toFixed(2)}`;

                                    return (
                                        <View key={index} style={[styles.marketRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                                            <View style={styles.marketInfo}>
                                                {MARKET_LOGOS[marketPrice.market] ? (
                                                    <View style={styles.marketLogoContainer}>
                                                        <Image
                                                            source={MARKET_LOGOS[marketPrice.market]}
                                                            style={styles.marketLogo}
                                                            contentFit="cover"
                                                            transition={200}
                                                        />
                                                    </View>
                                                ) : (
                                                    <View style={[styles.marketDot, { backgroundColor: marketColor }]} />
                                                )}
                                                <Text style={[styles.marketName, { color: colors.text }]}>
                                                    {marketPrice.market}
                                                </Text>
                                            </View>
                                            <View style={styles.marketDiffContainer}>
                                                <View style={[
                                                    styles.diffBadge, 
                                                    isCheapest ? { backgroundColor: theme === 'dark' ? 'rgba(61, 214, 140, 0.15)' : 'rgba(27, 122, 74, 0.1)' } : { backgroundColor: colors.surfaceAlt }
                                                ]}>
                                                    <Text style={[
                                                        styles.diffBadgeText, 
                                                        isCheapest ? { color: colors.positive } : { color: colors.textSecondary }
                                                    ]}>
                                                        {isCheapest ? '✓ ' : ''}{diffText}
                                                    </Text>
                                                </View>
                                            </View>
                                            <View style={styles.marketPriceContainer}>
                                                <Text style={[styles.marketPriceText, { color: colors.text }]}>
                                                    {marketPrice.price.toFixed(2)} TL
                                                </Text>
                                            </View>
                                        </View>
                                    );
                                })}
                            </View>
                        ) : (
                            <View style={[styles.noPricesCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                                <Text style={[styles.noPricesText, { color: colors.textSecondary }]}>
                                    {t('noPriceFoundProduct')}
                                </Text>
                            </View>
                        )}
                    </>
                )}

                {/* Kullanıcıdan hata bildirimi alma kısmı */}
                <View style={[styles.feedbackBox, { backgroundColor: colors.surfaceAlt }]}>
                    <Text style={[styles.feedbackText, { color: colors.textSecondary }]}>
                        {t('reportPriceErrorDesc')}
                    </Text>
                    <TouchableOpacity 
                        style={[styles.feedbackButton, { borderColor: colors.primary }]}
                        onPress={() => navigation.navigate('Report', { barcode: product.barcode })}
                    >
                        <Text style={[styles.feedbackButtonText, { color: colors.primary }]}>{t('reportPriceError')}</Text>
                    </TouchableOpacity>
                </View>

                {/* Open Food Facts'ten geliyorsa bilgi göster (Artık pek kullanılmıyor ama dursun) */}
                {product.fromOpenFoodFacts && (
                    <View style={styles.attributionContainer}>
                        <Text style={[styles.attributionText, { color: colors.textSecondary }]}>
                            Product data from Open Food Facts
                        </Text>
                    </View>
                )}
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 10,
    },
    backButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
    },
    backButtonText: {
        fontSize: 22,
        fontWeight: 'bold',
    },
    headerTitle: {
        fontSize: 17,
        fontWeight: 'bold',
        fontFamily: 'Instrument Sans',
    },
    favoriteButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
    },
    favoriteIcon: {
        fontSize: 22,
    },
    cartBadge: {
        position: 'absolute', top: 2, right: 2, minWidth: 16, height: 16, borderRadius: 8,
        backgroundColor: '#D82B6A', paddingHorizontal: 3, justifyContent: 'center', alignItems: 'center',
    },
    cartBadgeText: { color: '#fff', fontSize: 9, fontWeight: '700' },
    addToCartButton: {
        flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
        borderRadius: 12, paddingVertical: 14, marginBottom: 14,
    },
    addToCartText: { color: '#fff', fontSize: 15, fontWeight: '700' },
    scrollView: {
        flex: 1,
        paddingHorizontal: 16,
    },
    imageCard: {
        width: '100%',
        height: 170,
        borderRadius: 16,
        borderWidth: 1,
        backgroundColor: 'white',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 12,
        marginBottom: 14,
        // Shadow for premium feel
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 6,
        elevation: 2,
    },
    productImage: {
        width: '100%',
        height: '100%',
    },
    noImageIcon: {
        fontSize: 54,
    },
    infoContainer: {
        marginBottom: 12,
        alignItems: 'flex-start',
    },
    categoryPill: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 20,
        marginBottom: 6,
    },
    categoryIcon: {
        fontSize: 12,
        marginRight: 4,
    },
    categoryName: {
        fontSize: 12,
        fontWeight: '600',
    },
    brandText: {
        fontSize: 11,
        fontWeight: '700',
        letterSpacing: 1,
        marginBottom: 2,
    },
    productName: {
        fontSize: 20,
        fontWeight: 'bold',
        lineHeight: 24,
        marginBottom: 6,
    },
    metaRow: {
        flexDirection: 'row',
        gap: 8,
    },
    metaPill: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 6,
    },
    metaPillText: {
        fontSize: 12,
        fontWeight: '500',
    },
    priceHero: {
        flexDirection: 'row',
        borderRadius: 12,
        padding: 12,
        marginBottom: 12,
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    priceHeroLeft: {
        flex: 1,
    },
    bestPriceLabel: {
        fontSize: 9,
        fontWeight: '700',
        letterSpacing: 0.5,
        marginBottom: 2,
    },
    bestPriceValue: {
        fontSize: 24,
        fontWeight: 'bold',
        lineHeight: 28,
        marginBottom: 1,
    },
    bestPriceMarket: {
        fontSize: 12,
    },
    priceHeroRight: {
        alignItems: 'flex-end',
    },
    savingsBadge: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
        marginBottom: 4,
    },
    savingsBadgeText: {
        fontSize: 11,
        fontWeight: '700',
    },
    priceRangeText: {
        fontSize: 12,
    },
    comparisonContainer: {
        marginBottom: 12,
    },
    comparisonTitle: {
        fontSize: 15,
        fontWeight: '700',
        marginBottom: 10,
        fontFamily: 'Instrument Sans',
    },
    marketRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 10,
        borderRadius: 10,
        borderWidth: 1,
        marginBottom: 8,
    },
    marketInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 2,
    },
    marketLogoContainer: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: 'white',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 10,
        borderWidth: 1,
        borderColor: '#e5e5e5',
        overflow: 'hidden',
    },
    marketLogo: {
        width: '85%',
        height: '85%',
    },
    marketDot: {
        width: 10,
        height: 10,
        borderRadius: 5,
        marginRight: 10,
    },
    marketName: {
        fontSize: 15,
        fontWeight: '600',
    },
    marketDiffContainer: {
        flex: 1.5,
        alignItems: 'flex-start',
    },
    diffBadge: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
    },
    diffBadgeText: {
        fontSize: 11,
        fontWeight: '700',
    },
    marketPriceContainer: {
        flex: 1.5,
        alignItems: 'flex-end',
    },
    marketPriceText: {
        fontSize: 15,
        fontWeight: '700',
    },
    noPricesCard: {
        borderRadius: 12,
        borderWidth: 1,
        padding: 20,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 12,
    },
    noPricesText: {
        fontSize: 14,
        fontWeight: '500',
    },
    feedbackBox: {
        borderRadius: 12,
        padding: 12,
        marginBottom: 16,
        alignItems: 'center',
    },
    feedbackText: {
        fontSize: 13,
        textAlign: 'center',
        lineHeight: 18,
        marginBottom: 10,
    },
    feedbackButton: {
        borderWidth: 1,
        borderRadius: 8,
        paddingVertical: 8,
        paddingHorizontal: 16,
        width: '100%',
        alignItems: 'center',
    },
    feedbackButtonText: {
        fontSize: 14,
        fontWeight: '700',
    },
    attributionContainer: {
        alignItems: 'center',
        marginBottom: 20,
    },
    attributionText: {
        fontSize: 11,
        fontStyle: 'italic',
        opacity: 0.6,
    },
});
