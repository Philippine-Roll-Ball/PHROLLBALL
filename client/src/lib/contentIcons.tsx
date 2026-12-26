import {
  Activity,
  Award,
  Building2,
  Calendar,
  CircleHelp,
  Clock,
  Facebook,
  Globe,
  Image as ImageIcon,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  Newspaper,
  Phone,
  Trophy,
  Users,
  Youtube,
} from "lucide-react";

export function ContentIcon({
  name,
  className,
}: {
  name: string | null | undefined;
  className?: string;
}) {
  const iconClass = className ?? "h-5 w-5";
  const key = (name ?? "").trim().toLowerCase();
  switch (key) {
    case "mail":
      return <Mail className={iconClass} aria-hidden="true" />;
    case "phone":
      return <Phone className={iconClass} aria-hidden="true" />;
    case "map-pin":
      return <MapPin className={iconClass} aria-hidden="true" />;
    case "facebook":
      return <Facebook className={iconClass} aria-hidden="true" />;
    case "youtube":
      return <Youtube className={iconClass} aria-hidden="true" />;
    case "instagram":
      return <Instagram className={iconClass} aria-hidden="true" />;
    case "globe":
      return <Globe className={iconClass} aria-hidden="true" />;
    case "message-circle":
      return <MessageCircle className={iconClass} aria-hidden="true" />;
    case "clock":
      return <Clock className={iconClass} aria-hidden="true" />;
    case "building":
      return <Building2 className={iconClass} aria-hidden="true" />;
    case "users":
      return <Users className={iconClass} aria-hidden="true" />;
    case "calendar":
      return <Calendar className={iconClass} aria-hidden="true" />;
    case "newspaper":
      return <Newspaper className={iconClass} aria-hidden="true" />;
    case "image":
      return <ImageIcon className={iconClass} aria-hidden="true" />;
    case "trophy":
      return <Trophy className={iconClass} aria-hidden="true" />;
    case "award":
      return <Award className={iconClass} aria-hidden="true" />;
    case "activity":
      return <Activity className={iconClass} aria-hidden="true" />;
    default:
      return <CircleHelp className={iconClass} aria-hidden="true" />;
  }
}
