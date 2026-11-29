// SPDX-License-Identifier: Apache-2.0
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DomainListInput } from './admin-registration';

describe('DomainListInput', () => {
  it('normalizes domains and reports invalid values', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(<DomainListInput value={[]} onChange={onChange} />);
    const input = screen.getByLabelText('Allowed email domains');
    await user.type(input, '@Example.COM');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    expect(onChange).toHaveBeenCalledWith(['example.com']);

    rerender(<DomainListInput value={[]} onChange={onChange} />);
    await user.type(screen.getByLabelText('Allowed email domains'), 'invalid domain');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a domain like example.com');
  });
});
