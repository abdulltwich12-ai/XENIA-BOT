const {
  Events,
  ChannelType,
  PermissionFlagsBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} = require('discord.js');
const { TICKET_CATEGORY_NAME, TICKET_PANEL_CHANNEL_NAME, WAITING_ROOM_NAME } = require('./config');
const { sendLog } = require('./logging');
const { isPremium } = require('./premium');

const TICKET_COOLDOWN_MS = 30_000;
const lastTicketAt = new Map(); // userId -> timestamp
const openTicketsByUser = new Map(); // userId -> channelId

function buildPanelComponents() {
  return [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('ticket_open_now').setLabel('🎫 Apri ora').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId('ticket_open_expert').setLabel('🧑‍💼 Parla con un esperto').setStyle(ButtonStyle.Primary)
    ),
  ];
}

async function postTicketPanel(channel) {
  const embed = new EmbedBuilder()
    .setTitle('🎫 Centro Assistenza XENIA')
    .setDescription(
      "Hai bisogno di aiuto? Scegli un'opzione qui sotto:\n\n" +
        '🎫 **Apri ora** — apre un ticket testuale privato con lo staff\n' +
        "🧑‍💼 **Parla con un esperto** — ticket prioritario: lo staff viene avvisato subito e, se sei in vocale, verrai spostato nella sala d'attesa"
    )
    .setColor(0x3498db);

  await channel.send({ embeds: [embed], components: buildPanelComponents() }).catch(() => {});
}

function findStaffRole(guild) {
  return guild.roles.cache.find((r) => r.name === '🎫 Staff Assistenza');
}

async function findOrCreateTicketCategory(guild) {
  let category = guild.channels.cache.find((c) => c.name === TICKET_CATEGORY_NAME && c.type === ChannelType.GuildCategory);
  if (!category) {
    category = await guild.channels.create({ name: TICKET_CATEGORY_NAME, type: ChannelType.GuildCategory });
  }
  return category;
}

async function createTicketChannel(interaction, kind) {
  const guild = interaction.guild;
  const member = interaction.member;
  const premium = isPremium(member);

  const now = Date.now();
  const last = lastTicketAt.get(member.id) ?? 0;
  if (!premium && now - last < TICKET_COOLDOWN_MS) {
    await interaction.reply({ content: 'Attendi qualche secondo prima di aprire un altro ticket.', ephemeral: true });
    return;
  }

  const existingId = openTicketsByUser.get(member.id);
  if (existingId && guild.channels.cache.has(existingId)) {
    await interaction.reply({ content: `Hai già un ticket aperto: <#${existingId}>`, ephemeral: true });
    return;
  }

  lastTicketAt.set(member.id, now);

  const staffRole = findStaffRole(guild);
  const category = await findOrCreateTicketCategory(guild);

  const overwrites = [
    { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
    { id: member.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] },
  ];
  if (staffRole) {
    overwrites.push({
      id: staffRole.id,
      allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory],
    });
  }

  const safeName = member.user.username.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20) || 'utente';
  const ticketChannel = await guild.channels
    .create({
      name: `ticket-${safeName}`,
      type: ChannelType.GuildText,
      parent: category.id,
      permissionOverwrites: overwrites,
    })
    .catch(() => null);

  if (!ticketChannel) {
    await interaction.reply({ content: 'Non sono riuscito ad aprire il ticket, riprova.', ephemeral: true });
    return;
  }

  openTicketsByUser.set(member.id, ticketChannel.id);

  const isExpert = kind === 'expert';
  const closeRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('ticket_close').setLabel('🔒 Chiudi ticket').setStyle(ButtonStyle.Danger)
  );

  const messageContent =
    (premium ? '⭐ **Ticket Premium — priorità staff**\n' : '') +
    (isExpert && staffRole
      ? `<@${member.id}> <@&${staffRole.id}> — richiesta prioritaria, un esperto arriva a breve!`
      : `<@${member.id}> — grazie per averci contattato, lo staff ti risponderà a breve.`);

  await ticketChannel
    .send({
      content: messageContent,
      components: [closeRow],
    })
    .catch(() => {});

  if (premium) {
    await ticketChannel.setPosition(0).catch(() => {});
  }

  if (isExpert && member.voice.channelId) {
    const waitingRoom = guild.channels.cache.find((c) => c.name === WAITING_ROOM_NAME && c.type === ChannelType.GuildVoice);
    if (waitingRoom) {
      await member.voice.setChannel(waitingRoom).catch(() => {});
    }
  }

  await interaction.reply({ content: `Ticket aperto: ${ticketChannel}`, ephemeral: true });

  await sendLog(guild, 'log-moderazione', {
    content: `🎫 Nuovo ticket ${premium ? '⭐(premium) ' : ''}${isExpert ? '(esperto) ' : ''}aperto da ${member.user.tag}: ${ticketChannel}`,
  });
}

async function closeTicketChannel(interaction) {
  const channel = interaction.channel;
  const guild = interaction.guild;

  const ownerEntry = [...openTicketsByUser.entries()].find(([, channelId]) => channelId === channel.id);
  const isStaff = interaction.member.permissions.has(PermissionFlagsBits.ManageChannels);
  const isOwner = ownerEntry?.[0] === interaction.user.id;

  if (!isStaff && !isOwner) {
    await interaction.reply({ content: "Solo l'autore del ticket o lo staff possono chiuderlo.", ephemeral: true });
    return;
  }

  if (ownerEntry) openTicketsByUser.delete(ownerEntry[0]);

  await interaction.reply('🔒 Ticket in chiusura tra 5 secondi...');
  await sendLog(guild, 'log-moderazione', { content: `🔒 Ticket chiuso: #${channel.name} (da ${interaction.user.tag})` });
  setTimeout(() => channel.delete().catch(() => {}), 5_000);
}

function registerTickets(client) {
  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || !message.guild) return;
    if (message.channel.name !== TICKET_PANEL_CHANNEL_NAME) return;
    if (message.content !== '!ticket-panel') return;
    if (!message.member.permissions.has(PermissionFlagsBits.ManageChannels)) {
      await message.reply('Serve il permesso Gestisci Canali per pubblicare il pannello ticket.');
      return;
    }
    await postTicketPanel(message.channel);
    await message.delete().catch(() => {});
  });

  client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isButton()) return;

    if (interaction.customId === 'ticket_open_now') {
      await createTicketChannel(interaction, 'normal');
    } else if (interaction.customId === 'ticket_open_expert') {
      await createTicketChannel(interaction, 'expert');
    } else if (interaction.customId === 'ticket_close') {
      await closeTicketChannel(interaction);
    }
  });
}

module.exports = { registerTickets, postTicketPanel };

