const { Events, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const { RULES_CHANNEL_NAME } = require('./config');

const RULES_TEXT =
  '1️⃣ Rispetta tutti i membri e lo staff: niente insulti, discriminazioni o molestie.\n' +
  '2️⃣ Vietati spam, pubblicità non autorizzata e link di invito ad altri server.\n' +
  '3️⃣ Vietati contenuti NSFW, illegali o violenti.\n' +
  '4️⃣ Usa i canali in modo pertinente al loro argomento.\n' +
  '5️⃣ Segui sempre le indicazioni dello staff.\n\n' +
  'Il mancato rispetto del regolamento può portare ad avvertimenti, timeout, kick o ban a discrezione dello staff.';

async function postRulesPanel(channel) {
  const embed = new EmbedBuilder().setTitle('📜 Regolamento del server').setDescription(RULES_TEXT).setColor(0x2ecc71);

  await channel.send({ embeds: [embed] }).catch(() => {});
}

function registerRules(client) {
  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || !message.guild) return;
    if (message.channel.name !== RULES_CHANNEL_NAME) return;
    if (message.content !== '!regole-panel') return;
    if (!message.member.permissions.has(PermissionFlagsBits.ManageChannels)) {
      await message.reply('Serve il permesso Gestisci Canali per pubblicare il regolamento.');
      return;
    }
    await postRulesPanel(message.channel);
    await message.delete().catch(() => {});
  });
}

module.exports = { registerRules, postRulesPanel, RULES_TEXT };
