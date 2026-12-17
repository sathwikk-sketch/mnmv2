import { resolveMediaUrl } from "../api/client";

export function BrandLogo({
  showHours = false,
  businessName = "Midnight Monk",
  operatingHours = "10 PM – 6 AM",
  logoUrl = "",
}) {
  return (
    <span className="brand-lockup">
      {logoUrl ? (
        <img
          src={resolveMediaUrl(logoUrl)}
          alt=""
          width="30"
          height="30"
          className="brand-mark-img"
        />
      ) : (
        <svg
          width="30"
          height="30"
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
          className="brand-mark"
        >
          <rect width="64" height="64" rx="12" fill="#171719" />
          <rect
            x="1.5"
            y="1.5"
            width="61"
            height="61"
            rx="10.5"
            stroke="#2A2A2D"
            strokeWidth="2"
          />
          <path
            d="M39.5 16.5C32.2 17.8 26.8 24.2 26.8 32C26.8 39.8 32.2 46.2 39.5 47.5C37.6 48.1 35.6 48.5 33.5 48.5C24.4 48.5 17 41.1 17 32C17 22.9 24.4 15.5 33.5 15.5C35.6 15.5 37.6 15.9 39.5 16.5Z"
            fill="#FFB21C"
          />
          <circle cx="43.5" cy="24.5" r="2.6" fill="#FFB21C" />
        </svg>
      )}
      <span className="brand-text">
        <span className="brand-name">{businessName.toUpperCase()}</span>
        {showHours && <span className="brand-sub">{operatingHours}</span>}
      </span>
    </span>
  );
}
