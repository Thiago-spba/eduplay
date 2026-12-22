import { getStorage } from "firebase/storage";
import { app } from "./firebaseApp";

// Só Storage (usado no Admin): quem importa daqui não baixa os outros serviços.
export const storage = getStorage(app);
