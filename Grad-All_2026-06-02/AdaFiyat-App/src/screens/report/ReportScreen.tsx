import React, { useState } from 'react';
import {
    View,
    Text,
    StyleSheet,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    Alert,
    TouchableOpacity,
} from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { goBackOrHome } from '../../utils/navigation';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { submitReport } from '../../services/reportService';

type ReportScreenProps = {
    navigation: NativeStackNavigationProp<any>;
    route?: any;
};

export const ReportScreen: React.FC<ReportScreenProps> = ({ navigation, route }) => {
    const [barcode, setBarcode] = useState(route?.params?.barcode || '');
    const [correctPrice, setCorrectPrice] = useState('');
    const [storeName, setStoreName] = useState('');
    const [loading, setLoading] = useState(false);
    const [errors, setErrors] = useState({
        barcode: '',
        correctPrice: '',
        storeName: '',
    });

    const { colors } = useTheme();
    const { t } = useLanguage();

    const validateForm = (): boolean => {
        let valid = true;
        const newErrors = { barcode: '', correctPrice: '', storeName: '' };

        // Barcode validation
        if (!barcode.trim()) {
            newErrors.barcode = 'Barcode is required';
            valid = false;
        } else if (!/^\d+$/.test(barcode.trim())) {
            newErrors.barcode = 'Barcode must contain only numbers';
            valid = false;
        }

        // Price validation
        if (!correctPrice.trim()) {
            newErrors.correctPrice = 'Price is required';
            valid = false;
        } else {
            const price = parseFloat(correctPrice);
            if (isNaN(price) || price <= 0) {
                newErrors.correctPrice = 'Please enter a valid price';
                valid = false;
            }
        }

        // Store name validation
        if (!storeName.trim()) {
            newErrors.storeName = 'Store name is required';
            valid = false;
        } else if (storeName.trim().length < 2) {
            newErrors.storeName = 'Store name must be at least 2 characters';
            valid = false;
        }

        setErrors(newErrors);
        return valid;
    };

    const handleSubmit = async () => {
        if (!validateForm()) {
            return;
        }

        setLoading(true);
        try {
            await submitReport({
                barcode: barcode.trim(),
                correctPrice: parseFloat(correctPrice),
                storeName: storeName.trim(),
            });

            Alert.alert(
                'Report Submitted',
                'Thank you! Your report has been submitted successfully. We will review it soon.',
                [
                    {
                        text: 'OK',
                        onPress: () => {
                            // Clear form
                            setBarcode('');
                            setCorrectPrice('');
                            setStoreName('');
                            // Navigate back
                            goBackOrHome(navigation);
                        },
                    },
                ]
            );
        } catch (error: any) {
            Alert.alert('Error', error.message || 'Failed to submit report. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <KeyboardAvoidingView
            style={[styles.container, { backgroundColor: colors.background }]}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
            <ScrollView
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
            >
                {/* Header */}
                <View style={styles.header}>
                    <TouchableOpacity
                        onPress={() => goBackOrHome(navigation)}
                        style={[styles.backButton, { backgroundColor: colors.surface }]}
                    >
                        <Text style={[styles.backButtonText, { color: colors.text }]}>←</Text>
                    </TouchableOpacity>
                    <Text style={[styles.title, { color: colors.text }]}>{t('reportTitle')}</Text>
                    <View style={styles.placeholder} />
                </View>

                {/* Description */}
                <View style={styles.descriptionContainer}>
                    <Text style={[styles.description, { color: colors.textSecondary }]}>
                        {t('reportDesc')}
                    </Text>
                </View>

                {/* Form */}
                <View style={styles.form}>
                    <Input
                        label={t('barcodeLabel')}
                        value={barcode}
                        onChangeText={(text) => {
                            setBarcode(text);
                            setErrors({ ...errors, barcode: '' });
                        }}
                        placeholder={t('barcodePlaceholder')}
                        keyboardType="numeric"
                        error={errors.barcode}
                    />

                    <Input
                        label={t('priceLabel')}
                        value={correctPrice}
                        onChangeText={(text) => {
                            setCorrectPrice(text);
                            setErrors({ ...errors, correctPrice: '' });
                        }}
                        placeholder={t('pricePlaceholder')}
                        keyboardType="decimal-pad"
                        error={errors.correctPrice}
                    />

                    <Input
                        label={t('storeLabel')}
                        value={storeName}
                        onChangeText={(text) => {
                            setStoreName(text);
                            setErrors({ ...errors, storeName: '' });
                        }}
                        placeholder={t('storePlaceholder')}
                        autoCapitalize="words"
                        error={errors.storeName}
                    />

                    <Button
                        title={t('submitReport')}
                        onPress={handleSubmit}
                        loading={loading}
                        style={styles.submitButton}
                    />
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    scrollContent: {
        flexGrow: 1,
        paddingHorizontal: 24,
    },
    header: {
        marginTop: 60,
        marginBottom: 24,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    backButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: {
            width: 0,
            height: 2,
        },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
    },
    backButtonText: {
        fontSize: 24,
        fontWeight: 'bold',
    },
    placeholder: {
        width: 40,
    },
    title: {
        fontSize: 20,
        fontWeight: 'bold',
        flex: 1,
        textAlign: 'center',
    },
    descriptionContainer: {
        marginBottom: 32,
        paddingHorizontal: 8,
    },
    description: {
        fontSize: 14,
        lineHeight: 22,
        textAlign: 'center',
    },
    form: {
        flex: 1,
    },
    submitButton: {
        marginTop: 24,
        marginBottom: 40,
        borderRadius: 12,
        shadowColor: '#3B82F6',
        shadowOffset: {
            width: 0,
            height: 4,
        },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 6,
    },
});
