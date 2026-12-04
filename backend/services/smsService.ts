export interface SmsDeliveryResult {
  sent: boolean;
  provider: '2factor' | 'twilio' | 'fast2sms' | 'console-fallback';
  error?: string;
}

let cachedTwilioFromNumber: string | null = null;

function getTwilioAuth(): { accountSid: string; authHeader: string } | null {
  const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  if (!accountSid) return null;

  const apiKey = process.env.TWILIO_API_KEY?.trim();
  const apiSecret = process.env.TWILIO_API_SECRET?.trim();
  const authToken = process.env.TWILIO_AUTH_TOKEN?.trim();

  if (apiKey && apiSecret) {
    return {
      accountSid,
      authHeader: `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString('base64')}`,
    };
  }
  if (authToken) {
    return {
      accountSid,
      authHeader: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`,
    };
  }
  return null;
}

async function resolveTwilioFromNumber(accountSid: string, authHeader: string): Promise<string | null> {
  if (process.env.TWILIO_PHONE_NUMBER?.trim()) {
    return process.env.TWILIO_PHONE_NUMBER.trim();
  }
  if (cachedTwilioFromNumber) return cachedTwilioFromNumber;

  try {
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/IncomingPhoneNumbers.json?PageSize=1`,
      { headers: { Authorization: authHeader } }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { incoming_phone_numbers?: Array<{ phone_number?: string }> };
    const found = data.incoming_phone_numbers?.[0]?.phone_number || null;
    if (found) cachedTwilioFromNumber = found;
    return found;
  } catch {
    return null;
  }
}

export function isSmsConfigured(): boolean {
  return Boolean(
    process.env.TWOFACTOR_API_KEY?.trim() ||
      getTwilioAuth() ||
      process.env.FAST2SMS_API_KEY?.trim()
  );
}

export async function sendOtpSms(phoneNumber: string, otp: string): Promise<SmsDeliveryResult> {
  const message = `Your Bhaav Saathi OTP is ${otp}. Valid for 5 minutes. Do not share this code with anyone.`;

  // 1. 2Factor.in (appends DLT template name if configured; otherwise 2Factor delivers OTP via automated voice call)
  const twoFactorKey = process.env.TWOFACTOR_API_KEY?.trim();
  if (twoFactorKey) {
    try {
      const digits = phoneNumber.replace(/\D/g, '').slice(-10);
      const templateName = process.env.TWOFACTOR_TEMPLATE_NAME?.trim();
      const baseUrl = `https://2factor.in/API/V1/${encodeURIComponent(twoFactorKey)}/SMS/${digits}/${encodeURIComponent(otp)}`;
      const url = templateName ? `${baseUrl}/${encodeURIComponent(templateName)}` : baseUrl;
      const res = await fetch(url);
      const data = (await res.json().catch(() => ({}))) as { Status?: string; Details?: string };
      if (!res.ok || data.Status !== 'Success') {
        return {
          sent: false,
          provider: '2factor',
          error: `2Factor error (${res.status}): ${data.Details || 'Failed to send OTP'}`,
        };
      }
      return { sent: true, provider: '2factor' };
    } catch (err) {
      return {
        sent: false,
        provider: '2factor',
        error: err instanceof Error ? err.message : '2Factor request failed',
      };
    }
  }

  const twilioAuth = getTwilioAuth();
  if (twilioAuth) {
    try {
      const from = await resolveTwilioFromNumber(twilioAuth.accountSid, twilioAuth.authHeader);
      if (!from) {
        return {
          sent: false,
          provider: 'twilio',
          error: 'No Twilio sender phone number found. Get a free trial number in Twilio Console -> Phone Numbers.',
        };
      }

      const digits = phoneNumber.replace(/\D/g, '');
      const to = digits.length === 10 ? `+91${digits}` : `+${digits}`;

      const body = new URLSearchParams({ To: to, From: from, Body: message });
      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${twilioAuth.accountSid}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: twilioAuth.authHeader,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: body.toString(),
        }
      );

      if (!res.ok) {
        const errText = await res.text();
        return { sent: false, provider: 'twilio', error: `Twilio error (${res.status}): ${errText}` };
      }
      return { sent: true, provider: 'twilio' };
    } catch (err) {
      return {
        sent: false,
        provider: 'twilio',
        error: err instanceof Error ? err.message : 'Twilio request failed',
      };
    }
  }

  if (process.env.FAST2SMS_API_KEY) {
    try {
      const digits = phoneNumber.replace(/\D/g, '').slice(-10);
      const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
        method: 'POST',
        headers: {
          authorization: process.env.FAST2SMS_API_KEY.trim(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          route: 'otp',
          variables_values: otp,
          numbers: digits,
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        return { sent: false, provider: 'fast2sms', error: `Fast2SMS error (${res.status}): ${errText}` };
      }
      return { sent: true, provider: 'fast2sms' };
    } catch (err) {
      return {
        sent: false,
        provider: 'fast2sms',
        error: err instanceof Error ? err.message : 'Fast2SMS request failed',
      };
    }
  }

  return { sent: false, provider: 'console-fallback' };
}
