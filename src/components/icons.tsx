import type { Icon } from '@phosphor-icons/react';
import {
  AppWindow,
  Database,
  Desktop,
  DeviceMobile,
  DiceFive,
  Globe,
  NotePencil,
  PaperPlaneTilt,
  Robot,
  TelegramLogo,
  TrayArrowDown,
} from '@phosphor-icons/react';
import type { BlockType, PlatformPreset } from '../types';

/** Иконка Phosphor для каждого типа блока холста. */
export const BLOCK_ICONS: Record<BlockType, Icon> = {
  source: TrayArrowDown,
  storage: Database,
  agent: Robot,
  screen: AppWindow,
  action: PaperPlaneTilt,
  note: NotePencil,
};

/** Иконка Phosphor для каждого пресета платформы. */
export const PLATFORM_ICONS: Record<PlatformPreset, Icon> = {
  web: Globe,
  telegram: TelegramLogo,
  mobile: DeviceMobile,
  desktop: Desktop,
  any: DiceFive,
};
