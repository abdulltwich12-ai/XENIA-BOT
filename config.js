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

const FRIEND_ROOMS_HUB_NAME = '➕ Crea una stanza';
const AI_CHANNEL_NAME = 'assistente-ia';
const SUPPORT_CATEGORY_NAME = '🎫 ASSISTENZA';
const TICKET_CATEGORY_NAME = '🎫 TICKET APERTI';
const TICKET_PANEL_CHANNEL_NAME = 'apri-ticket';
const WAITING_ROOM_NAME = "🕐 Sala d'attesa";

const COMMUNITY_VOICE_CHANNELS = Array.from({ length: 6 }, (_, i) => ({
  name: `🔊 Vocale ${i + 1}`,
  type: ChannelType.GuildVoice,
}));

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
    name: SUPPORT_CATEGORY_NAME,
    channels: [
      { name: TICKET_PANEL_CHANNEL_NAME, type: ChannelType.GuildText },
      { name: 'faq', type: ChannelType.GuildText },
      { name: 'staff-ticket', type: ChannelType.GuildText, staffOnly: true },
      { name: WAITING_ROOM_NAME, type: ChannelType.GuildVoice },
    ],
  },
  {
    name: '💬 COMUNITÀ',
    channels: [
      { name: 'chat-generale', type: ChannelType.GuildText },
      { name: 'off-topic', type: ChannelType.GuildText },
      ...COMMUNITY_VOICE_CHANNELS,
    ],
  },
  {
    name: '🔊 VOCALE',
    channels: [
      { name: 'Lounge', type: ChannelType.GuildVoice },
      { name: 'Supporto Vocale', type: ChannelType.GuildVoice },
      { name: FRIEND_ROOMS_HUB_NAME, type: ChannelType.GuildVoice },
    ],
  },
  {
    name: '🤖 ASSISTENTE IA',
    channels: [{ name: AI_CHANNEL_NAME, type: ChannelType.GuildText }],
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
  FRIEND_ROOMS_HUB_NAME,
  AI_CHANNEL_NAME,
  SUPPORT_CATEGORY_NAME,
  TICKET_CATEGORY_NAME,
  TICKET_PANEL_CHANNEL_NAME,
  WAITING_ROOM_NAME,
};
