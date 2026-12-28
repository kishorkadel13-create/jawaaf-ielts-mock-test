# Mobile verification rollout

The student flow is signup, email verification, login, mobile verification, dashboard.

## Deployment order

1. Add server-only Vercel environment variables `AAKASH_SMS_TOKEN` and `PHONE_OTP_HASH_SECRET`. Set the hash secret to an independent random value of at least 32 bytes. Do not use a `VITE_` prefix or put either value in the frontend.
2. Deploy the new backend and frontend code together. Redeploying an older deployment without the code changes will not enable phone verification. Confirm the new Aakash token is Active with Follow IP Rule set to No.
3. Run `backend/src/config/migrations/20261228_add_student_phone_verification.sql` in the intended Supabase project after the new code is live. This migration adds columns, a challenge table and server-only functions. It does not delete existing rows. Existing students keep access. Students created after the migration require mobile verification.
4. Test with a new email and a phone number you control. Verify the email, log in, request SMS, enter its code, then check dashboard access. Check that an incorrect code does not verify. Do not use production student records for testing or delete records as cleanup.

The backend sends the exact approved Aakash template with a new six-character code. Aakash's `queued` response means accepted for delivery, not proof of receipt. The code expires after five minutes. Resends have a one-minute cooldown and five sends per hour. Five incorrect entries exhaust a code.
