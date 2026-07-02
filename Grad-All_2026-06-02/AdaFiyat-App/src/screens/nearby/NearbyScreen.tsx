import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    SafeAreaView,
    FlatList,
    ActivityIndicator,
    Alert,
    Platform,
    Linking
} from 'react-native';
import MapView, { Marker, PROVIDER_DEFAULT } from 'react-native-maps';
import * as Location from 'expo-location';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { goBackOrHome } from '../../utils/navigation';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';

type NearbyScreenProps = {
    navigation: NativeStackNavigationProp<any>;
};

// Market şubeleri ve konumları (Harita için)
const MARKET_BRANCHES = [
    // METROPOL
    { marketId: 'metropol', name: 'Metropol', branch: 'Metropol Lefkoşa (Taşkınköy)', address: 'Şht. Kemal Ünal Caddesi No:115, Taşkınköy, Lefkoşa', latitude: 35.1935, longitude: 33.3540, hours: '08:00 - 22:00' },
    { marketId: 'metropol', name: 'Metropol', branch: 'Metropol Girne (Karakum)', address: 'Uğur Mumcu Caddesi No:23, Karakum, Girne', latitude: 35.3415, longitude: 33.3265, hours: '08:00 - 22:00' },

    // MACRO
    { marketId: 'macro', name: 'Macro', branch: 'Macro Lefkoşa', address: 'Şht. Mustafa Ahmet Ruso Caddesi, Lefkoşa', latitude: 35.1870, longitude: 33.3590, hours: '09:00 - 22:00' },
    { marketId: 'macro', name: 'Macro', branch: 'Macro Girne', address: 'Ecevit Caddesi, Girne', latitude: 35.3355, longitude: 33.3195, hours: '09:00 - 22:00' },
    { marketId: 'macro', name: 'Macro', branch: 'Macro Mağusa', address: 'Salamis Yolu, Gazimağusa', latitude: 35.1280, longitude: 33.9370, hours: '09:00 - 22:00' },
    { marketId: 'macro', name: 'Macro', branch: 'Macro Güzelyurt', address: 'Ecevit Caddesi, Güzelyurt', latitude: 35.1990, longitude: 32.9930, hours: '09:00 - 21:00' },
    { marketId: 'macro', name: 'Macro', branch: 'Macro Gönyeli', address: 'Gönyeli Ana Cadde, Gönyeli, Lefkoşa', latitude: 35.2078, longitude: 33.3352, hours: '09:00 - 22:00' },
    { marketId: 'macro', name: 'Macro', branch: 'Macro İskele', address: 'İskele Merkez, İskele', latitude: 35.2860, longitude: 33.8870, hours: '09:00 - 21:00' },

    // DIMA
    { marketId: 'dima', name: 'Dima', branch: 'Dima Discount Göçmenköy', address: 'Nidai Cabacaba Sokak, Göçmenköy, Lefkoşa', latitude: 35.1960, longitude: 33.3385, hours: '08:00 - 22:00' },
    { marketId: 'dima', name: 'Dima', branch: 'Dima Discount Çatalköy', address: 'Çatalköy Ana Cadde, Çatalköy, Girne', latitude: 35.3330, longitude: 33.3750, hours: '08:00 - 22:00' },
    { marketId: 'dima', name: 'Dima', branch: 'Dima Discount Alsancak', address: 'Alsancak Ana Cadde, Alsancak, Girne', latitude: 35.3480, longitude: 33.2780, hours: '08:00 - 22:00' },

    // ERÜLKÜ
    { marketId: 'erulku', name: 'Erülkü', branch: 'Erülkü Süpermarket (Demirhan)', address: 'Gazimağusa-Lefkoşa Anayolu, Demirhan, KKTC', latitude: 35.2201, longitude: 33.4688, hours: '08:00 - 21:30' },

    // ÜNİMAR
    { marketId: 'unimar', name: 'Ünimar', branch: 'Ünimar Merkez (Organize Sanayi)', address: 'Büyük Organize Sanayi Bölgesi, Yeni Hastane Yolu, Gazimağusa', latitude: 35.1421, longitude: 33.9044, hours: '07:00 - 22:00' },
    { marketId: 'unimar', name: 'Ünimar', branch: 'Ünimar CityMall', address: 'Şht. İbrahim Kazım Cad. City Mall AVM, Gazimağusa', latitude: 35.1260, longitude: 33.9208, hours: '07:00 - 22:00' },
    { marketId: 'unimar', name: 'Ünimar', branch: 'Ünimar Maraş', address: 'Ziya Gökalp Cad. Can Bulat Mah. No:8, Maraş, Gazimağusa', latitude: 35.1146, longitude: 33.9400, hours: '07:00 - 22:00' },
    { marketId: 'unimar', name: 'Ünimar', branch: 'Ünimar İskele', address: 'Dt. Temel Zeki Cad. Avkıran Center, İskele', latitude: 35.2789, longitude: 33.8964, hours: '07:00 - 23:00' },
];

// Haversine Mesafe Formülü
function haversineDistance(lat1: number, lng1: number, lat2: number, lng2: number) {
    const R = 6371; // Dünya yarıçapı (km)
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export const NearbyScreen: React.FC<NearbyScreenProps> = ({ navigation }) => {
    const { colors } = useTheme();
    const { t } = useLanguage();

    const [location, setLocation] = useState<{ latitude: number; longitude: number } | null>(null);
    const [loading, setLoading] = useState<boolean>(true);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    const [region, setRegion] = useState({
        latitude: 35.1935, // Lefkoşa Merkez varsayılan
        longitude: 33.3540,
        latitudeDelta: 0.12,
        longitudeDelta: 0.12,
    });

    useEffect(() => {
        (async () => {
            setLoading(true);
            try {
                let { status } = await Location.requestForegroundPermissionsAsync();
                if (status !== 'granted') {
                    setErrorMsg(
                        t('nearbyTitle').includes('Yakınım') 
                            ? 'Konum erişim izni reddedildi. Varsayılan konum gösteriliyor.' 
                            : 'Location permission denied. Showing default location.'
                    );
                    // Varsayılan konum
                    setLocation({ latitude: 35.1935, longitude: 33.3540 });
                    return;
                }

                let loc = await Location.getCurrentPositionAsync({
                    accuracy: Location.Accuracy.Balanced,
                });
                
                let coords = {
                    latitude: loc.coords.latitude,
                    longitude: loc.coords.longitude
                };

                // Eğer simülatör varsayılan olarak ABD'yi (San Francisco vs) gösteriyorsa 
                // Kuzey Kıbrıs konumunu (Lefkoşa) varsayılan olarak ata
                if (coords.longitude < 0) {
                    coords = { latitude: 35.1935, longitude: 33.3540 };
                }

                setLocation(coords);
                setRegion({
                    ...coords,
                    latitudeDelta: 0.08,
                    longitudeDelta: 0.08
                });
            } catch (error) {
                console.error("Location error: ", error);
                setErrorMsg(
                    t('nearbyTitle').includes('Yakınım') 
                        ? 'Konum bilgisi alınamadı. Varsayılan konum gösteriliyor.' 
                        : 'Could not retrieve location. Showing default.'
                );
                setLocation({ latitude: 35.1935, longitude: 33.3540 });
            } finally {
                setLoading(false);
            }
        })();
    }, []);

    // Kullanıcı konumuna göre sıralanmış şubeler listesi
    const sortedBranches = React.useMemo(() => {
        if (!location) return [];

        return MARKET_BRANCHES.map((b, idx) => {
            const birdDistance = haversineDistance(location.latitude, location.longitude, b.latitude, b.longitude);
            // Web sitesiyle aynı şekilde yol dolambaç katsayısı (1.4x) uyguluyoruz
            const roadDistance = birdDistance * 1.4;
            const walkMin = Math.round(roadDistance * 12);
            const driveMin = Math.max(1, Math.round(
                roadDistance <= 5
                    ? (roadDistance / 40) * 60
                    : ((5 / 40) + ((roadDistance - 5) / 65)) * 60
            ));

            return {
                id: `${b.marketId}-${idx}`,
                ...b,
                distanceVal: roadDistance,
                distanceStr: roadDistance < 1 
                    ? `${(roadDistance * 1000).toFixed(0)}m` 
                    : `${roadDistance.toFixed(1)} km`,
                walkMin,
                driveMin
            };
        }).sort((a, b) => a.distanceVal - b.distanceVal);
    }, [location]);

    const openDirections = (lat: number, lng: number) => {
        const url = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
        Linking.openURL(url);
    };

    const renderMarket = ({ item, index }: { item: any; index: number }) => (
        <TouchableOpacity 
            style={[
                styles.marketCard, 
                { backgroundColor: colors.surface, borderColor: colors.border },
                index === 0 && { borderWidth: 2, borderColor: colors.primary }
            ]}
            onPress={() => openDirections(item.latitude, item.longitude)}
            activeOpacity={0.7}
        >
            <View style={styles.marketInfo}>
                <View style={styles.marketHeader}>
                    <Text style={styles.marketIcon}>🏪</Text>
                    <Text style={[styles.marketName, { color: colors.text }]}>{item.branch}</Text>
                </View>
                <Text style={[styles.marketAddress, { color: colors.textSecondary }]}>{item.address}</Text>
                <Text style={[styles.marketHours, { color: colors.textSecondary }]}>⏱️ {item.hours}</Text>
                <Text style={[styles.timeEstimate, { color: colors.textSecondary }]}>
                    🚶 {item.walkMin} dk  ·  🚗 {item.driveMin} dk
                </Text>
            </View>
            <View style={styles.rightAction}>
                <View style={[styles.distanceBadge, { backgroundColor: colors.primary + '15' }]}>
                    <Text style={[styles.distanceText, { color: colors.primary }]}>{item.distanceStr}</Text>
                </View>
                <View style={[styles.navButton, { backgroundColor: colors.primary }]}>
                    <Text style={styles.navButtonText}>📍 {t('nearbyTitle').includes('Yakınım') ? 'Yol Tarifi' : 'Directions'}</Text>
                </View>
            </View>
        </TouchableOpacity>
    );

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => goBackOrHome(navigation)} style={styles.backButton}>
                    <Text style={[styles.backButtonText, { color: colors.text }]}>←</Text>
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.text }]}>{t('nearbyTitle')}</Text>
                <View style={{ width: 40 }} />
            </View>

            {/* Error/Warning Message */}
            {errorMsg && (
                <View style={[styles.warningBanner, { backgroundColor: colors.negative + '10' }]}>
                    <Text style={[styles.warningText, { color: colors.negative }]}>⚠️ {errorMsg}</Text>
                </View>
            )}

            {loading ? (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color={colors.primary} />
                    <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
                        {t('nearbyTitle').includes('Yakınım') ? 'Konum hesaplanıyor...' : 'Calculating location...'}
                    </Text>
                </View>
            ) : (
                <>
                    {/* Map */}
                    <View style={[styles.mapContainer, { borderColor: colors.border }]}>
                        <MapView
                            style={styles.map}
                            provider={PROVIDER_DEFAULT}
                            region={region}
                            onRegionChangeComplete={setRegion}
                        >
                            {/* User Marker */}
                            {location && !errorMsg && (
                                <Marker
                                    coordinate={location}
                                    title={t('nearbyTitle').includes('Yakınım') ? 'Konumunuz' : 'Your Location'}
                                    pinColor="blue"
                                />
                            )}
                            {/* Market Markers */}
                            {sortedBranches.map((market) => (
                                <Marker
                                    key={market.id}
                                    coordinate={{ latitude: market.latitude, longitude: market.longitude }}
                                    title={market.branch}
                                    description={market.distanceStr}
                                />
                            ))}
                        </MapView>
                    </View>

                    {/* List */}
                    <View style={styles.listContainer}>
                        <Text style={[styles.listTitle, { color: colors.text }]}>{t('nearbyDesc')}</Text>
                        <FlatList
                            data={sortedBranches}
                            renderItem={renderMarket}
                            keyExtractor={item => item.id}
                            showsVerticalScrollIndicator={false}
                            contentContainerStyle={styles.listContent}
                        />
                    </View>
                </>
            )}
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 16,
        paddingTop: Platform.OS === 'android' ? 36 : 8,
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
    warningBanner: {
        marginHorizontal: 16,
        padding: 12,
        borderRadius: 8,
        marginBottom: 8,
    },
    warningText: {
        fontSize: 13,
        textAlign: 'center',
        fontWeight: '500',
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    loadingText: {
        marginTop: 12,
        fontSize: 14,
    },
    mapContainer: {
        height: 220,
        marginHorizontal: 16,
        borderRadius: 16,
        overflow: 'hidden',
        borderWidth: 1,
        marginBottom: 16,
    },
    map: {
        width: '100%',
        height: '100%',
    },
    listContainer: {
        flex: 1,
        paddingHorizontal: 16,
    },
    listTitle: {
        fontSize: 15,
        marginBottom: 16,
        fontWeight: '500',
    },
    listContent: {
        paddingBottom: 24,
    },
    marketCard: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 16,
        borderRadius: 12,
        marginBottom: 12,
        borderWidth: 1,
    },
    marketInfo: {
        flex: 1,
        marginRight: 12,
    },
    marketHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 4,
    },
    marketIcon: {
        fontSize: 18,
        marginRight: 8,
    },
    marketName: {
        fontSize: 15,
        fontWeight: 'bold',
    },
    marketAddress: {
        fontSize: 12,
        paddingLeft: 26,
        marginBottom: 2,
    },
    marketHours: {
        fontSize: 11,
        paddingLeft: 26,
        marginBottom: 4,
    },
    timeEstimate: {
        fontSize: 11,
        paddingLeft: 26,
        fontWeight: '500',
    },
    rightAction: {
        alignItems: 'flex-end',
        justifyContent: 'center',
    },
    distanceBadge: {
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 8,
        marginBottom: 8,
    },
    distanceText: {
        fontSize: 13,
        fontWeight: 'bold',
    },
    navButton: {
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 8,
    },
    navButtonText: {
        color: 'white',
        fontSize: 11,
        fontWeight: 'bold',
    },
});
