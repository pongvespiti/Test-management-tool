'use client';

import type { DeviceDTO, DeviceLibrary } from '@tmt/shared';
import { confirmDelete } from '@/components/common/confirm-host';
import { translateNow } from '@/lib/i18n';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useSaveDeviceLibrary } from '@/services/device-library';
import {
  useCheckOutDevice,
  useDeleteDevice,
  useReturnDevice,
  useUpdateDevice,
} from '@/services/devices';

/** Runs an action and tells the person how it went. */
async function run(action: () => Promise<unknown>, done: string, failed: string) {
  try {
    await action();
    notifySuccess(done);
  } catch (err) {
    notifyError(err, failed);
  }
}

/** The things a person can do to a device from the list (each one reports its own result). */
export function useDeviceActions(projectId: number) {
  const checkOut = useCheckOutDevice(projectId);
  const giveBack = useReturnDevice(projectId);
  const update = useUpdateDevice(projectId);
  const remove = useDeleteDevice(projectId);
  const saveLibrary = useSaveDeviceLibrary(projectId);
  const name = (d: DeviceDTO) => ({ name: d.name });
  return {
    take: (d: DeviceDTO) =>
      run(
        () => checkOut.mutateAsync(d.id),
        translateNow('You have {name}.', name(d)),
        'Could not take the device',
      ),
    giveBack: (d: DeviceDTO) =>
      run(
        () => giveBack.mutateAsync(d.id),
        translateNow('{name} returned.', name(d)),
        'Could not return the device',
      ),
    /** Sends a free device to repair, or brings it back. */
    toggleRepair: (d: DeviceDTO) =>
      run(
        () =>
          update.mutateAsync({
            deviceId: d.id,
            status: d.status === 'repair' ? 'available' : 'repair',
          }),
        translateNow(
          d.status === 'repair' ? '{name} is available again.' : '{name} is in repair.',
          name(d),
        ),
        'Could not change the status',
      ),
    link: (d: DeviceDTO, libraryItemId: string) =>
      run(
        () => update.mutateAsync({ deviceId: d.id, libraryItemId }),
        translateNow('{name} linked.', name(d)),
        'Could not link the device',
      ),
    /** Saves the library with a new model and links the device to it. */
    addModel: (d: DeviceDTO, library: DeviceLibrary, libraryItemId: string) =>
      run(
        async () => {
          await saveLibrary.mutateAsync(library);
          await update.mutateAsync({ deviceId: d.id, libraryItemId });
        },
        translateNow('{model} added to the library and {name} linked.', {
          model: d.model ?? '',
          name: d.name,
        }),
        'Could not add the model',
      ),
    remove: (d: DeviceDTO) =>
      confirmDelete(`device ${d.name}`, () =>
        run(
          () => remove.mutateAsync(d.id),
          translateNow('{name} deleted.', name(d)),
          'Could not delete the device',
        ),
      ),
  };
}
