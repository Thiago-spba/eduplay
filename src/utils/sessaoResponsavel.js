// Detecta, sem baixar o Firebase, se pode existir uma sessão de responsável
// salva neste aparelho. O Firebase Auth (persistência local) guarda o usuário
// no IndexedDB "firebaseLocalStorageDb", na loja "firebaseLocalStorage", com
// chave "firebase:authUser:<apiKey>:[DEFAULT]". Ler isso é só uma dica para
// decidir se vale carregar o Auth na landing: quem confirma a sessão de
// verdade continua sendo o onAuthStateChanged.
//
// Retorna:
//   true  -> há usuário não-anônimo salvo: carregar o Auth e confirmar
//   false -> não há sessão de responsável: landing não baixa Firebase nenhum
//   null  -> não deu para saber (navegador sem indexedDB.databases(), erro
//            de leitura...): o chamador decide o fallback (ex.: idle)
//
// Importante: nunca abrir o banco sem confirmar que ele já existe — criar um
// "firebaseLocalStorageDb" vazio atrapalharia a persistência do próprio
// Firebase depois. Por isso, sem indexedDB.databases(), retorna null.
export async function podeTerSessaoResponsavel() {
  try {
    if (typeof indexedDB === "undefined" || !indexedDB.databases) return null;

    const bancos = await indexedDB.databases();
    if (!bancos.some((b) => b.name === "firebaseLocalStorageDb")) return false;

    const registros = await new Promise((resolve, reject) => {
      const abertura = indexedDB.open("firebaseLocalStorageDb");
      abertura.onerror = () => reject(abertura.error);
      abertura.onsuccess = () => {
        const banco = abertura.result;
        if (!banco.objectStoreNames.contains("firebaseLocalStorage")) {
          banco.close();
          resolve([]);
          return;
        }
        const pedido = banco
          .transaction("firebaseLocalStorage", "readonly")
          .objectStore("firebaseLocalStorage")
          .getAll();
        pedido.onerror = () => {
          banco.close();
          reject(pedido.error);
        };
        pedido.onsuccess = () => {
          banco.close();
          resolve(pedido.result || []);
        };
      };
    });

    for (const registro of registros) {
      const chave = registro?.fbase_key || "";
      if (!chave.startsWith("firebase:authUser:")) continue;
      let valor = registro.value;
      if (typeof valor === "string") {
        try {
          valor = JSON.parse(valor);
        } catch {
          return true; // formato inesperado: na dúvida, confirma com o Auth
        }
      }
      // Sessão anônima é da criança/demo — não é responsável logado.
      if (valor && valor.isAnonymous !== true) return true;
      if (!valor) return true;
    }
    return false;
  } catch {
    return null;
  }
}
