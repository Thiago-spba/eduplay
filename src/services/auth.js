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

// Garante ALGUMA sessão para as telas da criança/demo SEM derrubar a
// do responsável: signInAnonymously substitui o usuário atual, então
// pai que testava como criança no mesmo aparelho perdia o login do
// painel (ouvidoria 24/12). Espera a sessão salva ser restaurada
// (authStateReady) antes de decidir — currentUser pode estar null
// só porque ainda não carregou. Com responsável logado, reaproveita
// a sessão dele (as funções da criança aceitam qualquer autenticado
// e conferem o código/plano no servidor).
export async function garantirSessaoCrianca() {
  try { await auth.authStateReady(); } catch (_) {}
  if (auth.currentUser) return auth.currentUser;
  return (await signInAnonymously(auth)).user;
}
