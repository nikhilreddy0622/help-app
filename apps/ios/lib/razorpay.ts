// iOS app: no plans or payments are sold in the iPhone app (App Store rules). Kept so shared screens compile.
export const RAZORPAY_KEY_ID = '';

export interface RazorpaySuccess {
  razorpay_payment_id: string;
  razorpay_subscription_id: string;
  razorpay_signature: string;
}

export async function openRazorpaySubscription(_opts: {
  keyId: string; subscriptionId: string; name: string; description: string;
  prefill?: { email?: string; contact?: string; name?: string };
}): Promise<RazorpaySuccess> {
  throw new Error('Plans are not sold in the iPhone app.');
}
