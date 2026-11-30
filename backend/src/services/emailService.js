import nodemailer from 'nodemailer';

// Fixed Instructor & Front Desk emails (also overridable/extendable via .env)
const FIXED_INSTRUCTOR_EMAILS = ['instructor@jawaaf.com'];
const FIXED_FRONT_DESK_EMAIL = 'frontdesk@jawaaf.com';
const FIXED_GOOGLE_MEET_LINK = process.env.SPEAKING_MEET_LINK || 'https://meet.google.com/jawaaf-speaking';

const sendViaResend = async ({ from, to, subject, html }) => {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return null;

  const recipients = Array.isArray(to) ? to : String(to).split(',').map(s => s.trim()).filter(Boolean);
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ from, to: recipients, subject, html })
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Resend API error (${res.status}): ${errText}`);
  }
  return res.json();
};

const createTransporter = () => {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass }
  });
};

const dispatchEmail = async ({ from, to, subject, html }) => {
  if (process.env.RESEND_API_KEY) {
    return sendViaResend({ from, to, subject, html });
  }
  const transporter = createTransporter();
  if (!transporter) {
    throw new Error('Neither RESEND_API_KEY nor SMTP_HOST/SMTP_USER/SMTP_PASS is configured in backend/.env');
  }
  return transporter.sendMail({ from, to, subject, html });
};

export const sendSpeakingBookingEmails = async ({
  studentName,
  studentEmail,
  studentPhone,
  bookingDate,
  timeSlot,
  isDemo,
  remainingSlots,
  totalQuota
}) => {
  if (!process.env.RESEND_API_KEY && (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS)) {
    console.warn('[EmailService] Email not configured. Add RESEND_API_KEY (or SMTP_HOST/SMTP_USER/SMTP_PASS) to backend/.env');
    return { sent: false, reason: 'email_not_configured' };
  }

  const fromAddress = process.env.EMAIL_FROM || process.env.SMTP_FROM || 'Jawaaf IELTS Lab <onboarding@resend.dev>';
  const envInstructors = (process.env.INSTRUCTOR_EMAILS || '').split(',').map(e => e.trim()).filter(Boolean);
  const envFrontDesk = (process.env.FRONT_DESK_EMAIL || '').split(',').map(e => e.trim()).filter(Boolean);

  const staffRecipients = Array.from(
    new Set([
      ...(envInstructors.length > 0 ? envInstructors : FIXED_INSTRUCTOR_EMAILS),
      ...(envFrontDesk.length > 0 ? envFrontDesk : [FIXED_FRONT_DESK_EMAIL])
    ])
  ).filter(Boolean);

  const sessionTypeLabel = isDemo ? 'Free Demo Speaking Session' : 'Premium Online Speaking Session';
  const meetLink = FIXED_GOOGLE_MEET_LINK;

  const studentMail = dispatchEmail({
    from: fromAddress,
    to: studentEmail,
    subject: `Speaking Exam Confirmed: ${bookingDate} at ${timeSlot} | Jawaaf IELTS Lab`,
    html: `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 580px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden;">
        <div style="background: #162C5B; color: #ffffff; padding: 24px 28px;">
          <h2 style="margin: 0; font-size: 20px;">Online Speaking Exam Confirmed</h2>
          <p style="margin: 6px 0 0; color: #cbd5e1; font-size: 13px;">Jawaaf IELTS Lab</p>
        </div>
        <div style="padding: 24px 28px; color: #0f172a; font-size: 14px; line-height: 1.65;">
          <p>Hi <strong>${studentName}</strong>,</p>
          <p>Your <strong>${sessionTypeLabel}</strong> is confirmed. Here are your exam details:</p>

          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin: 16px 0;">
            <p style="margin: 4px 0;"><strong>Date:</strong> ${bookingDate}</p>
            <p style="margin: 4px 0;"><strong>Time Slot:</strong> ${timeSlot}</p>
            <p style="margin: 4px 0;"><strong>Remaining Sessions:</strong> ${remainingSlots} of ${totalQuota}</p>
          </div>

          <div style="text-align: center; margin: 22px 0;">
            <a href="${meetLink}" target="_blank" rel="noopener noreferrer"
               style="display: inline-block; background: #EE6055; color: #ffffff; text-decoration: none; font-weight: 700; padding: 12px 26px; border-radius: 10px; font-size: 14px;">
              Join Google Meet
            </a>
            <p style="margin: 8px 0 0; font-size: 12px; color: #64748b;">
              Meeting Link: <a href="${meetLink}" style="color: #162C5B;">${meetLink}</a>
            </p>
          </div>

          <div style="background: #fff7ed; border: 1px solid #fed7aa; border-radius: 12px; padding: 14px 16px; color: #9a3412; font-size: 13px;">
            <p style="margin: 0 0 6px;"><strong>Important Exam Rules:</strong></p>
            <ul style="margin: 0; padding-left: 18px;">
              <li>Please join the Google Meet link <strong>at least 5 minutes before</strong> your scheduled time.</li>
              <li>Ensure you have a working microphone, camera, and a quiet environment.</li>
              <li><strong>Strict Punctuality:</strong> If you do not join on time or arrive late, you <strong>will not be able to take the speaking exam</strong>.</li>
            </ul>
          </div>
        </div>
      </div>
    `
  });

  try {
    await studentMail;
  } catch (err) {
    console.error('[EmailService] Failed student email:', err);
  }

  if (staffRecipients.length > 0) {
    // Small delay to avoid Resend 2 req/sec rate limit
    await new Promise(resolve => setTimeout(resolve, 650));
    try {
      await dispatchEmail({
        from: fromAddress,
        to: staffRecipients,
        subject: `[New Speaking Booking] ${studentName} — ${bookingDate} (${timeSlot})`,
        html: `
          <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden;">
            <div style="background: #EE6055; color: #ffffff; padding: 20px 28px;">
              <h2 style="margin: 0; font-size: 18px;">New Online Speaking Exam Booking</h2>
            </div>
            <div style="padding: 24px 28px; color: #0f172a; font-size: 14px; line-height: 1.6;">
              <p style="margin: 4px 0;"><strong>Student:</strong> ${studentName}</p>
              <p style="margin: 4px 0;"><strong>Email:</strong> ${studentEmail}</p>
              <p style="margin: 4px 0;"><strong>Phone:</strong> ${studentPhone || 'Not provided'}</p>
              <p style="margin: 4px 0;"><strong>Session Type:</strong> ${sessionTypeLabel}</p>
              <p style="margin: 4px 0;"><strong>Date:</strong> ${bookingDate}</p>
              <p style="margin: 4px 0;"><strong>Time Slot:</strong> ${timeSlot}</p>
              <p style="margin: 4px 0;"><strong>Google Meet:</strong> <a href="${meetLink}">${meetLink}</a></p>
              <p style="margin: 4px 0;"><strong>Student Remaining Quota:</strong> ${remainingSlots} / ${totalQuota}</p>
            </div>
          </div>
        `
      });
    } catch (err) {
      console.error('[EmailService] Failed staff email:', err);
    }
  }
  return { sent: true };
};
