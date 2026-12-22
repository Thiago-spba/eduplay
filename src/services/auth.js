import { app } from "./firebaseApp";
import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  signInAnonymously,
  onAuthStateChanged,
} from "firebase/auth";

// Só Auth aqui (sem Firestore/Storage/Functions): quem importa este módulo
// — /login, checagem de sessão na landing — não baixa os outros serviços.
// getAuth(app) devolve a mesma instância que services/firebase.js exporta.
export const auth = getAuth(app);
setPersistence(auth, browserLocalPersistence).catch((error) => {
  console.error("Instituto do Saber - Falha ao definir diretrizes de persistência da sessão:", error);
});

// Login com Google — abre popup
export const loginComGoogle = async () => {
  try {
    // Cria provider NOVO a cada tentativa (não reutiliza o anterior)
    const provider = new GoogleAuthProvider();
    
    // Força re-autenticação do Google (evita cache de sessão expirada)
    provider.setCustomParameters({ prompt: "select_account" });
    
    // Adiciona scopes necessários
    provider.addScope("profile");
    provider.addScope("email");
    
    const result = await signInWithPopup(auth, provider);
    return result;
  } catch (error) {
    console.error("Erro detalhado do Google Auth:", {
      code: error.code,
      message: error.message,
      email: error.email,
    });
    throw error; // ← IMPORTANTE: repassa o erro pra cima
  }
};

// (login/cadastro por email e senha foram removidos: sem uso no app,
// custavam ~2 KB gzip no chunk de Auth baixado no /login)

// Logout
export const logout = () => signOut(auth);

// Escuta mudanças de auth — chama cb(user) quando logar/deslogar
export const onAuthChange = (cb) => onAuthStateChanged(auth, cb);
// Login anônimo da criança/demo
export const loginAnonimo = () => signInAnonymously(auth);
