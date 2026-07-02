import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
    StyleSheet, Text, View, TouchableOpacity, ScrollView, TextInput,
    FlatList, ActivityIndicator, SafeAreaView, RefreshControl, Alert, Modal
} from 'react-native';
import { Image } from 'expo-image';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { fetchAllProducts, fetchCategories, getCategoryDisplayName, Category } from '../../services/categoryService';
import { Product, getDealInfo, isProductDeal, isProductNew } from '../../services/productService';
import { addToCart, getCartCount } from '../../services/cartService';
import { getFavorites, addToFavorites, removeFromFavorites } from '../../services/favoritesService';
import { ProductCard } from '../../components/ProductCard';
import {
    registerForPushNotifications, detectAndNotify, getStoredNotifications,
    getUnreadCount, markNotificationsRead, clearNotifications, AppNotification
} from '../../services/notificationService';

const MARKET_COLORS: { [key: string]: string } = {
    'Metropol': '#4A7C2E', 'Şokmar': '#0092D0', 'Macro': '#E8642C',
    'Dima': '#1B7A4A', 'Erülkü': '#A02C5E', 'Ünimar': '#E55C00'
};

type TagKey = 'all' | 'indirimli' | 'en-ucuz' | 'yeni';

export const HomeScreen = () => {
    const { user, logout, isGuest, exitGuest } = useAuth();
    const { theme, toggleTheme, colors } = useTheme();
    const { t, language, toggleLanguage } = useLanguage();
    const navigation = useNavigation<any>();

    const L = (tr: string, en: string) => (language === 'en' ? en : tr);

    const [products, setProducts] = useState<Product[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [search, setSearch] = useState('');
    const [selectedCats, setSelectedCats] = useState<Set<string>>(new Set());
    const [currentTag, setCurrentTag] = useState<TagKey>('all');
    const [cartCount, setCartCount] = useState(0);
    const [favIds, setFavIds] = useState<Set<string>>(new Set());
    const [menuOpen, setMenuOpen] = useState(false);
    const [catModalOpen, setCatModalOpen] = useState(false);
    const [sortModalOpen, setSortModalOpen] = useState(false);
    const [sortBy, setSortBy] = useState<'relevance' | 'price-asc' | 'price-desc' | 'name'>('relevance');
    const [notifications, setNotifications] = useState<AppNotification[]>([]);
    const [unread, setUnread] = useState(0);
    const [notifModalOpen, setNotifModalOpen] = useState(false);

    const refreshCount = useCallback(async () => { setCartCount(await getCartCount()); }, []);
    const loadFavs = useCallback(async () => {
        if (!user) { setFavIds(new Set()); return; }
        const favs = await getFavorites(user.id);
        setFavIds(new Set(favs.map(f => f.barcode)));
    }, [user]);
    const refreshNotifs = useCallback(async () => { setNotifications(await getStoredNotifications()); setUnread(await getUnreadCount()); }, []);
    useFocusEffect(useCallback(() => { refreshCount(); loadFavs(); refreshNotifs(); }, [refreshCount, loadFavs, refreshNotifs]));
    const addItem = async (product: Product) => {
        if (!user) { exitGuest(); return; }   // giriş yoksa → hesap açma ekranına yönlendir
        await addToCart(product); refreshCount();
    };
    const toggleFav = async (product: Product) => {
        if (!user) {
            Alert.alert(L('Giriş gerekli', 'Login required'), L('Favorilere eklemek için giriş yap.', 'Please log in to add favorites.'));
            return;
        }
        try {
            if (favIds.has(product.barcode)) await removeFromFavorites(user.id, product.barcode);
            else await addToFavorites(user.id, product);
        } catch (e: any) {
            Alert.alert(L('Hata', 'Error'), e?.message || '');
        }
        loadFavs();
    };

    // Misafir → giriş ekranına dön; girişli → çıkış
    const handleAuthAction = () => {
        if (user) {
            Alert.alert(t('logOut'), t('logOutConfirm'), [
                { text: t('cancel'), style: 'cancel' },
                { text: t('logOut'), style: 'destructive', onPress: () => { logout(); } },
            ]);
        } else {
            logout(); // isGuest=false → Giriş/Kayıt ekranına döner
        }
    };

    // Çoklu kategori seçimi: 'all' → seçimi temizle; diğerleri → ekle/çıkar
    const toggleCat = (slug: string) => {
        setSelectedCats(prev => {
            if (slug === 'all') return new Set();
            const next = new Set(prev);
            if (next.has(slug)) next.delete(slug); else next.add(slug);
            return next;
        });
    };

    const loadData = useCallback(async () => {
        try {
            const [prods, cats] = await Promise.all([fetchAllProducts(), fetchCategories()]);
            setProducts(prods);
            setCategories(cats);
            // Yeni indirim/yeni ürünleri tespit et → yerel bildirim + çan listesi
            await detectAndNotify(prods, language);
            setNotifications(await getStoredNotifications());
            setUnread(await getUnreadCount());
        } catch (e) {
            console.error('Home load error:', e);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [language]);

    useEffect(() => { loadData(); }, [loadData]);

    // Push bildirim izni + token kaydı (kullanıcı girişliyse)
    useEffect(() => { if (user) registerForPushNotifications(user.id); }, [user]);

    const onRefresh = () => { setRefreshing(true); loadData(); };

    // Filtrelenmiş ürün listesi
    const filtered = useMemo(() => {
        let list = products;
        if (selectedCats.size > 0) list = list.filter(p => selectedCats.has(p.category));
        if (currentTag === 'indirimli') list = list.filter(isProductDeal);
        else if (currentTag === 'yeni') list = list.filter(isProductNew);
        if (search.trim()) {
            const q = search.trim().toLowerCase();
            list = list.filter(p =>
                (p.name && p.name.toLowerCase().includes(q)) ||
                (p.brand && p.brand.toLowerCase().includes(q)) ||
                (p.barcode && p.barcode.includes(q))
            );
        }
        list = [...list];
        // Sıralama: "En Ucuz" sekmesi veya filtreden seçilen sıralama
        if (currentTag === 'en-ucuz' || sortBy === 'price-asc') {
            list.sort((a, b) => (a.cheapestPrice ?? Infinity) - (b.cheapestPrice ?? Infinity));
        } else if (sortBy === 'price-desc') {
            list.sort((a, b) => (b.cheapestPrice ?? -Infinity) - (a.cheapestPrice ?? -Infinity));
        } else if (sortBy === 'name') {
            list.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'tr'));
        }
        return list;
    }, [products, selectedCats, currentTag, search, sortBy]);

    // Fırsat şeridi ürünleri (arama yokken)
    const deals = useMemo(() => {
        if (search.trim()) return [];
        let list = products.filter(isProductDeal);
        if (selectedCats.size > 0) list = list.filter(p => selectedCats.has(p.category));
        return list.slice(0, 12);
    }, [products, selectedCats, search]);

    const sectionTitle = useMemo(() => {
        if (search.trim()) return L(`Sonuç: "${search.trim()}"`, `Results: "${search.trim()}"`);
        if (selectedCats.size === 0) return L('Tüm Ürünler', 'All Products');
        if (selectedCats.size === 1) {
            const c = categories.find(x => x.slug === [...selectedCats][0]);
            return c ? getCategoryDisplayName(c, language) : L('Ürünler', 'Products');
        }
        return L('Seçili Kategoriler', 'Selected Categories');
    }, [search, selectedCats, categories, language]);

    const goToProduct = (product: Product) => navigation.navigate('ProductDetails', { product });

    // ---- Ürün kartı (grid, 2 sütun) — paylaşılan ProductCard ----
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

    // ---- Fırsat şeridi kartı (yatay) ----
    const renderDeal = ({ item }: { item: Product }) => {
        const deal = getDealInfo(item.marketPrices);
        const cheapest = item.cheapestPrice;
        return (
            <TouchableOpacity
                style={[styles.dealCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                onPress={() => goToProduct(item)}
                activeOpacity={0.85}
            >
                <View style={styles.dealImageWrap}>
                    {item.imageUrl ? (
                        <Image source={item.imageUrl} style={styles.cardImage} contentFit="contain" transition={200} />
                    ) : (
                        <Text style={styles.cardNoImage}>📦</Text>
                    )}
                    {deal.isDeal ? (
                        <View style={[styles.discountBadge, { backgroundColor: colors.positive }]}>
                            <Text style={styles.discountBadgeText}>-%{deal.bestPct}</Text>
                        </View>
                    ) : null}
                </View>
                <Text style={[styles.dealName, { color: colors.text }]} numberOfLines={2}>{item.name}</Text>
                <Text style={[styles.cardPrice, { color: colors.primary }]}>
                    {cheapest && cheapest > 0 ? `${cheapest.toFixed(2)} TL` : ''}
                </Text>
            </TouchableOpacity>
        );
    };

    const QuickAction = ({ icon, label, onPress }: { icon: string; label: string; onPress: () => void }) => (
        <TouchableOpacity
            style={[styles.quickAction, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={onPress}
            activeOpacity={0.85}
        >
            <Text style={styles.quickActionIcon}>{icon}</Text>
            <Text style={[styles.quickActionLabel, { color: colors.text }]}>{label}</Text>
        </TouchableOpacity>
    );

    const MenuItem = ({ icon, label, onPress, danger }: { icon: string; label: string; onPress: () => void; danger?: boolean }) => (
        <TouchableOpacity style={styles.menuItem} onPress={onPress} activeOpacity={0.7}>
            <Text style={styles.menuItemIcon}>{icon}</Text>
            <Text style={[styles.menuItemLabel, { color: danger ? colors.negative : colors.text }]}>{label}</Text>
        </TouchableOpacity>
    );

    const displayName = user
        ? (user.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : user.email)
        : t('guestUser');
    const initials = user
        ? (((user.firstName?.[0] || '') + (user.lastName?.[0] || '')) || (user.email?.[0] || '')).toUpperCase()
        : '';

    const categoryLabel = selectedCats.size === 0
        ? L('Tüm Kategoriler', 'All Categories')
        : selectedCats.size === 1
            ? (() => { const c = categories.find(x => x.slug === [...selectedCats][0]); return c ? getCategoryDisplayName(c, language) : L('Kategori', 'Category'); })()
            : `${selectedCats.size} ${L('kategori', 'categories')}`;
    const sortLabels: Record<string, string> = {
        'relevance': L('Önerilen', 'Recommended'),
        'price-asc': L('Fiyat ↑', 'Price ↑'),
        'price-desc': L('Fiyat ↓', 'Price ↓'),
        'name': 'A-Z',
    };
    const sortLabel = sortLabels[sortBy];

    const TAGS: { key: TagKey; label: string }[] = [
        { key: 'all', label: L('Tümü', 'All') },
        { key: 'indirimli', label: L('🔥 İndirimli', '🔥 Discounted') },
        { key: 'en-ucuz', label: L('💰 En Ucuz', '💰 Cheapest') },
        { key: 'yeni', label: L('✨ Yeni', '✨ New') },
    ];

    const ListHeader = (
        <View>
            {/* Üst başlık */}
            <View style={styles.header}>
                <View style={{ flex: 1 }}>
                    <Text style={[styles.title, { color: colors.text }]}>AdaFiyat</Text>
                    <Text style={[styles.subtitle, { color: colors.textSecondary }]} numberOfLines={1}>{t('homeSubtitle')}</Text>
                </View>
                <View style={styles.headerControls}>
                    <TouchableOpacity onPress={toggleLanguage} style={[styles.iconBtn, { backgroundColor: colors.surface }]}>
                        <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>{language === 'tr' ? 'TR' : 'ENG'}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={toggleTheme} style={[styles.iconBtn, { backgroundColor: colors.surface, marginLeft: 8 }]}>
                        <Text style={{ fontSize: 20 }}>{theme === 'dark' ? '🌙' : '☀️'}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => navigation.navigate('Cart')} style={[styles.iconBtn, { backgroundColor: colors.surface, marginLeft: 8 }]}>
                        <Text style={{ fontSize: 20 }}>🛒</Text>
                        {cartCount > 0 && (
                            <View style={[styles.cartBadge, { backgroundColor: colors.primary }]}>
                                <Text style={styles.cartBadgeText}>{cartCount}</Text>
                            </View>
                        )}
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => setMenuOpen(true)} style={[styles.iconBtn, { backgroundColor: user ? colors.primary : colors.surface, marginLeft: 8 }]}>
                        {user ? (
                            <Text style={{ fontSize: 15, fontWeight: '800', color: '#fff' }}>{initials}</Text>
                        ) : (
                            <Text style={{ fontSize: 18 }}>👤</Text>
                        )}
                        {unread > 0 && (
                            <View style={[styles.cartBadge, { backgroundColor: colors.negative }]}>
                                <Text style={styles.cartBadgeText}>{unread}</Text>
                            </View>
                        )}
                    </TouchableOpacity>
                </View>
            </View>

            {/* Misafir bilgi şeridi */}
            {isGuest && !user && (
                <TouchableOpacity onPress={handleAuthAction} style={[styles.guestBar, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
                    <Text style={[styles.guestBarText, { color: colors.text }]}>
                        👤 {L('Misafir olarak geziyorsun', "You're browsing as guest")}
                    </Text>
                    <Text style={[styles.guestBarAction, { color: colors.primary }]}>{L('Giriş yap →', 'Sign in →')}</Text>
                </TouchableOpacity>
            )}

            {/* Hızlı erişim */}
            <View style={styles.quickRow}>
                <QuickAction icon="🤖" label={L('Asistan', 'Assistant')} onPress={() => navigation.navigate('Assistant')} />
                <QuickAction icon="🔖" label={t('favorites')} onPress={() => navigation.navigate('Favorites')} />
                <QuickAction icon="📍" label={t('nearby')} onPress={() => navigation.navigate('Nearby')} />
                <QuickAction icon="📝" label={t('report')} onPress={() => navigation.navigate('Report')} />
            </View>

            {/* Arama */}
            <View style={[styles.searchBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={{ fontSize: 16, marginRight: 8 }}>🔍</Text>
                <TextInput
                    style={[styles.searchInput, { color: colors.text }]}
                    placeholder={L('Ürün ara', 'Search product')}
                    placeholderTextColor={colors.textSecondary}
                    value={search}
                    onChangeText={setSearch}
                />
                {search.length > 0 && (
                    <TouchableOpacity onPress={() => setSearch('')}>
                        <Text style={{ color: colors.textSecondary, fontSize: 18, paddingHorizontal: 4 }}>×</Text>
                    </TouchableOpacity>
                )}
            </View>

            {/* Kategoriler dropdown + Sırala (filtre) */}
            <View style={styles.filterRow}>
                <TouchableOpacity style={[styles.filterBtn, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={() => setCatModalOpen(true)} activeOpacity={0.85}>
                    <Text style={[styles.filterBtnText, { color: colors.text }]} numberOfLines={1}>🗂  {categoryLabel}</Text>
                    <Text style={[styles.filterChevron, { color: colors.textSecondary }]}>▾</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.filterBtn, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={() => setSortModalOpen(true)} activeOpacity={0.85}>
                    <Text style={[styles.filterBtnText, { color: colors.text }]} numberOfLines={1}>⚙  {sortLabel}</Text>
                    <Text style={[styles.filterChevron, { color: colors.textSecondary }]}>▾</Text>
                </TouchableOpacity>
            </View>

            {/* Etiket filtreleri */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsRow} contentContainerStyle={{ paddingRight: 16 }}>
                {TAGS.map(tg => (
                    <Chip key={tg.key} active={currentTag === tg.key} label={tg.label} onPress={() => setCurrentTag(tg.key)} colors={colors} pill />
                ))}
            </ScrollView>

            {/* Fırsat şeridi */}
            {deals.length > 0 && (
                <View style={styles.dealsSection}>
                    <View style={styles.dealsHeadRow}>
                        <Text style={[styles.dealsTitle, { color: colors.text }]}>{L('Bu Haftanın Fırsatları 🔥', "This Week's Deals 🔥")}</Text>
                        <TouchableOpacity onPress={() => navigation.navigate('Deals')}>
                            <Text style={[styles.seeAll, { color: colors.primary }]}>{L('Tümünü gör →', 'See all →')}</Text>
                        </TouchableOpacity>
                    </View>
                    <FlatList
                        data={deals}
                        keyExtractor={(item) => 'deal-' + item.barcode}
                        renderItem={renderDeal}
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ paddingRight: 8 }}
                    />
                </View>
            )}

            {/* Bölüm başlığı */}
            <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>{sectionTitle}</Text>
                <Text style={[styles.sectionCount, { color: colors.textSecondary }]}>{filtered.length}</Text>
            </View>
        </View>
    );

    if (loading) {
        return (
            <SafeAreaView style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' }}>
                <ActivityIndicator size="large" color={colors.primary} />
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
            <FlatList
                data={filtered}
                keyExtractor={(item) => item.barcode}
                renderItem={renderProduct}
                numColumns={2}
                columnWrapperStyle={{ gap: 12, paddingHorizontal: 16 }}
                contentContainerStyle={{ paddingBottom: 96 }}
                ListHeaderComponent={ListHeader}
                ListEmptyComponent={
                    <View style={{ alignItems: 'center', padding: 48 }}>
                        <Text style={{ fontSize: 40, marginBottom: 8 }}>🔍</Text>
                        <Text style={{ color: colors.textSecondary }}>{L('Ürün bulunamadı', 'No products found')}</Text>
                    </View>
                }
                showsVerticalScrollIndicator={false}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
            />

            {/* Öne çıkan Tara (Scan) butonu — her zaman erişilebilir */}
            <TouchableOpacity
                style={[styles.fab, { backgroundColor: colors.primary }]}
                onPress={() => navigation.navigate('Scanner')}
                activeOpacity={0.9}
            >
                <Text style={styles.fabIcon}>📷</Text>
                <Text style={styles.fabText}>{t('scan')}</Text>
            </TouchableOpacity>

            {/* Hesabım dropdown menüsü */}
            <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
                <TouchableOpacity style={styles.menuOverlay} activeOpacity={1} onPress={() => setMenuOpen(false)}>
                    <View style={[styles.menu, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <View style={styles.menuHeader}>
                            <Text style={[styles.menuName, { color: colors.text }]} numberOfLines={1}>{displayName}</Text>
                            {user?.email ? (
                                <Text style={[styles.menuEmail, { color: colors.textSecondary }]} numberOfLines={1}>{user.email}</Text>
                            ) : (
                                <Text style={[styles.menuEmail, { color: colors.textSecondary }]}>{L('Misafir oturumu', 'Guest session')}</Text>
                            )}
                        </View>
                        <View style={[styles.menuDivider, { backgroundColor: colors.border }]} />
                        <MenuItem icon="🔔" label={`${t('notifications')}${unread > 0 ? ` (${unread})` : ''}`} onPress={() => { setMenuOpen(false); setNotifModalOpen(true); markNotificationsRead().then(() => setUnread(0)); }} />
                        <MenuItem icon="🔖" label={t('favorites')} onPress={() => { setMenuOpen(false); navigation.navigate('Favorites'); }} />
                        <MenuItem icon="🛒" label={L('Sepetim', 'My Cart')} onPress={() => { setMenuOpen(false); navigation.navigate('Cart'); }} />
                        <MenuItem icon="📝" label={L('Raporlarım', 'My Reports')} onPress={() => { setMenuOpen(false); navigation.navigate('MyReports'); }} />
                        <View style={[styles.menuDivider, { backgroundColor: colors.border }]} />
                        <MenuItem icon={user ? '🚪' : '🔑'} label={user ? t('logOut') : t('logIn')} danger={!!user} onPress={() => { setMenuOpen(false); handleAuthAction(); }} />
                    </View>
                </TouchableOpacity>
            </Modal>

            {/* Kategori seçimi (dropdown) */}
            <Modal visible={catModalOpen} transparent animationType="fade" onRequestClose={() => setCatModalOpen(false)}>
                <TouchableOpacity style={styles.sheetOverlay} activeOpacity={1} onPress={() => setCatModalOpen(false)}>
                    <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <Text style={[styles.sheetTitle, { color: colors.text }]}>{L('Kategoriler', 'Categories')}</Text>
                        <ScrollView>
                            {[{ slug: 'all', label: `🛒 ${L('Tümü', 'All')}` },
                              ...categories.map(c => ({ slug: c.slug, label: `${c.icon} ${getCategoryDisplayName(c, language)}` }))
                            ].map(it => {
                                const active = it.slug === 'all' ? selectedCats.size === 0 : selectedCats.has(it.slug);
                                return (
                                    <TouchableOpacity key={it.slug} style={styles.menuItem} onPress={() => toggleCat(it.slug)} activeOpacity={0.7}>
                                        <Text style={[styles.menuItemLabel, { color: active ? colors.primary : colors.text }]}>{it.label}</Text>
                                        {active && <Text style={{ color: colors.primary, marginLeft: 'auto', fontWeight: '800' }}>✓</Text>}
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>
                        <TouchableOpacity style={[styles.sheetDone, { backgroundColor: colors.primary }]} onPress={() => setCatModalOpen(false)} activeOpacity={0.9}>
                            <Text style={styles.sheetDoneText}>{L('Tamam', 'Done')}</Text>
                        </TouchableOpacity>
                    </View>
                </TouchableOpacity>
            </Modal>

            {/* Sıralama (filtre) */}
            <Modal visible={sortModalOpen} transparent animationType="fade" onRequestClose={() => setSortModalOpen(false)}>
                <TouchableOpacity style={styles.sheetOverlay} activeOpacity={1} onPress={() => setSortModalOpen(false)}>
                    <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <Text style={[styles.sheetTitle, { color: colors.text }]}>{L('Sırala', 'Sort by')}</Text>
                        {(['relevance', 'price-asc', 'price-desc', 'name'] as const).map(opt => (
                            <TouchableOpacity key={opt} style={styles.menuItem} onPress={() => { setSortBy(opt); setSortModalOpen(false); }} activeOpacity={0.7}>
                                <Text style={[styles.menuItemLabel, { color: sortBy === opt ? colors.primary : colors.text }]}>{sortLabels[opt]}</Text>
                                {sortBy === opt && <Text style={{ color: colors.primary, marginLeft: 'auto', fontWeight: '800' }}>✓</Text>}
                            </TouchableOpacity>
                        ))}
                    </View>
                </TouchableOpacity>
            </Modal>

            {/* Bildirimler */}
            <Modal visible={notifModalOpen} transparent animationType="fade" onRequestClose={() => setNotifModalOpen(false)}>
                <TouchableOpacity style={styles.sheetOverlay} activeOpacity={1} onPress={() => setNotifModalOpen(false)}>
                    <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <Text style={[styles.sheetTitle, { color: colors.text }]}>{t('notifications')}</Text>
                        {notifications.length === 0 ? (
                            <Text style={{ color: colors.textSecondary, paddingHorizontal: 16, paddingVertical: 20 }}>{t('noNotifications')}</Text>
                        ) : (
                            <ScrollView>
                                {notifications.map(n => (
                                    <TouchableOpacity
                                        key={n.id + '-' + n.at}
                                        style={styles.menuItem}
                                        activeOpacity={0.7}
                                        onPress={() => {
                                            setNotifModalOpen(false);
                                            const p = products.find(x => x.barcode === n.barcode);
                                            if (p) navigation.navigate('ProductDetails', { product: p });
                                        }}
                                    >
                                        <Text style={{ fontSize: 18, width: 22 }}>{n.type === 'deal' ? '🔥' : '✨'}</Text>
                                        <View style={{ flex: 1 }}>
                                            <Text style={[styles.menuItemLabel, { color: colors.text }]}>{n.title}</Text>
                                            <Text style={{ color: colors.textSecondary, fontSize: 12 }} numberOfLines={1}>{n.body}</Text>
                                        </View>
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>
                        )}
                        {notifications.length > 0 && (
                            <TouchableOpacity style={[styles.sheetDone, { backgroundColor: colors.surfaceAlt }]} onPress={async () => { await clearNotifications(); setNotifications([]); setUnread(0); }} activeOpacity={0.9}>
                                <Text style={[styles.sheetDoneText, { color: colors.text }]}>{L('Temizle', 'Clear')}</Text>
                            </TouchableOpacity>
                        )}
                    </View>
                </TouchableOpacity>
            </Modal>
        </SafeAreaView>
    );
};

// Çip bileşeni
const Chip = ({ active, label, onPress, colors, pill }: any) => (
    <TouchableOpacity
        onPress={onPress}
        style={[
            styles.chip,
            { borderColor: active ? colors.primaryDark : colors.border, backgroundColor: active ? colors.primaryDark : colors.surface },
        ]}
        activeOpacity={0.85}
    >
        <Text style={{ color: active ? '#fff' : colors.text, fontSize: 13, fontWeight: '600' }}>{label}</Text>
    </TouchableOpacity>
);

const styles = StyleSheet.create({
    header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 12, marginBottom: 16 },
    title: { fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
    subtitle: { fontSize: 13, fontWeight: '500', marginTop: 2 },
    headerControls: { flexDirection: 'row', alignItems: 'center' },
    iconBtn: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
    cartBadge: { position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, justifyContent: 'center', alignItems: 'center' },
    cartBadgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },
    menuOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.25)' },
    menu: { position: 'absolute', top: 64, right: 12, minWidth: 230, borderRadius: 14, borderWidth: 1, paddingVertical: 6, shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.2, shadowRadius: 12, elevation: 8 },
    menuHeader: { paddingHorizontal: 16, paddingVertical: 10 },
    menuName: { fontSize: 15, fontWeight: '700' },
    menuEmail: { fontSize: 12, marginTop: 2 },
    menuDivider: { height: 1, marginVertical: 4 },
    menuItem: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
    menuItemIcon: { fontSize: 18, width: 22, textAlign: 'center' },
    menuItemLabel: { fontSize: 14, fontWeight: '600' },
    filterRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, marginBottom: 12 },
    filterBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderRadius: 100, paddingHorizontal: 14, height: 40 },
    filterBtnText: { fontSize: 13, fontWeight: '600', flex: 1 },
    filterChevron: { fontSize: 14, marginLeft: 6 },
    sheetOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'center', alignItems: 'center', padding: 24 },
    sheet: { width: '100%', maxHeight: '70%', borderRadius: 16, borderWidth: 1, paddingVertical: 8 },
    sheetTitle: { fontSize: 16, fontWeight: '700', paddingHorizontal: 16, paddingVertical: 10 },
    sheetDone: { margin: 12, height: 46, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
    sheetDoneText: { color: '#fff', fontSize: 15, fontWeight: '700' },
    addCartBtn: { position: 'absolute', top: 6, right: 6, width: 28, height: 28, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
    addCartBtnText: { color: '#fff', fontSize: 18, fontWeight: '700', lineHeight: 20 },

    guestBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: 16, marginBottom: 14, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, borderWidth: 1 },
    guestBarText: { fontSize: 13, fontWeight: '500' },
    guestBarAction: { fontSize: 13, fontWeight: '700' },
    fab: { position: 'absolute', right: 16, bottom: 24, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 22, height: 56, borderRadius: 28, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.25, shadowRadius: 8, elevation: 6 },
    fabIcon: { fontSize: 22 },
    fabText: { color: '#fff', fontSize: 15, fontWeight: '800' },
    quickRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, marginBottom: 16 },
    quickAction: { flex: 1, borderWidth: 1, borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
    quickActionIcon: { fontSize: 22, marginBottom: 4 },
    quickActionLabel: { fontSize: 11, fontWeight: '600' },

    searchBox: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, borderWidth: 1, borderRadius: 24, paddingHorizontal: 16, height: 48, marginBottom: 14 },
    searchInput: { flex: 1, fontSize: 15 },

    chipsRow: { paddingLeft: 16, marginBottom: 12, flexGrow: 0 },
    chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 100, borderWidth: 1, marginRight: 8 },

    dealsSection: { marginBottom: 16 },
    dealsHeadRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginBottom: 10 },
    dealsTitle: { fontSize: 17, fontWeight: '700' },
    seeAll: { fontSize: 13, fontWeight: '700' },
    dealCard: { width: 150, borderWidth: 1, borderRadius: 14, padding: 10, marginLeft: 16 },
    dealImageWrap: { height: 90, borderRadius: 10, backgroundColor: 'white', justifyContent: 'center', alignItems: 'center', overflow: 'hidden', marginBottom: 8 },
    dealName: { fontSize: 13, fontWeight: '600', lineHeight: 17, marginBottom: 4, minHeight: 34 },

    sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginBottom: 12 },
    sectionTitle: { fontSize: 18, fontWeight: '700' },
    sectionCount: { fontSize: 13, fontWeight: '600' },

    card: { flex: 1, borderWidth: 1, borderRadius: 14, padding: 10, marginBottom: 12 },
    cardImageWrap: { height: 110, borderRadius: 10, backgroundColor: 'white', justifyContent: 'center', alignItems: 'center', overflow: 'hidden', marginBottom: 8, position: 'relative' },
    cardImage: { width: '90%', height: '90%' },
    cardNoImage: { fontSize: 36 },
    discountBadge: { position: 'absolute', top: 6, left: 6, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 100 },
    discountBadgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
    cardName: { fontSize: 13, fontWeight: '600', lineHeight: 17, marginBottom: 6, minHeight: 34 },
    cardPriceRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    cardPrice: { fontSize: 16, fontWeight: '800' },
    cardOldPrice: { fontSize: 12, textDecorationLine: 'line-through' },
    cardMarketRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
    marketDot: { width: 8, height: 8, borderRadius: 4 },
    cardMarketName: { fontSize: 11, fontWeight: '500', flex: 1 },
});
