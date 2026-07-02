import AsyncStorage from '@react-native-async-storage/async-storage';

const AUTH_SESSION_KEY = '@qr_price_scanner:auth_session';

export interface AuthSession {
    userId: string;
    email: string;
    rememberMe: boolean;
}

/**
 * Save authentication session (if Remember Me is enabled)
 */
export const saveAuthSession = async (userId: string, email: string, rememberMe: boolean): Promise<void> => {
    try {
        if (rememberMe) {
            const session: AuthSession = {
                userId,
                email,
                rememberMe: true,
            };
            await AsyncStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
            console.log('Auth session saved');
        } else {
            // If Remember Me not checked, clear any existing session
            await clearAuthSession();
        }
    } catch (error) {
        console.error('Error saving auth session:', error);
    }
};

/**
 * Get saved authentication session
 */
export const getAuthSession = async (): Promise<AuthSession | null> => {
    try {
        const sessionJson = await AsyncStorage.getItem(AUTH_SESSION_KEY);
        if (sessionJson) {
            const session: AuthSession = JSON.parse(sessionJson);
            console.log('Auth session retrieved:', session.email);
            return session;
        }
        return null;
    } catch (error) {
        console.error('Error getting auth session:', error);
        return null;
    }
};

/**
 * Clear authentication session (on logout)
 */
export const clearAuthSession = async (): Promise<void> => {
    try {
        await AsyncStorage.removeItem(AUTH_SESSION_KEY);
        console.log('Auth session cleared');
    } catch (error) {
        console.error('Error clearing auth session:', error);
    }
};
