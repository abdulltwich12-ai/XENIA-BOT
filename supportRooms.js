const { Events, ChannelType, PermissionFlagsBits } = require('discord.js');
const { SUPPORT_CATEGORY_NAME } = require('./config');
const { sendLog } = require('./logging');

const ownedSupportRooms = new Map(); // channelId -> { staffId, userId }

function findStaffRole(guild) {
  return guild.roles.cache.find((r) => r.name === '🎫 Staff Assistenza');
}

async function createSupportRoom(guild, staffMember, targetMember) {
  const staffRole = findStaffRole(guild);
  const category = guild.channels.cache.find((c) => c.name === SUPPORT_CATEGORY_NAME && c.type === ChannelType.GuildCategory);

  const overwrites = [
    { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect] },
    { id: targetMember.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect] },
  ];
  if (staffRole) {
    overwrites.push({
      id: staffRole.id,
      allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect, PermissionFlagsBits.MoveMembers],
    });
  }

  const room = await guild.channels
    .create({
      name: `🔒 Assistenza - ${targetMember.displayName}`.slice(0, 100),
      type: ChannelType.GuildVoice,
      parent: category?.id,
      permissionOverwrites: overwrites,
    })
    .catch(() => null);

  if (!room) return null;

  ownedSupportRooms.set(room.id, { staffId: staffMember.id, userId: targetMember.id });

  if (targetMember.voice.channelId) {
    await targetMember.voice.setChannel(room).catch(() => {});
  }
  if (staffMember.voice.channelId) {
    await staffMember.voice.setChannel(room).catch(() => {});
  }

  return room;
}

function registerSupportRooms(client) {
  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || !message.guild || !message.member) return;
    if (!message.content.startsWith('!assistenza')) return;
    if (!message.member.permissions.has(PermissionFlagsBits.ModerateMembers)) {
      await message.reply('Serve un ruolo dello staff per creare una stanza di assistenza privata.');
      return;
    }

    const target = message.mentions.members?.first();
    if (!target) {
      await message.reply('Usa: `!assistenza @utente` per creare una stanza vocale privata riservata a te e a quella persona.');
      return;
    }

    const room = await createSupportRoom(message.guild, message.member, target);
    if (!room) {
      await message.reply('Non sono riuscito a creare la stanza di assistenza.');
      return;
    }

    await message.reply(`Stanza privata creata: ${room}`);
    await sendLog(message.guild, 'log-moderazione', {
      content: `🎧 Stanza di assistenza privata creata da ${message.author.tag} per ${target.user.tag}: ${room.name}`,
    });
  });

  client.on(Events.VoiceStateUpdate, async (oldState) => {
    if (!oldState.channelId || !ownedSupportRooms.has(oldState.channelId)) return;
    const channel = oldState.channel;
    if (channel && channel.members.size === 0) {
      await channel.delete().catch(() => {});
      ownedSupportRooms.delete(oldState.channelId);
    }
  });
}

module.exports = { registerSupportRooms };
