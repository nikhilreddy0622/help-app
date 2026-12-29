import { Redirect } from 'expo-router';

/** helpbharath.com/pro/onboarding (WhatsApp help card reminder) opens here on Android; send people to the work card form. */
export default function ProOnboardingLink() {
  return <Redirect href="/onboarding" />;
}
