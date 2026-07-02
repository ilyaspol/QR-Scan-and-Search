import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut,
    updateProfile,
    User as FirebaseUser
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { User } from '../types/user.types';

/**
 * Register a new user with email and password
 * Firebase automatically hashes the password using bcrypt
 */
export const registerUser = async (email: string, password: string, firstName?: string, lastName?: string): Promise<User> => {
    if (!auth) {
        throw new Error('Firebase auth is not initialized. Please check your Firebase configuration.');
    }

    try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const firebaseUser = userCredential.user;

        // Ad-soyadı profile yaz
        const displayName = [firstName, lastName].filter(Boolean).join(' ').trim();
        if (displayName) {
            try { await updateProfile(firebaseUser, { displayName }); } catch (e) { /* kritik değil */ }
        }
        // Firestore kullanıcı dokümanı (kurallar engellerse sessizce geç)
        try {
            if (db) {
                await setDoc(doc(db, 'users', firebaseUser.uid), {
                    email: firebaseUser.email,
                    firstName: firstName || '',
                    lastName: lastName || '',
                    role: 'user',
                    createdAt: serverTimestamp(),
                }, { merge: true });
            }
        } catch (e) { /* kritik değil */ }

        return {
            id: firebaseUser.uid,
            email: firebaseUser.email!,
            firstName,
            lastName,
            createdAt: new Date(),
        };
    } catch (error: any) {
        // Hata kodunu koru ki ekran dile göre mesaj gösterebilsin
        const err: any = new Error(error?.message || 'Registration failed');
        err.code = error?.code;
        throw err;
    }
};

/**
 * Login user with email and password
 */
export const loginUser = async (email: string, password: string): Promise<User> => {
    if (!auth) {
        throw new Error('Firebase auth is not initialized. Please check your Firebase configuration.');
    }

    try {
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        const firebaseUser = userCredential.user;

        return {
            id: firebaseUser.uid,
            email: firebaseUser.email!,
            createdAt: new Date(),
        };
    } catch (error: any) {
        // Handle Firebase-specific error codes
        if (error.code === 'auth/invalid-credential') {
            throw new Error('Incorrect email or password. Please try again.');
        } else if (error.code === 'auth/user-not-found') {
            throw new Error('No account found with this email.');
        } else if (error.code === 'auth/wrong-password') {
            throw new Error('Incorrect password. Please try again.');
        } else if (error.code === 'auth/invalid-email') {
            throw new Error('Invalid email address format.');
        } else if (error.code === 'auth/user-disabled') {
            throw new Error('This account has been disabled.');
        } else if (error.code === 'auth/too-many-requests') {
            throw new Error('Too many failed login attempts. Please try again later.');
        }

        throw error;
    }
};



/**
 * Logout current user
 */
export const logoutUser = async (): Promise<void> => {
    if (!auth) {
        throw new Error('Firebase auth is not initialized.');
    }

    try {
        await signOut(auth);
    } catch (error: any) {
        throw new Error(error.message || 'Logout failed');
    }
};

/**
 * Get current authenticated user
 */
export const getCurrentUser = (): FirebaseUser | null => {
    return auth?.currentUser || null;
};
