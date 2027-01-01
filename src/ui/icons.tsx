import React from 'react';

interface IconProps {
  size?: number;
  className?: string;
}

const baseProps = (size: number, className?: string) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.85,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  className,
  'aria-hidden': true,
});

export const TodayIcon: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M8.5 12.2 10.9 14.6 15.8 9.6" />
  </svg>
);

export const StatsIcon: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <rect x="3.5" y="13" width="3.5" height="7" rx="1" />
    <rect x="10.25" y="8" width="3.5" height="12" rx="1" />
    <rect x="17" y="4" width="3.5" height="16" rx="1" />
  </svg>
);

export const RoutineIcon: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M5 7h14" />
    <path d="M5 12h14" />
    <path d="M5 17h9" />
  </svg>
);

export const CheckIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)} strokeWidth={2.4}>
    <path d="M5 12.5 9.8 17.2 19 7.8" />
  </svg>
);

export const ChevronDownIcon: React.FC<IconProps> = ({
  size = 18,
  className,
}) => (
  <svg {...baseProps(size, className)}>
    <path d="M6 9.5 12 15.5 18 9.5" />
  </svg>
);

export const ChevronLeftIcon: React.FC<IconProps> = ({
  size = 18,
  className,
}) => (
  <svg {...baseProps(size, className)}>
    <path d="M14.5 6 8.5 12 14.5 18" />
  </svg>
);

export const ChevronRightIcon: React.FC<IconProps> = ({
  size = 18,
  className,
}) => (
  <svg {...baseProps(size, className)}>
    <path d="M9.5 6 15.5 12 9.5 18" />
  </svg>
);

export const PlayIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    aria-hidden="true"
  >
    <path d="M7.5 5.3v13.4a1 1 0 0 0 1.5.86l10.8-6.7a1 1 0 0 0 0-1.72L9 4.44a1 1 0 0 0-1.5.86Z" />
  </svg>
);

export const PauseIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    aria-hidden="true"
  >
    <rect x="6" y="5" width="4.2" height="14" rx="1.2" />
    <rect x="13.8" y="5" width="4.2" height="14" rx="1.2" />
  </svg>
);

export const PlusIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 5v14" />
    <path d="M5 12h14" />
  </svg>
);

export const CloseIcon: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M6 6 18 18" />
    <path d="M18 6 6 18" />
  </svg>
);

export const EditIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M16.5 3.5 20.5 7.5 8 20H4v-4L16.5 3.5Z" />
  </svg>
);

export const TrashIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4.5 7h15" />
    <path d="M9.5 7V4.8h5V7" />
    <path d="M7 7l1 12.2a1.5 1.5 0 0 0 1.5 1.3h5a1.5 1.5 0 0 0 1.5-1.3L17 7" />
  </svg>
);

export const DownloadIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 4v11" />
    <path d="m7.5 10.5 4.5 4.5 4.5-4.5" />
    <path d="M5 19.5h14" />
  </svg>
);

export const UploadIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 15V4" />
    <path d="m7.5 8.5 4.5-4.5 4.5 4.5" />
    <path d="M5 19.5h14" />
  </svg>
);

export const ResetIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4 12a8 8 0 1 0 2.3-5.6L4 8.7" />
    <path d="M4 4.5v4.2h4.2" />
  </svg>
);

export const LowBoltIcon: React.FC<IconProps> = ({ size = 12, className }) => (
  <svg {...baseProps(size, className)} strokeWidth={2.1}>
    <path d="M13 3 5.5 13H12l-1 8 7.5-10H12l1-8Z" />
  </svg>
);

export const ArrowUpIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 19V5" />
    <path d="m6.5 10.5 5.5-5.5 5.5 5.5" />
  </svg>
);

export const ArrowDownIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 5v14" />
    <path d="m6.5 13.5 5.5 5.5 5.5-5.5" />
  </svg>
);

export const CopyIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />
  </svg>
);

export const SettingsIcon: React.FC<IconProps> = ({ size = 17, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3h.1a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1Z" />
  </svg>
);

export const ClockIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5v4.8l3.2 2" />
  </svg>
);

export const BellIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M18 8.5A6 6 0 0 0 6 8.5c0 6.5-2.5 7.5-2.5 7.5h17s-2.5-1-2.5-7.5Z" />
    <path d="M10.3 20a1.9 1.9 0 0 0 3.4 0" />
  </svg>
);
