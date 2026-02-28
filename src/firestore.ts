import {
    addDoc,
    collection,
    deleteDoc,
    doc,
    getDocs,
    onSnapshot,
    orderBy,
    query,
    serverTimestamp,
    setDoc,
    updateDoc,
    where,
    type DocumentData, type QueryDocumentSnapshot
} from 'firebase/firestore';
import { db } from './firebase';

// Helper to convert Firestore doc to object with id
const docToObj = <T>(doc: QueryDocumentSnapshot<DocumentData>): T => ({
    id: doc.id,
    ...doc.data()
} as T);

// ===================== CATEGORIES =====================
export const categoriesRef = collection(db, 'categories');

export const subscribeCategories = (callback: (data: any[]) => void) => {
    return onSnapshot(query(categoriesRef, orderBy('createdAt', 'desc')), (snap) => {
        callback(snap.docs.map(d => docToObj(d)));
    });
};

export const addCategory = async (data: any) => {
    return addDoc(categoriesRef, { ...data, createdAt: serverTimestamp() });
};

export const updateCategory = async (id: string, data: any) => {
    const { id: _, ...rest } = data;
    return updateDoc(doc(db, 'categories', id), rest);
};

export const deleteCategory = async (id: string) => {
    return deleteDoc(doc(db, 'categories', id));
};

// ===================== COURSES =====================
export const coursesRef = collection(db, 'courses');

export const subscribeCourses = (callback: (data: any[]) => void) => {
    return onSnapshot(query(coursesRef, orderBy('createdAt', 'desc')), (snap) => {
        callback(snap.docs.map(d => docToObj(d)));
    });
};

export const addCourse = async (data: any) => {
    return addDoc(coursesRef, { ...data, createdAt: serverTimestamp() });
};

export const updateCourse = async (id: string, data: any) => {
    const { id: _, ...rest } = data;
    return updateDoc(doc(db, 'courses', id), rest);
};

export const deleteCourse = async (id: string) => {
    return deleteDoc(doc(db, 'courses', id));
};

// ===================== ADS =====================
export const adsRef = collection(db, 'ads');

export const subscribeAds = (callback: (data: any[]) => void) => {
    return onSnapshot(query(adsRef, orderBy('createdAt', 'desc')), (snap) => {
        callback(snap.docs.map(d => docToObj(d)));
    });
};

export const addAd = async (data: any) => {
    return addDoc(adsRef, { ...data, createdAt: serverTimestamp() });
};

export const updateAd = async (id: string, data: any) => {
    const { id: _, ...rest } = data;
    return updateDoc(doc(db, 'ads', id), rest);
};

export const deleteAd = async (id: string) => {
    return deleteDoc(doc(db, 'ads', id));
};

// ===================== USERS =====================
export const usersRef = collection(db, 'users');

export const subscribeUsers = (callback: (data: any[]) => void) => {
    return onSnapshot(usersRef, (snap) => {
        callback(snap.docs.map(d => docToObj(d)));
    });
};

export const addUser = async (data: any) => {
    return addDoc(usersRef, { ...data, createdAt: serverTimestamp() });
};

export const updateUser = async (id: string, data: any) => {
    const { id: _, ...rest } = data;
    return updateDoc(doc(db, 'users', id), rest);
};

export const deleteUser = async (id: string) => {
    return deleteDoc(doc(db, 'users', id));
};

// Sync Firebase Auth user to Firestore users collection
export const syncAuthUserToFirestore = async (authUser: { uid: string; email: string | null; displayName: string | null; photoURL: string | null }) => {
    // Check if user already exists by email
    const q = query(usersRef, where('email', '==', authUser.email));
    const snap = await getDocs(q);
    if (!snap.empty) return; // Already exists

    // Create user in Firestore
    await setDoc(doc(db, 'users', authUser.uid), {
        name: authUser.displayName || authUser.email?.split('@')[0] || 'Admin',
        email: authUser.email || '',
        phone: '',
        role: 'admin',
        isBanned: false,
        photoURL: authUser.photoURL || '',
        createdAt: serverTimestamp(),
    });
};

// ===================== WALLET =====================
export const walletRef = collection(db, 'walletRequests');

export const subscribeWallet = (callback: (data: any[]) => void) => {
    return onSnapshot(query(walletRef, orderBy('createdAt', 'desc')), (snap) => {
        callback(snap.docs.map(d => docToObj(d)));
    });
};

export const addWalletRequest = async (data: any) => {
    return addDoc(walletRef, { ...data, createdAt: serverTimestamp() });
};

export const updateWalletRequest = async (id: string, data: any) => {
    const { id: _, ...rest } = data;
    return updateDoc(doc(db, 'walletRequests', id), rest);
};

export const deleteWalletRequest = async (id: string) => {
    return deleteDoc(doc(db, 'walletRequests', id));
};

// Update user's wallet balance in Firestore
export const updateUserBalance = async (userId: string, amount: number) => {
    const userDoc = doc(db, 'users', userId);
    const snap = await getDocs(query(usersRef, where('__name__', '==', userId)));
    if (!snap.empty) {
        const current = snap.docs[0].data();
        const newBalance = (current.walletBalance || 0) + amount;
        await updateDoc(userDoc, { walletBalance: newBalance });
    } else {
        // Fallback: try to update directly with increment
        const { increment } = await import('firebase/firestore');
        await updateDoc(userDoc, { walletBalance: increment(amount) });
    }
};

// Add a transaction record to user's wallet history
export const addUserTransaction = async (userId: string, transaction: any) => {
    const txRef = collection(db, 'users', userId, 'transactions');
    return addDoc(txRef, { ...transaction, createdAt: serverTimestamp() });
};

// Subscribe to a user's transactions
export const subscribeUserTransactions = (userId: string, callback: (data: any[]) => void) => {
    const txRef = collection(db, 'users', userId, 'transactions');
    return onSnapshot(query(txRef, orderBy('createdAt', 'desc')), (snap) => {
        callback(snap.docs.map(d => docToObj(d)));
    });
};

// ===================== SUPPORT =====================
export const ticketsRef = collection(db, 'supportTickets');

export const subscribeTickets = (callback: (data: any[]) => void) => {
    return onSnapshot(query(ticketsRef, orderBy('createdAt', 'desc')), (snap) => {
        callback(snap.docs.map(d => docToObj(d)));
    });
};

export const addTicket = async (data: any) => {
    return addDoc(ticketsRef, { ...data, createdAt: serverTimestamp() });
};

export const updateTicket = async (id: string, data: any) => {
    const { id: _, ...rest } = data;
    return updateDoc(doc(db, 'supportTickets', id), rest);
};

export const getMessagesRef = (ticketId: string) => {
    return collection(db, 'supportTickets', ticketId, 'messages');
};

export const subscribeMessages = (ticketId: string, callback: (data: any[]) => void) => {
    return onSnapshot(query(getMessagesRef(ticketId), orderBy('createdAt', 'asc')), (snap) => {
        callback(snap.docs.map(d => docToObj(d)));
    });
};

export const addMessage = async (ticketId: string, data: any) => {
    return addDoc(getMessagesRef(ticketId), { ...data, createdAt: serverTimestamp() });
};

// ===================== CLEANUP =====================
// Auto-delete rejected wallet requests older than 1 month
export const cleanupOldRejectedRequests = async () => {
    const oneMonthAgo = new Date();
    oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);

    const q = query(walletRef, where('status', '==', 'rejected'));
    const snap = await getDocs(q);

    let deletedCount = 0;
    for (const docSnap of snap.docs) {
        const data = docSnap.data();
        const rejectedAt = data.rejectedAt?.toDate?.() || data.createdAt?.toDate?.();
        if (rejectedAt && rejectedAt < oneMonthAgo) {
            await deleteDoc(doc(db, 'walletRequests', docSnap.id));
            deletedCount++;
        }
    }
    return deletedCount;
};
