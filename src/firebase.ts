import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
    apiKey: "AIzaSyCLYOnGw1_n635Dfv205nALgVQoj0B4ohw",
    authDomain: "dentlearn-bd3de.firebaseapp.com",
    projectId: "dentlearn-bd3de",
    storageBucket: "dentlearn-bd3de.firebasestorage.app",
    messagingSenderId: "600939843281",
    appId: "1:600939843281:web:8db804f58422d2106bfff0",
    measurementId: "G-6MR16EG7TP"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export default app;
