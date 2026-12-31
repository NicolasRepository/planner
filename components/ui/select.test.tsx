import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Select } from '@/components/ui/select';

describe('Select', () => {
  it('renderiza as opções e seleciona um valor', async () => {
    const onChange = vi.fn();
    render(
      <Select aria-label="Cor" defaultValue="a" onChange={onChange}>
        <option value="a">A</option>
        <option value="b">B</option>
      </Select>
    );
    const select = screen.getByLabelText('Cor');
    expect(select).toHaveValue('a');
    await userEvent.selectOptions(select, 'b');
    expect(select).toHaveValue('b');
    expect(onChange).toHaveBeenCalled();
  });
});
