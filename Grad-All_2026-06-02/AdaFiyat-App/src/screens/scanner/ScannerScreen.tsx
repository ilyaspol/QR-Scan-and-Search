import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Alert, Image, SafeAreaView, ActivityIndicator } from 'react-native';
import { Camera, CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { decodeBarcodeFromImage } from '../../services/imageBarcodeService';
import { useNavigation, useIsFocused } from '@react-navigation/native';
import { goBackOrHome } from '../../utils/navigation';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { fetchPricesFromFirebase } from '../../services/priceService';

export default function ScannerScreen() {
    const [permission, requestPermission] = useCameraPermissions();
    const [scanned, setScanned] = useState(false);
    const [notFoundBarcode, setNotFoundBarcode] = useState<string | null>(null);
    const [processing, setProcessing] = useState(false); // Galeri görseli okunuyor mu?
    const navigation = useNavigation();
    const { colors, theme } = useTheme();
    const { user } = useAuth();
    const { t } = useLanguage();
    const isFocused = useIsFocused(); // Track if screen is focused

    useEffect(() => {
        (async () => {
            if (!permission?.granted) {
                await requestPermission();
            }
        })();
    }, [permission]);

    // Reset scanned state when screen loses focus
    useEffect(() => {
        if (!isFocused) {
            setScanned(false);
            setNotFoundBarcode(null);
            setProcessing(false);
        }
    }, [isFocused]);

    const handleBarCodeScanned = async ({ type, data }: { type: string; data: string }) => {
        if (scanned) return;
        setScanned(true);

        try {
            // Barkodu OKUNDUĞU GİBİ kullan. Olası biçim farklılıkları (UPC-A <-> EAN-13,
            // başında sıfır vb.) artık veritabanı tarafında (fetchPricesFromFirebase)
            // tüm adaylar denenerek çözülüyor. Burada barkodu DEĞİŞTİRMEK, web ile aynı
            // değeri saklayan kayıtlarda eşleşmeyi bozuyordu.
            const scannedBarcode = String(data).trim();

            console.log(`SCANNED BARCODE: [${data}] -> [${scannedBarcode}], type: ${type}`);

            // OPTIMIZATION: Check Firebase first (faster + our data)
            const firebaseData = await fetchPricesFromFirebase(scannedBarcode);

            let product;

            // Ürün veritabanında kayıtlıysa (adı varsa) bulundu say. Fiyat listesi boş
            // olsa bile ürün detayını güvenle açabilmek için alanları korumalı doldur.
            if (firebaseData.name) {
                const prices = firebaseData.prices || [];
                product = {
                    barcode: scannedBarcode,
                    name: firebaseData.name,
                    brand: firebaseData.brand || 'Unknown Brand',
                    marketPrices: prices,
                    cheapestPrice: prices[0]?.price ?? 0,
                    cheapestMarket: prices[0]?.market ?? '',
                    price: prices[0]?.price ?? 0,
                    supermarket: prices[0]?.market ?? '',
                    imageUrl: firebaseData.imageUrl || undefined,
                } as any;
            }

            if (product) {
                // Navigate to product details screen
                (navigation as any).navigate('ProductDetails', { product });

                // Reset scanned after a delay to allow re-scanning
                setTimeout(() => setScanned(false), 2000);
            } else {
                // Ürün bulunamadı → mesajı göster ve taramayı DURDUR.
                // scanned=true kaldığı için kamera tekrar tekrar okumaya çalışmaz;
                // kullanıcı "Tekrar Tara"ya basınca devam eder.
                setNotFoundBarcode(scannedBarcode);
            }
        } catch (error) {
            console.error('Scan error:', error);
            setScanned(false);
        }
    };

    // "Tekrar Tara" → bulunamadı mesajını kapat ve taramayı yeniden başlat
    const scanAgain = () => {
        setNotFoundBarcode(null);
        setScanned(false);
    };

    const pickImage = async () => {
        if (processing) return; // Halihazırda bir görsel işleniyorsa tekrar başlatma

        // Request permission to access gallery
        const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();

        if (permissionResult.granted === false) {
            console.log('Camera roll permission denied');
            return;
        }

        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true, // kırpma özelliği korunuyor
            quality: 1,
        });

        if (result.canceled) return;

        const uri = result.assets?.[0]?.uri;
        if (!uri) return;

        // "Okunuyor…" göstergesini hemen aç (çözümleme JS'te sürdüğü için kullanıcı beklerken geri bildirim alır)
        setProcessing(true);
        try {
            // Seçilen (ve kırpılan) görseldeki barkodu platformdan bağımsız (iOS dahil)
            // saf JS ile çöz, ardından kamera taramasıyla AYNI eşleştirme akışına yönlendir.
            const scan = await decodeBarcodeFromImage(uri);

            if (scan && scan.data) {
                // setScanned'i sıfırla ki galeriden gelen okuma işlensin
                setScanned(false);
                await handleBarCodeScanned({ type: scan.type, data: scan.data });
            } else {
                Alert.alert(t('gallery'), t('noBarcodeInImage'));
            }
        } catch (error) {
            console.error('Gallery scan error:', error);
            Alert.alert(t('gallery'), t('noBarcodeInImage'));
        } finally {
            setProcessing(false);
        }
    };

    if (!permission) {
        return <View style={styles.container} />;
    }

    if (!permission.granted) {
        return (
            <View style={styles.container}>
                <Text style={{ textAlign: 'center', color: colors.text }}>{t('cameraPermissionMsg')}</Text>
                <TouchableOpacity onPress={requestPermission} style={styles.permissionButton}>
                    <Text style={styles.permissionButtonText}>{t('grantPermission')}</Text>
                </TouchableOpacity>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            {isFocused ? (
                <CameraView
                    style={styles.camera}
                    facing="back"
                    autofocus="on"
                    mode="picture"
                    onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
                    barcodeScannerSettings={{
                        barcodeTypes: [
                            "qr",
                            "ean13",
                            "ean8",
                            "upc_e",
                            "upc_a",
                            "code128",
                            "code39",
                            "code93",
                            "codabar",
                            "itf14",
                            "pdf417",
                        ],
                    }}
                >
                    <SafeAreaView style={styles.overlay}>
                        {/* Header */}
                        <View style={styles.header}>
                            <TouchableOpacity onPress={() => goBackOrHome(navigation)} style={styles.backButton}>
                                <Text style={styles.backButtonText}>✕</Text>
                            </TouchableOpacity>
                            <Text style={styles.headerTitle}>{t('scanBarcodeHeader')}</Text>
                            <View style={{ width: 40 }} />
                        </View>

                        {/* Scanner Frame with Corner Guides */}
                        <View style={styles.scannerFrameContainer}>
                            <View style={styles.targetingBox}>
                                {/* Corner Guides */}
                                <View style={[styles.corner, styles.topLeft]} />
                                <View style={[styles.corner, styles.topRight]} />
                                <View style={[styles.corner, styles.bottomLeft]} />
                                <View style={[styles.corner, styles.bottomRight]} />

                                {/* Center Focus Point */}
                                <View style={styles.centerFocus}>
                                    <View style={styles.focusPoint} />
                                </View>
                            </View>
                            <Text style={styles.scannerText}>{t('scanInstruction')}</Text>
                            <Text style={styles.scannerSubtext}>{t('scanSubtext')}</Text>
                        </View>

                        {/* Not Found Message Overlay */}
                        {notFoundBarcode && (
                            <View style={styles.notFoundOverlay}>
                                <View style={[styles.notFoundBox, { backgroundColor: '#FF3B30' }]}>
                                    <Text style={styles.notFoundIcon}>❌</Text>
                                    <Text style={styles.notFoundTitle}>{t('productNotFound')}</Text>
                                    <Text style={styles.notFoundBarcode}>{t('barcodePrefix')}{notFoundBarcode}</Text>
                                    <Text style={styles.notFoundMessage}>{t('productNotRegistered')}</Text>
                                    <View style={styles.notFoundActions}>
                                        <TouchableOpacity style={styles.scanAgainBtn} onPress={scanAgain} activeOpacity={0.8}>
                                            <Text style={styles.scanAgainText}>🔄 {t('scanAgain')}</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity style={styles.scanAgainBtn} onPress={() => (navigation as any).navigate('Home')} activeOpacity={0.8}>
                                            <Text style={styles.scanAgainText}>🏠 {t('backToHome')}</Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            </View>
                        )}

                        {/* Galeri görseli okunurken gösterilen "okunuyor…" katmanı */}
                        {processing && (
                            <View style={styles.processingOverlay}>
                                <View style={styles.processingBox}>
                                    <ActivityIndicator size="large" color="#fff" />
                                    <Text style={styles.processingText}>{t('scanningImage')}</Text>
                                </View>
                            </View>
                        )}

                        {/* Bottom Actions */}
                        <View style={styles.bottomBar}>
                            <TouchableOpacity
                                onPress={pickImage}
                                style={[styles.galleryButton, processing && { opacity: 0.5 }]}
                                disabled={processing}
                            >
                                <Image
                                    source={require('../../../assets/gallery-icon.png')}
                                    style={[styles.galleryIconImage, { tintColor: 'white' }]}
                                    resizeMode="contain"
                                />
                                <Text style={styles.galleryText}>{t('gallery')}</Text>
                            </TouchableOpacity>
                        </View>
                    </SafeAreaView>
                </CameraView>
            ) : (
                // Show black screen when not focused (camera will be released)
                <View style={styles.camera} />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: 'black',
    },
    camera: {
        flex: 1,
    },
    overlay: {
        flex: 1,
        justifyContent: 'space-between',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 16,
        backgroundColor: 'rgba(0,0,0,0.3)',
    },
    backButton: {
        padding: 10,
        backgroundColor: 'rgba(255,255,255,0.2)',
        borderRadius: 20,
        width: 40,
        height: 40,
        justifyContent: 'center',
        alignItems: 'center',
    },
    backButtonText: {
        color: 'white',
        fontSize: 18,
        fontWeight: 'bold',
    },
    headerTitle: {
        color: 'white',
        fontSize: 18,
        fontWeight: '600',
    },
    scannerFrameContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    targetingBox: {
        width: 280,
        height: 280,
        position: 'relative',
    },
    corner: {
        position: 'absolute',
        width: 40,
        height: 40,
        borderColor: '#00FF00',
        borderWidth: 4,
    },
    topLeft: {
        top: 0,
        left: 0,
        borderRightWidth: 0,
        borderBottomWidth: 0,
    },
    topRight: {
        top: 0,
        right: 0,
        borderLeftWidth: 0,
        borderBottomWidth: 0,
    },
    bottomLeft: {
        bottom: 0,
        left: 0,
        borderRightWidth: 0,
        borderTopWidth: 0,
    },
    bottomRight: {
        bottom: 0,
        right: 0,
        borderLeftWidth: 0,
        borderTopWidth: 0,
    },
    centerFocus: {
        position: 'absolute',
        top: '50%',
        left: '50%',
        transform: [{ translateX: -25 }, { translateY: -25 }],
    },
    focusPoint: {
        width: 50,
        height: 50,
        borderRadius: 25,
        borderWidth: 2,
        borderColor: '#00FF00',
        backgroundColor: 'rgba(0, 255, 0, 0.1)',
    },
    scannerText: {
        color: 'white',
        fontSize: 16,
        marginTop: 30,
        textAlign: 'center',
        backgroundColor: 'rgba(0,0,0,0.5)',
        padding: 12,
        borderRadius: 8,
    },
    scannerSubtext: {
        color: 'rgba(255,255,255,0.7)',
        fontSize: 12,
        marginTop: 8,
        textAlign: 'center',
    },
    notFoundOverlay: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(0,0,0,0.7)',
    },
    processingOverlay: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(0,0,0,0.7)',
    },
    processingBox: {
        padding: 30,
        borderRadius: 16,
        alignItems: 'center',
        backgroundColor: 'rgba(0,0,0,0.85)',
    },
    processingText: {
        color: 'white',
        fontSize: 16,
        fontWeight: '600',
        marginTop: 16,
    },
    notFoundBox: {
        padding: 30,
        borderRadius: 16,
        alignItems: 'center',
        maxWidth: '80%',
    },
    notFoundIcon: {
        fontSize: 48,
        marginBottom: 12,
    },
    notFoundTitle: {
        color: 'white',
        fontSize: 20,
        fontWeight: 'bold',
        marginBottom: 12,
    },
    notFoundBarcode: {
        color: 'white',
        fontSize: 18,
        fontWeight: '600',
        marginBottom: 8,
        letterSpacing: 1,
    },
    notFoundMessage: {
        color: 'rgba(255,255,255,0.9)',
        fontSize: 14,
        textAlign: 'center',
    },
    notFoundActions: {
        marginTop: 20,
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: 12,
    },
    scanAgainBtn: {
        backgroundColor: 'white',
        paddingHorizontal: 24,
        paddingVertical: 12,
        borderRadius: 100,
    },
    scanAgainText: {
        color: '#FF3B30',
        fontSize: 15,
        fontWeight: '700',
    },
    bottomBar: {
        padding: 30,
        paddingBottom: 50,
        flexDirection: 'row',
        justifyContent: 'flex-start', // Align to left as requested
    },
    galleryButton: {
        alignItems: 'center',
        justifyContent: 'center',
        width: 80,
    },
    galleryIconImage: {
        width: 32,
        height: 32,
        marginBottom: 4,
    },
    galleryText: {
        color: 'white',
        fontSize: 12,
    },
    permissionButton: {
        backgroundColor: '#007AFF',
        padding: 16,
        borderRadius: 8,
        marginTop: 20,
        marginHorizontal: 40,
    },
    permissionButtonText: {
        color: 'white',
        textAlign: 'center',
        fontSize: 16,
        fontWeight: '600',
    },
});
