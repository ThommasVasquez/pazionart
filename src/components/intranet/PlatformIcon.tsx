import { ExternalLink } from "lucide-react";

export function PlatformIcon({ slug, className = "w-5 h-5" }: { slug: string; className?: string }) {
  switch (slug) {
    case "instagram":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "facebook":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M13.5 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.5 1.6-1.5h1.6V3.9c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3V10H7.3v3H10v8h3.5Z" />
        </svg>
      );
    case "tiktok":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M16.6 5.8A4.6 4.6 0 0 1 15.2 3h-2.8v11.6a2.4 2.4 0 1 1-1.7-2.3V9.5a5.2 5.2 0 1 0 4.5 5.1V8.7a7.3 7.3 0 0 0 4.3 1.4V7.3a4.6 4.6 0 0 1-2.9-1.5Z" />
        </svg>
      );
    case "airbnb":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3.2c-1.8 0-3.2 2.2-5.4 6.5C4.5 13.8 3.6 15.7 3.6 17a3.8 3.8 0 0 0 6.5 2.7c.7-.7 1.3-1.5 1.9-2.5.6 1 1.2 1.8 1.9 2.5A3.8 3.8 0 0 0 20.4 17c0-1.3-.9-3.2-3-7.3-2.2-4.3-3.6-6.5-5.4-6.5Z" />
          <circle cx="12" cy="14" r="2.2" />
        </svg>
      );
    case "booking":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="4" />
          <path d="M9 8h3.4a2 2 0 0 1 0 4H9V8Z" />
          <path d="M9 12h4a2.2 2.2 0 0 1 0 4.4H9V12Z" />
        </svg>
      );
    default:
      return <ExternalLink className={className} />;
  }
}
