import React, { createContext, useState, useEffect, useContext } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../config/firebase';
import { AuthContextType, User } from '../types/user.types';
import { registerUser, loginUser, logoutUser } from '../services/auth.service';
import { saveAuthSession, getAuthSession, clearAuthSession } from '../services/storageService';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState<boolean>(true);
    const [isGuest, setIsGuest] = useState<boolean>(false);

    useEffect(() => {
        // If Firebase is not configured, skip auth listener
        if (!isFirebaseConfigured || !auth) {
            console.warn('Firebase not configured. Please update src/config/firebase.ts');
            setLoading(false);
            return;
        }

        try {
            // Listen for auth state changes
            // Firebase automatically persists auth state and will restore logged-in users
            const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
                if (firebaseUser) {
                    // Firebase has authenticated a user. Set the user state.
                    // The 'remember me' logic is handled by Firebase's persistence
                    // and our `saveAuthSession` in the login function.
                    // We no longer force logout based on `getAuthSession` here,
                    // as Firebase's `onAuthStateChanged` is the source of truth for current auth status.
                    const dn = (firebaseUser.displayName || '').trim();
                    const sp = dn ? dn.split(/\s+/) : [];
                    setUser({
                        id: firebaseUser.uid,
                        email: firebaseUser.email!,
                        firstName: sp[0] || undefined,
                        lastName: sp.length > 1 ? sp.slice(1).join(' ') : undefined,
                        createdAt: new Date(),
                    });
                } else {
                    // No Firebase user
                    setUser(null);
                }
                setLoading(false);
            });

            return unsubscribe;
        } catch (error) {
            console.error('Auth state listener error:', error);
            setLoading(false);
        }
    }, []);

    const register = async (email: string, password: string, firstName?: string, lastName?: string) => {
        const newUser = await registerUser(email, password, firstName, lastName);
        setUser(newUser);
    };

    const login = async (email: string, password: string, rememberMe: boolean = false) => {
        const loggedInUser = await loginUser(email, password);
        setUser(loggedInUser);

        // Save session if Remember Me is checked
        await saveAuthSession(loggedInUser.id, loggedInUser.email, rememberMe);
    };

    const logout = async () => {
        await logoutUser();
        await clearAuthSession(); // Clear saved session
        setUser(null);
        setIsGuest(false);
    };

    const enterAsGuest = () => {
        setIsGuest(true);
    };

    // Misafir modundan çık → kullanıcı yoksa AppNavigator Auth (Register/Login) akışına döner
    const exitGuest = () => {
        setIsGuest(false);
    };

    return (
        <AuthContext.Provider value={{ user, loading, login, register, logout, isGuest, enterAsGuest, exitGuest }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
