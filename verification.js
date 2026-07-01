const {
  Events,
  PermissionFlagsBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} = require('discord.js');
const { VERIFICATION_CHANNEL_NAME } = require('./config');
const { sendLog } = require('./logging');

const RULES_TEXT =
  '1️⃣ Rispetta tutti i membri e lo staff: niente insulti, discriminazioni o molestie.\n' +
  '2️⃣ Vietati spam, pubblicità non autorizzata e link di invito ad altri server.\n' +
  '3️⃣ Vietati contenuti NSFW, illegali o violenti.\n' +
  '4️⃣ Usa i canali in modo pertinente al loro argomento.\n' +
  '5️⃣ Segui sempre le indicazioni dello staff.\n\n' +
  'Cliccando "✅ Accetto il regolamento" confermi di aver letto e accettato queste regole e ottieni accesso al resto del server.';

function findMemberRole(guild) {
  return guild.roles.cache.find((r) => r.name === '👤 Membro');
}

function buildVerificationComponents() {
  return [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('verify_accept').setLabel('✅ Accetto il regolamento').setStyle(ButtonStyle.Success)
    ),
  ];
}

async function postVerificationPanel(channel) {
  const embed = new EmbedBuilder()
    .setTitle('📜 Regolamento del server')
    .setDescription(RULES_TEXT)
    .setColor(0x2ecc71);

  await channel.send({ embeds: [embed], components: buildVerificationComponents() }).catch(() => {});
}

function registerVerification(client) {
  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || !message.guild) return;
    if (message.channel.name !== VERIFICATION_CHANNEL_NAME) return;
    if (message.content !== '!verifica-panel') return;
    if (!message.member.permissions.has(PermissionFlagsBits.ManageChannels)) {
      await message.reply('Serve il permesso Gestisci Canali per pubblicare il pannello di verifica.');
      return;
    }
    await postVerificationPanel(message.channel);
    await message.delete().catch(() => {});
  });

  client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isButton() || interaction.customId !== 'verify_accept') return;

    const memberRole = findMemberRole(interaction.guild);
    if (!memberRole) {
      await interaction.reply({ content: 'Ruolo Membro non trovato, contatta lo staff.', ephemeral: true });
      return;
    }

    if (interaction.member.roles.cache.has(memberRole.id)) {
      await interaction.reply({ content: 'Sei già verificato! ✅', ephemeral: true });
      return;
    }

    await interaction.member.roles.add(memberRole).catch(() => {});
    await interaction.reply({ content: 'Verifica completata! Benvenuto/a nel server 🎉', ephemeral: true });

    await sendLog(interaction.guild, 'log-moderazione', {
      content: `✅ ${interaction.user.tag} ha completato la verifica e ha ottenuto il ruolo Membro.`,
    });
  });
}

module.exports = { registerVerification, postVerificationPanel };
