// Avisos push para o responsável (Firebase Cloud Messaging).
// Só é importado pelo painel (Config): a página inicial nunca pede
// permissão de notificação — o pedido acontece aqui, com explicação,
// quando o responsável liga "Aceitar mensagens do EduPlay".
//
// Para funcionar em produção é preciso a chave pública de Web Push
// (VAPID) do console do Firebase em VITE_FIREBASE_VAPID_KEY. Sem ela,
// o painel mostra que os avisos ainda estão sendo preparados, sem
// botão morto. O envio no servidor tem trava própria (config/push).

import { doc, getDoc, updateDoc, runTransaction, serverTimestamp } from "firebase/firestore";
import {
  tokensComNovo,
  tokensPushValidos,
  consentimentoMensagensAtivo,
  estadoChaveMensagens,
} from "../utils/pushAtivacao";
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

// Marca local: este aparelho já ativou as notificações nesta conta.
// O card de ativar só aparece enquanto NÃO ativou; ativou, nunca mais
// neste aparelho (pedido de Thiago, 29/12/2026). Antes o card só
// sumia se o token atual batesse com o guardado — token trocado ou
// falha ao conferir fazia o card voltar mesmo recebendo mensagens.
const chaveMarca = (uid) => `eduplay-push-ativado-${uid}`;
export function aparelhoJaAtivou(uid) {
  try { return Boolean(uid) && localStorage.getItem(chaveMarca(uid)) === "1"; } catch (_) { return false; }
}
function marcarAtivado(uid) { try { localStorage.setItem(chaveMarca(uid), "1"); } catch (_) {} }
function desmarcarAtivado(uid) { try { localStorage.removeItem(chaveMarca(uid)); } catch (_) {} }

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
const ESCOPO_PUSH = "/firebase-cloud-messaging-push-scope";

// Espera o service worker ficar ATIVO. Na primeira ativação num
// aparelho (caso Gabriel/Luzinete, 29/12/2026), register() devolve o
// registro ainda "installing"; pedir o token nessa hora faz o Chrome
// recusar a inscrição com TypeError ("no active Service Worker").
// No aparelho do dono já estava ativo de antes, por isso lá passava.
function esperarAtivo(registro, timeoutMs = 15000) {
  if (registro.active) return Promise.resolve(registro);
  return new Promise((resolve, reject) => {
    const inicio = Date.now();
    const conferir = () => {
      if (registro.active) { resolve(registro); return; }
      const trabalhador = registro.installing || registro.waiting;
      if (!trabalhador) {
        // Registro sem trabalhador nenhum: travado/redundante.
        reject(new TypeError("Failed to register a ServiceWorker: registro sem trabalhador ativo"));
        return;
      }
      if (trabalhador.state === "redundant") {
        reject(new TypeError("Failed to register a ServiceWorker: trabalhador redundante"));
        return;
      }
      if (Date.now() - inicio > timeoutMs) {
        reject(new TypeError("Failed to register a ServiceWorker: tempo esgotado esperando ativar"));
        return;
      }
      trabalhador.addEventListener("statechange", conferir, { once: true });
      setTimeout(conferir, 500);
    };
    conferir();
  });
}

async function registrarPushUmaVez() {
  const registro = await navigator.serviceWorker.register(
    "/firebase-messaging-sw.js",
    // updateViaCache none: nunca reaproveita cópia HTTP velha do SW
    // (aparelho com arquivo antigo guardado falhava para sempre).
    { scope: ESCOPO_PUSH, updateViaCache: "none" },
  );
  const ativo = await esperarAtivo(registro);
  ativo.update().catch(() => {});
  return ativo;
}

async function registroPush() {
  try {
    return await registrarPushUmaVez();
  } catch (primeiroErro) {
    // Registro travado/redundante no aparelho: remove só o registro
    // do escopo de push (não mexe no PWA) e registra do zero, uma vez.
    try {
      const existente = await navigator.serviceWorker.getRegistration(ESCOPO_PUSH);
      if (existente) await existente.unregister();
    } catch (_) { /* segue para a nova tentativa */ }
    try {
      return await registrarPushUmaVez();
    } catch (_) {
      throw primeiroErro;
    }
  }
}

async function tokenAtual(m) {
  const { getToken } = await import("firebase/messaging");
  const serviceWorkerRegistration = await registroPush();
  try {
    return await getToken(m, { vapidKey: CHAVE_VAPID, serviceWorkerRegistration });
  } catch (primeiroErro) {
    // Inscrição antiga com chave diferente (ou registro travado no
    // aparelho) faz o getToken falhar para sempre, mesmo com a
    // permissão liberada. Cancela a inscrição atual e tenta UMA vez
    // de novo; se falhar outra vez, o erro sobe com o código exato.
    try {
      const inscricao = await serviceWorkerRegistration.pushManager?.getSubscription();
      if (!inscricao) throw primeiroErro;
      await inscricao.unsubscribe();
    } catch (_) {
      throw primeiroErro;
    }
    return getToken(m, { vapidKey: CHAVE_VAPID, serviceWorkerRegistration });
  }
}

let ouvindoPrimeiroPlano = false;
let uidOuvindoPrimeiroPlano = null;

/**
 * Mensagem com o painel aberto/focado cai em onMessage, não no
 * service worker. Sem este ouvinte, o FCM aceita o envio e nenhuma
 * notificação aparece — foi o que aconteceu no teste do admin com o
 * painel aberto no Chrome. Mostramos a mesma notificação do caminho
 * de fundo, pelo registro do service worker de push.
 */
export async function ouvirPushPrimeiroPlano(uid) {
  if (uid) uidOuvindoPrimeiroPlano = uid;
  if (ouvindoPrimeiroPlano || !pushConfigurado() || permissaoPush() !== "granted") {
    return false;
  }
  const m = await messaging();
  if (!m) return false;
  const { onMessage } = await import("firebase/messaging");
  ouvindoPrimeiroPlano = true;
  onMessage(m, async (payload) => {
    // A chavinha pode ter sido desligada depois que este ouvinte foi
    // instalado (nesta aba ou em outro aparelho): confere o
    // consentimento antes de mostrar qualquer coisa.
    if (uidOuvindoPrimeiroPlano) {
      const snap = await getDoc(doc(db, "responsaveis", uidOuvindoPrimeiroPlano))
        .catch(() => null);
      if (!snap?.exists() || !consentimentoMensagensAtivo(snap.data())) return;
    }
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

/**
 * Estado completo da chavinha para a tela de Config.
 * A conta pode estar ligada e este aparelho ainda não registrado (ou
 * bloqueado pelo navegador): são fatos diferentes e a tela mostra os
 * dois. Conta antiga com token e sem campo novo continua ligada.
 */
export async function estadoMensagens(uid) {
  if (!uid) throw new Error("Conta não identificada.");
  const snap = await getDoc(doc(db, "responsaveis", uid));
  const dados = snap.exists() ? snap.data() : {};
  const consentimento = consentimentoMensagensAtivo(dados);
  let aparelhoRegistrado = false;

  if (consentimento && pushConfigurado() && permissaoPush() === "granted") {
    try {
      const m = await messaging();
      const token = m ? await tokenAtual(m) : null;
      aparelhoRegistrado = Boolean(token && tokensPushValidos(dados).includes(token));
      // Autorregistro: consentimento ligado + permissão liberada mas
      // token deste aparelho fora da lista (trocou, foi expulso pelo
      // limite de aparelhos): grava o token atual em silêncio, sem
      // pedir permissão de novo. É o que fazia o card reaparecer.
      if (token && !aparelhoRegistrado) {
        const ref = doc(db, "responsaveis", uid);
        await runTransaction(db, async (tx) => {
          const snap2 = await tx.get(ref);
          if (!snap2.exists() || !consentimentoMensagensAtivo(snap2.data())) return;
          tx.update(ref, { pushTokens: tokensComNovo(tokensPushValidos(snap2.data()), token) });
        });
        aparelhoRegistrado = true;
      }
      if (aparelhoRegistrado) marcarAtivado(uid);
      if (aparelhoRegistrado) await ouvirPushPrimeiroPlano(uid).catch(() => false);
    } catch (_) {
      // Sem conseguir conferir este aparelho, não afirmamos que ele
      // recebe: a tela oferece registrar de novo, sem pedir permissão
      // outra vez se o navegador já liberou.
      aparelhoRegistrado = false;
    }
  }

  return {
    estado: estadoChaveMensagens({
      dados,
      configurado: pushConfigurado(),
      suportado: pushSuportado(),
      permissao: permissaoPush(),
      aparelhoRegistrado,
    }),
    consentimento,
    aparelhoRegistrado,
    permissao: permissaoPush(),
  };
}

/** Este aparelho já tem token guardado e consentimento ligado? */
export async function tokenDesteAparelho(uid) {
  const estado = await estadoMensagens(uid).catch(() => null);
  return estado?.aparelhoRegistrado ? true : null;
}

/**
 * Liga a chavinha da conta neste aparelho.
 * Pede a permissão do navegador só neste toque (se ela já estiver
 * liberada, o navegador não pergunta de novo), pega o token e grava
 * consentimento + token juntos. Se o navegador bloquear ou qualquer
 * etapa falhar, NÃO grava consentimento como ligado.
 * Retorna "ativado" | "negado" | "nao-autorizado" | "indisponivel".
 */
export async function ativarPush(uid) {
  if (!uid || !pushConfigurado() || !pushSuportado()) return "indisponivel";
  const permissao = await Notification.requestPermission();
  if (permissao === "denied") return "negado";
  if (permissao !== "granted") return "nao-autorizado";
  const m = await messaging();
  if (!m) return "indisponivel";
  const token = await tokenAtual(m);
  if (!token) return "indisponivel";
  // updateDoc (não setDoc merge): se o documento do responsável não
  // existir, as rules negam criar só com consentimento/token e o erro
  // precisa aparecer, não virar cadastro pela metade.
  // Se a conta estava explicitamente desligada, aparelhos antigos não
  // voltam sozinhos: só este aparelho, que acabou de autorizar, entra.
  // Conta ligada/legada mantém os outros aparelhos já registrados.
  const ref = doc(db, "responsaveis", uid);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error("Conta não encontrada.");
    const dados = snap.data();
    const tokensAnteriores = dados.consentimentoMensagens === false
      ? []
      : tokensPushValidos(dados);
    tx.update(ref, {
      consentimentoMensagens: true,
      consentimentoMensagensEm: serverTimestamp(),
      pushTokens: tokensComNovo(tokensAnteriores, token),
    });
  });
  marcarAtivado(uid);
  await ouvirPushPrimeiroPlano(uid).catch(() => false);
  return "ativado";
}

/**
 * Desliga a chavinha da conta: para de receber mensagens do EduPlay
 * em todos os aparelhos, sem apagar nem desativar a conta e sem mexer
 * nas configurações do celular. Limpa tokens e lembrete pendente; a
 * revogação no FCM deste aparelho é reforço, não condição para parar
 * (o servidor também barra pelo consentimento desligado).
 * Se gravar falhar, o erro sobe e a tela mantém a chavinha ligada.
 */
export async function desativarPush(uid) {
  if (!uid) throw new Error("Conta não identificada.");
  desmarcarAtivado(uid);
  await updateDoc(doc(db, "responsaveis", uid), {
    consentimentoMensagens: false,
    consentimentoMensagensEm: serverTimestamp(),
    pushTokens: [],
    pushLembrar: null,
  });
  try {
    const m = await messaging();
    if (m) {
      const { deleteToken } = await import("firebase/messaging");
      await deleteToken(m).catch(() => {});
    }
  } catch (_) {
    // Consentimento desligado + tokens limpos já param o envio.
  }
  return "desativado";
}


/**
 * Prepara o recebimento com a página aberta (painel do responsável ou
 * admin). Sem isto, mensagem que chega com a página focada cai em
 * onMessage sem ouvinte e some, mesmo com o Firebase aceitando.
 * Só instala ouvinte se a chavinha estiver ligada e este aparelho
 * registrado; nunca pede permissão aqui.
 */
export async function prepararRecebimentoPush(uid) {
  if (!uid) return null;
  return estadoMensagens(uid).catch(() => null);
}
