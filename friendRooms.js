const { Events, ChannelType, PermissionFlagsBits } = require('discord.js');
const { FRIEND_ROOMS_HUB_NAME } = require('./config');
const { isPremium } = require('./premium');

const FREE_ROOM_LIMIT_CAP = 10;
const PREMIUM_ROOM_LIMIT_CAP = 99;

const ownedRooms = new Map(); // channelId -> ownerId

async function createFriendRoom(newState) {
  const guild = newState.guild;
  const member = newState.member;
  const hub = newState.channel;
  if (!member || !hub) return;

  const premium = isPremium(member);

  const room = await guild.channels
    .create({
      name: `🔒 Stanza di ${member.displayName}`.slice(0, 100),
      type: ChannelType.GuildVoice,
      parent: hub.parentId,
      userLimit: premium ? 0 : 5,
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
    const premium = isPremium(message.member);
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
      const cap = premium ? PREMIUM_ROOM_LIMIT_CAP : FREE_ROOM_LIMIT_CAP;
      const limit = Number.parseInt(args[0], 10);
      if (Number.isNaN(limit) || limit < 0 || limit > cap) {
        await message.reply(
          `Usa: \`!stanza limite <numero da 0 a ${cap}>\` (0 = illimitato)` +
            (premium ? '' : ' — i membri ⭐ Premium possono arrivare fino a 99.')
        );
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
    } else if (sub === 'espelli' || sub === 'trasferisci' || sub === 'blocca' || sub === 'sblocca') {
      if (!premium) {
        await message.reply('⭐ Funzione riservata ai membri **Premium**.');
        return;
      }

      const target = message.mentions.members?.first();
      if (!target) {
        await message.reply(`Usa: \`!stanza ${sub} @utente\``);
        return;
      }

      if (sub === 'espelli') {
        if (target.voice.channelId !== room.id) {
          await message.reply(`${target.user.tag} non è nella tua stanza.`);
          return;
        }
        await target.voice.disconnect('Espulso dal proprietario della stanza').catch(() => {});
        await message.reply(`${target.user.tag} è stato espulso dalla stanza.`);
      } else if (sub === 'trasferisci') {
        await room.permissionOverwrites
          .edit(message.author.id, {
            ManageChannels: null,
            MoveMembers: null,
            MuteMembers: null,
            DeafenMembers: null,
          })
          .catch(() => {});
        await room.permissionOverwrites
          .edit(target.id, {
            ManageChannels: true,
            MoveMembers: true,
            MuteMembers: true,
            DeafenMembers: true,
            Connect: true,
            ViewChannel: true,
          })
          .catch(() => {});
        ownedRooms.set(room.id, target.id);
        await message.reply(`Proprietà della stanza trasferita a ${target.user.tag}.`);
      } else if (sub === 'blocca') {
        await room.permissionOverwrites.edit(target.id, { Connect: false, ViewChannel: false }).catch(() => {});
        if (target.voice.channelId === room.id) {
          await target.voice.disconnect('Bloccato dal proprietario della stanza').catch(() => {});
        }
        await message.reply(`${target.user.tag} è stato bloccato dalla stanza.`);
      } else if (sub === 'sblocca') {
        await room.permissionOverwrites.delete(target.id).catch(() => {});
        await message.reply(`${target.user.tag} è stato sbloccato dalla stanza.`);
      }
    } else {
      await message.reply(
        'Comandi stanza disponibili:\n' +
          '`!stanza nome <nome>` — rinomina la stanza\n' +
          '`!stanza limite <n>` — imposta il limite di utenti\n' +
          '`!stanza chiudi` / `!stanza apri` — rendi la stanza privata o pubblica\n' +
          '`!stanza invita @utente` — invita qualcuno in una stanza chiusa\n' +
          '⭐ **Premium:** `!stanza espelli @utente`, `!stanza trasferisci @utente`, `!stanza blocca @utente`, `!stanza sblocca @utente`'
      );
    }
  });
}

module.exports = { registerFriendRooms };
