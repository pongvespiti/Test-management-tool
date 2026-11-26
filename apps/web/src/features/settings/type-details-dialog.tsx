'use client';

import type { LibraryType } from '@tmt/shared';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useOptions } from '@/services/options';
import { ColorField } from './color-field';

/** Group name and header colour of a type (view C, Excel C; the header colour also in A). */
export function TypeDetailsDialog({
  type,
  onClose,
  onSave,
}: {
  type: LibraryType | null;
  onClose: () => void;
  onSave: (details: { group: string; headerColor: string | null }) => void;
}) {
  const options = useOptions();
  const [group, setGroup] = useState('');
  const [color, setColor] = useState<string | null>(null);
  const [shown, setShown] = useState<LibraryType | null>(null);
  if (type !== shown) {
    setShown(type);
    setGroup(type?.group ?? '');
    setColor(type?.headerColor ?? null);
  }
  return (
    <Dialog open={type !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{type?.label} · group and header colour</DialogTitle>
          <DialogDescription>
            The group name is shown above the columns of this branch in view C and Excel C (for
            example UNIT or MOBILE). Leave it empty to show the type name.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="type-group">Group name</Label>
            <Input
              id="type-group"
              value={group}
              maxLength={60}
              onChange={(e) => setGroup(e.currentTarget.value)}
            />
          </div>
          <ColorField
            label="Column header colour"
            value={color ?? '#F1F3F5'}
            presets={options.data?.colors.presets ?? []}
            disabled={!options.data}
            onChange={setColor}
          />
          {color && (
            <Button
              variant="link"
              className="h-auto justify-start p-0"
              onClick={() => setColor(null)}
            >
              Use the project&apos;s header colour
            </Button>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => onSave({ group, headerColor: color })}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
