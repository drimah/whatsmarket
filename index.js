const { default: makeWASocket, useMultiFileAuthState } = require('@whiskeysockets/baileys');
const qrcode = require('qrcode-terminal');

// 🛒 WHATMARKET — SUA CONFIGURAÇÃO EXATA
const NOME_SISTEMA = "📱 WhatsMarket";
// 📌 SUA ORDEM DAS CATEGORIAS (DO JEITO QUE VOCÊ QUER)
const CATEGORIAS = [
  "🥬 Hortifruti",
  "🥩 Açougue / Frios",
  "🥛 Laticínios",
  "🍚 Mercearia",
  "❄️ Congelados",
  "🧼 Limpeza",
  "🧴 Higiene",
  "🥤 Bebidas"
];

// Armazena tudo
let dados = {};
CATEGORIAS.forEach(cat => dados[cat] = []);
let etapa = {}; // controle do que usuário está fazendo

// 🧠 FUNÇÃO PRINCIPAL: ORGANIZA TUDO SOZINHO
function gerarLista() {
  let texto = `🛒 *${NOME_SISTEMA}*\n📋 LISTA DE COMPRAS\n══════════════════════\n\n`;
  CATEGORIAS.forEach(categoria => {
    if (dados[categoria].length > 0) {
      // ORDENA EM ORDEM ALFABÉTICA AUTOMÁTICA
      dados[categoria].sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }));
      texto += `*${categoria}*\n`;
      dados[categoria].forEach(produto => texto += `▢ ${produto}\n`);
      texto += `\n`;
    }
  });
  texto += `══════════════════════\nDigite *menu* para ver opções`;
  return texto;
}

async function iniciar() {
  const { state, saveCreds } = await useMultiFileAuthState('sessao-whatsmarket');
  const sock = makeWASocket({ auth: state, printQRInTerminal: false });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('qr', qr => {
    console.log('📱 ESCANEI ESSE QR CODE NO SEU WHATSAPP:');
    qrcode.generate(qr, { small: true });
  });

  sock.ev.on('messages.upsert', async mensagem => {
    const msg = mensagem.messages[0];
    if (!msg.key.fromMe && msg.message) {
      const texto = msg.message.conversation?.trim().toLowerCase() || '';
      const grupo = msg.key.remoteJid;

      // 📌 MENU PRINCIPAL
      if (texto === 'menu' || texto === '!menu') {
        await sock.sendMessage(grupo, {
          text: `🛒 *${NOME_SISTEMA}*\n\nEscolha o que fazer:\n\n➕ *1* — Adicionar Produto\n📂 *2* — Adicionar Nova Categoria\n📄 *3* — Ver Lista Completa\n✅ *4* — Marcar como Comprado\n🧹 *5* — Limpar Comprados`
        });
        etapa[grupo] = 'escolha';
      }

      // 📌 ADICIONAR PRODUTO
      else if (texto === '1' && etapa[grupo] === 'escolha') {
        let listaCat = '📂 Escolha a categoria (digite o número):\n';
        CATEGORIAS.forEach((cat, i) => listaCat += `${i+1} — ${cat}\n`);
        await sock.sendMessage(grupo, { text: listaCat });
        etapa[grupo] = 'escolher_categoria';
      }
      else if (etapa[grupo] === 'escolher_categoria') {
        const num = parseInt(texto)-1;
        if (num >=0 && num < CATEGORIAS.length) {
          etapa[grupo] = {acao:'add_prod', cat: CATEGORIAS[num]};
          await sock.sendMessage(grupo, { text: `✅ Categoria: *${CATEGORIAS[num]}*\nAgora digite o nome do produto:` });
        }
      }
      else if (etapa[grupo]?.acao === 'add_prod') {
        dados[etapa[grupo].cat].push(texto);
        await sock.sendMessage(grupo, { text: `✅ *${texto.toUpperCase()}* adicionado!\n\n${gerarLista()}` });
        delete etapa[grupo];
      }

      // 📌 VER LISTA
      else if (texto === '3' && etapa[grupo] === 'escolha') {
        await sock.sendMessage(grupo, { text: gerarLista() });
        delete etapa[grupo];
      }
    }
  });
}

iniciar();
console.log('✅ WhatsMarket INICIADO COM SUCESSO!');