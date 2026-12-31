import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Label } from '@/components/ui/label';

describe('Label', () => {
  it('renderiza o texto e associa ao campo via htmlFor', () => {
    render(
      <>
        <Label htmlFor="campo">Nome</Label>
        <input id="campo" />
      </>
    );
    const label = screen.getByText('Nome');
    expect(label).toBeInTheDocument();
    expect(label).toHaveAttribute('for', 'campo');
  });
});
