// Inicialização mínima do Firebase (app + App Check), separada dos serviços
// (Firestore/Storage/Functions) para rotas que só precisam de autenticação
// — landing de responsável logado, /login — não baixarem esses chunks.
import { initializeApp, getApps, getApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";
import { senderDoAppId } from "../utils/pushAtivacao";

const firebaseConfig = {
  apiKey:            import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain:        import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId:         import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket:     import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || senderDoAppId(import.meta.env.VITE_FIREBASE_APP_ID),
  appId:             import.meta.env.VITE_FIREBASE_APP_ID,
};

// Padrão Singleton: Garante instância única de segurança, evitando colisões no empacotamento do Vite
export const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// App Check: prova para o servidor que o pedido vem do app de verdade (não de um robô usando a IA/voz).
// Só liga quando a chave do reCAPTCHA estiver no .env; sem ela o app funciona igual.
const chaveAppCheck = import.meta.env.VITE_APPCHECK_SITE_KEY;
if (chaveAppCheck && typeof window !== "undefined") {
  try {
    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(chaveAppCheck),
      isTokenAutoRefreshEnabled: true,
    });
  } catch (error) {
    console.warn("App Check não iniciou:", error);
  }
}

