import { Link, isRouteErrorResponse, useRouteError } from 'react-router-dom';
import { ArrowLeft, Compass, Home, RefreshCw, TriangleAlert } from 'lucide-react';

export default function ErrorPage() {
  const error = useRouteError();
  let title = 'Something went wrong';
  let detail = 'An unexpected error occurred while rendering this page.';

  if (isRouteErrorResponse(error)) {
    if (error.status === 404) {
      title = 'Page not found';
      detail = 'The page you are looking for does not exist or has been moved.';
    } else {
      title = `Error ${error.status}`;
      detail = error.statusText || detail;
    }
  } else if (error instanceof Error && error.message) {
    detail = error.message;
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-bg px-4 py-16 text-ink">
      <div className="bg-grid pointer-events-none absolute inset-0 opacity-50 [mask-image:radial-gradient(60%_60%_at_50%_40%,black,transparent)]" />
      <div className="pointer-events-none absolute -top-24 left-1/2 h-[420px] w-[420px] -translate-x-1/2 rounded-full bg-danger/10 blur-[120px]" />
      <div className="relative w-full max-w-lg text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-danger/25 bg-danger/10 text-danger">
          <TriangleAlert className="h-6 w-6" />
        </span>
        <p className="eyebrow mt-7">Unexpected error</p>
        <h1 className="display-title mt-3 text-balance text-4xl leading-[1.05] sm:text-5xl">{title}</h1>
        <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-muted">{detail}</p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button type="button" className="btn-primary btn-sm" onClick={() => window.location.reload()}>
            <RefreshCw className="h-3.5 w-3.5" /> Reload page
          </button>
          <Link to="/" className="btn-secondary btn-sm">
            <Home className="h-3.5 w-3.5" /> Back home
          </Link>
          <Link to="/projects" className="btn-secondary btn-sm">
            <Compass className="h-3.5 w-3.5" /> Explore projects
          </Link>
        </div>
        <p className="mt-10 inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted/70">
          <ArrowLeft className="h-3 w-3" /> If this keeps happening, please contact the site owner.
        </p>
      </div>
    </div>
  );
}
