export function HaseenLogo({ size = 44 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="haseen-logo"
    >
      {/* Padlock shackle */}
      <path
        d="M22 25V18C22 12.477 26.477 8 32 8C37.523 8 42 12.477 42 18V25"
        stroke="#FFFFFF"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      {/* Outer shield / geometric 'ح' body */}
      <path
        d="M16 25H31L26 30C21 35 21 44 32 51C43 44 43 35 38 30"
        stroke="#FFFFFF"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M36 25H48V35C48 44.5 40.5 52 32 56C23.5 52 16 44.5 16 35"
        stroke="#FFFFFF"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Teal center shield accent */}
      <path
        d="M28 33H36V38.5C36 41.2 34 43.4 32 44.5C30 43.4 28 41.2 28 38.5V33Z"
        fill="#14B8A6"
      />
    </svg>
  );
}
