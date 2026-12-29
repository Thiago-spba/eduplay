// Avisos push para o responsável (Firebase Cloud Messaging).
// Só é importado pelo painel (Config): a página inicial nunca pede
// permissão de notificação — o pedido acontece aqui, com explicação,
// quando o responsável toca em "Ativar avisos".
//
// Para funcionar em produção é preciso a chave pública de Web Push
// (VAPID) do console do Firebase em VITE_FIREBASE_VAPID_KEY. Sem ela,
// o painel mostra que os avisos ainda estão sendo preparados, sem
// botão morto. O envio no servidor tem trava própria (config/push).

import { doc, getDoc, setDoc, updateDoc, arrayRemove } from "firebase/firestore";
import { tokensComNovo } from "../utils/pushAtivacao";
import {
  opcoesNotificacaoPush,
  opcoesNotificacaoSimples,
} from "../utils/pushNotificacao";
import { db } from "./firebaseDb";
import { app } from "./firebaseApp";

// A chave PÚBLICA de Web Push não é segredo (vai no site de qualquer
// jeito). Ela pode vir da variável de publicação OU ficar embutida
// aqui — assim não depende de editar o workflow de publicação.
// Chave pública gerada por Thiago no console do Firebase em 28/12/2026
// (Configurações do projeto → Cloud Messaging → Configuração da Web).
// A chave privada nunca entra no código nem no chat.
const CHAVE_PUBLICA_EMBUTIDA = "BMMI2wcWM-b7rawwZgAjI47anUZ0i14gqkDYxY7rpxcH6GrcoulvJ7XANrJQj8hZaUm3GDHFiEs2yxe_ry9LE4w";
const CHAVE_VAPID = import.meta.env.VITE_FIREBASE_VAPID_KEY || CHAVE_PUBLICA_EMBUTIDA;

export function pushConfigurado() {
  return Boolean(CHAVE_VAPID);
}

export function pushSuportado() {
  return (
    typeof window !== "undefined" &&
    "Notification" in window &&
    "serviceWorker" in navigator &&
    "PushManager" in window
  );
}

export function permissaoPush() {
  return pushSuportado() ? Notification.permission : "unsupported";
}

async function messaging() {
  const { getMessaging, isSupported } = await import("firebase/messaging");
  if (!(await isSupported())) return null;
  return getMessaging(app);
}

// Registro explícito do SW de push, em escopo próprio, sem depender
// do registro padrão do SDK nem disputar com o SW do PWA (escopo /).
// update() garante que um SW vazio/antigo guardado no aparelho seja
// substituído pelo arquivo atual antes de pedir o token.
async function registroPush() {
  const registro = await navigator.serviceWorker.register(
    "/firebase-messaging-sw.js",
    { scope: "/firebase-cloud-messaging-push-scope" },
  );
  await registro.update().catch(() => {});
  return registro;
}

async function tokenAtual(m) {
  const { getToken } = await import("firebase/messaging");
  const serviceWorkerRegistration = await registroPush();
  return getToken(m, { vapidKey: CHAVE_VAPID, serviceWorkerRegistration });
}

let ouvindoPrimeiroPlano = false;

/**
 * Mensagem com o painel aberto/focado cai em onMessage, não no
 * service worker. Sem este ouvinte, o FCM aceita o envio e nenhuma
 * notificação aparece — foi o que aconteceu no teste do admin com o
 * painel aberto no Chrome. Mostramos a mesma notificação do caminho
 * de fundo, pelo registro do service worker de push.
 */
export async function ouvirPushPrimeiroPlano() {
  if (ouvindoPrimeiroPlano || !pushConfigurado() || permissaoPush() !== "granted") {
    return false;
  }
  const m = await messaging();
  if (!m) return false;
  const { onMessage } = await import("firebase/messaging");
  ouvindoPrimeiroPlano = true;
  onMessage(m, async (payload) => {
    const dados = payload?.data || {};
    const titulo = dados.title || payload?.notification?.title || "EduPlay";
    const registro = await registroPush();
    try {
      await registro.showNotification(titulo, opcoesNotificacaoPush(dados));
    } catch (_) {
      // Imagem/badge/ação recusados pelo aparelho não podem engolir
      // o aviso: tenta de novo só com o essencial.
      await registro.showNotification(titulo, opcoesNotificacaoSimples(dados));
    }
  });
  return true;
}

/** Este aparelho já tem token guardado na conta? */
export async function tokenDesteAparelho(uid) {
  if (!uid || !pushConfigurado() || permissaoPush() !== "granted") return null;
  try {
    const m = await messaging();
    if (!m) return null;
    const token = await tokenAtual(m);
    if (!token) return null;
    await ouvirPushPrimeiroPlano().catch(() => false);
    const snap = await getDoc(doc(db, "responsaveis", uid));
    const tokens = snap.data()?.pushTokens;
    return Array.isArray(tokens) && tokens.includes(token) ? token : null;
  } catch (_) {
    return null;
  }
}

/**
 * Pede a permissão (só chamar a partir do toque do responsável),
 * pega o token deste aparelho e guarda na conta dele.
 * Retorna "ativado" | "negado" | "indisponivel".
 */
export async function ativarPush(uid) {
  if (!uid || !pushConfigurado() || !pushSuportado()) return "indisponivel";
  const permissao = await Notification.requestPermission();
  if (permissao !== "granted") return "negado";
  const m = await messaging();
  if (!m) return "indisponivel";
  const token = await tokenAtual(m);
  if (!token) return "indisponivel";
  // updateDoc (não setDoc merge): se o documento do responsável não
  // existir, as rules negam criar só com pushTokens e o erro precisa
  // aparecer como permission-denied, não virar cadastro pela metade.
  // A lista é cortada em 5: arrayUnion com 5 tokens antigos gravava o
  // 6º e as rules negavam a ativação inteira.
  const ref = doc(db, "responsaveis", uid);
  const snap = await getDoc(ref);
  await updateDoc(ref, {
    pushTokens: tokensComNovo(snap.data()?.pushTokens, token),
  });
  await ouvirPushPrimeiroPlano().catch(() => false);
  return "ativado";
}

/** Remove o token deste aparelho: os avisos param aqui. */
export async function desativarPush(uid) {
  if (!uid) return;
  try {
    const m = await messaging();
    if (m) {
      const { deleteToken } = await import("firebase/messaging");
      const token = pushConfigurado()
        ? await tokenAtual(m).catch(() => null)
        : null;
      if (token) {
        await setDoc(
          doc(db, "responsaveis", uid),
          { pushTokens: arrayRemove(token) },
          { merge: true },
        );
      }
      await deleteToken(m).catch(() => {});
    }
  } catch (_) {
    // Se a remoção falhar aqui, o servidor também remove token inválido
    // no envio; o responsável pode desligar os resumos em Config.
  }
}
