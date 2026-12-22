import { getFirestore } from "firebase/firestore";
import { app } from "./firebaseApp";

// Só Firestore: quem importa daqui não baixa Auth/Storage/Functions junto.
export const db = getFirestore(app);
