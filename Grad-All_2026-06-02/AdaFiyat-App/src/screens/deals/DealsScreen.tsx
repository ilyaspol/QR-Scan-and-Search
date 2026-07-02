import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
    StyleSheet, Text, View, TouchableOpacity, ScrollView, FlatList, ActivityIndicator, SafeAreaView, Alert
} from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { goBackOrHome } from '../../utils/navigation';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { fetchAllProducts, fetchCategories, getCategoryDisplayName, Category } from '../../services/categoryService';
import { Product, isProductDeal } from '../../services/productService';
import { addToCart, getCartCount } from '../../services/cartService';
import { getFavorites, addToFavorites, removeFromFavorites } from '../../services/favoritesService';
import { ProductCard } from '../../components/ProductCard';

export default function DealsScreen() {
    const navigation = useNavigation<any>();
    const { user, exitGuest } = useAuth();
    const { colors, theme } = useTheme();
    const { language } = useLanguage();
    const L = (tr: string, en: string) => (language === 'en' ? en : tr);

    const [products, setProducts] = useState<Product[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [loading, setLoading] = useState(true);
    const [currentCategory, setCurrentCategory] = useState<string>('all');
    const [cartCount, setCartCount] = useState(0);
    const [favIds, setFavIds] = useState<Set<string>>(new Set());

    useEffect(() => {
        (async () => {
            try {
                const [prods, cats] = await Promise.all([fetchAllProducts(), fetchCategories()]);
                setProducts(prods);
                setCategories(cats);
            } catch (e) {
                console.error('Deals load error:', e);
            } finally {
                setLoading(false);
            }
        })();
    }, []);

    const refreshCount = useCallback(async () => { setCartCount(await getCartCount()); }, []);
    const loadFavs = useCallback(async () => {
        if (!user) { setFavIds(new Set()); return; }
        const favs = await getFavorites(user.id);
        setFavIds(new Set(favs.map(f => f.barcode)));
    }, [user]);
    useFocusEffect(useCallback(() => { refreshCount(); loadFavs(); }, [refreshCount, loadFavs]));

    const addItem = async (p: Product) => {
        if (!user) { exitGuest(); return; }   // giriş yoksa → hesap açma ekranına yönlendir
        await addToCart(p); refreshCount();
    };
    const toggleFav = async (p: Product) => {
        if (!user) { Alert.alert(L('Giriş gerekli', 'Login required'), L('Favorilere eklemek için giriş yap.', 'Please log in to add favorites.')); return; }
        try {
            if (favIds.has(p.barcode)) await removeFromFavorites(user.id, p.barcode);
            else await addToFavorites(user.id, p);
        } catch (e: any) { Alert.alert(L('Hata', 'Error'), e?.message || ''); }
        loadFavs();
    };

    const deals = useMemo(() => products.filter(isProductDeal), [products]);
    const dealCategories = useMemo(() => {
        const slugs = new Set(deals.map(p => p.category).filter(Boolean));
        return categories.filter(c => slugs.has(c.slug));
    }, [deals, categories]);
    const filtered = useMemo(
        () => (currentCategory === 'all' ? deals : deals.filter(p => p.category === currentCategory)),
        [deals, currentCategory]
    );

    const goToProduct = (product: Product) => navigation.navigate('ProductDetails', { product });

    const renderProduct = ({ item }: { item: Product }) => (
        <ProductCard
            product={item}
            colors={colors}
            theme={theme}
            isFav={favIds.has(item.barcode)}
            onPress={() => goToProduct(item)}
            onAdd={() => addItem(item)}
            onToggleFav={() => toggleFav(item)}
        />
    );

    const ListHeader = (
        <View>
            {dealCategories.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsRow} contentContainerStyle={{ paddingRight: 16 }}>
                    <Chip active={currentCategory === 'all'} label={`🔥 ${L('Tümü', 'All')}`} onPress={() => setCurrentCategory('all')} colors={colors} />
                    {dealCategories.map(c => (
                        <Chip key={c.slug} active={currentCategory === c.slug} label={`${c.icon} ${getCategoryDisplayName(c, language)}`} onPress={() => setCurrentCategory(c.slug)} colors={colors} />
                    ))}
                </ScrollView>
            )}
            <Text style={[styles.count, { color: colors.textSecondary }]}>{filtered.length} {L('fırsat ürün', 'deals')}</Text>
        </View>
    );

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => goBackOrHome(navigation)} style={styles.backButton}>
                    <Text style={[styles.backButtonText, { color: colors.text }]}>←</Text>
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.text }]}>{L('Fırsatlar 🔥', 'Deals 🔥')}</Text>
                <TouchableOpacity onPress={() => navigation.navigate('Cart')} style={styles.backButton}>
                    <Text style={{ fontSize: 20 }}>🛒</Text>
                    {cartCount > 0 && (<View style={[styles.cartBadge, { backgroundColor: colors.primary }]}><Text style={styles.cartBadgeText}>{cartCount}</Text></View>)}
                </TouchableOpacity>
            </View>

            {loading ? (
                <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                    <ActivityIndicator size="large" color={colors.primary} />
                </View>
            ) : (
                <FlatList
                    data={filtered}
                    keyExtractor={(item) => item.barcode}
                    renderItem={renderProduct}
                    numColumns={2}
                    columnWrapperStyle={{ gap: 12, paddingHorizontal: 16 }}
                    contentContainerStyle={{ paddingBottom: 32 }}
                    ListHeaderComponent={ListHeader}
                    ListEmptyComponent={
                        <View style={{ alignItems: 'center', padding: 48 }}>
                            <Text style={{ fontSize: 40, marginBottom: 8 }}>🔥</Text>
                            <Text style={{ color: colors.textSecondary, textAlign: 'center' }}>
                                {L('Şu an indirimli ürün yok.', 'No discounted products right now.')}
                            </Text>
                        </View>
                    }
                    showsVerticalScrollIndicator={false}
                />
            )}
        </SafeAreaView>
    );
}

const Chip = ({ active, label, onPress, colors }: any) => (
    <TouchableOpacity
        onPress={onPress}
        style={[styles.chip, { borderColor: active ? colors.primaryDark : colors.border, backgroundColor: active ? colors.primaryDark : colors.surface }]}
        activeOpacity={0.85}
    >
        <Text style={{ color: active ? '#fff' : colors.text, fontSize: 13, fontWeight: '600' }}>{label}</Text>
    </TouchableOpacity>
);

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10 },
    backButton: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
    backButtonText: { fontSize: 22, fontWeight: 'bold' },
    headerTitle: { fontSize: 18, fontWeight: 'bold' },
    cartBadge: { position: 'absolute', top: 2, right: 2, minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 3, justifyContent: 'center', alignItems: 'center' },
    cartBadgeText: { color: '#fff', fontSize: 9, fontWeight: '700' },
    chipsRow: { paddingLeft: 16, marginVertical: 12, flexGrow: 0 },
    chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 100, borderWidth: 1, marginRight: 8 },
    count: { fontSize: 13, fontWeight: '600', paddingHorizontal: 16, marginBottom: 10 },
});
