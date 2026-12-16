import type { TeamRole, UserRole } from './types';

export const TEAM_ROLES: TeamRole[] = [
  'Líder de Proyecto',
  'Coordinador Técnico',
  'Mediador de Conflictos',
  'Analista de Entregas',
  'Especialista UX',
];

export function normalizeRoomCode(raw: string | undefined | null): string {
  if (!raw) return '';
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '');
}

export function generateRoomCode(seed?: number): string {
  const num =
    typeof seed === 'number'
      ? 100 + (Math.abs(Math.floor(seed)) % 900)
      : 100 + Math.floor(Math.random() * 900);
  return `IMP-${num}`;
}

export function buildRoomInviteUrl(origin: string, pathname: string, roomCode: string): string {
  const cleanCode = normalizeRoomCode(roomCode) || 'IMP-101';
  const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return `${origin}${cleanPath}?room=${encodeURIComponent(cleanCode)}`;
}

export function isValidRoomCodeMatch(inputCode: string, activeCode: string): boolean {
  const normalizedInput = normalizeRoomCode(inputCode);
  const normalizedActive = normalizeRoomCode(activeCode);
  if (!normalizedInput) return true;
  return normalizedInput === normalizedActive;
}

export function isValidUserRole(role: string): role is UserRole {
  return role === 'admin' || role === 'facilitator' || role === 'player';
}

export function isValidTeamRole(role: string): role is TeamRole {
  return (TEAM_ROLES as string[]).includes(role);
}
