import React, { useState, useCallback } from 'react';
import {
    StyleSheet, Text, View, ScrollView, SafeAreaView, TouchableOpacity, ActivityIndicator
} from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { goBackOrHome } from '../../utils/navigation';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { getUserReports } from '../../services/reportService';
import { Report } from '../../types/report.types';

export default function MyReportsScreen() {
    const navigation = useNavigation<any>();
    const { colors } = useTheme();
    const { language } = useLanguage();
    const L = (tr: string, en: string) => (language === 'en' ? en : tr);

    const [reports, setReports] = useState<Report[] | null>(null);
    const [error, setError] = useState(false);

    const load = useCallback(async () => {
        setError(false);
        setReports(null);
        try {
            setReports(await getUserReports());
        } catch (e) {
            console.error('My reports load error:', e);
            setError(true);
            setReports([]);
        }
    }, []);

    useFocusEffect(useCallback(() => { load(); }, [load]));

    const statusInfo = (s: string) => {
        if (s === 'resolved' || s === 'approved') return { label: L('Çözüldü', 'Resolved'), color: colors.positive };
        if (s === 'reviewed') return { label: L('İncelendi', 'Reviewed'), color: colors.primary };
        if (s === 'rejected') return { label: L('Reddedildi', 'Rejected'), color: colors.negative };
        return { label: L('Beklemede', 'Pending'), color: '#C9920B' };
    };

    const header = (
        <View style={styles.header}>
            <TouchableOpacity onPress={() => goBackOrHome(navigation)} style={styles.backButton}>
                <Text style={[styles.backButtonText, { color: colors.text }]}>←</Text>
            </TouchableOpacity>
            <Text style={[styles.headerTitle, { color: colors.text }]}>{L('Raporlarım', 'My Reports')}</Text>
            <View style={{ width: 40 }} />
        </View>
    );

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            {header}
            {reports === null ? (
                <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>
            ) : reports.length === 0 ? (
                <View style={styles.center}>
                    <Text style={styles.emptyIcon}>📝</Text>
                    <Text style={[styles.emptyTitle, { color: colors.text }]}>
                        {error ? L('Veriler yüklenemedi', 'Could not load data') : L('Henüz rapor yok', 'No reports yet')}
                    </Text>
                    <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>
                        {error
                            ? L('Lütfen daha sonra tekrar dene.', 'Please try again later.')
                            : L('Bir üründe hatalı fiyat bildirdiğinde raporların burada listelenir.', 'When you report an incorrect price, your reports appear here.')}
                    </Text>
                </View>
            ) : (
                <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
                    {reports.map(r => {
                        const st = statusInfo(r.status);
                        const date = r.createdAt
                            ? r.createdAt.toLocaleDateString(language === 'en' ? 'en-GB' : 'tr-TR', { day: '2-digit', month: 'short', year: 'numeric' })
                            : '';
                        return (
                            <View key={r.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                                <View style={styles.cardTop}>
                                    <Text style={[styles.barcode, { color: colors.text }]} numberOfLines={1}>
                                        {L('Barkod', 'Barcode')}: {r.barcode}
                                    </Text>
                                    <View style={[styles.badge, { backgroundColor: st.color + '22' }]}>
                                        <Text style={[styles.badgeText, { color: st.color }]}>{st.label}</Text>
                                    </View>
                                </View>
                                <View style={styles.metaRow}>
                                    <Text style={[styles.meta, { color: colors.textSecondary }]}>🏪 {L('Market', 'Store')}: <Text style={{ color: colors.text, fontWeight: '600' }}>{r.storeName}</Text></Text>
                                    <Text style={[styles.meta, { color: colors.textSecondary }]}>💵 {L('Bildirilen', 'Reported')}: <Text style={{ color: colors.positive, fontWeight: '700' }}>{r.correctPrice?.toFixed(2)} TL</Text></Text>
                                </View>
                                {date ? <Text style={[styles.date, { color: colors.textSecondary }]}>📅 {date}</Text> : null}
                            </View>
                        );
                    })}
                </ScrollView>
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
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
    emptyIcon: { fontSize: 52, marginBottom: 12 },
    emptyTitle: { fontSize: 18, fontWeight: '700', marginBottom: 6 },
    emptyDesc: { fontSize: 13, textAlign: 'center', lineHeight: 19 },
    card: { borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 10 },
    cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 8 },
    barcode: { fontSize: 14, fontWeight: '700', flex: 1 },
    badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
    badgeText: { fontSize: 12, fontWeight: '700' },
    metaRow: { gap: 4 },
    meta: { fontSize: 13 },
    date: { fontSize: 12, marginTop: 8 },
});
