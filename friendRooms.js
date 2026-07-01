const { Events, ChannelType, PermissionFlagsBits } = require('discord.js');
const { FRIEND_ROOMS_HUB_NAME } = require('./config');

const ownedRooms = new Map(); // channelId -> ownerId

async function createFriendRoom(newState) {
  const guild = newState.guild;
  const member = newState.member;
  const hub = newState.channel;
  if (!member || !hub) return;

  const room = await guild.channels
    .create({
      name: `🔒 Stanza di ${member.displayName}`.slice(0, 100),
      type: ChannelType.GuildVoice,
      parent: hub.parentId,
      userLimit: 5,
      permissionOverwrites: [
        { id: guild.roles.everyone.id, allow: [PermissionFlagsBits.Connect, PermissionFlagsBits.ViewChannel] },
        {
          id: member.id,
          allow: [
            PermissionFlagsBits.ManageChannels,
            PermissionFlagsBits.MoveMembers,
            PermissionFlagsBits.MuteMembers,
            PermissionFlagsBits.DeafenMembers,
          ],
        },
      ],
    })
    .catch(() => null);

  if (!room) return;
  ownedRooms.set(room.id, member.id);
  await member.voice.setChannel(room).catch(() => {});
}

function registerFriendRooms(client) {
  client.on(Events.VoiceStateUpdate, async (oldState, newState) => {
    if (newState.channelId && newState.channel?.name === FRIEND_ROOMS_HUB_NAME) {
      await createFriendRoom(newState);
    }

    if (oldState.channelId && ownedRooms.has(oldState.channelId)) {
      const channel = oldState.channel;
      if (channel && channel.members.size === 0) {
        await channel.delete().catch(() => {});
        ownedRooms.delete(oldState.channelId);
      }
    }
  });

  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || !message.guild || !message.member) return;
    if (!message.content.startsWith('!stanza')) return;

    const voiceChannelId = message.member.voice.channelId;
    if (!voiceChannelId || ownedRooms.get(voiceChannelId) !== message.author.id) {
      await message.reply('Devi essere nella tua stanza vocale per usare questo comando.');
      return;
    }

    const room = message.member.voice.channel;
    const args = message.content.trim().split(/\s+/).slice(1);
    const sub = args.shift();

    if (sub === 'nome') {
      const newName = args.join(' ').slice(0, 100);
      if (!newName) {
        await message.reply('Usa: `!stanza nome <nuovo nome>`');
        return;
      }
      await room.setName(newName).catch(() => {});
      await message.reply(`Nome della stanza aggiornato a "${newName}".`);
    } else if (sub === 'limite') {
      const limit = Number.parseInt(args[0], 10);
      if (Number.isNaN(limit) || limit < 0 || limit > 99) {
        await message.reply('Usa: `!stanza limite <numero da 0 a 99>` (0 = illimitato)');
        return;
      }
      await room.setUserLimit(limit).catch(() => {});
      await message.reply(`Limite utenti impostato a ${limit === 0 ? 'illimitato' : limit}.`);
    } else if (sub === 'chiudi') {
      await room.permissionOverwrites.edit(message.guild.roles.everyone, { Connect: false }).catch(() => {});
      await message.reply('Stanza chiusa: solo le persone invitate potranno entrare.');
    } else if (sub === 'apri') {
      await room.permissionOverwrites.edit(message.guild.roles.everyone, { Connect: true }).catch(() => {});
      await message.reply('Stanza riaperta a tutti.');
    } else if (sub === 'invita') {
      const target = message.mentions.members?.first();
      if (!target) {
        await message.reply('Usa: `!stanza invita @utente`');
        return;
      }
      await room.permissionOverwrites.edit(target.id, { Connect: true, ViewChannel: true }).catch(() => {});
      await message.reply(`${target.user.tag} è stato invitato nella stanza.`);
    } else {
      await message.reply(
        'Comandi stanza disponibili:\n' +
          '`!stanza nome <nome>` — rinomina la stanza\n' +
          '`!stanza limite <n>` — imposta il limite di utenti\n' +
          '`!stanza chiudi` / `!stanza apri` — rendi la stanza privata o pubblica\n' +
          '`!stanza invita @utente` — invita qualcuno in una stanza chiusa'
      );
    }
  });
}

module.exports = { registerFriendRooms };
