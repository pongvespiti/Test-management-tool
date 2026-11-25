'use client';

import type { DeviceDTO, DeviceLibrary } from '@tmt/shared';
import { useId, useState } from 'react';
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
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { addItem, flattenLibrary, suggestTypes } from '@/features/settings/device-library-model';

/** The library tree as radio buttons (optionally with a "Top level" choice). */
function TreeRadios({
  library,
  value,
  onChange,
  withTop,
}: {
  library: DeviceLibrary;
  value: string;
  onChange: (v: string) => void;
  withTop?: boolean;
}) {
  const typeOf = (typeId: string) => library.types.find((t) => t.id === typeId)?.label ?? '';
  return (
    <RadioGroup value={value} onValueChange={onChange} className="max-h-[45vh] gap-1 overflow-auto">
      {withTop && (
        <label className="flex items-center gap-2 text-sm">
          <RadioGroupItem value="@top" aria-label="Top level" />
          Top level
        </label>
      )}
      {flattenLibrary(library).map(({ item, depth }) => (
        <label
          key={item.id}
          className="flex items-center gap-2 text-sm"
          style={{ paddingLeft: depth * 14 }}
        >
          <RadioGroupItem value={item.id} aria-label={`${typeOf(item.typeId)} ${item.value}`} />
          <span className="text-xs text-muted-foreground">{typeOf(item.typeId)}</span>
          {item.value}
        </label>
      ))}
    </RadioGroup>
  );
}

/** Choose the library model of a lab device. */
export function LinkDeviceDialog({
  library,
  device,
  onClose,
  onLink,
  onAddModel,
}: {
  library: DeviceLibrary;
  device: DeviceDTO | null;
  onClose: () => void;
  onLink: (itemId: string) => void;
  /** Offered (leads) when the device's model is not in the library yet. */
  onAddModel?: (device: DeviceDTO) => void;
}) {
  const [picked, setPicked] = useState('');
  const [shown, setShown] = useState<DeviceDTO | null>(null);
  if (device !== shown) {
    setShown(device);
    setPicked('');
  }
  return (
    <Dialog open={device !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Link {device?.name} to a library model</DialogTitle>
          <DialogDescription>
            Its model is then shown from the library and its OS values are offered.
          </DialogDescription>
        </DialogHeader>
        <TreeRadios library={library} value={picked} onChange={setPicked} />
        <DialogFooter>
          {onAddModel && device?.model && (
            <Button variant="ghost" className="sm:mr-auto" onClick={() => onAddModel(device)}>
              Add “{device.model}” to the library
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!picked} onClick={() => onLink(picked)}>
            Link
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Add a device's model text to the library (type + place), then link the device to it. */
export function AddModelDialog({
  library,
  device,
  onClose,
  onAdd,
}: {
  library: DeviceLibrary;
  device: DeviceDTO | null;
  onClose: () => void;
  /** The library with the new item, and the new item's id. */
  onAdd: (next: DeviceLibrary, itemId: string) => void;
}) {
  const id = useId();
  const [picked, setPicked] = useState('@top');
  const [type, setType] = useState('');
  const [shown, setShown] = useState<DeviceDTO | null>(null);
  if (device !== shown) {
    setShown(device);
    setPicked('@top');
    setType('');
  }
  const parentId = picked === '@top' ? null : picked;
  return (
    <Dialog open={device !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Add “{device?.model}” to the library</DialogTitle>
          <DialogDescription>Choose its type and what it belongs under.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-1.5">
          <Label htmlFor={`${id}-type`}>Type</Label>
          <Input
            id={`${id}-type`}
            list={`${id}-types`}
            placeholder="e.g. Mobile, Unit model"
            value={type}
            onChange={(e) => setType(e.currentTarget.value)}
          />
          <datalist id={`${id}-types`}>
            {suggestTypes(library, parentId).map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </div>
        <TreeRadios library={library} value={picked} onChange={setPicked} withTop />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!type.trim() || !device?.model}
            onClick={() => {
              const next = addItem(library, { parentId, typeLabel: type, value: device!.model! });
              onAdd(next, next.items.at(-1)!.id);
            }}
          >
            Add and link
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
