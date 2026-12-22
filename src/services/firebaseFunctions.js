import { getFunctions } from "firebase/functions";
import { app } from "./firebaseApp";

// Só Cloud Functions: quem importa daqui não baixa os outros serviços junto.
export const functions = getFunctions(app, "us-central1");
