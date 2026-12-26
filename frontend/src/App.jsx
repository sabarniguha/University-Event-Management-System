import { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import PublicLayout from './components/layout/PublicLayout.jsx';
import DashboardLayout from './components/layout/DashboardLayout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import RoleProtectedRoute from './components/RoleProtectedRoute.jsx';
import { Loader } from './components/common/Ui.jsx';
import OfflineBanner from './components/layout/OfflineBanner.jsx';
import QuickSearch from './components/common/QuickSearch.jsx';
import WelcomeTour from './components/common/WelcomeTour.jsx';
import { AccessibilityApplier } from './components/common/AccessibilityMenu.jsx';

// Pages are loaded on demand so the first visit downloads as little as possible.
const page = (loader) => lazy(loader);

const Home = page(() => import('./pages/public/Home.jsx'));
const Explore = page(() => import('./pages/public/Explore.jsx'));
const EventDetail = page(() => import('./pages/public/EventDetail.jsx'));
const Categories = page(() => import('./pages/public/Categories.jsx'));
const About = page(() => import('./pages/public/About.jsx'));
const EventPoster = page(() => import('./pages/public/EventPoster.jsx'));
const HelpCenter = page(() => import('./pages/public/HelpCenter.jsx'));
const Contact = page(() => import('./pages/public/Contact.jsx'));
const Login = page(() => import('./pages/public/Login.jsx'));
const LoginSelection = page(() => import('./pages/public/LoginSelection.jsx'));
const Register = page(() => import('./pages/public/Register.jsx'));
const ForgotPassword = page(() => import('./pages/public/ForgotPassword.jsx'));
const ResetPassword = page(() => import('./pages/public/ResetPassword.jsx'));
const VerifyEmail = page(() => import('./pages/public/VerifyEmail.jsx'));
const VerifyCertificate = page(() => import('./pages/public/VerifyCertificate.jsx'));
const VerifyReport = page(() => import('./pages/public/VerifyReport.jsx'));
const VerifyTicket = page(() => import('./pages/public/VerifyTicket.jsx'));
const ScanTickets = page(() => import('./pages/organizer/ScanTickets.jsx'));
const StudentPayments = page(() => import('./pages/student/Payments.jsx'));
const StudentReportPage = page(() => import('./pages/reports/StudentReportPage.jsx'));
const StudentTranscriptPage = page(() => import('./pages/reports/StudentTranscriptPage.jsx'));
const ReportsPage = page(() => import('./pages/reports/ReportsPage.jsx'));
const EventReportPage = page(() => import('./pages/reports/EventReportPage.jsx'));
const EventGallery = page(() => import('./pages/organizer/EventGallery.jsx'));
const EventSurvey = page(() => import('./pages/organizer/EventSurvey.jsx'));
const Following = page(() => import('./pages/student/Following.jsx'));
const ScreenCheckin = page(() => import('./pages/organizer/ScreenCheckin.jsx'));
const SelfCheckin = page(() => import('./pages/student/SelfCheckin.jsx'));
const EventStaff = page(() => import('./pages/organizer/EventStaff.jsx'));
const StaffDuty = page(() => import('./pages/shared/StaffDuty.jsx'));
const EventDiscounts = page(() => import('./pages/organizer/EventDiscounts.jsx'));
const EventMessages = page(() => import('./pages/organizer/EventMessages.jsx'));
const LiveCheckin = page(() => import('./pages/organizer/LiveCheckin.jsx'));
const Volunteer = page(() => import('./pages/student/Volunteer.jsx'));
const EventBudget = page(() => import('./pages/organizer/EventBudget.jsx'));
const EventCoOrganizers = page(() => import('./pages/organizer/EventCoOrganizers.jsx'));
const EventSeries = page(() => import('./pages/organizer/EventSeries.jsx'));
const StudentProgress = page(() => import('./pages/student/Progress.jsx'));
const OrganizerProgress = page(() => import('./pages/organizer/Progress.jsx'));
const AdminProgress = page(() => import('./pages/admin/Progress.jsx'));
const Recognition = page(() => import('./pages/shared/Recognition.jsx'));
const PrizeWinners = page(() => import('./pages/shared/PrizeWinners.jsx'));
const BestTime = page(() => import('./pages/organizer/BestTime.jsx'));
const BackgroundChecks = page(() => import('./pages/admin/BackgroundChecks.jsx'));
const CapsuleTest = page(() => import('./pages/admin/CapsuleTest.jsx'));
const TimeCapsules = page(() => import('./pages/student/TimeCapsules.jsx'));
const EventIdeas = page(() => import('./pages/shared/EventIdeas.jsx'));
const Mentors = page(() => import('./pages/shared/Mentors.jsx'));
const GreenCampus = page(() => import('./pages/shared/GreenCampus.jsx'));
const EventGuests = page(() => import('./pages/organizer/EventGuests.jsx'));
const EventGreen = page(() => import('./pages/organizer/EventGreen.jsx'));
const JudgingHome = page(() => import('./pages/shared/JudgingHome.jsx'));
const JudgeSheet = page(() => import('./pages/shared/JudgeSheet.jsx'));
const EventJudging = page(() => import('./pages/organizer/EventJudging.jsx'));
const EventNeeds = page(() => import('./pages/organizer/EventNeeds.jsx'));
const Timetable = page(() => import('./pages/student/Timetable.jsx'));
const EventEquipment = page(() => import('./pages/organizer/EventEquipment.jsx'));
const EquipmentAdmin = page(() => import('./pages/admin/EquipmentAdmin.jsx'));
const Journal = page(() => import('./pages/student/Journal.jsx'));
const TimeGroups = page(() => import('./pages/student/TimeGroups.jsx'));
const Kudos = page(() => import('./pages/student/Kudos.jsx'));
const Referrals = page(() => import('./pages/student/Referrals.jsx'));
const ReferralLanding = page(() => import('./pages/public/ReferralLanding.jsx'));
const RefundRequests = page(() => import('./pages/shared/RefundRequests.jsx'));
const ReportIssue = page(() => import('./pages/shared/ReportIssue.jsx'));
const IssueReports = page(() => import('./pages/admin/IssueReports.jsx'));
const SavedEvents = page(() => import('./pages/student/SavedEvents.jsx'));
const Quests = page(() => import('./pages/student/Quests.jsx'));
const MyCalendar = page(() => import('./pages/shared/MyCalendar.jsx'));
const AdminBudget = page(() => import('./pages/admin/AdminBudget.jsx'));
const VolunteerCertificate = page(() => import('./pages/student/VolunteerCertificate.jsx'));
const EventTeams = page(() => import('./pages/organizer/EventTeams.jsx'));
const NotFound = page(() => import('./pages/public/NotFound.jsx'));

const Announcements = page(() => import('./pages/Announcements.jsx'));
const Notifications = page(() => import('./pages/Notifications.jsx'));
const Profile = page(() => import('./pages/shared/Profile.jsx'));
const Settings = page(() => import('./pages/shared/Settings.jsx'));
const CertificateView = page(() => import('./pages/shared/CertificateView.jsx'));

const StudentDashboard = page(() => import('./pages/student/StudentDashboard.jsx'));
const MyRegistrations = page(() => import('./pages/student/MyRegistrations.jsx'));
const MyTickets = page(() => import('./pages/student/MyTickets.jsx'));
const StudentAttendance = page(() => import('./pages/student/StudentAttendance.jsx'));
const OfflineTickets = page(() => import('./pages/public/OfflineTickets.jsx'));
const Rewards = page(() => import('./pages/student/Rewards.jsx'));
const StudentCertificates = page(() => import('./pages/student/Certificates.jsx'));

const OrganizerDashboard = page(() => import('./pages/organizer/OrganizerDashboard.jsx'));
const MyEvents = page(() => import('./pages/organizer/MyEvents.jsx'));
const EventForm = page(() => import('./pages/organizer/EventForm.jsx'));
const ManageRegistrations = page(() => import('./pages/organizer/ManageRegistrations.jsx'));
const EventAttendance = page(() => import('./pages/organizer/EventAttendance.jsx'));
const EventFeedback = page(() => import('./pages/organizer/EventFeedback.jsx'));
const AttendanceOverview = page(() => import('./pages/organizer/AttendanceOverview.jsx'));
const OrganizerCertificates = page(() => import('./pages/organizer/OrganizerCertificates.jsx'));
const OrganizerAnalytics = page(() => import('./pages/organizer/OrganizerAnalytics.jsx'));
const AttendeeManagement = page(() => import('./pages/organizer/EventTools.jsx').then((m) => ({ default: m.AttendeeManagement })));
const ScannerPicker = page(() => import('./pages/organizer/EventTools.jsx').then((m) => ({ default: m.ScannerPicker })));

const AdminDashboard = page(() => import('./pages/admin/AdminDashboard.jsx'));
const UserManagement = page(() => import('./pages/admin/UserManagement.jsx'));
const EventManagement = page(() => import('./pages/admin/EventManagement.jsx'));
const Approvals = page(() => import('./pages/admin/Approvals.jsx'));
const AdminCategories = page(() => import('./pages/admin/Categories.jsx'));
const AdminCertificates = page(() => import('./pages/admin/AdminCertificates.jsx'));
const AdminAnalytics = page(() => import('./pages/admin/AdminAnalytics.jsx'));
const EventRatings = page(() => import('./pages/admin/EventRatings.jsx'));
const SystemNotifications = page(() => import('./pages/admin/SystemNotifications.jsx'));
const Payments = page(() => import('./pages/admin/Payments.jsx'));
const AuditLogs = page(() => import('./pages/admin/AuditLogs.jsx'));
const PlatformSettings = page(() => import('./pages/admin/PlatformSettings.jsx'));

export default function App() {
  return (
    <Suspense fallback={<Loader />}>
      <OfflineBanner />
      <QuickSearch />
      <WelcomeTour />
      <AccessibilityApplier />
      <Routes>
        <Route path="/events/:id/poster" element={<EventPoster />} />
        {/* Public website */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/events" element={<Explore />} />
          <Route path="/events/:id" element={<EventDetail />} />
          <Route path="/categories" element={<Categories />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/help" element={<HelpCenter />} />
          <Route path="/login" element={<LoginSelection />} />
          <Route path="/login/:type" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/verify" element={<VerifyCertificate />} />
          <Route path="/verify/:code" element={<VerifyCertificate />} />
          <Route path="/verify-report" element={<VerifyReport />} />
          <Route path="/verify-ticket" element={<VerifyTicket />} />
          <Route path="/offline-tickets" element={<OfflineTickets />} />
          <Route path="/verify-ticket/:code" element={<VerifyTicket />} />
          <Route path="/r/:code" element={<ReferralLanding />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        {/* Signed-in area: sidebar layout */}
        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            <Route path="/announcements" element={<Announcements />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/staff" element={<StaffDuty />} />
            <Route path="/judging" element={<JudgingHome />} />
            <Route path="/green" element={<GreenCampus />} />
            <Route path="/mentors" element={<Mentors />} />
            <Route path="/judging/:id" element={<JudgeSheet />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/report-issue" element={<ReportIssue />} />

            <Route element={<RoleProtectedRoute roles={['STUDENT']} />}>
              <Route path="/student" element={<StudentDashboard />} />
              <Route path="/student/registrations" element={<MyRegistrations />} />
              <Route path="/student/tickets" element={<MyTickets />} />
              <Route path="/student/attendance" element={<StudentAttendance />} />
              <Route path="/student/payments" element={<StudentPayments />} />
              <Route path="/student/certificates" element={<StudentCertificates />} />
              <Route path="/student/rewards" element={<Rewards />} />
              <Route path="/student/following" element={<Following />} />
              <Route path="/student/checkin" element={<SelfCheckin />} />
              <Route path="/student/reports" element={<StudentReportPage />} />
              <Route path="/student/transcript" element={<StudentTranscriptPage />} />
              <Route path="/student/volunteer" element={<Volunteer />} />
              <Route path="/student/progress" element={<StudentProgress />} />
              <Route path="/student/calendar" element={<MyCalendar />} />
              <Route path="/student/quests" element={<Quests />} />
              <Route path="/student/saved" element={<SavedEvents />} />
              <Route path="/student/ideas" element={<EventIdeas />} />
              <Route path="/student/timetable" element={<Timetable />} />
              <Route path="/student/referrals" element={<Referrals />} />
              <Route path="/student/kudos" element={<Kudos />} />
              <Route path="/student/journal" element={<Journal />} />
              <Route path="/student/free-time" element={<TimeGroups />} />
              <Route path="/student/capsules" element={<TimeCapsules />} />
              <Route path="/student/volunteer/certificate" element={<VolunteerCertificate />} />
              <Route path="/student/certificates/:certificateId" element={<CertificateView />} />
            </Route>

            {/* Organisers (admins can use these tools too) */}
            <Route element={<RoleProtectedRoute roles={['ORGANIZER', 'ADMIN']} />}>
              <Route path="/organizer" element={<OrganizerDashboard />} />
              <Route path="/organizer/events" element={<MyEvents />} />
              <Route path="/organizer/events/new" element={<EventForm />} />
              <Route path="/organizer/events/:id/edit" element={<EventForm />} />
              <Route path="/organizer/events/:id/registrations" element={<ManageRegistrations />} />
              <Route path="/organizer/events/:id/attendance" element={<EventAttendance />} />
              <Route path="/organizer/events/:id/feedback" element={<EventFeedback />} />
              <Route path="/organizer/events/:id/certificates" element={<OrganizerCertificates />} />
              <Route path="/organizer/registrations" element={<ManageRegistrations />} />
              <Route path="/organizer/attendees" element={<AttendeeManagement />} />
              <Route path="/organizer/scanner" element={<ScannerPicker />} />
              <Route path="/organizer/attendance" element={<AttendanceOverview />} />
              <Route path="/organizer/payments" element={<Payments />} />
              <Route path="/organizer/scan" element={<ScanTickets />} />
              <Route path="/organizer/events/:id/teams" element={<EventTeams />} />
              <Route path="/organizer/events/:id/survey" element={<EventSurvey />} />
              <Route path="/organizer/events/:id/messages" element={<EventMessages />} />
              <Route path="/organizer/events/:id/staff" element={<EventStaff />} />
              <Route path="/organizer/events/:id/discounts" element={<EventDiscounts />} />
              <Route path="/organizer/events/:id/screen" element={<ScreenCheckin />} />
              <Route path="/organizer/events/:id/live" element={<LiveCheckin />} />
              <Route path="/organizer/events/:id/budget" element={<EventBudget />} />
              <Route path="/organizer/events/:id/co-organisers" element={<EventCoOrganizers />} />
              <Route path="/organizer/events/:id/judging" element={<EventJudging />} />
              <Route path="/organizer/events/:id/green" element={<EventGreen />} />
              <Route path="/organizer/events/:id/guests" element={<EventGuests />} />
              <Route path="/organizer/events/:id/needs" element={<EventNeeds />} />
              <Route path="/organizer/events/:id/equipment" element={<EventEquipment />} />
              <Route path="/organizer/events/:id/series" element={<EventSeries />} />
              <Route path="/organizer/events/:id/gallery" element={<EventGallery />} />
              <Route path="/organizer/certificates" element={<OrganizerCertificates />} />
              <Route path="/organizer/certificates/view/:certificateId" element={<CertificateView />} />
              <Route path="/organizer/analytics" element={<OrganizerAnalytics />} />
              <Route path="/organizer/progress" element={<OrganizerProgress />} />
              <Route path="/organizer/calendar" element={<MyCalendar />} />
              <Route path="/organizer/best-time" element={<BestTime />} />
              <Route path="/organizer/ideas" element={<EventIdeas />} />
              <Route path="/organizer/prizes" element={<PrizeWinners />} />
              <Route path="/organizer/refund-requests" element={<RefundRequests />} />
              <Route path="/admin/best-time" element={<BestTime />} />
              <Route path="/admin/ideas" element={<EventIdeas />} />
              <Route path="/admin/equipment" element={<EquipmentAdmin />} />
              <Route path="/admin/capsule-test" element={<CapsuleTest />} />
              <Route path="/admin/background-checks" element={<BackgroundChecks />} />
              <Route path="/admin/prizes" element={<PrizeWinners />} />
              <Route path="/admin/issues" element={<IssueReports />} />
              <Route path="/admin/refund-requests" element={<RefundRequests />} />
              <Route path="/organizer/recognition" element={<Recognition />} />
              <Route path="/organizer/reports" element={<ReportsPage />} />
              <Route path="/organizer/reports/event/:id" element={<EventReportPage />} />
            </Route>

            <Route element={<RoleProtectedRoute roles={['ADMIN']} />}>
              <Route path="/admin" element={<AdminDashboard />} />
              <Route path="/admin/users" element={<UserManagement role="all" />} />
              <Route path="/admin/students" element={<UserManagement role="STUDENT" />} />
              <Route path="/admin/organizers" element={<UserManagement role="ORGANIZER" />} />
              <Route path="/admin/events" element={<EventManagement />} />
              <Route path="/admin/approvals" element={<Approvals />} />
              <Route path="/admin/categories" element={<AdminCategories />} />
              <Route path="/admin/attendance" element={<AttendanceOverview />} />
              <Route path="/admin/scan" element={<ScanTickets />} />
              <Route path="/admin/certificates" element={<AdminCertificates />} />
              <Route path="/admin/certificates/view/:certificateId" element={<CertificateView />} />
              <Route path="/admin/analytics" element={<AdminAnalytics />} />
              <Route path="/admin/progress" element={<AdminProgress />} />
              <Route path="/admin/calendar" element={<MyCalendar />} />
              <Route path="/admin/recognition" element={<Recognition />} />
              <Route path="/admin/ratings" element={<EventRatings />} />
              <Route path="/admin/budget" element={<AdminBudget />} />
              <Route path="/admin/reports" element={<ReportsPage />} />
              <Route path="/admin/reports/event/:id" element={<EventReportPage />} />
              <Route path="/admin/notifications" element={<SystemNotifications />} />
              <Route path="/admin/audit-logs" element={<AuditLogs />} />
              <Route path="/admin/payments" element={<Payments />} />
              <Route path="/admin/settings" element={<PlatformSettings />} />
            </Route>
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}
