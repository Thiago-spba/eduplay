// Marca persistente do aparelho para a trava do teste grátis
// (pedido do Thiago, 28/12/2026).
//
// A marca guarda SÓ um identificador aleatório e a data em que o
// teste grátis foi usado neste aparelho — nenhum dado pessoal. Ela
// fica gravada em três armazenamentos do navegador ao mesmo tempo
// (localStorage, IndexedDB e Cache Storage): apagar um deles por
// acidente não apaga a marca, porque na leitura as cópias restantes
// restauram as que faltam. Quem apagar tudo de propósito gera um
// identificador novo — por isso esta é a camada complementar; a
// principal é a trava por e-mail no servidor.
//
// O identificador vai para o servidor na sincronização do teste
// (sincronizarTrialResponsavel), que guarda só o hash dele. Aparelho
// compartilhado: se outra pessoa da família cadastrar no mesmo
// aparelho, ela não ganha um teste novo aqui — mas assinar continua
// possível normalmente, e o e-mail dela não fica marcado.

export const CHAVE_MARCA_APARELHO = "eduplay_marca_aparelho_v1";

export function parseMarca(bruto) {
  if (!bruto) return null;
  try {
    const dados = typeof bruto === "string" ? JSON.parse(bruto) : bruto;
    if (!dados || typeof dados.id !== "string") return null;
    if (!/^[a-zA-Z0-9-]{16,64}$/.test(dados.id)) return null;
    const testeUsadoEm =
      typeof dados.testeUsadoEm === "string" &&
      !Number.isNaN(new Date(dados.testeUsadoEm).getTime())
        ? dados.testeUsadoEm
        : null;
    return { id: dados.id, testeUsadoEm };
  } catch {
    return null;
  }
}

/**
 * Junta as cópias encontradas nos armazenamentos: vale o primeiro
 * identificador válido e a data de uso mais antiga entre elas. Se
 * qualquer cópia disser "teste já usado", o aparelho está marcado.
 */
export function combinarMarcas(copias) {
  const validas = (copias || []).map(parseMarca).filter(Boolean);
  if (!validas.length) return null;
  const datas = validas
    .map((m) => m.testeUsadoEm)
    .filter(Boolean)
    .sort();
  return { id: validas[0].id, testeUsadoEm: datas[0] || null };
}

function novoId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `aparelho-${Date.now()}-${Math.random().toString(36).slice(2, 14)}`;
}

// ── Adaptadores (cada um falha em silêncio: navegador antigo, modo
// privado, permissão negada — a marca vive nas cópias que der) ─────

const local = {
  async ler() {
    try {
      return localStorage.getItem(CHAVE_MARCA_APARELHO);
    } catch {
      return null;
    }
  },
  async gravar(texto) {
    try {
      localStorage.setItem(CHAVE_MARCA_APARELHO, texto);
    } catch { /* sem localStorage */ }
  },
};

function abrirIDB() {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      const pedido = indexedDB.open("eduplay-aparelho", 1);
      pedido.onupgradeneeded = () => {
        pedido.result.createObjectStore("marca");
      };
      pedido.onsuccess = () => resolve(pedido.result);
      pedido.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

const idb = {
  async ler() {
    const db = await abrirIDB();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const req = db
          .transaction("marca", "readonly")
          .objectStore("marca")
          .get(CHAVE_MARCA_APARELHO);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  },
  async gravar(texto) {
    const db = await abrirIDB();
    if (!db) return;
    await new Promise((resolve) => {
      try {
        const tx = db.transaction("marca", "readwrite");
        tx.objectStore("marca").put(texto, CHAVE_MARCA_APARELHO);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  },
};

const cacheStorage = {
  async ler() {
    try {
      if (typeof caches === "undefined") return null;
      const cache = await caches.open("eduplay-aparelho-v1");
      const resp = await cache.match("/__eduplay_marca_aparelho__");
      return resp ? await resp.text() : null;
    } catch {
      return null;
    }
  },
  async gravar(texto) {
    try {
      if (typeof caches === "undefined") return;
      const cache = await caches.open("eduplay-aparelho-v1");
      await cache.put(
        "/__eduplay_marca_aparelho__",
        new Response(texto, { headers: { "Content-Type": "application/json" } }),
      );
    } catch { /* sem Cache Storage */ }
  },
};

const ARMAZENAMENTOS = [local, idb, cacheStorage];

async function gravarEmTodos(marca) {
  const texto = JSON.stringify(marca);
  await Promise.allSettled(ARMAZENAMENTOS.map((a) => a.gravar(texto)));
}

/**
 * Lê a marca de todos os armazenamentos, restaura as cópias que
 * faltam e cria um identificador novo se o aparelho nunca foi
 * marcado. Retorna { id, testeUsadoEm } — testeUsadoEm preenchido
 * significa "este aparelho já usou o teste grátis".
 */
export async function obterMarcaAparelho() {
  const copias = await Promise.allSettled(ARMAZENAMENTOS.map((a) => a.ler()));
  const marca = combinarMarcas(
    copias.map((c) => (c.status === "fulfilled" ? c.value : null)),
  ) || { id: novoId(), testeUsadoEm: null };
  await gravarEmTodos(marca);
  return marca;
}

/**
 * Marca este aparelho como "teste grátis usado" a partir da data de
 * início do teste confirmada pelo servidor. Mantém a data mais
 * antiga se já houver marca.
 */
export async function marcarTesteUsadoNoAparelho(inicioISO) {
  const atual = await obterMarcaAparelho();
  const datas = [atual.testeUsadoEm, inicioISO]
    .filter((d) => d && !Number.isNaN(new Date(d).getTime()))
    .sort();
  const marca = { id: atual.id, testeUsadoEm: datas[0] || new Date().toISOString() };
  await gravarEmTodos(marca);
  return marca;
}
