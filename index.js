require('dotenv').config();
const { Client, GatewayIntentBits, Events, ChannelType, PermissionFlagsBits } = require('discord.js');
const { XENIA_ROLES, XENIA_LAYOUT, REQUIRED_BOT_PERMISSIONS, TICKET_PANEL_CHANNEL_NAME, VERIFICATION_CHANNEL_NAME, RULES_CHANNEL_NAME } = require('./config');
const { registerLogging, sendLog } = require('./logging');
const { registerSecurity } = require('./security');
const { registerFriendRooms } = require('./friendRooms');
const { registerTickets, postTicketPanel } = require('./tickets');
const { registerSupportRooms } = require('./supportRooms');
const { registerVerification, postVerificationPanel } = require('./verification');
const { registerWelcome } = require('./welcome');
const { registerRules, postRulesPanel } = require('./rules');

if (!process.env.DISCORD_TOKEN) {
  console.error('Errore: DISCORD_TOKEN mancante nel file .env. Il bot non può avviarsi.');
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildVoiceStates,
  ],
});

const setupInProgress = new Set();
const lastSetupAt = new Map();
const SETUP_COOLDOWN_MS = 60_000;

function buildOverwrites(ch, everyoneId, createdRoles) {
  if (ch.staffOnly) {
    return [
      { id: everyoneId, deny: [PermissionFlagsBits.ViewChannel] },
      { id: createdRoles.staff.id, allow: [PermissionFlagsBits.ViewChannel] },
      { id: createdRoles.admin.id, allow: [PermissionFlagsBits.ViewChannel] },
    ];
  }
  if (ch.waitingRoom) {
    return [
      {
        id: everyoneId,
        deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect, PermissionFlagsBits.Speak, PermissionFlagsBits.Stream],
      },
      {
        id: createdRoles.member.id,
        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect],
        deny: [PermissionFlagsBits.Speak, PermissionFlagsBits.Stream],
      },
      {
        id: createdRoles.premium.id,
        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect],
        deny: [PermissionFlagsBits.Speak, PermissionFlagsBits.Stream],
      },
      {
        id: createdRoles.staff.id,
        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect, PermissionFlagsBits.Speak, PermissionFlagsBits.Stream, PermissionFlagsBits.MoveMembers],
      },
      {
        id: createdRoles.admin.id,
        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect, PermissionFlagsBits.Speak, PermissionFlagsBits.Stream, PermissionFlagsBits.MoveMembers],
      },
    ];
  }
  if (ch.gated) {
    return [
      { id: everyoneId, deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect] },
      { id: createdRoles.member.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect] },
      { id: createdRoles.premium.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect] },
      { id: createdRoles.staff.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect] },
      { id: createdRoles.admin.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect] },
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

registerLogging(client);
registerSecurity(client);
registerFriendRooms(client);
registerTickets(client);
registerSupportRooms(client);
registerVerification(client);
registerWelcome(client);
registerRules(client);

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

    if (setupInProgress.has(guild.id)) {
      message.reply('Un setup è già in corso su questo server, attendi il completamento.');
      return;
    }

    const lastRun = lastSetupAt.get(guild.id);
    if (lastRun && Date.now() - lastRun < SETUP_COOLDOWN_MS) {
      const secondsLeft = Math.ceil((SETUP_COOLDOWN_MS - (Date.now() - lastRun)) / 1000);
      message.reply(`Attendi ancora ${secondsLeft}s prima di rilanciare il setup.`);
      return;
    }

    const botMember = guild.members.me;
    if (!botMember || !botMember.permissions.has(REQUIRED_BOT_PERMISSIONS)) {
      message.reply('Al bot mancano permessi necessari (Gestisci Canali, Gestisci Ruoli, Modera Membri, Espelli Membri, Gestisci Messaggi, Sposta Membri): assegnali prima di procedere. Nessuna modifica è stata effettuata.');
      return;
    }

    setupInProgress.add(guild.id);
    lastSetupAt.set(guild.id, Date.now());
    const executorTag = message.author.tag;
    const status = await message.reply('Pulizia canali e ruoli in corso...');

    try {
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
          const createdChannel = await guild.channels.create({
            name: ch.name,
            type: ch.type,
            parent: createdCategory.id,
            permissionOverwrites: buildOverwrites(ch, guild.roles.everyone.id, createdRoles),
          });

          if (ch.name === TICKET_PANEL_CHANNEL_NAME) {
            await postTicketPanel(createdChannel);
          }
          if (ch.name === VERIFICATION_CHANNEL_NAME) {
            await postVerificationPanel(createdChannel);
          }
          if (ch.name === RULES_CHANNEL_NAME) {
            await postRulesPanel(createdChannel);
          }
        }
      }

      await status.channel
        .send(
          'Server XENIA ricreato: ruoli 👑 Amministratore / 🎫 Staff Assistenza / 👤 Membro / ⭐ Premium e canali pronti.\n' +
            'I nuovi membri entrano senza ruoli e vedono solo #benvenuto, #regole, #verifica e #annunci: dopo aver cliccato "✅ Accetto il regolamento" in #verifica ottengono automaticamente il ruolo 👤 Membro e sbloccano il resto del server.\n' +
            'Il ruolo ⭐ Premium va assegnato manualmente ai membri che sottoscrivono l\'abbonamento: sblocca stanze vocali senza limiti, comandi extra (`!stanza espelli/trasferisci/blocca/sblocca`) e priorità ticket.\n' +
            'Aggiunte 2 stanze vocali "🔒 Assistenza Staff" visibili solo a staff/admin, e la sala d\'attesa ora permette solo di entrare e attendere (nessuno può parlare tranne lo staff).\n' +
            'Novità: benvenuto automatico ai nuovi membri in #benvenuto, protezione anti-raid/anti-spam attiva, log estesi in #log-sicurezza, stanze vocali private tramite "➕ Crea una stanza", pannello ticket con bottoni in #apri-ticket, 6 canali vocali comunità, sala d\'attesa + stanze di assistenza private (`!assistenza @utente`).'
        )
        .catch(() => {});
      await status.delete().catch(() => {});

      await sendLog(guild, 'log-moderazione', {
        content: `⚙️ Setup XENIA eseguito da ${executorTag} il ${new Date().toLocaleString('it-IT')}.`,
      });
    } catch (error) {
      console.error('Errore durante !setup-xenia confirm:', error);
      await status.channel.send('Si è verificato un errore durante il setup. Controlla i log del bot.').catch(() => {});
    } finally {
      setupInProgress.delete(guild.id);
    }
  } else if (message.content === '!setup-xenia') {
    message.reply(
      'Questo comando cancella TUTTI i canali e ruoli esistenti e ricrea la struttura di XENIA (canali + ruoli Amministratore/Staff/Membro/Premium + canali log + stanze amici + verifica all\'ingresso). ' +
        'Per confermare scrivi: `!setup-xenia confirm`'
    );
  }
});

process.on('unhandledRejection', (error) => {
  console.error('Unhandled promise rejection:', error);
});

client.login(process.env.DISCORD_TOKEN);
