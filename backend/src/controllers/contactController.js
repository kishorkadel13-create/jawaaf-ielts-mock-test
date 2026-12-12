import { supabaseAdmin } from '../config/supabase.js';
import { sendContactEnquiryEmail } from '../services/emailService.js';
import { notifyRoles } from '../services/notificationService.js';

export const submitContactMessage = async (req, res) => {
  try {
    const fullName = String(req.body?.fullName || '').trim();
    const email = String(req.body?.email || '').trim();
    const phone = String(req.body?.phone || '').trim();
    const subject = String(req.body?.subject || '').trim();
    const message = String(req.body?.message || '').trim();

    if (!fullName || !email || !phone || !subject || !message) {
      return res.status(400).json({
        error: 'ValidationError',
        message: 'Please fill in all required fields: Full Name, Email Address, Phone Number, Subject, and Message.'
      });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({
        error: 'ValidationError',
        message: 'Please enter a valid email address.'
      });
    }

    // 1. Store in Supabase contact_messages table if available (non-blocking if table not yet created)
    let savedToDb = false;
    try {
      const { error: insertError } = await supabaseAdmin
        .from('contact_messages')
        .insert([
          {
            full_name: fullName,
            email,
            phone,
            subject,
            message,
            status: 'new'
          }
        ]);

      if (insertError) {
        console.warn('[Contact] contact_messages insert skipped:', insertError.message);
      } else {
        savedToDb = true;
      }
    } catch (dbErr) {
      console.warn('[Contact] Database save error:', dbErr.message);
    }

    // 2. Notify all admins inside the Admin Dashboard Notification Bell
    let adminNotified = false;
    try {
      const preview = message.length > 140 ? `${message.slice(0, 140)}...` : message;
      await notifyRoles({
        roles: ['admin', 'super_admin'],
        actorId: null,
        type: 'contact_enquiry',
        title: `Contact Enquiry: ${subject}`,
        body: `${fullName} (${phone} · ${email}): ${preview}`,
        link: '/admin',
        metadata: { fullName, email, phone, subject, message }
      });
      adminNotified = true;
    } catch (notifyErr) {
      console.warn('[Contact] Admin bell notification error:', notifyErr.message);
    }

    // 3. Send email to myjawaafofficial@gmail.com (and confirmation to sender) via Resend
    let emailResult = { sent: false };
    try {
      emailResult = await sendContactEnquiryEmail({
        fullName,
        email,
        phone,
        subject,
        message
      });
    } catch (emailErr) {
      console.error('[Contact] Email dispatch error:', emailErr.message);
    }

    if (!emailResult.sent && !adminNotified && !savedToDb) {
      return res.status(500).json({
        error: 'DeliveryError',
        message: 'Unable to deliver your message right now. Please call 01-4547115 or email myjawaafofficial@gmail.com directly.'
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Your message has been sent successfully! Our Jawaaf IELTS team will get back to you shortly.',
      emailSent: Boolean(emailResult.sent),
      adminNotified,
      savedToDb
    });
  } catch (err) {
    console.error('[Contact] Unexpected error:', err);
    return res.status(500).json({
      error: 'InternalServerError',
      message: 'Something went wrong while sending your message. Please try again.'
    });
  }
};
