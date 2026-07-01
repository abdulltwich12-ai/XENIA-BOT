require('dotenv').config();
const { Client, GatewayIntentBits, Events, ChannelType, PermissionFlagsBits } = require('discord.js');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

const XENIA_ROLES = [
  { key: 'admin', name: '👑 Amministratore', color: 0xe74c3c, hoist: true, permissions: [PermissionFlagsBits.Administrator] },
  {
    key: 'staff',
    name: '🎫 Staff Assistenza',
    color: 0x3498db,
    hoist: true,
    permissions: [
      PermissionFlagsBits.ManageMessages,
      PermissionFlagsBits.ManageChannels,
      PermissionFlagsBits.KickMembers,
      PermissionFlagsBits.MuteMembers,
    ],
  },
  { key: 'member', name: '👤 Membro', color: 0x2ecc71, hoist: false, permissions: [] },
];

const XENIA_LAYOUT = [
  {
    name: '📢 INFORMAZIONI',
    channels: [
      { name: 'benvenuto', type: ChannelType.GuildText, readOnly: true },
      { name: 'regole', type: ChannelType.GuildText, readOnly: true },
      { name: 'annunci', type: ChannelType.GuildText, readOnly: true },
    ],
  },
  {
    name: '🎫 ASSISTENZA',
    channels: [
      { name: 'apri-ticket', type: ChannelType.GuildText },
      { name: 'faq', type: ChannelType.GuildText },
      { name: 'staff-ticket', type: ChannelType.GuildText, staffOnly: true },
    ],
  },
  {
    name: '💬 COMUNITÀ',
    channels: [
      { name: 'chat-generale', type: ChannelType.GuildText },
      { name: 'off-topic', type: ChannelType.GuildText },
    ],
  },
  {
    name: '🔊 VOCALE',
    channels: [
      { name: 'Lounge', type: ChannelType.GuildVoice },
      { name: 'Supporto Vocale', type: ChannelType.GuildVoice },
    ],
  },
];

function buildOverwrites(ch, everyoneId, createdRoles) {
  if (ch.staffOnly) {
    return [
      { id: everyoneId, deny: [PermissionFlagsBits.ViewChannel] },
      { id: createdRoles.staff.id, allow: [PermissionFlagsBits.ViewChannel] },
      { id: createdRoles.admin.id, allow: [PermissionFlagsBits.ViewChannel] },
    ];
  }
  if (ch.readOnly) {
    return [
      { id: everyoneId, deny: [PermissionFlagsBits.SendMessages] },
      { id: createdRoles.staff.id, allow: [PermissionFlagsBits.SendMessages] },
      { id: createdRoles.admin.id, allow: [PermissionFlagsBits.SendMessages] },
    ];
  }
  return [];
}

client.once(Events.ClientReady, (readyClient) => {
  console.log(`Bot connesso come ${readyClient.user.tag}`);
});

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot || !message.guild) return;

  if (message.content === '!ping') {
    message.reply('pong');
    return;
  }

  if (message.content === '!setup-xenia confirm') {
    if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
      message.reply('Serve il permesso Amministratore per usare questo comando.');
      return;
    }

    const guild = message.guild;
    const status = await message.reply('Pulizia canali e ruoli in corso...');

    for (const channel of guild.channels.cache.values()) {
      if (channel.id === status.channelId) continue;
      await channel.delete().catch(() => {});
    }

    for (const role of guild.roles.cache.values()) {
      if (role.name === '@everyone' || role.managed) continue;
      await role.delete().catch(() => {});
    }

    const createdRoles = {};
    for (const roleDef of XENIA_ROLES) {
      createdRoles[roleDef.key] = await guild.roles.create({
        name: roleDef.name,
        color: roleDef.color,
        hoist: roleDef.hoist,
        permissions: roleDef.permissions,
      });
    }

    for (const category of XENIA_LAYOUT) {
      const createdCategory = await guild.channels.create({
        name: category.name,
        type: ChannelType.GuildCategory,
      });

      for (const ch of category.channels) {
        await guild.channels.create({
          name: ch.name,
          type: ch.type,
          parent: createdCategory.id,
          permissionOverwrites: buildOverwrites(ch, guild.roles.everyone.id, createdRoles),
        });
      }
    }

    await status.channel
      .send(
        'Server XENIA ricreato: ruoli 👑 Amministratore / 🎫 Staff Assistenza / 👤 Membro e canali pronti.\n' +
        'Assegna i ruoli ai membri per dare accesso a #staff-ticket e alla scrittura in #benvenuto, #regole, #annunci.'
      )
      .catch(() => {});
    await status.delete().catch(() => {});
  } else if (message.content === '!setup-xenia') {
    message.reply(
      'Questo comando cancella TUTTI i canali e ruoli esistenti e ricrea la struttura di XENIA (canali + ruoli Amministratore/Staff/Membro). ' +
      'Per confermare scrivi: `!setup-xenia confirm`'
    );
  }
});

client.login(process.env.DISCORD_TOKEN);
