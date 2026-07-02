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

type LoginScreenProps = {
    navigation: NativeStackNavigationProp<AuthStackParamList, 'Login'>;
};

export const LoginScreen: React.FC<LoginScreenProps> = ({ navigation }) => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [rememberMe, setRememberMe] = useState(false);
    const [loading, setLoading] = useState(false);
    const [errors, setErrors] = useState({
        email: '',
        password: '',
    });

    const { login, enterAsGuest } = useAuth();
    const { theme, toggleTheme, colors } = useTheme();
    const { t, language, toggleLanguage } = useLanguage();

    const validateForm = (): boolean => {
        let valid = true;
        const newErrors = { email: '', password: '' };

        // Email validation
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!email.trim()) {
            newErrors.email = 'Email is required';
            valid = false;
        } else if (!emailRegex.test(email)) {
            newErrors.email = 'Please enter a valid email';
            valid = false;
        }

        // Password validation
        if (!password) {
            newErrors.password = 'Password is required';
            valid = false;
        }

        setErrors(newErrors);
        return valid;
    };

    const handleLogin = async () => {
        if (!validateForm()) {
            return;
        }

        setLoading(true);
        try {
            await login(email.trim(), password, rememberMe);
        } catch (error: any) {
            Alert.alert('Login Failed', error.message || 'An error occurred during login');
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
                    <Text style={[styles.title, { color: colors.text }]}>{t('welcomeBack')}</Text>
                    <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{t('loginSubtitle')}</Text>
                </View>

                <View style={styles.form}>
                    <Input
                        label={t('email')}
                        value={email}
                        onChangeText={setEmail}
                        placeholder={t('emailPlaceholder')}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        error={errors.email}
                    />
                    <Input
                        label={t('password')}
                        value={password}
                        onChangeText={setPassword}
                        placeholder={t('passwordPlaceholder')}
                        secureTextEntry
                        error={errors.password}
                    />

                    {/* Remember Me Checkbox */}
                    <TouchableOpacity
                        style={styles.rememberMeContainer}
                        onPress={() => setRememberMe(!rememberMe)}
                        activeOpacity={0.7}
                    >
                        <View style={[styles.checkbox, rememberMe && styles.checkboxChecked, { borderColor: colors.border }]}>
                            {rememberMe && <Text style={styles.checkmark}>✓</Text>}
                        </View>
                        <Text style={[styles.rememberMeText, { color: colors.text }]}>
                            {t('rememberMe')}
                        </Text>
                    </TouchableOpacity>

                    <Button
                        title={t('logIn')}
                        onPress={handleLogin}
                        loading={loading}
                        style={styles.loginButton}
                    />

                    <Button
                        title={t('continueAsGuest')}
                        onPress={enterAsGuest}
                        variant="secondary"
                        style={styles.guestButton}
                    />
                </View>

                <TouchableOpacity
                    style={styles.registerContainer}
                    onPress={() => navigation.navigate('Register')}
                >
                    <Text style={[styles.registerText, { color: colors.textSecondary }]}>
                        {t('noAccount')}{' '}
                        <Text style={[styles.registerLink, { color: colors.primary }]}>{t('signUp')}</Text>
                    </Text>
                </TouchableOpacity>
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
    loginButton: {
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
    rememberMeContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 16,
        marginBottom: 8,
    },
    checkbox: {
        width: 20,
        height: 20,
        borderWidth: 2,
        borderRadius: 4,
        marginRight: 10,
        justifyContent: 'center',
        alignItems: 'center',
    },
    checkboxChecked: {
        backgroundColor: '#D82B6A',
        borderColor: '#D82B6A',
    },
    checkmark: {
        color: 'white',
        fontSize: 14,
        fontWeight: 'bold',
    },
    rememberMeText: {
        fontSize: 14,
    },
    registerContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 'auto',
        marginBottom: 20,
        paddingVertical: 8,
    },
    registerText: {
        fontSize: 15,
        textAlign: 'center',
    },
    registerLink: {
        fontWeight: '600',
        textDecorationLine: 'underline',
    },
});
