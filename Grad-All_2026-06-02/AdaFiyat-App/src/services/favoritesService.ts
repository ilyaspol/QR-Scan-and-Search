import { doc, getDoc, setDoc, deleteDoc, collection, getDocs, query, orderBy, limit } from 'firebase/firestore';
import { db } from '../config/firebase';
import { Product } from './productService';

const MAX_FAVORITES = 100;

export interface FavoriteProduct {
    barcode: string;
    name: string;
    brand: string;
    imageUrl?: string;
    cheapestPrice?: number;
    cheapestMarket?: string;
    addedAt: Date;
}

/**
 * Add product to favorites
 */
export const addToFavorites = async (userId: string, product: Product): Promise<boolean> => {
    try {
        if (!db) {
            console.error('Firebase not initialized');
            return false;
        }

        // Check current count
        const favoritesRef = collection(db, 'favorites', userId, 'items');
        const snapshot = await getDocs(favoritesRef);

        if (snapshot.size >= MAX_FAVORITES) {
            throw new Error(`You can only have ${MAX_FAVORITES} favorites`);
        }

        // Add to favorites
        const favoriteRef = doc(db, 'favorites', userId, 'items', product.barcode);

        const favoriteData: FavoriteProduct = {
            barcode: product.barcode,
            name: product.name,
            brand: product.brand || 'Unknown',
            ...(product.imageUrl && { imageUrl: product.imageUrl }),
            cheapestPrice: product.cheapestPrice,
            cheapestMarket: product.cheapestMarket,
            addedAt: new Date(),
        };

        await setDoc(favoriteRef, favoriteData);
        console.log('Added to favorites:', product.barcode);
        return true;
    } catch (error) {
        console.error('Error adding to favorites:', error);
        throw error;
    }
};

/**
 * Remove product from favorites
 */
export const removeFromFavorites = async (userId: string, barcode: string): Promise<boolean> => {
    try {
        if (!db) {
            console.error('Firebase not initialized');
            throw new Error('Firebase bağlantısı kurulamadı');
        }

        const favoriteRef = doc(db, 'favorites', userId, 'items', barcode);
        await deleteDoc(favoriteRef);
        console.log('Removed from favorites:', barcode);
        return true;
    } catch (error) {
        console.error('Error removing from favorites:', error);
        throw error;
    }
};

/**
 * Get all favorites for a user
 */
export const getFavorites = async (userId: string): Promise<FavoriteProduct[]> => {
    try {
        if (!db) {
            console.error('Firebase not initialized');
            return [];
        }

        const favoritesRef = collection(db, 'favorites', userId, 'items');
        const snapshot = await getDocs(favoritesRef);

        const favorites: FavoriteProduct[] = [];
        snapshot.forEach((doc) => {
            const data = doc.data();
            favorites.push({
                ...data,
                addedAt: data.addedAt?.toDate() || new Date(),
            } as FavoriteProduct);
        });

        // Sort by most recently added
        return favorites.sort((a, b) => b.addedAt.getTime() - a.addedAt.getTime());
    } catch (error) {
        console.error('Error fetching favorites:', error);
        return [];
    }
};

/**
 * Check if a product is favorited
 */
export const isFavorite = async (userId: string, barcode: string): Promise<boolean> => {
    try {
        if (!db) {
            console.error('Firebase not initialized');
            return false;
        }

        const favoriteRef = doc(db, 'favorites', userId, 'items', barcode);
        const favoriteSnap = await getDoc(favoriteRef);
        return favoriteSnap.exists();
    } catch (error) {
        console.error('Error checking favorite status:', error);
        return false;
    }
};

/**
 * Get favorites count
 */
export const getFavoritesCount = async (userId: string): Promise<number> => {
    try {
        if (!db) return 0;

        const favoritesRef = collection(db, 'favorites', userId, 'items');
        const snapshot = await getDocs(favoritesRef);
        return snapshot.size;
    } catch (error) {
        console.error('Error getting favorites count:', error);
        return 0;
    }
};
