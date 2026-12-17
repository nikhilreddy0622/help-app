-- Owner decision: Pro is ₹9/month and ₹90/year. Drop the "Verified badge" promise until verification exists.
UPDATE "SubscriptionPlan" SET "pricePaise" = 900, "features" = ARRAY['Visible in search', 'Unlimited enquiries', 'Dashboard insights']::text[] WHERE "code" = 'PRO_MONTHLY';
UPDATE "SubscriptionPlan" SET "pricePaise" = 9000, "features" = ARRAY['Everything in Monthly', '2 months free', 'Priority support']::text[] WHERE "code" = 'PRO_YEARLY';
