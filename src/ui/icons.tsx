import React from 'react';
import type { HabitIconId } from '../types';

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
  strokeWidth: 1.9,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  className,
  'aria-hidden': true,
});

export const TodayIcon: React.FC<IconProps> = ({ size = 22, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M8.5 12.2 10.9 14.6 15.8 9.6" />
  </svg>
);

export const TasksIcon: React.FC<IconProps> = ({ size = 22, className }) => (
  <svg {...baseProps(size, className)}>
    <rect x="4" y="4" width="16" height="16" rx="3.5" />
    <path d="M8 9.5h8" />
    <path d="M8 14h5" />
  </svg>
);

export const StatsIcon: React.FC<IconProps> = ({ size = 22, className }) => (
  <svg {...baseProps(size, className)}>
    <rect x="3.5" y="13" width="3.5" height="7" rx="1.2" />
    <rect x="10.25" y="8" width="3.5" height="12" rx="1.2" />
    <rect x="17" y="4" width="3.5" height="16" rx="1.2" />
  </svg>
);

export const RoutineIcon: React.FC<IconProps> = ({ size = 22, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5v4.8l3.2 2" />
  </svg>
);

export const CheckIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)} strokeWidth={2.6}>
    <path d="M5 12.5 9.8 17.2 19 7.8" />
  </svg>
);

export const ChevronDownIcon: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M6 9.5 12 15.5 18 9.5" />
  </svg>
);

export const ChevronLeftIcon: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M14.5 6 8.5 12 14.5 18" />
  </svg>
);

export const ChevronRightIcon: React.FC<IconProps> = ({ size = 18, className }) => (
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

export const PlusIcon: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)} strokeWidth={2.3}>
    <path d="M12 5v14" />
    <path d="M5 12h14" />
  </svg>
);

export const CloseIcon: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)} strokeWidth={2.1}>
    <path d="M6 6 18 18" />
    <path d="M18 6 6 18" />
  </svg>
);

export const EditIcon: React.FC<IconProps> = ({ size = 17, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M16.5 3.5 20.5 7.5 8 20H4v-4L16.5 3.5Z" />
  </svg>
);

export const TrashIcon: React.FC<IconProps> = ({ size = 17, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4.5 7h15" />
    <path d="M9.5 7V4.8h5V7" />
    <path d="M7 7l1 12.2a1.5 1.5 0 0 0 1.5 1.3h5a1.5 1.5 0 0 0 1.5-1.3L17 7" />
  </svg>
);

export const DownloadIcon: React.FC<IconProps> = ({ size = 17, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 4v11" />
    <path d="m7.5 10.5 4.5 4.5 4.5-4.5" />
    <path d="M5 19.5h14" />
  </svg>
);

export const UploadIcon: React.FC<IconProps> = ({ size = 17, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 15V4" />
    <path d="m7.5 8.5 4.5-4.5 4.5 4.5" />
    <path d="M5 19.5h14" />
  </svg>
);

export const ShareIcon: React.FC<IconProps> = ({ size = 17, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 3.5v11" />
    <path d="m8 7.5 4-4 4 4" />
    <path d="M6 12v6a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-6" />
  </svg>
);

export const ResetIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4 12a8 8 0 1 0 2.3-5.6L4 8.7" />
    <path d="M4 4.5v4.2h4.2" />
  </svg>
);

export const LowBoltIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseProps(size, className)} strokeWidth={2.2}>
    <path d="M13 3 5.5 13H12l-1 8 7.5-10H12l1-8Z" />
  </svg>
);

export const ArrowUpIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 19V5" />
    <path d="m6.5 10.5 5.5-5.5 5.5 5.5" />
  </svg>
);

export const ArrowDownIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 5v14" />
    <path d="m6.5 13.5 5.5 5.5 5.5-5.5" />
  </svg>
);

export const CopyIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)}>
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />
  </svg>
);

export const SettingsIcon: React.FC<IconProps> = ({ size = 19, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3h.1a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1Z" />
  </svg>
);

export const ClockIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5v4.8l3.2 2" />
  </svg>
);

export const BellIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M18 8.5A6 6 0 0 0 6 8.5c0 6.5-2.5 7.5-2.5 7.5h17s-2.5-1-2.5-7.5Z" />
    <path d="M10.3 20a1.9 1.9 0 0 0 3.4 0" />
  </svg>
);

export const FastForwardIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="m5 6 7 6-7 6V6Z" />
    <path d="m13 6 7 6-7 6V6Z" />
  </svg>
);

export const AlertIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 8v4.5" />
    <path d="M12 16h.01" />
  </svg>
);

export const DropletIcon: React.FC<IconProps> = ({ size = 19, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 3.5s6.5 7.1 6.5 11.4a6.5 6.5 0 0 1-13 0C5.5 10.6 12 3.5 12 3.5Z" />
  </svg>
);

export const BedIcon: React.FC<IconProps> = ({ size = 19, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M3 18V8" />
    <path d="M3 14h18v4" />
    <path d="M7 14V11a2 2 0 0 1 2-2h9a3 3 0 0 1 3 3v2" />
  </svg>
);

export const BrushIcon: React.FC<IconProps> = ({ size = 19, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4 17 14.5 6.5" />
    <path d="m13 5 6 6" />
    <path d="M15.5 7.5 18 5a2.1 2.1 0 0 1 3 3l-2.5 2.5" />
    <path d="M3.5 17.5 6.5 20.5" />
  </svg>
);

export const BowlIcon: React.FC<IconProps> = ({ size = 19, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4 11h16a8 8 0 0 1-16 0Z" />
    <path d="M8 20h8" />
    <path d="M9 7.5c0-1 .8-1.5.8-2.5" />
    <path d="M14.5 7.5c0-1 .8-1.5.8-2.5" />
  </svg>
);

export const UtensilsIcon: React.FC<IconProps> = ({ size = 19, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M6 3v7a2.5 2.5 0 0 0 5 0V3" />
    <path d="M8.5 3v18" />
    <path d="M17 3c-1.8 1.5-2.5 4.2-2.5 7h2.5v11" />
  </svg>
);

export const SparkleIcon: React.FC<IconProps> = ({ size = 19, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 3.5 14 9l5.5 2L14 13l-2 5.5L10 13l-5.5-2L10 9l2-5.5Z" />
  </svg>
);

export const BottleIcon: React.FC<IconProps> = ({ size = 19, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M9.5 3h5v3l2 3.2V19a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2V9.2l2-3.2V3Z" />
    <path d="M7.5 13h9" />
  </svg>
);

export const HomeIcon: React.FC<IconProps> = ({ size = 19, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="m4 11 8-6.5L20 11" />
    <path d="M6.5 9.8V19h11V9.8" />
  </svg>
);

export const DumbbellIcon: React.FC<IconProps> = ({ size = 19, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4 9.5v5" />
    <path d="M7 7.5v9" />
    <path d="M7 12h10" />
    <path d="M17 7.5v9" />
    <path d="M20 9.5v5" />
  </svg>
);

export const WalkIcon: React.FC<IconProps> = ({ size = 19, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="13" cy="5" r="2" />
    <path d="M9 11l3.5-2 3 3 2.5 1" />
    <path d="M12.5 9 11 14l-3 6" />
    <path d="M12 14l3 2.5 1.5 3.5" />
  </svg>
);

export const PeanutIcon: React.FC<IconProps> = ({ size = 19, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 3.8a4.2 4.2 0 0 1 3.3 6.8 4.8 4.8 0 1 1-6.6 0A4.2 4.2 0 0 1 12 3.8Z" />
  </svg>
);

export const BookIcon: React.FC<IconProps> = ({ size = 19, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4 6a2 2 0 0 1 2-2h5v16H6a2 2 0 0 1-2-2V6Z" />
    <path d="M20 6a2 2 0 0 0-2-2h-5v16h5a2 2 0 0 0 2-2V6Z" />
  </svg>
);

export const NoteIcon: React.FC<IconProps> = ({ size = 19, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M6 3.5h9l4 4v13H6v-17Z" />
    <path d="M14.5 3.5V8H19" />
    <path d="M9.5 12h6" />
    <path d="M9.5 15.5h4" />
  </svg>
);

export const SunIcon: React.FC<IconProps> = ({ size = 19, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 3v2" />
    <path d="M12 19v2" />
    <path d="m4.9 4.9 1.4 1.4" />
    <path d="m17.7 17.7 1.4 1.4" />
    <path d="M3 12h2" />
    <path d="M19 12h2" />
  </svg>
);

export const ListIcon: React.FC<IconProps> = ({ size = 19, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M9 6h11" />
    <path d="M9 12h11" />
    <path d="M9 18h11" />
    <circle cx="5" cy="6" r="1" fill="currentColor" />
    <circle cx="5" cy="12" r="1" fill="currentColor" />
    <circle cx="5" cy="18" r="1" fill="currentColor" />
  </svg>
);

export const ChartIcon: React.FC<IconProps> = ({ size = 19, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4 17l5-5 4 3 7-8" />
    <path d="M16 7h4v4" />
  </svg>
);

export const GamepadIcon: React.FC<IconProps> = ({ size = 19, className }) => (
  <svg {...baseProps(size, className)}>
    <rect x="3" y="8" width="18" height="9" rx="4.5" />
    <path d="M7.5 12.5h3" />
    <path d="M9 11v3" />
    <circle cx="15.5" cy="11.8" r="0.6" fill="currentColor" />
    <circle cx="17.2" cy="13.4" r="0.6" fill="currentColor" />
  </svg>
);

export const MoonIcon: React.FC<IconProps> = ({ size = 19, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M19.5 14.5A7.8 7.8 0 0 1 9.5 4.5a7.8 7.8 0 1 0 10 10Z" />
  </svg>
);

export const ShieldIcon: React.FC<IconProps> = ({ size = 19, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 3.5 19 6.5v5.5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6.5l7-3Z" />
  </svg>
);

export const FlameIcon: React.FC<IconProps> = ({ size = 19, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 3.5c3 3.3 6 6.1 6 10a6 6 0 0 1-12 0c0-2.6 1.6-4.7 3-6.2-.2 1.8.8 3 1.8 3.2-.6-2.4-.2-5.1 1.2-7Z" />
  </svg>
);

export const HABIT_ICON_OPTIONS: { id: HabitIconId; label: string }[] = [
  { id: 'droplet', label: 'Water' },
  { id: 'bottle', label: 'Bottle' },
  { id: 'bed', label: 'Bed' },
  { id: 'brush', label: 'Brush' },
  { id: 'bowl', label: 'Breakfast' },
  { id: 'utensils', label: 'Meal' },
  { id: 'sparkle', label: 'Care' },
  { id: 'home', label: 'Reset' },
  { id: 'dumbbell', label: 'Workout' },
  { id: 'walk', label: 'Walk' },
  { id: 'peanut', label: 'Fuel' },
  { id: 'book', label: 'Study' },
  { id: 'note', label: 'Notes' },
  { id: 'list', label: 'Plan' },
  { id: 'sun', label: 'Break' },
  { id: 'chart', label: 'Market' },
  { id: 'gamepad', label: 'Chill' },
  { id: 'shield', label: 'Focus' },
  { id: 'moon', label: 'Sleep' },
  { id: 'bolt', label: 'Energy' },
  { id: 'clock', label: 'Timer' },
  { id: 'flame', label: 'Habit' },
];

export const HabitGlyph: React.FC<{
  icon: HabitIconId;
  size?: number;
  className?: string;
}> = ({ icon, size = 19, className }) => {
  switch (icon) {
    case 'droplet':
      return <DropletIcon size={size} className={className} />;
    case 'bed':
      return <BedIcon size={size} className={className} />;
    case 'brush':
      return <BrushIcon size={size} className={className} />;
    case 'bowl':
      return <BowlIcon size={size} className={className} />;
    case 'utensils':
      return <UtensilsIcon size={size} className={className} />;
    case 'sparkle':
      return <SparkleIcon size={size} className={className} />;
    case 'bottle':
      return <BottleIcon size={size} className={className} />;
    case 'home':
      return <HomeIcon size={size} className={className} />;
    case 'dumbbell':
      return <DumbbellIcon size={size} className={className} />;
    case 'walk':
      return <WalkIcon size={size} className={className} />;
    case 'peanut':
      return <PeanutIcon size={size} className={className} />;
    case 'book':
      return <BookIcon size={size} className={className} />;
    case 'note':
      return <NoteIcon size={size} className={className} />;
    case 'sun':
      return <SunIcon size={size} className={className} />;
    case 'list':
      return <ListIcon size={size} className={className} />;
    case 'chart':
      return <ChartIcon size={size} className={className} />;
    case 'gamepad':
      return <GamepadIcon size={size} className={className} />;
    case 'moon':
      return <MoonIcon size={size} className={className} />;
    case 'shield':
      return <ShieldIcon size={size} className={className} />;
    case 'bolt':
      return <LowBoltIcon size={size} className={className} />;
    case 'clock':
      return <ClockIcon size={size} className={className} />;
    case 'flame':
      return <FlameIcon size={size} className={className} />;
  }
};
