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

🖥️ *1* - Desenvolvimento de Sites 
🤖 *2* - Chatbots & Automações     
🛅 *3* - Hospedagem & Infraestrutura

━━━━━━━━━━━━━━━━━━━━━

👉 *Digite 1, 2 ou 3* para ver detalhes, termos e valores de cada serviço.

🌐 *Exemplos de nossos sites:*
━━━━━━━━━━━━━━━━━━━━━
https://deepdevs-organization.github.io/deepdevs-org-contact/
━━━━━━━━━━━━━━━━━━━━━
https://gabrieljpl.github.io/FrontEnd-Portifolio-Med/`;

      await client.sendMessage(msg.from, mensagemBoasVindas);

    }

    // =====================================
    // 2. OPÇÃO 1 - DESENVOLVIMENTO DE SITES
    // =====================================
    else if (/^(1|opcao 1|opção 1|site|sites|desenvolvimento de sites|desenvolvimento)$/i.test(texto)) {

      await typing();

      const respostaSites =
        `🌐 *Desenvolvimento de Sites — DeepDevs*

*Valores:*
• De R$ 750 a R$ 2.000 

-  O custo de um site pode variar de acordo com o que o cliente deseja
- *O valor pode ser discutido e ajustado conforme o que você precisa:*

  - *Planos mais baixos:* Indicados para divulgações, apresentações e funcionalidade simples
  - *Planos mais altos:* Indicados para maior aproveitamento

*O que está incluso:*
✅ Customização do cliente
✅ 100% compatível com celular e tablets
✅ Otimização
✅ Redes integradas (decisão do cliente)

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
        `🤖 *Chatbots — DeepDevs*

*Valores:*
• De *R$ 350 e R$ 550*:

-  O valor dos bots dependem da quantidade de mensagens, tamanho das mensagens e frequência
- *O valor pode ser discutido e ajustado conforme o que você precisa:*

  - *Plano:* Bots no WhatsApp, respostas automáticas para dúvidas frequentes, respostas rápidas e mensagem customizada pelo cliente.

*O que está incluso:*
✅ Atendimento automático 24 horas por dia, 7 dias por semana
✅ Sem filas de espera para os seus clientes
✅ Economia de tempo da sua equipe
✅ Configuração estável e personalizada para o seu negócio

━━━━━━━━━━━━━━━━━━━━━
O número utilizado pelos bots tem que ser fornecido pelo cliente!!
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
        `🛅 *Hospedagem & Infraestrutura — DeepDevs*

*Termos e Valores:*
• Os custos de hospedagem variam conforme o consumo de tráfego, armazenamento e capacidade de processamento necessária.
• Trabalhamos com opções flexíveis:

  - *Planos mais baixos:* A partir de *R$ 49,99 a R$ 79,99/mês*.
  - *Planos mais altos:* A partir de *R$ 129,99 a R$ 299,99/mês*.

*O que está incluso:*
✅ Monitoramento contínuo de estabilidade e alta disponibilidade
✅ Suporte técnico especializado da equipe DeepDevs
✅ Manutenção 

━━━━━━━━━━━━━━━━━━━━━
Domínio do site deve estar no nome do cliente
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
        `💻 *Excelente!*

Já registramos sua solicitação. Um membro da equipe *DeepDevs* entrará em contato diretamente por aqui em instantes para entender seu projeto, tirar dúvidas e alinhar uma proposta sob medida!

Enquanto isso, você também pode conhecer nossos projetos em:
🌐 *Exemplos de nossos sites:*
━━━━━━━━━━━━━━━━━━━━━
https://deepdevs-organization.github.io/deepdevs-org-contact/
━━━━━━━━━━━━━━━━━━━━━
https://gabrieljpl.github.io/FrontEnd-Portifolio-Med/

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
        `❌ Olá! Não consegui identificar a opção digitada ❌

Por favor, escolha uma das opções abaixo digitando o número correspondente:

🖥️ *1* - Desenvolvimento de Sites
🤖 *2* - Chatbots & Automações
🛅 *3* - Hospedagem & Infraestrutura

Ou digite *menu* para ver a apresentação completa.

━━━━━━━━━━━━━━━━━━━━━

🌐 *Exemplos de nossos sites:*
━━━━━━━━━━━━━━━━━━━━━
https://deepdevs-organization.github.io/deepdevs-org-contact/
━━━━━━━━━━━━━━━━━━━━━
https://gabrieljpl.github.io/FrontEnd-Portifolio-Med/`;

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