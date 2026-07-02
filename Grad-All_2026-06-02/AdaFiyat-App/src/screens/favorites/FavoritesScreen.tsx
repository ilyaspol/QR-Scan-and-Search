import React, { useState, useEffect } from 'react';
import {
    StyleSheet,
    Text,
    View,
    TouchableOpacity,
    SafeAreaView,
    ActivityIndicator,
    FlatList
} from 'react-native';
import { Image } from 'expo-image';
import { useNavigation } from '@react-navigation/native';
import { goBackOrHome } from '../../utils/navigation';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { getFavorites, FavoriteProduct } from '../../services/favoritesService';
import { Button } from '../../components/common/Button';

export default function FavoritesScreen() {
    const navigation = useNavigation();
    const { colors } = useTheme();
    const { user, logout } = useAuth();
    const { t } = useLanguage();
    const [favorites, setFavorites] = useState<FavoriteProduct[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    useEffect(() => {
        loadFavorites();
    }, []);

    const loadFavorites = async () => {
        if (!user) return;

        setLoading(true);
        const userFavorites = await getFavorites(user.id);
        setFavorites(userFavorites);
        setLoading(false);
    };

    const handleRefresh = async () => {
        setRefreshing(true);
        await loadFavorites();
        setRefreshing(false);
    };

    const handleProductPress = (favorite: FavoriteProduct) => {
        // Navigate to product details
        (navigation as any).navigate('ProductDetails', {
            product: {
                barcode: favorite.barcode,
                name: favorite.name,
                brand: favorite.brand,
                imageUrl: favorite.imageUrl,
                cheapestPrice: favorite.cheapestPrice,
                cheapestMarket: favorite.cheapestMarket,
            }
        });
    };

    const renderFavoriteItem = ({ item }: { item: FavoriteProduct }) => (
        <TouchableOpacity
            style={[styles.favoriteCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={() => handleProductPress(item)}
        >
            {item.imageUrl ? (
                <Image
                    source={item.imageUrl}
                    style={styles.productImage}
                    contentFit="contain"
                    transition={200}
                />
            ) : (
                <View style={[styles.noImageContainer, { backgroundColor: colors.background }]}>
                    <Text style={styles.noImageIcon}>📦</Text>
                </View>
            )}

            <View style={styles.productInfo}>
                <Text style={[styles.productName, { color: colors.text }]} numberOfLines={2}>
                    {item.name}
                </Text>
                <Text style={[styles.productBrand, { color: colors.textSecondary }]}>
                    {item.brand}
                </Text>

                {item.cheapestPrice && (
                    <View style={styles.priceContainer}>
                        <Text style={[styles.price, { color: colors.primary }]}>
                            {item.cheapestPrice.toFixed(2)} TL
                        </Text>
                        {item.cheapestMarket && (
                            <Text style={[styles.market, { color: colors.textSecondary }]}>
                                {item.cheapestMarket}
                            </Text>
                        )}
                    </View>
                )}
            </View>
        </TouchableOpacity>
    );

    const renderEmptyState = () => (
        <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>❤️</Text>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
                {t('noFavoritesYet')}
            </Text>
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                {t('startAddingFavorites')}
            </Text>
        </View>
    );

    if (!user) {
        return (
            <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
                <View style={styles.header}>
                    <TouchableOpacity onPress={() => goBackOrHome(navigation)} style={styles.backButton}>
                        <Text style={[styles.backButtonText, { color: colors.text }]}>←</Text>
                    </TouchableOpacity>
                    <Text style={[styles.headerTitle, { color: colors.text }]}>{t('favoritesTitle')}</Text>
                    <View style={{ width: 40 }} />
                </View>
                <View style={styles.authRequiredContainer}>
                    <Text style={styles.emptyIcon}>🔒</Text>
                    <Text style={[styles.emptyTitle, { color: colors.text, marginBottom: 24 }]}>
                        {t('loginRequired')}
                    </Text>
                    <Button 
                        title={`${t('logIn')} / ${t('signUp')}`} 
                        onPress={logout}
                        style={{ width: '80%' }}
                    />
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => goBackOrHome(navigation)} style={styles.backButton}>
                    <Text style={[styles.backButtonText, { color: colors.text }]}>←</Text>
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.text }]}>{t('favoritesTitle')}</Text>
                <View style={{ width: 40 }} />
            </View>

            {/* Favorites Count */}
            {favorites.length > 0 && (
                <View style={styles.countContainer}>
                    <Text style={[styles.countText, { color: colors.textSecondary }]}>
                        {favorites.length} / 100 favorites
                    </Text>
                </View>
            )}

            {/* Favorites List */}
            {loading ? (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color={colors.primary} />
                </View>
            ) : (
                <FlatList
                    data={favorites}
                    renderItem={renderFavoriteItem}
                    keyExtractor={(item) => item.barcode}
                    numColumns={2}
                    contentContainerStyle={styles.listContainer}
                    ListEmptyComponent={renderEmptyState}
                    onRefresh={handleRefresh}
                    refreshing={refreshing}
                />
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
        padding: 16,
        paddingTop: 16,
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
    countContainer: {
        padding: 16,
        paddingTop: 0,
    },
    countText: {
        fontSize: 14,
        textAlign: 'center',
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    listContainer: {
        padding: 16,
    },
    favoriteCard: {
        flex: 1,
        margin: 8,
        borderRadius: 12,
        borderWidth: 1,
        padding: 12,
        maxWidth: '45%',
    },
    productImage: {
        width: '100%',
        height: 100,
        marginBottom: 8,
    },
    noImageContainer: {
        width: '100%',
        height: 100,
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: 8,
        marginBottom: 8,
    },
    noImageIcon: {
        fontSize: 32,
    },
    productInfo: {
        gap: 4,
    },
    productName: {
        fontSize: 14,
        fontWeight: '600',
    },
    productBrand: {
        fontSize: 12,
    },
    priceContainer: {
        marginTop: 4,
    },
    price: {
        fontSize: 16,
        fontWeight: 'bold',
    },
    market: {
        fontSize: 11,
        marginTop: 2,
    },
    emptyContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingVertical: 100,
    },
    emptyIcon: {
        fontSize: 64,
        marginBottom: 16,
    },
    emptyTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        marginBottom: 8,
    },
    emptyText: {
        fontSize: 14,
        textAlign: 'center',
    },
    authRequiredContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 32,
        paddingBottom: 100,
    },
});
