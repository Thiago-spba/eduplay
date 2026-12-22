// Compatibilidade: reúne todos os serviços num lugar só. Prefira importar
// direto do módulo do serviço (firebaseDb, firebaseFunctions,
// firebaseStorage, auth) para não baixar chunks que a tela não usa.
export { app } from "./firebaseApp";
export { db } from "./firebaseDb";
export { auth } from "./auth";
export { functions } from "./firebaseFunctions";
export { storage } from "./firebaseStorage";
