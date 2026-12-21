import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { screen } from '@testing-library/react';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Form, FormField, FormItem, FormMessage } from '@/components/ui/form';
import { UserAvatar } from '@/features/collab/user-avatar';
import { renderWithProviders } from '@/test/render';
import { GroupByMenu } from './group-by-menu';
import { SegmentedControl } from './list-controls';

function RequiredField() {
  const form = useForm({ values: { title: '' } });
  useEffect(() => form.setError('title', { message: 'Required' }), [form]);
  return (
    <Form {...form}>
      <FormField
        control={form.control}
        name="title"
        render={() => (
          <FormItem>
            <FormMessage />
          </FormItem>
        )}
      />
    </Form>
  );
}

describe('shared controls in Thai', () => {
  afterEach(() => window.localStorage.clear());
  beforeEach(() => window.localStorage.setItem('tmt.locale', 'th'));

  it('shows a form error in Thai', async () => {
    renderWithProviders(<RequiredField />);
    expect(await screen.findByText('จำเป็นต้องกรอก')).toBeInTheDocument();
  });

  it('words the items of a segmented control in Thai', async () => {
    renderWithProviders(
      <SegmentedControl
        value="topic"
        onChange={jest.fn()}
        options={[
          { value: 'topic', label: 'By topic' },
          { value: 'person', label: 'By person' },
        ]}
      />,
    );
    expect(await screen.findByText('ตามหัวข้อ')).toBeInTheDocument();
    expect(screen.getByText('ตามบุคคล')).toBeInTheDocument();
  });

  it('joins "group by" and a Thai grouping into one word group', async () => {
    renderWithProviders(
      <GroupByMenu choices={[{ value: 'status', label: 'Status' }]} value="status" />,
    );
    expect(await screen.findByRole('button', { name: /จัดกลุ่มตามสถานะ/ })).toBeInTheDocument();
  });

  it('words the run tester avatar name in Thai', async () => {
    renderWithProviders(<UserAvatar user={{ displayName: 'Demo Tester' }} inherited />);
    expect(
      await screen.findByRole('img', { name: 'Demo Tester (Tester ของรอบ)' }),
    ).toBeInTheDocument();
  });
});
