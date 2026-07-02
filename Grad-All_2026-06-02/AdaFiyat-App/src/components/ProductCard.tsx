import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { Image } from 'expo-image';
import { Product, getDealInfo } from '../services/productService';

const MARKET_COLORS: { [key: string]: string } = {
    'Metropol': '#4A7C2E', 'Şokmar': '#0092D0', 'Macro': '#E8642C',
    'Dima': '#1B7A4A', 'Erülkü': '#A02C5E', 'Ünimar': '#E55C00'
};

const MARKET_LOGOS: { [key: string]: any } = {
    'Metropol': require('../../assets/logos/metropol_market.png'),
    'Şokmar': require('../../assets/logos/sokmar_market.jpg'),
    'Macro': require('../../assets/logos/macro_market.png'),
    'Dima': require('../../assets/logos/dima_market.png'),
    'Erülkü': require('../../assets/logos/erulku_market.jpg'),
    'Ünimar': require('../../assets/logos/unimar_market.jpg')
};

interface Props {
    product: Product;
    colors: any;
    theme: string;
    isFav: boolean;
    onPress: () => void;
    onAdd: () => void;
    onToggleFav: () => void;
}

export const ProductCard = ({ product, colors, theme, isFav, onPress, onAdd, onToggleFav }: Props) => {
    const deal = getDealInfo(product.marketPrices);
    const cheapest = product.cheapestPrice;
    const cheapestEntry = product.marketPrices && product.marketPrices[0];
    const showOld = !!cheapestEntry && typeof cheapestEntry.oldPrice === 'number' && cheapestEntry.oldPrice > cheapestEntry.price;

    return (
        <TouchableOpacity style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={onPress} activeOpacity={0.85}>
            <View style={styles.imageWrap}>
                {product.imageUrl ? (
                    <Image source={product.imageUrl} style={styles.image} contentFit="contain" transition={200} />
                ) : (
                    <Text style={styles.noImage}>📦</Text>
                )}
                {deal.isDeal ? (
                    <View style={[styles.discountBadge, { backgroundColor: colors.positive }]}>
                        <Text style={styles.discountText}>-%{deal.bestPct}</Text>
                    </View>
                ) : null}
                {/* Favori (sol üst) */}
                <TouchableOpacity
                    style={[styles.favBtn, { backgroundColor: theme === 'dark' ? 'rgba(0,0,0,0.45)' : 'rgba(255,255,255,0.92)' }]}
                    onPress={onToggleFav}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                >
                    <Text style={{ fontSize: 15 }}>{isFav ? '❤️' : '🤍'}</Text>
                </TouchableOpacity>
                {/* Sepete ekle (sağ üst) */}
                <TouchableOpacity
                    style={[styles.cartBtn, { backgroundColor: colors.primary }]}
                    onPress={onAdd}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                >
                    <Text style={styles.cartText}>＋</Text>
                </TouchableOpacity>
            </View>
            <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>
                {product.name}{product.quantity ? `  ${product.quantity}` : ''}
            </Text>
            <View style={styles.priceRow}>
                <Text style={[styles.price, { color: colors.text }]}>
                    {cheapest && cheapest > 0 ? `${cheapest.toFixed(2)} TL` : '—'}
                </Text>
                {showOld ? (
                    <Text style={[styles.oldPrice, { color: colors.textSecondary }]}>{cheapestEntry!.oldPrice!.toFixed(2)}</Text>
                ) : null}
            </View>
            {product.cheapestMarket && cheapest && cheapest > 0 ? (
                <View style={styles.marketRow}>
                    {MARKET_LOGOS[product.cheapestMarket] ? (
                        <View style={styles.logoBox}>
                            <Image source={MARKET_LOGOS[product.cheapestMarket]} style={styles.logoImg} contentFit="cover" />
                        </View>
                    ) : (
                        <View style={[styles.dot, { backgroundColor: MARKET_COLORS[product.cheapestMarket] || colors.primary }]} />
                    )}
                    <Text style={[styles.marketName, { color: colors.textSecondary }]} numberOfLines={1}>{product.cheapestMarket}</Text>
                </View>
            ) : null}
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    card: { flex: 1, borderWidth: 1, borderRadius: 14, padding: 10, marginBottom: 12 },
    imageWrap: { height: 110, borderRadius: 10, backgroundColor: 'white', justifyContent: 'center', alignItems: 'center', overflow: 'hidden', marginBottom: 8, position: 'relative' },
    image: { width: '90%', height: '90%' },
    noImage: { fontSize: 36 },
    discountBadge: { position: 'absolute', bottom: 6, left: 6, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 100 },
    discountText: { color: '#fff', fontSize: 11, fontWeight: '700' },
    favBtn: { position: 'absolute', top: 6, left: 6, width: 28, height: 28, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
    cartBtn: { position: 'absolute', top: 6, right: 6, width: 28, height: 28, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
    cartText: { color: '#fff', fontSize: 18, fontWeight: '700', lineHeight: 20 },
    name: { fontSize: 13, fontWeight: '600', lineHeight: 17, marginBottom: 6, minHeight: 34 },
    priceRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    price: { fontSize: 16, fontWeight: '800' },
    oldPrice: { fontSize: 12, textDecorationLine: 'line-through' },
    marketRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
    dot: { width: 8, height: 8, borderRadius: 4 },
    logoBox: { width: 18, height: 18, borderRadius: 5, backgroundColor: 'white', borderWidth: 1, borderColor: '#e5e5e5', justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
    logoImg: { width: '85%', height: '85%' },
    marketName: { fontSize: 11, fontWeight: '500', flex: 1 },
});
