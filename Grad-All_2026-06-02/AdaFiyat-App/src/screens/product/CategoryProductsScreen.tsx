import React, { useState, useEffect } from 'react';
import {
    StyleSheet,
    Text,
    View,
    TouchableOpacity,
    FlatList,
    ActivityIndicator,
    SafeAreaView,
    TextInput
} from 'react-native';
import { Image } from 'expo-image';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { goBackOrHome } from '../../utils/navigation';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { Category, fetchProductsByCategory, getCategoryDisplayName } from '../../services/categoryService';
import { Product } from '../../services/productService';

type CategoryProductsRouteProp = RouteProp<{
    CategoryProducts: { category: Category };
}, 'CategoryProducts'>;

export default function CategoryProductsScreen() {
    const navigation = useNavigation();
    const route = useRoute<CategoryProductsRouteProp>();
    const { category } = route.params;
    const { colors } = useTheme();
    const { t, language } = useLanguage();

    const [products, setProducts] = useState<Product[]>([]);
    const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const loadProducts = async () => {
            setLoading(true);
            try {
                const data = await fetchProductsByCategory(category.slug);
                setProducts(data);
                setFilteredProducts(data);
            } catch (error) {
                console.error('Error loading products for category:', error);
            } finally {
                setLoading(false);
            }
        };
        loadProducts();
    }, [category.slug]);

    useEffect(() => {
        if (!searchQuery.trim()) {
            setFilteredProducts(products);
        } else {
            const query = searchQuery.toLowerCase();
            const filtered = products.filter(p =>
                p.name.toLowerCase().includes(query) ||
                (p.brand && p.brand.toLowerCase().includes(query))
            );
            setFilteredProducts(filtered);
        }
    }, [searchQuery, products]);

    const renderProductItem = ({ item }: { item: Product }) => {
        const cheapestPrice = item.cheapestPrice || item.price;
        const cheapestMarket = item.cheapestMarket || item.supermarket;

        return (
            <TouchableOpacity
                style={[styles.productCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                onPress={() => navigation.navigate('ProductDetails' as never, { product: item } as never)}
            >
                {item.imageUrl ? (
                    <View style={styles.imageContainer}>
                        <Image
                            source={item.imageUrl}
                            style={styles.productImage}
                            contentFit="contain"
                            transition={200}
                        />
                    </View>
                ) : (
                    <View style={[styles.imageContainer, { backgroundColor: colors.surfaceAlt }]}>
                        <Text style={styles.noImageIcon}>📦</Text>
                    </View>
                )}

                <View style={styles.productInfo}>
                    {item.brand && item.brand !== 'Unknown' && item.brand !== 'Bilinmeyen Marka' ? (
                        <Text style={[styles.brandText, { color: colors.primary }]}>
                            {item.brand.toUpperCase()}
                        </Text>
                    ) : null}
                    <Text style={[styles.productName, { color: colors.text }]} numberOfLines={2}>
                        {item.name}
                    </Text>
                    <View style={styles.priceRow}>
                        <Text style={[styles.priceText, { color: colors.text }]}>
                            {cheapestPrice > 0 ? `${cheapestPrice.toFixed(2)} TL` : t('noPriceLabel')}
                        </Text>
                        {cheapestMarket && cheapestPrice > 0 ? (
                            <View style={[styles.marketBadge, { backgroundColor: colors.surfaceAlt }]}>
                                <Text style={[styles.marketBadgeText, { color: colors.textSecondary }]}>
                                    {cheapestMarket}
                                </Text>
                            </View>
                        ) : null}
                    </View>
                </View>
            </TouchableOpacity>
        );
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => goBackOrHome(navigation)} style={styles.backButton}>
                    <Text style={[styles.backButtonText, { color: colors.text }]}>←</Text>
                </TouchableOpacity>
                <View style={styles.headerTitleContainer}>
                    <Text style={styles.categoryIconHeader}>{category.icon}</Text>
                    <Text style={[styles.headerTitle, { color: colors.text }]}>{getCategoryDisplayName(category, language)}</Text>
                </View>
                <View style={{ width: 40 }} />
            </View>

            {/* Local Search input */}
            <View style={styles.searchSection}>
                <View style={[styles.searchContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <TextInput
                        style={[styles.searchInput, { color: colors.text }]}
                        placeholder={t('searchInCategory')}
                        placeholderTextColor={colors.textSecondary}
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                    />
                    {searchQuery.length > 0 && (
                        <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearButton}>
                            <Text style={{ color: colors.textSecondary, fontSize: 18 }}>×</Text>
                        </TouchableOpacity>
                    )}
                </View>
            </View>

            {/* Content */}
            {loading ? (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color={colors.primary} />
                </View>
            ) : filteredProducts.length > 0 ? (
                <FlatList
                    data={filteredProducts}
                    keyExtractor={(item) => item.barcode}
                    renderItem={renderProductItem}
                    contentContainerStyle={styles.listContainer}
                    showsVerticalScrollIndicator={false}
                />
            ) : (
                <View style={styles.emptyContainer}>
                    <Text style={styles.emptyIcon}>🔍</Text>
                    <Text style={[styles.emptyText, { color: colors.text }]}>
                        {t('productNotFoundCategory')}
                    </Text>
                    <Text style={[styles.emptySubtext, { color: colors.textSecondary }]}>
                        {t('productNotFoundCategoryDesc')}
                    </Text>
                </View>
            )}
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
        paddingVertical: 12,
    },
    backButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
    },
    backButtonText: {
        fontSize: 24,
        fontWeight: 'bold',
    },
    headerTitleContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    categoryIconHeader: {
        fontSize: 22,
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        fontFamily: 'Instrument Sans',
    },
    searchSection: {
        paddingHorizontal: 16,
        paddingBottom: 10,
    },
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: 12,
        paddingHorizontal: 16,
    },
    searchInput: {
        flex: 1,
        height: 44,
        fontSize: 15,
    },
    clearButton: {
        padding: 4,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    listContainer: {
        padding: 16,
        gap: 12,
    },
    productCard: {
        flexDirection: 'row',
        borderRadius: 12,
        borderWidth: 1,
        padding: 12,
        alignItems: 'center',
        gap: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
        elevation: 1,
    },
    imageContainer: {
        width: 64,
        height: 64,
        borderRadius: 8,
        backgroundColor: 'white',
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden',
    },
    productImage: {
        width: '90%',
        height: '90%',
    },
    noImageIcon: {
        fontSize: 28,
    },
    productInfo: {
        flex: 1,
        justifyContent: 'center',
    },
    brandText: {
        fontSize: 10,
        fontWeight: '700',
        letterSpacing: 0.5,
        marginBottom: 2,
    },
    productName: {
        fontSize: 14,
        fontWeight: '600',
        lineHeight: 18,
        marginBottom: 4,
    },
    priceRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    priceText: {
        fontSize: 15,
        fontWeight: '700',
    },
    marketBadge: {
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
    },
    marketBadgeText: {
        fontSize: 10,
        fontWeight: '600',
    },
    emptyContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 32,
    },
    emptyIcon: {
        fontSize: 48,
        marginBottom: 12,
    },
    emptyText: {
        fontSize: 18,
        fontWeight: '600',
        marginBottom: 6,
    },
    emptySubtext: {
        fontSize: 13,
        textAlign: 'center',
    },
});
