import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Input } from '@/components/ui/input';

describe('Input', () => {
  it('renderiza um campo de texto', () => {
    render(<Input aria-label="Nome" placeholder="Digite" />);
    expect(screen.getByLabelText('Nome')).toBeInTheDocument();
  });

  it('repassa o type e aceita className adicional', () => {
    render(<Input aria-label="Horas" type="number" className="custom" />);
    const input = screen.getByLabelText('Horas');
    expect(input).toHaveAttribute('type', 'number');
    expect(input).toHaveClass('custom');
    expect(input).toHaveClass('rounded-md');
  });
});
