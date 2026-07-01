const { Events, PermissionFlagsBits, GuildVerificationLevel } = require('discord.js');
const { sendLog } = require('./logging');

const RAID_WINDOW_MS = 10_000;
const RAID_THRESHOLD = 6;
const RAID_ALERT_DURATION_MS = 10 * 60_000;

const SPAM_WINDOW_MS = 6_000;
const SPAM_THRESHOLD = 5;
const SPAM_TIMEOUT_MS = 5 * 60_000;

const MENTION_SPAM_THRESHOLD = 5;
const MENTION_TIMEOUT_MS = 10 * 60_000;

const INVITE_REGEX = /(discord\.gg|discord(?:app)?\.com\/invite)\/[a-z0-9-]+/i;

const joinTimestamps = new Map(); // guildId -> number[]
const raidActive = new Set(); // guildId
const messageTimestamps = new Map(); // userId -> number[]

function isExempt(member) {
  return member?.permissions?.has(PermissionFlagsBits.ManageMessages) ?? false;
}

async function triggerRaidAlert(guild) {
  if (raidActive.has(guild.id)) return;
  raidActive.add(guild.id);

  const previousLevel = guild.verificationLevel;
  try {
    if (previousLevel < GuildVerificationLevel.High) {
      await guild.setVerificationLevel(GuildVerificationLevel.High, 'Anti-raid: picco di nuovi ingressi rilevato');
    }
  } catch (error) {
    console.error('Impossibile alzare il livello di verifica:', error);
  }

  await sendLog(guild, 'log-sicurezza', {
    content:
      '🚨 **Possibile raid rilevato!** Rilevato un picco anomalo di nuovi ingressi nel server. ' +
      'Livello di verifica alzato temporaneamente ad "Alto" per 10 minuti.',
  });

  setTimeout(async () => {
    try {
      if (guild.verificationLevel !== previousLevel) {
        await guild.setVerificationLevel(previousLevel, 'Anti-raid: fine periodo di allerta');
      }
    } catch (error) {
      console.error('Impossibile ripristinare il livello di verifica:', error);
    } finally {
      raidActive.delete(guild.id);
      await sendLog(guild, 'log-sicurezza', {
        content: '✅ Allerta raid terminata, livello di verifica ripristinato.',
      });
    }
  }, RAID_ALERT_DURATION_MS);
}

function registerSecurity(client) {
  client.on(Events.GuildMemberAdd, async (member) => {
    const guild = member.guild;
    const now = Date.now();
    const recent = (joinTimestamps.get(guild.id) ?? []).filter((t) => now - t < RAID_WINDOW_MS);
    recent.push(now);
    joinTimestamps.set(guild.id, recent);

    if (recent.length >= RAID_THRESHOLD) {
      await triggerRaidAlert(guild);
    }
  });

  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || !message.guild || !message.member) return;
    if (isExempt(message.member)) return;

    if (INVITE_REGEX.test(message.content)) {
      await message.delete().catch(() => {});
      await sendLog(message.guild, 'log-sicurezza', {
        content: `🔗 Link di invito rimosso da ${message.author.tag} in <#${message.channelId}>.`,
      });
      return;
    }

    const mentionCount = message.mentions.users.size + message.mentions.roles.size;
    if (mentionCount >= MENTION_SPAM_THRESHOLD) {
      await message.delete().catch(() => {});
      await message.member.timeout(MENTION_TIMEOUT_MS, 'Anti-spam: menzioni eccessive').catch(() => {});
      await sendLog(message.guild, 'log-sicurezza', {
        content: `⛔ ${message.author.tag} silenziato 10 minuti per menzioni eccessive (${mentionCount} in un messaggio).`,
      });
      return;
    }

    const now = Date.now();
    const recent = (messageTimestamps.get(message.author.id) ?? []).filter((t) => now - t < SPAM_WINDOW_MS);
    recent.push(now);
    messageTimestamps.set(message.author.id, recent);

    if (recent.length >= SPAM_THRESHOLD) {
      messageTimestamps.set(message.author.id, []);
      await message.member.timeout(SPAM_TIMEOUT_MS, 'Anti-spam: flood di messaggi').catch(() => {});
      await sendLog(message.guild, 'log-sicurezza', {
        content: `⛔ ${message.author.tag} silenziato 5 minuti per flood di messaggi (${recent.length} in ${SPAM_WINDOW_MS / 1000}s).`,
      });
    }
  });
}

module.exports = { registerSecurity };
