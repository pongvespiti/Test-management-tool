'use client';

import {
  BookOpen,
  Braces,
  Check,
  KeyRound,
  Languages,
  LogOut,
  PenLine,
  Ticket,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { SignatureDialog } from '@/features/account/signature-dialog';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { initials } from '@/lib/format';
import { LOCALES, LOCALE_LABELS, useLocale, useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { useAuth } from '@/providers/auth-provider';

/** Account menu; `manualUrl` adds a "User manual" link (opens in a new tab). */
export function UserMenu({ manualUrl = null }: { manualUrl?: string | null }) {
  const { user, isAdmin, logout } = useAuth();
  const router = useRouter();
  const { locale, setLocale } = useLocale();
  const t = useT();
  const [signing, setSigning] = useState(false);
  if (!user) return null;

  return (
    <>
      <SignatureDialog open={signing} onClose={() => setSigning(false)} />
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={t('Account menu: {displayName}', { displayName: user.displayName })}
          className="rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <Avatar className="size-10">
            <AvatarFallback className="bg-accent font-semibold text-accent-foreground">
              {initials(user.displayName)}
            </AvatarFallback>
          </Avatar>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel className="font-normal">
            <div className="text-sm font-semibold">{user.displayName}</div>
            <div className="text-xs text-muted-foreground">
              {user.username}
              {isAdmin ? ' · Administrator' : ''}
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {manualUrl && (
            <DropdownMenuItem asChild>
              <a href={manualUrl} target="_blank" rel="noopener noreferrer">
                <BookOpen />
                {t('User manual')}
              </a>
            </DropdownMenuItem>
          )}
          {isAdmin && (
            <DropdownMenuItem asChild>
              <Link href={routes.adminUsers}>
                <Users />

                {t('Manage users')}
              </Link>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem asChild>
            <Link href={routes.changePassword}>
              <KeyRound />

              {t('Change password')}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setSigning(true)}>
            <PenLine />

            {t('My signature')}
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href={routes.apiTokens}>
              <Ticket />

              {t('API tokens')}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href={routes.apiDocs}>
              <Braces />

              {t('REST API docs')}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuLabel className="flex items-center gap-2 text-xs font-normal text-muted-foreground">
            <Languages className="size-4" aria-hidden />

            {t('Menu language')}
          </DropdownMenuLabel>
          {LOCALES.map((l) => (
            <DropdownMenuItem
              key={l}
              role="menuitemradio"
              aria-checked={l === locale}
              onSelect={() => setLocale(l)}
            >
              <span className="flex-1">{LOCALE_LABELS[l]}</span>
              {l === locale && <Check aria-hidden />}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            onSelect={async () => {
              await logout();
              router.replace(routes.login());
            }}
          >
            <LogOut />

            {t('Sign out')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
