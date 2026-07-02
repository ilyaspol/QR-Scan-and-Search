import React, { useState, useEffect, useRef } from 'react';
import {
    StyleSheet, Text, View, TextInput, TouchableOpacity, ScrollView,
    SafeAreaView, KeyboardAvoidingView, Platform, ActivityIndicator
} from 'react-native';
import { Image } from 'expo-image';
import { useNavigation } from '@react-navigation/native';
import { goBackOrHome } from '../../utils/navigation';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { fetchAllProducts, fetchCategories } from '../../services/categoryService';
import { Product } from '../../services/productService';
import { askAssistant, matchProduct, detectLang, ChatMessage, AIItem } from '../../services/assistantService';
import { addToCart, addManyToCart } from '../../services/cartService';

type Entry =
    | { id: string; kind: 'user' | 'bot'; text: string }
    | { id: string; kind: 'results'; results: { item: AIItem; product: Product | null }[] };

let SEQ = 0;
const uid = () => `e${++SEQ}`;

export default function AssistantScreen() {
    const navigation = useNavigation<any>();
    const { colors } = useTheme();
    const { language } = useLanguage();
    const { user, exitGuest } = useAuth();
    const L = (tr: string, en: string) => (language === 'en' ? en : tr);

    const [thread, setThread] = useState<Entry[]>([
        { id: uid(), kind: 'bot', text: L('Merhaba! 👋 Ne yapmak istediğini yaz (örn. "patates püresi yapacağım" veya "ojemi sileceğim"). Gerekli ürünleri bulup en uygun marketi göstereyim.', 'Hi! 👋 Tell me what you want to do (e.g. "I\'ll make mashed potatoes" or "I want to remove my nail polish"). I\'ll find the products and the cheapest market.') },
    ]);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState('');
    const [sending, setSending] = useState(false);
    const [products, setProducts] = useState<Product[]>([]);
    const [cats, setCats] = useState<string[]>([]);
    const [added, setAdded] = useState<Set<string>>(new Set());

    const scrollRef = useRef<ScrollView>(null);

    useEffect(() => {
        (async () => {
            try {
                const [p, c] = await Promise.all([fetchAllProducts(), fetchCategories()]);
                setProducts(p);
                setCats(c.map(x => x.slug));
            } catch (e) { console.error('Assistant catalog error:', e); }
        })();
    }, []);

    const addEntry = (e: Entry) => setThread(prev => [...prev, e]);

    const send = async (text: string) => {
        const q = (text || '').trim();
        if (!q || sending) return;
        setInput('');
        addEntry({ id: uid(), kind: 'user', text: q });
        const history: ChatMessage[] = [...messages, { role: 'user', content: q }];
        setMessages(history);
        setSending(true);
        try {
            const { reply, items } = await askAssistant(history, detectLang(q), cats);
            if (reply) {
                addEntry({ id: uid(), kind: 'bot', text: reply });
                setMessages(prev => [...prev, { role: 'assistant', content: reply }]);
            }
            if (items.length) {
                // Eşleştir + AYNI ürünü tekille (çift kart/çift ekleme önle)
                const seen = new Set<string>();
                const results: { item: AIItem; product: Product | null }[] = [];
                for (const it of items) {
                    const product = matchProduct(it.name, products, it.category);
                    if (product) {
                        if (seen.has(product.barcode)) continue;   // aynı ürün → atla
                        seen.add(product.barcode);
                    }
                    results.push({ item: it, product });
                }
                addEntry({ id: uid(), kind: 'results', results });
            }
        } catch (e) {
            console.error(e);
            addEntry({ id: uid(), kind: 'bot', text: L('Şu an yanıt veremiyorum. Lütfen sonra tekrar dene. (AI servis/URL ayarını kontrol et.)', 'I can\'t respond right now. Please try again later. (Check the AI service/URL.)') });
        } finally {
            setSending(false);
        }
    };

    const addOne = async (p: Product) => {
        if (!user) { exitGuest(); return; }   // giriş yoksa → hesap açma ekranına yönlendir
        setAdded(prev => new Set(prev).add(p.barcode));
        await addToCart(p);
    };
    const addAll = async (results: { item: AIItem; product: Product | null }[]) => {
        if (!user) { exitGuest(); return; }   // giriş yoksa → hesap açma ekranına yönlendir
        const products = results.map(r => r.product).filter((p): p is Product => !!p);
        if (!products.length) return;
        const next = new Set(added);
        products.forEach(p => next.add(p.barcode));
        setAdded(next);
        await addManyToCart(products);
    };

    const renderResults = (results: { item: AIItem; product: Product | null }[]) => {
        const matched = results.filter(r => r.product);
        return (
            <View style={styles.resultsWrap}>
                {results.map((r, i) => r.product ? (
                    <View key={i} style={[styles.resultCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <Image source={r.product.imageUrl} style={styles.resultImg} contentFit="contain"
                            placeholder={undefined} />
                        <View style={{ flex: 1 }}>
                            <Text style={[styles.resultName, { color: colors.text }]} numberOfLines={1}>
                                {r.item.display || r.product.name}{r.item.qty ? `  ·  ${r.item.qty}` : ''}
                            </Text>
                            <Text style={[styles.resultSub, { color: colors.textSecondary }]} numberOfLines={1}>
                                {r.product.cheapestMarket || ''} · {L('en ucuz', 'cheapest')}
                            </Text>
                        </View>
                        <Text style={[styles.resultPrice, { color: colors.positive }]}>
                            {typeof r.product.cheapestPrice === 'number' ? `${r.product.cheapestPrice.toFixed(2)} TL` : ''}
                        </Text>
                        <TouchableOpacity
                            style={[styles.addBtn, { backgroundColor: added.has(r.product.barcode) ? colors.positive : colors.primary }]}
                            onPress={() => addOne(r.product!)}
                        >
                            <Text style={styles.addBtnText}>{added.has(r.product.barcode) ? '✓' : '＋'}</Text>
                        </TouchableOpacity>
                    </View>
                ) : (
                    <View key={i} style={[styles.resultCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <View style={[styles.resultImg, { alignItems: 'center', justifyContent: 'center' }]}><Text style={{ fontSize: 18 }}>🔍</Text></View>
                        <View style={{ flex: 1 }}>
                            <Text style={[styles.resultName, { color: colors.text }]} numberOfLines={1}>{r.item.display || r.item.name}{r.item.qty ? `  ·  ${r.item.qty}` : ''}</Text>
                            <Text style={[styles.resultSub, { color: colors.negative }]}>{L('markette bulunamadı', 'not found in markets')}</Text>
                        </View>
                    </View>
                ))}
                {matched.length > 0 && (
                    <View style={styles.resultsActions}>
                        <TouchableOpacity style={[styles.actBtn, { backgroundColor: colors.primary }]} onPress={() => addAll(results)}>
                            <Text style={styles.actBtnText}>🛒 {L('Tümünü sepete ekle', 'Add all to cart')}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.actBtn, { backgroundColor: colors.surfaceAlt }]} onPress={() => navigation.navigate('Cart')}>
                            <Text style={[styles.actBtnText, { color: colors.text }]}>{L('Sepete git', 'Go to cart')}</Text>
                        </TouchableOpacity>
                    </View>
                )}
            </View>
        );
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => goBackOrHome(navigation)} style={styles.backButton}>
                    <Text style={[styles.backButtonText, { color: colors.text }]}>←</Text>
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.text }]}>🤖 {L('Asistan', 'Assistant')}</Text>
                <View style={{ width: 40 }} />
            </View>

            <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}>
                <ScrollView
                    ref={scrollRef}
                    style={{ flex: 1 }}
                    contentContainerStyle={{ padding: 14, gap: 10 }}
                    onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
                    showsVerticalScrollIndicator={false}
                >
                    {thread.map(e => {
                        if (e.kind === 'results') return <View key={e.id}>{renderResults(e.results)}</View>;
                        const isUser = e.kind === 'user';
                        return (
                            <View key={e.id} style={[
                                styles.bubble,
                                isUser
                                    ? { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 4 }
                                    : { alignSelf: 'flex-start', backgroundColor: colors.surfaceAlt, borderBottomLeftRadius: 4 },
                            ]}>
                                <Text style={{ color: isUser ? '#fff' : colors.text, fontSize: 15, lineHeight: 21 }}>{e.text}</Text>
                            </View>
                        );
                    })}
                    {sending && (
                        <View style={[styles.bubble, { alignSelf: 'flex-start', backgroundColor: colors.surfaceAlt, flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
                            <ActivityIndicator size="small" color={colors.primary} />
                            <Text style={{ color: colors.textSecondary }}>{L('Yazıyor…', 'Typing…')}</Text>
                        </View>
                    )}
                </ScrollView>

                <View style={[styles.inputBar, { borderColor: colors.border, backgroundColor: colors.background }]}>
                    <TextInput
                        style={[styles.input, { backgroundColor: colors.surface, color: colors.text, borderColor: colors.border }]}
                        placeholder={L('Bir şey yaz…', 'Type something…')}
                        placeholderTextColor={colors.textSecondary}
                        value={input}
                        onChangeText={setInput}
                        onSubmitEditing={() => send(input)}
                        returnKeyType="send"
                        editable={!sending}
                    />
                    <TouchableOpacity style={[styles.send, { backgroundColor: colors.primary, opacity: sending ? 0.5 : 1 }]} onPress={() => send(input)} disabled={sending}>
                        <Text style={{ color: '#fff', fontSize: 18 }}>➤</Text>
                    </TouchableOpacity>
                </View>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10 },
    backButton: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
    backButtonText: { fontSize: 22, fontWeight: 'bold' },
    headerTitle: { fontSize: 18, fontWeight: 'bold' },
    bubble: { maxWidth: '88%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16 },
    resultsWrap: { alignSelf: 'stretch' },
    resultCard: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 12, borderWidth: 1, marginBottom: 8 },
    resultImg: { width: 44, height: 44, borderRadius: 8, backgroundColor: '#fff' },
    resultName: { fontSize: 14, fontWeight: '600' },
    resultSub: { fontSize: 12, marginTop: 2 },
    resultPrice: { fontSize: 14, fontWeight: '800', marginRight: 4 },
    addBtn: { width: 34, height: 34, borderRadius: 17, justifyContent: 'center', alignItems: 'center' },
    addBtnText: { color: '#fff', fontSize: 18, fontWeight: '700' },
    resultsActions: { flexDirection: 'row', gap: 8, marginTop: 4 },
    actBtn: { flex: 1, height: 42, borderRadius: 100, justifyContent: 'center', alignItems: 'center' },
    actBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
    inputBar: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderTopWidth: 1 },
    input: { flex: 1, height: 46, borderRadius: 23, borderWidth: 1, paddingHorizontal: 16, fontSize: 15 },
    send: { width: 46, height: 46, borderRadius: 23, justifyContent: 'center', alignItems: 'center' },
});
