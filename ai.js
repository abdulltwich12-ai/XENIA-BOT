const { Events } = require('discord.js');
const Anthropic = require('@anthropic-ai/sdk');
const { AI_CHANNEL_NAME } = require('./config');

const MAX_HISTORY_MESSAGES = 12;
const HISTORY_TTL_MS = 30 * 60_000;
const COOLDOWN_MS = 3_000;

const SYSTEM_PROMPT =
  'Sei l\'assistente IA del server Discord "XENIA". Rispondi sempre in italiano, in modo chiaro, utile, cordiale e conciso. ' +
  'Se non conosci la risposta, ammettilo invece di inventare. Evita risposte eccessivamente lunghe salvo richieste esplicite di dettaglio.';

const conversations = new Map(); // userId -> { messages: [], lastActivity: number }
const cooldowns = new Map(); // userId -> timestamp

function getConversation(userId) {
  const now = Date.now();
  const existing = conversations.get(userId);
  if (existing && now - existing.lastActivity < HISTORY_TTL_MS) {
    existing.lastActivity = now;
    return existing;
  }
  const fresh = { messages: [], lastActivity: now };
  conversations.set(userId, fresh);
  return fresh;
}

function trimHistory(conversation) {
  if (conversation.messages.length > MAX_HISTORY_MESSAGES) {
    conversation.messages = conversation.messages.slice(-MAX_HISTORY_MESSAGES);
  }
}

function registerAi(client) {
  if (!process.env.ANTHROPIC_API_KEY) {
    console.warn('ANTHROPIC_API_KEY mancante nel file .env: il canale #assistente-ia resterà inattivo.');
    return;
  }

  const anthropic = new Anthropic();

  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || !message.guild) return;
    if (message.channel.name !== AI_CHANNEL_NAME) return;

    if (message.content.trim() === '!reset') {
      conversations.delete(message.author.id);
      await message.reply('Memoria della conversazione azzerata.').catch(() => {});
      return;
    }

    const now = Date.now();
    const lastUse = cooldowns.get(message.author.id) ?? 0;
    if (now - lastUse < COOLDOWN_MS) {
      await message.react('⏳').catch(() => {});
      return;
    }
    cooldowns.set(message.author.id, now);

    const conversation = getConversation(message.author.id);
    conversation.messages.push({ role: 'user', content: message.content });

    await message.channel.sendTyping().catch(() => {});

    try {
      const response = await anthropic.messages.create({
        model: 'claude-opus-4-8',
        max_tokens: 1024,
        system: SYSTEM_PROMPT,
        messages: conversation.messages,
      });

      const textBlock = response.content.find((block) => block.type === 'text');
      const reply = textBlock?.text?.slice(0, 1900) || 'Non sono riuscito a generare una risposta.';

      conversation.messages.push({ role: 'assistant', content: reply });
      trimHistory(conversation);

      await message.reply(reply);
    } catch (error) {
      console.error('Errore nella chiamata a Claude:', error);
      conversation.messages.pop();
      await message.reply('⚠️ Si è verificato un errore contattando l\'IA. Riprova tra poco.').catch(() => {});
    }
  });
}

module.exports = { registerAi };
