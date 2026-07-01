const { Events, ChannelType } = require('discord.js');
const { WELCOME_CHANNEL_NAME, VERIFICATION_CHANNEL_NAME } = require('./config');

function findWelcomeChannel(guild) {
  return guild.channels.cache.find((c) => c.name === WELCOME_CHANNEL_NAME && c.type === ChannelType.GuildText);
}

function registerWelcome(client) {
  client.on(Events.GuildMemberAdd, async (member) => {
    const channel = findWelcomeChannel(member.guild);
    if (!channel) return;

    await channel
      .send(
        `🎉 Benvenuto/a ${member} nel server **${member.guild.name}**!\n` +
          `Leggi le #regole e completa la verifica in #${VERIFICATION_CHANNEL_NAME} per sbloccare tutti i canali.`
      )
      .catch(() => {});
  });
}

module.exports = { registerWelcome };
