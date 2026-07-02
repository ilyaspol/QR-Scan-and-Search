import { collection, addDoc, query, where, getDocs, orderBy, Timestamp } from 'firebase/firestore';
import { db } from '../config/firebase';
import { Report, CreateReportData } from '../types/report.types';
import { getCurrentUser } from './auth.service';

/**
 * Submit a new product price report
 */
export const submitReport = async (reportData: CreateReportData): Promise<void> => {
    if (!db) {
        throw new Error('Firestore is not initialized. Please check your Firebase configuration.');
    }

    const currentUser = getCurrentUser();
    if (!currentUser) {
        throw new Error('You must be logged in to submit a report.');
    }

    try {
        const reportsCollection = collection(db, 'reports');

        await addDoc(reportsCollection, {
            userId: currentUser.uid,
            userEmail: currentUser.email || 'unknown',
            barcode: reportData.barcode.trim(),
            correctPrice: reportData.correctPrice,
            storeName: reportData.storeName.trim(),
            createdAt: Timestamp.now(),
            status: 'pending'
        });
    } catch (error: any) {
        console.error('Error submitting report:', error);
        throw new Error(error.message || 'Failed to submit report. Please try again.');
    }
};

/**
 * Get all reports submitted by the current user
 * This can be used for a future "My Reports" feature
 */
export const getUserReports = async (): Promise<Report[]> => {
    if (!db) {
        throw new Error('Firestore is not initialized.');
    }

    const currentUser = getCurrentUser();
    if (!currentUser) {
        throw new Error('You must be logged in to view reports.');
    }

    try {
        const reportsCollection = collection(db, 'reports');
        // orderBy + where bileşik indeks ister; indekse gerek kalmasın diye
        // yalnızca userId ile çekip tarihe göre istemcide sıralıyoruz.
        const q = query(reportsCollection, where('userId', '==', currentUser.uid));

        const querySnapshot = await getDocs(q);
        const reports: Report[] = [];

        querySnapshot.forEach((doc) => {
            const data = doc.data();
            reports.push({
                id: doc.id,
                userId: data.userId,
                userEmail: data.userEmail,
                barcode: data.barcode,
                correctPrice: data.correctPrice,
                storeName: data.storeName,
                createdAt: data.createdAt && data.createdAt.toDate ? data.createdAt.toDate() : new Date(0),
                status: data.status
            });
        });

        reports.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        return reports;
    } catch (error: any) {
        console.error('Error fetching user reports:', error);
        throw new Error(error.message || 'Failed to fetch reports.');
    }
};
