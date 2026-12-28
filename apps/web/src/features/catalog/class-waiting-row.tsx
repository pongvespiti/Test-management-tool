'use client';

import type { CatalogClassDTO } from '@tmt/shared';
import { Undo2 } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { TableCell, TableRow } from '@/components/ui/table';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import type { ClassDialogs } from './class-rows';
import { WaitingRequest } from './propose/waiting-request';

/** The requests that wait for a class, each in a frame below its row (picture 3). */
export function ClassWaitingRow({
  cls,
  canEdit,
  canPropose,
  columns,
  isLast,
  onWithdraw,
}: {
  cls: CatalogClassDTO;
  canEdit: boolean;
  /** Taking a request back needs the same right as sending it. */
  canPropose: boolean;
  columns: number;
  /** No other row of the class follows. */
  isLast: boolean;
  onWithdraw: ClassDialogs['withdraw'];
}) {
  const t = useT();
  const { code } = cls;
  return (
    <TableRow className={isLast ? undefined : 'border-b-0'}>
      <TableCell colSpan={columns} className="pt-0 pr-4 pb-3 pl-10 whitespace-normal">
        <ul aria-label={t('Requests for {code}', { code })} className="flex flex-col gap-2">
          {cls.waiting.map((proposal) => (
            <li key={proposal.id} className="rounded-lg border bg-secondary/40 py-2 pr-2.5 pl-4">
              <WaitingRequest
                proposal={proposal}
                actions={
                  <>
                    {proposal.own && canPropose && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-foreground"
                        aria-label={t('Withdraw the request for {code}', { code })}
                        onClick={() => onWithdraw(proposal)}
                      >
                        <Undo2 /> {t('Withdraw|request')}
                      </Button>
                    )}
                    {canEdit && (
                      <Button asChild size="sm" variant="outline" className="text-foreground">
                        <Link
                          href={routes.catalogApprovals({ proposal: proposal.id })}
                          aria-label={t('Review the request for {code}', { code })}
                        >
                          {t('Review|request')}
                        </Link>
                      </Button>
                    )}
                  </>
                }
              />
            </li>
          ))}
        </ul>
      </TableCell>
    </TableRow>
  );
}
