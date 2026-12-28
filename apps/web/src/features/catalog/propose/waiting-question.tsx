'use client';

import type { CatalogClassDTO } from '@tmt/shared';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { runCodeOf } from '../approvals/run-lines';
import { WaitingRequest } from './waiting-request';

/** Before somebody records by hand what a tester has asked for already (picture 3c). */
export function WaitingQuestion({
  cls,
  onGoOn,
  onClose,
}: {
  /** A class with at least one waiting request. */
  cls: CatalogClassDTO;
  onGoOn: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const first = cls.waiting[0];
  if (!first) return null;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {cls.waiting.length === 1
              ? t('A request for {code} is waiting', { code: cls.code })
              : t('{n} requests for {code} are waiting', {
                  code: cls.code,
                  n: cls.waiting.length,
                })}
          </DialogTitle>
          <DialogDescription>
            {t(
              'TMT asks first, so that the set is not recorded twice. If {run} read the same unit, review that request instead.',
              { run: runCodeOf(first) },
            )}
          </DialogDescription>
        </DialogHeader>
        <ul className="flex flex-col gap-2">
          {cls.waiting.map((proposal) => (
            <li key={proposal.id} className="rounded-lg border bg-secondary/40 px-4 py-2.5">
              <WaitingRequest proposal={proposal} />
            </li>
          ))}
        </ul>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button variant="outline" onClick={onGoOn}>
            {t('Go on')}
          </Button>
          <Button asChild>
            <Link href={routes.catalogApprovals({ proposal: first.id })}>
              {t('Review|request')}
            </Link>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
