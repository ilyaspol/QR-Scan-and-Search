import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getAuth, Auth } from 'firebase/auth';
import { getFirestore, Firestore } from 'firebase/firestore';

// Firebase Configuration
// Project: qr-price-scanner
const firebaseConfig = {
    apiKey: "AIzaSyCj9ZNH94rWcPMWpRXBZdSrTWifOjpCqro",
    authDomain: "qr-price-scanner.firebaseapp.com",
    projectId: "qr-price-scanner",
    storageBucket: "qr-price-scanner.firebasestorage.app",
    messagingSenderId: "672013360684",
    appId: "1:672013360684:web:1833800987904ce54f3b89"
};

// Check if Firebase config is valid
const isFirebaseConfigured = firebaseConfig.apiKey !== "YOUR_API_KEY";

let app: FirebaseApp | undefined;
let auth: Auth | undefined;
let db: Firestore | undefined;

try {
    // Initialize Firebase only if not already initialized
    if (getApps().length === 0) {
        app = initializeApp(firebaseConfig);
    } else {
        app = getApps()[0];
    }

    // Initialize Firebase Authentication and get a reference to the service
    auth = getAuth(app);

    // Initialize Cloud Firestore and get a reference to the service
    db = getFirestore(app);
} catch (error) {
    console.warn('Firebase initialization error. Please update firebase config in src/config/firebase.ts');
    console.warn('Error details:', error);
}

export { auth, db, isFirebaseConfigured };
export default app;
