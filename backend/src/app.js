const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const authRoutes = require('./routes/authRoutes');
const eventRoutes = require('./routes/eventRoutes');
const registrationRoutes = require('./routes/registrationRoutes');
const attendanceRoutes = require('./routes/attendanceRoutes');
const announcementRoutes = require('./routes/announcementRoutes');
const adminRoutes = require('./routes/adminRoutes');
const feedbackRoutes = require('./routes/feedbackRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const certificateRoutes = require('./routes/certificateRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const publicRoutes = require('./routes/publicRoutes');
const mediaRoutes = require('./routes/mediaRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const calendarRoutes = require('./routes/calendarRoutes');
const cronRoutes = require('./routes/cronRoutes');
const ticketRoutes = require('./routes/ticketRoutes');
const teamRoutes = require('./routes/teamRoutes');
const surveyRoutes = require('./routes/surveyRoutes');
const recommendationRoutes = require('./routes/recommendationRoutes');
const galleryRoutes = require('./routes/galleryRoutes');
const assistantRoutes = require('./routes/assistantRoutes');
const rewardsRoutes = require('./routes/rewardsRoutes');
const eventMessageRoutes = require('./routes/eventMessageRoutes');
const followRoutes = require('./routes/followRoutes');
const selfCheckinRoutes = require('./routes/selfCheckinRoutes');
const staffRoutes = require('./routes/staffRoutes');
const discountRoutes = require('./routes/discountRoutes');
const pushRoutes = require('./routes/pushRoutes');
const accountRoutes = require('./routes/accountRoutes');
const qaRoutes = require('./routes/qaRoutes');
const calendarFeedRoutes = require('./routes/calendarFeedRoutes');
const feedbackSummaryRoutes = require('./routes/feedbackSummaryRoutes');
const checklistRoutes = require('./routes/checklistRoutes');
const inviteRoutes = require('./routes/inviteRoutes');
const questRoutes = require('./routes/questRoutes');
const plannerRoutes = require('./routes/plannerRoutes');
const drawRoutes = require('./routes/drawRoutes');
const messagingRoutes = require('./routes/messagingRoutes');
const pollRoutes = require('./routes/pollRoutes');
const recapRoutes = require('./routes/recapRoutes');
const savedEventRoutes = require('./routes/savedEventRoutes');
const issueRoutes = require('./routes/issueRoutes');
const refundRequestRoutes = require('./routes/refundRequestRoutes');
const paymentCheckRoutes = require('./routes/paymentCheckRoutes');
const bulkRefundRoutes = require('./routes/bulkRefundRoutes');
const ideaRoutes = require('./routes/ideaRoutes');
const capsuleRoutes = require('./routes/capsuleRoutes');
const scheduleChangeRoutes = require('./routes/scheduleChangeRoutes');
const backgroundRoutes = require('./routes/backgroundRoutes');
const recognitionRoutes = require('./routes/recognitionRoutes');
const eventUpdateRoutes = require('./routes/eventUpdateRoutes');
const reportAiRoutes = require('./routes/reportAiRoutes');
const eventAiRoutes = require('./routes/eventAiRoutes');
const seatTransferRoutes = require('./routes/seatTransferRoutes');
const rideRoutes = require('./routes/rideRoutes');
const buddyRoutes = require('./routes/buddyRoutes');
const eventHealthRoutes = require('./routes/eventHealthRoutes');
const judgingRoutes = require('./routes/judgingRoutes');
const needsRoutes = require('./routes/needsRoutes');
const materialRoutes = require('./routes/materialRoutes');
const lostFoundRoutes = require('./routes/lostFoundRoutes');
const timetableRoutes = require('./routes/timetableRoutes');
const equipmentRoutes = require('./routes/equipmentRoutes');
const referralRoutes = require('./routes/referralRoutes');
const kudosRoutes = require('./routes/kudosRoutes');
const icebreakerRoutes = require('./routes/icebreakerRoutes');
const timeGroupRoutes = require('./routes/timeGroupRoutes');
const greenRoutes = require('./routes/greenRoutes');
const mentorRoutes = require('./routes/mentorRoutes');
const journalRoutes = require('./routes/journalRoutes');
const guestRoutes = require('./routes/guestRoutes');
const waitlistClaimRoutes = require('./routes/waitlistClaimRoutes');
const liveRoutes = require('./routes/liveRoutes');
const volunteerRoutes = require('./routes/volunteerRoutes');
const publicAssistantRoutes = require('./routes/publicAssistantRoutes');
const budgetRoutes = require('./routes/budgetRoutes');
const venueClashRoutes = require('./routes/venueClashRoutes');
const coOrganizerRoutes = require('./routes/coOrganizerRoutes');
const eventSeriesRoutes = require('./routes/eventSeriesRoutes');
const homeSpotlightRoutes = require('./routes/homeSpotlightRoutes');
const progressRoutes = require('./routes/progressRoutes');
const seo = require('./routes/seoRoutes');
const reportRoutes = require('./routes/reportRoutes');
const paymentController = require('./controllers/paymentController');
const razorpayUtil = require('./utils/razorpay');
const rateLimit = require('express-rate-limit');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const { parseAllowedOrigins, isAllowedOrigin } = require('./utils/cors');

const app = express();
const isProd = process.env.NODE_ENV === 'production';

// Needed so rate-limiting and IPs work correctly behind Render / Railway / Nginx proxies.
app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        'img-src': ["'self'", 'data:', 'https:'],
        // The campus map on the home page is a Google Maps embed; Razorpay's checkout frames are added when payments are on.
        'frame-src': ["'self'", 'https://www.google.com', ...(razorpayUtil.enabled() ? ['https://api.razorpay.com', 'https://checkout.razorpay.com'] : [])],
        // Razorpay checkout (only allowed when online payments are configured).
        ...(razorpayUtil.enabled()
          ? {
              'script-src': ["'self'", 'https://checkout.razorpay.com'],
              'connect-src': ["'self'", 'https://lumberjack.razorpay.com', 'https://api.razorpay.com'],
            }
          : {}),
      },
    },
  })
);

// CLIENT_ORIGIN is only needed when the frontend is hosted on a different address (e.g. Vercel).
// Requests from this server's own address are always allowed.
const allowedOrigins = parseAllowedOrigins(process.env.CLIENT_ORIGIN || 'http://localhost:5173');

app.use((req, res, next) =>
  cors({
    origin: (origin, cb) =>
      isAllowedOrigin(origin, req.headers.host, allowedOrigins)
        ? cb(null, true)
        : cb(new Error('Not allowed by CORS')),
  })(req, res, next)
);

// Image uploads are raw binary, so they are mounted before the JSON body parser.
app.use('/api/media', mediaRoutes);

app.post('/api/payments/webhook', express.raw({ type: 'application/json', limit: '100kb' }), paymentController.webhook);

app.use(express.json({ limit: '1mb' }));
if (!isProd) app.use(morgan('dev'));

// General safety net against scripted abuse; stricter limits sit on login, forms and uploads.
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 1500, standardHeaders: true, legacyHeaders: false, message: { message: 'Too many requests, please slow down' } }));

app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

app.use('/api/auth', authRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/registrations', registrationRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/calendar', calendarRoutes);
app.use('/api/cron', cronRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/teams', teamRoutes);
app.use('/api/surveys', surveyRoutes);
app.use('/api/recommendations', recommendationRoutes);
app.use('/api/gallery', galleryRoutes);
app.use('/api/assistant', assistantRoutes);
app.use('/api/rewards', rewardsRoutes);
app.use('/api/event-messages', eventMessageRoutes);
app.use('/api/follows', followRoutes);
app.use('/api/self-checkin', selfCheckinRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/discounts', discountRoutes);
app.use('/api/push', pushRoutes);
app.use('/api/account', accountRoutes);
app.use('/api/qa', qaRoutes);
app.use('/api/calendar-feed', calendarFeedRoutes);
app.use('/api/feedback-summary', feedbackSummaryRoutes);
app.use('/api/checklist', checklistRoutes);
app.use('/api/invites', inviteRoutes);
app.use('/api/quests', questRoutes);
app.use('/api/planner', plannerRoutes);
app.use('/api/draws', drawRoutes);
app.use('/api/messaging', messagingRoutes);
app.use('/api/polls', pollRoutes);
app.use('/api/recaps', recapRoutes);
app.use('/api/saved', savedEventRoutes);
app.use('/api/issues', issueRoutes);
app.use('/api/refund-requests', refundRequestRoutes);
app.use('/api/payment-check', paymentCheckRoutes);
app.use('/api/refund-bulk', bulkRefundRoutes);
app.use('/api/ideas', ideaRoutes);
app.use('/api/capsules', capsuleRoutes);
app.use('/api/schedule-changes', scheduleChangeRoutes);
app.use('/api/background', backgroundRoutes);
app.use('/api/recognition', recognitionRoutes);
app.use('/api/event-updates', eventUpdateRoutes);
app.use('/api/report-ai', reportAiRoutes);
app.use('/api/event-ai', eventAiRoutes);
app.use('/api/seat-transfers', seatTransferRoutes);
app.use('/api/rides', rideRoutes);
app.use('/api/buddies', buddyRoutes);
app.use('/api/event-health', eventHealthRoutes);
app.use('/api/judging', judgingRoutes);
app.use('/api/needs', needsRoutes);
app.use('/api/materials', materialRoutes);
app.use('/api/lost-found', lostFoundRoutes);
app.use('/api/timetable', timetableRoutes);
app.use('/api/equipment', equipmentRoutes);
app.use('/api/referrals', referralRoutes);
app.use('/api/kudos', kudosRoutes);
app.use('/api/icebreakers', icebreakerRoutes);
app.use('/api/time-groups', timeGroupRoutes);
app.use('/api/green', greenRoutes);
app.use('/api/mentors', mentorRoutes);
app.use('/api/journal', journalRoutes);
app.use('/api/guests', guestRoutes);
app.use('/api/waitlist-claims', waitlistClaimRoutes);
app.use('/api/live', liveRoutes);
app.use('/api/volunteer', volunteerRoutes);
app.use('/api/public-assistant', publicAssistantRoutes);
app.use('/api/budget', budgetRoutes);
app.use('/api/event-clash', venueClashRoutes);
app.use('/api/co-organisers', coOrganizerRoutes);
app.use('/api/event-series', eventSeriesRoutes);
app.use('/api/home', homeSpotlightRoutes);
app.use('/api/progress', progressRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/announcements', announcementRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/certificates', certificateRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/public', publicRoutes);
// Spec-friendly aliases
app.get('/api/settings/public', (req, res, next) => { req.url = '/settings'; publicRoutes(req, res, next); });

app.use(seo.router);

// In production the Express server also serves the built React app (single deployable service).
if (isProd) {
  const dist = path.join(__dirname, '..', '..', 'frontend', 'dist');
  app.use(express.static(dist, { index: false }));
  app.get('/events/:id', seo.eventPage(dist));
  app.get(/^\/(?!api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use('/api', notFound);
app.use(errorHandler);

module.exports = app;
