const { Events, ChannelType } = require('discord.js');

function getLogChannel(guild, name) {
  const channel = guild.channels.cache.find((c) => c.name === name && c.type === ChannelType.GuildText);
  if (!channel || !channel.viewable) return null;
  return channel;
}

async function sendLog(guild, channelName, payload) {
  const channel = getLogChannel(guild, channelName);
  if (!channel) return;
  await channel.send(payload).catch(() => {});
}

function registerLogging(client) {
  client.on(Events.MessageDelete, async (message) => {
    if (!message.guild || message.author?.bot) return;
    await sendLog(message.guild, 'log-messaggi', {
      content:
        `🗑️ Messaggio eliminato in <#${message.channelId}> da ${message.author?.tag ?? 'sconosciuto'}\n` +
        '```' + (message.content ? message.content.slice(0, 1500) : '[nessun contenuto testuale]') + '```',
    });
  });

  client.on(Events.MessageUpdate, async (oldMessage, newMessage) => {
    if (!newMessage.guild || newMessage.author?.bot) return;
    if (oldMessage.content === newMessage.content) return;
    await sendLog(newMessage.guild, 'log-messaggi', {
      content:
        `✏️ Messaggio modificato in <#${newMessage.channelId}> da ${newMessage.author?.tag ?? 'sconosciuto'}\n` +
        `Prima: \`\`\`${(oldMessage.content || '[vuoto]').slice(0, 700)}\`\`\`\n` +
        `Dopo: \`\`\`${(newMessage.content || '[vuoto]').slice(0, 700)}\`\`\``,
    });
  });

  client.on(Events.GuildMemberAdd, async (member) => {
    await sendLog(member.guild, 'log-membri', {
      content: `➡️ ${member.user.tag} è entrato nel server.`,
    });
  });

  client.on(Events.GuildMemberRemove, async (member) => {
    await sendLog(member.guild, 'log-membri', {
      content: `⬅️ ${member.user.tag} ha lasciato il server.`,
    });
  });

  client.on(Events.GuildBanAdd, async (ban) => {
    await sendLog(ban.guild, 'log-moderazione', {
      content: `🔨 ${ban.user.tag} è stato bannato dal server.`,
    });
  });

  client.on(Events.GuildBanRemove, async (ban) => {
    await sendLog(ban.guild, 'log-moderazione', {
      content: `♻️ ${ban.user.tag} è stato sbannato dal server.`,
    });
  });

  client.on(Events.ChannelCreate, async (channel) => {
    if (!channel.guild) return;
    await sendLog(channel.guild, 'log-moderazione', {
      content: `📁 Canale creato: #${channel.name}`,
    });
  });

  client.on(Events.ChannelDelete, async (channel) => {
    if (!channel.guild) return;
    await sendLog(channel.guild, 'log-moderazione', {
      content: `🗑️ Canale eliminato: #${channel.name}`,
    });
  });

  client.on(Events.ChannelUpdate, async (oldChannel, newChannel) => {
    if (!newChannel.guild || oldChannel.name === newChannel.name) return;
    await sendLog(newChannel.guild, 'log-moderazione', {
      content: `✏️ Canale rinominato: #${oldChannel.name} → #${newChannel.name}`,
    });
  });

  client.on(Events.GuildRoleCreate, async (role) => {
    await sendLog(role.guild, 'log-moderazione', {
      content: `➕ Ruolo creato: ${role.name}`,
    });
  });

  client.on(Events.GuildRoleDelete, async (role) => {
    await sendLog(role.guild, 'log-moderazione', {
      content: `➖ Ruolo eliminato: ${role.name}`,
    });
  });

  client.on(Events.GuildRoleUpdate, async (oldRole, newRole) => {
    if (oldRole.name === newRole.name) return;
    await sendLog(newRole.guild, 'log-moderazione', {
      content: `✏️ Ruolo rinominato: ${oldRole.name} → ${newRole.name}`,
    });
  });

  client.on(Events.GuildMemberUpdate, async (oldMember, newMember) => {
    if (oldMember.nickname !== newMember.nickname) {
      await sendLog(newMember.guild, 'log-membri', {
        content: `✏️ ${newMember.user.tag} ha cambiato nickname: "${oldMember.nickname ?? oldMember.user.username}" → "${newMember.nickname ?? newMember.user.username}"`,
      });
    }

    const addedRoles = newMember.roles.cache.filter((r) => !oldMember.roles.cache.has(r.id));
    const removedRoles = oldMember.roles.cache.filter((r) => !newMember.roles.cache.has(r.id));

    if (addedRoles.size > 0) {
      await sendLog(newMember.guild, 'log-membri', {
        content: `➕ Ruoli assegnati a ${newMember.user.tag}: ${addedRoles.map((r) => r.name).join(', ')}`,
      });
    }
    if (removedRoles.size > 0) {
      await sendLog(newMember.guild, 'log-membri', {
        content: `➖ Ruoli rimossi a ${newMember.user.tag}: ${removedRoles.map((r) => r.name).join(', ')}`,
      });
    }
  });

  client.on(Events.VoiceStateUpdate, async (oldState, newState) => {
    const guild = newState.guild ?? oldState.guild;
    const tag = (newState.member ?? oldState.member)?.user.tag ?? 'sconosciuto';

    if (!oldState.channelId && newState.channelId) {
      await sendLog(guild, 'log-membri', { content: `🔊 ${tag} è entrato in <#${newState.channelId}>` });
    } else if (oldState.channelId && !newState.channelId) {
      await sendLog(guild, 'log-membri', { content: `🔇 ${tag} è uscito da <#${oldState.channelId}>` });
    } else if (oldState.channelId && newState.channelId && oldState.channelId !== newState.channelId) {
      await sendLog(guild, 'log-membri', { content: `🔀 ${tag} si è spostato da <#${oldState.channelId}> a <#${newState.channelId}>` });
    }
  });
}

module.exports = { registerLogging, sendLog, getLogChannel };
