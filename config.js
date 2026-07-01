const { ChannelType, PermissionFlagsBits } = require('discord.js');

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
      PermissionFlagsBits.ModerateMembers,
    ],
  },
  { key: 'member', name: '👤 Membro', color: 0x2ecc71, hoist: false, permissions: [] },
];

const PREMIUM_ROLE_NAME = '⭐ Premium';

XENIA_ROLES.push({ key: 'premium', name: PREMIUM_ROLE_NAME, color: 0xf1c40f, hoist: true, permissions: [] });

const FRIEND_ROOMS_HUB_NAME = '➕ Crea una stanza';
const SUPPORT_CATEGORY_NAME = '🎫 ASSISTENZA';
const TICKET_CATEGORY_NAME = '🎫 TICKET APERTI';
const TICKET_PANEL_CHANNEL_NAME = 'apri-ticket';
const WAITING_ROOM_NAME = "🕐 Sala d'attesa";
const VERIFICATION_CHANNEL_NAME = 'verifica';
const WELCOME_CHANNEL_NAME = 'benvenuto';
const RULES_CHANNEL_NAME = 'regole';

const STAFF_ASSISTANCE_ROOMS = [
  { name: '🔒 Assistenza Staff 1', type: ChannelType.GuildVoice, staffOnly: true },
  { name: '🔒 Assistenza Staff 2', type: ChannelType.GuildVoice, staffOnly: true },
];

const COMMUNITY_VOICE_CHANNELS = Array.from({ length: 6 }, (_, i) => ({
  name: `🔊 Vocale ${i + 1}`,
  type: ChannelType.GuildVoice,
}));

const XENIA_LAYOUT = [
  {
    name: '📢 INFORMAZIONI',
    channels: [
      { name: WELCOME_CHANNEL_NAME, type: ChannelType.GuildText, readOnly: true },
      { name: RULES_CHANNEL_NAME, type: ChannelType.GuildText, readOnly: true },
      { name: VERIFICATION_CHANNEL_NAME, type: ChannelType.GuildText, readOnly: true },
      { name: 'annunci', type: ChannelType.GuildText, readOnly: true },
    ],
  },
  {
    name: SUPPORT_CATEGORY_NAME,
    channels: [
      { name: TICKET_PANEL_CHANNEL_NAME, type: ChannelType.GuildText, gated: true },
      { name: 'faq', type: ChannelType.GuildText, gated: true },
      { name: 'staff-ticket', type: ChannelType.GuildText, staffOnly: true },
      { name: WAITING_ROOM_NAME, type: ChannelType.GuildVoice, waitingRoom: true },
      ...STAFF_ASSISTANCE_ROOMS,
    ],
  },
  {
    name: '💬 COMUNITÀ',
    channels: [
      { name: 'chat-generale', type: ChannelType.GuildText, gated: true },
      { name: 'off-topic', type: ChannelType.GuildText, gated: true },
      ...COMMUNITY_VOICE_CHANNELS.map((ch) => ({ ...ch, gated: true })),
    ],
  },
  {
    name: '🔊 VOCALE',
    channels: [
      { name: 'Lounge', type: ChannelType.GuildVoice, gated: true },
      { name: 'Supporto Vocale', type: ChannelType.GuildVoice, gated: true },
      { name: FRIEND_ROOMS_HUB_NAME, type: ChannelType.GuildVoice, gated: true },
    ],
  },
  {
    name: '📁 LOG',
    channels: [
      { name: 'log-messaggi', type: ChannelType.GuildText, staffOnly: true },
      { name: 'log-membri', type: ChannelType.GuildText, staffOnly: true },
      { name: 'log-moderazione', type: ChannelType.GuildText, staffOnly: true },
      { name: 'log-sicurezza', type: ChannelType.GuildText, staffOnly: true },
    ],
  },
];

const REQUIRED_BOT_PERMISSIONS = [
  PermissionFlagsBits.ManageChannels,
  PermissionFlagsBits.ManageRoles,
  PermissionFlagsBits.ModerateMembers,
  PermissionFlagsBits.KickMembers,
  PermissionFlagsBits.ManageMessages,
  PermissionFlagsBits.MoveMembers,
];

module.exports = {
  XENIA_ROLES,
  XENIA_LAYOUT,
  REQUIRED_BOT_PERMISSIONS,
  PREMIUM_ROLE_NAME,
  FRIEND_ROOMS_HUB_NAME,
  SUPPORT_CATEGORY_NAME,
  TICKET_CATEGORY_NAME,
  TICKET_PANEL_CHANNEL_NAME,
  WAITING_ROOM_NAME,
  VERIFICATION_CHANNEL_NAME,
  WELCOME_CHANNEL_NAME,
  RULES_CHANNEL_NAME,
};
