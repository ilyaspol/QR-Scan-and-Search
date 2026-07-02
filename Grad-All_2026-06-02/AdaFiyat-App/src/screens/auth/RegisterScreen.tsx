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
    Image,
    SafeAreaView,
} from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';

type AuthStackParamList = {
    Register: undefined;
    Login: undefined;
};

type RegisterScreenProps = {
    navigation: NativeStackNavigationProp<AuthStackParamList, 'Register'>;
};

export const RegisterScreen: React.FC<RegisterScreenProps> = ({ navigation }) => {
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [errors, setErrors] = useState({
        firstName: '',
        lastName: '',
        email: '',
        password: '',
        confirmPassword: '',
    });

    const { register, enterAsGuest } = useAuth();
    const { theme, toggleTheme, colors } = useTheme();
    const { t, language, toggleLanguage } = useLanguage();

    const validateForm = (): boolean => {
        let valid = true;
        const newErrors = { firstName: '', lastName: '', email: '', password: '', confirmPassword: '' };

        if (!firstName.trim()) { newErrors.firstName = t('errFirstNameRequired'); valid = false; }
        if (!lastName.trim()) { newErrors.lastName = t('errLastNameRequired'); valid = false; }

        // Email validation
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!email.trim()) {
            newErrors.email = t('errEmailRequired');
            valid = false;
        } else if (!emailRegex.test(email)) {
            newErrors.email = t('errEmailInvalid');
            valid = false;
        }

        // Password validation
        if (!password) {
            newErrors.password = t('errPasswordRequired');
            valid = false;
        } else if (password.length < 6) {
            newErrors.password = t('errPasswordMin');
            valid = false;
        }

        // Confirm password validation
        if (!confirmPassword) {
            newErrors.confirmPassword = t('errConfirmRequired');
            valid = false;
        } else if (password !== confirmPassword) {
            newErrors.confirmPassword = t('errPasswordsNoMatch');
            valid = false;
        }

        setErrors(newErrors);
        return valid;
    };

    const handleRegister = async () => {
        if (!validateForm()) {
            return;
        }

        setLoading(true);
        try {
            await register(email.trim(), password, firstName.trim(), lastName.trim());
            // Kayıt başarılı (giriş otomatik; yönlendirme AuthContext ile)
            Alert.alert(t('registerSuccessTitle'), t('registerSuccessMsg'), [{ text: t('ok') }]);
        } catch (error: any) {
            // Firebase hata kodunu dile göre mesaja çevir
            const code = error?.code;
            let msg = t('errRegisterFailed');
            if (code === 'auth/email-already-in-use') msg = t('errEmailInUse');
            else if (code === 'auth/invalid-email') msg = t('errInvalidEmail');
            else if (code === 'auth/weak-password') msg = t('errWeakPassword');
            else if (code === 'auth/configuration-not-found') msg = t('errAuthConfig');
            Alert.alert(t('registerFailedTitle'), msg);
        } finally {
            setLoading(false);
        }
    };



    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
            <KeyboardAvoidingView
                style={[styles.container, { backgroundColor: colors.background }]}
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            >
                <ScrollView
                    contentContainerStyle={styles.scrollContent}
                    keyboardShouldPersistTaps="handled"
                    bounces={false}
                    showsVerticalScrollIndicator={false}
                >
                    <View style={styles.headerContainer}>
                    {/* Language Toggle Button */}
                    <TouchableOpacity onPress={toggleLanguage} style={[styles.themeButton, { backgroundColor: colors.surface, marginRight: 8 }]}>
                        <Text style={[styles.langIcon, { fontSize: 15, fontWeight: '800', color: colors.text }]}>{language === 'tr' ? 'TR' : 'ENG'}</Text>
                    </TouchableOpacity>

                    <TouchableOpacity onPress={toggleTheme} style={[styles.themeButton, { backgroundColor: colors.surface }]}>
                        <Text style={styles.themeIcon}>{theme === 'dark' ? '🌙' : '☀️'}</Text>
                    </TouchableOpacity>
                </View>

                <View style={styles.header}>
                    <View style={styles.logoContainer}>
                        <Image
                            source={require('../../../assets/logo.png')}
                            style={[styles.logoImage, { tintColor: colors.text }]}
                            resizeMode="contain"
                        />
                    </View>
                    <Text style={[styles.appName, { color: colors.primary }]}>AdaFiyat</Text>
                    <Text style={[styles.title, { color: colors.text }]}>{t('createAccount')}</Text>
                    <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{t('registerSubtitle')}</Text>
                </View>

                <View style={styles.form}>
                    <Input
                        label={t('firstName')}
                        placeholder={t('firstNamePlaceholder')}
                        value={firstName}
                        onChangeText={(text) => {
                            setFirstName(text);
                            setErrors({ ...errors, firstName: '' });
                        }}
                        error={errors.firstName}
                        autoCapitalize="words"
                    />

                    <Input
                        label={t('lastName')}
                        placeholder={t('lastNamePlaceholder')}
                        value={lastName}
                        onChangeText={(text) => {
                            setLastName(text);
                            setErrors({ ...errors, lastName: '' });
                        }}
                        error={errors.lastName}
                        autoCapitalize="words"
                    />

                    <Input
                        label={t('email')}
                        placeholder={t('emailPlaceholder')}
                        value={email}
                        onChangeText={(text) => {
                            setEmail(text);
                            setErrors({ ...errors, email: '' });
                        }}
                        error={errors.email}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoComplete="email"
                    />

                    <Input
                        label={t('password')}
                        placeholder={t('passwordPlaceholder')}
                        value={password}
                        onChangeText={(text) => {
                            setPassword(text);
                            setErrors({ ...errors, password: '' });
                        }}
                        error={errors.password}
                        secureTextEntry
                        autoCapitalize="none"
                        autoComplete="password"
                    />

                    <Input
                        label={t('confirmPassword')}
                        placeholder={t('confirmPasswordPlaceholder')}
                        value={confirmPassword}
                        onChangeText={(text) => {
                            setConfirmPassword(text);
                            setErrors({ ...errors, confirmPassword: '' });
                        }}
                        error={errors.confirmPassword}
                        secureTextEntry
                        autoCapitalize="none"
                        autoComplete="password"
                    />

                    <Button
                        title={t('signUp')}
                        onPress={handleRegister}
                        loading={loading}
                        style={styles.registerButton}
                    />

                    <Button
                        title={t('continueAsGuest')}
                        onPress={enterAsGuest}
                        variant="secondary"
                        style={styles.guestButton}
                    />

                    <TouchableOpacity
                        style={styles.loginContainer}
                        onPress={() => navigation.navigate('Login')}
                    >
                        <Text style={[styles.loginText, { color: colors.textSecondary }]}>
                            {t('alreadyHaveAccount')}{' '}
                            <Text style={[styles.loginLink, { color: colors.primary }]}>{t('logIn')}</Text>
                        </Text>
                    </TouchableOpacity>
                </View>
            </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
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
    headerContainer: {
        width: '100%',
        flexDirection: 'row',
        justifyContent: 'flex-end',
        paddingTop: 10,
        paddingRight: 10,
        position: 'absolute',
        top: 0,
        right: 0,
        zIndex: 10,
    },
    header: {
        marginTop: 40,
        marginBottom: 30,
        alignItems: 'center',
    },
    headerTop: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        width: '100%',
    },
    headerContent: {
        flex: 1,
        alignItems: 'center',
    },
    themeButton: {
        width: 48,
        height: 48,
        borderRadius: 24,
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
    themeIcon: {
        fontSize: 24,
    },
    langIcon: {
        fontSize: 24,
    },
    logoContainer: {
        width: 100,
        height: 100,
        marginBottom: 20,
        alignItems: 'center',
        justifyContent: 'center',
    },
    logoImage: {
        width: '100%',
        height: '100%',
    },
    appName: {
        fontSize: 32,
        fontWeight: '800',
        marginBottom: 4,
        letterSpacing: -0.5,
    },
    title: {
        fontSize: 24,
        fontWeight: '600',
        marginBottom: 8,
    },
    subtitle: {
        fontSize: 15,
        textAlign: 'center',
    },
    form: {
        flex: 1,
    },
    registerButton: {
        marginTop: 24,
        borderRadius: 12,
        shadowColor: '#D82B6A',
        shadowOffset: {
            width: 0,
            height: 4,
        },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 6,
    },
    guestButton: {
        marginTop: 16,
        borderRadius: 12,
    },
    loginContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 'auto',
        marginBottom: 20,
        paddingVertical: 8,
    },
    loginText: {
        fontSize: 15,
        textAlign: 'center',
    },
    loginLink: {
        fontWeight: '600',
        textDecorationLine: 'underline',
    },
});
