import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Switch } from '../components/Switch';

describe('Switch', () => {
  it('exposes its name and state', () => {
    render(<Switch label="Resize" checked onToggle={() => {}} />);
    expect(screen.getByRole('switch', { name: 'Resize' })).toBeChecked();
  });

  it('toggles from the keyboard', async () => {
    const onToggle = vi.fn();
    render(<Switch label="Resize" checked={false} onToggle={onToggle} />);
    await userEvent.tab();
    await userEvent.keyboard(' ');
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});
