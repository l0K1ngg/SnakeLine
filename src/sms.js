import { config } from './config.js';

// Twilio SMS via REST. Missing config -> skip with a log line (never crash a call).
export async function sendSms(to, body) {
  if (!config.twilioAccountSid || !config.twilioAuthToken || !config.twilioFromNumber || !to) {
    console.log(`[sms skipped - not configured] to=${to || '(none)'} body=${body}`);
    return 'skipped';
  }
  const url = `https://api.twilio.com/2010-04-01/Accounts/${config.twilioAccountSid}/Messages.json`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: 'Basic ' + Buffer.from(`${config.twilioAccountSid}:${config.twilioAuthToken}`).toString('base64'),
               'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ To: to, From: config.twilioFromNumber, Body: body }),
  });
  if (!res.ok) { console.error('[sms failed]', res.status, await res.text()); return 'failed'; }
  return 'sent';
}
