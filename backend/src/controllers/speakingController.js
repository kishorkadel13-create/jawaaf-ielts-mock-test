import { supabaseAdmin } from '../config/supabase.js';
import { sendSpeakingBookingEmails } from '../services/emailService.js';

const fetchUserProfile = async (userId, fallbackUser) => {
  const { data } = await supabaseAdmin
    .from('profiles')
    .select('id, full_name, email, phone, role, has_full_access, premium_access_expires_at')
    .eq('id', userId)
    .maybeSingle();

  return data || fallbackUser;
};

const getUserSpeakingQuota = (profile) => {
  const isStaff = profile?.role === 'admin' || profile?.role === 'super_admin' || profile?.role === 'teacher';
  const expiry = profile?.premium_access_expires_at ? new Date(profile.premium_access_expires_at) : null;
  const isExpired = Boolean(expiry && expiry.getTime() <= Date.now());
  const isPremium = Boolean(isStaff || (profile?.has_full_access && !isExpired));
  return {
    isPremium,
    totalQuota: isPremium ? 5 : 1
  };
};

export const getSpeakingStatus = async (req, res) => {
  try {
    const userId = req.user.id;
    const profile = await fetchUserProfile(userId, req.user);
    const { isPremium, totalQuota } = getUserSpeakingQuota(profile);

    const { data: bookings, error } = await supabaseAdmin
      .from('speaking_bookings')
      .select('*')
      .eq('user_id', userId)
      .neq('status', 'cancelled')
      .order('booking_date', { ascending: true });

    if (error) throw error;

    const usedCount = bookings?.length || 0;
    const remainingCount = Math.max(0, totalQuota - usedCount);

    res.status(200).json({
      isPremium,
      totalQuota,
      usedCount,
      remainingCount,
      isLocked: remainingCount <= 0,
      bookings: bookings || []
    });
  } catch (err) {
    console.error('getSpeakingStatus error:', err);
    res.status(500).json({ error: 'Failed to load speaking booking status.' });
  }
};

export const getBookedSlotsForDate = async (req, res) => {
  try {
    const { date } = req.query;
    if (!date) {
      return res.status(400).json({ error: 'Date query parameter is required (YYYY-MM-DD).' });
    }

    const { data, error } = await supabaseAdmin
      .from('speaking_bookings')
      .select('time_slot')
      .eq('booking_date', String(date))
      .neq('status', 'cancelled');

    if (error) throw error;

    res.status(200).json({
      date,
      bookedSlots: (data || []).map(row => row.time_slot)
    });
  } catch (err) {
    console.error('getBookedSlotsForDate error:', err);
    res.status(500).json({ error: 'Failed to load booked slots.' });
  }
};

export const createSpeakingBooking = async (req, res) => {
  try {
    const userId = req.user.id;
    const { booking_date, time_slot, student_name, student_phone, student_email, notes } = req.body;

    if (!booking_date || !time_slot) {
      return res.status(400).json({ error: 'Please select both a date and a time slot.' });
    }

    // Prevent same-day, past, or Saturday bookings
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    if (booking_date <= todayStr) {
      return res.status(400).json({ error: 'Speaking sessions must be booked at least 1 day in advance.' });
    }

    const parsedDate = new Date(`${booking_date}T00:00:00`);
    if (parsedDate.getDay() === 6) {
      return res.status(400).json({ error: 'Saturdays are closed. Please select Sunday through Friday.' });
    }

    const profile = await fetchUserProfile(userId, req.user);
    const { isPremium, totalQuota } = getUserSpeakingQuota(profile);

    const { data: existingBookings, error: countError } = await supabaseAdmin
      .from('speaking_bookings')
      .select('id')
      .eq('user_id', userId)
      .neq('status', 'cancelled');

    if (countError) throw countError;

    const usedCount = existingBookings?.length || 0;
    if (usedCount >= totalQuota) {
      return res.status(403).json({
        error: isPremium
          ? 'You have used all 5 speaking sessions in your package.'
          : 'You have used your 1 free demo speaking session. Upgrade to Premium for 5 sessions.'
      });
    }

    // Check if slot is already taken by anyone in the system
    const { data: slotTaken, error: slotError } = await supabaseAdmin
      .from('speaking_bookings')
      .select('id')
      .eq('booking_date', booking_date)
      .eq('time_slot', time_slot)
      .neq('status', 'cancelled')
      .maybeSingle();

    if (slotError) throw slotError;
    if (slotTaken) {
      return res.status(409).json({ error: 'This time slot is already packed. Please choose another time.' });
    }

    const finalName = String(student_name || profile?.full_name || profile?.email?.split('@')[0] || 'Student').trim();
    const finalEmail = String(student_email || profile?.email || '').trim();
    const finalPhone = String(student_phone || profile?.phone || '').trim();

    if (!finalName || !finalEmail || !finalPhone) {
      return res.status(400).json({ error: 'Please provide your full name, phone number, and email.' });
    }

    const { data: booking, error: insertError } = await supabaseAdmin
      .from('speaking_bookings')
      .insert({
        user_id: userId,
        student_name: finalName,
        student_email: finalEmail,
        student_phone: finalPhone,
        booking_date,
        time_slot,
        is_demo: !isPremium,
        status: 'confirmed',
        notes: notes ? String(notes).trim() : null
      })
      .select()
      .single();

    if (insertError) throw insertError;

    const newUsedCount = usedCount + 1;
    const remainingCount = Math.max(0, totalQuota - newUsedCount);

    // Send confirmation emails to student, instructors, and front desk
    sendSpeakingBookingEmails({
      studentName: finalName,
      studentEmail: finalEmail,
      studentPhone: finalPhone,
      bookingDate: booking_date,
      timeSlot: time_slot,
      isDemo: !isPremium,
      remainingSlots: remainingCount,
      totalQuota
    }).catch(err => console.error('Speaking email dispatch error:', err));

    res.status(201).json({
      booking,
      usedCount: newUsedCount,
      remainingCount,
      totalQuota,
      isLocked: remainingCount <= 0
    });
  } catch (err) {
    console.error('createSpeakingBooking error:', err);
    res.status(500).json({ error: err?.message || 'Failed to book speaking session.' });
  }
};
