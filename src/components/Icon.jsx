import {
  Award,
  CalendarDays,
  Check,
  Download,
  FileText,
  Globe,
  Headset,
  Heart,
  Lock,
  Monitor,
  Package,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';

const ICONS = {
  award: Award,
  calendar: CalendarDays,
  check: Check,
  desktop: Monitor,
  download: Download,
  file: FileText,
  heart: Heart,
  headset: Headset,
  lock: Lock,
  package: Package,
  pdf: FileText,
  refresh: RefreshCw,
  shield: ShieldCheck,
  sparkles: Sparkles,
  users: Users,
  web: Globe,
};

export default function Icon({ name, size = 20, strokeWidth = 2, ...rest }) {
  const Component = ICONS[name] || Sparkles;
  return <Component size={size} strokeWidth={strokeWidth} aria-hidden="true" {...rest} />;
}
