// Optional, non-blocking external Telegram / WhatsApp alert webhook helper.
// Strictly wrapped in try/catch with a short timeout so offline demos never hang or crash.

export async function sendExternalAlert(incident) {
  const telegramToken = process.env.TELEGRAM_BOT_TOKEN || '';
  const telegramChatId = process.env.TELEGRAM_CHAT_ID || '';
  const whatsappWebhook = process.env.WHATSAPP_WEBHOOK_URL || '';

  if (!telegramToken && !whatsappWebhook) {
    return {
      sent: false,
      fallback: 'toast',
      reason: 'Offline mode (no external webhook configured)',
    };
  }

  const text = `[CrowdTwin DIPEX] ${incident.severity} at ${incident.zone_id}: ${Number(
    incident.peak_density
  ).toFixed(2)} p/m². Action: ${incident.recommended_action}`;

  try {
    if (telegramToken && telegramChatId) {
      const resp = await fetch(`https://api.telegram.org/bot${telegramToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: telegramChatId, text }),
        signal: AbortSignal.timeout(1500),
      });
      if (!resp.ok) {
        return { sent: false, fallback: 'toast', reason: `Telegram HTTP ${resp.status}` };
      }
      return { sent: true, channel: 'telegram' };
    }

    if (whatsappWebhook) {
      const resp = await fetch(whatsappWebhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ incident, message: text }),
        signal: AbortSignal.timeout(1500),
      });
      if (!resp.ok) {
        return { sent: false, fallback: 'toast', reason: `Webhook HTTP ${resp.status}` };
      }
      return { sent: true, channel: 'whatsapp' };
    }
  } catch (err) {
    return {
      sent: false,
      fallback: 'toast',
      reason: err?.message || 'Network unavailable — offline toast fallback active',
    };
  }

  return { sent: false, fallback: 'toast', reason: 'No channel triggered' };
}
