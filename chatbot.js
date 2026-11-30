// =====================================
// SALVAR TODA A ALTERAÇÃO DO DIA (OBRIGATÓRIO) 
// =====================================
// git add .
// git commit -m "Explique o que você fez hoje, como se fosse um comentário"
// git push
// =====================================
// IMPORTAÇÕES
// =====================================
const path = require("path");
const os = require("os");
const qrcode = require("qrcode-terminal");
const { Client, MessageMedia, LocalAuth } = require("whatsapp-web.js");

// Adaptação para Windows: o Chromium ativo mantém arquivos como 'lockfile' abertos.
// Essa classe evita que o Node caia com EBUSY ao renovar o QR Code ou ao receber LOGOUT.
class SafeLocalAuth extends LocalAuth {
  async logout() {
    if (this.userDataDir) {
      try {
        await super.logout();
      } catch (e) {
        const msg = e && (e.message || String(e));
        if (msg.includes("EBUSY") || msg.includes("EPERM") || msg.includes("resource busy")) {
          return;
        }
        console.warn("⚠️ Aviso ao limpar sessão:", msg);
      }
    }
  }
}

// Protege contra quedas quando o WhatsApp Web redireciona durante avaliações internas do Puppeteer
Client.prototype._registerFramenavigatedHandler = function () {
  if (this._framenavigatedRegistered) return;
  this._framenavigatedRegistered = true;

  this.pupPage.on("framenavigated", async (frame) => {
    if (frame.parentFrame() !== null) return;

    const isLogout =
      frame.url().includes("post_logout=1") || this.lastLoggedOut;

    if (isLogout) {
      this.emit("disconnected", "LOGOUT");
      try {
        await this.authStrategy.logout();
      } catch (e) { }
      try {
        await this.authStrategy.beforeBrowserInitialized();
        await this.authStrategy.afterBrowserInitialized();
      } catch (e) { }
      this.lastLoggedOut = false;
    }

    try {
      const storeAvailable = await this.pupPage.evaluate(() => {
        return typeof window.WWebJS !== "undefined";
      });

      if (!isLogout && storeAvailable) return;

      await this.inject();
    } catch (err) {
      // Ignora erro de contexto destruído caso a página ainda esteja navegando
    }
  });
};

// Evita que erros pontuais de rede/navegação do Puppeteer fechem o bot
process.on("unhandledRejection", (err) => {
  if (
    err &&
    err.message &&
    (err.message.includes("Execution context was destroyed") ||
      err.message.includes("Target closed") ||
      err.message.includes("Session closed"))
  ) {
    return;
  }
  console.error("⚠️ Erro assíncrono capturado:", err);
});

// =====================================
// CONFIGURAÇÃO DO CLIENTE
// =====================================
const client = new Client({
  authStrategy: new SafeLocalAuth({
    dataPath: path.join(os.homedir(), ".wwebjs_auth_chatbot"),
  }),
  puppeteer: {
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
    ],
  },
});

// =====================================
// QR CODE
// =====================================
client.on("qr", (qr) => {
  console.log("📲 Escaneie o QR Code abaixo:");
  qrcode.generate(qr, { small: true });
});

// =====================================
// WHATSAPP CONECTADO
// =====================================
client.on("ready", () => {
  console.log("✅ Tudo certo! WhatsApp conectado.");
});

// =====================================
// DESCONEXÃO
// =====================================
client.on("disconnected", (reason) => {
  console.log("⚠️ Desconectado!:", reason);
});

// =====================================
// INICIALIZA
// =====================================
client.initialize();

// =====================================
// FUNÇÃO DE DELAY
// =====================================
const delay = (ms) => new Promise((res) => setTimeout(res, ms));

// =====================================
// FUNIL DE MENSAGENS (SOMENTE PRIVADO)
// =====================================
client.on("message", async (msg) => {
  try {
    // ❌ IGNORA QUALQUER COISA QUE NÃO SEJA CONVERSA PRIVADA
    if (!msg.from || msg.from.endsWith("@g.us") || msg.author || msg.from.includes("@broadcast") || msg.from.includes("@newsletter")) return;

    const texto = msg.body ? msg.body.trim().toLowerCase() : "";
    if (!texto) return;

    // Função de digitação segura (sem quebrar se a API do WhatsApp Web oscilar)
    const typing = async () => {
      await delay(3000);
      try {
        await client.pupPage.evaluate((chatId) => {
          if (window.WWebJS && typeof window.WWebJS.sendChatstate === "function") {
            window.WWebJS.sendChatstate("typing", chatId);
          }
        }, msg.from);
      } catch (e) {
        // Ignora caso a versão web do WhatsApp não suporte o estado de digitação no momento
      }
      await delay(1500);
    };

    // =====================================
    // 1. MENSAGEM INICIAL / MENU
    // =====================================
    if (/^(menu|oi|olá|ola|bom dia|boa tarde|boa noite|inicio|início|começar)$/i.test(texto)) {

      await typing();

      const hora = new Date().getHours();
      let saudacao = "Olá";

      if (hora >= 5 && hora < 12) saudacao = "Bom dia";
      else if (hora >= 12 && hora < 18) saudacao = "Boa tarde";
      else saudacao = "Boa noite";

      const mensagemBoasVindas =
        `*${saudacao}!* 👋 Seja bem-vindo à *DeepDevs*.

Somos especializados em soluções digitais completas para impulsionar seu negócio e presença online.

Como podemos ajudar você hoje?

━━━━━━━━━━━━━━━━━━━━━
📌 *Nossos Serviços:*
━━━━━━━━━━━━━━━━━━━━━

🌐 *1* - Desenvolvimento de Sites
🤖 *2* - Chatbots & Automações
☁️ *3* - Hospedagem & Infraestrutura

━━━━━━━━━━━━━━━━━━━━━
👉 *Digite 1, 2 ou 3* para ver detalhes, termos e valores de cada serviço.

🌐 *Acesse nosso site oficial:*
https://deepdevs-organization.github.io/deepdevs-org-contact/`;

      await client.sendMessage(msg.from, mensagemBoasVindas);

    }

    // =====================================
    // 2. OPÇÃO 1 - DESENVOLVIMENTO DE SITES
    // =====================================
    else if (/^(1|opcao 1|opção 1|site|sites|desenvolvimento de sites|desenvolvimento)$/i.test(texto)) {

      await typing();

      const respostaSites =
        `🌐 *Desenvolvimento de Sites — DeepDevs*

*Termos e Valores:*
• O investimento para criação de um site varia de acordo com o escopo, tamanho e funcionalidades do projeto.
• Em geral, os valores médios ficam entre *R$ 750 e R$ 2.000*.
• O valor pode ser discutido e ajustado conforme o que você precisa:
  - *Planos mais baixos:* Ideais para Landing Pages de alta conversão, sites one-page, portfólios e páginas institucionais enxutas (ótimo custo-benefício e entrega rápida).
  - *Planos mais altos:* Indicados para portais corporativos complexos, lojas virtuais (e-commerce), blogs com painel administrativo e plataformas web personalizadas com banco de dados.

*O que está incluso:*
✅ Layout moderno, exclusivo e profissional
✅ 100% responsivo (otimizado para celular, tablet e computador)
✅ Alta performance e carregamento rápido
✅ Botão e integração direta com WhatsApp
✅ Otimização inicial para o Google (SEO)

━━━━━━━━━━━━━━━━━━━━━
Deseja falar com um membro da DeepDevs?
*(Responda com Sim ou Não)*`;

      await client.sendMessage(msg.from, respostaSites);

    }

    // =====================================
    // 3. OPÇÃO 2 - CHATBOTS & AUTOMAÇÕES
    // =====================================
    else if (/^(2|opcao 2|opção 2|chatbot|chatbots|automação|automacao|automações|automacoes|bot|robô|robo)$/i.test(texto)) {

      await typing();

      const respostaChatbots =
        `🤖 *Chatbots & Automações — DeepDevs*

*Termos e Valores:*
• O valor de implementação depende do volume de mensagens, complexidade dos fluxos e integrações desejadas.
• Geralmente, os valores variam entre *R$ 350 e R$ 2.000*:
  - *Planos mais baixos:* Bots de triagem no WhatsApp, respostas automáticas para dúvidas frequentes (FAQ), menus interativos e direcionamento de chamados (ótimo para não deixar nenhum cliente esperando).
  - *Planos mais altos:* Automações avançadas com Inteligência Artificial, integração com bancos de dados, disparo de notificações/lembretes automáticos e conexão com sistemas internos ou CRM.

*O que está incluso:*
✅ Atendimento automático 24 horas por dia, 7 dias por semana
✅ Sem filas de espera para os seus clientes
✅ Economia de tempo da sua equipe
✅ Configuração estável e personalizada para o seu negócio

━━━━━━━━━━━━━━━━━━━━━
Deseja falar com um membro da DeepDevs?
*(Responda com Sim ou Não)*`;

      await client.sendMessage(msg.from, respostaChatbots);

    }

    // =====================================
    // 4. OPÇÃO 3 - HOSPEDAGEM & INFRAESTRUTURA
    // =====================================
    else if (/^(3|opcao 3|opção 3|hospedagem|hospedagens|infra|infraestrutura|servidor|servidores)$/i.test(texto)) {

      await typing();

      const respostaHospedagem =
        `☁️ *Hospedagem & Infraestrutura — DeepDevs*

*Termos e Valores:*
• Os custos de hospedagem variam conforme o consumo de tráfego, armazenamento e capacidade de processamento necessária.
• Trabalhamos com opções flexíveis:
  - *Planos mais baixos:* A partir de *R$ 30 a R$ 60/mês* (hospedagem eficiente e econômica para sites institucionais, blogs e páginas de apresentação).
  - *Planos mais altos:* A partir de *R$ 120 a R$ 350+/mês* (servidores cloud dedicados, VPS de alta performance, bancos de dados escaláveis e suporte prioritário para sistemas robustos ou grande tráfego).

*O que está incluso:*
✅ Certificados de segurança SSL gratuitos
✅ Monitoramento contínuo de estabilidade e alta disponibilidade
✅ Backups periódicos de segurança
✅ Suporte técnico especializado da equipe DeepDevs

━━━━━━━━━━━━━━━━━━━━━
Deseja falar com um membro da DeepDevs?
*(Responda com Sim ou Não)*`;

      await client.sendMessage(msg.from, respostaHospedagem);

    }

    // =====================================
    // 5. RESPOSTA À PERGUNTA (SIM / NÃO)
    // =====================================
    else if (/^(sim|s|quero|desejo|com certeza|claro|por favor|pode ser|falar)$/i.test(texto)) {

      await typing();

      const respostaSim =
        `🚀 *Excelente!*

Já registramos sua solicitação. Um membro da equipe *DeepDevs* entrará em contato diretamente por aqui em instantes para entender seu projeto, tirar dúvidas e alinhar uma proposta sob medida!

Enquanto isso, você também pode conhecer nossos projetos em:
🌐 https://deepdevs-organization.github.io/deepdevs-org-contact/

Aguarde um momento, logo retornamos! 👋`;

      await client.sendMessage(msg.from, respostaSim);

    }

    else if (/^(não|nao|n|agora não|agora nao|depois|nenhum)$/i.test(texto)) {

      await typing();

      const respostaNao =
        `Tudo bem! 😊

Caso tenha qualquer dúvida futura ou queira conhecer mais detalhes, basta digitar *menu* a qualquer momento por aqui.

A *DeepDevs* agradece seu contato e estamos à disposição! Tenha um ótimo dia! 👋`;

      await client.sendMessage(msg.from, respostaNao);

    }

    // =====================================
    // 6. MENSAGEM PADRÃO / GUIA DO MENU
    // =====================================
    else {

      await typing();

      const respostaPadrao =
        `Olá! Não consegui identificar a opção digitada. 🤔

Por favor, escolha uma das opções abaixo digitando o número correspondente:

🌐 *1* - Desenvolvimento de Sites
🤖 *2* - Chatbots & Automações
☁️ *3* - Hospedagem & Infraestrutura

Ou digite *menu* para ver a apresentação completa.`;

      await client.sendMessage(msg.from, respostaPadrao);

    }


  } catch (error) {
    console.error("❌ Erro no processamento da mensagem:", error);
  }
});
// =====================================
// COMANDOS IMPORTANTES
// =====================================
// CRTL + C = Finaliza o script
// Node + "nome do arquivo" = Inicia o script
// =====================================