import { lazy } from 'react';
import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import AdminShell, { RequirePermission } from '@/components/admin/AdminShell';
import { PublicLayout } from '@/components/public/PublicLayout';
import ErrorPage from '@/pages/ErrorPage';
import HomePage from '@/pages/public/HomePage';
import ProjectsPage from '@/pages/public/ProjectsPage';
import ProjectDetailPage from '@/pages/public/ProjectDetailPage';
import ApplicationsPage from '@/pages/public/ApplicationsPage';
import ApplicationDetailPage from '@/pages/public/ApplicationDetailPage';
import BlogPage from '@/pages/public/BlogPage';
import BlogPostPage from '@/pages/public/BlogPostPage';
import AboutPage from '@/pages/public/AboutPage';
import CommandsPage from '@/pages/public/CommandsPage';
import CommandDetailPage from '@/pages/public/CommandDetailPage';
import ContactPage from '@/pages/public/ContactPage';
import LegalPage from '@/pages/public/LegalPage';
import NotFoundPage from '@/pages/public/NotFoundPage';
import { AdminLoginPage, AdminSetupPage } from '@/pages/admin/AuthPages';

// Admin screens are code-split so the public site stays lightweight.
const DashboardPage = lazy(() => import('@/pages/admin/DashboardPage'));
const ContentPage = lazy(() => import('@/pages/admin/ContentPage'));
const AdminProjectsPage = lazy(() => import('@/pages/admin/ProjectsPage'));
const AdminApplicationsPage = lazy(() => import('@/pages/admin/ApplicationsPage'));
const AdminCommandsPage = lazy(() => import('@/pages/admin/CommandsPage'));
const CommandCategoriesPage = lazy(() => import('@/pages/admin/CommandCategoriesPage').then((m) => ({ default: m.CommandCategoriesPage })));
const CategoriesPage = lazy(() => import('@/pages/admin/TaxonomyPages').then((m) => ({ default: m.CategoriesPage })));
const SkillsPage = lazy(() => import('@/pages/admin/TaxonomyPages').then((m) => ({ default: m.SkillsPage })));
const ExperiencePage = lazy(() => import('@/pages/admin/TaxonomyPages').then((m) => ({ default: m.ExperiencePage })));
const EducationPage = lazy(() => import('@/pages/admin/TaxonomyPages').then((m) => ({ default: m.EducationPage })));
const CertificatesPage = lazy(() => import('@/pages/admin/TaxonomyPages').then((m) => ({ default: m.CertificatesPage })));
const AdminBlogPage = lazy(() => import('@/pages/admin/BlogPage'));
const MediaPage = lazy(() => import('@/pages/admin/MediaPage'));
const MessagesPage = lazy(() => import('@/pages/admin/MessagesPage'));
const AnalyticsPage = lazy(() => import('@/pages/admin/AnalyticsPage'));
const SeoPage = lazy(() => import('@/pages/admin/SeoPage'));
const NavigationPage = lazy(() => import('@/pages/admin/SitePages').then((m) => ({ default: m.NavigationPage })));
const SocialLinksPage = lazy(() => import('@/pages/admin/SitePages').then((m) => ({ default: m.SocialLinksPage })));
const TranslationsPage = lazy(() => import('@/pages/admin/TranslationsPage'));
const SettingsPage = lazy(() => import('@/pages/admin/SettingsPage'));
const UsersPage = lazy(() => import('@/pages/admin/UsersPage'));
const ProfilePage = lazy(() => import('@/pages/admin/ProfilePage'));
const AuditLogsPage = lazy(() => import('@/pages/admin/AuditLogsPage'));

function AdminNotFound() {
  return (
    <div className="admin-card mx-auto max-w-lg p-8 text-center">
      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-accent">404</p>
      <h1 className="mt-3 font-display text-2xl font-semibold tracking-tight text-ink">Admin page not found</h1>
      <p className="mt-2 text-sm text-muted">The section you tried to open does not exist in the CMS.</p>
      <a href="/admin/dashboard" className="btn-primary btn-sm mt-5">
        Back to dashboard
      </a>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      {/* Public website */}
      <Route element={<PublicLayout><Outlet /></PublicLayout>} errorElement={<ErrorPage />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/projects/:slug" element={<ProjectDetailPage />} />
        <Route path="/applications" element={<ApplicationsPage />} />
        <Route path="/applications/:slug" element={<ApplicationDetailPage />} />
        <Route path="/blog" element={<BlogPage />} />
        <Route path="/blog/:slug" element={<BlogPostPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/commands" element={<CommandsPage />} />
        <Route path="/commands/:slug" element={<CommandDetailPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/privacy" element={<LegalPage kind="privacy" />} />
        <Route path="/terms" element={<LegalPage kind="terms" />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      {/* Auth */}
      <Route path="/admin/login" element={<AdminLoginPage />} errorElement={<ErrorPage />} />
      <Route path="/admin/setup" element={<AdminSetupPage />} errorElement={<ErrorPage />} />

      {/* Admin CMS */}
      <Route path="/admin" element={<AdminShell />} errorElement={<ErrorPage />}>
        <Route index element={<Navigate to="/admin/dashboard" replace />} />
        <Route
          path="dashboard"
          element={
            <RequirePermission permission="dashboard.view">
              <DashboardPage />
            </RequirePermission>
          }
        />
        <Route
          path="content"
          element={
            <RequirePermission permission="content.read">
              <ContentPage />
            </RequirePermission>
          }
        />
        <Route
          path="projects"
          element={
            <RequirePermission permission="content.read">
              <AdminProjectsPage />
            </RequirePermission>
          }
        />
        <Route
          path="applications"
          element={
            <RequirePermission permission="content.read">
              <AdminApplicationsPage />
            </RequirePermission>
          }
        />
        <Route
          path="commands"
          element={
            <RequirePermission permission="content.read">
              <AdminCommandsPage />
            </RequirePermission>
          }
        />
        <Route
          path="command-categories"
          element={
            <RequirePermission permission="content.read">
              <CommandCategoriesPage />
            </RequirePermission>
          }
        />
        <Route
          path="categories"
          element={
            <RequirePermission permission="content.read">
              <CategoriesPage />
            </RequirePermission>
          }
        />
        <Route
          path="skills"
          element={
            <RequirePermission permission="content.read">
              <SkillsPage />
            </RequirePermission>
          }
        />
        <Route
          path="experience"
          element={
            <RequirePermission permission="content.read">
              <ExperiencePage />
            </RequirePermission>
          }
        />
        <Route
          path="education"
          element={
            <RequirePermission permission="content.read">
              <EducationPage />
            </RequirePermission>
          }
        />
        <Route
          path="certificates"
          element={
            <RequirePermission permission="content.read">
              <CertificatesPage />
            </RequirePermission>
          }
        />
        <Route
          path="blog"
          element={
            <RequirePermission permission="content.read">
              <AdminBlogPage />
            </RequirePermission>
          }
        />
        <Route
          path="media"
          element={
            <RequirePermission permission="content.read">
              <MediaPage />
            </RequirePermission>
          }
        />
        <Route
          path="messages"
          element={
            <RequirePermission permission="messages.manage">
              <MessagesPage />
            </RequirePermission>
          }
        />
        <Route
          path="analytics"
          element={
            <RequirePermission permission="analytics.view">
              <AnalyticsPage />
            </RequirePermission>
          }
        />
        <Route
          path="seo"
          element={
            <RequirePermission permission="content.read">
              <SeoPage />
            </RequirePermission>
          }
        />
        <Route
          path="navigation"
          element={
            <RequirePermission permission="content.read">
              <NavigationPage />
            </RequirePermission>
          }
        />
        <Route
          path="social-links"
          element={
            <RequirePermission permission="content.read">
              <SocialLinksPage />
            </RequirePermission>
          }
        />
        <Route
          path="translations"
          element={
            <RequirePermission permission="content.read">
              <TranslationsPage />
            </RequirePermission>
          }
        />
        <Route
          path="settings"
          element={
            <RequirePermission permission="settings.manage">
              <SettingsPage />
            </RequirePermission>
          }
        />
        <Route
          path="users"
          element={
            <RequirePermission permission="users.manage">
              <UsersPage />
            </RequirePermission>
          }
        />
        <Route path="profile" element={<ProfilePage />} />
        <Route
          path="audit-logs"
          element={
            <RequirePermission permission="audit.view">
              <AuditLogsPage />
            </RequirePermission>
          }
        />
        <Route path="*" element={<AdminNotFound />} />
      </Route>
    </Routes>
  );
}
