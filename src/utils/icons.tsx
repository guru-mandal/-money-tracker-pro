import React from 'react';
import {
  Apple,
  Award,
  Baby,
  BadgePercent,
  Banknote,
  Briefcase,
  Building2,
  Car,
  Carrot,
  Cigarette,
  Coffee,
  Cookie,
  CreditCard,
  Droplets,
  Film,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  KeyRound,
  Landmark,
  Laptop,
  MoreHorizontal,
  Package,
  Plane,
  RotateCcw,
  Send,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Stethoscope,
  TrendingUp,
  Utensils,
  Wallet,
  Wine,
  Zap,
} from 'lucide-react';
import { CategoryIconName } from '../types/finance';

export const CUSTOM_ICON_CHOICES: Array<{ name: CategoryIconName; label: string; color: string }> = [
  { name: 'utensils', label: 'Food', color: '#f97316' },
  { name: 'shopping-bag', label: 'Shop', color: '#ec4899' },
  { name: 'car', label: 'Commute', color: '#38bdf8' },
  { name: 'coffee', label: 'Cafe', color: '#f59e0b' },
  { name: 'film', label: 'Media', color: '#a855f7' },
  { name: 'graduation-cap', label: 'Study', color: '#60a5fa' },
  { name: 'heart-pulse', label: 'Health', color: '#f43f5e' },
  { name: 'wallet', label: 'Wallet', color: '#4ade80' },
  { name: 'home', label: 'Home', color: '#fb7185' },
  { name: 'briefcase', label: 'Work', color: '#34d399' },
  { name: 'gift', label: 'Gift', color: '#f472b6' },
  { name: 'sparkles', label: 'Other', color: '#2dd4bf' },
];

export function renderCategoryIcon(
  iconName: CategoryIconName | string,
  className = 'w-5 h-5',
): React.ReactNode {
  switch (iconName) {
    case 'utensils':
      return <Utensils className={className} />;
    case 'cookie':
      return <Cookie className={className} />;
    case 'shopping-cart':
      return <ShoppingCart className={className} />;
    case 'droplets':
      return <Droplets className={className} />;
    case 'apple':
      return <Apple className={className} />;
    case 'carrot':
      return <Carrot className={className} />;
    case 'wine':
      return <Wine className={className} />;
    case 'cigarette':
      return <Cigarette className={className} />;
    case 'shopping-bag':
      return <ShoppingBag className={className} />;
    case 'package':
      return <Package className={className} />;
    case 'shirt':
      return <Shirt className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'smartphone':
      return <Smartphone className={className} />;
    case 'zap':
      return <Zap className={className} />;
    case 'plane':
      return <Plane className={className} />;
    case 'home':
      return <Home className={className} />;
    case 'heart-pulse':
      return <HeartPulse className={className} />;
    case 'stethoscope':
      return <Stethoscope className={className} />;
    case 'baby':
      return <Baby className={className} />;
    case 'send':
      return <Send className={className} />;
    case 'banknote':
      return <Banknote className={className} />;
    case 'landmark':
      return <Landmark className={className} />;
    case 'credit-card':
      return <CreditCard className={className} />;
    case 'briefcase':
      return <Briefcase className={className} />;
    case 'laptop':
      return <Laptop className={className} />;
    case 'building-2':
      return <Building2 className={className} />;
    case 'award':
      return <Award className={className} />;
    case 'badge-percent':
      return <BadgePercent className={className} />;
    case 'trending-up':
      return <TrendingUp className={className} />;
    case 'rotate-ccw':
      return <RotateCcw className={className} />;
    case 'gift':
      return <Gift className={className} />;
    case 'key-round':
      return <KeyRound className={className} />;
    case 'wallet':
      return <Wallet className={className} />;
    case 'car':
      return <Car className={className} />;
    case 'graduation-cap':
      return <GraduationCap className={className} />;
    case 'film':
      return <Film className={className} />;
    case 'coffee':
      return <Coffee className={className} />;
    case 'more-horizontal':
    default:
      return <MoreHorizontal className={className} />;
  }
}
