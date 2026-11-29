'use strict';

const crypto = require('crypto');

const DEFAULT_STUN_URLS = [
  'stun:stun.l.google.com:19302',
  'stun:stun1.l.google.com:19302'
];

function splitUrls(value) {
  return String(value || '')
    .split(/[,\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Monta a lista de servidores ICE entregue ao cliente.
 *
 * Sem TURN configurado retorna apenas STUN (comportamento seguro e sem custo).
 * Com TURN_URLS + TURN_USERNAME + TURN_CREDENTIAL usa credenciais estaticas.
 * Com TURN_URLS + TURN_SECRET gera credenciais temporarias (padrao coturn
 * `use-auth-secret`): username = "<expira-em-epoch>:<label>" e
 * credential = base64(HMAC-SHA1(secret, username)).
 */
function buildIceServers(env = process.env, nowMs = Date.now()) {
  const iceServers = [{ urls: DEFAULT_STUN_URLS.slice() }];
  const turnUrls = splitUrls(env.TURN_URLS);
  if (!turnUrls.length) return iceServers;

  const secret = String(env.TURN_SECRET || '').trim();
  if (secret) {
    const ttl = Math.max(300, Number(env.TURN_TTL) || 86400);
    const username = `${Math.floor(nowMs / 1000) + ttl}:noite-na-mata`;
    const credential = crypto.createHmac('sha1', secret).update(username).digest('base64');
    iceServers.push({ urls: turnUrls, username, credential });
    return iceServers;
  }

  const username = String(env.TURN_USERNAME || '').trim();
  const credential = String(env.TURN_CREDENTIAL || '').trim();
  if (username && credential) {
    iceServers.push({ urls: turnUrls, username, credential });
  }
  return iceServers;
}

function turnConfigured(env = process.env) {
  if (!splitUrls(env.TURN_URLS).length) return false;
  if (String(env.TURN_SECRET || '').trim()) return true;
  return Boolean(
    String(env.TURN_USERNAME || '').trim() && String(env.TURN_CREDENTIAL || '').trim()
  );
}

module.exports = { buildIceServers, turnConfigured, DEFAULT_STUN_URLS };
