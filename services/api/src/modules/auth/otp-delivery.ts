/**
 * Phone OTP delivery: WhatsApp first (when configured), SMS as the fallback.
 * Pure helpers, no env or network imports, so they are unit-testable.
 */

export type PhoneVia = 'whatsapp' | 'sms';

export interface PhoneDeliveryConfig {
  /** WhatsApp sending is configured (provider + number + template). */
  whatsappReady: boolean;
  /** SMS sending is possible (a real provider, or the dev console outside production). */
  smsReady: boolean;
}

/** The order to try channels in. `prefer: 'sms'` is the user's "send by SMS instead". */
export function deliveryOrder(prefer: PhoneVia | undefined, cfg: PhoneDeliveryConfig): PhoneVia[] {
  const order: PhoneVia[] = [];
  if (prefer !== 'sms' && cfg.whatsappReady) order.push('whatsapp');
  if (cfg.smsReady) order.push('sms');
  return order;
}

export interface WhatsAppTemplateConfig {
  /** The WhatsApp Business number connected in MSG91, digits with country code (e.g. 919876543210). */
  integratedNumber: string;
  templateName: string;
  language: string;
  namespace?: string;
}

/**
 * Body for MSG91's WhatsApp bulk template endpoint. `vars` fill the template body
 * ({{1}}, {{2}}, ...). `button` fills a URL or copy-code button, if the template has one.
 */
export function whatsappTemplateBody(phoneE164: string, t: WhatsAppTemplateConfig, vars: string[], button?: string) {
  const components: Record<string, { type: string; value: string; subtype?: string }> = {};
  vars.forEach((v, i) => { components[`body_${i + 1}`] = { type: 'text', value: v }; });
  if (button !== undefined) components.button_1 = { subtype: 'url', type: 'text', value: button };
  return {
    integrated_number: t.integratedNumber,
    content_type: 'template',
    payload: {
      messaging_product: 'whatsapp',
      type: 'template',
      template: {
        name: t.templateName,
        language: { code: t.language, policy: 'deterministic' },
        ...(t.namespace ? { namespace: t.namespace } : {}),
        to_and_components: [{ to: [phoneE164.replace(/^\+/, '')], components }],
      },
    },
  };
}

/** An authentication template has the code in its body ({{1}}) and in its copy-code button. */
export const whatsappOtpBody = (phoneE164: string, code: string, t: WhatsAppTemplateConfig) => whatsappTemplateBody(phoneE164, t, [code], code);

/** MSG91 can answer 200 with an error inside the JSON. */
export function msg91Accepted(httpOk: boolean, json: unknown): boolean {
  if (!httpOk) return false;
  if (!json || typeof json !== 'object') return true;
  const j = json as { hasError?: boolean; status?: string; type?: string };
  return !j.hasError && j.status !== 'fail' && j.type !== 'error';
}
