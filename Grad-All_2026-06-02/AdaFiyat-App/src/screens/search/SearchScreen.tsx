import React, { useState, useEffect } from 'react';
import {
    StyleSheet,
    Text,
    View,
    TouchableOpacity,
    TextInput,
    ScrollView,
    ActivityIndicator,
    SafeAreaView,
    Alert,
    Keyboard
} from 'react-native';
import { Image } from 'expo-image';
import { useNavigation } from '@react-navigation/native';
import { goBackOrHome } from '../../utils/navigation';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { fetchProductByBarcode, Product } from '../../services/productService';
import { fetchPricesFromFirebase } from '../../services/priceService';
import { addToFavorites, removeFromFavorites, isFavorite } from '../../services/favoritesService';
import { Category, fetchCategories, getCategoryDisplayName } from '../../services/categoryService';

export default function SearchScreen() {
    const [searchQuery, setSearchQuery] = useState('');
    const [products, setProducts] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [searched, setSearched] = useState(false);
    const navigation = useNavigation();
    const { colors, theme } = useTheme();
    const { user } = useAuth();
    const { t, language } = useLanguage();

    const [categories, setCategories] = useState<Category[]>([]);
    const [categoriesLoading, setCategoriesLoading] = useState(true);

    useEffect(() => {
        const loadCategories = async () => {
            try {
                const data = await fetchCategories();
                setCategories(data);
            } catch (error) {
                console.error('Error loading categories in Search:', error);
            } finally {
                setCategoriesLoading(false);
            }
        };
        loadCategories();
    }, []);

    const handleSearch = async () => {
        if (!searchQuery.trim()) {
            return;
        }

        // Dismiss keyboard
        Keyboard.dismiss();

        setLoading(true);
        setSearched(true);

        try {
            const { searchProductsFromFirebase } = require('../../services/priceService');
            const results = await searchProductsFromFirebase(searchQuery.trim());
            
            setProducts(results);
        } catch (error) {
            console.error('Search error:', error);
            setProducts([]);
        } finally {
            setLoading(false);
        }
    };

    const handleClear = () => {
        setSearchQuery('');
        setProducts([]);
        setSearched(false);
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => goBackOrHome(navigation)} style={styles.backButton}>
                    <Text style={[styles.backButtonText, { color: colors.text }]}>←</Text>
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.text }]}>{t('searchTitle')}</Text>
                <View style={{ width: 40 }} />
            </View>

            {/* Search Input */}
            <View style={styles.searchSection}>
                <View style={[styles.searchContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <TextInput
                        style={[styles.searchInput, { color: colors.text }]}
                        placeholder={t('searchPlaceholder')}
                        placeholderTextColor={colors.textSecondary}
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                        keyboardType="default"
                        onSubmitEditing={handleSearch}
                        returnKeyType="search"
                    />
                    {searchQuery.length > 0 && (
                        <TouchableOpacity onPress={handleClear} style={styles.clearButton}>
                            <Text style={{ color: colors.textSecondary, fontSize: 18 }}>×</Text>
                        </TouchableOpacity>
                    )}
                </View>

                <TouchableOpacity
                    style={[styles.searchButton, { backgroundColor: colors.primary }]}
                    onPress={handleSearch}
                    disabled={loading || !searchQuery.trim()}
                >
                    {loading ? (
                        <ActivityIndicator color="white" />
                    ) : (
                        <Text style={styles.searchButtonText}>{t('searchBtn')}</Text>
                    )}
                </TouchableOpacity>
            </View>

            {/* Categories Section */}
            <View style={styles.categoriesSection}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('categories')}</Text>
                {categoriesLoading ? (
                    <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 12 }} />
                ) : (
                    <ScrollView 
                        horizontal 
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.categoriesScrollContainer}
                    >
                        {categories.map((category) => (
                            <TouchableOpacity
                                key={category.id}
                                style={styles.categoryItem}
                                onPress={() => navigation.navigate('CategoryProducts' as never, { category } as never)}
                            >
                                <View style={[styles.categoryIconContainer, { backgroundColor: colors.surfaceAlt }]}>
                                    <Text style={styles.categoryIconText}>{category.icon}</Text>
                                </View>
                                <Text style={[styles.categoryNameText, { color: colors.text }]} numberOfLines={1}>
                                    {getCategoryDisplayName(category, language)}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </ScrollView>
                )}
            </View>

            {/* Results */}
            <ScrollView style={styles.resultsContainer} showsVerticalScrollIndicator={false}>
                {loading && (
                    <View style={styles.loadingContainer}>
                        <ActivityIndicator size="large" color={colors.primary} />
                        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
                            {t('searching')}
                        </Text>
                    </View>
                )}

                {!loading && searched && products.length > 0 && (
                    <View style={styles.productsList}>
                        <Text style={[styles.resultsTitle, { color: colors.text }]}>
                            {products.length} {t('resultsFound')}
                        </Text>
                        {products.map((item, index) => (
                            <TouchableOpacity 
                                key={index} 
                                style={[styles.productCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                                onPress={() => {
                                    (navigation as any).navigate('ProductDetails', { product: item });
                                }}
                            >
                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                    {item.imageUrl ? (
                                        <Image
                                            source={item.imageUrl}
                                            style={{ width: 60, height: 60, borderRadius: 8, marginRight: 12 }}
                                            contentFit="contain"
                                            transition={200}
                                        />
                                    ) : (
                                        <View style={{ width: 60, height: 60, borderRadius: 8, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                                            <Text style={{ fontSize: 24 }}>📦</Text>
                                        </View>
                                    )}
                                    <View style={{ flex: 1 }}>
                                        <Text style={[styles.productNameList, { color: colors.text }]} numberOfLines={2}>
                                            {item.name}
                                        </Text>
                                        {item.cheapestPrice > 0 ? (
                                            <Text style={{ color: colors.primary, fontWeight: 'bold' }}>
                                                {item.cheapestPrice.toFixed(2)} TL <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: 'normal' }}>({item.cheapestMarket})</Text>
                                            </Text>
                                        ) : (
                                            <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{t('noPriceList')}</Text>
                                        )}
                                    </View>
                                    <Text style={{ color: colors.textSecondary, fontSize: 20 }}>›</Text>
                                </View>
                            </TouchableOpacity>
                        ))}
                    </View>
                )}

                {!loading && searched && products.length === 0 && (
                    <View style={styles.noResultsContainer}>
                        <Text style={styles.noResultsIcon}>🔍</Text>
                        <Text style={[styles.noResultsText, { color: colors.text }]}>
                            {t('noProductFound')}
                        </Text>
                        <Text style={[styles.noResultsSubtext, { color: colors.textSecondary }]}>
                            {t('tryDifferentSearch')}
                        </Text>
                    </View>
                )}

                {!loading && !searched && (
                    <View style={styles.emptyContainer}>
                        <Text style={styles.emptyIcon}>🔎</Text>
                        <Text style={[styles.emptyText, { color: colors.text }]}>
                            {t('searchProducts')}
                        </Text>
                        <Text style={[styles.emptySubtext, { color: colors.textSecondary }]}>
                            {t('enterBarcodeToGetStarted')}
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
        padding: 16,
        paddingTop: 8,
    },
    backButton: {
        padding: 8,
        width: 40,
    },
    backButtonText: {
        fontSize: 24,
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: 'bold',
    },
    searchSection: {
        paddingHorizontal: 16,
        paddingBottom: 16,
    },
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: 12,
        paddingHorizontal: 16,
        marginBottom: 12,
    },
    searchInput: {
        flex: 1,
        height: 50,
        fontSize: 16,
    },
    clearButton: {
        padding: 4,
    },
    searchButton: {
        height: 50,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
    },
    searchButtonText: {
        color: 'white',
        fontSize: 16,
        fontWeight: '600',
    },
    resultsContainer: {
        flex: 1,
        paddingHorizontal: 16,
    },
    productsList: {
        paddingTop: 8,
        paddingBottom: 20,
    },
    resultsTitle: {
        fontSize: 14,
        fontWeight: 'bold',
        marginBottom: 12,
        opacity: 0.8,
    },
    productNameList: {
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 4,
    },
    loadingContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 60,
    },
    loadingText: {
        marginTop: 16,
        fontSize: 14,
    },
    productCard: {
        borderRadius: 16,
        borderWidth: 1,
        padding: 16,
        marginBottom: 16,
    },
    imageContainer: {
        alignItems: 'center',
        marginBottom: 20,
        backgroundColor: 'white',
        borderRadius: 12,
        padding: 16,
    },
    productImage: {
        width: 200,
        height: 200,
    },
    productName: {
        fontSize: 24,
        fontWeight: 'bold',
        marginBottom: 8,
        textAlign: 'center',
    },
    noImageContainer: {
        justifyContent: 'center',
        alignItems: 'center',
        height: 200,
        borderRadius: 12,
    },
    noImageCircle: {
        width: 120,
        height: 120,
        borderRadius: 60,
        justifyContent: 'center',
        alignItems: 'center',
    },
    noImageInitial: {
        fontSize: 56,
        fontWeight: 'bold',
    },
    productHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    favoriteButtonInline: {
        padding: 8,
        marginLeft: 8,
    },
    favoriteIconInline: {
        fontSize: 24,
    },
    pricesContainer: {
        marginTop: 8,
        paddingTop: 16,
        borderTopWidth: 1,
        borderTopColor: 'rgba(0,0,0,0.1)',
    },
    pricesTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        marginBottom: 16,
    },
    priceRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        paddingHorizontal: 8,
        borderRadius: 8,
        marginBottom: 8,
        backgroundColor: 'rgba(0,0,0,0.02)',
    },
    priceIcon: {
        fontSize: 20,
        marginRight: 12,
    },
    trophyIcon: {
        width: 28,
        height: 28,
        marginRight: 12,
    },
    marketName: {
        flex: 1,
        fontSize: 16,
        fontWeight: '500',
    },
    priceValue: {
        fontSize: 18,
        fontWeight: 'bold',
    },
    noPricesContainer: {
        marginTop: 20,
        padding: 24,
        alignItems: 'center',
        justifyContent: 'center',
    },
    noPricesBarcodeLabel: {
        fontSize: 12,
        marginBottom: 4,
        textTransform: 'uppercase',
    },
    noPricesBarcode: {
        fontSize: 20,
        fontWeight: 'bold',
        marginBottom: 16,
        letterSpacing: 2,
    },
    noPricesText: {
        fontSize: 14,
    },
    noResultsContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 60,
    },
    noResultsIcon: {
        fontSize: 48,
        marginBottom: 16,
    },
    noResultsText: {
        fontSize: 18,
        fontWeight: '600',
        marginBottom: 8,
    },
    noResultsSubtext: {
        fontSize: 14,
    },
    emptyContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 80,
        paddingHorizontal: 32,
    },
    emptyIcon: {
        fontSize: 64,
        marginBottom: 16,
    },
    emptyText: {
        fontSize: 20,
        fontWeight: '600',
        marginBottom: 8,
    },
    emptySubtext: {
        fontSize: 14,
        textAlign: 'center',
        lineHeight: 20,
    },
    categoriesSection: {
        paddingHorizontal: 16,
        marginBottom: 16,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: 'bold',
        marginBottom: 10,
        fontFamily: 'Instrument Sans',
    },
    categoriesScrollContainer: {
        gap: 12,
        paddingRight: 16,
    },
    categoryItem: {
        alignItems: 'center',
        width: 72,
    },
    categoryIconContainer: {
        width: 48,
        height: 48,
        borderRadius: 24,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 3,
        elevation: 1,
    },
    categoryIconText: {
        fontSize: 24,
    },
    categoryNameText: {
        fontSize: 11,
        fontWeight: '600',
        textAlign: 'center',
    },
});
